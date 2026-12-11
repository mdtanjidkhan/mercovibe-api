import "../config/env.js";
import { z } from "zod";
import { auth, db, mongoClient } from "../modules/auth/auth.js";
import { ROLES } from "../constants/roles.js";

const schema = z.object({
  ADMIN_NAME: z.string().min(2),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(10, "ADMIN_PASSWORD must be at least 10 characters"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Set ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD in .env");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const { ADMIN_NAME, ADMIN_PASSWORD } = parsed.data;
const email = parsed.data.ADMIN_EMAIL.toLowerCase();
const promote = process.argv.includes("--promote");
const users = db.collection("users");

const adminFields = {
  role: ROLES.ADMIN,
  status: "active",
  emailVerified: true,
  permissions: [],
  updatedAt: new Date(),
};

const run = async () => {
  const existingAdmin = await users.findOne({ role: ROLES.ADMIN });
  if (existingAdmin) {
    console.log(`An admin already exists: ${existingAdmin.email}. Nothing to do.`);
    return;
  }

  const existingUser = await users.findOne({ email });
  if (existingUser) {
    if (!promote) {
      console.log(`A user with ${email} already exists.`);
      console.log("To make that same account Admin, run: npm run seed:admin -- --promote");
      return;
    }
    await users.updateOne({ _id: existingUser._id }, { $set: adminFields });
    console.log(`Existing user promoted to admin: ${email}`);
    return;
  }

  await auth.api.signUpEmail({
    body: { name: ADMIN_NAME, email, password: ADMIN_PASSWORD, country: "BD" },
  });
  await users.updateOne({ email }, { $set: adminFields });
  console.log(`Admin created: ${email}`);
};

run()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoClient.close();
    process.exit();
  });