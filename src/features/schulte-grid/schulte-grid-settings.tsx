// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Card, CardBody, CardHeader, LoadingState, Switch } from "@/components/ui";
import {
  SCHULTE_BASIC_GRID_SIZES,
  SCHULTE_LARGE_GRID_SIZES,
  SCHULTE_TRAINING_MODE_STRATEGIES,
  schulteGridSizeSchema,
  schulteTrainingModeSchema,
  type SchulteGridSize,
  type SchulteRepository,
  type SchulteSettings,
  type SchulteTrainingMode,
} from "@/modules/schulte-grid";
import { createBrowserSchulteRepository } from "@/services";
import { SchulteDataBackup } from "./schulte-data-backup";
import { errorMessage } from "@/lib/error-message";

export interface SchulteGridSettingsProps {
  readonly repository?: SchulteRepository;
}

interface SchulteSizeGroup {
  readonly description: string;
  readonly id: string;
  readonly sizes: readonly SchulteGridSize[];
  readonly title: string;
}

const SCHULTE_SIZE_GROUPS: readonly SchulteSizeGroup[] = [
  {
    id: "schulte-basic-size-settings",
    title: "基础尺寸",
    description: "适合手机、平板和初次训练。",
    sizes: SCHULTE_BASIC_GRID_SIZES,
  },
  {
    id: "schulte-large-size-settings",
    title: "大方格尺寸",
    description: "8×8、10×10 与 15×15 会自动适配屏幕，并支持全屏训练。",
    sizes: SCHULTE_LARGE_GRID_SIZES,
  },
];

