import { Store } from "./store.model.js";
import { AppError } from "../../utils/AppError.js";

const serialize = (s) => ({
  id: s._id.toString(),
  name: s.name,
  slug: s.slug,
  description: s.description,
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

  store.set(data);
  store.updatedBy = userId;
  await store.save();
  return serialize(store.toObject());
};