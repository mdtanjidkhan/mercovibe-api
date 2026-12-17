import { z } from "zod";
import { slugSchema } from "../../utils/zodHelpers.js";

const flag = z.enum(["true"]).optional();
const cents = z.coerce.number().int().min(0).max(1_000_000_000);

export const productListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    q: z.string().trim().max(100).optional(),
    category: slugSchema.optional(),
    store: slugSchema.optional(),
    // কমা দিয়ে আলাদা করা brand slug: "samsung,sony"
    brand: z
      .string()
      .trim()
      .max(1000)
      .default("")
      .transform((v) =>
        v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20)
      )
      .pipe(z.array(slugSchema)),
    minPrice: cents.optional(),
    maxPrice: cents.optional(),
    inStock: flag,
    onSale: flag,
    sort: z.enum(["newest", "price_asc", "price_desc", "discount"]).default("newest"),
  })
  .refine(
    (d) => d.minPrice === undefined || d.maxPrice === undefined || d.minPrice <= d.maxPrice,
    { message: "Minimum price cannot be more than maximum price", path: ["minPrice"] }
  );

export const slugParamSchema = z.object({ slug: slugSchema });