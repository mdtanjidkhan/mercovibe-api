import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MongoClient } from "mongodb";
import { env } from "../../config/env.js";
import { sendEmail } from "../../utils/sendEmail.js";
import { skipVerificationFor } from "../../utils/emailSuppress.js";

export const mongoClient = new MongoClient(env.mongodbUri);
export const db = mongoClient.db(); // database নাম আসে MONGODB_URI থেকে

const safeSend = (payload) =>
  sendEmail(payload).catch((err) =>
    console.error("Email send failed:", err.message)
  );

export const auth = betterAuth({
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  trustedOrigins: [env.clientUrl],
  database: mongodbAdapter(db),

  user: {
    modelName: "users",
    additionalFields: {
      // input: false = Frontend থেকে এই মান পাঠানো যাবে না
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      status: { type: "string", required: false, defaultValue: "active", input: false },
      permissions: { type: "string[]", required: false, defaultValue: [], input: false },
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
        sendVerificationEmail: async ({ user, url }) => {
      if (skipVerificationFor.has(user.email.toLowerCase())) return;
      safeSend({
        to: user.email,
        subject: "Verify your email",
        text: `Hi ${user.name},\n\nVerify your email using this link:\n${url}`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      safeSend({
        to: user.email,
        subject: "Verify your email",
        text: `Hi ${user.name},\n\nVerify your email using this link:\n${url}`,
      });
    },
  },
});