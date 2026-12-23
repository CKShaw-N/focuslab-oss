// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { moduleIdSchema } from "@/module-system";
import {
  SCHULTE_GRID_SIZES,
  SCHULTE_TRAINING_MODES,
  schulteGridSizeSchema,
  schulteTrainingModeSchema,
} from "@/modules/schulte-grid";

export const PORTAL_ROLES = ["child", "parent", "admin"] as const;
export const portalRoleSchema = z.enum(PORTAL_ROLES);

export const childProfileSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1, "请输入儿童姓名").max(40),
    age: z.number().int().min(3).max(18),
  })
  .strict();

export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "时间必须使用 HH:mm 格式");

export const availabilityWindowSchema = z
  .object({
    start: timeOfDaySchema,
    end: timeOfDaySchema,
  })
  .strict()
  .refine((window) => window.start !== window.end, "可用时段的开始和结束时间不能相同");

export const moduleAccessPolicySchema = z
  .object({
    moduleId: moduleIdSchema,
    authorized: z.boolean(),
    allowedSizes: z.array(schulteGridSizeSchema).max(SCHULTE_GRID_SIZES.length),
    allowedModes: z.array(schulteTrainingModeSchema).max(SCHULTE_TRAINING_MODES.length),
    sessionMinutes: z.number().int().min(1).max(60),
    dailyMinutes: z.number().int().min(1).max(180),
    availabilityWindows: z.array(availabilityWindowSchema).min(1).max(4),
  })
  .strict()
  .superRefine((policy, context) => {
    if (new Set(policy.allowedSizes).size !== policy.allowedSizes.length) {
      context.addIssue({ code: "custom", message: "允许尺寸不能重复", path: ["allowedSizes"] });
    }
    if (new Set(policy.allowedModes).size !== policy.allowedModes.length) {
      context.addIssue({ code: "custom", message: "允许模式不能重复", path: ["allowedModes"] });
    }
    if (policy.moduleId === "schulte-grid" && policy.authorized) {
      if (policy.allowedSizes.length === 0) {
        context.addIssue({
          code: "custom",
          message: "至少允许一个舒尔特尺寸",
          path: ["allowedSizes"],
        });
      }
      if (policy.allowedModes.length === 0) {
        context.addIssue({
          code: "custom",
          message: "至少允许一种舒尔特模式",
          path: ["allowedModes"],
        });
      }
    }
  });

export const parentTaskSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    title: z.string().trim().min(1, "请输入任务名称").max(80),
    frequency: z.enum(["daily", "weekly"]),
    moduleId: moduleIdSchema,
    targetMinutes: z.number().int().min(1).max(180),
    completed: z.boolean(),
    createdAt: z.iso.datetime(),
  })
  .strict();

export const parentTaskDraftSchema = parentTaskSchema.omit({
  id: true,
  completed: true,
  createdAt: true,
});

export const childProfileDraftSchema = z
  .object({
    name: z.string().trim().min(1, "请输入儿童姓名").max(40),
    age: z.coerce.number().int().min(3).max(18),
  })
  .strict();

export const positiveMinutesSchema = z.coerce.number().int().min(1).max(180);

export const parentControlSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    child: childProfileSchema,
    modulePolicies: z
      .array(moduleAccessPolicySchema)
      .max(100)
      .refine(
        (policies) => new Set(policies.map((policy) => policy.moduleId)).size === policies.length,
        "每个模块只能有一项权限配置",
      ),
    tasks: z.array(parentTaskSchema).max(100),
    updatedAt: z.iso.datetime(),
  })
  .strict();

export const trainingAccessRequestSchema = z
  .object({
    moduleId: moduleIdSchema,
    size: schulteGridSizeSchema.optional(),
    mode: schulteTrainingModeSchema.optional(),
    nowMs: z.number().int().nonnegative(),
    usedTodayMinutes: z.number().finite().nonnegative().max(1_440),
  })
  .strict();

export const mockSessionUpdateSchema = z.object({ role: portalRoleSchema }).strict();
