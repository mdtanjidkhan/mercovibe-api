import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
export const idParamSchema = z.object({ id: objectIdSchema });

export const slugSchema = z
  .string()
  .trim()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can contain lowercase letters, numbers and hyphens only");

export const statusSchema = z.enum(["active", "inactive"]);