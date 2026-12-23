// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { TrainingPageHeader } from "@/components/training";
import { LoadingState, Tabs } from "@/components/ui";
import type { NumberCodeRepository, NumberMemoryRandom } from "@/modules/number-memory";

import { NumberChoiceTraining } from "./number-choice-training";
import { NumberCodeLibrary } from "./number-code-library";
import { NumberSequenceTraining } from "./number-sequence-training";
import { useNumberCodes } from "./use-number-codes";

export interface NumberMemoryAppProps {
  readonly random?: NumberMemoryRandom;
  readonly repository?: NumberCodeRepository;
}

export function NumberMemoryApp({ random = Math.random, repository }: NumberMemoryAppProps) {
  const { actions, busy, error, snapshot } = useNumberCodes(repository);
  if (!snapshot) {
    return error ? (
      <p className="number-memory-message number-memory-message--error" role="alert">
        {error}
      </p>
    ) : (
      <LoadingState label="正在准备数字编码" />
    );
  }

  return (
    <section aria-labelledby="number-memory-title" className="number-memory-app training-page">
      <TrainingPageHeader
        description="给 0–99 每个数字配一个固定的画面，再练习看数字想画面、记住一串数字。"
        eyebrow="数字编码"
        icon="brain"
        title="数字记忆"
        titleId="number-memory-title"
      />
      {error ? (
        <p className="number-memory-message number-memory-message--error" role="alert">
          {error}
        </p>
      ) : null}
      <Tabs
        ariaLabel="数字编码记忆功能"
        items={[
          {
            value: "codes",
            label: "编码管理",
            content: (
              <NumberCodeLibrary actions={actions} busy={busy} error={error} snapshot={snapshot} />
            ),
          },
          {
            value: "choice",
            label: "选择训练",
            content: <NumberChoiceTraining codes={snapshot.codes} random={random} />,
          },
          {
            value: "sequence",
            label: "连续数字",
            content: <NumberSequenceTraining random={random} />,
          },
        ]}
      />
    </section>
  );
}
