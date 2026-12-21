import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./storefront.service.js";

export const home = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getHome());
});

export const products = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.listProducts(req.validated.query));
});

export const category = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getCategory(req.validated.params.slug));
});

export const brand = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getBrand(req.validated.params.slug));
});

export const store = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getStore(req.validated.params.slug));
});



export const product = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getProductDetail(req.validated.params.slug));
});