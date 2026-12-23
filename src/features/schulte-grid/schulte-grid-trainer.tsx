// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { createPortal } from "react-dom";
import { useTrainingFocus } from "@/features/training-focus/use-training-focus";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { FocusBar, TrainingPageHeader } from "@/components/training";
import { Button, Icon, LoadingState, Select, Switch } from "@/components/ui";
import { useChildTrainingPermission } from "@/features/child-home";
import { evaluateTrainingAccess, permissionDenialLabels } from "@/permissions";
import {
  SCHULTE_GRID_SIZES,
  SCHULTE_TRAINING_MODES,
  analyzeSchulteSession,
  calculateAverage,
  calculateSchulteAccuracy,
  createInitialSchulteSession,
  createSchulteTrainingRecord,
  firstEnabledSchulteMode,
  firstEnabledSchulteSize,
  getSchulteElapsedMs,
  getSchulteTrainingModeStrategy,
  schulteGridSizeSchema,
  schulteSessionReducer,
  schulteTrainingModeSchema,
  type RandomSource,
  type SchulteGridSize,
  type SchulteRepository,
  type SchulteSessionAction,
  type SchulteSessionState,
  type SchulteSettings,
  type SchulteTrainingRecord,
  type SchulteTrainingMode,
} from "@/modules/schulte-grid";
import { createBrowserSchulteRepository } from "@/services";

import { SchulteGridBoard } from "./schulte-grid-board";
import { SchulteDataBackup } from "./schulte-data-backup";
import { isArithmeticMode } from "@/modules/schulte-grid/modes/arithmetic";
import { SchulteGridResults } from "./schulte-grid-results";
import { useSchulteGridLayout } from "./use-schulte-grid-layout";
import { errorMessage } from "@/lib/error-message";
import { reportTrainingEvent } from "@/features/training-coach";

export interface SchulteGridTrainerProps {
  readonly repository?: SchulteRepository;
  readonly now?: () => number;
  readonly createId?: () => string;
  readonly random?: RandomSource;
}

function defaultCreateId(): string {
  return globalThis.crypto.randomUUID();
}

function formatMilliseconds(value: number): string {
  return `${(value / 1000).toFixed(1)} 秒`;
}

function statusLabel(status: SchulteSessionState["status"]): string {
  if (status === "ready") return "准备开始";
  if (status === "running") return "训练中";
  if (status === "paused") return "已暂停";
  return "已完成";
}

function usedMinutesOnLocalDay(records: readonly SchulteTrainingRecord[], nowMs: number): number {
  const nowDate = new Date(nowMs);
  const durationMs = records.reduce((total, record) => {
    const completed = new Date(record.completedAt);
    const sameDay =
      completed.getFullYear() === nowDate.getFullYear() &&
      completed.getMonth() === nowDate.getMonth() &&
      completed.getDate() === nowDate.getDate();
    return sameDay ? total + record.durationMs : total;
  }, 0);
  return durationMs / 60_000;
}

