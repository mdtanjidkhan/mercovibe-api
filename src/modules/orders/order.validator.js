import { z } from "zod";
import { cartBodySchema } from "../cart/cart.validator.js";

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+()\-\s]{6,20}$/, "Enter a valid phone number");

const shippingAddress = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  phone,
  country: z.string().regex(/^[A-Z]{2}$/, "Select a country"),
  state: z.string().trim().min(1, "Enter your state or division").max(80),
  city: z.string().trim().min(1, "Enter your city").max(80),
  line1: z.string().trim().min(3, "Enter your street address").max(150),
  line2: z.string().trim().max(150).default(""),
  postalCode: z.string().trim().max(12).default(""),
});

// দাম, মোট বা অন্য কিছু পাঠালেও zod সেগুলো ফেলে দেয়
export const createOrderSchema = z.object({
  items: cartBodySchema.shape.items.min(1, "Your cart is empty"),
  contact: z.object({ email: z.string().trim().toLowerCase().email().max(120) }).optional(),
  shippingAddress,
  note: z.string().trim().max(500).default(""),
  currency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  termsAccepted: z.boolean().refine((v) => v === true, "You must accept the terms"),
});

const token = z.string().regex(/^[a-f0-9]{64}$/, "Invalid token");

export const orderNumberParam = z.object({
  orderNumber: z.string().regex(/^MV-[A-Z0-9]{10}$/, "Invalid order number"),
});
export const tokenQuery = z.object({ token: token.optional() });
export const cancelBody = z.object({ token: token.optional() });