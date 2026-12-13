import mongoose from "mongoose";
import { imageSubSchema } from "../uploads/image.schema.js";
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    nameBn: { type: String, trim: true, maxlength: 80, default: "" },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    image: { type: imageSubSchema, default: null },
    parentId: { type: mongoose.Schema.Types.ObjectId, default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    sortOrder: { type: Number, default: 0, min: 0, max: 9999 },
    createdBy: { type: String, required: true },
    updatedBy: { type: String, required: true },
  },
  { timestamps: true }
);

categorySchema.index({ parentId: 1, sortOrder: 1 });
categorySchema.index({ status: 1 });

export const Category =
  mongoose.models.Category || mongoose.model("Category", categorySchema);