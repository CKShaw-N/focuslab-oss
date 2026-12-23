// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";

import { Button, Card, CardBody, CardHeader, Input } from "@/components/ui";
import { productionGuardianPasswordUpdateSchema } from "@/schemas";

function recoveryAccessToken(): string | null {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/u, ""));
  const type = fragment.get("type");
  const token = fragment.get("access_token");
  if (type !== "recovery" || !token) return null;
  return token;
}

function subscribeToFragment(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

export function GuardianPasswordReset() {
  const accessToken = useSyncExternalStore(subscribeToFragment, recoveryAccessToken, () => null);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirmation) {
      setError("两次输入的密码不一致");
      return;
    }
    const parsed = productionGuardianPasswordUpdateSchema.safeParse({ accessToken, password });
    if (!parsed.success) {
      setError("恢复链接无效，或新密码少于 8 个字符");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/guardian-password", {
        body: JSON.stringify(parsed.data),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        setError("恢复链接无效或已经过期，请重新申请");
        return;
      }
      window.history.replaceState(null, "", window.location.pathname);
      setPassword("");
      setConfirmation("");
      setUpdated(true);
    } catch {
      setError("密码恢复服务暂时不可用，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-reset-page">
      <Card className="auth-reset-card">
        <CardHeader>
          <p className="eyebrow">监护人账户</p>
          <h1>设置新的监护人密码</h1>
          <p>恢复令牌只用于本次密码更新，不会保存到浏览器存储。</p>
        </CardHeader>
        <CardBody>
          {!accessToken && !updated ? (
            <div className="auth-reset-state" role="alert">
              <p>恢复链接无效或已经过期，请从儿童端重新申请。</p>
              <Link className="button button--secondary button--md" href="/child">
                返回儿童端
              </Link>
            </div>
          ) : null}
          {accessToken && !updated ? (
            <form className="auth-reset-form" onSubmit={(event) => void submit(event)}>
              <Input
                autoComplete="new-password"
                label="新密码"
                minLength={8}
                required
                type="password"
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
              />
              <Input
                autoComplete="new-password"
                label="确认新密码"
                minLength={8}
                required
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.currentTarget.value)}
                {...(error ? { error } : {})}
              />
              <Button isLoading={busy} type="submit">
                保存新密码
              </Button>
            </form>
          ) : null}
          {updated ? (
            <div className="auth-reset-state" role="status">
              <p>密码已经更新，请返回儿童端并使用新密码进入监护人中心。</p>
              <Link className="button button--primary button--md" href="/child">
                返回儿童端
              </Link>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </main>
  );
}
