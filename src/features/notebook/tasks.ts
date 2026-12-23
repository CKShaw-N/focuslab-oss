// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

const taskPattern = /^- \[([ xX])\] (.+)$/;

export function readTasks(body: string) {
  return body.split(/\r?\n/).flatMap((line, index) => {
    const match = taskPattern.exec(line);
    return match && match[2] !== undefined ? [{ line: index, text: match[2], completed: match[1] !== " " }] : [];
  });
}

export function addTask(body: string, text: string) {
  const title = text.trim();
  if (!title || title.length > 200 || /[\r\n]/.test(title))
    throw new Error("待办内容需为 1–200 字的单行文字");
  const newline = body.includes("\r\n") ? "\r\n" : "\n";
  const next = `${body}${body && !body.endsWith("\n") ? newline : ""}- [ ] ${title}`;
  if (next.length > 20000) throw new Error("笔记正文已达容量上限，请新建笔记添加待办");
  return next;
}

export function toggleTask(body: string, line: number, completed: boolean) {
  // Keep every original line ending and all non-task text unchanged.
  const parts = body.split(/(\r?\n)/);
  const index = line * 2;
  const original = parts[index];
  if (!Number.isInteger(line) || line < 0 || original === undefined || !taskPattern.test(original))
    throw new Error("待办已变化，请重新选择");
  parts[index] = original.replace(
    taskPattern,
    (_, _state, text) => `- [${completed ? "x" : " "}] ${text}`,
  );
  return parts.join("");
}
