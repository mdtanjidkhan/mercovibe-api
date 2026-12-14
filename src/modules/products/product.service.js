import { Product } from "./product.model.js";
import { Store } from "../stores/store.model.js";
import { Category } from "../categories/category.model.js";
import { Brand } from "../brands/brand.model.js";
import { deleteImage } from "../uploads/upload.service.js";
import { AppError } from "../../utils/AppError.js";
import { slugify } from "../../utils/slugify.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { buildPagination } from "../../utils/pagination.js";
import { ROLES } from "../../constants/roles.js";

const refId = (v) => (v && typeof v === "object" && v._id ? String(v._id) : v ? String(v) : null);
const refName = (v) => (v && typeof v === "object" && "name" in v ? v.name : null);
const imageOut = (i) => ({ url: i.url, publicId: i.publicId });

const videoOut = (v) => {
  if (!v?.videoId) return null;
  return v.provider === "youtube"
    ? {
        provider: "youtube",
        videoId: v.videoId,
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${v.videoId}`,
      }
    : {
        provider: "vimeo",
        videoId: v.videoId,
        url: `https://vimeo.com/${v.videoId}`,
        embedUrl: `https://player.vimeo.com/video/${v.videoId}`,
      };
};

const serialize = (p) => {
  const variants = p.variants || [];
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription,
    description: p.description,
    images: (p.images || []).map(imageOut),
    mainImage: p.images?.[0]?.url || null,
    categoryId: refId(p.categoryId),
    categoryName: refName(p.categoryId),
    brandId: refId(p.brandId),
    brandName: refName(p.brandId),
    sku: p.sku,
    currency: p.currency,
    priceCents: p.priceCents,
    discountType: p.discountType,
    discountValue: p.discountValue,
    salePriceCents: p.salePriceCents,
    stock: p.stock,
    variantCount: variants.length,
    variants: variants.map((v) => ({
      id: String(v._id),
      options: (v.options || []).map((o) => ({ name: o.name, value: o.value })),
      sku: v.sku,
      priceCents: v.priceCents,
      discountType: v.discountType,
      discountValue: v.discountValue,
      salePriceCents: v.salePriceCents,
      stock: v.stock,
      images: (v.images || []).map(imageOut),
    })),
    specifications: (p.specifications || []).map((s) => ({ key: s.key, value: s.value })),
    video: videoOut(p.video),
    tags: p.tags,
    shipping: {
      weightKg: p.shipping?.weightKg ?? null,
      lengthCm: p.shipping?.lengthCm ?? null,
      widthCm: p.shipping?.widthCm ?? null,
      heightCm: p.shipping?.heightCm ?? null,
      handlingDays: p.shipping?.handlingDays ?? 0,
    },
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    status: p.status,
    ownerType: p.ownerType,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    publishedAt: p.publishedAt,
  };
};

const populateRefs = [
  { path: "categoryId", select: "name" },
  { path: "brandId", select: "name" },
];

const getOne = async (id) => {
  const doc = await Product.findById(id).populate(populateRefs).lean();
  return serialize(doc);
};

// এই module শুধু Official Store (platform) এর product সামলায়
const findPlatformProduct = async (id) => {
  const product = await Product.findOne({ _id: id, ownerType: "platform" });
  if (!product) throw new AppError("Product not found", 404);
  return product;
};

// চূড়ান্ত দাম সবসময় Backend হিসাব করে
const computeSale = (priceCents, type, value) => {
  let sale = priceCents;
  if (type === "percent") {
    if (value < 1 || value > 90) {
      throw new AppError("Percent discount must be between 1 and 90", 400);
    }
    sale = Math.round((priceCents * (100 - value)) / 100);
  } else if (type === "fixed") {
    if (value < 1 || value >= priceCents) {
      throw new AppError("Fixed discount must be more than 0 and less than the price", 400);
    }
    sale = priceCents - value;
  }
  if (sale < 1) throw new AppError("Sale price is too low", 400);
  return sale;
};

const assertCategory = async (id) => {
  const category = await Category.findById(id).lean();
  if (!category) throw new AppError("Category not found", 400);
  if (category.status !== "active") throw new AppError("Category is inactive", 400);
};

const assertBrand = async (id) => {
  const brand = await Brand.findById(id).lean();
  if (!brand) throw new AppError("Brand not found", 400);
  if (brand.status !== "active") throw new AppError("Brand is inactive", 400);
};

const uniqueSlug = async (base) => {
  const rows = await Product.find({ slug: new RegExp(`^${escapeRegex(base)}(-\\d+)?$`) })
    .select("slug")
    .lean();
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
};

const assertSlugFree = async (slug, excludeId) => {
  const exists = await Product.exists({ slug, ...(excludeId && { _id: { $ne: excludeId } }) });
  if (exists) throw new AppError("This slug is already used by another product", 409);
};

