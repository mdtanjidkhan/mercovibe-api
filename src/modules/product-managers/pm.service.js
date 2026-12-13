import { ObjectId } from "mongodb";
import { db } from "../auth/auth.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { buildPagination } from "../../utils/pagination.js";
import { ROLES } from "../../constants/roles.js";

const users = () => db.collection("users");

const serialize = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  country: u.country,
  status: u.status || "active",
  permissions: Array.isArray(u.permissions) ? u.permissions : [],
  createdAt: u.createdAt,
});

export const list = async ({ page, limit, search, status }) => {
  const filter = { role: ROLES.PRODUCT_MANAGER };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [items, total] = await Promise.all([
    users()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    users().countDocuments(filter),
  ]);

  return { items: items.map(serialize), pagination: buildPagination(page, limit, total) };
};

export const update = async (id, { permissions, status }) => {
  const _id = new ObjectId(id);
  const user = await users().findOne({ _id, role: ROLES.PRODUCT_MANAGER });
  if (!user) throw new AppError("Product Manager not found", 404);

  const set = { updatedAt: new Date() };
  if (permissions) set.permissions = permissions;
  if (status) set.status = status;
  await users().updateOne({ _id }, { $set: set });

  // Suspend করলে সব session মুছে দেওয়া হয়, তাই সঙ্গে সঙ্গে logout হয়ে যায়
  if (status === "suspended") {
    await db.collection("sessions").deleteMany({ userId: { $in: [id, _id] } });
  }

  return serialize(await users().findOne({ _id }));
};