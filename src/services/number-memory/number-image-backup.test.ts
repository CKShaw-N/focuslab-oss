// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { parseNumberImageBackup, validateNumberImageBackup } from "./number-image-backup";

const empty = {
  format: "focuslab-number-images-backup",
  formatVersion: 1,
  exportedAt: "2026-09-10T00:00:00.000Z",
  codes: { schemaVersion: 1, exportedAt: "2026-09-10T00:00:00.000Z", overrides: [] },
  images: [],
};
describe("number image backup validation", () => {
  it("accepts an empty valid backup without writes", async () => {
    const result = await validateNumberImageBackup(JSON.stringify(empty));
    expect(result.images).toEqual([]);
  });
  it("rejects malformed, unknown version and unexpected fields", () => {
    expect(() => parseNumberImageBackup("broken")).toThrow();
    expect(() => parseNumberImageBackup(JSON.stringify({ ...empty, formatVersion: 2 }))).toThrow();
    expect(() =>
      parseNumberImageBackup(JSON.stringify({ ...empty, password: "not-allowed" })),
    ).toThrow();
  });
  it("rejects duplicate image keys and executable formats", () => {
    const image = { number: 89, type: "image/png", size: 1, sha256: "0".repeat(64), data: "YQ==" };
    expect(() =>
      parseNumberImageBackup(JSON.stringify({ ...empty, images: [image, image] })),
    ).toThrow();
    expect(() =>
      parseNumberImageBackup(
        JSON.stringify({ ...empty, images: [{ ...image, type: "image/svg+xml" }] }),
      ),
    ).toThrow();
  });
  it("rejects tampered size before decoding", async () => {
    const image = { number: 89, type: "image/png", size: 2, sha256: "0".repeat(64), data: "YQ==" };
    await expect(
      validateNumberImageBackup(JSON.stringify({ ...empty, images: [image] })),
    ).rejects.toThrow("校验摘要");
  });
});
