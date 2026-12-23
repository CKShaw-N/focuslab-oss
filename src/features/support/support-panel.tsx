// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { isInsideAndroidApp } from "./android-app";

/** The WeChat appreciation code, shown on the website only. */
export function SupportPanel() {
  const [state, setState] = useState<"checking" | "web" | "app">("checking");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only state once after mount
    setState(isInsideAndroidApp() ? "app" : "web");
  }, []);

  if (state === "checking") return null;
  if (state === "app") {
    return (
      <p className="support-page__note">
        谢谢你使用 FocusLab。
        <Link href="/child">返回首页</Link>
      </p>
    );
  }
  return (
    <figure className="support-page__qr">
      <Image
        alt="微信赞赏码"
        height={429}
        src="/support/wechat-donate-qr.png"
        unoptimized
        width={422}
      />
      <figcaption>用微信扫一扫，或长按图片识别</figcaption>
    </figure>
  );
}
