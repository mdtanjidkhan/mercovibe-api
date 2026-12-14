import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requirePermission } from "../../middlewares/requirePermission.js";
import { validate } from "../../middlewares/validate.js";
import { PERMISSIONS } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
} from "./product.validator.js";
import * as controller from "./product.controller.js";

export const manageProductRoutes = Router();
manageProductRoutes.use(requireAuth);

manageProductRoutes.get(
  "/",
  requirePermission(PERMISSIONS.PRODUCTS_VIEW),
  validate({ query: listProductsQuerySchema }),
  controller.list
);
manageProductRoutes.get(
  "/:id",
  requirePermission(PERMISSIONS.PRODUCTS_VIEW),
  validate({ params: idParamSchema }),
  controller.getOne
);
manageProductRoutes.post(
  "/",
  requirePermission(PERMISSIONS.PRODUCTS_CREATE),
  validate({ body: createProductSchema }),
  controller.create
);
manageProductRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.PRODUCTS_EDIT),
  validate({ params: idParamSchema, body: updateProductSchema }),
  controller.update
);
manageProductRoutes.delete(
  "/:id",
  requirePermission(PERMISSIONS.PRODUCTS_DELETE),
  validate({ params: idParamSchema }),
  controller.remove
);