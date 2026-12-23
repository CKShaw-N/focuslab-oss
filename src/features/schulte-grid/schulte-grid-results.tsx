// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { useEffect, useRef } from "react";
import { SessionEnd } from "@/components/training";
import type {
  SchulteModeResult,
  SchulteSessionState,
  SchulteTrainingAnalysis,
} from "@/modules/schulte-grid";

export interface SchulteGridResultSummary {
  readonly accuracy: number;
  readonly averageClickMs: number;
  readonly slowestClickMs: number;
  readonly analysis: SchulteTrainingAnalysis;
  readonly modeResult: SchulteModeResult;
}

export interface SchulteGridResultsProps {
  readonly onSave: () => void;
  readonly onAgain: () => void;
  readonly result: SchulteGridResultSummary;
  readonly saved: boolean;
  readonly saving: boolean;
  readonly saveFailed: boolean;
  readonly session: SchulteSessionState;
  /** Best earlier time for the same mode and size, if any. */
  readonly previousBestMs: number | null;
}

function formatMilliseconds(value: number): string {
  return `${(value / 1000).toFixed(1)} 秒`;
}

function highlightLine(elapsedMs: number, previousBestMs: number | null): string {
  if (previousBestMs === null) return "第一次完成这个难度，记住这个成绩吧！";
  const diff = (previousBestMs - elapsedMs) / 1000;
  if (diff >= 0.1) return `比之前最好成绩快了 ${diff.toFixed(1)} 秒，新纪录！`;
  if (diff > -1) return "和之前最好成绩差不多，很稳！";
  return `离最好成绩还差 ${(-diff).toFixed(1)} 秒，再来一次试试？`;
}

export function SchulteGridResults({
  onAgain,
  onSave,
  previousBestMs,
  result,
  saveFailed,
  saved,
  saving,
  session,
}: SchulteGridResultsProps) {
  // Save the finished round once, by itself, so the child can go straight on.
  const autoSaved = useRef(false);
  useEffect(() => {
    if (autoSaved.current || saved || saving) return;
    autoSaved.current = true;
    onSave();
  }, [onSave, saved, saving]);
  return (
    <SessionEnd
      details={<SchulteDetails result={result} session={session} />}
      facts={[
        { label: "用时", value: formatMilliseconds(session.elapsedBeforeRunMs) },
        { label: "正确率", value: `${result.accuracy}%` },
      ]}
      highlight={highlightLine(session.elapsedBeforeRunMs, previousBestMs)}
      onAgain={onAgain}
      onRetrySave={onSave}
      saveState={saving ? "saving" : saved ? "saved" : saveFailed ? "failed" : null}
      titleId="schulte-results-title"
    />
  );
}

function SchulteDetails({
  result,
  session,
}: {
  readonly result: SchulteGridResultSummary;
  readonly session: SchulteSessionState;
}) {
  return (
    <div className="schulte-results">
      <p>
        {result.modeResult.headline}：{result.modeResult.summary}
      </p>
      <dl>
        <div>
          <dt>总用时</dt>
          <dd>{formatMilliseconds(session.elapsedBeforeRunMs)}</dd>
        </div>
        <div>
          <dt>正确率</dt>
          <dd>{result.accuracy}%</dd>
        </div>
      </dl>
      <p className="schulte-results__note">节奏分析等更详细的数据在家长端的“成长报告”里。</p>
    </div>
  );
}
