import { env } from "../config/env.js";
import { AppError } from "./AppError.js";

// Development এ email terminal এ print হয়।
// Production এর আগে এখানে আসল email provider বসাতে হবে।
export const sendEmail = async ({ to, subject, text }) => {
  if (env.nodeEnv === "development") {
    console.log("\n========== EMAIL (dev) ==========");
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(text);
    console.log("=================================\n");
    return;
  }
  throw new AppError("Email provider is not configured", 500);
};