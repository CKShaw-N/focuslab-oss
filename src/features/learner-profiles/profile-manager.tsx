// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import type { ProfileRegistry } from "@/modules/learner-profiles/profiles";
import { loadProfiles, saveProfileChange } from "@/services/learner-profiles/store";
import { errorMessage } from "@/lib/error-message";

export function ProfileManager() {
  const [registry, setRegistry] = useState<ProfileRegistry | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    let alive = true;
    loadProfiles()
      .then((value) => {
        if (alive) setRegistry(value);
      })
      .catch(() => {
        if (alive) setError("档案无法读取，原数据未修改。请重新读取或检查浏览器存储。");
      });
    return () => {
      alive = false;
    };
  }, []);
  async function run(action?: Parameters<typeof saveProfileChange>[1]) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (action && !registry) throw new Error("请先读取档案");
      const result = action
        ? await saveProfileChange(registry!.revision, action)
        : await loadProfiles();
      setRegistry(result);
      if (action) {
        setEditing(null);
        setName("");
      }
      setMessage(action ? "档案已保存。学习数据未迁移。" : "已重新读取，输入内容保留。");
    } catch (cause) {
      setError(errorMessage(cause, "操作失败，输入保留。"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="ai-chat-panel" aria-label="学习档案管理">
      <h2>本机档案 · 准备阶段</h2>
      <p>
        目前仅管理昵称，最多 20
        个（含已归档）。训练记录尚未按档案隔离，不能切换学习身份。旧数据不会自动分配或迁移。
      </p>
      <p>仅保存在当前浏览器，不是登录账号，不会云同步。请使用昵称，不要填写真实姓名。</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(
            editing
              ? { type: "rename", id: editing, name }
              : { type: "create", id: crypto.randomUUID(), name },
          );
        }}
      >
        <label htmlFor="learner-nickname">{editing ? "修改昵称" : "新档案昵称"}</label>
        <input
          id="learner-nickname"
          value={name}
          maxLength={40}
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="inline-actions">
          <Button
            type="submit"
            disabled={
              busy || !registry || !name.trim() || (!editing && registry.profiles.length >= 20)
            }
          >
            {editing ? "保存昵称" : "创建档案"}
          </Button>
          {editing && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setEditing(null);
                setName("");
              }}
            >
              取消改名
            </Button>
          )}
        </div>
      </form>
      <Button variant="secondary" disabled={busy} onClick={() => void run()}>
        重新读取档案
      </Button>
      {!registry && !error && <p role="status">正在读取档案…</p>}
      {registry?.profiles.length === 0 && <p>还没有档案。</p>}
      <ul>
        {registry?.profiles.map((profile) => (
          <li key={profile.id}>
            <span>
              {profile.name} · {profile.archived ? "已归档" : "未归档"}
            </span>
            <div className="inline-actions">
              <Button
                variant="ghost"
                disabled={busy || editing !== null}
                onClick={() => {
                  setEditing(profile.id);
                  setName(profile.name);
                }}
              >
                改名：{profile.name}
              </Button>
              <Button
                variant="ghost"
                disabled={busy || editing !== null}
                onClick={() => {
                  if (
                    !window.confirm(
                      `${profile.archived ? "恢复" : "归档"}“${profile.name}”？不会删除或移动学习记录。`,
                    )
                  )
                    return;
                  void run({ type: profile.archived ? "restore" : "archive", id: profile.id });
                }}
              >
                {profile.archived ? "恢复" : "归档"}：{profile.name}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
