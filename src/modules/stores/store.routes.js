import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { ROLES } from "../../constants/roles.js";
import { updateOfficialStoreSchema } from "./store.validator.js";
import * as controller from "./store.controller.js";

export const manageOfficialStoreRoutes = Router();
manageOfficialStoreRoutes.use(requireAuth, requireRole(ROLES.ADMIN));

manageOfficialStoreRoutes.get("/", controller.getOfficial);
manageOfficialStoreRoutes.patch(
  "/",
  validate({ body: updateOfficialStoreSchema }),
  controller.updateOfficial
);