// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";
import { Icon } from "@/components/ui";

export function WorkspaceNavigation({
  active,
  disabled = false,
}: {
  active: "tasks" | "notes";
  disabled?: boolean;
}) {
  return (
    <nav className="task-rail" aria-label="学习工具">
      {(
        [
          { href: "/child", text: "学习首页", icon: "house" },
          { href: "/child/tasks", text: "待办", icon: "check-square" },
          { href: "/child/notebook", text: "笔记", icon: "book-open-text" },
        ] as const
      ).map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-disabled={disabled || undefined}
          onClick={(event) => {
            if (disabled) event.preventDefault();
          }}
          aria-current={
            item.href === (active === "tasks" ? "/child/tasks" : "/child/notebook")
              ? "page"
              : undefined
          }
        >
          <Icon name={item.icon} />
          <span>{item.text}</span>
        </Link>
      ))}
    </nav>
  );
}
