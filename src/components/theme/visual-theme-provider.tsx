// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { DEFAULT_VISUAL_THEME, visualThemeSchema, type VisualTheme } from "@/schemas/visual-theme";

const VISUAL_THEME_STORAGE_KEY = "focuslab.visual-theme.v1";
const VISUAL_THEME_CHANGE_EVENT = "focuslab:visual-theme-change";

interface VisualThemeContextValue {
  readonly theme: VisualTheme;
  readonly setTheme: (theme: VisualTheme) => void;
}

const VisualThemeContext = createContext<VisualThemeContextValue | null>(null);

export interface VisualThemeProviderProps {
  readonly children: ReactNode;
}

function readStoredTheme(): VisualTheme {
  const parsed = visualThemeSchema.safeParse(window.localStorage.getItem(VISUAL_THEME_STORAGE_KEY));
  return parsed.success ? parsed.data : DEFAULT_VISUAL_THEME;
}

function subscribeToTheme(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(VISUAL_THEME_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(VISUAL_THEME_CHANGE_EVENT, onStoreChange);
  };
}

export function VisualThemeProvider({ children }: VisualThemeProviderProps) {
  const theme = useSyncExternalStore(subscribeToTheme, readStoredTheme, () => DEFAULT_VISUAL_THEME);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const value = useMemo<VisualThemeContextValue>(
    () => ({
      theme,
      setTheme: (nextTheme) => {
        const parsedTheme = visualThemeSchema.parse(nextTheme);
        window.localStorage.setItem(VISUAL_THEME_STORAGE_KEY, parsedTheme);
        window.dispatchEvent(new Event(VISUAL_THEME_CHANGE_EVENT));
      },
    }),
    [theme],
  );

  return <VisualThemeContext.Provider value={value}>{children}</VisualThemeContext.Provider>;
}

export function useVisualTheme(): VisualThemeContextValue {
  const context = useContext(VisualThemeContext);
  if (!context) throw new Error("useVisualTheme 必须在 VisualThemeProvider 内使用");
  return context;
}

export { VISUAL_THEME_STORAGE_KEY };
