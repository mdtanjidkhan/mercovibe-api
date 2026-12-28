import { Product } from "../products/product.model.js";
import { Store } from "../stores/store.model.js";
import { Category } from "../categories/category.model.js";
import { Brand } from "../brands/brand.model.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { buildPagination } from "../../utils/pagination.js";
import { videoOut } from "../../utils/video.js";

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

const DISCOUNT_RATIO = {
  $addFields: {
    discountRatio: {
      $divide: [{ $subtract: ["$priceCents", "$salePriceCents"] }, "$priceCents"],
    },
  },
};

const SORTS = {
  newest: { publishedAt: -1, _id: -1 },
  price_asc: { salePriceCents: 1, _id: 1 },
  price_desc: { salePriceCents: -1, _id: -1 },
  discount: { discountRatio: -1, publishedAt: -1, _id: -1 },
};

// Category active এবং তার parent ও active, শুধু এমনগুলো দেখানো হয়
const loadVisibleCategories = async () => {
  const active = await Category.find({ status: "active" })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
  const activeIds = new Set(active.map((c) => String(c._id)));
  return active.filter((c) => !c.parentId || activeIds.has(String(c.parentId)));
};

export const getVisibility = async () => {
  const [categories, stores] = await Promise.all([
    loadVisibleCategories(),
    Store.find({ status: "active" })
      .select("name slug description logo ownerType createdAt")
      .lean(),
  ]);

  return {
    categories,
    stores,
    filter: {
      status: "approved",
      categoryId: { $in: categories.map((c) => c._id) },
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

// ---------- Homepage ----------

export const getHome = async () => {
  const { stores, filter } = await getVisibility();
  const storeMap = new Map(stores.map((s) => [String(s._id), s]));

  const [deals, newArrivals] = await Promise.all([
    Product.aggregate([
      { $match: { ...filter, $expr: { $lt: ["$salePriceCents", "$priceCents"] } } },
      DISCOUNT_RATIO,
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

// ---------- Shop / Search / Category / Brand / Store এর product তালিকা ----------

export const listProducts = async (q) => {
  const { categories, stores, filter: base } = await getVisibility();
  const storeMap = new Map(stores.map((s) => [String(s._id), s]));

  const empty = {
    items: [],
    pagination: buildPagination(q.page, q.limit, 0),
    facets: { brands: [], priceRange: null },
  };

  const filter = { ...base };

  if (q.category) {
    const cat = categories.find((c) => c.slug === q.category);
    if (!cat) return empty;
    // Category বাছলে তার Subcategory এর product ও আসে
    filter.categoryId = {
      $in: [
        cat._id,
        ...categories
          .filter((c) => String(c.parentId) === String(cat._id))
          .map((c) => c._id),
      ],
    };
  }

  if (q.store) {
    const store = stores.find((s) => s.slug === q.store);
    if (!store) return empty;
    filter.storeId = store._id;
  }

  // একাধিক শব্দ হলে সব শব্দ নাম বা tag এ মিলতে হবে
  const tokens = q.q ? q.q.split(/\s+/).filter(Boolean).slice(0, 5) : [];
  if (tokens.length) {
    filter.$and = tokens.map((t) => {
      const rx = new RegExp(escapeRegex(t), "i");
      return { $or: [{ name: rx }, { tags: rx }] };
    });
  }

  if (q.inStock) filter.stock = { $gt: 0 };
  if (q.onSale) filter.$expr = { $lt: ["$salePriceCents", "$priceCents"] };

  // দাম: discount এর পরের দাম (Variant থাকলে সবচেয়ে কম variant এর দাম)
  const priceCond = {};
  if (q.minPrice !== undefined) priceCond.$gte = q.minPrice;
  if (q.maxPrice !== undefined) priceCond.$lte = q.maxPrice;
  const priceFilter = Object.keys(priceCond).length ? { salePriceCents: priceCond } : {};

  let brandFilter = {};
  if (q.brand.length) {
    const brands = await Brand.find({ slug: { $in: q.brand }, status: "active" })
      .select("_id")
      .lean();
    brandFilter = { brandId: { $in: brands.map((b) => b._id) } };
  }

  const listFilter = { ...filter, ...priceFilter, ...brandFilter };
  const brandFacetFilter = { ...filter, ...priceFilter, brandId: { $ne: null } };
  const boundsFilter = { ...filter, ...brandFilter };

  const [items, total, brandCounts, bounds] = await Promise.all([
    Product.aggregate([
      { $match: listFilter },
      DISCOUNT_RATIO,
      { $sort: SORTS[q.sort] },
      { $skip: (q.page - 1) * q.limit },
      { $limit: q.limit },
      CARD_FIELDS,
    ]),
    Product.countDocuments(listFilter),
    // Brand এর তালিকা: Brand filter বাদে বাকি সব filter মেনে
    Product.aggregate([
      { $match: brandFacetFilter },
      { $group: { _id: "$brandId", count: { $sum: 1 } } },
    ]),
    // দামের সীমা: দামের filter বাদে বাকি সব মেনে
    Product.aggregate([
      { $match: boundsFilter },
      { $group: { _id: null, min: { $min: "$salePriceCents" }, max: { $max: "$salePriceCents" } } },
    ]),
  ]);

  const brandDocs = await Brand.find({
    _id: { $in: brandCounts.map((b) => b._id) },
    status: "active",
  })
    .select("name slug")
    .lean();
  const counts = new Map(brandCounts.map((b) => [String(b._id), b.count]));
  const brands = brandDocs
    .map((b) => ({ name: b.name, slug: b.slug, count: counts.get(String(b._id)) || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    items: items.map((p) => toCard(p, storeMap)),
    pagination: buildPagination(q.page, q.limit, total),
    facets: {
      brands,
      priceRange: bounds[0] ? { minCents: bounds[0].min, maxCents: bounds[0].max } : null,
    },
  };
};

// ---------- পেজের শিরোনামের তথ্য ----------

export const getCategory = async (slug) => {
  const categories = await loadVisibleCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) throw new AppError("Category not found", 404);

  const parent = cat.parentId
    ? categories.find((c) => String(c._id) === String(cat.parentId))
    : null;
  const children = categories.filter((c) => String(c.parentId) === String(cat._id));

  return {
    id: String(cat._id),
    name: cat.name,
    nameBn: cat.nameBn || "",
    slug: cat.slug,
    description: cat.description || "",
    imageUrl: cat.image?.url || null,
    parent: parent ? { name: parent.name, slug: parent.slug } : null,
    children: children.map((c) => ({ name: c.name, slug: c.slug })),
  };
};

export const getBrand = async (slug) => {
  const brand = await Brand.findOne({ slug, status: "active" }).lean();
  if (!brand) throw new AppError("Brand not found", 404);
  return {
    id: String(brand._id),
    name: brand.name,
    slug: brand.slug,
    description: brand.description || "",
    website: brand.website || "",
    logoUrl: brand.logo?.url || null,
  };
};

export const getStore = async (slug) => {
  const store = await Store.findOne({ slug, status: "active" }).lean();
  if (!store) throw new AppError("Store not found", 404);
  return {
    id: String(store._id),
    name: store.name,
    slug: store.slug,
    description: store.description || "",
    ownerType: store.ownerType,
    logoUrl: store.logo?.url || null,
    bannerUrl: store.banner?.url || null,
  };
};






// ---------- Product Details ----------

const LOW_STOCK = 5;
const RELATED_LIMIT = 8;

// exact stock সংখ্যা বাইরে যায় না। শুধু ৫ বা কম থাকলে "Only N left"
const stockInfo = (stock) => ({
  inStock: stock > 0,
  left: stock > 0 && stock <= LOW_STOCK ? stock : null,
});

const percentOff = (price, sale) =>
  sale < price ? Math.round(((price - sale) / price) * 100) : 0;

export const getProductDetail = async (slug) => {
  const { categories, stores, filter } = await getVisibility();

  const p = await Product.findOne({ ...filter, slug })
    .populate({ path: "brandId", select: "name slug status" })
    .lean();
  if (!p) throw new AppError("Product not found", 404);

  const category = categories.find((c) => String(c._id) === String(p.categoryId));
  const parent = category?.parentId
    ? categories.find((c) => String(c._id) === String(category.parentId))
    : null;
  const store = stores.find((s) => String(s._id) === String(p.storeId));
  const brand =
    p.brandId && p.brandId.status === "active"
      ? { name: p.brandId.name, slug: p.brandId.slug }
      : null;

  const variants = (p.variants || []).map((v) => ({
    id: String(v._id),
    options: (v.options || []).map((o) => ({ name: o.name, value: o.value })),
    priceCents: v.priceCents,
    salePriceCents: v.salePriceCents,
    discountPercent: percentOff(v.priceCents, v.salePriceCents),
    ...stockInfo(v.stock),
    images: (v.images || []).map((i) => ({ url: i.url })),
  }));

  // Color: [Black, White, Green], Size: [S, M] এর মতো গোছানো তালিকা
  const optionGroups = [];
  for (const v of variants) {
    for (const o of v.options) {
      let group = optionGroups.find((g) => g.name === o.name);
      if (!group) {
        group = { name: o.name, values: [] };
        optionGroups.push(group);
      }
      if (!group.values.includes(o.value)) group.values.push(o.value);
    }
  }

  // Related: নিজের Category আগে, তারপর parent/sibling/child Category
  const family = new Map([[String(category._id), category._id]]);
  for (const c of categories) {
    const pid = c.parentId ? String(c.parentId) : null;
    if (pid === String(category._id)) family.set(String(c._id), c._id);
    if (parent && pid === String(parent._id)) family.set(String(c._id), c._id);
  }
  if (parent) family.set(String(parent._id), parent._id);

  const storeMap = new Map(stores.map((s) => [String(s._id), s]));
  const related = await Product.aggregate([
    {
      $match: {
        ...filter,
        _id: { $ne: p._id },
        categoryId: { $in: [...family.values()] },
      },
    },
    {
      $addFields: {
        sameCategory: { $cond: [{ $eq: ["$categoryId", category._id] }, 1, 0] },
      },
    },
    { $sort: { sameCategory: -1, publishedAt: -1, _id: -1 } },
    { $limit: RELATED_LIMIT },
    CARD_FIELDS,
  ]);

  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription || "",
    description: p.description || "",
    images: (p.images || []).map((i) => ({ url: i.url })),
    categoryPath: [
      ...(parent ? [{ name: parent.name, slug: parent.slug }] : []),
      { name: category.name, slug: category.slug },
    ],
    brand,
    store: store
      ? {
          name: store.name,
          slug: store.slug,
          ownerType: store.ownerType,
          logoUrl: store.logo?.url || null,
        }
      : null,
    currency: p.currency,
    priceCents: p.priceCents,
    salePriceCents: p.salePriceCents,
    discountPercent: percentOff(p.priceCents, p.salePriceCents),
    ...stockInfo(p.stock),
    optionGroups,
    variants,
    specifications: (p.specifications || []).map((s) => ({ key: s.key, value: s.value })),
    video: videoOut(p.video),
    shipping: {
      handlingDays: p.shipping?.handlingDays ?? 0,
      weightKg: p.shipping?.weightKg ?? null,
      lengthCm: p.shipping?.lengthCm ?? null,
      widthCm: p.shipping?.widthCm ?? null,
      heightCm: p.shipping?.heightCm ?? null,
    },
    seoTitle: p.seoTitle || "",
    seoDescription: p.seoDescription || "",
    related: related.map((r) => toCard(r, storeMap)),
  };
};