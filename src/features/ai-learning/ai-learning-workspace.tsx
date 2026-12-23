// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Input, Select } from "@/components/ui";
import { importReviewedLearningDeck } from "@/services/ai-learning/import-review-deck";
import {
  generatedContentSchema,
  generationRequestSchema,
  MAX_GENERATED_BYTES,
  parseGeneratedContent,
  type GeneratedContent,
  type GenerationRequest,
} from "@/modules/ai-learning/contracts";
import {
  createReviewWorkflow,
  type ReviewedDraftStore,
} from "@/modules/ai-learning/review-workflow";
import {
  browserLearningDraftStore,
  type SavedLearningDraft,
} from "@/services/ai-learning/browser-draft-store";

export interface LearningModelOption {
  id: string;
  label: string;
  recipient: string;
}
interface Props {
  models?: readonly LearningModelOption[];
  generate?: (modelId: string, request: GenerationRequest) => Promise<unknown>;
  store?: ReviewedDraftStore & { list(): Promise<SavedLearningDraft[]> };
}
const noModels: readonly LearningModelOption[] = [];
const kinds = [
  { value: "mnemonic", label: "记忆法" },
  { value: "language", label: "语言练习" },
  { value: "flashcards", label: "记忆卡片" },
];
const labels: Record<string, string> = {
  concept: "知识点",
  explanation: "记忆方法",
  recallQuestion: "回忆问题",
  expression: "表达",
  meaning: "含义",
  example: "例句",
  practiceQuestion: "练习题",
  answer: "答案",
  frontText: "卡片正面",
  backText: "卡片背面",
  mnemonicHint: "记忆提示",
};

