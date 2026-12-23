// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button, Icon, Input, Modal } from "@/components/ui";
import {
  guardianLoginRequestSchema,
  guardianSetupStatusSchema,
  productionGuardianRecoverySchema,
} from "@/schemas";

interface ErrorResponse {
  readonly error?: unknown;
}

type GuardianDialogView = "login" | "recovery";

function responseErrorMessage(body: unknown): string {
  if (typeof body !== "object" || body === null) return "无法验证监护人密码";
  const error = (body as ErrorResponse).error;
  return typeof error === "string" ? error : "无法验证监护人密码";
}

export function GuardianAccessButton() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<GuardianDialogView>("login");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  // A home install with no guardian password yet gets the step-by-step setup instead.
  const checkSetup = useCallback(() => {
    fetch("/api/guardian-setup", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        const status = guardianSetupStatusSchema.safeParse(
          typeof body === "object" && body !== null ? (body as { status?: unknown }).status : null,
        );
        setNeedsSetup(status.success && status.data === "needed");
      })
      .catch(() => setNeedsSetup(false));
  }, []);

  const close = useCallback(() => {
    if (busy) return;
    setIsOpen(false);
    setPassword("");
    setError(null);
    setView("login");
    setRecoveryEmail("");
    setRecoveryMessage(null);
  }, [busy]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = guardianLoginRequestSchema.safeParse({
      ...(email.trim() ? { email } : {}),
      password,
    });
    if (!parsed.success) {
      setError("密码至少需要 8 个字符");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/guardian-session", {
        body: JSON.stringify(parsed.data),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        setError(responseErrorMessage(body));
        return;
      }
      setIsOpen(false);
      router.push("/parent");
      router.refresh();
    } catch {
      setError("网络暂时不可用，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  const requestRecovery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = productionGuardianRecoverySchema.safeParse({ email: recoveryEmail });
    if (!parsed.success) {
      setError("请输入有效的监护人邮箱");
      return;
    }

    setBusy(true);
    setError(null);
    setRecoveryMessage(null);
    try {
      const response = await fetch("/api/guardian-recovery", {
        body: JSON.stringify(parsed.data),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        setError(responseErrorMessage(body));
        return;
      }
      setRecoveryMessage("如果该邮箱已关联监护人账户，重置邮件将很快送达。");
    } catch {
      setError("密码恢复服务暂时不可用，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        aria-label="打开监护人入口"
        className="guardian-entry-button"
        size="sm"
        title="监护人入口"
        variant="ghost"
        onClick={() => {
          setView("login");
          setIsOpen(true);
          checkSetup();
        }}
      >
        <Icon name="lock-key" />
      </Button>
      <Modal
        description={
          view === "login"
            ? "请输入监护人密码。儿童训练数据和历史记录不会因切换身份而改变。"
            : "监护人密码不能从浏览器中读取，只能由设备所有者安全地重新生成。"
        }
        isOpen={isOpen}
        title={view === "login" ? "进入监护人中心" : "重置监护人密码"}
        onClose={close}
      >
        {needsSetup && view === "login" ? (
          <div className="guardian-setup-callout">
            <p>
              <strong>第一次用？</strong>
              还没有设置监护密码，跟着几步设一个。
            </p>
            <Link
              className="button button--primary button--lg"
              href="/setup"
              onClick={() => setIsOpen(false)}
            >
              一步步设置监护密码
            </Link>
          </div>
        ) : null}
        {view === "login" ? (
          <form className="guardian-login-form" onSubmit={(event) => void submit(event)}>
            <Input
              autoComplete="username"
              label="监护人邮箱（正式账户）"
              maxLength={254}
              name="guardian-email"
              placeholder="未配置正式账户时可以留空"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
            />
            <Input
              autoComplete="current-password"
              label="监护人密码"
              maxLength={128}
              minLength={8}
              name="guardian-password"
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              {...(error ? { error } : {})}
            />
            <Button isLoading={busy} type="submit">
              验证并进入
            </Button>
            <Button
              className="guardian-login-form__recovery"
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => {
                setError(null);
                setPassword("");
                setRecoveryEmail(email);
                setRecoveryMessage(null);
                setView("recovery");
              }}
            >
              忘记密码？
            </Button>
          </form>
        ) : (
          <form
            className="guardian-recovery-guide"
            onSubmit={(event) => void requestRecovery(event)}
          >
            <Input
              autoComplete="email"
              label="监护人邮箱"
              maxLength={254}
              name="guardian-recovery-email"
              required
              type="email"
              value={recoveryEmail}
              onChange={(event) => setRecoveryEmail(event.currentTarget.value)}
              {...(error ? { error } : {})}
            />
            <Button isLoading={busy} type="submit">
              发送重置邮件
            </Button>
            {recoveryMessage ? <p role="status">{recoveryMessage}</p> : null}
            <h3>本地设备密码</h3>
            <p>请由拥有项目文件访问权限的设备所有者完成以下操作：</p>
            <ol>
              <li>
                在项目目录运行 <code>npm.cmd run guardian:credentials -- 新密码</code>。
              </li>
              <li>把新生成的哈希和会话密钥更新到服务器的 `.env`。</li>
              <li>重启应用，然后使用新密码登录。</li>
            </ol>
            <p className="guardian-recovery-guide__note">
              为防止儿童绕过监护限制，网页不会显示旧密码或直接修改服务器配置。
            </p>
            <Button type="button" variant="secondary" onClick={() => setView("login")}>
              返回密码输入
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
