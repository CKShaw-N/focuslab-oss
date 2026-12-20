"use client";
import { useRef, useState } from "react";
import { Button, ConfirmDialog } from "@/components/ui";
import { prepareNumberImage, writeNumberImage } from "@/services/number-memory/local-number-images";
import { useNumberImage } from "./use-number-image";
import { errorMessage } from "@/lib/error-message";

export function NumberImageUpload({ number }: { readonly number: number }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const pending = useRef(false);
  const image = useNumberImage(number);
  const save = async (file: File | null) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await writeNumberImage(number, file ? await prepareNumberImage(file) : null);
      setMessage(file ? "图片已保存在本浏览器" : "本地图片已移除，文字编码保持不变");
      setConfirm(false);
    } catch (cause) {
      setError(errorMessage(cause, "图片保存失败"));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="number-image-upload">
      <label className="field">
        <span>上传本地编码图片</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) {
              const input = event.currentTarget;
              void save(file).finally(() => {
                input.value = "";
              });
            }
          }}
        />
      </label>
      <p>
        JPEG / PNG / WebP，最多 5
        MiB。上传即保存并优先用于训练；文字和图片分别保存。仅当前浏览器可用，现有 JSON
        导出不包含本地图片。
      </p>
      {busy ? <p role="status">正在处理图片…</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {error || image.error ? <p role="alert">{error || image.error}</p> : null}
      {image.url ? (
        <Button variant="secondary" disabled={busy} onClick={() => setConfirm(true)}>
          移除本地图片
        </Button>
      ) : null}
      <ConfirmDialog
        isOpen={confirm}
        title="移除本地图片？"
        description="只移除本数字的上传图片，文字不变，恢复使用编码的图片资源。"
        confirmLabel="确认移除图片"
        onCancel={() => {
          if (!busy) setConfirm(false);
        }}
        onConfirm={() => {
          void save(null);
        }}
      />
    </div>
  );
}
