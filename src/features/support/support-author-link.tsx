// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { isInsideAndroidApp } from "./android-app";

/** A link to the donation page, left out inside the Android app. */
export function SupportAuthorLink({ className }: { readonly className?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only state once after mount
    setShow(!isInsideAndroidApp());
  }, []);
  if (!show) return null;
  return (
    <Link className={className} href="/support">
      支持作者
    </Link>
  );
}
