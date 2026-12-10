import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../modules/auth/auth.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireAuth = asyncHandler(async (req, res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) throw new AppError("Please login to continue", 401);
  if (session.user.status !== "active") {
    throw new AppError("Your account is not active", 403);
  }

  req.user = session.user;
  req.session = session.session;
  next();
});