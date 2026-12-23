// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { classifyCommonsLicence } from "./licence-policy";

describe("classifyCommonsLicence", () => {
  it.each([
    [{ license: "cc-by-3.0", licenseShortName: "CC BY 3.0" }, "cc-by", false],
    [{ license: "cc-by-sa-4.0", licenseShortName: "CC BY-SA 4.0" }, "cc-by-sa", true],
    [{ license: "cc0", licenseShortName: "CC0" }, "cc0", false],
    [{ license: "pd", licenseShortName: "Public domain" }, "public-domain", false],
  ] as const)("allows %o", (fields, kind, shareAlike) => {
    expect(classifyCommonsLicence(fields)).toMatchObject({ allowed: true, kind, shareAlike });
  });

  it.each([
    { license: "cc-by-nc-4.0", licenseShortName: "CC BY-NC 4.0" },
    { license: "cc-by-nd-3.0", licenseShortName: "CC BY-ND 3.0" },
    { license: "cc-by-nc-sa-2.0", licenseShortName: "CC BY-NC-SA 2.0" },
    { licenseShortName: "Fair use" },
    { licenseShortName: "GFDL" },
    { licenseShortName: "All rights reserved" },
    {},
  ])("refuses %o", (fields) => {
    expect(classifyCommonsLicence(fields).allowed).toBe(false);
  });

  it("refuses files still under licence review or with extra restrictions", () => {
    expect(
      classifyCommonsLicence({
        license: "pd",
        licenseShortName: "Public domain",
        categories: "PD NASA|License review needed (video)",
      }).allowed,
    ).toBe(false);
    expect(
      classifyCommonsLicence({ license: "cc-by-4.0", restrictions: "trademarked" }).allowed,
    ).toBe(false);
  });

  it("refuses fields that disagree", () => {
    expect(
      classifyCommonsLicence({ license: "cc-by-3.0", licenseShortName: "CC BY-SA 3.0" }).allowed,
    ).toBe(false);
  });
});
