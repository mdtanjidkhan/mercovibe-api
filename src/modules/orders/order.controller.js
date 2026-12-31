import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./order.service.js";

export const create = asyncHandler(async (req, res) => {
  const data = await service.createOrder(req.validated.body, req.user);
  sendSuccess(res, data, "Order placed", 201);
});

export const getOne = asyncHandler(async (req, res) => {
  const data = await service.getOrder(req.validated.params.orderNumber, {
    user: req.user,
    token: req.validated.query.token,
  });
  sendSuccess(res, data);
});

export const cancel = asyncHandler(async (req, res) => {
  const data = await service.cancelOrder(req.validated.params.orderNumber, {
    user: req.user,
    token: req.validated.body.token,
  });
  sendSuccess(res, data, "Order cancelled");
});

export const expire = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.expireUnpaidOrders(), "Expired orders released");
});