export function SchulteGridTrainer({
  createId = defaultCreateId,
  now = Date.now,
  random = Math.random,
  repository,
}: SchulteGridTrainerProps) {
  const parentPolicy = useChildTrainingPermission();
  const repositoryRef = useRef<SchulteRepository | null>(null);
  const trainerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [settings, setSettings] = useState<SchulteSettings | null>(null);
  const [session, setSession] = useState<SchulteSessionState | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [pastRecords, setPastRecords] = useState<readonly SchulteTrainingRecord[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);
  const [showCompletedCells, setShowCompletedCells] = useState(false);
  const [clockMs, setClockMs] = useState(0);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [usedTodayMinutes, setUsedTodayMinutes] = useState(0);
  const [showDataBackup, setShowDataBackup] = useState(false);
  // A round started in fullscreen stays in place: moving it into a portal would end fullscreen.
  const [focusInPlace, setFocusInPlace] = useState(false);

  const newSession = useCallback(
    (size: SchulteGridSize, mode: SchulteTrainingMode) => {
      const strategy = getSchulteTrainingModeStrategy(mode);
      return createInitialSchulteSession(size, mode, strategy.createRound(size, random));
    },
    [random],
  );

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserSchulteRepository();
    repositoryRef.current = activeRepository;

    void activeRepository
      .load()
      .then((snapshot) => {
        if (cancelled) return;
        const enabledSizes = parentPolicy
          ? snapshot.settings.enabledSizes.filter((size) =>
              parentPolicy.allowedSizes.includes(size),
            )
          : snapshot.settings.enabledSizes;
        const allowedModes = parentPolicy
          ? snapshot.settings.enabledModes.filter((mode) =>
              parentPolicy.allowedModes.includes(mode),
            )
          : snapshot.settings.enabledModes;
        const enabledModes = allowedModes.filter(
          (mode) => !isArithmeticMode(mode) || enabledSizes.includes(3),
        );
        if (enabledSizes.length === 0 || enabledModes.length === 0) {
          setError("管理员与家长设置之间没有可用的舒尔特尺寸或模式");
          return;
        }
        const mode = firstEnabledSchulteMode(enabledModes);
        const size = isArithmeticMode(mode) ? 3 : firstEnabledSchulteSize(enabledSizes);
        setSettings({ enabledSizes, enabledModes });
        setSession(newSession(size, mode));
        setUsedTodayMinutes(usedMinutesOnLocalDay(snapshot.records, now()));
        setPastRecords(snapshot.records);
        setError(
          snapshot.recoveredFromInvalidStorage ? "之前的设置读不出来，已经换回默认设置。" : null,
        );
        setShowDataBackup(snapshot.recoveredFromInvalidStorage);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(errorMessage(loadError, "舒尔特方格暂时打不开"));
          setShowDataBackup(true);
        }
      });

    return () => {
      cancelled = true;
      if (repositoryRef.current === activeRepository) repositoryRef.current = null;
    };
  }, [newSession, now, parentPolicy, repository]);

  const dispatch = useCallback((action: SchulteSessionAction) => {
    setSession((current) => (current ? schulteSessionReducer(current, action) : current));
  }, []);

  const sessionStatus = session?.status;
  const focusMode = sessionStatus === "running" || sessionStatus === "paused";
  const overlayMode = focusMode && !focusInPlace;
  useTrainingFocus(overlayMode, trainerRef);
  const previousStatusRef = useRef(sessionStatus);
  useEffect(() => {
    // A finished grid is the round's natural break for the training coach.
    if (sessionStatus === "completed" && previousStatusRef.current !== "completed") {
      reportTrainingEvent({ moduleId: "schulte-grid", type: "round-end" });
    }
    previousStatusRef.current = sessionStatus;
  }, [sessionStatus]);
  useEffect(() => {
    if (sessionStatus !== "running") return undefined;
    const timerId = window.setInterval(() => {
      const currentTime = now();
      setClockMs(currentTime);
      if (!parentPolicy || !session) return;
      const elapsedMs = getSchulteElapsedMs(session, currentTime);
      if (elapsedMs >= parentPolicy.sessionMinutes * 60_000) {
        dispatch({ type: "pause", nowMs: currentTime });
        setError(`已达到家长设置的单次 ${parentPolicy.sessionMinutes} 分钟上限，训练已暂停。`);
      } else if (usedTodayMinutes * 60_000 + elapsedMs >= parentPolicy.dailyMinutes * 60_000) {
        dispatch({ type: "pause", nowMs: currentTime });
        setError(`${permissionDenialLabels["daily-limit-reached"]}，训练已暂停。`);
      }
    }, 100);
    return () => window.clearInterval(timerId);
  }, [dispatch, now, parentPolicy, session, sessionStatus, usedTodayMinutes]);

  const onCellSelect = useCallback(
    (value: number) => dispatch({ type: "select", value, nowMs: now() }),
    [dispatch, now],
  );

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === trainerRef.current);
    };
    const exitWithEscape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        document.fullscreenElement === trainerRef.current &&
        typeof document.exitFullscreen === "function"
      ) {
        void document.exitFullscreen().catch(() => setError("无法退出全屏模式"));
      }
    };

    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("keydown", exitWithEscape);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("keydown", exitWithEscape);
    };
  }, []);

  const gridLayout = useSchulteGridLayout(stageRef, session?.size ?? 3, isFullscreen, focusMode);

  const reset = useCallback(() => {
    if (!session) return;
    if (session.status !== "ready") {
      // A finished or abandoned round used training time whether or not it was saved.
      const elapsedMs = getSchulteElapsedMs(session, now());
      setUsedTodayMinutes((used) => used + elapsedMs / 60_000);
    }
    const strategy = getSchulteTrainingModeStrategy(session.mode);
    dispatch({
      type: "reset",
      size: session.size,
      mode: session.mode,
      round: strategy.createRound(session.size, random),
    });
    setClockMs(0);
    setSavedRecordId(null);
    setSaveFailed(false);
    setError(null);
  }, [dispatch, now, random, session]);

  const results = useMemo(() => {
    if (!session || session.status !== "completed") return null;
    const analysis = analyzeSchulteSession(session);
    const strategy = getSchulteTrainingModeStrategy(session.mode);
    return {
      accuracy: calculateSchulteAccuracy(session.correctClicks, session.errors),
      averageClickMs: calculateAverage(session.clickIntervalsMs),
      slowestClickMs: Math.max(...session.clickIntervalsMs, 0),
      analysis,
      modeResult: strategy.createResult(analysis),
    };
  }, [session]);

  const previousBestMs = useMemo(() => {
    const times = pastRecords
      .filter((record) => record.mode === session?.mode && record.gridSize === session?.size)
      .filter((record) => record.id !== savedRecordId)
      .map((record) => record.durationMs);
    return times.length > 0 ? Math.min(...times) : null;
  }, [pastRecords, savedRecordId, session?.mode, session?.size]);

  if (!settings || !session) {
    return error ? (
      <div>
        <div className="schulte-message schulte-message--error" role="alert">
          {error}
        </div>
        <SchulteDataBackup
          onRead={async () => {
            const source = repositoryRef.current;
            if (!source?.readRawBackup) throw new Error("当前数据源不支持原文备份");
            return source.readRawBackup();
          }}
        />
      </div>
    ) : (
      <LoadingState label="正在准备舒尔特方格" />
    );
  }

  const strategy = getSchulteTrainingModeStrategy(session.mode);
  const currentTarget = session.targets[session.targetIndex];
  const totalCells = session.targets.length;
  const elapsedMs = getSchulteElapsedMs(session, clockMs || now());
  const sessionLimitReached = Boolean(
    parentPolicy &&
    (elapsedMs >= parentPolicy.sessionMinutes * 60_000 ||
      usedTodayMinutes * 60_000 + elapsedMs >= parentPolicy.dailyMinutes * 60_000),
  );
  const controlsLocked = session.status === "running" || session.status === "paused";

  const replaceSession = (size: SchulteGridSize, mode: SchulteTrainingMode) => {
    if (session.status === "completed") {
      const finishedMs = session.elapsedBeforeRunMs;
      setUsedTodayMinutes((used) => used + finishedMs / 60_000);
    }
    setSession(newSession(size, mode));
    setClockMs(0);
    setSavedRecordId(null);
    setError(null);
  };

  const toggleFullscreen = async () => {
    const trainer = trainerRef.current;
    if (!trainer) return;

    setError(null);
    try {
      if (document.fullscreenElement === trainer) {
        if (typeof document.exitFullscreen !== "function") {
          throw new Error("当前浏览器不支持退出全屏");
        }
        await document.exitFullscreen();
      } else {
        if (typeof trainer.requestFullscreen !== "function") {
          throw new Error("当前浏览器不支持全屏模式");
        }
        await trainer.requestFullscreen();
      }
    } catch (fullscreenError: unknown) {
      setError(errorMessage(fullscreenError, "无法切换全屏模式"));
    }
  };

  const saveTraining = async () => {
    const activeRepository = repositoryRef.current;
    if (!activeRepository || session.status !== "completed" || savedRecordId) return;

    setSaving(true);
    setError(null);
    try {
      const record = createSchulteTrainingRecord(
        session,
        createId(),
        new Date(now()).toISOString(),
      );
      await activeRepository.saveRecord(record);
      setSavedRecordId(record.id);
      setSaveFailed(false);
    } catch (saveError: unknown) {
      setSaveFailed(true);
      setError(errorMessage(saveError, "无法保存本次训练"));
    } finally {
      setSaving(false);
    }
  };

  const actionButtons = (
    <>
      {session.status === "ready" ? (
        <Button
          size="lg"
          onClick={() => {
            const currentTime = now();
            if (parentPolicy) {
              const decision = evaluateTrainingAccess(parentPolicy, {
                moduleId: "schulte-grid",
                mode: session.mode,
                nowMs: currentTime,
                size: session.size,
                usedTodayMinutes,
              });
              if (!decision.allowed) {
                setError(permissionDenialLabels[decision.reason]);
                return;
              }
            }
            setFocusInPlace(
              trainerRef.current !== null && document.fullscreenElement === trainerRef.current,
            );
            setClockMs(currentTime);
            dispatch({ type: "start", nowMs: currentTime });
            reportTrainingEvent({ moduleId: "schulte-grid", type: "round-start" });
          }}
        >
          开始训练
        </Button>
      ) : null}
      {session.status === "running" ? (
        <Button variant="secondary" onClick={() => dispatch({ type: "pause", nowMs: now() })}>
          暂停
        </Button>
      ) : null}
      {session.status === "paused" ? (
        <Button
          disabled={sessionLimitReached}
          onClick={() => {
            const currentTime = now();
            if (sessionLimitReached) return;
            setClockMs(currentTime);
            dispatch({ type: "resume", nowMs: currentTime });
          }}
        >
          {sessionLimitReached ? "已达时间上限" : "继续"}
        </Button>
      ) : null}
      {session.status !== "ready" ? (
        <Button variant="ghost" onClick={reset}>
          重置
        </Button>
      ) : null}
      {focusMode ? (
        <Button
          variant="secondary"
          onClick={() => {
            const wasRunning = session.status === "running";
            dispatch({ type: "pause", nowMs: now(), countsAsInterruption: false });
            if (window.confirm("退出本次训练并返回设置？未完成的训练不会保存。")) {
              reset();
            } else if (wasRunning) {
              // The child chose to stay: carry on instead of leaving the round paused.
              const currentTime = now();
              setClockMs(currentTime);
              dispatch({ type: "resume", nowMs: currentTime });
            }
          }}
        >
          退出训练
        </Button>
      ) : null}
      {focusMode ? (
        <Switch
          checked={showCompletedCells}
          className="schulte-trainer__marking-toggle"
          label="标记已选数字"
          onCheckedChange={setShowCompletedCells}
        />
      ) : null}
      {focusMode && isFullscreen ? (
        <Button variant="quiet" onClick={() => void toggleFullscreen()}>
          退出全屏
        </Button>
      ) : null}
    </>
  );

  const view = (
    <section
      aria-labelledby="schulte-title"
      className="schulte-trainer training-page"
      data-distraction-free={strategy.distractionFree ? "true" : "false"}
      data-fullscreen={isFullscreen ? "true" : "false"}
      data-session-status={session.status}
      data-focus-mode={focusMode ? "true" : "false"}
      data-arithmetic={isArithmeticMode(session.mode) ? "true" : undefined}
      role={focusMode ? "dialog" : undefined}
      aria-modal={focusMode ? true : undefined}
      tabIndex={-1}
      ref={trainerRef}
    >
      <TrainingPageHeader
        description={strategy.instructions}
        eyebrow={strategy.name}
        hidden={focusMode}
        icon="grid-nine"
        {...(parentPolicy
          ? { meta: [{ icon: "timer", label: `单次最多 ${parentPolicy.sessionMinutes} 分钟` }] }
          : {})}
        title="舒尔特方格"
        {...(focusMode ? {} : { titleId: "schulte-title" })}
      />
      {focusMode ? (
        <FocusBar
          forceOpen={session.status === "paused"}
          summary={
            <>
              <span className="focus-bar__key">
                找 <strong>{currentTarget?.label}</strong>
              </span>
              <span>
                <strong>{formatMilliseconds(elapsedMs)}</strong>
              </span>
              {session.errors > 0 ? <span>错 {session.errors}</span> : null}
            </>
          }
          title="舒尔特专注训练"
          titleId="schulte-title"
        >
          {actionButtons}
        </FocusBar>
      ) : null}

      {error ? (
        <div>
          <div className="schulte-message schulte-message--error" role="alert">
            {error}
          </div>
          {!focusMode && showDataBackup && (
            <SchulteDataBackup
              onRead={async () => {
                const source = repositoryRef.current;
                if (!source?.readRawBackup) throw new Error("当前数据源不支持原文备份");
                return source.readRawBackup();
              }}
            />
          )}
        </div>
      ) : null}

      {focusMode ? null : (
        <div className="schulte-trainer__toolbar">
          <div className="schulte-trainer__actions" aria-label="训练控制">
            {actionButtons}
          </div>
          <div className="schulte-trainer__quiet">
            <Button
              aria-controls="schulte-settings-panel"
              aria-expanded={showSettings}
              size="sm"
              variant="quiet"
              onClick={() => setShowSettings((open) => !open)}
            >
              <Icon name="sliders-horizontal" />
              {showSettings ? "收起设置" : "更多设置"}
            </Button>
            <Button size="sm" variant="quiet" onClick={() => void toggleFullscreen()}>
              <Icon name="squares-four" />
              {isFullscreen ? "退出全屏" : "进入全屏"}
            </Button>
          </div>
          <div
            className="schulte-trainer__settings"
            hidden={!showSettings}
            id="schulte-settings-panel"
          >
            <Select
              disabled={controlsLocked}
              label="训练模式"
              options={SCHULTE_TRAINING_MODES.map((mode) => ({
                disabled:
                  !settings.enabledModes.includes(mode) ||
                  (isArithmeticMode(mode) && !settings.enabledSizes.includes(3)) ||
                  (parentPolicy ? !parentPolicy.allowedModes.includes(mode) : false),
                label: getSchulteTrainingModeStrategy(mode).name,
                value: mode,
              }))}
              value={session.mode}
              onChange={(event) => {
                const mode = schulteTrainingModeSchema.parse(event.currentTarget.value);
                if (
                  !settings.enabledModes.includes(mode) ||
                  (parentPolicy && !parentPolicy.allowedModes.includes(mode))
                ) {
                  setError("这个训练模式已被管理员停用");
                  return;
                }
                if (isArithmeticMode(mode) && !settings.enabledSizes.includes(3)) {
                  setError("算术模式需要管理员和家长允许 3×3 尺寸");
                  return;
                }
                replaceSession(isArithmeticMode(mode) ? 3 : session.size, mode);
              }}
            />
            <Select
              disabled={controlsLocked}
              label="方格尺寸"
              options={SCHULTE_GRID_SIZES.map((size) => ({
                disabled:
                  !settings.enabledSizes.includes(size) ||
                  (isArithmeticMode(session.mode) && size !== 3) ||
                  (parentPolicy ? !parentPolicy.allowedSizes.includes(size) : false),
                label: `${size}×${size}`,
                value: String(size),
              }))}
              value={String(session.size)}
              onChange={(event) => {
                const size = schulteGridSizeSchema.parse(Number(event.currentTarget.value));
                if (
                  !settings.enabledSizes.includes(size) ||
                  (isArithmeticMode(session.mode) && size !== 3)
                ) {
                  setError("这个尺寸已被管理员停用");
                  return;
                }
                replaceSession(size, session.mode);
              }}
            />

            <Switch
              checked={showCompletedCells}
              className="schulte-trainer__marking-toggle"
              description="关闭后已选数字保持原样"
              label="标记已选数字"
              onCheckedChange={setShowCompletedCells}
            />
          </div>
        </div>
      )}

      <div className="schulte-trainer__status" aria-live="polite">
        <div>
          <span>状态</span>
          <strong>{statusLabel(session.status)}</strong>
        </div>
        <div>
          <span>当前目标</span>
          <strong>{session.status === "completed" ? "完成" : currentTarget?.label}</strong>
        </div>
        <div>
          <span>计时</span>
          <strong>{formatMilliseconds(elapsedMs)}</strong>
        </div>
        <div>
          <span>错误</span>
          <strong>{session.errors}</strong>
        </div>
      </div>

      <div className="schulte-progress">
        <div>
          <span>训练进度</span>
          <strong>
            {session.correctClicks}/{totalCells}
          </strong>
        </div>
        <progress max={totalCells} value={session.correctClicks}>
          {session.correctClicks}/{totalCells}
        </progress>
      </div>

      <p className="schulte-landscape-notice" role="status">
        横屏空间较小，建议转为竖屏或进入全屏后训练。
      </p>

      <div className="schulte-grid-stage" ref={stageRef}>
        <SchulteGridBoard
          cells={session.cells}
          layout={gridLayout}
          onSelect={onCellSelect}
          showCompleted={showCompletedCells}
          size={session.size}
          status={session.status}
          targetIndex={session.targetIndex}
          targets={session.targets}
        />
      </div>

      <p
        className="schulte-feedback"
        data-feedback={session.feedback}
        data-quiet={
          session.status === "running" && session.feedback !== "incorrect" ? "true" : undefined
        }
        role="status"
      >
        {session.status === "paused" && sessionLimitReached
          ? "已达到本次训练时限，并非卡死。当前进度仍在本页保留；如需更长训练，请由监护人调整单次上限后开始新训练。"
          : session.status === "paused"
            ? "训练已暂停，计时器不会继续累加。"
            : session.feedback === "incorrect"
              ? `目标不匹配，请寻找${currentTarget?.accessibleLabel ?? "当前目标"}。`
              : session.feedback === "correct" && session.status !== "completed"
                ? `正确，下一目标是${currentTarget?.accessibleLabel ?? "当前目标"}。`
                : "也可以用键盘：按 Tab 移动，按回车或空格选择。"}
      </p>

      {results ? (
        <SchulteGridResults
          onAgain={reset}
          onSave={() => void saveTraining()}
          previousBestMs={previousBestMs}
          result={results}
          saveFailed={saveFailed}
          saved={savedRecordId !== null}
          saving={saving}
          session={session}
        />
      ) : null}
    </section>
  );
  return overlayMode ? createPortal(view, document.body) : view;
}
