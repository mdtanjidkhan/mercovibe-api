import { z } from "zod";
import { imageSchema, objectIdSchema, slugSchema } from "../../utils/zodHelpers.js";

const measure = z.number().min(0).max(1000).nullable();

const shippingSchema = z.object({
  weightKg: measure,
  lengthCm: measure,
  widthCm: measure,
  heightCm: measure,
  handlingDays: z.number().int().min(0).max(30),
});

const tagsSchema = z
  .array(z.string().trim().toLowerCase().min(1).max(30))
  .max(10, "Up to 10 tags")
  .transform((list) => [...new Set(list)]);

const imagesSchema = z
  .array(imageSchema("product"))
  .max(8, "Up to 8 images")
  .refine((list) => new Set(list.map((i) => i.publicId)).size === list.length, "Duplicate images");

const shape = {
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  slug: slugSchema.optional(),
  shortDescription: z.string().trim().max(300).optional(),
  description: z.string().trim().max(10000).optional(),
  images: imagesSchema.optional(),
  categoryId: objectIdSchema,
  brandId: objectIdSchema.nullable().optional(),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9_-]{2,39}$/, "SKU: 3-40 letters, numbers, - or _"),
  priceCents: z.number().int().min(1, "Price must be greater than 0").max(100_000_000),
  discountType: z.enum(["none", "percent", "fixed"]).optional(),
  discountValue: z.number().int().min(0).max(100_000_000).optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  tags: tagsSchema.optional(),
  shipping: shippingSchema.optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(160).optional(),
  status: z.enum(["draft", "approved", "archived", "suspended"]).optional(),
};

export const createProductSchema = z.object(shape);
export const updateProductSchema = z.object(shape).partial();

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.enum(["draft", "approved", "archived", "suspended"]).optional(),
  categoryId: objectIdSchema.optional(),
});