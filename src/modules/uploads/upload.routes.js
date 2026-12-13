import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { uploadLimiter } from "../../middlewares/rateLimiter.js";
import { uploadAccess } from "./upload.middleware.js";
import { MAX_IMAGE_BYTES } from "./upload.service.js";
import * as controller from "./upload.controller.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
});

const router = Router();

// ক্রম গুরুত্বপূর্ণ: আগে login ও অনুমতি, তারপর ফাইল গ্রহণ
router.post(
  "/image",
  uploadLimiter,
  requireAuth,
  uploadAccess,
  upload.single("file"),
  controller.uploadImage
);

export default router;