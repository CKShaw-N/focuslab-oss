// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useRef, useState } from "react";
import { Button, ConfirmDialog, Icon } from "@/components/ui";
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
      <div className="number-image-upload__row">
        <label className="file-button">
          <Icon name="image" />
          <span>{image.url ? "换一张图片" : "上传自己的图片"}</span>
          <input
            aria-label="上传本地编码图片"
            className="file-button__input"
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
        {image.url ? (
          <Button variant="quiet" size="sm" disabled={busy} onClick={() => setConfirm(true)}>
            移除本地图片
          </Button>
        ) : null}
      </div>
      <p className="number-image-upload__hint">
        JPEG、PNG 或 WebP，5 MB 以内。图片只存在这台设备上，训练时会优先显示。
      </p>
      {busy ? <p role="status">正在处理图片…</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {error || image.error ? <p role="alert">{error || image.error}</p> : null}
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
