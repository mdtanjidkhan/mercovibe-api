import { Store } from "./store.model.js";
import { AppError } from "../../utils/AppError.js";
import { deleteImage } from "../uploads/upload.service.js";
const serialize = (s) => ({
  id: s._id.toString(),
  name: s.name,
  slug: s.slug,
  description: s.description,
   logo: s.logo?.url ? { url: s.logo.url, publicId: s.logo.publicId } : null,
  banner: s.banner?.url ? { url: s.banner.url, publicId: s.banner.publicId } : null,
  contactEmail: s.contactEmail,
  ownerType: s.ownerType,
  status: s.status,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
});

// Server চালু হলে Official Store না থাকলে বানিয়ে দেয়। বারবার চালালে কিছু দ্বিগুণ হয় না।
export const ensureOfficialStore = async () => {
  const existing = await Store.findOne({ ownerType: "platform" });
  if (existing) return existing;

  try {
    const store = await Store.create({
      name: "Mercovibe Official Store",
      slug: "official-store",
      ownerType: "platform",
      sellerId: null,
      createdBy: "system",
      updatedBy: "system",
    });
    console.log("Official Store created");
    return store;
  } catch (err) {
    if (err.code === 11000) return Store.findOne({ ownerType: "platform" });
    throw err;
  }
};

export const getOfficial = async () => {
  const store = await Store.findOne({ ownerType: "platform" }).lean();
  if (!store) throw new AppError("Official Store not found", 404);
  return serialize(store);
};

export const updateOfficial = async (data, userId) => {
  const store = await Store.findOne({ ownerType: "platform" });
  if (!store) throw new AppError("Official Store not found", 404);

   const oldLogoId = store.logo?.publicId;
  const oldBannerId = store.banner?.publicId;
  store.set(data);
  store.updatedBy = userId;
  await store.save();
  if (data.logo !== undefined && oldLogoId && oldLogoId !== data.logo?.publicId) {
    await deleteImage(oldLogoId);
  }
  if (data.banner !== undefined && oldBannerId && oldBannerId !== data.banner?.publicId) {
    await deleteImage(oldBannerId);
  }
  return serialize(store.toObject());
};