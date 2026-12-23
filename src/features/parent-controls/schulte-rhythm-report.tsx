// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useState } from "react";

import { Card, CardBody, CardHeader } from "@/components/ui";
import { getSchulteTrainingModeStrategy, type SchulteTrainingRecord } from "@/modules/schulte-grid";
import { createBrowserSchulteRepository } from "@/services";

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} 秒`;
}

function trendLabel(record: SchulteTrainingRecord): string {
  const { fatigueChangePercent, fatigueTrend } = record.analysis;
  const change = `${fatigueChangePercent > 0 ? "+" : ""}${fatigueChangePercent}%`;
  if (fatigueTrend === "faster") return `后半段更快（${change}）`;
  if (fatigueTrend === "slower") return `后半段更慢（${change}）`;
  return "节奏稳定";
}

/**
 * The numbers for grown-ups that the child's result screen no longer shows:
 * click speed, rhythm across the round and interruptions, per saved Schulte round.
 */
export function SchulteRhythmReport() {
  const [records, setRecords] = useState<readonly SchulteTrainingRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createBrowserSchulteRepository()
      .load()
      .then((snapshot) => {
        if (!cancelled) setRecords(snapshot.records);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const recent = (records ?? [])
    .toSorted((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, 10);

  return (
    <Card aria-label="舒尔特方格节奏分析" className="schulte-rhythm-report">
      <CardHeader>
        <h2>舒尔特方格节奏分析</h2>
        <p>
          最近 10
          轮的点击速度、前后半段节奏和中断次数。只描述这台设备上保存的训练，不是医学或健康诊断。
        </p>
      </CardHeader>
      <CardBody>
        {failed ? (
          <p role="alert">暂时读不到舒尔特记录，原数据没有改动。</p>
        ) : records === null ? (
          <p>正在读取…</p>
        ) : recent.length === 0 ? (
          <p>孩子完成一轮舒尔特方格后，这里会出现详细数据。</p>
        ) : (
          <div className="schulte-rhythm-report__table">
            <table>
              <thead>
                <tr>
                  <th scope="col">完成时间</th>
                  <th scope="col">模式 · 尺寸</th>
                  <th scope="col">用时</th>
                  <th scope="col">正确率</th>
                  <th scope="col">平均点击</th>
                  <th scope="col">最慢点击</th>
                  <th scope="col">节奏变化</th>
                  <th scope="col">中断</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((record) => (
                  <tr key={record.id}>
                    <td>{new Date(record.completedAt).toLocaleString()}</td>
                    <td>
                      {getSchulteTrainingModeStrategy(record.mode).name} · {record.gridSize}×
                      {record.gridSize}
                    </td>
                    <td>{seconds(record.durationMs)}</td>
                    <td>{record.accuracy}%</td>
                    <td>{seconds(record.averageClickMs)}</td>
                    <td>{seconds(record.slowestClickMs)}</td>
                    <td>{trendLabel(record)}</td>
                    <td>{record.analysis.interruptionCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
