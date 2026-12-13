import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { ROLES } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listPmQuerySchema, updatePmSchema } from "./pm.validator.js";
import * as controller from "./pm.controller.js";

export const manageProductManagerRoutes = Router();
manageProductManagerRoutes.use(requireAuth, requireRole(ROLES.ADMIN));

manageProductManagerRoutes.get("/", validate({ query: listPmQuerySchema }), controller.list);
manageProductManagerRoutes.patch(
  "/:id",
  validate({ params: idParamSchema, body: updatePmSchema }),
  controller.update
);