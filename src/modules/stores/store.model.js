import mongoose from "mongoose";
import { imageSubSchema } from "../uploads/image.schema.js";
const storeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 120, default: "" },
     logo: { type: imageSubSchema, default: null },
    banner: { type: imageSubSchema, default: null },
    // "platform" = Admin এর Official Store, "seller" = Seller এর Store (Task 15)
    ownerType: { type: String, enum: ["platform", "seller"], required: true },
    sellerId: { type: String, default: null },
    status: { type: String, enum: ["active", "inactive", "suspended"], default: "active" },
    createdBy: { type: String, required: true },
    updatedBy: { type: String, required: true },
  },
  { timestamps: true }
);

// Official Store মাত্র একটাই থাকতে পারবে
storeSchema.index(
  { ownerType: 1 },
  { unique: true, partialFilterExpression: { ownerType: "platform" } }
);

export const Store = mongoose.models.Store || mongoose.model("Store", storeSchema);