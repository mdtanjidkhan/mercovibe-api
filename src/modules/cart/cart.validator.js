import { z } from "zod";
import { objectIdSchema } from "../../utils/zodHelpers.js";
import { MAX_LINES, MAX_QTY } from "./cart.constants.js";

const itemSchema = z.object({
  productId: objectIdSchema,
  variantId: objectIdSchema.nullable().optional(),
  quantity: z.number().int().min(1).max(MAX_QTY),
});

// দাম বা অন্য কিছু পাঠালেও zod সেগুলো ফেলে দেয়
export const cartBodySchema = z.object({
  items: z.array(itemSchema).max(MAX_LINES),
});