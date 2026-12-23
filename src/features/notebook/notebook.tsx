// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { loadNotes, saveNote, permanentlyDeleteNote, type Note } from "./store";
import { NotebookBackup } from "./notebook-backup";
import { updateTimer } from "@/features/pomodoro/timer-store";
import { addTask, readTasks, toggleTask } from "./tasks";
import { WorkspaceNavigation } from "./workspace-navigation";
import { errorMessage } from "@/lib/error-message";

function Editor({
  note,
  onSaved,
  onDirty,
}: {
  note: Note;
  onSaved: (note: Note) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState(note);
  const fieldId = useId();
  const saved = useRef(note);
  const latest = useRef(note);
  const writing = useRef(false);
  const alive = useRef(true);
  const [status, setStatus] = useState("已保存");
  const [error, setError] = useState("");
  const [taskText, setTaskText] = useState("");
  const [taskError, setTaskError] = useState("");
  const tasks = readTasks(draft.body);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const persist = useCallback(async () => {
    if (writing.current || latest.current === saved.current) return;
    writing.current = true;
    const candidate = latest.current;
    setStatus("保存中…");
    try {
      const result = await saveNote({ ...candidate, revision: saved.current.revision });
      saved.current = result;
      if (!alive.current) return;
      onSaved(result);
      setError("");
      if (latest.current === candidate) {
        latest.current = result;
        setDraft(result);
        setStatus("已保存");
        onDirty(false);
      } else setStatus("有新修改待保存");
    } catch (cause) {
      if (alive.current) {
        setError(errorMessage(cause, "保存失败"));
        setStatus("保存失败，内容仍在编辑框中");
      }
    } finally {
      writing.current = false;
    }
  }, [onSaved, onDirty]);
  // Save right away when the editor closes (for example the child taps another page in the
  // sidebar), instead of dropping edits still waiting for the debounce.
  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);
  useEffect(
    () => () => {
      void persistRef.current();
    },
    [],
  );
  useEffect(() => {
    if (status !== "有修改待保存" && status !== "有新修改待保存") return;
    const timer = setTimeout(() => {
      void persist();
    }, 600);
    return () => clearTimeout(timer);
  }, [draft, persist, status]);
  const edit = (patch: Partial<Note>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setDraft(next);
    onDirty(true);
    setStatus("有修改待保存");
  };
  return (
    <section aria-label="笔记编辑器">
      <label htmlFor={`${fieldId}-title`}>笔记标题</label>
      <input
        id={`${fieldId}-title`}
        className="input"
        maxLength={200}
        value={draft.title}
        onChange={(event) => edit({ title: event.target.value })}
      />
      <label htmlFor={`${fieldId}-category`}>笔记分类</label>
      <input
        id={`${fieldId}-category`}
        className="input"
        maxLength={80}
        value={draft.category}
        onChange={(event) => edit({ category: event.target.value })}
      />
      <label className="notebook-important">
        <input
          type="checkbox"
          checked={draft.important}
          onChange={(event) => edit({ important: event.target.checked })}
        />
        重要笔记
      </label>
      <label htmlFor={`${fieldId}-body`}>笔记正文</label>
      <textarea
        id={`${fieldId}-body`}
        className="input"
        rows={8}
        maxLength={20000}
        value={draft.body}
        onChange={(event) => edit({ body: event.target.value })}
      />
      <p role="status">{status}</p>
      <section aria-label="待办事项">
        <h2>待办事项</h2>
        <p>
          已完成 {tasks.filter((task) => task.completed).length}/{tasks.length}{" "}
          项。待办保存在正文中，可随笔记备份。
        </p>
        <label htmlFor={`${fieldId}-task`}>新待办</label>
        <input
          id={`${fieldId}-task`}
          className="input"
          maxLength={200}
          value={taskText}
          onChange={(event) => setTaskText(event.target.value)}
        />
        <Button
          disabled={!taskText.trim()}
          onClick={() => {
            try {
              edit({ body: addTask(draft.body, taskText) });
              setTaskText("");
              setTaskError("");
            } catch (cause) {
              setTaskError(errorMessage(cause, "添加失败"));
            }
          }}
        >
          添加待办
        </Button>
        {taskError && <p role="alert">{taskError}</p>}
        {tasks.map((task) => (
          <div key={task.line}>
            <label>
              <input
                type="checkbox"
                checked={task.completed}
                onChange={(event) =>
                  edit({ body: toggleTask(draft.body, task.line, event.target.checked) })
                }
              />
              {task.text}
            </label>
          </div>
        ))}
      </section>
      {error ? <p role="alert">{error}</p> : null}
      <Button onClick={() => void persist()}>立即保存 / 重试</Button>
      {error ? (
        <Button
          variant="ghost"
          onClick={() => {
            if (
              !window.confirm("放弃这次未保存的修改，并重新读取最新内容？请先复制需要保留的文字。")
            )
              return;
            // Clear the unsaved flag first so the page can reload without being blocked.
            latest.current = saved.current;
            onDirty(false);
            window.location.reload();
          }}
        >
          放弃修改并重新读取
        </Button>
      ) : null}
    </section>
  );
}

