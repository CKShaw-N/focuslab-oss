// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { exportBackup, MAX_BACKUP_BYTES, parseBackup } from "./backup";
import { importNotes, loadNotes, type Note } from "./store";
import { errorMessage } from "@/lib/error-message";

export function NotebookBackup({
  disabled,
  onBusy,
  onImported,
}: {
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onImported: (notes: Note[]) => void;
}) {
  const [preview, setPreview] = useState<Note[] | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function run(action: () => Promise<void>) {
    if (disabled || lock.current) return;
    lock.current = true;
    onBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause, "备份操作失败"));
    } finally {
      lock.current = false;
      onBusy(false);
    }
  }
  return (
    <section aria-label="笔记备份">
      <h2>笔记备份</h2>
      <p>
        含回收站。文件保存在你的设备，不上传服务器；可能含私人内容，请妥善保管。同编号笔记始终保留本地版本，不覆盖。
      </p>
      <Button
        disabled={disabled}
        onClick={() =>
          void run(async () => {
            const text = exportBackup(await loadNotes());
            const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
            const link = document.createElement("a");
            link.href = url;
            // Local date (sv-SE formats as YYYY-MM-DD), so a morning export in NZ is not labelled yesterday.
            link.download = `focuslab-notebook-${new Date().toLocaleDateString("sv-SE")}.json`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setMessage("已生成备份，请确认下载文件已保存。");
          })
        }
      >
        导出笔记备份
      </Button>
      <label htmlFor="notebook-backup-file">选择笔记备份</label>
      <input
        id="notebook-backup-file"
        type="file"
        accept=".json,application/json"
        disabled={disabled}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          setPreview(null);
          if (file)
            void run(async () => {
              if (file.size > MAX_BACKUP_BYTES) throw new Error("备份不能超过 32MB");
              setPreview(parseBackup(await file.text()));
            });
        }}
      />
      {preview && (
        <div>
          <p>
            备份预览：{preview.length} 条笔记，其中回收站{" "}
            {preview.filter((note) => note.deleted).length} 条。确认后仅添加本地不存在的编号。
          </p>
          <Button
            disabled={disabled}
            onClick={() =>
              void run(async () => {
                const result = await importNotes(preview);
                onImported(result.notes);
                setPreview(null);
                setMessage(
                  `导入完成：新增 ${result.added.length} 条，保留本地 ${result.skipped} 条。`,
                );
              })
            }
          >
            确认导入笔记
          </Button>
          <Button disabled={disabled} variant="secondary" onClick={() => setPreview(null)}>
            取消导入
          </Button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
