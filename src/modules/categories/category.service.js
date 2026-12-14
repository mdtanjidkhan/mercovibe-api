import { Category } from "./category.model.js";
import { AppError } from "../../utils/AppError.js";
import { slugify } from "../../utils/slugify.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { buildPagination } from "../../utils/pagination.js";
import { deleteImage } from "../uploads/upload.service.js";
import { Product } from "../products/product.model.js";
const serialize = (c) => {
  const populated = c.parentId && typeof c.parentId === "object" && "name" in c.parentId;
  return {
    id: c._id.toString(),
    name: c.name,
    nameBn: c.nameBn,
    slug: c.slug,
    description: c.description,
    image: c.image?.url ? { url: c.image.url, publicId: c.image.publicId } : null,
    parentId: c.parentId ? String(populated ? c.parentId._id : c.parentId) : null,
    parentName: populated ? c.parentId.name : null,
    status: c.status,
    sortOrder: c.sortOrder,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
};

const getOne = async (id) => {
  const doc = await Category.findById(id).populate({ path: "parentId", select: "name" }).lean();
  return serialize(doc);
};

// শুধু top-level category এর নিচে subcategory হতে পারবে
const assertValidParent = async (parentId) => {
  const parent = await Category.findById(parentId).lean();
  if (!parent) throw new AppError("Parent category not found", 404);
  if (parent.parentId) {
    throw new AppError("Subcategories can only be created under a top-level category", 400);
  }
};

export const listManage = async ({ page, limit, search, status, level }) => {
  const filter = {};
  if (status) filter.status = status;
  if (level === "top") filter.parentId = null;
  if (level === "sub") filter.parentId = { $ne: null };
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: rx }, { nameBn: rx }, { slug: rx }];
  }

  const [items, total] = await Promise.all([
    Category.find(filter)
      .populate({ path: "parentId", select: "name" })
      .sort({ sortOrder: 1, name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Category.countDocuments(filter),
  ]);

  return { items: items.map(serialize), pagination: buildPagination(page, limit, total) };
};

export const listPublic = async () => {
  const all = await Category.find({ status: "active" })
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  // parent inactive হলে তার subcategory ও দেখাবে না
  const activeTopIds = new Set(all.filter((c) => !c.parentId).map((c) => c._id.toString()));
  return all
    .filter((c) => !c.parentId || activeTopIds.has(c.parentId.toString()))
    .map((c) => ({
      id: c._id.toString(),
      name: c.name,
      nameBn: c.nameBn,
      slug: c.slug,
      parentId: c.parentId ? c.parentId.toString() : null,
      imageUrl: c.image?.url || null,
    }));
};

export const create = async (data, userId) => {
  if (data.parentId) await assertValidParent(data.parentId);

  const slug = data.slug || slugify(data.name);
  if (!slug) {
    throw new AppError("Could not generate a slug from the name. Please enter a slug.", 400);
  }

  const doc = await Category.create({
    ...data,
    slug,
    parentId: data.parentId || null,
    createdBy: userId,
    updatedBy: userId,
  });
  return getOne(doc._id);
};

export const update = async (id, data, userId) => {
  const category = await Category.findById(id);
  if (!category) throw new AppError("Category not found", 404);

  const changes = { ...data };

  if (data.parentId !== undefined) {
    changes.parentId = data.parentId || null;
    if (data.parentId) {
      if (data.parentId === id) throw new AppError("A category cannot be its own parent", 400);
      const hasChildren = await Category.exists({ parentId: category._id });
      if (hasChildren) {
        throw new AppError(
          "This category has subcategories, so it cannot become a subcategory",
          400
        );
      }
      await assertValidParent(data.parentId);
    }
  }

   const oldImageId = category.image?.publicId;
  category.set(changes);
  category.updatedBy = userId;
  await category.save();
  if (data.image !== undefined && oldImageId && oldImageId !== data.image?.publicId) {
    await deleteImage(oldImageId);
  }
  return getOne(category._id);
};

export const remove = async (id) => {
  const hasChildren = await Category.exists({ parentId: id });
  if (hasChildren) {
    throw new AppError("Delete or move the subcategories first", 409);
  }
  // Task 09 এ এখানে "product আছে কিনা" যাচাই যোগ হবে
    const hasProducts = await Product.exists({ categoryId: id });
  if (hasProducts) {
    throw new AppError("This category has products. Move or delete them first", 409);
  }
    const deleted = await Category.findByIdAndDelete(id);
  if (!deleted) throw new AppError("Category not found", 404);
  await deleteImage(deleted.image?.publicId);
};