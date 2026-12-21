import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { productListQuerySchema, slugParamSchema } from "./storefront.validator.js";
import * as controller from "./storefront.controller.js";

// সবার জন্য খোলা (login লাগে না)
const router = Router();

router.get("/home", controller.home);
router.get("/products", validate({ query: productListQuerySchema }), controller.products);
router.get("/products/:slug", validate({ params: slugParamSchema }), controller.product);
router.get("/categories/:slug", validate({ params: slugParamSchema }), controller.category);
router.get("/brands/:slug", validate({ params: slugParamSchema }), controller.brand);
router.get("/stores/:slug", validate({ params: slugParamSchema }), controller.store);

export default router;