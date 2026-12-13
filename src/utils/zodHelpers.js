import { z } from "zod";
import { env } from "../config/env.js";

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
export const idParamSchema = z.object({ id: objectIdSchema });

export const slugSchema = z
  .string()
  .trim()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can contain lowercase letters, numbers and hyphens only");

export const statusSchema = z.enum(["active", "inactive"]);

// folder: "category" | "brand" | "store"। অন্য folder এর বা বাইরের ছবির ঠিকানা গ্রহণ হবে না
export const imageSchema = (folder) =>
  z
    .object({
      url: z.string().url().max(500),
      publicId: z
        .string()
        .max(200)
        .regex(new RegExp(`^mercovibe/${folder}/[A-Za-z0-9_-]+$`), "Invalid image"),
    })
    .refine(
      (img) =>
        img.url.startsWith(`https://res.cloudinary.com/${env.cloudinary.cloudName}/`) &&
        img.url.includes(img.publicId),
      "Image must be uploaded through the site"
    );