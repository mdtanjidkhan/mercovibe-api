import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requirePermission } from "../../middlewares/requirePermission.js";
import { validate } from "../../middlewares/validate.js";
import { PERMISSIONS } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import {
  createCategorySchema,
  updateCategorySchema,
  listCategoriesQuerySchema,
} from "./category.validator.js";
import * as controller from "./category.controller.js";

// সবাই দেখতে পারবে (শুধু active)
export const publicCategoryRoutes = Router();
publicCategoryRoutes.get("/", controller.listPublic);

// শুধু permission আছে এমন ব্যবহারকারী
export const manageCategoryRoutes = Router();
manageCategoryRoutes.use(requireAuth, requirePermission(PERMISSIONS.CATEGORIES_MANAGE));

manageCategoryRoutes.get("/", validate({ query: listCategoriesQuerySchema }), controller.listManage);
manageCategoryRoutes.post("/", validate({ body: createCategorySchema }), controller.create);
manageCategoryRoutes.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateCategorySchema }),
  controller.update
);
manageCategoryRoutes.delete("/:id", validate({ params: idParamSchema }), controller.remove);