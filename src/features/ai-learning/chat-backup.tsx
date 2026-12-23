// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import {
  exportChatBackup,
  parseChatBackup,
  MAX_CHAT_BACKUP_BYTES,
  type BackupChatMessage,
} from "@/services/ai-learning/chat-backup";
export function ChatBackup({
  messages,
  busy,
  onRestore,
}: {
  messages: BackupChatMessage[];
  busy: boolean;
  onRestore: (messages: BackupChatMessage[]) => void;
}) {
  const [incoming, setIncoming] = useState<BackupChatMessage[] | null>(null);
  const [reading, setReading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const lifecycle = useRef({ token: 0 });
  useEffect(() => {
    const state = lifecycle.current;
    return () => {
      state.token++;
    };
  }, []);
  return (
    <details className="ai-chat-panel">
      <summary>对话备份与恢复</summary>
      <p>
        备份已保留的消息和本地编辑副本，不含连接设置或 API
        Key。对话可能含私人内容，请妥善保管文件。未发送输入和未保留的编辑不在备份中。
      </p>
      <Button
        variant="secondary"
        disabled={busy || reading || !messages.length}
        onClick={() => {
          try {
            const raw = exportChatBackup(messages);
            const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = "focuslab-ai-chat.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setError("");
            setStatus("已发起对话下载，请确认保存文件。");
          } catch {
            setError("对话无法导出，可能超过消息或内容上限。当前对话仍保留。");
          }
        }}
      >
        导出当前对话
      </Button>
      <label>
        导入对话备份
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy || reading}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            const token = ++lifecycle.current.token;
            setIncoming(null);
            setError("");
            setStatus("");
            if (!file) return;
            setReading(true);
            try {
              if (file.size > MAX_CHAT_BACKUP_BYTES) throw new Error("size");
              const parsed = parseChatBackup(await file.text());
              if (token === lifecycle.current.token) setIncoming(parsed);
            } catch {
              if (token === lifecycle.current.token)
                setError("备份无效、版本不支持或超过上限，当前对话未改变。");
            } finally {
              if (token === lifecycle.current.token) setReading(false);
            }
          }}
        />
      </label>
      {incoming && (
        <div>
          <p>
            备份含 {incoming.length} 条消息，其中{" "}
            {incoming.filter((message) => message.edited).length}{" "}
            条本地编辑副本。确认后替换当前对话，密钥清空；已保存的学习内容保留。
          </p>
          <Button
            disabled={busy || reading}
            onClick={() => {
              if (
                !window.confirm(
                  "用备份替换当前对话？未发送输入和未保留编辑会清空，建议先导出当前对话。",
                )
              )
                return;
              onRestore(incoming);
              setIncoming(null);
              setError("");
              setStatus("对话已恢复。请重新填写密钥并确认连接后发送消息。");
            }}
          >
            确认恢复对话
          </Button>
          <Button variant="ghost" onClick={() => setIncoming(null)}>
            取消对话导入
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
    </details>
  );
}