export function Notebook() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [trash, setTrash] = useState(false);
  const [focusMessage, setFocusMessage] = useState("");
  useEffect(() => {
    let active = true;
    void loadNotes()
      .then((value) => {
        if (active) {
          setNotes(value);
          setReady(true);
          const linkedId = new URLSearchParams(window.location.search).get("note");
          if (linkedId) {
            const linked = value.find((note) => note.id === linkedId && !note.deleted);
            if (linked) setSelected(linked.id);
            else setError("关联笔记不存在或已在回收站，原有笔记不会被自动重建。");
          }
        }
      })
      .catch((cause) => {
        if (active) setError(String(cause.message));
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);
  const onSaved = useCallback(
    (note: Note) => setNotes((current) => [note, ...current.filter((item) => item.id !== note.id)]),
    [],
  );
  const change = async (note: Note) => {
    setBusy(true);
    setError("");
    try {
      const result = await saveNote(note);
      onSaved(result);
      setSelected(result.deleted ? null : result.id);
    } catch (cause) {
      setError(errorMessage(cause, "操作失败"));
    } finally {
      setBusy(false);
    }
  };
  const current = notes.find((note) => note.id === selected);
  const removePermanently = async (note: Note) => {
    if (busy || dirty || !note.deleted) return;
    if (
      !window.confirm(`永久删除“${note.title || "无标题"}”？此操作无法撤销。建议先导出笔记备份。`)
    )
      return;
    setBusy(true);
    setError("");
    try {
      await permanentlyDeleteNote(note);
      setNotes((items) => items.filter((item) => item.id !== note.id));
      setSelected(null);
    } catch (cause) {
      setError(errorMessage(cause, "删除失败"));
    } finally {
      setBusy(false);
    }
  };
  const visible = notes
    .filter(
      (note) =>
        note.deleted === trash &&
        `${note.title} ${note.body} ${note.category}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) => Number(b.important) - Number(a.important) || b.updatedAt.localeCompare(a.updatedAt),
    );
  return (
    <section className={`notebook-workspace${current ? " has-note" : ""}`}>
      <WorkspaceNavigation active="notes" disabled={dirty || busy} />
      <div className="notebook-main">
        <header className="notebook-header">
          <h1>笔记</h1>
          <details className="notebook-more">
            <summary>
              <Icon name="floppy-disk" />
              更多与备份
            </summary>
            <p>
              笔记会自动保存，只存在这台设备的浏览器里，没有云同步。清理浏览器数据前，请先导出备份。
            </p>
            {!dirty ? <Link href="/child">返回学习首页</Link> : <p>请等待保存成功后再离开。</p>}
            <NotebookBackup
              disabled={!ready || dirty || busy}
              onBusy={setBusy}
              onImported={(value) => {
                setNotes(value);
                setSelected(null);
              }}
            />
          </details>
        </header>
        {error ? <p role="alert">{error}</p> : null}
        {focusMessage && <p role="status">{focusMessage}</p>}
        <div className="notebook-columns">
          <aside className="notebook-list-pane">
            {ready && (
              <p className="notebook-count">
                已使用 {notes.length}/1000 条，其中回收站{" "}
                {notes.filter((note) => note.deleted).length} 条。
              </p>
            )}
            <div className="inline-actions">
              <Button
                disabled={!ready || dirty || busy}
                onClick={() => {
                  setTrash(false);
                  void change({
                    id: crypto.randomUUID(),
                    title: "新笔记",
                    body: "",
                    category: "",
                    important: false,
                    revision: 0,
                    updatedAt: new Date().toISOString(),
                    deleted: false,
                  });
                }}
              >
                新建笔记
              </Button>
              <Button
                disabled={dirty || busy}
                variant="secondary"
                onClick={() => {
                  setTrash(!trash);
                  setSelected(null);
                }}
              >
                {trash ? "返回笔记列表" : "回收站"}
              </Button>
            </div>
            <label className="training-search">
              <span className="sr-only">搜索笔记</span>
              <Icon name="magnifying-glass" />
              <input
                className="input"
                placeholder="搜索笔记"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <nav aria-label="笔记列表">
              {visible.map((note) => (
                <div key={note.id}>
                  <Button
                    variant="ghost"
                    aria-pressed={selected === note.id}
                    disabled={dirty || busy}
                    onClick={() => setSelected(note.id)}
                  >
                    {note.important ? "★ " : ""}
                    {note.title || "无标题"}
                  </Button>
                </div>
              ))}
            </nav>
          </aside>
          <div className="notebook-layout notebook-editor-pane">
            {current ? (
              <div>
                <Button
                  className="note-back"
                  disabled={dirty || busy}
                  variant="ghost"
                  onClick={() => setSelected(null)}
                >
                  返回笔记列表
                </Button>
                {!current.deleted && (
                  <Button
                    disabled={dirty || busy}
                    variant="secondary"
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      setFocusMessage("");
                      try {
                        await updateTimer({
                          type: "context",
                          context: { topic: current.title || "无标题", noteId: current.id },
                        });
                        setFocusMessage(
                          "已关联专注主题。打开番茄钟即可开始；结束后可返回这条笔记写小结。",
                        );
                      } catch (cause) {
                        setError(errorMessage(cause, "关联失败"));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    设为专注主题
                  </Button>
                )}
                {!current.deleted ? (
                  <fieldset disabled={busy} style={{ border: 0, padding: 0, minWidth: 0 }}>
                    <Editor key={current.id} note={current} onSaved={onSaved} onDirty={setDirty} />
                  </fieldset>
                ) : (
                  <p>{current.title}（已放入回收站）</p>
                )}
                <Button
                  disabled={dirty || busy}
                  variant="secondary"
                  onClick={() => {
                    if (current.deleted || window.confirm("将笔记放入回收站？之后可以恢复。"))
                      void change({ ...current, deleted: !current.deleted });
                  }}
                >
                  {current.deleted ? "恢复笔记" : "移入回收站"}
                </Button>
                {current.deleted && (
                  <Button
                    disabled={dirty || busy}
                    variant="secondary"
                    onClick={() => void removePermanently(current)}
                  >
                    永久删除笔记
                  </Button>
                )}
              </div>
            ) : (
              <div className="workspace-empty">
                <Icon name="book-open-text" size="xl" />
                <h2>{ready ? "选择或新建一条笔记" : "正在读取笔记…"}</h2>
                {ready ? <p>记下想法、背诵内容或专注小结，打字时会自动保存。</p> : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
