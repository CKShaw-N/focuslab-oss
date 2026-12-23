// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  LoadingState,
} from "@/components/ui";
import { productionAuthResponseSchema, type ProductionGuardianSessionAccount } from "@/schemas";

type SessionMode = "local" | "production";

interface SessionView {
  readonly account?: ProductionGuardianSessionAccount;
  readonly mode: SessionMode;
  readonly refreshAvailable: boolean;
}

function parseSession(body: unknown): SessionView | null {
  const parsed = productionAuthResponseSchema.safeParse(body);
  if (!parsed.success || !parsed.data.authenticated || !parsed.data.mode) return null;
  return {
    ...(parsed.data.account ? { account: parsed.data.account } : {}),
    mode: parsed.data.mode,
    refreshAvailable: parsed.data.refreshAvailable ?? false,
  };
}

export function GuardianSessionManager() {
  const router = useRouter();
  const [session, setSession] = useState<SessionView | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-session", { cache: "no-store" });
      const body: unknown = await response.json();
      const nextSession = response.ok ? parseSession(body) : null;
      setSession(nextSession);
      if (!nextSession) setMessage("当前会话已失效，请返回儿童端重新登录。");
    } catch {
      setMessage("暂时无法读取会话状态，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/guardian-session", { cache: "no-store" })
      .then(async (response) => {
        const body: unknown = await response.json();
        if (!active) return;
        const nextSession = response.ok ? parseSession(body) : null;
        setSession(nextSession);
        if (!nextSession) setMessage("当前会话已失效，请返回儿童端重新登录。");
      })
      .catch(() => {
        if (active) setMessage("暂时无法读取会话状态，请稍后重试。");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refresh = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guardian-session/refresh", { method: "POST" });
      const body: unknown = await response.json();
      const nextSession = response.ok ? parseSession(body) : null;
      setSession(nextSession);
      setMessage(nextSession ? "正式会话已安全续期。" : "会话已失效，请重新登录。");
    } catch {
      setMessage("暂时无法续期会话，请稍后重试。");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    await fetch("/api/guardian-session", { method: "DELETE" }).catch(() => undefined);
    router.push("/child");
    router.refresh();
  };

  if (busy && !session) return <LoadingState label="正在检查监护人会话" />;

  return (
    <Card className="guardian-session-card" aria-labelledby="guardian-session-title">
      <CardHeader>
        <Badge tone={session ? "success" : "warning"}>
          {session ? "会话有效" : "需要重新登录"}
        </Badge>
        <h2 id="guardian-session-title">当前设备会话</h2>
        <p>只管理这台设备上的监护人登录，不会影响儿童档案或训练历史。</p>
      </CardHeader>
      <CardBody>
        {session ? (
          <dl className="guardian-session-details">
            <div>
              <dt>登录方式</dt>
              <dd>{session.mode === "production" ? "Supabase 正式账户" : "本地迁移账户"}</dd>
            </div>
            <div>
              <dt>监护人账户</dt>
              <dd>{session.account?.email ?? "本地设备账户"}</dd>
            </div>
            <div>
              <dt>账户权限</dt>
              <dd>{session.account?.role === "ADMIN" ? "平台监护人" : "家庭监护人"}</dd>
            </div>
            <div>
              <dt>自动续期</dt>
              <dd>{session.refreshAvailable ? "已启用" : "不适用于本地会话"}</dd>
            </div>
          </dl>
        ) : null}
        {message ? <p role={session ? "status" : "alert"}>{message}</p> : null}
      </CardBody>
      <CardFooter>
        {session?.mode === "production" && session.refreshAvailable ? (
          <Button disabled={busy} isLoading={busy} onClick={() => void refresh()}>
            检查并续期
          </Button>
        ) : (
          <Button disabled={busy} variant="secondary" onClick={() => void loadSession()}>
            重新检查
          </Button>
        )}
        <Button disabled={busy} variant="ghost" onClick={() => void logout()}>
          退出当前会话
        </Button>
      </CardFooter>
    </Card>
  );
}
