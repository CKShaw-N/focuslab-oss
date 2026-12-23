// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, it } from "vitest";
import { changeTaskCompletion, createTaskNote, projectTasks, taskRemarks } from "./task-domain";
const note = createTaskNote(
  " 阅读 ",
  "00000000-0000-4000-8000-000000000001",
  "2026-09-16T00:00:00.000Z",
);
it("creates deterministic compatible notes with supplied identity and time", () => {
  expect(note.title).toBe("阅读");
  expect(note.body).toBe("- [ ] 阅读");
  expect(note.revision).toBe(0);
  expect(() => createTaskNote(" ", note.id, note.updatedAt)).toThrow();
});
it("projects duplicate tasks independently and excludes trash", () => {
  const tasks = projectTasks([
    { ...note, body: "- [ ] 阅读\n- [x] 阅读" },
    { ...note, deleted: true },
  ]);
  expect(tasks).toHaveLength(2);
  expect(tasks[0]?.key).not.toBe(tasks[1]?.key);
});
it("does not mutate snapshots or advance revisions before persistence", () => {
  const changed = changeTaskCompletion(note, 0, true);
  expect(changed.body).toBe("- [x] 阅读");
  expect(note.body).toBe("- [ ] 阅读");
  expect(changed.revision).toBe(note.revision);
  expect(() => changeTaskCompletion({ ...note, deleted: true }, 0, true)).toThrow();
});
it("extracts remarks without deleting task-like prose or changing stored text", () => {
  expect(taskRemarks("说明\r\n- [ ] 阅读\r\n正文 [ ] 保留\n- [X] 已完成")).toBe(
    "说明\n正文 [ ] 保留",
  );
});
