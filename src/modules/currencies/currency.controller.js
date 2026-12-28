import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./currency.service.js";

export const config = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getConfig());
});

export const refresh = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.refreshRates(), "Exchange rates refreshed");
});