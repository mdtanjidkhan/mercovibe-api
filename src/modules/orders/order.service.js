import crypto from "node:crypto";
import mongoose from "mongoose";
import { Order, SellerOrder, OrderStatusLog } from "./order.model.js";
import { UNPAID_HOLD_MINUTES } from "./order.constants.js";
import { Product } from "../products/product.model.js";
import { Store } from "../stores/store.model.js";
import { Cart } from "../cart/cart.model.js";
import { Currency } from "../currencies/currency.model.js";
import { resolveLines } from "../cart/cart.service.js";
import { AppError } from "../../utils/AppError.js";
import { generateToken, hashToken } from "../../utils/token.js";
import { sendEmail } from "../../utils/sendEmail.js";
import { env } from "../../config/env.js";
import { ROLES } from "../../constants/roles.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // দেখতে একই রকম অক্ষর (0,O,1,I,L) বাদ
const newOrderNumber = () =>
  "MV-" +
  [...crypto.randomBytes(10)].map((b) => ALPHABET[b % ALPHABET.length]).join("");

const usd = (cents) => `$${(cents / 100).toFixed(2)} USD`;

// ---------- stock ----------

// শর্ত সহ কমানো: stock যথেষ্ট না থাকলে কিছুই কমে না (দুজন একসাথে শেষ stock কিনতে পারবে না)
const reserveStock = async (line, session) => {
  const qty = line.effectiveQuantity;
  let res;
  if (line.variantId) {
    res = await Product.updateOne(
      {
        _id: line.productId,
        variants: { $elemMatch: { _id: line.variantId, stock: { $gte: qty } } },
      },
      { $inc: { "variants.$[v].stock": -qty, stock: -qty } },
      { arrayFilters: [{ "v._id": new mongoose.Types.ObjectId(line.variantId) }], session }
    );
  } else {
    res = await Product.updateOne(
      { _id: line.productId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { session }
    );
  }
  if (res.modifiedCount !== 1) {
    throw new AppError("An item just went out of stock. Please review your cart.", 409);
  }
};

const restoreStock = async (subOrders, session) => {
  for (const sub of subOrders) {
    for (const item of sub.items) {
      if (item.variantId) {
        await Product.updateOne(
          { _id: item.productId, "variants._id": item.variantId },
          { $inc: { "variants.$[v].stock": item.quantity, stock: item.quantity } },
          { arrayFilters: [{ "v._id": item.variantId }], session }
        );
      } else {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } },
          { session }
        );
      }
    }
  }
};

// ---------- সহায়ক ----------

const displaySnapshot = async (code, totalCents) => {
  const c =
    code === "USD"
      ? null
      : await Currency.findOne({ code, status: "active", rate: { $gt: 0 } }).lean();
  if (!c) return { currency: "USD", rate: 1, decimals: 2, totalAmount: totalCents / 100 };
  const factor = 10 ** c.decimals;
  return {
    currency: c.code,
    rate: c.rate,
    decimals: c.decimals,
    totalAmount: Math.round((totalCents / 100) * c.rate * factor) / factor,
  };
};

const toItem = (l) => ({
  productId: l.productId,
  variantId: l.variantId,
  name: l.name,
  slug: l.slug,
  image: l.image,
  sku: l.sku,
  options: l.options,
  unitPriceCents: l.unitPriceCents,
  regularUnitPriceCents: l.regularUnitPriceCents,
  discountPercent: l.discountPercent,
  quantity: l.effectiveQuantity,
  lineTotalCents: l.lineTotalCents,
});

