// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * Which licences a movie clip may carry before it can enter the app.
 *
 * FocusLab is open source and may be used commercially, and every clip is cut out of a
 * longer film, so a source must allow both commercial use and changes. That leaves:
 * public domain, CC0, CC BY and CC BY-SA. Anything with NonCommercial (NC) or
 * NoDerivatives (ND), anything unrecognised, and anything Wikimedia Commons still has
 * under licence review is rejected. The list is an allow-list on purpose: a licence we
 * have not thought about is refused, never let through.
 */

export type AllowedLicenceKind = "public-domain" | "cc0" | "cc-by" | "cc-by-sa";

export type LicenceVerdict =
  | {
      readonly allowed: true;
      readonly kind: AllowedLicenceKind;
      /** Clips cut from a CC BY-SA film must themselves be shared under CC BY-SA. */
      readonly shareAlike: boolean;
      readonly attributionRequired: boolean;
    }
  | { readonly allowed: false; readonly reason: string };

/** The licence fields that the Wikimedia Commons API returns in `extmetadata`. */
export interface CommonsLicenceFields {
  /** extmetadata.License, the licence template id, e.g. "cc-by-3.0", "pd", "cc0". */
  readonly license?: string | undefined;
  /** extmetadata.LicenseShortName, e.g. "CC BY 3.0", "Public domain". */
  readonly licenseShortName?: string | undefined;
  /** extmetadata.Restrictions, e.g. "trademarked" or "personality". */
  readonly restrictions?: string | undefined;
  /** extmetadata.Categories, joined with "|". */
  readonly categories?: string | undefined;
}

const forbiddenTerms = [
  /(^|[^a-z])nc([^a-z]|$)/u,
  /non-?commercial/u,
  /(^|[^a-z])nd([^a-z]|$)/u,
  /no-?deriv/u,
  /fair[ -]?use/u,
  /all rights reserved/u,
];

function classifyLabel(value: string): LicenceVerdict | null {
  const label = value.trim().toLowerCase().replace(/_/gu, "-");
  if (!label) return null;
  if (forbiddenTerms.some((term) => term.test(label)))
    return { allowed: false, reason: `许可证不允许商用或剪辑：${value}` };
  if (/^cc0([^a-z]|$)/u.test(label) || label.startsWith("cc-zero"))
    return { allowed: true, kind: "cc0", shareAlike: false, attributionRequired: false };
  if (label === "pd" || label.startsWith("pd-") || label.startsWith("public domain"))
    return { allowed: true, kind: "public-domain", shareAlike: false, attributionRequired: false };
  if (/^cc[- ]by[- ]sa[- ]\d/u.test(label))
    return { allowed: true, kind: "cc-by-sa", shareAlike: true, attributionRequired: true };
  if (/^cc[- ]by[- ]\d/u.test(label))
    return { allowed: true, kind: "cc-by", shareAlike: false, attributionRequired: true };
  return null;
}

export function classifyCommonsLicence(fields: CommonsLicenceFields): LicenceVerdict {
  if (/license review needed/iu.test(fields.categories ?? ""))
    return { allowed: false, reason: "Wikimedia Commons 还在审核这个文件的许可证" };
  if (fields.restrictions?.trim())
    return { allowed: false, reason: `文件带额外限制：${fields.restrictions.trim()}` };
  const verdicts = [fields.license, fields.licenseShortName]
    .filter((value): value is string => typeof value === "string" && value.trim() !== "")
    .map(
      (value) =>
        classifyLabel(value) ?? { allowed: false as const, reason: `不认识的许可证：${value}` },
    );
  if (verdicts.length === 0) return { allowed: false, reason: "没有许可证信息" };
  const refused = verdicts.find((verdict) => !verdict.allowed);
  if (refused) return refused;
  const [first, ...rest] = verdicts;
  // Both fields must agree on the kind, or something is off with the file page.
  if (first?.allowed && rest.every((verdict) => verdict.allowed && verdict.kind === first.kind))
    return first;
  return { allowed: false, reason: "许可证字段互相矛盾" };
}
