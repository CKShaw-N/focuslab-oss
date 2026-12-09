import { z } from "zod";

export const guardianPasswordSchema = z.string().min(8).max(128);

export const guardianLoginRequestSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
    password: guardianPasswordSchema,
  })
  .strict();

export const guardianSessionResponseSchema = z
  .object({
    authenticated: z.boolean(),
  })
  .strict();

export const guardianClientKeySchema = z.string().trim().min(1).max(128);

export const guardianPasswordHashSchema = z
  .string()
  .regex(/^scrypt\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{86}$/u);
