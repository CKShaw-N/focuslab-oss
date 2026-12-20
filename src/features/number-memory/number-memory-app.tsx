"use client";

import Link from "next/link";

import { Badge, LoadingState, Tabs } from "@/components/ui";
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
    <section aria-labelledby="number-memory-title" className="number-memory-app">
      <header className="number-memory-header">
        <div>
          <Badge tone="primary">数字编码</Badge>
          <h1 id="number-memory-title">数字编码记忆</h1>
          <p>用稳定的视觉编码记住 0–99，并练习双向联想和连续数字回忆。</p>
        </div>
        <Link className="button button--secondary button--md" href="/child">
          返回学习首页
        </Link>
      </header>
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
