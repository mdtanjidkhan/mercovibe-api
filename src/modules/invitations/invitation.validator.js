import { z } from "zod";
import { ALL_PERMISSIONS, ROLES } from "../../constants/roles.js";

export const permissionsSchema = z
  .array(z.enum(ALL_PERMISSIONS))
  .min(1, "Select at least one permission")
  .transform((list) => [...new Set(list)]);

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/, "Invalid token");

export const createInvitationSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  permissions: permissionsSchema,
});

export const listInvitationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(["pending", "expired", "accepted", "revoked"]).optional(),
});

export const verifyInvitationQuerySchema = z.object({ token: tokenSchema });

export const acceptInvitationSchema = z.object({
  token: tokenSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
  country: z.string().regex(/^[A-Z]{2}$/, "Select a country"),
});

export const INVITED_ROLE = ROLES.PRODUCT_MANAGER;