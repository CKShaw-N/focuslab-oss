import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { VisualThemeProvider } from "@/components/theme";
import { PomodoroWidget } from "@/features/pomodoro/pomodoro-widget";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "专注成长",
    template: "%s｜专注成长",
  },
  description: "面向儿童、家长与平台管理者的专注力、记忆与学习训练平台。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090a08",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html data-theme="focus-rail" lang="zh-CN" suppressHydrationWarning>
      <head>
        <link
          href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/regular/style.css"
          rel="stylesheet"
          type="text/css"
        />
        <link
          href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/fill/style.css"
          rel="stylesheet"
          type="text/css"
        />
      </head>
      <body>
        <VisualThemeProvider>
          <a className="skip-link" href="#main-content">
            跳到主要内容
          </a>
          {children}
          <PomodoroWidget />
        </VisualThemeProvider>
      </body>
    </html>
  );
}
