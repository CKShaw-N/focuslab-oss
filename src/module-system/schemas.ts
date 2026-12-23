// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { MODULE_CATEGORIES, MODULE_DEVICES, MODULE_PERMISSIONS, MODULE_STATUSES } from "./types";

export const moduleIdSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Module ID must use lowercase kebab-case");

const semanticVersionSchema = z
  .string()
  .regex(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/,
    "Module version must use semantic versioning",
  );

const moduleRouteSchema = z
  .string()
  .regex(
    /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/,
    "Module route must be a safe absolute path",
  );

const moduleIconAssetSchema = z
  .string()
  .regex(
    /^\/assets\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*\.(?:png|webp)$/,
    "Module icon asset must be a safe PNG or WebP path under /assets",
  );

const uniqueArray = <T extends z.ZodType>(itemSchema: T, message: string) =>
  z
    .array(itemSchema)
    .min(1)
    .refine((values) => new Set(values).size === values.length, message);

export const moduleManifestSchema = z
  .object({
    id: moduleIdSchema,
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().min(1).max(240).optional(),
    version: semanticVersionSchema,
    route: moduleRouteSchema,
    settingsRoute: moduleRouteSchema.optional(),
    // Optional only while parsing legacy persisted manifests from phase 3.
    // ModuleRegistry always normalizes it to a required ModuleDefinition field.
    iconAsset: moduleIconAssetSchema.optional(),
    status: z.enum(MODULE_STATUSES),
    enabled: z.boolean(),
    homeVisible: z.boolean(),
    order: z.number().int().min(0).max(10_000),
    category: z.enum(MODULE_CATEGORIES),
    minAge: z.number().int().min(3).max(18),
    maxAge: z.number().int().min(3).max(18),
    supportedDevices: uniqueArray(z.enum(MODULE_DEVICES), "Supported devices must be unique"),
    permissions: uniqueArray(z.enum(MODULE_PERMISSIONS), "Module permissions must be unique"),
    configurable: z.boolean(),
    removable: z.boolean(),
  })
  .strict()
  .superRefine((manifest, context) => {
    if (manifest.minAge > manifest.maxAge) {
      context.addIssue({
        code: "custom",
        message: "Minimum age cannot exceed maximum age",
        path: ["minAge"],
      });
    }

    if (manifest.status === "installed-active" && !manifest.enabled) {
      context.addIssue({
        code: "custom",
        message: "An active module must be enabled",
        path: ["enabled"],
      });
    }

    if (
      (manifest.status === "installed-disabled" || manifest.status === "uninstalled") &&
      manifest.enabled
    ) {
      context.addIssue({
        code: "custom",
        message: "A disabled or uninstalled module cannot be enabled",
        path: ["enabled"],
      });
    }

    if (manifest.status === "uninstalled" && manifest.homeVisible) {
      context.addIssue({
        code: "custom",
        message: "An uninstalled module cannot appear on the home page",
        path: ["homeVisible"],
      });
    }
  });

export const moduleManifestListSchema = z.array(moduleManifestSchema);

export const moduleQuerySchema = z
  .object({
    age: z.number().int().min(3).max(18).optional(),
    device: z.enum(MODULE_DEVICES).optional(),
    enabled: z.boolean().optional(),
    category: z.enum(MODULE_CATEGORIES).optional(),
    status: z.enum(MODULE_STATUSES).optional(),
  })
  .strict();

export const moduleEnablementSchema = z
  .object({
    moduleId: moduleIdSchema,
    enabled: z.boolean(),
  })
  .strict();

export const moduleVisibilitySchema = z
  .object({
    moduleId: moduleIdSchema,
    homeVisible: z.boolean(),
  })
  .strict();

export const moduleOrderSchema = z
  .object({
    moduleId: moduleIdSchema,
    order: z.number().int().min(0).max(10_000),
  })
  .strict();

export type ModuleManifest = z.infer<typeof moduleManifestSchema>;
