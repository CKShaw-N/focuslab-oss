// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { numberCodeExportBundleSchema } from "@/modules/number-memory";
import {
  BACKUP_LIMIT,
  createNumberImageBackup,
  validateNumberImageBackup,
} from "@/services/number-memory/number-image-backup";
import { importNumberImages } from "@/services/number-memory/local-number-images";
import type { NumberCodeActions } from "./use-number-codes";
import { errorMessage } from "@/lib/error-message";

export function NumberImageBackupPanel({ actions }: { readonly actions: NumberCodeActions }) {
  const [preview, setPreview] = useState<Awaited<
    ReturnType<typeof validateNumberImageBackup>
  > | null>(null);
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const run = async (operation: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (cause) {
      setError(errorMessage(cause, "备份操作失败"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <section aria-label="图片与编码联合备份" className="backup-drawer__section">
      <h3>图片和编码一起备份</h3>
      <p>包含这台设备上的数字编码和上传的图片，不含其他学习记录。文件里有私人图片，请妥善保存。</p>
      <div className="backup-drawer__actions">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const codes = await actions.exportJson();
              if (!codes) throw new Error("无法读取编码，备份未生成");
              const text = await createNumberImageBackup(codes);
              const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
              const link = document.createElement("a");
              link.href = url;
              link.download = "focuslab-number-images-backup.json";
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 30_000);
              setMessage("已生成联合备份，请确认下载文件已保存");
            })
          }
        >
          <Icon name="download-simple" />
          下载图片与编码备份
        </Button>
        <label className="file-button">
          <Icon name="upload-simple" />
          <span>从备份恢复</span>
          <input
            aria-label="选择联合备份文件"
            className="file-button__input"
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              setPreview(null);
              setReplace(false);
              void run(async () => {
                if (file.size > BACKUP_LIMIT) throw new Error("备份超过 50 MiB");
                setPreview(await validateNumberImageBackup(await file.text()));
              });
            }}
          />
        </label>
      </div>
      {preview ? (
        <div className="backup-drawer__preview">
          <p>
            预览：{preview.backup.codes.overrides.length} 条文字编码，{preview.images.length}{" "}
            张图片。尚未导入。
          </p>
          <label className="backup-drawer__check">
            <input
              type="checkbox"
              checked={replace}
              disabled={busy}
              onChange={(event) => setReplace(event.currentTarget.checked)}
            />
            替换相同数字的本地内容（默认保留本地冲突项）
          </label>
          <p className="backup-drawer__note">备份里没有的内容不会被删除。</p>
          <div className="backup-drawer__actions">
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const currentText = await actions.exportJson();
                  if (!currentText) throw new Error("无法读取当前编码，恢复未开始");
                  const current = numberCodeExportBundleSchema.parse(JSON.parse(currentText));
                  const existing = new Set(current.overrides.map((code) => code.number));
                  const overrides = preview.backup.codes.overrides.filter(
                    (code) => replace || !existing.has(code.number),
                  );
                  if (
                    !(await actions.importJson(
                      JSON.stringify({ ...preview.backup.codes, overrides }),
                    ))
                  )
                    throw new Error("文字编码恢复失败，图片未修改");
                  try {
                    await importNumberImages(preview.images, replace);
                  } catch {
                    throw new Error(
                      "部分完成：文字编码已恢复，图片恢复失败且已回滚。可保留此预览重试；原图片仍在。",
                    );
                  }
                  setPreview(null);
                  setMessage("联合备份恢复完成（冲突项按所选规则处理）");
                })
              }
            >
              确认恢复联合备份
            </Button>
            <Button disabled={busy} variant="ghost" onClick={() => setPreview(null)}>
              取消恢复
            </Button>
          </div>
        </div>
      ) : null}
      {busy ? <p role="status">正在处理备份…</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