export function SchulteGridSettings({ repository }: SchulteGridSettingsProps) {
  const repositoryRef = useRef<SchulteRepository | null>(null);
  const [settings, setSettings] = useState<SchulteSettings | null>(null);
  const [busySize, setBusySize] = useState<SchulteGridSize | null>(null);
  const [busyMode, setBusyMode] = useState<SchulteTrainingMode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserSchulteRepository();
    repositoryRef.current = activeRepository;

    void activeRepository
      .load()
      .then((snapshot) => {
        if (cancelled) return;
        setSettings(snapshot.settings);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(errorMessage(loadError, "无法加载舒尔特尺寸设置"));
        }
      });

    return () => {
      cancelled = true;
      if (repositoryRef.current === activeRepository) repositoryRef.current = null;
    };
  }, [repository]);

  if (!settings) {
    return error ? (
      <div>
        <div className="schulte-message schulte-message--error" role="alert">
          {error}
        </div>
        <SchulteDataBackup
          onRestore={async (text, expected) => {
            const source = repositoryRef.current;
            if (!source?.restoreBackup) throw new Error("当前数据源不支持恢复");
            return source.restoreBackup(text, expected);
          }}
          onRead={async () => {
            const source = repositoryRef.current;
            if (!source?.readRawBackup) throw new Error("当前数据源不支持原文备份");
            return source.readRawBackup();
          }}
        />
      </div>
    ) : (
      <LoadingState label="正在加载舒尔特尺寸设置" />
    );
  }

  const updateSize = async (sizeInput: unknown, enabled: boolean) => {
    const size = schulteGridSizeSchema.parse(sizeInput);
    const activeRepository = repositoryRef.current;
    if (!activeRepository) return;

    const nextEnabledSizes = enabled
      ? [...settings.enabledSizes, size]
      : settings.enabledSizes.filter((candidate) => candidate !== size);
    if (nextEnabledSizes.length === 0) {
      setError("至少需要保留一个可用尺寸");
      setNotice(null);
      return;
    }

    setBusySize(size);
    setError(null);
    setNotice(null);
    try {
      const snapshot = await activeRepository.saveSettings({
        enabledSizes: nextEnabledSizes,
        enabledModes: settings.enabledModes,
      });
      setSettings(snapshot.settings);
      setNotice(`已${enabled ? "启用" : "停用"}${size}×${size}`);
    } catch (saveError: unknown) {
      setError(errorMessage(saveError, "无法保存尺寸设置"));
    } finally {
      setBusySize(null);
    }
  };

  const updateMode = async (modeInput: unknown, enabled: boolean) => {
    const mode = schulteTrainingModeSchema.parse(modeInput);
    const activeRepository = repositoryRef.current;
    if (!activeRepository) return;

    const nextEnabledModes = enabled
      ? [...settings.enabledModes, mode]
      : settings.enabledModes.filter((candidate) => candidate !== mode);
    if (nextEnabledModes.length === 0) {
      setError("至少需要保留一种训练模式");
      setNotice(null);
      return;
    }

    setBusyMode(mode);
    setError(null);
    setNotice(null);
    try {
      const snapshot = await activeRepository.saveSettings({
        enabledSizes: settings.enabledSizes,
        enabledModes: nextEnabledModes,
      });
      setSettings(snapshot.settings);
      const strategy = SCHULTE_TRAINING_MODE_STRATEGIES.find((item) => item.id === mode);
      setNotice(`已${enabled ? "启用" : "停用"}${strategy?.name ?? mode}`);
    } catch (saveError: unknown) {
      setError(errorMessage(saveError, "无法保存训练模式设置"));
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <div className="schulte-settings">
      {notice ? (
        <div className="schulte-message schulte-message--success" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div>
          <div className="schulte-message schulte-message--error" role="alert">
            {error}
          </div>
          <SchulteDataBackup
            onRestore={async (text, expected) => {
              const source = repositoryRef.current;
              if (!source?.restoreBackup) throw new Error("当前数据源不支持恢复");
              return source.restoreBackup(text, expected);
            }}
            onRead={async () => {
              const source = repositoryRef.current;
              if (!source?.readRawBackup) throw new Error("当前数据源不支持原文备份");
              return source.readRawBackup();
            }}
          />
        </div>
      ) : null}

      {!error && (
        <Card aria-label="舒尔特备份管理">
          <CardHeader>
            <h2>提前备份</h2>
            <p>更新网站或清理浏览器之前，先保存当前设置与成绩。此入口只下载，不覆盖本地数据。</p>
          </CardHeader>
          <CardBody>
            <SchulteDataBackup
              onRead={async () => {
                const source = repositoryRef.current;
                if (!source?.readRawBackup) throw new Error("当前数据源不支持原文备份");
                return source.readRawBackup();
              }}
            />
          </CardBody>
        </Card>
      )}
      {SCHULTE_SIZE_GROUPS.map((group) => (
        <Card aria-labelledby={group.id} key={group.id}>
          <CardHeader>
            <h2 id={group.id}>{group.title}</h2>
            <p>{group.description}</p>
          </CardHeader>
          <CardBody className="schulte-settings__sizes">
            {group.sizes.map((size) => (
              <Switch
                checked={settings.enabledSizes.includes(size)}
                description={`${size * size} 个目标 · 支持已启用训练模式`}
                disabled={busySize !== null || busyMode !== null}
                key={size}
                label={`启用 ${size}×${size}`}
                onCheckedChange={(enabled) => void updateSize(size, enabled)}
              />
            ))}
          </CardBody>
        </Card>
      ))}

      <Card aria-labelledby="schulte-mode-settings">
        <CardHeader>
          <h2 id="schulte-mode-settings">训练模式</h2>
          <p>控制儿童端可选择的训练规则。停用模式不会删除该模式的历史训练记录。</p>
        </CardHeader>
        <CardBody className="schulte-settings__modes">
          {SCHULTE_TRAINING_MODE_STRATEGIES.map((strategy) => (
            <Switch
              checked={settings.enabledModes.includes(strategy.id)}
              description={strategy.description}
              disabled={busySize !== null || busyMode !== null}
              key={strategy.id}
              label={`启用 ${strategy.name}`}
              onCheckedChange={(enabled) => void updateMode(strategy.id, enabled)}
            />
          ))}
        </CardBody>
      </Card>

      <Link className="schulte-settings__back" href="/admin/modules">
        返回模块管理中心
      </Link>
    </div>
  );
}
