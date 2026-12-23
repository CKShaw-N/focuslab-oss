// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { loadLanguageHistory, type LanguageRecord } from "@/modules/language-learning/learning";
import {
  exportLanguageHistory,
  parseLanguageHistoryBackup,
  previewLanguageHistory,
  mergeLanguageHistory,
  MAX_HISTORY_BACKUP_BYTES,
} from "@/modules/language-learning/history-backup";

export function LanguageHistoryBackup({ onRestored }: { onRestored: () => void }) {
  const [incoming, setIncoming] = useState<LanguageRecord[] | null>(null);
  const [counts, setCounts] = useState({ added: 0, skipped: 0 });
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
      <summary>语言学习成绩备份与恢复</summary>
      <p>
        成绩备份包含练习答案和历史结果，请妥善保管。课程需另行备份；宫殿成绩可随宫殿备份。文件保存在你的设备。
      </p>
      <Button
        variant="secondary"
        disabled={reading}
        onClick={() => {
          try {
            const raw = exportLanguageHistory(localStorage);
            const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = "focuslab-language-history.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setError("");
            setStatus("已发起成绩备份下载，请确认保存文件。");
          } catch {
            setError("成绩无法导出，原数据已保留，请检查存储后重试。");
          }
        }}
      >
        导出语言成绩备份
      </Button>
      <label>
        导入语言成绩备份
        <input
          type="file"
          accept=".json,application/json"
          disabled={reading}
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
              if (file.size > MAX_HISTORY_BACKUP_BYTES) throw new Error("size");
              const parsed = parseLanguageHistoryBackup(await file.text());
              const preview = previewLanguageHistory(
                loadLanguageHistory(localStorage).records,
                parsed,
              );
              if (token === lifecycle.current.token) {
                setIncoming(parsed);
                setCounts(preview);
              }
            } catch {
              if (token === lifecycle.current.token)
                setError(
                  "无法导入：备份无效、超过 4MB、成绩超过容量或本地数据异常。原成绩未修改。",
                );
            } finally {
              if (token === lifecycle.current.token) setReading(false);
            }
          }}
        />
      </label>
      {incoming && (
        <div>
          <p>
            将新增 {counts.added} 条成绩，跳过 {counts.skipped} 条。同编号保留本地版本。
          </p>
          <Button
            onClick={() => {
              try {
                const result = mergeLanguageHistory(localStorage, incoming);
                setIncoming(null);
                setError("");
                setStatus(`已新增 ${result.added} 条成绩，跳过 ${result.skipped} 条。`);
                onRestored();
              } catch {
                setError("合并失败，原成绩未覆盖。请重新选择备份预览。");
                setIncoming(null);
              }
            }}
          >
            确认合并语言成绩
          </Button>
          <Button variant="ghost" onClick={() => setIncoming(null)}>
            取消成绩导入
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
    </details>
  );
}
