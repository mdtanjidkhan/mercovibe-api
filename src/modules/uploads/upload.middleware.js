import { AppError } from "../../utils/AppError.js";
import { PERMISSIONS, ROLES } from "../../constants/roles.js";

const PURPOSES = {
  category: { permission: PERMISSIONS.CATEGORIES_MANAGE },
  brand: { permission: PERMISSIONS.BRANDS_MANAGE },
  store: { adminOnly: true },
};

// ফাইল পড়ার আগেই অনুমতি যাচাই হয়। purpose আসে URL এ: /uploads/image?purpose=category
export const uploadAccess = (req, res, next) => {
  const purpose = String(req.query.purpose || "");
  if (!Object.hasOwn(PURPOSES, purpose)) {
    return next(new AppError("Invalid upload purpose", 400));
  }

  const rule = PURPOSES[purpose];
  const user = req.user;
  const owned = Array.isArray(user.permissions) ? user.permissions : [];

  const allowed =
    user.role === ROLES.ADMIN ||
    (!rule.adminOnly &&
      user.role === ROLES.PRODUCT_MANAGER &&
      owned.includes(rule.permission));

  if (!allowed) {
    return next(new AppError("You do not have permission to upload this image", 403));
  }

  req.uploadPurpose = purpose;
  next();
};