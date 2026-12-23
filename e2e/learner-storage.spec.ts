// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { buildSync } from "esbuild";
import type * as Harness from "./fixtures/learner-workspace";

declare global {
  interface Window {
    learnerHarness: typeof Harness;
    testController: ReturnType<typeof Harness.createBrowserWorkspaceController>;
  }
}
const script = buildSync({
  entryPoints: ["e2e/fixtures/learner-workspace.ts"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "learnerHarness",
  platform: "browser",
  target: "es2022",
}).outputFiles[0]!.text;

test.beforeEach(async ({ page }) => {
  // Browser-only harness: production app gains no test route or exposed globals.
  await page.route("**/__learner-storage-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Storage integration</title>",
    }),
  );
  await page.goto("/__learner-storage-test");
  await page.addScriptTag({ content: script });
});

test("another tab archiving a profile revokes old handles without selecting a replacement", async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    const h = window.learnerHarness;
    await h.saveProfileChange(0, {
      type: "create",
      id: "11111111-1111-4111-8111-111111111111",
      name: "甲",
    });
    window.testController = h.createBrowserWorkspaceController();
    await window.testController.select("11111111-1111-4111-8111-111111111111");
  });
  const other = await context.newPage();
  await other.route("**/__learner-storage-test", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Peer</title>" }),
  );
  await other.goto("/__learner-storage-test");
  await other.addScriptTag({ content: script });
  await other.evaluate(async () => {
    await window.learnerHarness.saveProfileChange(1, {
      type: "archive",
      id: "11111111-1111-4111-8111-111111111111",
    });
  });
  await expect.poll(() => page.evaluate(() => window.testController.isStale())).toBe(true);
  const result = await page.evaluate(async () => {
    const controller = window.testController;
    let revoked = false;
    let archived = false;
    try {
      await controller.current()!.notes.load();
    } catch {
      revoked = true;
    }
    try {
      await controller.select("11111111-1111-4111-8111-111111111111");
    } catch {
      archived = true;
    }
    controller.dispose();
    return { revoked, archived };
  });
  expect(result).toEqual({ revoked: true, archived: true });
});

test("real IndexedDB keeps notes, tasks, images and timers isolated across reload", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const h = window.learnerHarness;
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    const registry = h.changeProfile(
      h.changeProfile(h.readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" }),
      1,
      { type: "create", id: b, name: "乙" },
    );
    const one = h.createLearnerWorkspace(localStorage, { registry, id: a });
    const two = h.createLearnerWorkspace(localStorage, { registry, id: b });
    const saved = await one.tasks.save({
      id: a,
      title: "甲的待办",
      body: "- [ ] 阅读",
      category: "待办",
      important: false,
      deleted: false,
      revision: 0,
      updatedAt: new Date().toISOString(),
    });
    await one.images.write(7, new Blob(["learner-a"], { type: "image/png" }));
    await one.timer("start");
    const peer = {
      notes: (await two.notes.load()).length,
      image: await two.images.read(7),
      timer: (await two.timer("tick")).status,
    };
    await two.images.import(
      [{ number: 7, blob: new Blob(["learner-b"], { type: "image/png" }) }],
      false,
    );
    await two.notes.import([{ ...saved, revision: 0, title: "乙的副本" }]);
    const theirs = (await two.notes.load())[0]!;
    const deleted = await two.notes.save({ ...theirs, deleted: true });
    await two.notes.permanentlyDelete(deleted);
    const aTitle = (await one.notes.load())[0]!.title;
    const aImage = await (await one.images.read(7))!.text();
    const bImage = await (await two.images.read(7))!.text();
    return { peer, aTitle, aImage, bImage, bNotes: (await two.tasks.load()).length };
  });
  expect(result).toEqual({
    peer: { notes: 0, image: null, timer: "idle" },
    aTitle: "甲的待办",
    aImage: "learner-a",
    bImage: "learner-b",
    bNotes: 0,
  });
  await page.reload();
  await page.addScriptTag({ content: script });
  const persisted = await page.evaluate(async () => {
    const h = window.learnerHarness;
    const id = "11111111-1111-4111-8111-111111111111";
    const registry = h.changeProfile(h.readProfileRegistry(null), 0, {
      type: "create",
      id,
      name: "甲",
    });
    const w = h.createLearnerWorkspace(localStorage, { registry, id });
    return {
      title: (await w.tasks.load())[0]?.title,
      image: await (await w.images.read(7))!.text(),
      timer: (await w.timer("tick")).status,
    };
  });
  expect(persisted).toEqual({ title: "甲的待办", image: "learner-a", timer: "running" });
});

test("closing during real database work is blocked and old handles are revoked afterward", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const h = window.learnerHarness;
    const id = "11111111-1111-4111-8111-111111111111";
    const registry = h.changeProfile(h.readProfileRegistry(null), 0, {
      type: "create",
      id,
      name: "甲",
    });
    const w = h.createLearnerWorkspace(localStorage, { registry, id });
    const savedRead = w.notes.load;
    const pending = savedRead();
    let blocked = false;
    try {
      w.close();
    } catch {
      blocked = true;
    }
    await pending;
    w.close();
    let revoked = false;
    try {
      await savedRead();
    } catch {
      revoked = true;
    }
    return { blocked, revoked, pending: w.pendingOperations() };
  });
  expect(result).toEqual({ blocked: true, revoked: true, pending: 0 });
});
