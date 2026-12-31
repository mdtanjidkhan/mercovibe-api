import { Router } from "express";
import { optionalAuth } from "../../middlewares/optionalAuth.js";
import { validate } from "../../middlewares/validate.js";
import { orderLimiter } from "../../middlewares/rateLimiter.js";
import { requireCronSecret } from "../currencies/cron.middleware.js";
import {
  cancelBody,
  createOrderSchema,
  orderNumberParam,
  tokenQuery,
} from "./order.validator.js";
import * as controller from "./order.controller.js";

// Guest ও লগইন করা, দুজনেই (optionalAuth)
export const orderRoutes = Router();
orderRoutes.use(optionalAuth);

orderRoutes.post("/", orderLimiter, validate({ body: createOrderSchema }), controller.create);
orderRoutes.get(
  "/:orderNumber",
  validate({ params: orderNumberParam, query: tokenQuery }),
  controller.getOne
);
orderRoutes.post(
  "/:orderNumber/cancel",
  validate({ params: orderNumberParam, body: cancelBody }),
  controller.cancel
);

// গোপন চাবি দিয়ে (Vercel Cron এ ব্যবহার হবে, Task 23)
export const orderInternalRoutes = Router();
orderInternalRoutes.get("/expire-orders", requireCronSecret, controller.expire);