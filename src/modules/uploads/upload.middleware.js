import { AppError } from "../../utils/AppError.js";
import { PERMISSIONS, ROLES } from "../../constants/roles.js";

// anyOf: এর যেকোনো একটা permission থাকলেই চলবে
const PURPOSES = {
  category: { anyOf: [PERMISSIONS.CATEGORIES_MANAGE] },
  brand: { anyOf: [PERMISSIONS.BRANDS_MANAGE] },
  product: { anyOf: [PERMISSIONS.PRODUCTS_CREATE, PERMISSIONS.PRODUCTS_EDIT] },
  store: { adminOnly: true },
};

// ফাইল পড়ার আগেই অনুমতি যাচাই হয়। purpose আসে URL এ: /uploads/image?purpose=product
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
      rule.anyOf.some((p) => owned.includes(p)));

  if (!allowed) {
    return next(new AppError("You do not have permission to upload this image", 403));
  }

  req.uploadPurpose = purpose;
  next();
};