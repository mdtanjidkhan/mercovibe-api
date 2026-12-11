import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../utils/apiResponse.js";

const router = Router();

router.get("/me", requireAuth, (req, res) => {
  sendSuccess(res, {
    id: req.user.id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
    status: req.user.status,
    country: req.user.country,
    permissions: Array.isArray(req.user.permissions) ? req.user.permissions : [],
  });
});

export default router;