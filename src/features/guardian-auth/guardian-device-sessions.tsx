// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingState,
  Modal,
} from "@/components/ui";
import {
  guardianDeviceSessionRenameRequestSchema,
  guardianDeviceSessionRenameResponseSchema,
  guardianDeviceSessionListResponseSchema,
  guardianDeviceSessionRevokeOthersResponseSchema,
  type GuardianDeviceSessionListResponse,
  type GuardianDeviceSessionSummary,
} from "@/schemas";

function dateTimeLabel(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusLabel(session: GuardianDeviceSessionSummary): string {
  if (session.status === "ACTIVE") return session.current ? "当前设备" : "有效";
  if (session.status === "EXPIRED") return "已过期";
  if (session.revocationReason === "REMOTE") return "已远程退出";
  if (session.revocationReason === "SECURITY") return "安全退出";
  return "已退出";
}

function statusTone(session: GuardianDeviceSessionSummary): "danger" | "neutral" | "success" {
  if (session.status === "ACTIVE") return "success";
  return session.revocationReason === "REMOTE" ? "danger" : "neutral";
}

async function fetchSessions(): Promise<GuardianDeviceSessionListResponse | null> {
  const response = await fetch("/api/guardian-device-sessions", { cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok) return null;
  const parsed = guardianDeviceSessionListResponseSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

export function GuardianDeviceSessions() {
  const [data, setData] = useState<GuardianDeviceSessionListResponse | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [target, setTarget] = useState<GuardianDeviceSessionSummary | null>(null);
  const [renameTarget, setRenameTarget] = useState<GuardianDeviceSessionSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [revokeOthersOpen, setRevokeOthersOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchSessions()
      .then((result) => {
        if (!active) return;
        setData(result);
        if (!result) setMessage("暂时无法读取设备会话，请重新检查当前登录状态。");
      })
      .catch(() => {
        if (active) setMessage("暂时无法读取设备会话，请稍后重试。");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reload = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await fetchSessions();
      setData(result);
      if (!result) setMessage("设备会话读取失败，请重新登录后再试。");
    } catch {
      setMessage("暂时无法读取设备会话，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!target) return;
    setBusy(true);
    setMessage(null);
    const sessionId = target.id;
    setTarget(null);
    try {
      const response = await fetch("/api/guardian-device-sessions", {
        body: JSON.stringify({ sessionId }),
        headers: { "content-type": "application/json" },
        method: "DELETE",
      });
      if (!response.ok) {
        setMessage("无法退出该设备，它可能已经退出或不属于当前账户。");
        return;
      }
      const result = await fetchSessions();
      setData(result);
      setMessage("指定设备已退出；它的登录记录仍会保留。");
    } catch {
      setMessage("远程退出失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const openRename = (session: GuardianDeviceSessionSummary) => {
    setRenameTarget(session);
    setRenameValue(session.deviceLabel);
    setRenameError(null);
  };

  const closeRename = useCallback(() => {
    setRenameTarget(null);
    setRenameError(null);
  }, []);

  const rename = async () => {
    if (!renameTarget) return;
    const payload = guardianDeviceSessionRenameRequestSchema.safeParse({
      deviceLabel: renameValue,
      sessionId: renameTarget.id,
    });
    if (!payload.success) {
      setRenameError(payload.error.issues[0]?.message ?? "请输入有效的设备名称");
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-device-sessions", {
        body: JSON.stringify(payload.data),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      });
      const body: unknown = await response.json();
      const parsed = guardianDeviceSessionRenameResponseSchema.safeParse(body);
      if (!response.ok || !parsed.success) {
        setRenameError("无法重命名该设备，它可能已经退出或不属于当前账户。");
        return;
      }
      closeRename();
      const result = await fetchSessions();
      setData(result);
      setMessage(`设备已重命名为“${parsed.data.deviceLabel}”。`);
    } catch {
      setRenameError("设备重命名失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const revokeOthers = async () => {
    setRevokeOthersOpen(false);
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-device-sessions", {
        body: JSON.stringify({ scope: "other-active" }),
        headers: { "content-type": "application/json" },
        method: "DELETE",
      });
      const body: unknown = await response.json();
      const parsed = guardianDeviceSessionRevokeOthersResponseSchema.safeParse(body);
      if (!response.ok || !parsed.success) {
        setMessage("无法退出其他设备，请重新检查当前登录状态。");
        return;
      }
      const result = await fetchSessions();
      setData(result);
      setMessage(
        parsed.data.revokedCount > 0
          ? `已安全退出 ${parsed.data.revokedCount} 个其他设备；历史记录仍会保留。`
          : "当前没有需要退出的其他活动设备。",
      );
    } catch {
      setMessage("批量退出失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  if (busy && !data) return <LoadingState label="正在读取登录设备" />;

  const otherActiveCount =
    data?.sessions.filter((session) => session.status === "ACTIVE" && !session.current).length ?? 0;

  return (
    <>
      <Card className="guardian-device-card" aria-labelledby="guardian-device-title">
        <CardHeader>
          <Badge tone="primary">设备安全</Badge>
          <h2 id="guardian-device-title">登录设备与活动记录</h2>
          <p>这里只显示当前账户最近 20 个设备会话，不保存明文令牌或原始 IP。</p>
        </CardHeader>
        <CardBody>
          <div className="guardian-device-toolbar">
            <p>
              其他活动设备：<strong>{otherActiveCount}</strong> 个
            </p>
            <Button
              disabled={busy || otherActiveCount === 0}
              variant="danger"
              onClick={() => setRevokeOthersOpen(true)}
            >
              退出所有其他设备
            </Button>
          </div>
          {data?.sessions.length ? (
            <ul className="guardian-device-list">
              {data.sessions.map((session, index) => (
                <li className="guardian-device-item" key={session.id}>
                  <div className="guardian-device-item__summary">
                    <div className="guardian-device-item__title">
                      <strong>{session.deviceLabel}</strong>
                      <Badge tone={statusTone(session)}>{statusLabel(session)}</Badge>
                    </div>
                    <span>登录：{dateTimeLabel(session.createdAt)}</span>
                    <span>最近活动：{dateTimeLabel(session.lastSeenAt)}</span>
                    <span>到期：{dateTimeLabel(session.expiresAt)}</span>
                  </div>
                  {session.status === "ACTIVE" ? (
                    <div className="guardian-device-item__actions">
                      <Button
                        aria-label={`重命名设备 ${index + 1}：${session.deviceLabel}`}
                        disabled={busy}
                        variant="ghost"
                        onClick={() => openRename(session)}
                      >
                        重命名
                      </Button>
                      {!session.current ? (
                        <Button
                          disabled={busy}
                          variant="secondary"
                          onClick={() => setTarget(session)}
                        >
                          退出此设备
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState description="正式账户登录后，设备记录会显示在这里。" title="暂无设备记录" />
          )}
          {message ? <p role="status">{message}</p> : null}
          <Button disabled={busy} variant="ghost" onClick={() => void reload()}>
            刷新设备记录
          </Button>
        </CardBody>
      </Card>
      <ConfirmDialog
        confirmLabel="确认退出"
        description={`退出 ${target?.deviceLabel ?? "这个设备"} 后，该设备必须重新登录。历史训练数据不会被删除。`}
        isOpen={target !== null}
        title="退出其他设备？"
        tone="danger"
        onCancel={() => setTarget(null)}
        onConfirm={() => void revoke()}
      />
      <ConfirmDialog
        confirmLabel="退出其他设备"
        description={`将退出 ${otherActiveCount} 个其他活动设备，当前设备会继续保持登录。所有历史记录都会保留。`}
        isOpen={revokeOthersOpen}
        title="退出所有其他设备？"
        tone="danger"
        onCancel={() => setRevokeOthersOpen(false)}
        onConfirm={() => void revokeOthers()}
      />
      <Modal
        description="使用容易识别的名称，例如“家庭平板”或“书房电脑”。"
        footer={
          <>
            <Button variant="ghost" onClick={closeRename}>
              取消
            </Button>
            <Button disabled={busy} form="guardian-device-rename-form" type="submit">
              保存名称
            </Button>
          </>
        }
        isOpen={renameTarget !== null}
        title="重命名设备"
        onClose={closeRename}
      >
        <form
          id="guardian-device-rename-form"
          onSubmit={(event) => {
            event.preventDefault();
            void rename();
          }}
        >
          <Input
            autoComplete="off"
            label="设备名称"
            maxLength={40}
            value={renameValue}
            {...(renameError ? { error: renameError } : {})}
            onChange={(event) => {
              setRenameValue(event.target.value);
              setRenameError(null);
            }}
          />
        </form>
      </Modal>
    </>
  );
}
