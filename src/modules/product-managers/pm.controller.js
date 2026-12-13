import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./pm.service.js";

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.list(req.validated.query));
});

export const update = asyncHandler(async (req, res) => {
  const data = await service.update(req.validated.params.id, req.validated.body);
  sendSuccess(res, data, "Product Manager updated");
});