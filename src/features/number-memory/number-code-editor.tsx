// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import type { FormEvent } from "react";

import { Button, Input, Modal } from "@/components/ui";
import { formatNumberCode, type NumberCode } from "@/modules/number-memory";

import type { NumberCodeActions } from "./use-number-codes";

function textValue(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export interface NumberCodeEditorProps {
  readonly actions: NumberCodeActions;
  readonly busy: boolean;
  readonly code: NumberCode;
  readonly error?: string | null;
  readonly onClose: () => void;
}

export function NumberCodeEditor({
  actions,
  busy,
  code,
  error = null,
  onClose,
}: NumberCodeEditorProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    void actions
      .saveOverride({
        number: code.number,
        chinese: textValue(formData, "chinese"),
        english: textValue(formData, "english"),
        imageSource: textValue(formData, "imageSource"),
        action: textValue(formData, "action"),
        story: textValue(formData, "story"),
      })
      .then((saved) => {
        if (saved) onClose();
      });
  };

  return (
    <Modal
      description="保存后只覆盖这一条用户编码，系统默认编码仍会保留。"
      isOpen
      title={`编辑 ${formatNumberCode(code.number)} 编码`}
      onClose={onClose}
    >
      <form className="number-code-editor" onSubmit={submit}>
        <Input
          defaultValue={code.chinese}
          label="中文编码"
          maxLength={80}
          name="chinese"
          required
        />
        <Input
          defaultValue={code.english}
          label="英文编码"
          maxLength={120}
          name="english"
          required
        />
        <Input
          defaultValue={code.imageSource}
          hint="支持 HTTPS、/assets/ 本地图片或 emoji:🌈"
          label="图片资源"
          name="imageSource"
          required
        />
        <Input defaultValue={code.action} label="动作" maxLength={240} name="action" required />
        <label className="field">
          <span className="field__label">联想故事</span>
          <textarea
            className="input number-code-editor__story"
            defaultValue={code.story}
            maxLength={800}
            name="story"
            required
          />
        </label>
        {error ? (
          <p className="number-memory-message number-memory-message--error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="inline-actions">
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button disabled={busy} isLoading={busy} type="submit">
            保存自定义编码
          </Button>
        </div>
      </form>
    </Modal>
  );
}
