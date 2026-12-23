// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useState } from "react";
import { LoadingState } from "@/components/ui";

/** Keep short permission checks quiet, without mounting protected training content. */
export function TrainingAccessLoading({ label = "正在打开训练" }: { label?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 300);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section className="training-access-pending" aria-busy="true" aria-label="加载训练">
      {slow ? (
        <LoadingState label={label} />
      ) : (
        <div className="training-access-placeholder" aria-hidden="true" />
      )}
    </section>
  );
}
