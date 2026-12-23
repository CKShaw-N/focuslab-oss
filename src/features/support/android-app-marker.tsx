// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect } from "react";

import { isInsideAndroidApp } from "./android-app";

/** Notes on the first page of an app session that it runs inside the Android app. */
export function AndroidAppMarker() {
  useEffect(() => {
    isInsideAndroidApp();
  }, []);
  return null;
}
