import "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { Category } from "../modules/categories/category.model.js";
import { slugify } from "../utils/slugify.js";

const CATEGORIES = [
  ["Electronics", "ইলেকট্রনিক্স"],
  ["Fashion", "ফ্যাশন"],
  ["Books & Education", "বই ও শিক্ষা"],
  ["Home & Kitchen", "বাসা ও রান্নাঘর"],
  ["Beauty & Personal Care", "বিউটি ও ব্যক্তিগত যত্ন"],
  ["Sports & Fitness", "খেলাধুলা ও ফিটনেস"],
  ["Toys", "খেলনা"],
  ["Baby Products", "শিশু পণ্য"],
  ["Grocery", "মুদি সামগ্রী"],
  ["Automotive", "অটোমোটিভ"],
  ["Office Supplies", "অফিস সামগ্রী"],
  ["Pet Supplies", "পোষা প্রাণীর সামগ্রী"],
];

const run = async () => {
  await connectDB();
  for (const [index, [name, nameBn]] of CATEGORIES.entries()) {
    await Category.updateOne(
      { slug: slugify(name) },
      {
        $setOnInsert: {
          name,
          nameBn,
          slug: slugify(name),
          sortOrder: index + 1,
          createdBy: "seed",
          updatedBy: "seed",
        },
      },
      { upsert: true }
    );
  }
  console.log(`Total categories now: ${await Category.countDocuments()}`);
};

run()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
    process.exit();
  });