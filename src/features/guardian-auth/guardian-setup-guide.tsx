// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Button, Icon, Input } from "@/components/ui";
import {
  guardianPasswordSchema,
  guardianSetupStatusSchema,
  type GuardianSetupStatus,
} from "@/schemas";

type Step = "welcome" | "password" | "code" | "finished";

const STEP_ORDER: readonly Step[] = ["welcome", "password", "code"];

function errorFrom(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null && "error" in body) {
    const error = (body as { error?: unknown }).error;
    if (typeof error === "string") return error;
  }
  return fallback;
}

export function GuardianSetupGuide() {
  const router = useRouter();
  const [status, setStatus] = useState<GuardianSetupStatus | "loading" | "offline">("loading");
  const [step, setStep] = useState<Step>("welcome");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/guardian-setup", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: unknown) => {
        if (cancelled) return;
        const parsed = guardianSetupStatusSchema.safeParse(
          typeof body === "object" && body !== null ? (body as { status?: unknown }).status : null,
        );
        setStatus(parsed.success ? parsed.data : "offline");
      })
      .catch(() => {
        if (!cancelled) setStatus("offline");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const choosePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!guardianPasswordSchema.safeParse(password).success) {
      setError("密码至少要 8 个字符。");
      return;
    }
    if (password !== confirmation) {
      setError("两次输入的不一样，再输一次吧。");
      return;
    }
    setError(null);
    setStep("code");
  };

  const finish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const digits = code.replace(/\s+/gu, "");
    if (!/^\d{6}$/u.test(digits)) {
      setError("设置码是 6 位数字。");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/guardian-setup", {
        body: JSON.stringify({ code: digits, password }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        setError(errorFrom(body, "暂时没能保存，请稍后再试。"));
        if (response.status === 409) setStatus("done");
        return;
      }
      setPassword("");
      setConfirmation("");
      setCode("");
      setStep("finished");
      setStatus("done");
    } catch {
      setError("网络断开了，连上后再点一次“完成设置”。");
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = STEP_ORDER.indexOf(step);

  return (
    <main className="setup-guide" id="main-content">
      <div className="setup-guide__card">
        <p className="setup-guide__eyebrow">
          <span aria-hidden="true" />
          家长第一次使用
        </p>

        {status === "loading" ? <p role="status">正在检查…</p> : null}

        {status === "offline" ? (
          <section className="setup-guide__step" aria-labelledby="setup-title">
            <h1 id="setup-title">现在连不上 FocusLab</h1>
            <p>请确认运行 FocusLab 的电脑开着，然后刷新这一页。</p>
          </section>
        ) : null}

        {status === "unavailable" ? (
          <section className="setup-guide__step" aria-labelledby="setup-title">
            <h1 id="setup-title">这个版本用家长邮箱登录</h1>
            <p>正式版本的家长账户由管理员创建，不需要在这里设置密码。</p>
            <Link className="button button--secondary button--lg" href="/child">
              回到学习首页
            </Link>
          </section>
        ) : null}

        {status === "done" && step !== "finished" ? (
          <section className="setup-guide__step" aria-labelledby="setup-title">
            <h1 id="setup-title">监护密码已经设好了</h1>
            <p>点右上角的小锁，输入监护密码，就能进入家长中心。</p>
            <Link className="button button--secondary button--lg" href="/child">
              回到学习首页
            </Link>
          </section>
        ) : null}

        {status === "needed" || step === "finished" ? (
          <>
            {step !== "finished" ? (
              <ol className="setup-guide__progress" aria-label="设置步骤">
                {["了解", "设密码", "确认"].map((label, index) => (
                  <li
                    aria-current={index === stepIndex ? "step" : undefined}
                    data-done={index < stepIndex ? "true" : undefined}
                    key={label}
                  >
                    <span>{index + 1}</span>
                    {label}
                  </li>
                ))}
              </ol>
            ) : null}

            {step === "welcome" ? (
              <section className="setup-guide__step" aria-labelledby="setup-title">
                <h1 id="setup-title">先设一个监护密码</h1>
                <p>只要一分钟。设好以后：</p>
                <ul className="setup-guide__list">
                  <li>
                    <Icon name="lock-key" />
                    孩子打不开家长中心，改不了时间和权限。
                  </li>
                  <li>
                    <Icon name="sliders-horizontal" />
                    你可以设每天能练多久、能用哪些训练。
                  </li>
                  <li>
                    <Icon name="chart-bar" />
                    你能看到孩子的成长报告。
                  </li>
                </ul>
                <Button size="lg" onClick={() => setStep("password")}>
                  开始设置
                </Button>
              </section>
            ) : null}

            {step === "password" ? (
              <form
                className="setup-guide__step"
                aria-labelledby="setup-title"
                onSubmit={choosePassword}
              >
                <h1 id="setup-title">设一个密码</h1>
                <p>至少 8 个字符。别用孩子知道的生日或名字。</p>
                <Input
                  autoComplete="new-password"
                  label="监护密码"
                  maxLength={128}
                  name="guardian-new-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
                <Input
                  autoComplete="new-password"
                  label="再输一次"
                  maxLength={128}
                  name="guardian-confirm-password"
                  type="password"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.currentTarget.value)}
                  {...(error ? { error } : {})}
                />
                <div className="setup-guide__actions">
                  <Button size="lg" type="submit">
                    下一步
                  </Button>
                  <Button
                    variant="quiet"
                    onClick={() => {
                      setError(null);
                      setStep("welcome");
                    }}
                  >
                    上一步
                  </Button>
                </div>
              </form>
            ) : null}

            {step === "code" ? (
              <form
                className="setup-guide__step"
                aria-labelledby="setup-title"
                onSubmit={(event) => void finish(event)}
              >
                <h1 id="setup-title">确认是你</h1>
                <p>
                  看一眼<strong>运行 FocusLab 的那台电脑</strong>：在启动 FocusLab
                  的窗口里，有一行“监护密码设置码”，后面是 6 位数字。
                </p>
                <p className="setup-guide__why">这样能确定是家长在设置，而不是拿着平板的孩子。</p>
                <Input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  label="6 位设置码"
                  maxLength={7}
                  name="guardian-setup-code"
                  value={code}
                  onChange={(event) => setCode(event.currentTarget.value)}
                  {...(error ? { error } : {})}
                />
                <div className="setup-guide__actions">
                  <Button isLoading={busy} size="lg" type="submit">
                    完成设置
                  </Button>
                  <Button
                    disabled={busy}
                    variant="quiet"
                    onClick={() => {
                      setError(null);
                      setStep("password");
                    }}
                  >
                    上一步
                  </Button>
                </div>
              </form>
            ) : null}

            {step === "finished" ? (
              <section className="setup-guide__step" aria-labelledby="setup-title">
                <div className="setup-guide__done" aria-hidden="true">
                  <Icon name="check-circle" size="xl" weight="fill" />
                </div>
                <h1 id="setup-title">设好了！</h1>
                <p>
                  以后点右上角的小锁，输入这个密码就能进入家长中心。密码只存在这台电脑上，记得记下来。
                </p>
                <Button
                  size="lg"
                  onClick={() => {
                    router.push("/parent");
                    router.refresh();
                  }}
                >
                  进入家长中心
                </Button>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </main>
  );
}
