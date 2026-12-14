import { z } from "zod";
import { imageSchema, objectIdSchema, slugSchema } from "../../utils/zodHelpers.js";
import { parseVideoUrl } from "../../utils/video.js";

const OPTION_NAMES = ["Color", "Size", "Storage", "Material", "Model"];

const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{2,39}$/, "SKU: 3-40 letters, numbers, - or _");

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

const variantSchema = z.object({
  id: objectIdSchema.optional(),
  options: z
    .array(
      z.object({
        name: z.enum(OPTION_NAMES),
        value: z.string().trim().min(1, "Enter a value").max(40),
      })
    )
    .min(1)
    .max(3)
    .refine((list) => new Set(list.map((o) => o.name)).size === list.length, "Each option type can be used once"),
  sku: skuSchema,
  priceCents: z.number().int().min(1, "Price must be greater than 0").max(100_000_000),
  discountType: z.enum(["none", "percent", "fixed"]).optional(),
  discountValue: z.number().int().min(0).max(100_000_000).optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  images: z
    .array(imageSchema("product"))
    .max(4, "Up to 4 images per variant")
    .refine((list) => new Set(list.map((i) => i.publicId)).size === list.length, "Duplicate images")
    .optional(),
});

const specsSchema = z
  .array(
    z.object({
      key: z.string().trim().min(1).max(60),
      value: z.string().trim().min(1).max(200),
    })
  )
  .max(20, "Up to 20 specifications")
  .refine(
    (list) => new Set(list.map((s) => s.key.toLowerCase())).size === list.length,
    "Specification names must be different"
  );

// "" বা ঠিক YouTube/Vimeo লিংক। ফল: { provider, videoId } অথবা null
const videoSchema = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || parseVideoUrl(v) !== null, "Enter a valid YouTube or Vimeo link")
  .transform((v) => (v === "" ? null : parseVideoUrl(v)));

const shape = {
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  slug: slugSchema.optional(),
  shortDescription: z.string().trim().max(300).optional(),
  description: z.string().trim().max(10000).optional(),
  images: imagesSchema.optional(),
  categoryId: objectIdSchema,
  brandId: objectIdSchema.nullable().optional(),
  sku: skuSchema,
  // Variant না থাকলে priceCents বাধ্যতামূলক (service এ যাচাই হয়)
  priceCents: z.number().int().min(1, "Price must be greater than 0").max(100_000_000).optional(),
  discountType: z.enum(["none", "percent", "fixed"]).optional(),
  discountValue: z.number().int().min(0).max(100_000_000).optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  variants: z.array(variantSchema).max(50, "Up to 50 variants").optional(),
  specifications: specsSchema.optional(),
  video: videoSchema.optional(),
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