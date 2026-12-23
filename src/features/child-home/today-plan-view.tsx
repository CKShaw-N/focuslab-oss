// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";

import { todayHref } from "@/components/training/today-sequence";
import { Icon } from "@/components/ui";

import { moduleIcon } from "./child-module-card";
import { milestoneToday, streakMessage, type PracticeStreak, type WeekDay } from "./practice-days";
import type { TodayPlanItem } from "./today-plan";

export interface TodayPlanProps {
  readonly plan: readonly TodayPlanItem[];
  readonly streak?: PracticeStreak;
  /** Monday to Sunday dots; left out when empty. */
  readonly week?: readonly WeekDay[];
  /** Note that a rest card kept the run going. */
  readonly restLine?: string | null;
}

const WEEK_STATE_LABEL = {
  done: "练过了",
  rest: "用了休息卡",
  missed: "没练",
  today: "今天还没练",
  later: "还没到",
} as const;

/** "今天做什么": two or three things for today, with minutes and a tick when done. */
export function TodayPlan({ plan, restLine, streak, week = [] }: TodayPlanProps) {
  const doneCount = plan.filter((entry) => entry.done).length;
  const allDone = doneCount === plan.length;
  const streakLine = streak ? streakMessage(streak) : null;
  const badge = streak ? milestoneToday(streak) : null;
  const sequence = plan.map((entry) => entry.moduleId);
  return (
    <section
      aria-labelledby="today-plan-title"
      className="today-plan"
      data-all-done={allDone ? "true" : undefined}
    >
      <div className="today-plan__head">
        <h2 id="today-plan-title">今天做什么</h2>
        <span>{allDone ? "全部完成，真棒！" : `完成 ${doneCount} / ${plan.length}`}</span>
      </div>
      {streakLine ? (
        <p
          className="today-plan__streak"
          data-badge={badge ? "true" : undefined}
          data-today={streak?.practisedToday ? "true" : undefined}
        >
          <Icon name={badge ? "medal" : "fire"} weight="fill" />
          {streakLine}
        </p>
      ) : null}
      {week.length === 7 ? (
        <ol aria-label="本周练习" className="today-plan__week">
          {week.map((entry) => (
            <li
              aria-label={`周${entry.label}：${WEEK_STATE_LABEL[entry.state]}`}
              data-state={entry.state}
              key={entry.day}
            >
              <span aria-hidden="true" className="today-plan__week-dot">
                {entry.state === "done" ? (
                  <Icon name="check" size="sm" />
                ) : entry.state === "rest" ? (
                  <Icon name="moon" size="sm" />
                ) : null}
              </span>
              <span aria-hidden="true">{entry.label}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {restLine ? <p className="today-plan__rest">{restLine}</p> : null}
      <ol className="today-plan__list">
        {plan.map((entry) => {
          const minutesLeft = Math.max(0, Math.ceil(entry.targetMinutes - entry.usedMinutes));
          return (
            <li
              key={`${entry.moduleId}-${entry.title}`}
              data-done={entry.done ? "true" : undefined}
            >
              <Link href={todayHref(entry.moduleId, sequence)} className="today-plan__item">
                <span className="today-plan__icon" aria-hidden="true">
                  <Icon name={entry.done ? "check-circle" : moduleIcon(entry.moduleId)} />
                </span>
                <span className="today-plan__text">
                  <strong>{entry.title}</strong>
                  <span>
                    {entry.done
                      ? "已完成"
                      : entry.note
                        ? entry.note
                        : entry.usedMinutes > 0
                          ? `还差 ${minutesLeft} 分钟`
                          : `${entry.targetMinutes} 分钟`}
                    {entry.fromParent ? " · 家长布置" : ""}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
