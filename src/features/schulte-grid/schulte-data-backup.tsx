// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import {
  MAX_SCHULTE_RECOVERY_BYTES,
  parseSchulteRecovery,
} from "@/services/schulte-grid/schulte-recovery";
import { errorMessage } from "@/lib/error-message";

export function SchulteDataBackup({
  onRead,
  onRestore,
}: {
  onRead: () => Promise<string>;
  onRestore?: (text: string, expected: string) => Promise<string>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ text: string; expected: string; count: number } | null>(
    null,
  );
  const [confirmed, setConfirmed] = useState(false);
  return (
    <section aria-label="舒尔特原始数据备份">
      <p>
        下载当前设置与成绩的原始数据。不会清空或修复记录；文件可能含个人训练信息，请妥善保管，勿直接公开上传。恢复时仍须校验，损坏原文只能用于排查。
      </p>
      <Button
        disabled={busy}
        variant="secondary"
        onClick={async () => {
          setBusy(true);
          setError("");
          setMessage("");
          try {
            const raw = await onRead();
            // JSON string encoding preserves even malformed UTF-16 without silently replacing characters.
            const text = JSON.stringify(
              {
                format: "focuslab-schulte-raw-backup",
                version: 1,
                exportedAt: new Date().toISOString(),
                storageKey: "focuslab.schulte-grid.v1",
                raw,
              },
              null,
              2,
            );
            const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
            try {
              const anchor = document.createElement("a");
              anchor.href = url;
              anchor.download = `focuslab-schulte-raw-${new Date().toISOString().replaceAll(":", "-")}.json`;
              document.body.append(anchor);
              try {
                anchor.click();
              } finally {
                anchor.remove();
              }
              setMessage(
                "已生成原文备份，请确认下载完成。恢复前须通过格式校验，损坏原文不能强制导入。",
              );
            } finally {
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
          } catch (cause) {
            setError(errorMessage(cause, "备份生成失败，原始数据未修改。"));
          } finally {
            setBusy(false);
          }
        }}
      >
        下载舒尔特原始数据
      </Button>
      {onRestore && (
        <div>
          <p>
            恢复会替换全部舒尔特成绩和设置，不合并。请先下载原文并关闭其他训练标签页；不会修改家长权限。
          </p>
          <label>
            选择舒尔特恢复文件
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={async (event) => {
                const input = event.currentTarget,
                  file = input.files?.[0];
                if (!file) return;
                setBusy(true);
                setError("");
                setMessage("");
                setPreview(null);
                setConfirmed(false);
                try {
                  if (file.size > MAX_SCHULTE_RECOVERY_BYTES)
                    throw new Error("恢复文件不能超过 10MB");
                  const text = await file.text(),
                    envelope = parseSchulteRecovery(text);
                  setPreview({ text, expected: await onRead(), count: envelope.records.length });
                } catch (cause) {
                  setError(errorMessage(cause, "文件读取失败"));
                } finally {
                  input.value = "";
                  setBusy(false);
                }
              }}
            />
          </label>
          {preview && (
            <div>
              <p>恢复预览：{preview.count} 条成绩；将替换现有舒尔特设置与历史。</p>
              <label>
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={busy}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                我已下载原文备份，理解恢复会替换现有数据
              </label>
              <Button
                disabled={busy || !confirmed}
                onClick={async () => {
                  if (!window.confirm("确认替换舒尔特设置与全部成绩？其他模块不受影响。")) return;
                  setBusy(true);
                  setError("");
                  try {
                    const key = await onRestore(preview.text, preview.expected);
                    setPreview(null);
                    setConfirmed(false);
                    setMessage(`恢复成功，原文另存于本浏览器 ${key}。请刷新页面重新读取。`);
                  } catch (cause) {
                    setError(errorMessage(cause, "恢复失败，请保留备份后排查"));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                确认恢复舒尔特数据
              </Button>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => {
                  setPreview(null);
                  setConfirmed(false);
                }}
              >
                取消恢复
              </Button>
            </div>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
