import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/AppError.js";
import * as service from "./upload.service.js";

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("Please choose an image file", 400);
  const data = await service.uploadImage({
    buffer: req.file.buffer,
    purpose: req.uploadPurpose,
  });
  sendSuccess(res, data, "Image uploaded", 201);
});