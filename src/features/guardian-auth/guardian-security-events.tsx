// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  LoadingState,
  SegmentedControl,
  Select,
} from "@/components/ui";
import {
  guardianSecurityEventAcknowledgeRequestSchema,
  guardianSecurityEventAcknowledgeResponseSchema,
  guardianSecurityEventArchiveRequestSchema,
  guardianSecurityEventArchiveResponseSchema,
  guardianSecurityEventListResponseSchema,
  guardianSecurityNotificationPreferenceSchema,
  type GuardianSecurityEventListResponse,
  type GuardianSecurityEventSeverity,
  type GuardianSecurityEventView,
} from "@/schemas";

const viewOptions = [
  { label: "当前动态", shortLabel: "当前", value: "active" },
  { label: "已归档动态", shortLabel: "归档", value: "archived" },
] as const;

const severityOptions = [
  { label: "显示全部安全动态", value: "info" },
  { label: "仅显示重要与严重动态", value: "warning" },
  { label: "仅显示严重动态", value: "critical" },
] as const;

const severityPresentation: Record<
  GuardianSecurityEventSeverity,
  { readonly label: string; readonly tone: "neutral" | "warning" | "danger" }
> = {
  critical: { label: "严重", tone: "danger" },
  info: { label: "提示", tone: "neutral" },
  warning: { label: "重要", tone: "warning" },
};

