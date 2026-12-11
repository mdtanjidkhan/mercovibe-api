import { AppError } from "../utils/AppError.js";

// ব্যবহার: requireRole("admin") বা requireRole("customer", "seller")
// অবশ্যই requireAuth এর পরে বসবে
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError("Please login to continue", 401));
  if (!roles.includes(req.user.role)) {
    return next(new AppError("You are not allowed to access this resource", 403));
  }
  next();
};