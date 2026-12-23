// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { VisualThemeProvider } from "@/components/theme";
import { OfflineNotice, ServiceWorkerRegistration } from "@/features/connectivity";
import { PomodoroWidget } from "@/features/pomodoro/pomodoro-widget";
import { AndroidAppMarker } from "@/features/support";

// Icon fonts ship with the app, so icons still show offline or where the CDN is slow.
import "@phosphor-icons/web/regular/style.css";
import "@phosphor-icons/web/fill/style.css";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "专注成长",
    template: "%s｜专注成长",
  },
  description: "面向儿童、家长与平台管理者的专注力、记忆与学习训练平台。",
  applicationName: "专注成长",
  appleWebApp: { capable: true, title: "专注成长", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090a08",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html data-theme="focus-rail" lang="zh-CN" suppressHydrationWarning>
      <body>
        <VisualThemeProvider>
          <a className="skip-link" href="#main-content">
            跳到主要内容
          </a>
          {children}
          <PomodoroWidget />
          <OfflineNotice />
          <AndroidAppMarker />
          <ServiceWorkerRegistration enabled={process.env.NODE_ENV === "production"} />
        </VisualThemeProvider>
      </body>
    </html>
  );
}