export function AiLearningWorkspace({
  models = noModels,
  generate,
  store = browserLearningDraftStore,
}: Props) {
  const [modelId, setModelId] = useState(models[0]?.id ?? "");
  const [kind, setKind] = useState("flashcards");
  const [material, setMaterial] = useState("");
  const [language, setLanguage] = useState("中文");
  const [level, setLevel] = useState("beginner");
  const [count, setCount] = useState("5");
  const [consent, setConsent] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [content, setContent] = useState<GeneratedContent | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [locked, setLocked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [library, setLibrary] = useState<SavedLearningDraft[]>([]);
  const workflow = useRef<ReturnType<typeof createReviewWorkflow> | null>(null);
  const previewRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let active = true;
    void store
      .list()
      .then((items) => {
        if (active) setLibrary(items);
      })
      .catch(() => {
        if (active) setError("无法读取本机学习库，原数据未改变");
      });
    return () => {
      active = false;
    };
  }, [store]);
  const hasPreview = content !== null;
  useEffect(() => {
    if (hasPreview) previewRef.current?.focus();
  }, [hasPreview]);

  const replaceDraft = (value: GeneratedContent) => {
    setContent(value);
    setReviewed(false);
    setLocked(false);
    setSaved(false);
    workflow.current = null;
    setError(null);
    setNotice("请逐项核对内容，AI 生成结果可能有误。");
  };
  const canReplace = () =>
    !content || saved || window.confirm("替换当前未保存草稿？请先导出需要保留的内容。");
  const exportContent = (value: GeneratedContent) => {
    const blob = new Blob([JSON.stringify(generatedContentSchema.parse(value), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "focuslab-learning-content.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const generateDraft = async () => {
    if (busyRef.current || !generate || !models.some((model) => model.id === modelId)) return;
    const parsed = generationRequestSchema.safeParse({
      kind,
      material,
      language,
      level,
      count: Number(count),
      consentToSend: consent,
    });
    if (!parsed.success) {
      setError("请填写材料、语言和 1–10 条数量，并确认资料发送对象。");
      return;
    }
    if (!canReplace()) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const value = await generate(modelId, parsed.data);
      replaceDraft(parseGeneratedContent(JSON.stringify(value), parsed.data));
    } catch {
      setError("生成失败或内容不符合要求。原草稿保留，未自动重试。");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const saveDraft = async () => {
    if (busyRef.current || !content || !reviewed) return;
    const parsed = generatedContentSchema.safeParse(content);
    if (!parsed.success) {
      setError("请检查所有必填内容和文本长度后再保存。");
      return;
    }
    if (!workflow.current) {
      workflow.current = createReviewWorkflow(crypto.randomUUID(), parsed.data, store);
      workflow.current.confirmReviewed(0);
    }
    busyRef.current = true;
    setBusy(true);
    setLocked(true);
    setError(null);
    try {
      await workflow.current.save();
      setSaved(true);
      setNotice("已保存到本机 AI 学习库。请导出备份，清除浏览器数据会丢失内容。");
      try {
        setLibrary(await store.list());
      } catch {
        setError("内容已保存，但列表刷新失败。请刷新页面查看。");
      }
    } catch {
      setError("保存未确认，草稿已保留。请重试保存，不会重复新增。");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="ai-workspace">
      <section className="ai-workspace__panel" aria-labelledby="ai-request-title">
        <h2 id="ai-request-title">制作学习内容</h2>
        {!models.length || !generate ? (
          <p role="status">
            尚未连接模型。不会发送资料。你可以先导入已有的学习内容 JSON，进行编辑和保存。
          </p>
        ) : null}
        <fieldset disabled={busy}>
          <legend>生成设置</legend>
          <Select
            label="内容类型"
            value={kind}
            options={kinds}
            onChange={(e) => {
              setKind(e.target.value);
              setConsent(false);
            }}
          />
          <Select
            label="模型"
            value={modelId}
            options={
              models.length
                ? models.map((item) => ({ value: item.id, label: item.label }))
                : [{ value: "", label: "未配置模型" }]
            }
            onChange={(e) => {
              setModelId(e.target.value);
              setConsent(false);
            }}
          />
          <label className="field">
            学习材料
            <textarea
              value={material}
              maxLength={6000}
              rows={7}
              onChange={(e) => {
                setMaterial(e.target.value);
                setConsent(false);
              }}
            />
          </label>
          <div className="ai-workspace__row">
            <Input
              label="输出语言"
              value={language}
              maxLength={80}
              onChange={(e) => setLanguage(e.target.value)}
            />
            <Input
              label="条目数量"
              type="number"
              min={1}
              max={10}
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          <Select
            label="学习程度"
            value={level}
            options={[
              { value: "beginner", label: "入门" },
              { value: "intermediate", label: "进阶" },
              { value: "advanced", label: "高级" },
            ]}
            onChange={(e) => setLevel(e.target.value)}
          />
          <label className="ai-workspace__check">
            <input
              type="checkbox"
              checked={consent}
              disabled={!models.length}
              onChange={(e) => setConsent(e.target.checked)}
            />
            我同意将上述材料发送至
            {models.find((item) => item.id === modelId)?.recipient ?? "所选模型（尚未配置）"}
          </label>
          <Button
            disabled={!generate || !models.length || !consent}
            onClick={() => void generateDraft()}
          >
            生成学习草稿
          </Button>
        </fieldset>
        <details>
          <summary>导入已有学习内容</summary>
          <p>仅导入本功能导出的 JSON 格式，不会上传文件或直接保存。</p>
          <input
            aria-label="导入学习内容 JSON"
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={async (event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file || busyRef.current || !canReplace()) return;
              busyRef.current = true;
              setBusy(true);
              try {
                if (file.size > MAX_GENERATED_BYTES) throw new Error();
                const value = generatedContentSchema.parse(JSON.parse(await file.text()));
                replaceDraft(value);
              } catch {
                setError("文件无效或超过 96 KiB，原草稿与已保存内容未改变。");
              } finally {
                busyRef.current = false;
                setBusy(false);
              }
            }}
          />
        </details>
      </section>
      <section className="ai-workspace__panel" aria-labelledby="ai-preview-title" aria-busy={busy}>
        <h2 id="ai-preview-title" tabIndex={-1} ref={previewRef}>
          核对与编辑
        </h2>
        {error ? <p role="alert">{error}</p> : null}
        <p role="status">{busy ? "正在处理，请稍候…" : notice}</p>
        {!content ? (
          <p>生成或导入后，内容会出现在这里。未经确认不会保存。</p>
        ) : (
          <>
            <fieldset disabled={busy || locked}>
              <legend>{kinds.find((item) => item.value === content.kind)?.label}草稿</legend>
              <Input
                label="内容标题"
                value={content.title}
                maxLength={80}
                onChange={(e) => {
                  setContent({ ...content, title: e.target.value });
                  setReviewed(false);
                }}
              />
              {content.items.map((item, index) => (
                <div className="ai-workspace__item" key={index}>
                  <h3>第 {index + 1} 项</h3>
                  {Object.entries(item).map(([key, value]) => (
                    <label className="field" key={key}>
                      {labels[key]}
                      <textarea
                        aria-label={`第 ${index + 1} 项${labels[key]}`}
                        value={value}
                        rows={3}
                        onChange={(e) => {
                          setContent({
                            ...content,
                            items: content.items.map((existing, position) =>
                              position === index
                                ? { ...existing, [key]: e.target.value }
                                : existing,
                            ),
                          } as GeneratedContent);
                          setReviewed(false);
                        }}
                      />
                    </label>
                  ))}
                </div>
              ))}
              <label className="ai-workspace__check">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                />
                我已核对内容，确认适合学习使用
              </label>
            </fieldset>
            <div className="ai-workspace__row">
              <Button disabled={busy || !reviewed || saved} onClick={() => void saveDraft()}>
                {saved ? "已保存" : locked ? "重试保存" : "确认保存到学习库"}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  try {
                    exportContent(content);
                  } catch {
                    setError("内容格式不完整，请补全后导出。");
                  }
                }}
              >
                导出当前内容
              </Button>
            </div>
          </>
        )}
      </section>
      <section className="ai-workspace__library ai-workspace__panel">
        <h2>本机 AI 学习库</h2>
        <p>
          仅保存在当前浏览器，不会云同步。已保存的记忆卡片可整批加入新的复习卡组，请定期导出备份。
        </p>
        {!library.length ? (
          <p>还没有已保存内容。</p>
        ) : (
          <ul>
            {library.map((item) => (
              <li key={item.draftId}>
                <span>{item.content.title}</span>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (canReplace()) replaceDraft(item.content);
                  }}
                >
                  复制并编辑
                </Button>
                {item.content.kind === "flashcards" ? (
                  <Button
                    disabled={busy}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `将“${item.content.title}”的 ${item.content.items.length} 张卡片加入新的复习卡组？不会覆盖现有卡组。`,
                        )
                      )
                        return;
                      try {
                        const result = importReviewedLearningDeck(item, window.localStorage);
                        setError(null);
                        setNotice(
                          result.alreadyImported
                            ? "这批卡片已加入过，未重复创建。请前往儿童端记忆卡片查看。"
                            : "整批卡片已加入。请前往儿童端 → 记忆卡片 → 今日复习。儿童端仍遵循模块权限设置。",
                        );
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : "加入失败，原卡组未改变，请重试。",
                        );
                      }
                    }}
                  >
                    加入复习卡组
                  </Button>
                ) : null}
                <Button variant="ghost" onClick={() => exportContent(item.content)}>
                  导出 {item.content.title}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
