import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./category.service.js";

export const listPublic = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.listPublic());
});

export const listManage = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.listManage(req.validated.query));
});

export const create = asyncHandler(async (req, res) => {
  const data = await service.create(req.validated.body, req.user.id);
  sendSuccess(res, data, "Category created", 201);
});

export const update = asyncHandler(async (req, res) => {
  const data = await service.update(req.validated.params.id, req.validated.body, req.user.id);
  sendSuccess(res, data, "Category updated");
});

export const remove = asyncHandler(async (req, res) => {
  await service.remove(req.validated.params.id);
  sendSuccess(res, null, "Category deleted");
});