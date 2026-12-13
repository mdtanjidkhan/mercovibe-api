import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requirePermission } from "../../middlewares/requirePermission.js";
import { validate } from "../../middlewares/validate.js";
import { PERMISSIONS } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { createBrandSchema, updateBrandSchema, listBrandsQuerySchema } from "./brand.validator.js";
import * as controller from "./brand.controller.js";

export const publicBrandRoutes = Router();
publicBrandRoutes.get("/", controller.listPublic);

export const manageBrandRoutes = Router();
manageBrandRoutes.use(requireAuth, requirePermission(PERMISSIONS.BRANDS_MANAGE));

manageBrandRoutes.get("/", validate({ query: listBrandsQuerySchema }), controller.listManage);
manageBrandRoutes.post("/", validate({ body: createBrandSchema }), controller.create);
manageBrandRoutes.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateBrandSchema }),
  controller.update
);
manageBrandRoutes.delete("/:id", validate({ params: idParamSchema }), controller.remove);