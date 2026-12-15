import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./storefront.service.js";

export const home = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getHome());
});