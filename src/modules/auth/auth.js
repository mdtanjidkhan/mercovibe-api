import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MongoClient } from "mongodb";
import { env } from "../../config/env.js";
import { sendEmail } from "../../utils/sendEmail.js";

const client = new MongoClient(env.mongodbUri);
const db = client.db();

export const auth = betterAuth({
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  trustedOrigins: [env.clientUrl],
  database: mongodbAdapter(db),

  // Collection এর নাম আমাদের plan অনুযায়ী
  user: {
    modelName: "users",
    additionalFields: {
      // input: false মানে Frontend থেকে এই মান পাঠানো যাবে না
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      status: { type: "string", required: false, defaultValue: "active", input: false },
      country: { type: "string", required: true },
    },
  },
  session: { modelName: "sessions" },
  account: { modelName: "accounts" },
  verification: { modelName: "verifications" },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      void sendEmail({
        to: user.email,
        subject: "Reset your password",
        text: `Hi ${user.name},\n\nReset your password using this link:\n${url}\n\nIf you did not request this, ignore this email.`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail({
        to: user.email,
        subject: "Verify your email",
        text: `Hi ${user.name},\n\nVerify your email using this link:\n${url}`,
      });
    },
  },
});