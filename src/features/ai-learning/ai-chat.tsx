// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import {
  chatEndpoint,
  sendDirectChat,
  type ChatMessage,
  type ChatProtocol,
} from "@/services/ai-learning/direct-chat";
import { importNotes } from "@/features/notebook/store";
import { generatedContentSchema } from "@/modules/ai-learning/contracts";
import { importReviewedLearningDeck } from "@/services/ai-learning/import-review-deck";
import { importLanguageCourse } from "@/modules/language-learning/custom-lessons";
import { ReplyEditor } from "./reply-editor";
import { PalaceReply } from "./palace-reply";
import { ChatBackup } from "./chat-backup";
import { ConnectionProfiles } from "./connection-profiles";
import { exportChatBackup } from "@/services/ai-learning/chat-backup";

type Message = ChatMessage & { id: string; edited?: boolean };
export function AiChat() {
  const [endpoint, setEndpoint] = useState("");
  const [protocol, setProtocol] = useState<ChatProtocol>("compatible");
  const [model, setModel] = useState("");
  const [key, setKey] = useState("");
  const [consent, setConsent] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [applied, setApplied] = useState<string[]>([]);
  const [editing, setEditing] = useState<Message | null>(null);
  const pending = useRef(false);
  const saving = useRef(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  function changeConnection(update: () => void) {
    update();
    setConsent(false);
  }
  async function send() {
    if (
      pending.current ||
      !consent ||
      !prompt.trim() ||
      ((protocol === "anthropic" || protocol === "gemini") && !key.trim())
    )
      return;
    const context = messages.filter((message) => !message.edited);
    if (
      context.length >= 40 ||
      context.reduce((sum, message) => sum + message.content.length, 0) + prompt.trim().length >
        60000
    ) {
      setStatus("对话超过发送上限，请先导出对话，再清空并开始新对话。当前输入和消息仍保留。");
      return;
    }
    let url: string;
    try {
      url = chatEndpoint(endpoint, location.protocol, protocol);
    } catch {
      setStatus(
        "接口地址与所选协议不匹配或不安全。兼容接口通常以 /v1 结尾；Ollama 使用根地址或 /api/chat；Claude 使用根地址或 /v1/messages；Gemini 使用根地址或 /v1beta。HTTP 本地接口仅可在本地 HTTP 页面连接。",
      );
      return;
    }
    const user: Message = { id: crypto.randomUUID(), role: "user", content: prompt.trim() };
    const next = [...messages, user];
    try {
      // Reserve one maximum-size response, including worst-case JSON escaping.
      exportChatBackup([
        ...next,
        { id: crypto.randomUUID(), role: "assistant", content: "\u0000".repeat(20000) },
      ]);
    } catch {
      setStatus("对话已接近备份容量上限，请先导出对话，再清空并开始新对话。当前输入和编辑仍保留。");
      return;
    }
    pending.current = true;
    setBusy(true);
    setStatus("");
    const controller = new AbortController();
    abort.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 60000);
    try {
      const response = await sendDirectChat(
        { endpoint: url, model, key, protocol },
        next.filter((message) => !message.edited).map(({ role, content }) => ({ role, content })),
        controller.signal,
        fetch,
        location.protocol,
      );
      if (!controller.signal.aborted) {
        setMessages([...next, { id: crypto.randomUUID(), role: "assistant", content: response }]);
        setPrompt("");
      }
    } catch (error) {
      setStatus(
        error instanceof Error && error.message.startsWith("连接")
          ? error.message
          : "请求未完成。输入仍保留，请检查配置或稍后重试。",
      );
    } finally {
      clearTimeout(timeout);
      pending.current = false;
      setBusy(false);
      abort.current = null;
    }
  }
  async function applyMessage(message: Message, kind: "note" | "cards" | "language") {
    if (saving.current) return;
    if (
      !window.confirm(
        kind === "note"
          ? "确认已核对内容，将这条回答存为本地笔记？"
          : kind === "language"
            ? "确认已核对表达、练习问题和参考答案，创建本地语言课程？"
            : "确认已核对卡片内容，将其加入本地记忆卡片？",
      )
    )
      return;
    saving.current = true;
    try {
      if (kind === "note") {
        await importNotes([
          {
            id: message.id,
            title: message.content.slice(0, 60),
            body: message.content,
            category: "AI 学习",
            important: false,
            revision: 0,
            updatedAt: new Date().toISOString(),
            deleted: false,
          },
        ]);
        setStatus("已存入笔记本；同一回答不会重复新增。");
      } else {
        const raw = message.content
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, "");
        const content = generatedContentSchema.parse(JSON.parse(raw));
        if (kind === "language") {
          importLanguageCourse(localStorage, message.id, content);
          setStatus("已创建语言课程，返回儿童端后可在语言学习中选择。");
        } else {
          if (content.kind !== "flashcards") throw new Error("not cards");
          importReviewedLearningDeck(
            { draftId: message.id, revision: 0, content, savedAt: new Date().toISOString() },
            localStorage,
          );
          setStatus("已加入记忆卡片，可前往儿童端复习。");
        }
      }
      setApplied((current) => [...current, `${message.id}:${kind}`]);
    } catch {
      setStatus(
        kind === "language"
          ? "未写入：请使用语言课程模板，参考答案限 200 字符，并检查本地存储。原有课程未覆盖。"
          : kind === "cards"
            ? "未写入：请使用卡片生成模板，核对 JSON 格式及本地存储状态。原有卡片未覆盖。"
            : "笔记未能保存，请保留回答并重试。原有笔记未覆盖。",
      );
    } finally {
      saving.current = false;
    }
  }
  return (
    <section className="ai-chat" aria-label="AI 聊天助手">
      <h1>AI 聊天助手</h1>
      <p>自己的接口，自己的学习内容。密钥与聊天只留在当前页面内存中，刷新后清空。</p>
      <ChatBackup
        messages={messages}
        busy={busy}
        onRestore={(restored) => {
          setMessages(
            restored.map(({ edited, ...message }) => ({
              ...message,
              ...(edited === undefined ? {} : { edited }),
            })),
          );
          setKey("");
          setConsent(false);
          setPrompt("");
          setEditing(null);
          setApplied([]);
          setStatus("");
        }}
      />
      <details open className="ai-chat-panel">
        <summary>连接设置</summary>
        <ConnectionProfiles
          endpoint={endpoint}
          model={model}
          protocol={protocol}
          busy={busy}
          onApply={(profile) => {
            if (pending.current) return;
            setEndpoint(profile.endpoint);
            setModel(profile.model);
            setProtocol(profile.protocol);
            setKey("");
            setConsent(false);
          }}
        />
        <label>
          接口协议
          <select
            value={protocol}
            disabled={busy}
            onChange={(event) =>
              changeConnection(() => {
                setProtocol(event.target.value as ChatProtocol);
                setKey("");
              })
            }
          >
            <option value="compatible">兼容 Chat Completions</option>
            <option value="ollama">Ollama 原生接口</option>
            <option value="anthropic">Claude 原生接口（Messages）</option>
            <option value="gemini">Gemini 原生接口</option>
          </select>
        </label>
        <label>
          接口基础地址
          <input
            disabled={busy}
            placeholder={
              protocol === "ollama"
                ? "http://localhost:11434"
                : protocol === "anthropic"
                  ? "https://api.anthropic.com"
                  : protocol === "gemini"
                    ? "https://generativelanguage.googleapis.com"
                    : "https://你的服务商/v1"
            }
            value={endpoint}
            onChange={(e) => changeConnection(() => setEndpoint(e.target.value))}
          />
        </label>
        <label>
          模型名称
          <input
            disabled={busy}
            value={model}
            onChange={(e) => changeConnection(() => setModel(e.target.value))}
          />
        </label>
        <label>
          API Key（本地模型可留空）
          <input
            type="password"
            autoComplete="off"
            disabled={busy}
            value={key}
            onChange={(e) => changeConnection(() => setKey(e.target.value))}
          />
        </label>
        <p>
          请只填写可信服务商地址。密钥与本次对话将直接发送到该地址，不经过平台服务器。云端模型可能收费；服务商必须允许浏览器跨域请求。
        </p>
        <p>
          本地 Ollama 原生协议填写 http://localhost:11434，兼容协议填写
          http://localhost:11434/v1；线上 HTTPS 页面不支持此 HTTP 直连。Claude 原生协议需要 API
          Key，地址可使用 https://api.anthropic.com 或支持 Messages 协议的服务商。
        </p>
        {protocol === "gemini" && (
          <p>
            Gemini 地址填写 https://generativelanguage.googleapis.com
            或兼容服务商根地址；模型名称单独填写。需要 API Key，不要把密钥放进地址。
          </p>
        )}
        <label className="ai-chat-consent">
          <input
            type="checkbox"
            disabled={busy}
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          我信任上述地址，同意发送当前对话及密钥。更换服务商会发送当前对话，请先清空不想分享的内容。
        </label>
      </details>
      <div className="inline-actions">
        <Button
          disabled={busy}
          variant="secondary"
          onClick={() =>
            setPrompt(
              '请根据我接下来提供的学习材料，设计熟悉房间中的二维记忆宫殿，包含 2–12 个地点，每站一个清晰联想。只输出 JSON：{"kind":"memory-palace","title":"我的记忆路线","places":[{"name":"门口","content":"待记忆内容","association":"生动联想"},{"name":"书桌","content":"另一项内容","association":"生动联想"}]}。标题不超过 80 字符，地点名称不超过 60 字符，内容和联想各不超过 1000 字符。不要包含个人隐私。学习材料：',
            )
          }
        >
          生成记忆宫殿
        </Button>
        <Button
          disabled={busy}
          variant="secondary"
          onClick={() =>
            setPrompt(
              '请制作一组英语入门课程，包含 3 个词句。只输出 JSON，不要代码块，格式：{"kind":"language","title":"日常英语","items":[{"expression":"Hello","meaning":"你好","example":"Hello, Anna!","practiceQuestion":"用英语说你好","answer":"Hello"}]}。每个参考答案不超过 200 字符，问题应适合按该答案精确匹配。',
            )
          }
        >
          生成语言课程
        </Button>
        <Button
          disabled={busy}
          variant="secondary"
          onClick={() =>
            setPrompt(
              '请为英语入门生成 5 张卡片。只输出 JSON，不要代码块，格式：{"kind":"flashcards","title":"英语入门","items":[{"frontText":"问题","backText":"答案","mnemonicHint":"记忆提示"}]}。',
            )
          }
        >
          生成记忆卡片
        </Button>
        <Button
          disabled={busy}
          variant="secondary"
          onClick={() => setPrompt("请帮我为以下内容设计记忆法，并给出回忆问题：")}
        >
          设计记忆法
        </Button>
        <Button
          disabled={busy}
          variant="secondary"
          onClick={() => setPrompt("请作为语言学习伙伴，教我三个日常英语表达并与我练习。")}
        >
          语言练习
        </Button>
        <Button
          disabled={busy}
          variant="ghost"
          onClick={() => {
            if (!window.confirm("清空当前对话和密钥？已保存的学习内容不受影响。")) return;
            setMessages([]);
            setKey("");
            setPrompt("");
            setConsent(false);
            setApplied([]);
            setEditing(null);
            setStatus("");
          }}
        >
          清空对话和密钥
        </Button>
      </div>
      <div className="ai-chat-messages" aria-label="对话内容">
        {messages.length === 0 && (
          <p>先连接模型，再描述你想学什么。生成的回答可以一键保存或加入卡片。</p>
        )}
        {messages.map((message) => (
          <article key={message.id} className="ai-chat-panel">
            <h2>
              {message.role === "user"
                ? "你"
                : message.edited
                  ? "本地编辑副本（未发送给 AI）"
                  : "AI"}
            </h2>
            <div className="ai-chat-text">{message.content}</div>
            {message.role === "assistant" && <PalaceReply id={message.id} text={message.content} />}
            {message.role === "assistant" && (
              <div className="inline-actions">
                <Button
                  disabled={busy}
                  variant="secondary"
                  onClick={() => {
                    if (editing && !window.confirm("放弃当前未保留的编辑？")) return;
                    setEditing(message);
                  }}
                >
                  编辑副本
                </Button>
                <Button
                  disabled={applied.includes(`${message.id}:language`)}
                  onClick={() => void applyMessage(message, "language")}
                >
                  创建语言课程
                </Button>
                <Button
                  disabled={applied.includes(`${message.id}:note`)}
                  onClick={() => void applyMessage(message, "note")}
                >
                  存为笔记
                </Button>
                <Button
                  disabled={applied.includes(`${message.id}:cards`)}
                  onClick={() => void applyMessage(message, "cards")}
                >
                  加入记忆卡片
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
      {editing && (
        <ReplyEditor
          key={editing.id}
          disabled={busy}
          text={editing.content}
          onCancel={() => setEditing(null)}
          onSave={(content) => {
            if (pending.current) return;
            const updated: Message[] = [
              ...messages,
              { id: crypto.randomUUID(), role: "assistant", content, edited: true },
            ];
            try {
              exportChatBackup(updated);
            } catch {
              setStatus(
                "无法保留副本：对话达到备份容量上限。请先导出当前对话；本次编辑仍保留，可缩短内容后重试。",
              );
              return;
            }
            setMessages(updated);
            setEditing(null);
            setStatus("已保留本地编辑副本，请选择保存用途。");
          }}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor="ai-chat-message">发送消息</label>
        <textarea
          id="ai-chat-message"
          maxLength={6000}
          disabled={busy}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div className="inline-actions">
          <Button
            type="submit"
            disabled={
              busy ||
              !consent ||
              !prompt.trim() ||
              !endpoint.trim() ||
              !model.trim() ||
              ((protocol === "anthropic" || protocol === "gemini") && !key.trim())
            }
          >
            {busy ? "正在等待回答…" : "发送"}
          </Button>
          {busy && <Button onClick={() => abort.current?.abort()}>停止</Button>}
        </div>
      </form>
      <p role="status">{status}</p>
      <nav className="inline-actions">
        <p>
          查看已保存内容：先使用页面顶部“退出监护”返回儿童端，再打开笔记本或记忆卡片。离开聊天页会清空对话和密钥。
        </p>
        <a href="/parent/ai-learning">内容导入与学习库</a>
      </nav>
    </section>
  );
}
