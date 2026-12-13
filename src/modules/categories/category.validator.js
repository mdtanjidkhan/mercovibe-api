import { z } from "zod";
import { objectIdSchema, slugSchema, statusSchema } from "../../utils/zodHelpers.js";
import { imageSchema } from "../../utils/zodHelpers.js";
const baseSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  nameBn: z.string().trim().max(80).optional(),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional(),
  image: imageSchema("category").nullable().optional(),
  parentId: objectIdSchema.nullable().optional(),
  status: statusSchema.optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

export const createCategorySchema = baseSchema;
export const updateCategorySchema = baseSchema.partial();

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: statusSchema.optional(),
  level: z.enum(["top", "sub"]).optional(),
});