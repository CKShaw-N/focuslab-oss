// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { addTask, readTasks, toggleTask } from "./tasks";

describe("plain-text notebook tasks", () => {
  it("reads only task lines and accepts upper-case completion", () => {
    expect(readTasks("说明\n- [ ] 阅读\n- [X] 复习\n普通 [ ] 文字")).toEqual([
      { line: 1, text: "阅读", completed: false },
      { line: 2, text: "复习", completed: true },
    ]);
  });
  it("appends without changing existing text or CRLF endings", () => {
    expect(addTask("说明\r\n正文\r\n", " 阅读 ")).toBe("说明\r\n正文\r\n- [ ] 阅读");
    expect(addTask("", "阅读")).toBe("- [ ] 阅读");
    expect(addTask("说明", "阅读")).toBe("说明\n- [ ] 阅读");
  });
  it("toggles duplicate tasks independently and preserves mixed newlines", () => {
    const body = "说明\r\n- [ ] 阅读\n- [ ] 阅读\r\n";
    const next = toggleTask(body, 2, true);
    expect(next).toBe("说明\r\n- [ ] 阅读\n- [x] 阅读\r\n");
    expect(toggleTask(next, 2, false)).toBe(body);
  });
  it("rejects invalid tasks and capacity overflow without truncation", () => {
    for (const text of [" ", "a\nb", "a".repeat(201)]) expect(() => addTask("", text)).toThrow();
    expect(addTask("a".repeat(19992), "b")).toHaveLength(20000);
    expect(() => addTask("a".repeat(19993), "b")).toThrow("容量上限");
    for (const line of [-1, 0, 1.5, 99]) expect(() => toggleTask("正文", line, true)).toThrow();
  });
});
