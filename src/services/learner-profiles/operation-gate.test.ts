// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, it } from "vitest";
import { createOperationGate } from "./operation-gate";

it("invalidation blocks new operations but lets pinned work settle", async () => {
  const gate = createOperationGate();
  let resolve!: () => void;
  const pending = gate.run(
    () =>
      new Promise<void>((r) => {
        resolve = r;
      }),
  );
  gate.invalidate();
  expect(() => gate.run(() => 1)).toThrow("已关闭");
  expect(gate.pending()).toBe(1);
  resolve();
  await pending;
  expect(gate.pending()).toBe(0);
});

it("blocks close until every asynchronous operation settles", async () => {
  const gate = createOperationGate();
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const first = gate.run(
    () =>
      new Promise<void>((r) => {
        resolve = r;
      }),
  );
  const second = gate.run(
    () =>
      new Promise<void>((_, r) => {
        reject = r;
      }),
  );
  expect(gate.pending()).toBe(2);
  expect(() => gate.close()).toThrow("进行中");
  resolve();
  await first;
  expect(gate.pending()).toBe(1);
  const failure = expect(second).rejects.toThrow("failed");
  reject(new Error("failed"));
  await failure;
  expect(gate.pending()).toBe(0);
  gate.close();
  expect(() => gate.run(() => 1)).toThrow("已关闭");
});

it("releases synchronous failures and guards previously captured methods", () => {
  const gate = createOperationGate();
  const target = gate.wrap({
    save: () => {
      throw new Error("quota");
    },
  });
  const save = target.save;
  expect(save).toThrow("quota");
  expect(gate.pending()).toBe(0);
  gate.close();
  gate.close();
  expect(save).toThrow("已关闭");
});
