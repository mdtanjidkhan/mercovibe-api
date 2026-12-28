import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { cartLimiter } from "../../middlewares/rateLimiter.js";
import { ROLES } from "../../constants/roles.js";
import { cartBodySchema } from "./cart.validator.js";
import * as controller from "./cart.controller.js";

const router = Router();

// সবার জন্য খোলা (Guest ও): দাম ও stock যাচাই
router.post("/quote", cartLimiter, validate({ body: cartBodySchema }), controller.quote);

// শুধু লগইন করা Customer ও Seller
router.use(requireAuth, requireRole(ROLES.CUSTOMER, ROLES.SELLER));
router.get("/", controller.getMine);
router.put("/", validate({ body: cartBodySchema }), controller.saveMine);
router.post("/merge", validate({ body: cartBodySchema }), controller.merge);

export default router;