const canAccess = (order, user, token) => {
  if (user && order.userId && order.userId === user.id) return true;
  if (token && order.guestTokenHash) {
    const a = Buffer.from(hashToken(token));
    const b = Buffer.from(order.guestTokenHash);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return false;
};

const serialize = (order, subs) => ({
  orderNumber: order.orderNumber,
  status: order.status,
  paymentStatus: order.paymentStatus,
  placedAt: order.placedAt,
  expiresAt: order.status === "pending_payment" ? order.expiresAt : null,
  contact: { email: order.contact.email, phone: order.contact.phone },
  shippingAddress: order.shippingAddress,
  note: order.note,
  currency: order.currency,
  subtotalCents: order.subtotalCents,
  shippingCents: order.shippingCents,
  taxCents: order.taxCents,
  totalCents: order.totalCents,
  display: order.display,
  sellerOrders: subs.map((s) => ({
    subOrderNumber: s.subOrderNumber,
    status: s.status,
    store: { name: s.storeName, slug: s.storeSlug, ownerType: s.ownerType },
    subtotalCents: s.subtotalCents,
    items: s.items.map((i) => ({
      name: i.name,
      slug: i.slug,
      image: i.image,
      options: i.options,
      quantity: i.quantity,
      unitPriceCents: i.unitPriceCents,
      regularUnitPriceCents: i.regularUnitPriceCents,
      lineTotalCents: i.lineTotalCents,
    })),
  })),
});

const notifyPlaced = (order, subOrders, guestToken) => {
  const link = `${env.clientUrl}/order-success?o=${order.orderNumber}${
    guestToken ? `&t=${guestToken}` : ""
  }`;
  const lines = subOrders
    .flatMap((s) => s.items)
    .map((i) => `- ${i.name} x ${i.quantity}`)
    .join("\n");
  sendEmail({
    to: order.contact.email,
    subject: `Your order ${order.orderNumber}`,
    text:
      `Thank you for your order.\n\nOrder number: ${order.orderNumber}\n\n${lines}\n\n` +
      `Total: ${usd(order.totalCents)}\n\n` +
      `View your order: ${link}\n\n` +
      `Online payment is not available yet. Unpaid orders are released automatically after ` +
      `${UNPAID_HOLD_MINUTES} minutes.`,
  }).catch((err) => console.error("Order email failed:", err.message));
};

// ---------- Order তৈরি ----------

export const createOrder = async (input, user) => {
  if (user && ![ROLES.CUSTOMER, ROLES.SELLER].includes(user.role)) {
    throw new AppError("Please use a customer account to place orders", 403);
  }
  // লগইন করা হলে account এর email, না হলে ফর্মে দেওয়া
  const email = (user ? user.email : input.contact?.email || "").toLowerCase();
  if (!email) throw new AppError("Email is required", 400);

  const guestToken = user ? null : generateToken();

  const doCreate = () =>
    mongoose.connection.transaction(async (session) => {
      const { lines, subtotalCents } = await resolveLines(input.items, { session });
      if (lines.length === 0) throw new AppError("Your cart is empty", 400);

      // কিছু বদলে থাকলে চুপচাপ ঠিক না করে আটকে দেওয়া
      const problems = lines.filter((l) => l.status !== "ok");
      if (problems.length) {
        throw new AppError(
          "Some items in your cart changed. Please review your cart.",
          409,
          problems.map((l) => ({
            productId: l.productId,
            variantId: l.variantId,
            name: l.name || null,
            status: l.status,
            maxQuantity: l.maxQuantity ?? 0,
          }))
        );
      }

      for (const line of lines) await reserveStock(line, session);

      const storeIds = [...new Set(lines.map((l) => l.store.id))];
      const stores = await Store.find({ _id: { $in: storeIds } }).session(session).lean();
      const storeById = new Map(stores.map((s) => [String(s._id), s]));

      // Shipping ও Tax এর হিসাব আসবে Task 21 এ। এখন ০
      const shippingCents = 0;
      const taxCents = 0;
      const totalCents = subtotalCents + shippingCents + taxCents;

      const orderNumber = newOrderNumber();
      const now = new Date();

      const [order] = await Order.create(
        [
          {
            orderNumber,
            userId: user ? user.id : null,
            guestTokenHash: guestToken ? hashToken(guestToken) : null,
            contact: { email, phone: input.shippingAddress.phone },
            shippingAddress: input.shippingAddress,
            note: input.note,
            currency: "USD",
            subtotalCents,
            shippingCents,
            taxCents,
            totalCents,
            display: await displaySnapshot(input.currency, totalCents),
            status: "pending_payment",
            paymentStatus: "unpaid",
            expiresAt: new Date(now.getTime() + UNPAID_HOLD_MINUTES * 60 * 1000),
            termsAcceptedAt: now,
            placedAt: now,
          },
        ],
        { session }
      );

      // Store অনুযায়ী ভাগ করে Sub-order
      const groups = new Map();
      for (const l of lines) {
        if (!groups.has(l.store.id)) groups.set(l.store.id, []);
        groups.get(l.store.id).push(l);
      }
      const subDocs = [...groups.entries()].map(([storeId, group], index) => {
        const store = storeById.get(storeId);
        const items = group.map(toItem);
        return {
          orderId: order._id,
          orderNumber,
          subOrderNumber: `${orderNumber}-${index + 1}`,
          storeId,
          storeName: store.name,
          storeSlug: store.slug,
          ownerType: store.ownerType,
          sellerId: store.sellerId || null,
          items,
          subtotalCents: items.reduce((sum, i) => sum + i.lineTotalCents, 0),
          status: "pending_payment",
        };
      });
      await SellerOrder.insertMany(subDocs, { session });

      await OrderStatusLog.create(
        [
          {
            orderId: order._id,
            orderNumber,
            from: null,
            to: "pending_payment",
            actorType: user ? "customer" : "guest",
            actorId: user ? user.id : null,
          },
        ],
        { session }
      );

      // লগইন করা ব্যবহারকারীর সংরক্ষিত Cart খালি
      if (user) {
        await Cart.updateOne({ userId: user.id }, { $set: { items: [] } }, { session });
      }

      return { order: order.toObject(), subOrders: subDocs };
    });

  let created;
  try {
    created = await doCreate();
  } catch (err) {
    // Order নম্বর হুবহু মিলে গেলে (প্রায় অসম্ভব) একবার আবার
    if (err.code === 11000) created = await doCreate();
    else throw err;
  }

  notifyPlaced(created.order, created.subOrders, guestToken);

  return {
    orderNumber: created.order.orderNumber,
    accessToken: guestToken, // শুধু Guest এর জন্য, শুধু এই একবার
    status: created.order.status,
    expiresAt: created.order.expiresAt,
    totalCents: created.order.totalCents,
  };
};

// ---------- Order দেখা ----------

export const getOrder = async (orderNumber, { user, token }) => {
  const order = await Order.findOne({ orderNumber }).lean();
  // অন্যের Order হলে "নেই" বলা হয়, যাতে নম্বর আন্দাজ করা না যায়
  if (!order || !canAccess(order, user, token)) throw new AppError("Order not found", 404);
  const subs = await SellerOrder.find({ orderId: order._id }).sort({ subOrderNumber: 1 }).lean();
  return serialize(order, subs);
};

// ---------- বাতিল ----------

// "দখল" নেওয়া: একই সাথে দুটো বাতিল (Customer ও সময়ের) হলেও stock একবারই ফেরে
const cancelClaimed = (orderId, { reason, actorType, actorId = null }) =>
  mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, status: "pending_payment", paymentStatus: "unpaid", stockReleased: false },
      {
        $set: {
          status: "cancelled",
          stockReleased: true,
          cancelledAt: new Date(),
          cancelReason: reason,
        },
      },
      { new: true, session }
    );
    if (!order) return null;

    const subs = await SellerOrder.find({ orderId: order._id }).session(session);
    await restoreStock(subs, session);
    await SellerOrder.updateMany({ orderId: order._id }, { $set: { status: "cancelled" } }, { session });
    await OrderStatusLog.create(
      [
        {
          orderId: order._id,
          orderNumber: order.orderNumber,
          from: "pending_payment",
          to: "cancelled",
          actorType,
          actorId,
          note: reason,
        },
      ],
      { session }
    );
    return order;
  });

export const cancelOrder = async (orderNumber, { user, token }) => {
  const order = await Order.findOne({ orderNumber }).lean();
  if (!order || !canAccess(order, user, token)) throw new AppError("Order not found", 404);
  if (order.status !== "pending_payment" || order.paymentStatus !== "unpaid") {
    throw new AppError("This order can no longer be cancelled", 409);
  }

  const done = await cancelClaimed(order._id, {
    reason: "cancelled_by_customer",
    actorType: user ? "customer" : "guest",
    actorId: user ? user.id : null,
  });
  if (!done) throw new AppError("This order can no longer be cancelled", 409);

  return getOrder(orderNumber, { user, token });
};

// সময় পার হওয়া টাকা-না-আসা Order বাতিল ও stock ফেরত
export const expireUnpaidOrders = async () => {
  const due = await Order.find({
    status: "pending_payment",
    paymentStatus: "unpaid",
    stockReleased: false,
    expiresAt: { $lt: new Date() },
  })
    .select("_id")
    .limit(100)
    .lean();

  let cancelled = 0;
  for (const o of due) {
    const result = await cancelClaimed(o._id, { reason: "payment_timeout", actorType: "system" });
    if (result) cancelled += 1;
  }
  return { cancelled };
};