// ---------- Variant সহায়ক ----------

const prepareVariants = (variants, existingIds) => {
  const seenIds = new Set();
  return variants.map((v) => {
    if (v.id) {
      if (!existingIds.has(v.id)) throw new AppError("Unknown variant", 400);
      if (seenIds.has(v.id)) throw new AppError("Duplicate variant", 400);
      seenIds.add(v.id);
    }
    const discountType = v.discountType ?? "none";
    const discountValue = discountType === "none" ? 0 : (v.discountValue ?? 0);
    const out = {
      options: v.options,
      sku: v.sku,
      priceCents: v.priceCents,
      discountType,
      discountValue,
      salePriceCents: computeSale(v.priceCents, discountType, discountValue),
      stock: v.stock ?? 0,
      images: v.images ?? [],
    };
    if (v.id) out._id = v.id;
    return out;
  });
};

const validateVariantSet = (variants, productSku) => {
  if (variants.length === 0) return;

  const nameKey = (v) =>
    v.options
      .map((o) => o.name)
      .sort()
      .join("|");
  const first = nameKey(variants[0]);

  const combos = new Set();
  const skus = new Set([productSku]);

  for (const v of variants) {
    if (nameKey(v) !== first) {
      throw new AppError(
        "All variants must use the same option types (for example, every variant has Color and Size)",
        400
      );
    }
    const combo = v.options
      .map((o) => `${o.name}:${o.value.toLowerCase()}`)
      .sort()
      .join("|");
    if (combos.has(combo)) {
      throw new AppError(`Two variants have the same options: ${v.options.map((o) => o.value).join(" / ")}`, 400);
    }
    combos.add(combo);

    if (skus.has(v.sku)) throw new AppError(`SKU ${v.sku} is used more than once in this product`, 400);
    skus.add(v.sku);
  }
};

const collectImageIds = (images, variants) =>
  [...images, ...variants.flatMap((v) => v.images || [])].map((i) => i.publicId);

const assertImagesUnique = (images, variants) => {
  const ids = collectImageIds(images, variants);
  if (new Set(ids).size !== ids.length) {
    throw new AppError("The same image cannot be used twice in one product", 400);
  }
};

const assertSkusFree = async (skus, excludeId) => {
  const clash = await Product.findOne({
    ...(excludeId && { _id: { $ne: excludeId } }),
    $or: [{ sku: { $in: skus } }, { "variants.sku": { $in: skus } }],
  })
    .select("_id")
    .lean();
  if (clash) throw new AppError("A SKU is already used by another product", 409);
};

// Variant থাকলে product এর দাম = সবচেয়ে কম variant এর দাম, stock = সব variant এর যোগফল
const rollup = (variants) => {
  const cheapest = variants.reduce((a, b) => (b.salePriceCents < a.salePriceCents ? b : a));
  return {
    priceCents: cheapest.priceCents,
    discountType: cheapest.discountType,
    discountValue: cheapest.discountValue,
    salePriceCents: cheapest.salePriceCents,
    stock: variants.reduce((sum, v) => sum + v.stock, 0),
  };
};

// ---------- Public functions ----------

export const list = async ({ page, limit, search, status, categoryId }) => {
  const filter = { ownerType: "platform" };
  if (status) filter.status = status;
  if (categoryId) filter.categoryId = categoryId;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: rx }, { sku: rx }, { slug: rx }, { "variants.sku": rx }];
  }

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate(populateRefs)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return { items: items.map(serialize), pagination: buildPagination(page, limit, total) };
};

export const get = async (id) => {
  const exists = await Product.exists({ _id: id, ownerType: "platform" });
  if (!exists) throw new AppError("Product not found", 404);
  return getOne(id);
};

