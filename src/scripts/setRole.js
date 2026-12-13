// import { env } from "../config/env.js";
// import { db, mongoClient } from "../modules/auth/auth.js";
// import { ALL_ROLES, ALL_PERMISSIONS, ROLES } from "../constants/roles.js";

// if (env.nodeEnv === "production") {
//   console.error("This script is not allowed in production.");
//   process.exit(1);
// }

// const [emailArg, role, permsArg = ""] = process.argv.slice(2);

// if (!emailArg || !ALL_ROLES.includes(role)) {
//   console.error("Usage: npm run set-role -- <email> <role> [perm1,perm2]");
//   console.error("Roles:", ALL_ROLES.join(", "));
//   console.error("Permissions:", ALL_PERMISSIONS.join(", "));
//   process.exit(1);
// }

// const permissions = permsArg ? permsArg.split(",").map((p) => p.trim()) : [];
// const invalid = permissions.filter((p) => !ALL_PERMISSIONS.includes(p));
// if (invalid.length) {
//   console.error("Invalid permissions:", invalid.join(", "));
//   process.exit(1);
// }

// const run = async () => {
//   const result = await db.collection("users").updateOne(
//     { email: emailArg.toLowerCase() },
//     {
//       $set: {
//         role,
//         permissions: role === ROLES.PRODUCT_MANAGER ? permissions : [],
//         updatedAt: new Date(),
//       },
//     }
//   );
//   console.log(result.matchedCount ? `Updated ${emailArg} → ${role}` : "User not found");
// };

// run()
//   .catch((err) => {
//     console.error(err);
//     process.exitCode = 1;
//   })
//   .finally(async () => {
//     await mongoClient.close();
//     process.exit();
//   });




import { env } from "../config/env.js";
import { db, mongoClient } from "../modules/auth/auth.js";

if (env.nodeEnv === "production") {
  console.error("This script is not allowed in production.");
  process.exit(1);
}

// Admin: npm run seed:admin | Product Manager: Admin dashboard থেকে Invitation
const ALLOWED = ["customer", "seller"];
const [emailArg, role] = process.argv.slice(2);

if (!emailArg || !ALLOWED.includes(role)) {
  console.error("Usage: npm run set-role -- <email> <customer|seller>");
  process.exit(1);
}

const run = async () => {
  const users = db.collection("users");
  const user = await users.findOne({ email: emailArg.toLowerCase() });

  if (!user) {
    console.log("User not found");
    return;
  }
  if (user.role === "admin" || user.role === "product_manager") {
    console.log("Refused: staff accounts cannot be changed with this script.");
    return;
  }

  await users.updateOne(
    { _id: user._id },
    { $set: { role, permissions: [], updatedAt: new Date() } }
  );
  console.log(`Updated ${emailArg} → ${role}`);
};

run()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoClient.close();
    process.exit();
  });