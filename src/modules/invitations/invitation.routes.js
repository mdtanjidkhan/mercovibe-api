import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { ROLES } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import {
  createInvitationSchema,
  listInvitationsQuerySchema,
  verifyInvitationQuerySchema,
  acceptInvitationSchema,
} from "./invitation.validator.js";
import * as controller from "./invitation.controller.js";

// শুধু Admin
export const manageInvitationRoutes = Router();
manageInvitationRoutes.use(requireAuth, requireRole(ROLES.ADMIN));

manageInvitationRoutes.get("/", validate({ query: listInvitationsQuerySchema }), controller.list);
manageInvitationRoutes.post("/", validate({ body: createInvitationSchema }), controller.create);
manageInvitationRoutes.post("/:id/resend", validate({ params: idParamSchema }), controller.resend);
manageInvitationRoutes.delete("/:id", validate({ params: idParamSchema }), controller.revoke);

// সবার জন্য (token থাকলেই চলে)
export const publicInvitationRoutes = Router();
publicInvitationRoutes.get("/verify", validate({ query: verifyInvitationQuerySchema }), controller.verify);
publicInvitationRoutes.post("/accept", validate({ body: acceptInvitationSchema }), controller.accept);