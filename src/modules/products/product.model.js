import mongoose from "mongoose";
import { imageSubSchema } from "../uploads/image.schema.js";

const variantSchema = new mongoose.Schema({
  options: {
    type: [
      new mongoose.Schema(
        { name: { type: String, required: true }, value: { type: String, required: true } },
        { _id: false }
      ),
    ],
    default: [],
  },
  sku: { type: String, required: true, uppercase: true, trim: true },
  priceCents: { type: Number, required: true, min: 1 },
  discountType: { type: String, enum: ["none", "percent", "fixed"], default: "none" },
  discountValue: { type: Number, default: 0, min: 0 },
  salePriceCents: { type: Number, required: true, min: 1 },
  stock: { type: Number, default: 0, min: 0 },
  images: { type: [imageSubSchema], default: [] },
});

const specSchema = new mongoose.Schema(
  { key: { type: String, required: true }, value: { type: String, required: true } },
  { _id: false }
);

const videoSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ["youtube", "vimeo"], required: true },
    videoId: { type: String, required: true },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortDescription: { type: String, trim: true, maxlength: 300, default: "" },
    description: { type: String, trim: true, maxlength: 10000, default: "" },
    images: { type: [imageSubSchema], default: [] },

    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
    brandId: { type: mongoose.Schema.Types.ObjectId, ref: "Brand", default: null },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    tags: { type: [String], default: [] },

    // সব টাকা cent এ (পূর্ণ সংখ্যা)। Variant থাকলে এগুলো variant থেকে হিসাব হয়
    currency: { type: String, default: "USD" },
    priceCents: { type: Number, required: true, min: 1 },
    discountType: { type: String, enum: ["none", "percent", "fixed"], default: "none" },
    discountValue: { type: Number, default: 0, min: 0 },
    salePriceCents: { type: Number, required: true, min: 1 },
    stock: { type: Number, default: 0, min: 0 },

    variants: { type: [variantSchema], default: [] },
    specifications: { type: [specSchema], default: [] },
    video: { type: videoSchema, default: null },

    shipping: {
      weightKg: { type: Number, default: null, min: 0 },
      lengthCm: { type: Number, default: null, min: 0 },
      widthCm: { type: Number, default: null, min: 0 },
      heightCm: { type: Number, default: null, min: 0 },
      handlingDays: { type: Number, default: 0, min: 0 },
    },

    seoTitle: { type: String, trim: true, maxlength: 70, default: "" },
    seoDescription: { type: String, trim: true, maxlength: 160, default: "" },

    // মালিকানা: কখনো Frontend থেকে আসে না
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: "Store", required: true },
    ownerType: { type: String, enum: ["platform", "seller"], required: true },
    sellerId: { type: String, default: null },
    createdBy: { type: String, required: true },
    updatedBy: { type: String, required: true },
    reviewedBy: { type: String, default: null },

    status: {
      type: String,
      enum: ["draft", "pending", "approved", "rejected", "suspended", "archived"],
      default: "draft",
    },
    rejectionReason: { type: String, default: "" },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

productSchema.index({ ownerType: 1, status: 1, createdAt: -1 });
productSchema.index({ categoryId: 1 });
productSchema.index({ brandId: 1 });
productSchema.index({ storeId: 1 });
// Variant SKU অনন্য রাখতে। যাদের variant নেই তাদের এই index এ ধরা হয় না
productSchema.index(
  { "variants.sku": 1 },
  { unique: true, partialFilterExpression: { "variants.sku": { $exists: true } } }
);

export const Product = mongoose.models.Product || mongoose.model("Product", productSchema);