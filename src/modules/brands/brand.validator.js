import { z } from "zod";
import { slugSchema, statusSchema } from "../../utils/zodHelpers.js";
import { imageSchema } from "../../utils/zodHelpers.js";
// শুধু http/https। "javascript:..." এর মতো লিংক আটকানোর জন্য
const websiteSchema = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "Website must start with http:// or https://")
  .refine((v) => {
    if (v === "") return true;
    try {
      new URL(v);
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid website URL");

const baseSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional(),
  website: websiteSchema.optional(),
  status: statusSchema.optional(),
  logo: imageSchema("brand").nullable().optional(),
});

export const createBrandSchema = baseSchema;
export const updateBrandSchema = baseSchema.partial();

export const listBrandsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: statusSchema.optional(),
});