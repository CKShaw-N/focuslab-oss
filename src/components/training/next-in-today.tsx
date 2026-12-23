// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { Icon } from "@/components/ui";

import { isLastInToday, nextInToday } from "./today-sequence";

const noop = () => () => {};
const readLocation = () => `${window.location.pathname}${window.location.search}`;

/** Under a finished round: go straight on to the next thing on today's list. */
export function NextInToday() {
  const location = useSyncExternalStore(noop, readLocation, () => "");
  if (!location) return null;
  const url = new URL(location, "https://focuslab.local");
  const next = nextInToday(url.pathname, url.search);
  if (next) {
    return (
      <Link className="button button--primary button--lg session-end__next" href={next.href}>
        <span>
          下一项：{next.name}
          <small>
            （{next.position} / {next.total}）
          </small>
          <Icon name="arrow-right" />
        </span>
      </Link>
    );
  }
  if (isLastInToday(url.pathname, url.search)) {
    return <p className="session-end__today-done">今天的练习都做完了，真厉害！</p>;
  }
  return null;
}
