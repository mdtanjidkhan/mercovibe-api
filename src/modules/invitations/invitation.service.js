import { Invitation } from "./invitation.model.js";
import { auth, db } from "../auth/auth.js";
import { AppError } from "../../utils/AppError.js";
import { generateToken, hashToken } from "../../utils/token.js";
import { sendEmail } from "../../utils/sendEmail.js";
import { skipVerificationFor } from "../../utils/emailSuppress.js";
import { buildPagination } from "../../utils/pagination.js";
import { env } from "../../config/env.js";
import { ROLES } from "../../constants/roles.js";

const TTL_MS = 72 * 60 * 60 * 1000; // ৭২ ঘণ্টা
const INVALID_LINK = "This invitation link is invalid or has expired";

const effectiveStatus = (inv) =>
  inv.status === "pending" && new Date(inv.expiresAt) <= new Date() ? "expired" : inv.status;

const serialize = (inv) => ({
  id: inv._id.toString(),
  name: inv.name,
  email: inv.email,
  permissions: inv.permissions,
  status: effectiveStatus(inv),
  expiresAt: inv.expiresAt,
  lastSentAt: inv.lastSentAt,
  createdAt: inv.createdAt,
});

const deliver = async (inv, token) => {
  const link = `${env.clientUrl}/accept-invite?token=${token}`;
  try {
    await sendEmail({
      to: inv.email,
      subject: "You have been invited as a Product Manager",
      text:
        `Hi ${inv.name},\n\n` +
        `You have been invited to join as a Product Manager.\n` +
        `Set your password using this link (valid for 72 hours, works once):\n${link}\n\n` +
        `If you were not expecting this, ignore this email.`,
    });
  } catch (err) {
    console.error("Invitation email failed:", err.message);
    throw new AppError(
      "Invitation saved, but the email could not be sent. Use Resend to try again.",
      502
    );
  }
};

export const create = async ({ name, email, permissions }, adminId) => {
  if (await db.collection("users").findOne({ email })) {
    throw new AppError("A user with this email already exists", 409);
  }
  if (await Invitation.exists({ email, status: "pending" })) {
    throw new AppError(
      "A pending invitation already exists for this email. Resend or revoke it.",
      409
    );
  }

  const token = generateToken();
  const inv = await Invitation.create({
    name,
    email,
    permissions,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + TTL_MS),
    invitedBy: adminId,
    lastSentAt: new Date(),
  });

  await deliver(inv, token);
  return serialize(inv);
};

export const list = async ({ page, limit, status }) => {
  const now = new Date();
  const filter = {};
  if (status === "pending") Object.assign(filter, { status: "pending", expiresAt: { $gt: now } });
  else if (status === "expired") Object.assign(filter, { status: "pending", expiresAt: { $lte: now } });
  else if (status) filter.status = status;

  const [items, total] = await Promise.all([
    Invitation.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Invitation.countDocuments(filter),
  ]);

  return { items: items.map(serialize), pagination: buildPagination(page, limit, total) };
};

// নতুন token তৈরি হয়, পুরনো লিংক আর চলে না
export const resend = async (id) => {
  const inv = await Invitation.findOne({ _id: id, status: "pending" });
  if (!inv) throw new AppError("Pending invitation not found", 404);

  const token = generateToken();
  inv.tokenHash = hashToken(token);
  inv.expiresAt = new Date(Date.now() + TTL_MS);
  inv.lastSentAt = new Date();
  await inv.save();

  await deliver(inv, token);
  return serialize(inv);
};

export const revoke = async (id) => {
  const inv = await Invitation.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: { status: "revoked" } }
  );
  if (!inv) throw new AppError("Pending invitation not found", 404);
};

// PM এর accept পেজ লিংক ঠিক আছে কিনা দেখতে
export const verify = async (token) => {
  const inv = await Invitation.findOne({
    tokenHash: hashToken(token),
    status: "pending",
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!inv) throw new AppError(INVALID_LINK, 404);
  return { name: inv.name, email: inv.email };
};

export const accept = async ({ token, password, country }) => {
  // এক ধাপে "দখল" নেওয়া: দুজন একসাথে চাপলেও একজনই পাবে
  const claimed = await Invitation.findOneAndUpdate(
    { tokenHash: hashToken(token), status: "pending", expiresAt: { $gt: new Date() } },
    { $set: { status: "accepted", acceptedAt: new Date() } },
    { new: true }
  );
  if (!claimed) throw new AppError(INVALID_LINK, 404);

  const revert = () =>
    Invitation.updateOne(
      { _id: claimed._id },
      { $set: { status: "pending" }, $unset: { acceptedAt: "" } }
    );

  skipVerificationFor.add(claimed.email);
  try {
    await auth.api.signUpEmail({
      body: { name: claimed.name, email: claimed.email, password, country },
    });

    const users = db.collection("users");
    await users.updateOne(
      { email: claimed.email },
      {
        $set: {
          role: ROLES.PRODUCT_MANAGER,
          status: "active",
          emailVerified: true,
          permissions: claimed.permissions,
          updatedAt: new Date(),
        },
      }
    );

    const user = await users.findOne({ email: claimed.email });
    await Invitation.updateOne({ _id: claimed._id }, { $set: { userId: String(user._id) } });
    return { email: claimed.email };
  } catch (err) {
    await revert();
    const message = err?.body?.message || err?.message || "";
    if (/exist/i.test(message)) {
      throw new AppError("An account with this email already exists", 409);
    }
    if (/password/i.test(message)) throw new AppError(message, 400);
    throw err;
  } finally {
    skipVerificationFor.delete(claimed.email);
  }
};