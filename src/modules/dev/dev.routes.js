import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requirePermission } from "../../middlewares/requirePermission.js";
import { ROLES, PERMISSIONS } from "../../constants/roles.js";
import { sendSuccess } from "../../utils/apiResponse.js";

const router = Router();

router.get("/admin-only", requireAuth, requireRole(ROLES.ADMIN), (req, res) =>
  sendSuccess(res, { who: req.user.email }, "Admin access OK")
);

router.get("/pm-only", requireAuth, requireRole(ROLES.PRODUCT_MANAGER), (req, res) =>
  sendSuccess(res, { who: req.user.email }, "Product Manager access OK")
);

router.get("/shopper", requireAuth, requireRole(ROLES.CUSTOMER, ROLES.SELLER), (req, res) =>
  sendSuccess(res, { who: req.user.email }, "Customer/Seller access OK")
);

router.get(
  "/can-approve",
  requireAuth,
  requirePermission(PERMISSIONS.PRODUCTS_APPROVE),
  (req, res) => sendSuccess(res, { who: req.user.email }, "products.approve permission OK")
);

export default router;