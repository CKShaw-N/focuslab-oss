// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Metadata } from "next";
import Link from "next/link";

import { SupportPanel } from "@/features/support";

export const metadata: Metadata = {
  title: "支持作者",
  description: "用微信赞赏支持 FocusLab 继续维护。",
};

/** A voluntary appreciation page for parents. Nothing in FocusLab depends on it. */
export default function SupportPage() {
  return (
    <main className="privacy-page support-page" id="main-content">
      <article className="privacy-page__article">
        <p className="privacy-page__eyebrow">给家长</p>
        <h1>支持作者</h1>
        <p className="privacy-page__lead">
          如果 FocusLab
          对你和孩子有帮助，可以用微信赞赏支持我继续维护。赞赏完全自愿，不影响任何功能的使用。
        </p>
        <SupportPanel />
        <p className="privacy-page__back">
          <Link className="button button--secondary button--md" href="/child">
            返回首页
          </Link>
        </p>
      </article>
    </main>
  );
}
