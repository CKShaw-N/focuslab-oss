// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { createReviewWorkflow } from "./review-workflow";

const id = "f41b279b-5d12-4b80-a7f0-6a856f3d6fbb";
const content = {
  kind: "flashcards" as const,
  title: "学习",
  items: [{ frontText: "你好", backText: "hello", mnemonicHint: "" }],
};
function setup() {
  const commitOnce = vi.fn().mockResolvedValue({ savedId: "saved-draft" });
  return { commitOnce, workflow: createReviewWorkflow(id, content, { commitOnce }) };
}
describe("AI draft review lifecycle", () => {
  it("does not persist before explicit review confirmation", async () => {
    const { workflow, commitOnce } = setup();
    await expect(workflow.save()).rejects.toThrow("核对");
    expect(commitOnce).not.toHaveBeenCalled();
  });
  it("invalidates confirmation when editing and rejects stale confirmation", async () => {
    const { workflow } = setup();
    workflow.confirmReviewed(0);
    workflow.edit({ ...content, title: "修改" });
    expect(() => workflow.confirmReviewed(0)).toThrow();
    await expect(workflow.save()).rejects.toThrow("核对");
    workflow.confirmReviewed(1);
    await expect(workflow.save()).resolves.toEqual({ savedId: "saved-draft" });
  });
  it("deduplicates concurrent clicks, locks edits and returns a stable receipt", async () => {
    const { workflow, commitOnce } = setup();
    workflow.confirmReviewed(0);
    const first = workflow.save();
    expect(workflow.snapshot().status).toBe("saving");
    expect(() => workflow.edit(content)).toThrow();
    await Promise.all([first, workflow.save()]);
    await workflow.save();
    expect(commitOnce).toHaveBeenCalledOnce();
    expect(commitOnce).toHaveBeenCalledWith({ draftId: id, revision: 0, content });
    expect(workflow.snapshot()).toMatchObject({ status: "saved", savedId: "saved-draft" });
  });
  it("preserves draft after failure and retries with the same idempotency key", async () => {
    const { workflow, commitOnce } = setup();
    commitOnce.mockRejectedValueOnce(new Error("private storage detail"));
    workflow.confirmReviewed(0);
    await expect(workflow.save()).rejects.toThrow("草稿仍保留");
    expect(workflow.snapshot().content).toEqual(content);
    expect(workflow.snapshot().error).not.toContain("private");
    expect(() => workflow.edit({ ...content, title: "changed after uncertain write" })).toThrow();
    await workflow.save();
    expect(commitOnce).toHaveBeenCalledTimes(2);
    expect(commitOnce.mock.calls[0]).toEqual(commitOnce.mock.calls[1]);
  });
  it("copies snapshots and rejects invalid edits without losing valid content", () => {
    const { workflow } = setup();
    const snapshot = workflow.snapshot();
    snapshot.content.title = "mutation";
    expect(workflow.snapshot().content.title).toBe("学习");
    expect(() => workflow.edit({ ...content, items: [] })).toThrow();
    expect(workflow.snapshot().revision).toBe(0);
  });
});
