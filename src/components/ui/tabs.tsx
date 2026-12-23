// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface TabItem {
  readonly value: string;
  readonly label: string;
  readonly content: ReactNode;
  readonly disabled?: boolean;
}

export interface TabsProps {
  readonly ariaLabel: string;
  readonly items: readonly TabItem[];
  readonly defaultValue?: string;
}

export function Tabs({ ariaLabel, defaultValue, items }: TabsProps) {
  const firstEnabledItem = items.find((item) => !item.disabled);
  const defaultItem = items.find((item) => item.value === defaultValue && !item.disabled);
  const [activeValue, setActiveValue] = useState(
    defaultItem?.value ?? firstEnabledItem?.value ?? "",
  );
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const moveFocus = (currentIndex: number, direction: 1 | -1) => {
    for (let step = 1; step <= items.length; step += 1) {
      const nextIndex = (currentIndex + direction * step + items.length) % items.length;
      const nextItem = items[nextIndex];
      if (nextItem && !nextItem.disabled) {
        tabRefs.current[nextIndex]?.focus();
        setActiveValue(nextItem.value);
        return;
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveFocus(index, 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveFocus(index, -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      const nextIndex = items.findIndex((item) => !item.disabled);
      if (nextIndex >= 0) {
        tabRefs.current[nextIndex]?.focus();
        const item = items[nextIndex];
        if (item) setActiveValue(item.value);
      }
    } else if (event.key === "End") {
      event.preventDefault();
      const reversedIndex = [...items].reverse().findIndex((item) => !item.disabled);
      const nextIndex = reversedIndex < 0 ? -1 : items.length - 1 - reversedIndex;
      if (nextIndex >= 0) {
        tabRefs.current[nextIndex]?.focus();
        const item = items[nextIndex];
        if (item) setActiveValue(item.value);
      }
    }
  };

  const activeItem =
    items.find((item) => item.value === activeValue && !item.disabled) ?? firstEnabledItem;

  return (
    <div className="tabs">
      <div aria-label={ariaLabel} className="tabs__list" role="tablist">
        {items.map((item, index) => {
          const isActive = activeItem?.value === item.value;
          const tabId = `${baseId}-tab-${item.value}`;
          const panelId = `${baseId}-panel-${item.value}`;

          return (
            <button
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              aria-controls={panelId}
              aria-selected={isActive}
              className="tabs__tab"
              disabled={item.disabled}
              id={tabId}
              key={item.value}
              role="tab"
              tabIndex={isActive ? 0 : -1}
              type="button"
              onClick={() => setActiveValue(item.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {activeItem ? (
        <div
          aria-labelledby={`${baseId}-tab-${activeItem.value}`}
          className="tabs__panel"
          id={`${baseId}-panel-${activeItem.value}`}
          role="tabpanel"
          tabIndex={0}
        >
          {activeItem.content}
        </div>
      ) : null}
    </div>
  );
}
