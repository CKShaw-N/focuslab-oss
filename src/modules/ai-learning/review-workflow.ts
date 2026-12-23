// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { generatedContentSchema, type GeneratedContent } from "./contracts";

const draftIdSchema = z.string().uuid();
export interface ReviewedDraftCommit {
  readonly draftId: string;
  readonly revision: number;
  readonly content: GeneratedContent;
}
export interface ReviewedDraftStore {
  /** Must atomically save the whole draft and deduplicate by draftId, including after reload. */
  commitOnce(draft: ReviewedDraftCommit): Promise<{ savedId: string }>;
}

/** UI-independent review lifecycle. No network requests and no implicit save. */
export function createReviewWorkflow(draftId: string, input: unknown, store: ReviewedDraftStore) {
  const id = draftIdSchema.parse(draftId);
  let content = generatedContentSchema.parse(input);
  const kind = content.kind;
  let revision = 0;
  let reviewedRevision: number | null = null;
  let pending: Promise<{ savedId: string }> | null = null;
  let saved: { savedId: string } | null = null;
  let error: string | null = null;
  let saveAttempted = false;
  return {
    snapshot() {
      return {
        draftId: id,
        revision,
        content: generatedContentSchema.parse(content),
        reviewed: reviewedRevision === revision,
        status: saved ? ("saved" as const) : pending ? ("saving" as const) : ("editing" as const),
        savedId: saved?.savedId ?? null,
        error,
      };
    },
    edit(value: unknown) {
      if (saveAttempted) throw new Error("草稿已提交保存；请先确认保存结果，再编辑已保存的内容");
      const next = generatedContentSchema.parse(value);
      if (next.kind !== kind) throw new Error("不能更改草稿的学习内容类型");
      content = next;
      revision += 1;
      reviewedRevision = null;
      error = null;
    },
    confirmReviewed(expectedRevision: number) {
      if (pending || saved || expectedRevision !== revision)
        throw new Error("草稿已变更，请重新核对");
      reviewedRevision = revision;
    },
    save(): Promise<{ savedId: string }> {
      if (saved) return Promise.resolve({ ...saved });
      if (pending) return pending.then((result) => ({ ...result }));
      if (reviewedRevision !== revision) return Promise.reject(new Error("请先核对并确认当前草稿"));
      const commit = { draftId: id, revision, content: generatedContentSchema.parse(content) };
      saveAttempted = true;
      error = null;
      // Deferring also catches synchronous store failures and locks edits before the write starts.
      pending = Promise.resolve()
        .then(() => store.commitOnce(commit))
        .then((result) => {
          const receipt = z.object({ savedId: z.string().trim().min(1).max(128) }).parse(result);
          saved = receipt;
          return { ...receipt };
        })
        .catch(() => {
          error = "保存未确认，草稿仍保留。请手动重试，不会重新生成内容。";
          throw new Error(error);
        })
        .finally(() => {
          pending = null;
        });
      return pending.then((result) => ({ ...result }));
    },
  };
}
