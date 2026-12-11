import { ROLES } from "../constants/roles.js";
import { AppError } from "../utils/AppError.js";

// ব্যবহার: requirePermission("products.approve")
// Admin সবসময় পাস। Product Manager এর সব permission থাকতে হবে। বাকিরা পাবে না।
export const requirePermission = (...required) => (req, res, next) => {
  const user = req.user;
  if (!user) return next(new AppError("Please login to continue", 401));

  if (user.role === ROLES.ADMIN) return next();

  if (user.role === ROLES.PRODUCT_MANAGER) {
    const owned = Array.isArray(user.permissions) ? user.permissions : [];
    if (required.every((p) => owned.includes(p))) return next();
  }

  next(new AppError("You do not have permission to perform this action", 403));
};