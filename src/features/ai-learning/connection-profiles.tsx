// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { chatEndpoint, type ChatProtocol } from "@/services/ai-learning/direct-chat";
import {
  CONNECTION_PROFILES_KEY,
  loadConnectionProfiles,
  saveConnectionProfile,
  deleteConnectionProfile,
  type ConnectionProfile,
} from "@/services/ai-learning/connection-profiles";

export function ConnectionProfiles({
  endpoint,
  model,
  protocol,
  busy,
  onApply,
}: {
  endpoint: string;
  model: string;
  protocol: ChatProtocol;
  busy: boolean;
  onApply: (profile: ConnectionProfile) => void;
}) {
  const [profiles, setProfiles] = useState<ConnectionProfile[]>([]);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function refresh() {
    try {
      setProfiles(loadConnectionProfiles(localStorage));
      setReady(true);
      setError("");
    } catch {
      setReady(false);
      setError("常用连接无法读取，原数据未修改。仍可在下方手动配置连接。");
    }
  }
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) refresh();
    });
    const listener = (event: StorageEvent) => {
      if (event.key === CONNECTION_PROFILES_KEY || event.key === null) {
        setSelected("");
        refresh();
      }
    };
    window.addEventListener("storage", listener);
    return () => {
      mounted = false;
      window.removeEventListener("storage", listener);
    };
  }, []);
  const current = profiles.find((profile) => profile.id === selected);
  return (
    <details>
      <summary>常用连接</summary>
      <p>
        仅在当前浏览器保存连接名称、地址、协议和模型，不保存密钥或对话。应用连接不会自动发送消息。
      </p>
      <label htmlFor="ai-connection-name">连接名称</label>
      <input
        id="ai-connection-name"
        value={name}
        maxLength={60}
        disabled={busy || !ready}
        onChange={(event) => setName(event.target.value)}
        placeholder="例如：家里的本地模型"
      />
      <Button
        variant="secondary"
        disabled={busy || !ready || !name.trim() || !endpoint.trim() || !model.trim()}
        onClick={() => {
          try {
            setProfiles(
              saveConnectionProfile(
                localStorage,
                { name, endpoint, model, protocol },
                location.protocol,
              ),
            );
            setName("");
            setError("");
            setMessage("已保存常用连接，未保存密钥。");
          } catch {
            setError(
              "保存失败：请检查地址、模型及名称是否重复，最多保存 20 个连接。当前配置保留。",
            );
          }
        }}
      >
        保存当前连接
      </Button>
      <label htmlFor="ai-saved-connection">已保存连接</label>
      <select
        id="ai-saved-connection"
        value={selected}
        disabled={busy || !ready}
        onChange={(event) => setSelected(event.target.value)}
      >
        <option value="">选择常用连接</option>
        {profiles.map((profile) => (
          <option key={profile.id} value={profile.id}>
            {profile.name}
          </option>
        ))}
      </select>
      {current && (
        <p>
          地址：{current.endpoint} · 模型：{current.model}
        </p>
      )}
      <div className="inline-actions">
        <Button
          variant="secondary"
          disabled={busy || !ready || !current}
          onClick={() => {
            try {
              const latest = loadConnectionProfiles(localStorage).find(
                (profile) => profile.id === selected,
              );
              if (!latest || JSON.stringify(latest) !== JSON.stringify(current))
                throw new Error("changed");
              chatEndpoint(latest.endpoint, location.protocol, latest.protocol);
              onApply(latest);
              setError("");
              setMessage("已应用连接并清空密钥。当前对话保留，发送前请重新确认。");
            } catch {
              setError("无法应用连接：配置已变化或当前页面不支持此地址。请刷新列表并检查配置。");
            }
          }}
        >
          应用所选连接
        </Button>
        <Button
          variant="ghost"
          disabled={busy || !ready || !current}
          onClick={() => {
            if (!current || !window.confirm(`删除常用连接“${current.name}”？当前聊天和配置保留。`))
              return;
            try {
              setProfiles(deleteConnectionProfile(localStorage, current));
              setSelected("");
              setError("");
              setMessage("已删除常用连接。");
            } catch {
              setError("删除失败，连接可能已变化。请刷新列表后重试。");
            }
          }}
        >
          删除所选连接
        </Button>
        <Button variant="ghost" disabled={busy} onClick={refresh}>
          刷新连接列表
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
