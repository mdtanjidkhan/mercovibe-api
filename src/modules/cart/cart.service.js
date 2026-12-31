import { Cart } from "./cart.model.js";
import { Product } from "../products/product.model.js";
import { getVisibility } from "../storefront/storefront.service.js";
import { MAX_LINES, MAX_QTY } from "./cart.constants.js";

const keyOf = (productId, variantId) => `${productId}:${variantId || ""}`;

// একই item বারবার থাকলে সংখ্যা যোগ হয় (সীমার ভিতরে)
export const normalize = (items) => {
  const map = new Map();
  for (const it of items) {
    const variantId = it.variantId || null;
    const key = keyOf(it.productId, variantId);
    const prev = map.get(key);
    map.set(key, {
      productId: String(it.productId),
      variantId: variantId ? String(variantId) : null,
      quantity: Math.min(MAX_QTY, (prev?.quantity || 0) + it.quantity),
    });
  }
  return [...map.values()].slice(0, MAX_LINES);
};

const percentOff = (price, sale) =>
  sale < price ? Math.round(((price - sale) / price) * 100) : 0;

// ---------- দাম ও stock যাচাই। Cart পেজ ও Checkout দুটোই এটা ব্যবহার করে ----------
// session দিলে transaction এর ভিতরে পড়ে
export const resolveLines = async (rawItems, { session = null } = {}) => {
  const items = normalize(rawItems);
  const { stores, filter } = await getVisibility();
  const storeMap = new Map(stores.map((s) => [String(s._id), s]));

  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await Product.find({ ...filter, _id: { $in: ids } })
    .session(session)
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = items.map((item) => {
    const base = {
      key: keyOf(item.productId, item.variantId),
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
    };

    // দৃশ্যমান না (Draft, Suspended, বন্ধ Category বা Store, মুছে ফেলা)
    const product = byId.get(item.productId);
    if (!product) return { ...base, status: "unavailable" };

    const hasVariants = (product.variants || []).length > 0;
    let variant = null;
    if (hasVariants) {
      variant = product.variants.find((v) => String(v._id) === item.variantId);
      if (!variant) return { ...base, status: "unavailable" };
    } else if (item.variantId) {
      return { ...base, status: "unavailable" };
    }

    const source = variant || product;
    const available = Math.min(MAX_QTY, source.stock);
    const effectiveQuantity = Math.min(item.quantity, available);
    const status =
      available === 0 ? "out_of_stock" : effectiveQuantity < item.quantity ? "reduced" : "ok";

    const images = variant?.images?.length ? variant.images : product.images;
    const store = storeMap.get(String(product.storeId));

    return {
      ...base,
      status,
      effectiveQuantity,
      maxQuantity: available,
      name: product.name,
      slug: product.slug,
      sku: source.sku, // শুধু ভিতরে ব্যবহার, বাইরে যায় না (quote এ বাদ পড়ে)
      image: images?.[0]?.url || null,
      options: variant ? variant.options.map((o) => ({ name: o.name, value: o.value })) : [],
      store: store
        ? { id: String(store._id), name: store.name, slug: store.slug, ownerType: store.ownerType }
        : null,
      unitPriceCents: source.salePriceCents,
      regularUnitPriceCents: source.priceCents,
      discountPercent: percentOff(source.priceCents, source.salePriceCents),
      lineTotalCents: source.salePriceCents * effectiveQuantity,
    };
  });

  const payable = lines.filter((l) => l.effectiveQuantity > 0);
  return {
    lines,
    subtotalCents: payable.reduce((sum, l) => sum + l.lineTotalCents, 0),
    itemCount: payable.reduce((sum, l) => sum + l.effectiveQuantity, 0),
  };
};

export const quote = async (rawItems) => {
  const result = await resolveLines(rawItems);
  return {
    currency: "USD",
    // eslint-disable-next-line no-unused-vars
    lines: result.lines.map(({ sku, ...publicLine }) => publicLine),
    subtotalCents: result.subtotalCents,
    itemCount: result.itemCount,
  };
};

// ---------- লগইন করা ব্যবহারকারীর cart ----------

const toOut = (i) => ({
  productId: String(i.productId),
  variantId: i.variantId ? String(i.variantId) : null,
  quantity: i.quantity,
});

export const getCart = async (userId) => {
  const cart = await Cart.findOne({ userId }).lean();
  return { items: (cart?.items || []).map(toOut) };
};

const upsert = (userId, items) =>
  Cart.updateOne({ userId }, { $set: { items } }, { upsert: true, runValidators: true });

export const saveCart = async (userId, items) => {
  const normalized = normalize(items);
  try {
    await upsert(userId, normalized);
  } catch (err) {
    // দুটো request একসাথে প্রথমবার cart বানাতে গেলে একবার আবার চেষ্টা
    if (err.code === 11000) await upsert(userId, normalized);
    else throw err;
  }
  return { items: normalized };
};

// Guest cart কে সংরক্ষিত cart এর সাথে মেলানো
export const mergeCart = async (userId, guestItems) => {
  const existing = await getCart(userId);
  return saveCart(userId, [...existing.items, ...guestItems]);
};