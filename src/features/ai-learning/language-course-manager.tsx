// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import {
  CUSTOM_LESSONS_KEY,
  loadCustomLessons,
  type CustomLesson,
} from "@/modules/language-learning/custom-lessons";
import {
  deleteCustomCourse,
  exportCourseBackup,
  MAX_COURSE_BACKUP_BYTES,
  mergeCourseBackup,
  parseCourseBackup,
  previewCourseMerge,
} from "@/modules/language-learning/course-backup";

export function LanguageCourseManager() {
  const [courses, setCourses] = useState<CustomLesson[]>([]);
  const [incoming, setIncoming] = useState<CustomLesson[] | null>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selection = useRef({ value: 0 });
  function refresh() {
    try {
      setCourses(loadCustomLessons(localStorage));
      setReady(true);
      setError("");
    } catch {
      setReady(false);
      setIncoming(null);
      setError("课程数据无法读取，原数据未修改。请勿清除浏览器数据。");
    }
  }
  useEffect(() => {
    const selectionToken = selection.current;
    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) refresh();
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === CUSTOM_LESSONS_KEY || event.key === null) {
        setIncoming(null);
        refresh();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      mounted = false;
      selectionToken.value++;
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  let preview: ReturnType<typeof previewCourseMerge> | null = null;
  try {
    if (incoming) preview = previewCourseMerge(courses, incoming);
  } catch {
    /* Explicit capacity notice below. */
  }
  return (
    <section className="ai-chat ai-chat-panel" aria-labelledby="course-manager-title">
      <h2 id="course-manager-title">语言课程管理与备份</h2>
      <p>
        仅管理此浏览器中的自定义课程，内置课程不受影响。备份不含聊天、密钥或学习成绩；可能包含私人学习内容，请妥善保管。
      </p>
      <div className="inline-actions">
        <Button
          disabled={!ready}
          onClick={() => {
            try {
              const content = exportCourseBackup(loadCustomLessons(localStorage));
              const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
              const a = document.createElement("a");
              a.href = url;
              a.download = "focuslab-language-courses.json";
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              setMessage("已发起课程备份下载，请确认文件已保存。");
              setError("");
            } catch {
              setError("导出失败，请保留原数据并重试。");
            }
          }}
        >
          导出语言课程备份
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setIncoming(null);
            refresh();
          }}
        >
          刷新课程
        </Button>
      </div>
      <label>
        导入语言课程备份
        <input
          type="file"
          accept=".json,application/json"
          disabled={!ready}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            const token = ++selection.current.value;
            event.target.value = "";
            setIncoming(null);
            setError("");
            setMessage("");
            if (!file) return;
            try {
              if (file.size > MAX_COURSE_BACKUP_BYTES) throw new Error("size");
              const parsed = parseCourseBackup(await file.text());
              if (token === selection.current.value) setIncoming(parsed);
            } catch {
              if (token === selection.current.value)
                setError("备份无效、版本不支持或超过 8MB，未写入任何课程。");
            }
          }}
        />
      </label>
      {incoming && (
        <div>
          <h3>导入预览</h3>
          <p>{incoming.length} 个课程；同编号始终保留本地版本。</p>
          <ul>
            {incoming.map((course) => (
              <li key={course.id}>
                {course.title} · {course.items.length} 个词句
              </li>
            ))}
          </ul>
          {preview ? (
            <p>
              将新增 {preview.added} 个，跳过 {preview.skipped} 个。
            </p>
          ) : (
            <p role="alert">合并后超过 100 个课程，不能导入。</p>
          )}
          <Button
            disabled={!ready || !preview}
            onClick={() => {
              if (!incoming) return;
              try {
                const result = mergeCourseBackup(localStorage, incoming);
                setCourses(result.lessons);
                setIncoming(null);
                setMessage(`已新增 ${result.added} 个课程，保留本地并跳过 ${result.skipped} 个。`);
                setError("");
              } catch {
                setError("导入失败，未覆盖原课程。请刷新后重新预览。");
              }
            }}
          >
            确认合并课程
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              selection.current.value++;
              setIncoming(null);
            }}
          >
            取消导入
          </Button>
        </div>
      )}
      <label>
        搜索语言课程
        <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p>已使用 {courses.length}/100 个自定义课程</p>
      {error && <p role="alert">{error}</p>}
      <p role="status">{message}</p>
      {ready &&
        courses
          .filter((course) => course.title.toLowerCase().includes(query.trim().toLowerCase()))
          .map((course) => (
            <article className="ai-chat-panel" key={course.id}>
              <h3>{course.title}</h3>
              <p>{course.items.length} 个词句</p>
              <details>
                <summary>查看课程内容</summary>
                <ol>
                  {course.items.map((item, i) => (
                    <li key={i}>
                      <p>
                        {item.expression} — {item.meaning}
                      </p>
                      <p>{item.example}</p>
                      <p>
                        {item.prompt} → {item.answers.join(" / ")}
                      </p>
                    </li>
                  ))}
                </ol>
              </details>
              <Button
                variant="danger"
                onClick={() => {
                  if (
                    !window.confirm(
                      `删除“${course.title}”？课程不会进入回收站，建议先导出备份。已有学习记录将保留。`,
                    )
                  )
                    return;
                  try {
                    setCourses(deleteCustomCourse(localStorage, course));
                    setIncoming(null);
                    setMessage("课程已删除，学习记录未删除。");
                    setError("");
                  } catch {
                    setError("课程已变更或删除失败，请刷新后重新确认。原数据未覆盖。");
                  }
                }}
              >
                删除课程
              </Button>
            </article>
          ))}
      {ready && !courses.length && <p>尚无自定义课程，可先在 AI 聊天中生成并创建课程。</p>}
    </section>
  );
}
