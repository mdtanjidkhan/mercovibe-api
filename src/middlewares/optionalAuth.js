import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../modules/auth/auth.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// লগইন করা থাকলে req.user বসে, না থাকলে null (Guest)
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (session && session.user.status !== "active") {
    throw new AppError("Your account is not active", 403);
  }
  req.user = session ? session.user : null;
  next();
});