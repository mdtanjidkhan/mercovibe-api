import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./product.service.js";

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.list(req.validated.query));
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.get(req.validated.params.id));
});

export const create = asyncHandler(async (req, res) => {
  const data = await service.create(req.validated.body, req.user);
  sendSuccess(res, data, "Product created", 201);
});

export const update = asyncHandler(async (req, res) => {
  const data = await service.update(req.validated.params.id, req.validated.body, req.user);
  sendSuccess(res, data, "Product updated");
});

export const remove = asyncHandler(async (req, res) => {
  await service.remove(req.validated.params.id);
  sendSuccess(res, null, "Product deleted");
});