import mongoose from "mongoose";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./order.constants.js";

const addressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    country: { type: String, required: true },
    state: { type: String, required: true },
    city: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: "" },
    postalCode: { type: String, default: "" },
  },
  { _id: false }
);

// Order এর সময়ের দাম ও তথ্য। পরে Product বদলালেও এটা বদলায় না
const itemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, required: true },
    slug: { type: String, required: true },
    image: { type: String, default: null },
    sku: { type: String, default: "" },
    options: {
      type: [new mongoose.Schema({ name: String, value: String }, { _id: false })],
      default: [],
    },
    unitPriceCents: { type: Number, required: true },
    regularUnitPriceCents: { type: Number, required: true },
    discountPercent: { type: Number, default: 0 },
    quantity: { type: Number, required: true },
    lineTotalCents: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: String, default: null },
    guestTokenHash: { type: String, default: null }, // আসল token কখনো জমা হয় না
    contact: {
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, default: "" },
    },
    shippingAddress: { type: addressSchema, required: true },
    note: { type: String, default: "" },

    // সব টাকা USD cent এ (আসল হিসাব)
    currency: { type: String, default: "USD" },
    subtotalCents: { type: Number, required: true },
    shippingCents: { type: Number, default: 0 },
    taxCents: { type: Number, default: 0 },
    totalCents: { type: Number, required: true },

    // Order এর সময়ে ব্যবহারকারী যে মুদ্রা দেখছিল, তার আনুমানিক দাম ও তখনকার হার
    display: {
      currency: { type: String, default: "USD" },
      rate: { type: Number, default: 1 },
      decimals: { type: Number, default: 2 },
      totalAmount: { type: Number, default: 0 },
    },

    status: { type: String, enum: ORDER_STATUSES, default: "pending_payment" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid" },
    expiresAt: { type: Date, default: null },
    stockReleased: { type: Boolean, default: false },
    termsAcceptedAt: { type: Date, required: true },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: "" },
    placedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, paymentStatus: 1, expiresAt: 1 });
orderSchema.index({ "contact.email": 1 });

// প্রতিটা Store এর জন্য আলাদা Sub-order
const sellerOrderSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, required: true },
    orderNumber: { type: String, required: true },
    subOrderNumber: { type: String, required: true, unique: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, required: true },
    storeName: { type: String, required: true },
    storeSlug: { type: String, required: true },
    ownerType: { type: String, enum: ["platform", "seller"], required: true },
    sellerId: { type: String, default: null },
    items: { type: [itemSchema], default: [] },
    subtotalCents: { type: Number, required: true },
    status: { type: String, enum: ORDER_STATUSES, default: "pending_payment" },
  },
  { timestamps: true }
);

sellerOrderSchema.index({ orderId: 1 });
sellerOrderSchema.index({ storeId: 1, createdAt: -1 });
sellerOrderSchema.index({ sellerId: 1, createdAt: -1 });

const statusLogSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, required: true },
    orderNumber: { type: String, required: true },
    from: { type: String, default: null },
    to: { type: String, required: true },
    actorType: { type: String, enum: ["customer", "guest", "admin", "system"], required: true },
    actorId: { type: String, default: null },
    note: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
statusLogSchema.index({ orderId: 1, createdAt: 1 });

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
export const SellerOrder =
  mongoose.models.SellerOrder || mongoose.model("SellerOrder", sellerOrderSchema);
export const OrderStatusLog =
  mongoose.models.OrderStatusLog || mongoose.model("OrderStatusLog", statusLogSchema);