export const create = async (data, user) => {
  const store = await Store.findOne({ ownerType: "platform" }).lean();
  if (!store) throw new AppError("Official Store not found", 500);

  const status = data.status ?? "draft";
  if (!["draft", "approved"].includes(status)) {
    throw new AppError("New products can only be saved as Draft or Published", 400);
  }
  const images = data.images ?? [];
  if (status === "approved" && images.length === 0) {
    throw new AppError("Add at least one image before publishing", 400);
  }

  await assertCategory(data.categoryId);
  if (data.brandId) await assertBrand(data.brandId);

  const variants = data.variants?.length ? prepareVariants(data.variants, new Set()) : [];
  validateVariantSet(variants, data.sku);
  assertImagesUnique(images, variants);
  await assertSkusFree([data.sku, ...variants.map((v) => v.sku)]);

  let priceFields;
  if (variants.length) {
    priceFields = rollup(variants);
  } else {
    if (data.priceCents === undefined) throw new AppError("Price is required", 400);
    const discountType = data.discountType ?? "none";
    const discountValue = discountType === "none" ? 0 : (data.discountValue ?? 0);
    priceFields = {
      priceCents: data.priceCents,
      discountType,
      discountValue,
      salePriceCents: computeSale(data.priceCents, discountType, discountValue),
      stock: data.stock ?? 0,
    };
  }

  let slug;
  if (data.slug) {
    await assertSlugFree(data.slug);
    slug = data.slug;
  } else {
    const base = slugify(data.name);
    if (!base) throw new AppError("Could not generate a slug from the name. Please enter a slug.", 400);
    slug = await uniqueSlug(base);
  }

  const doc = await Product.create({
    name: data.name,
    slug,
    shortDescription: data.shortDescription ?? "",
    description: data.description ?? "",
    images,
    categoryId: data.categoryId,
    brandId: data.brandId || null,
    sku: data.sku,
    ...priceFields,
    variants,
    specifications: data.specifications ?? [],
    video: data.video ?? null,
    tags: data.tags ?? [],
    shipping: data.shipping,
    seoTitle: data.seoTitle ?? "",
    seoDescription: data.seoDescription ?? "",
    status,
    publishedAt: status === "approved" ? new Date() : null,
    // মালিকানা সবসময় সার্ভার ঠিক করে
    storeId: store._id,
    ownerType: "platform",
    sellerId: null,
    createdBy: user.id,
    updatedBy: user.id,
    reviewedBy: null,
  });

  return getOne(doc._id);
};

export const update = async (id, data, user) => {
  const product = await findPlatformProduct(id);
  const isAdmin = user.role === ROLES.ADMIN;

  if (product.status === "suspended" && !isAdmin) {
    throw new AppError("This product is suspended. Only an Admin can edit it", 403);
  }

  const finalStatus = data.status ?? product.status;
  if (finalStatus !== product.status && (finalStatus === "suspended" || product.status === "suspended")) {
    if (!isAdmin) throw new AppError("Only an Admin can suspend or reinstate a product", 403);
  }

  const finalImages = data.images ?? product.images.map(imageOut);
  if (finalStatus === "approved" && finalImages.length === 0) {
    throw new AppError("Add at least one image before publishing", 400);
  }

  if (data.categoryId && String(product.categoryId) !== data.categoryId) {
    await assertCategory(data.categoryId);
  }
  if (data.brandId && String(product.brandId) !== data.brandId) {
    await assertBrand(data.brandId);
  }

  // Variant: পাঠানো হলে পুরো তালিকা বদলায়। না পাঠালে আগেরটাই থাকে
  const existingIds = new Set(product.variants.map((v) => String(v._id)));
  const newVariants =
    data.variants !== undefined ? prepareVariants(data.variants, existingIds) : null;
  const finalVariants = newVariants ?? product.variants.map((v) => v.toObject());
  const finalSku = data.sku ?? product.sku;

  validateVariantSet(finalVariants, finalSku);
  assertImagesUnique(finalImages, finalVariants);
  if (data.sku !== undefined || newVariants !== null) {
    await assertSkusFree([finalSku, ...finalVariants.map((v) => v.sku)], product._id);
  }

  let priceFields;
  if (finalVariants.length) {
    priceFields = rollup(finalVariants);
  } else {
    const priceCents = data.priceCents ?? product.priceCents;
    const discountType = data.discountType ?? product.discountType;
    const discountValue =
      discountType === "none" ? 0 : (data.discountValue ?? product.discountValue);
    priceFields = {
      priceCents,
      discountType,
      discountValue,
      salePriceCents: computeSale(priceCents, discountType, discountValue),
      stock: data.stock ?? product.stock,
    };
  }

  if (data.slug !== undefined) await assertSlugFree(data.slug, product._id);

  const oldImageIds = collectImageIds(product.images, product.variants);

  const changes = { ...data, ...priceFields };
  delete changes.variants;
  if (newVariants !== null) changes.variants = newVariants;
  if (data.brandId !== undefined) changes.brandId = data.brandId || null;
  if (finalStatus === "approved" && !product.publishedAt) changes.publishedAt = new Date();

  product.set(changes);
  product.updatedBy = user.id;
  await product.save();

  // বাদ পড়া ছবি (product ও variant দুটো মিলিয়ে) Cloudinary থেকেও মোছা হয়
  const keep = new Set(collectImageIds(finalImages, finalVariants));
  await Promise.all(oldImageIds.filter((pid) => !keep.has(pid)).map(deleteImage));

  return getOne(product._id);
};

export const remove = async (id) => {
  const product = await findPlatformProduct(id);
  if (!["draft", "archived"].includes(product.status)) {
    throw new AppError("Archive the product before deleting it", 409);
  }
  const imageIds = collectImageIds(product.images, product.variants);
  await product.deleteOne();
  await Promise.all(imageIds.map(deleteImage));
};