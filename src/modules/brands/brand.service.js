import { Brand } from "./brand.model.js";
import { AppError } from "../../utils/AppError.js";
import { slugify } from "../../utils/slugify.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { buildPagination } from "../../utils/pagination.js";
import { deleteImage } from "../uploads/upload.service.js";
import { Product } from "../products/product.model.js";
const serialize = (b) => ({
  id: b._id.toString(),
  name: b.name,
  slug: b.slug,
  description: b.description,
  logo: b.logo?.url ? { url: b.logo.url, publicId: b.logo.publicId } : null,
  website: b.website,
  status: b.status,
  createdAt: b.createdAt,
  updatedAt: b.updatedAt,
});

export const listManage = async ({ page, limit, search, status }) => {
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: rx }, { slug: rx }];
  }

  const [items, total] = await Promise.all([
    Brand.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Brand.countDocuments(filter),
  ]);

  return { items: items.map(serialize), pagination: buildPagination(page, limit, total) };
};

export const listPublic = async () => {
  const items = await Brand.find({ status: "active" }).sort({ name: 1 }).lean();
  return items.map((b) => ({
    id: b._id.toString(),
    name: b.name,
    slug: b.slug,
    website: b.website,
    logoUrl: b.logo?.url || null,
  }));
};

export const create = async (data, userId) => {
  const slug = data.slug || slugify(data.name);
  if (!slug) {
    throw new AppError("Could not generate a slug from the name. Please enter a slug.", 400);
  }
  const doc = await Brand.create({ ...data, slug, createdBy: userId, updatedBy: userId });
  return serialize(doc.toObject());
};

export const update = async (id, data, userId) => {
  const brand = await Brand.findById(id);
  if (!brand) throw new AppError("Brand not found", 404);

    const oldLogoId = brand.logo?.publicId;
  brand.set(data);
  brand.updatedBy = userId;
  await brand.save();
  if (data.logo !== undefined && oldLogoId && oldLogoId !== data.logo?.publicId) {
    await deleteImage(oldLogoId);
  }
  return serialize(brand.toObject());
};

export const remove = async (id) => {
  // Task 09 এ এখানে "product আছে কিনা" যাচাই যোগ হবে
    const hasProducts = await Product.exists({ brandId: id });
  if (hasProducts) {
    throw new AppError("This brand has products. Move or delete them first", 409);
  }
 const deleted = await Brand.findByIdAndDelete(id);
  if (!deleted) throw new AppError("Brand not found", 404);
  await deleteImage(deleted.logo?.publicId);
};