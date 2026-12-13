import mongoose from "mongoose";
import { ALL_PERMISSIONS } from "../../constants/roles.js";

const invitationSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    role: { type: String, enum: ["product_manager"], default: "product_manager" },
    permissions: {
      type: [{ type: String, enum: ALL_PERMISSIONS }],
      default: [],
    },
    // আসল token কখনো সংরক্ষণ করা হয় না, শুধু hash
    tokenHash: { type: String, required: true, unique: true },
    // "expired" আলাদা status না, expiresAt দেখে হিসাব করা হয়
    status: { type: String, enum: ["pending", "accepted", "revoked"], default: "pending" },
    expiresAt: { type: Date, required: true },
    invitedBy: { type: String, required: true },
    lastSentAt: { type: Date },
    acceptedAt: { type: Date },
    userId: { type: String },
  },
  { timestamps: true }
);

// একই email এ একসাথে একটাই Pending Invitation
invitationSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);
invitationSchema.index({ status: 1, createdAt: -1 });

export const Invitation =
  mongoose.models.Invitation || mongoose.model("Invitation", invitationSchema);