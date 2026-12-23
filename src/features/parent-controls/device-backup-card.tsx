// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useState } from "react";

import { Button, Card, CardBody, CardHeader } from "@/components/ui";
import {
  DEVICE_BACKUP_MAX_BYTES,
  createDeviceBackup,
  deviceBackupFileName,
  parseDeviceBackup,
  restoreDeviceBackup,
  summarizeDeviceBackup,
  type DeviceBackup,
  type DeviceBackupSummary,
} from "@/services/device-backup/device-backup";

function describe(summary: DeviceBackupSummary): string {
  const date = new Date(summary.createdAt);
  const when = Number.isNaN(date.getTime()) ? "未知时间" : date.toLocaleString("zh-CN");
  return `${when} 的备份：${summary.settings} 项设置与成绩，${summary.databases} 个本地资料库，共 ${summary.records} 条记录。`;
}

/** One place for a parent to save, and bring back, everything FocusLab keeps on this device. */
export function DeviceBackupCard() {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<DeviceBackup | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const environment = () => ({ storage: window.localStorage, indexedDB: window.indexedDB });

  async function download() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const backup = await createDeviceBackup(environment());
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(backup)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = deviceBackupFileName(new Date(backup.createdAt));
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setStatus(`已开始下载。${describe(summarizeDeviceBackup(backup))}`);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : "备份没有成功，这台设备上的记录没有变化。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function choose(file: File | undefined) {
    setPending(null);
    setError("");
    setStatus("");
    if (!file) return;
    if (file.size > DEVICE_BACKUP_MAX_BYTES) {
      setError("文件超过 200 MB，不像是 FocusLab 的备份。");
      return;
    }
    try {
      setPending(parseDeviceBackup(await file.text()));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "读不懂这个文件，没有做任何改动。");
    }
  }

  async function restore() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      await restoreDeviceBackup(pending, environment());
      setPending(null);
      setStatus("已恢复。页面会重新打开，让每个训练读到恢复后的记录。");
      window.setTimeout(() => window.location.reload(), 1_500);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? `恢复没有完成：${caught.message}。可以再试一次。`
          : "恢复没有完成，可以再试一次。",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-labelledby="device-backup-title" className="device-backup-card">
      <CardHeader>
        <h2 id="device-backup-title">这台设备上的全部学习记录</h2>
        <p>
          孩子的成绩、笔记、待办、卡片和数字图片都只存在这台设备的浏览器里。换设备、清理浏览器之前，先下载一份完整备份。
          <Link href="/privacy">数据存在哪里？</Link>
        </p>
      </CardHeader>
      <CardBody className="device-backup-card__body">
        <div className="device-backup-card__actions">
          <Button disabled={busy} onClick={() => void download()}>
            下载完整备份
          </Button>
          <label className="button button--secondary button--md device-backup-card__file">
            从备份恢复
            <input
              accept=".json,application/json"
              className="sr-only"
              disabled={busy}
              type="file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void choose(file);
              }}
            />
          </label>
        </div>
        {pending ? (
          <div className="device-backup-card__confirm" role="group" aria-label="确认恢复">
            <p>{describe(summarizeDeviceBackup(pending))}</p>
            <p>
              <strong>恢复会用备份替换这台设备上现在的全部 FocusLab 记录</strong>
              ，之后新增的成绩会消失。想保留现在的记录，请先下载一份完整备份。
            </p>
            <div className="device-backup-card__actions">
              <Button disabled={busy} onClick={() => void restore()} variant="danger">
                替换并恢复
              </Button>
              <Button disabled={busy} onClick={() => setPending(null)} variant="ghost">
                取消
              </Button>
            </div>
          </div>
        ) : null}
        <p className="device-backup-card__note">
          AI 连接设置和对话不在备份里。各训练里的单项备份仍然可以用。
        </p>
        {error ? <p role="alert">{error}</p> : null}
        {status ? <p role="status">{status}</p> : null}
      </CardBody>
    </Card>
  );
}
