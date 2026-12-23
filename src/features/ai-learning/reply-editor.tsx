// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { generatedContentSchema } from "@/modules/ai-learning/contracts";
import { z } from "zod";
import { palaceReplySchema } from "@/modules/memory-palace/palace";

const replySchema = z.union([generatedContentSchema, palaceReplySchema]);

export function parseLearningReply(text: string) {
  try {
    return replySchema.safeParse(
      JSON.parse(
        text
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, ""),
      ),
    );
  } catch {
    return replySchema.safeParse(null);
  }
}
const labels: Record<string, string> = {
  expression: "表达",
  meaning: "含义",
  example: "例句",
  practiceQuestion: "练习问题",
  answer: "参考答案",
  frontText: "卡片正面",
  backText: "卡片背面",
  mnemonicHint: "记忆提示",
  concept: "概念",
  explanation: "联想说明",
  recallQuestion: "回忆问题",
  name: "地点名称",
  content: "记忆内容",
  association: "联想画面（可选）",
};

/** Editing always creates a new local response ID; the model's reply stays unchanged. */
export function ReplyEditor({
  text,
  onSave,
  onCancel,
  disabled = false,
}: {
  text: string;
  onSave: (value: string) => void;
  onCancel: () => void;
  disabled?: boolean;
}) {
  const [initial] = useState(() => parseLearningReply(text));
  const [title, setTitle] = useState(initial.success ? initial.data.title : "");
  const [items, setItems] = useState<Record<string, string>[]>(
    initial.success
      ? (initial.data.kind === "memory-palace" ? initial.data.places : initial.data.items).map(
          (item) => ({ ...item }),
        )
      : [],
  );
  const isPalace = initial.success && initial.data.kind === "memory-palace";
  const [body, setBody] = useState(text);
  const [error, setError] = useState("");
  function save() {
    if (disabled) return;
    if (!initial.success) {
      if (!body.trim() || body.length > 20000) {
        setError("内容需为 1–20000 个字符");
        return;
      }
      onSave(body);
      return;
    }
    const validated = replySchema.safeParse(
      isPalace
        ? { kind: "memory-palace", title, places: items }
        : { kind: initial.data.kind, title, items },
    );
    if (!validated.success) {
      setError("请填写全部必填字段，并检查内容长度；原回答未修改。");
      return;
    }
    if (
      validated.data.kind === "language" &&
      validated.data.items.some((item) => item.answer.length > 200)
    ) {
      setError("语言练习的参考答案不能超过 200 个字符");
      return;
    }
    onSave(JSON.stringify(validated.data, null, 2));
  }
  return (
    <section className="ai-chat-panel" aria-label="编辑回答副本">
      <h2>编辑回答副本</h2>
      <p>只在本地编辑，不发送给模型，也不会修改原回答或已有学习内容。</p>
      <fieldset disabled={disabled} style={{ border: 0, padding: 0, minWidth: 0 }}>
        {initial.success ? (
          <>
            <label>
              内容标题
              <input maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            {items.map((item, index) => (
              <fieldset key={index}>
                <legend>第 {index + 1} 项</legend>
                {Object.entries(item).map(([field, value]) => (
                  <label key={field}>
                    {labels[field] ?? field}
                    <textarea
                      maxLength={isPalace ? (field === "name" ? 60 : 1000) : 2000}
                      value={value}
                      onChange={(e) =>
                        setItems((current) =>
                          current.map((entry, i) =>
                            i === index ? { ...entry, [field]: e.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
                {isPalace && (
                  <div className="inline-actions">
                    <Button
                      variant="secondary"
                      disabled={index === 0}
                      onClick={() =>
                        setItems((current) => {
                          const next = [...current];
                          [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                          return next;
                        })
                      }
                    >
                      地点前移
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={items.length <= 2}
                      onClick={() => {
                        if (window.confirm("移除这个地点？原始回答不会改变。"))
                          setItems((current) => current.filter((_, i) => i !== index));
                      }}
                    >
                      移除地点
                    </Button>
                  </div>
                )}
              </fieldset>
            ))}
            {isPalace && (
              <Button
                variant="secondary"
                disabled={items.length >= 12}
                onClick={() =>
                  setItems((current) => [
                    ...current,
                    { name: "新地点", content: "", association: "" },
                  ])
                }
              >
                添加地点
              </Button>
            )}
          </>
        ) : (
          <label>
            回答正文
            <textarea maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="inline-actions">
          <Button onClick={save}>保留编辑副本</Button>
          <Button variant="secondary" onClick={onCancel}>
            取消编辑
          </Button>
        </div>
      </fieldset>
    </section>
  );
}
