// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { LoadingState } from "@/components/ui";

export default function LoadingPage() {
  return (
    <main className="status-page" id="main-content">
      <LoadingState label="正在准备页面" />
    </main>
  );
}
