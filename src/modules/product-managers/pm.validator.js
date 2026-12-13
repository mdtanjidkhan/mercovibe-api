import { z } from "zod";
import { permissionsSchema } from "../invitations/invitation.validator.js";

export const listPmQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

export const updatePmSchema = z
  .object({
    permissions: permissionsSchema.optional(),
    status: z.enum(["active", "suspended"]).optional(),
  })
  .refine((d) => d.permissions !== undefined || d.status !== undefined, "Nothing to update");