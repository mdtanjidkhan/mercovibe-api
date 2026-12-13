// import { env } from "../config/env.js";
// import { AppError } from "./AppError.js";

// // Development এ email terminal এ print হয়।
// // Production এর আগে এখানে আসল email provider বসাতে হবে।
// export const sendEmail = async ({ to, subject, text }) => {
//   if (env.nodeEnv === "development") {
//     console.log("\n========== EMAIL (dev) ==========");
//     console.log(`To: ${to}`);
//     console.log(`Subject: ${subject}`);
//     console.log(text);
//     console.log("=================================\n");
//     return;
//   }
//   throw new AppError("Email provider is not configured", 500);
// };

import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { AppError } from "./AppError.js";

const transporter = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    })
  : null;

export const sendEmail = async ({ to, subject, text }) => {
  // ১. SMTP ঠিক করা থাকলে আসল email যাবে
  if (transporter) {
    await transporter.sendMail({ from: env.emailFrom, to, subject, text });
    return;
  }

  // ২. SMTP না থাকলে শুধু development এ terminal এ print হবে
  if (env.nodeEnv === "development") {
    console.log("\n========== EMAIL (dev, not sent) ==========");
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(text);
    console.log("===========================================\n");
    return;
  }

  throw new AppError("Email provider is not configured", 500);
};