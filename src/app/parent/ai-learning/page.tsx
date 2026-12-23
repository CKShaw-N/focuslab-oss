// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PageHeader } from "@/components/layout/page-header";
import { ConnectedAiWorkspace } from "@/features/ai-learning/connected-ai-workspace";
import { LanguageCourseManager } from "@/features/ai-learning/language-course-manager";

export default function AiLearningPage() {
  return (
    <>
      <PageHeader
        eyebrow="学习内容"
        title="AI 学习工作台"
        description="制作记忆法、语言练习和记忆卡片。先核对，再保存；不自动发送儿童资料。"
      />
      <section className="ai-chat-panel">
        <h2>连接自己的 AI，开始聊天</h2>
        <p>填写自己的接口地址、模型和密钥，像聊天一样制作学习内容。连接设置不会随对话备份导出。</p>
        <a className="button button--primary button--md" href="/parent/ai-chat">
          打开 AI 聊天助手
        </a>
        <h3>生成后，一键使用</h3>
        <ul>
          <li>笔记：保存到儿童端专注笔记本。</li>
          <li>记忆卡片：核对后加入复习卡组。</li>
          <li>语言课程：核对后加入语言学习，在下方管理课程与备份。</li>
          <li>记忆宫殿：预览路线后保存，在儿童端开始练习。</li>
        </ul>
        <p>学习内容保存在当前浏览器；换设备前请分别导出备份。AI 回复需要人工核对。</p>
      </section>
      <LanguageCourseManager />
      <details className="ai-chat-panel">
        <summary>高级导入与草稿库</summary>
        <p>
          用于导入已有学习内容 JSON、编辑旧草稿或使用管理员配置的模型。日常自填 API
          请使用上方聊天助手。
        </p>
        <ConnectedAiWorkspace />
      </details>
    </>
  );
}
