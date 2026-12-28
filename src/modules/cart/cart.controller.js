import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./cart.service.js";

export const quote = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.quote(req.validated.body.items));
});

export const getMine = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getCart(req.user.id));
});

export const saveMine = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.saveCart(req.user.id, req.validated.body.items), "Cart saved");
});

export const merge = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.mergeCart(req.user.id, req.validated.body.items), "Cart merged");
});