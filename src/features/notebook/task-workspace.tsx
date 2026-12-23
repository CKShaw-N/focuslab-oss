// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { updateTimer } from "@/features/pomodoro/timer-store";
import type { Note } from "./store";
import {
  changeTaskCompletion,
  createTaskNote,
  projectTasks,
  taskRemarks,
  type TaskNoteRepository,
} from "./task-domain";
import { browserTaskRepository } from "./task-repository";
import { WorkspaceNavigation } from "./workspace-navigation";
import { errorMessage } from "@/lib/error-message";

export function TaskWorkspace({
  repository = browserTaskRepository,
}: {
  repository?: TaskNoteRepository;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [undo, setUndo] = useState<{ note: Note; line: number } | null>(null);
  useEffect(() => {
    let active = true;
    void repository
      .load()
      .then((items) => {
        if (active) {
          setNotes(items);
          setReady(true);
        }
      })
      .catch((cause: Error) => {
        if (active) setError(cause.message);
      });
    return () => {
      active = false;
    };
  }, [repository]);
  const tasks = projectTasks(notes);
  const current = tasks.find((task) => task.key === selected);
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause, "操作失败，原数据已保留"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const replace = (note: Note) =>
    setNotes((items) => [note, ...items.filter((item) => item.id !== note.id)]);
  const complete = (task: (typeof tasks)[number], checked: boolean) =>
    void run(async () => {
      const saved = await repository.save(changeTaskCompletion(task.note, task.line, checked));
      replace(saved);
      setUndo(checked ? { note: saved, line: task.line } : null);
      setMessage(checked ? "任务已完成" : "已恢复为未完成");
    });
  const row = (task: (typeof tasks)[number]) => (
    <div className={`task-row${selected === task.key ? " is-selected" : ""}`} key={task.key}>
      <input
        type="checkbox"
        aria-label={`完成：${task.text}`}
        checked={task.completed}
        disabled={busy}
        onChange={(event) => complete(task, event.target.checked)}
      />
      <button className="task-row-title" onClick={() => setSelected(task.key)}>
        {task.text}
      </button>
    </div>
  );
  return (
    <section className={`task-workspace${current ? " has-detail" : ""}`} aria-label="待办工作区">
      <WorkspaceNavigation active="tasks" disabled={busy} />
      <section className="task-list" aria-label="待办列表">
        <header>
          <h1>待办</h1>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              const saved = await repository.save(
                createTaskNote(title, crypto.randomUUID(), new Date().toISOString()),
              );
              replace(saved);
              setTitle("");
              input.current?.focus();
              setSelected(`${saved.id}:0`);
              setMessage("待办已保存");
            });
          }}
        >
          <input
            ref={input}
            className="input"
            aria-label="快速添加待办"
            placeholder="要做什么？"
            maxLength={200}
            value={title}
            disabled={!ready}
            // Read-only rather than disabled while saving, so the cursor stays here for the next task.
            readOnly={busy}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button type="submit" disabled={!ready || busy || !title.trim()}>
            添加
          </Button>
        </form>
        {!ready && !error && <p>正在读取待办…</p>}
        {ready && !tasks.some((task) => !task.completed) && (
          <p className="task-empty">没有未完成任务。添加一件想做的事吧。</p>
        )}
        {tasks.filter((task) => !task.completed).map(row)}
        <details className="task-completed">
          <summary>已完成（{tasks.filter((task) => task.completed).length}）</summary>
          {tasks.filter((task) => task.completed).map(row)}
        </details>
        <p className="task-storage-note">仅保存在本浏览器；待办随笔记一起备份。</p>
      </section>
      <section className="task-detail" aria-label="待办详情">
        {current ? (
          <>
            <button className="task-back" onClick={() => setSelected(null)}>
              返回待办
            </button>
            <h2>{current.text}</h2>
            <div className="task-detail-section">
              <h3>备注</h3>
              <p className="task-note-body">
                {taskRemarks(current.note.body) || "暂无备注，可在关联笔记中补充。"}
              </p>
            </div>
            <div className="task-detail-section">
              <h3>关联笔记</h3>
              <Link className="task-note-link" href={`/child/notebook?note=${current.note.id}`}>
                {current.note.title || "无标题"}
              </Link>
            </div>
            <Button
              disabled={busy || current.completed}
              onClick={() =>
                void run(async () => {
                  await updateTimer({
                    type: "context",
                    context: { topic: current.text.slice(0, 200), noteId: current.note.id },
                  });
                  setMessage("已设为专注主题，请在番茄钟中点击开始。");
                })
              }
            >
              设为专注主题
            </Button>
          </>
        ) : (
          <div className="task-empty workspace-empty">
            <Icon name="check-square" size="xl" />
            <h2>从一件小事开始</h2>
            <p>选中一条待办，可以写备注，或者直接开始一轮专注。</p>
          </div>
        )}
      </section>
      <div className="task-feedback">
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {undo && (
          <Button
            disabled={busy}
            variant="secondary"
            onClick={() =>
              void run(async () => {
                const saved = await repository.save(
                  changeTaskCompletion(undo.note, undo.line, false),
                );
                replace(saved);
                setUndo(null);
                setMessage("已撤销完成");
              })
            }
          >
            撤销完成
          </Button>
        )}
      </div>
    </section>
  );
}
