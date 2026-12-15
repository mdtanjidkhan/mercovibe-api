import { Router } from "express";
import * as controller from "./storefront.controller.js";

// সবার জন্য খোলা (login লাগে না)
const router = Router();
router.get("/home", controller.home);

export default router;