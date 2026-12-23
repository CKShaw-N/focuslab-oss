// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader } from "@/components/ui";
import { lessons, loadLanguageHistory } from "@/modules/language-learning/learning";
import { loadPalaces } from "@/modules/memory-palace/palace";
import { LanguageHistoryBackup } from "./language-history-backup";

type Entry = {
  id: string;
  title: string;
  completedAt: string;
  seconds: number;
  correct: number;
  total: number;
};
type Source = { entries: Entry[]; error: boolean };
export function summarizeLearning(entries: Entry[], days: number, now: number) {
  const selected = entries
    .filter((entry) => {
      const time = Date.parse(entry.completedAt);
      return time <= now && (!days || time >= now - days * 86400000);
    })
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  const correct = selected.reduce((sum, entry) => sum + entry.correct, 0);
  const total = selected.reduce((sum, entry) => sum + entry.total, 0);
  return {
    entries: selected,
    seconds: selected.reduce((sum, entry) => sum + entry.seconds, 0),
    correct,
    total,
    percent: total ? Math.round((correct / total) * 100) : null,
  };
}
export function learningReportCsv(language: Entry[], palace: Entry[], days: number, now: number) {
  const rows: (string | number)[][] = [
    ["模块", "名称", "完成时间（UTC）", "用时（秒）", "结果类型", "记住或答对数量", "总数量"],
  ];
  for (const [kind, entries] of [
    ["language", language],
    ["palace", palace],
  ] as const) {
    for (const entry of summarizeLearning(entries, days, now).entries) {
      rows.push([
        kind === "language" ? "语言学习" : "记忆宫殿",
        entry.title,
        entry.completedAt,
        entry.seconds,
        kind === "language" ? "参考答案匹配" : "学习者自评",
        entry.correct,
        entry.total,
      ]);
    }
  }
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            let text = String(value);
            if (/^[\s\u0000-\u001f]*[=+@-]/u.test(text)) text = "'" + text;
            return '"' + text.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n")
  );
}
function readSources(): { language: Source; palace: Source } {
  let language: Source = { entries: [], error: false };
  let palace: Source = { entries: [], error: false };
  try {
    language.entries = loadLanguageHistory(localStorage).records.map((record) => ({
      id: record.id,
      title:
        record.lessonTitle ??
        lessons.find((lesson) => lesson.id === record.lessonId)?.title ??
        "自定义课程",
      completedAt: record.completedAt,
      seconds: record.seconds,
      correct: record.attempts.filter((attempt) => attempt.correct).length,
      total: record.attempts.length,
    }));
  } catch {
    language = { entries: [], error: true };
  }
  try {
    palace.entries = loadPalaces(localStorage).records.map((record) => ({
      id: record.id,
      title: record.title,
      completedAt: record.completedAt,
      seconds: record.seconds,
      correct: record.recalled.filter(Boolean).length,
      total: record.recalled.length,
    }));
  } catch {
    palace = { entries: [], error: true };
  }
  return { language, palace };
}
export function LocalLearningReports() {
  const [sources, setSources] = useState<ReturnType<typeof readSources> | null>(null);
  const [days, setDays] = useState(7);
  const [now, setNow] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  function refresh() {
    setSources(readSources());
    setNow(Date.now());
  }
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) refresh();
    });
    window.addEventListener("storage", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return (
    <section className="local-learning-reports" aria-label="本地学习报告">
      <h2>本地学习报告</h2>
      <p>汇总此浏览器已保存的学习记录，尚未按儿童账号区分。共用设备上的记录可能来自不同使用者。</p>
      <div className="inline-actions">
        <label>
          学习记录范围
          <select value={days} onChange={(event) => setDays(Number(event.target.value))}>
            <option value={7}>最近 7 天</option>
            <option value={30}>最近 30 天</option>
            <option value={0}>全部记录</option>
          </select>
        </label>
        <Button variant="secondary" onClick={refresh}>
          刷新学习报告
        </Button>
        <Button
          variant="secondary"
          disabled={!sources || sources.language.error || sources.palace.error}
          onClick={() => {
            try {
              const latest = readSources();
              if (latest.language.error || latest.palace.error) {
                setSources(latest);
                setExportStatus("部分记录无法读取，请刷新或检查数据后重新导出。");
                return;
              }
              const time = Date.now();
              setSources(latest);
              setNow(time);
              const csv = learningReportCsv(
                latest.language.entries,
                latest.palace.entries,
                days,
                time,
              );
              const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
              const link = document.createElement("a");
              link.href = url;
              link.download = `focuslab-learning-report-${days ? `${days}-days` : "all"}.csv`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setExportStatus("已发起报告下载，请确认保存文件。文件包含学习内容名称，请妥善保管。");
            } catch {
              setExportStatus("报告导出失败，请稍后重试。");
            }
          }}
        >
          导出学习报告
        </Button>
      </div>
      {exportStatus && <p role="status">{exportStatus}</p>}
      {!sources ? (
        <p role="status">正在读取学习记录</p>
      ) : (
        <div className="parent-grid">
          {(["language", "palace"] as const).map((kind) => {
            const source = sources[kind];
            const summary = summarizeLearning(source.entries, days, now);
            const title = kind === "language" ? "语言学习" : "记忆宫殿";
            return (
              <Card key={kind}>
                <CardHeader>
                  <Badge tone="primary">{title}</Badge>
                  <h3>{title}记录</h3>
                </CardHeader>
                <CardBody>
                  {source.error ? (
                    <p role="alert">
                      {title}记录暂时无法读取，原数据已保留。请检查备份或刷新重试。
                    </p>
                  ) : (
                    <>
                      <dl className="parent-stats">
                        <div>
                          <dt>已保存次数</dt>
                          <dd>{summary.entries.length}</dd>
                        </div>
                        <div>
                          <dt>累计用时</dt>
                          <dd>
                            {Math.floor(summary.seconds / 60)} 分 {summary.seconds % 60} 秒
                          </dd>
                        </div>
                        <div>
                          <dt>{kind === "language" ? "参考答案匹配率" : "自评记住比例"}</dt>
                          <dd>{summary.percent === null ? "暂无记录" : `${summary.percent}%`}</dd>
                        </div>
                      </dl>
                      <p>
                        {kind === "language"
                          ? "按参考答案匹配结果汇总，不代表综合语言能力。"
                          : "由学习者自评，不能与语言练习的答案匹配率直接比较。"}{" "}
                        只统计完成并保存的训练。
                      </p>
                      {summary.entries.length ? (
                        <ul className="parent-report-list">
                          {summary.entries.slice(0, 10).map((entry) => (
                            <li key={entry.id}>
                              <span>
                                {entry.title} · {kind === "language" ? "答对" : "自评记住"}{" "}
                                {entry.correct}/{entry.total}
                                <br />
                                <small>
                                  {new Date(entry.completedAt).toLocaleString()} · {entry.seconds}{" "}
                                  秒
                                </small>
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>所选范围内暂无已保存的训练记录。</p>
                      )}
                    </>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
      <LanguageHistoryBackup onRestored={refresh} />
    </section>
  );
}
