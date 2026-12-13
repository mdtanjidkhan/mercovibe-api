import mongoose from "mongoose";
import { imageSubSchema } from "../uploads/image.schema.js";

const brandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    website: { type: String, trim: true, maxlength: 200, default: "" },logo: { type: imageSubSchema, default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    createdBy: { type: String, required: true },
    updatedBy: { type: String, required: true },
  },
  { timestamps: true }
);

brandSchema.index({ status: 1 });

export const Brand = mongoose.models.Brand || mongoose.model("Brand", brandSchema);