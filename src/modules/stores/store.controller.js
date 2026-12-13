import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./store.service.js";

export const getOfficial = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getOfficial());
});

export const updateOfficial = asyncHandler(async (req, res) => {
  const data = await service.updateOfficial(req.validated.body, req.user.id);
  sendSuccess(res, data, "Official Store updated");
});