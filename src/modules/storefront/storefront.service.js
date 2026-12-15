import { Product } from "../products/product.model.js";
import { Store } from "../stores/store.model.js";
import { Category } from "../categories/category.model.js";

const CARD_LIMIT = 8;
const STORE_LIMIT = 6;

// কার্ডে যা লাগে শুধু তা-ই আনা হয়। SKU, stock সংখ্যা, মালিকের id ইত্যাদি বাইরে যায় না
const CARD_FIELDS = {
  $project: {
    name: 1,
    slug: 1,
    currency: 1,
    priceCents: 1,
    salePriceCents: 1,
    stock: 1,
    storeId: 1,
    images: { $slice: [{ $ifNull: ["$images", []] }, 1] },
    variantCount: { $size: { $ifNull: ["$variants", []] } },
  },
};

// Category active এবং তার parent ও active, শুধু এমনগুলোর product দেখানো হয়
const visibleCategoryIds = async () => {
  const active = await Category.find({ status: "active" }).select("_id parentId").lean();
  const activeIds = new Set(active.map((c) => String(c._id)));
  return active
    .filter((c) => !c.parentId || activeIds.has(String(c.parentId)))
    .map((c) => c._id);
};

const getVisibility = async () => {
  const [categoryIds, stores] = await Promise.all([
    visibleCategoryIds(),
    Store.find({ status: "active" })
      .select("name slug description logo ownerType createdAt")
      .lean(),
  ]);

  return {
    stores,
    filter: {
      status: "approved",
      categoryId: { $in: categoryIds },
      storeId: { $in: stores.map((s) => s._id) },
    },
  };
};

const toCard = (p, storeMap) => {
  const store = storeMap.get(String(p.storeId));
  const onSale = p.salePriceCents < p.priceCents;
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    image: p.images?.[0]?.url || null,
    currency: p.currency,
    priceCents: p.priceCents,
    salePriceCents: p.salePriceCents,
    discountPercent: onSale
      ? Math.round(((p.priceCents - p.salePriceCents) / p.priceCents) * 100)
      : 0,
    hasVariants: (p.variantCount || 0) > 0,
    inStock: p.stock > 0,
    storeName: store?.name || "",
    storeSlug: store?.slug || "",
  };
};

const toStore = (s) => ({
  id: String(s._id),
  name: s.name,
  slug: s.slug,
  description: s.description || "",
  ownerType: s.ownerType,
  logoUrl: s.logo?.url || null,
});

export const getHome = async () => {
  const { stores, filter } = await getVisibility();
  const storeMap = new Map(stores.map((s) => [String(s._id), s]));

  const [deals, newArrivals] = await Promise.all([
    Product.aggregate([
      { $match: { ...filter, $expr: { $lt: ["$salePriceCents", "$priceCents"] } } },
      {
        $addFields: {
          discountRatio: {
            $divide: [{ $subtract: ["$priceCents", "$salePriceCents"] }, "$priceCents"],
          },
        },
      },
      { $sort: { discountRatio: -1, publishedAt: -1 } },
      { $limit: CARD_LIMIT },
      CARD_FIELDS,
    ]),
    Product.aggregate([
      { $match: filter },
      { $sort: { publishedAt: -1, createdAt: -1 } },
      { $limit: CARD_LIMIT },
      CARD_FIELDS,
    ]),
  ]);

  // Official Store আগে, তারপর নতুন Store
  const featuredStores = [...stores]
    .sort(
      (a, b) =>
        (b.ownerType === "platform") - (a.ownerType === "platform") ||
        new Date(b.createdAt) - new Date(a.createdAt)
    )
    .slice(0, STORE_LIMIT)
    .map(toStore);

  return {
    deals: deals.map((p) => toCard(p, storeMap)),
    newArrivals: newArrivals.map((p) => toCard(p, storeMap)),
    stores: featuredStores,
  };
};