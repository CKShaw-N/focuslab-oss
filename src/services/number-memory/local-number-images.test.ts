// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { prepareNumberImage, readNumberImage, writeNumberImage } from "./local-number-images";

describe("local number image validation", () => {
  it("rejects executable and unsupported formats before decoding", async () => {
    await expect(
      prepareNumberImage(new File(["<svg/>"], "x.svg", { type: "image/svg+xml" })),
    ).rejects.toThrow("仅支持");
  });
  it("rejects empty and oversized image inputs", async () => {
    await expect(prepareNumberImage(new File([], "x.png", { type: "image/png" }))).rejects.toThrow(
      "非空",
    );
    await expect(
      prepareNumberImage(
        new File([new Uint8Array(5 * 1024 * 1024 + 1)], "x.png", { type: "image/png" }),
      ),
    ).rejects.toThrow("5 MiB");
  });
  it("rejects invalid keys and invalid processed blobs before storage", async () => {
    await expect(readNumberImage(100)).rejects.toThrow("数字编码无效");
    await expect(writeNumberImage(-1, null)).rejects.toThrow("数字编码无效");
    await expect(writeNumberImage(89, new Blob(["x"], { type: "text/html" }))).rejects.toThrow(
      "不符合",
    );
  });
});