function dateTimeLabel(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function fetchEvents(
  view: GuardianSecurityEventView,
  page: number,
): Promise<GuardianSecurityEventListResponse | null> {
  const query = new URLSearchParams({ page: String(page), pageSize: "5", view });
  const response = await fetch(`/api/guardian-security-events?${query}`, { cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok) return null;
  const parsed = guardianSecurityEventListResponseSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

export function GuardianSecurityEvents() {
  const [data, setData] = useState<GuardianSecurityEventListResponse | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<GuardianSecurityEventView>("active");

  useEffect(() => {
    let active = true;
    void fetchEvents("active", 1)
      .then((result) => {
        if (!active) return;
        setData(result);
        if (!result) setMessage("暂时无法读取安全动态，请重新检查当前登录状态。");
      })
      .catch(() => {
        if (active) setMessage("暂时无法读取安全动态，请稍后重试。");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadPage = async (nextView: GuardianSecurityEventView, nextPage: number) => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await fetchEvents(nextView, nextPage);
      if (!result) {
        setMessage("暂时无法读取安全动态，请稍后重试。");
        return;
      }
      setData(result);
      setView(nextView);
      setPage(nextPage);
    } catch {
      setMessage("暂时无法读取安全动态，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const acknowledge = async (target: { readonly eventId: string } | { readonly scope: "all" }) => {
    const payload = guardianSecurityEventAcknowledgeRequestSchema.safeParse(target);
    if (!payload.success) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-security-events", {
        body: JSON.stringify(payload.data),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      });
      const body: unknown = await response.json();
      const parsed = guardianSecurityEventAcknowledgeResponseSchema.safeParse(body);
      if (!response.ok || !parsed.success) {
        setMessage("安全动态更新失败，请重新登录后再试。");
        return;
      }
      const result = await fetchEvents(view, page);
      setData(result);
      setMessage(
        parsed.data.acknowledgedCount > 0
          ? "安全动态已标记为已读。"
          : "这条安全动态已经是已读状态。",
      );
    } catch {
      setMessage("安全动态更新失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const changeArchiveState = async (eventId: string, operation: "archive" | "restore") => {
    const candidate =
      operation === "archive" ? { archiveEventId: eventId } : { restoreEventId: eventId };
    const payload = guardianSecurityEventArchiveRequestSchema.safeParse(candidate);
    if (!payload.success) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-security-events", {
        body: JSON.stringify(payload.data),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      });
      const body: unknown = await response.json();
      const parsed = guardianSecurityEventArchiveResponseSchema.safeParse(body);
      if (!response.ok || !parsed.success || parsed.data.affectedCount !== 1) {
        setMessage("归档状态更新失败，请刷新后重试。");
        return;
      }
      const result = await fetchEvents(view, 1);
      setData(result);
      setPage(1);
      setMessage(
        operation === "archive" ? "安全动态已归档，历史记录仍然保留。" : "安全动态已恢复。",
      );
    } catch {
      setMessage("归档状态更新失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const savePreference = async (minimumSeverity: string) => {
    const payload = guardianSecurityNotificationPreferenceSchema.safeParse({ minimumSeverity });
    if (!payload.success) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-security-events", {
        body: JSON.stringify(payload.data),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      const body: unknown = await response.json();
      const parsed = guardianSecurityNotificationPreferenceSchema.safeParse(body);
      if (!response.ok || !parsed.success) {
        setMessage("通知偏好保存失败，请稍后重试。");
        return;
      }
      const result = await fetchEvents(view, 1);
      setData(result);
      setPage(1);
      setMessage("站内安全通知偏好已保存，审计历史没有删除。");
    } catch {
      setMessage("通知偏好保存失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  if (busy && !data) return <LoadingState label="正在读取账户安全动态" />;

  return (
    <Card className="guardian-security-card" aria-labelledby="guardian-security-title">
      <CardHeader>
        <Badge tone={data?.unreadCount ? "warning" : "success"}>安全通知</Badge>
        <h2 id="guardian-security-title">账户安全动态</h2>
        <p>按重要程度查看、分页和归档本人安全动态。归档与偏好不会删除审计历史。</p>
      </CardHeader>
      <CardBody>
        <div className="guardian-security-preferences">
          <SegmentedControl
            ariaLabel="安全动态范围"
            options={viewOptions}
            value={view}
            onChange={(nextView) => void loadPage(nextView, 1)}
          />
          <Select
            disabled={busy}
            label="站内通知显示级别"
            options={severityOptions}
            value={data?.preference.minimumSeverity ?? "info"}
            onChange={(event) => void savePreference(event.currentTarget.value)}
          />
        </div>
        <div className="guardian-security-toolbar">
          <p aria-live="polite">
            当前未读：<strong>{data?.unreadCount ?? 0}</strong> 条 · 本范围共{" "}
            <strong>{data?.totalCount ?? 0}</strong> 条
          </p>
          <Button
            disabled={busy || view === "archived" || !data?.unreadCount}
            variant="secondary"
            onClick={() => void acknowledge({ scope: "all" })}
          >
            全部标为已读
          </Button>
        </div>
        {data?.events.length ? (
          <ol className="guardian-security-list">
            {data.events.map((event) => {
              const unread = event.acknowledgedAt === null;
              const severity = severityPresentation[event.severity];
              return (
                <li
                  className="guardian-security-item"
                  data-severity={event.severity}
                  data-unread={unread}
                  key={event.id}
                >
                  <div className="guardian-security-item__content">
                    <div className="guardian-security-item__title">
                      <strong>{event.title}</strong>
                      <Badge tone={severity.tone}>{severity.label}</Badge>
                      {unread ? <Badge tone="warning">未读</Badge> : <Badge>已读</Badge>}
                    </div>
                    <p>{event.description}</p>
                    <time dateTime={event.occurredAt}>{dateTimeLabel(event.occurredAt)}</time>
                  </div>
                  <div className="guardian-security-item__actions">
                    {unread && view === "active" ? (
                      <Button
                        aria-label={`将“${event.title}”标为已读`}
                        disabled={busy}
                        size="sm"
                        variant="ghost"
                        onClick={() => void acknowledge({ eventId: event.id })}
                      >
                        标为已读
                      </Button>
                    ) : null}
                    <Button
                      aria-label={`${view === "active" ? "归档" : "恢复"}“${event.title}”`}
                      disabled={busy}
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void changeArchiveState(event.id, view === "active" ? "archive" : "restore")
                      }
                    >
                      {view === "active" ? "归档" : "恢复"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <EmptyState
            description={
              view === "active"
                ? "当前显示级别下没有安全动态，可调整通知级别查看其他历史。"
                : "归档只隐藏当前列表内容，不会删除任何审计历史。"
            }
            title={view === "active" ? "暂无当前安全动态" : "暂无已归档动态"}
          />
        )}
        <nav aria-label="安全动态分页" className="guardian-security-pagination">
          <Button
            disabled={busy || page <= 1}
            size="sm"
            variant="ghost"
            onClick={() => void loadPage(view, page - 1)}
          >
            上一页
          </Button>
          <span>
            第 {data?.page ?? 1} / {data?.totalPages ?? 1} 页
          </span>
          <Button
            disabled={busy || !data || page >= data.totalPages}
            size="sm"
            variant="ghost"
            onClick={() => void loadPage(view, page + 1)}
          >
            下一页
          </Button>
        </nav>
        {message ? <p role="status">{message}</p> : null}
      </CardBody>
    </Card>
  );
}
