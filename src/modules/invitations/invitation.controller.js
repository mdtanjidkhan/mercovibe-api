import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./invitation.service.js";

export const create = asyncHandler(async (req, res) => {
  const data = await service.create(req.validated.body, req.user.id);
  sendSuccess(res, data, "Invitation sent", 201);
});

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.list(req.validated.query));
});

export const resend = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.resend(req.validated.params.id), "Invitation sent again");
});

export const revoke = asyncHandler(async (req, res) => {
  await service.revoke(req.validated.params.id);
  sendSuccess(res, null, "Invitation revoked");
});

export const verify = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.verify(req.validated.query.token));
});

export const accept = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.accept(req.validated.body), "Account activated");
});