import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

// গোপন চাবি দিয়ে ডাকা যায়। চাবি সেট না থাকলে এই route-ই নেই
export const requireCronSecret = (req, res, next) => {
  if (!env.cronSecret) return next(new AppError("Not found", 404));

  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(env.cronSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new AppError("Unauthorized", 401));
  }
  next();
};