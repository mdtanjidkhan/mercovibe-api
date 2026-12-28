import { Router } from "express";
import { requireCronSecret } from "./cron.middleware.js";
import * as controller from "./currency.controller.js";

// সবার জন্য খোলা
export const publicI18nRoutes = Router();
publicI18nRoutes.get("/config", controller.config);

// শুধু গোপন চাবি থাকলে (Vercel Cron এ ব্যবহার হবে, Task 23)
export const internalRoutes = Router();
internalRoutes.get("/refresh-rates", requireCronSecret, controller.refresh);