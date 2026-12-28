
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const optional = (schema) => schema.optional().or(z.literal(""));

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.string().url(),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  EXCHANGE_RATE_URL: optional(z.string().url()),
  CRON_SECRET: optional(z.string().min(16, "CRON_SECRET must be at least 16 characters")),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const d = parsed.data;

export const env = {
  nodeEnv: d.NODE_ENV,
  port: d.PORT,
  clientUrl: d.CLIENT_URL,
  mongodbUri: d.MONGODB_URI,
  betterAuthSecret: d.BETTER_AUTH_SECRET,
  betterAuthUrl: d.BETTER_AUTH_URL,
  smtp: {
    host: d.SMTP_HOST || "",
    port: Number(d.SMTP_PORT) || 465,
    user: d.SMTP_USER || "",
    pass: d.SMTP_PASS || "",
  },
  emailFrom: d.EMAIL_FROM || d.SMTP_USER || "",
  cloudinary: {
    cloudName: d.CLOUDINARY_CLOUD_NAME || "",
    apiKey: d.CLOUDINARY_API_KEY || "",
    apiSecret: d.CLOUDINARY_API_SECRET || "",
  },
  exchangeRateUrl: d.EXCHANGE_RATE_URL || "https://open.er-api.com/v6/latest/USD",
  cronSecret: d.CRON_SECRET || "",
};