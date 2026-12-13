import { z } from "zod";
import { imageSchema } from "../../utils/zodHelpers.js";

const emailOrEmpty = z
  .string()
  .trim()
  .max(120)
  .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email");

export const updateOfficialStoreSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    description: z.string().trim().max(1000),
    contactEmail: emailOrEmpty,
    logo: imageSchema("store").nullable(),
    banner: imageSchema("store").nullable(),
  })
  .partial();