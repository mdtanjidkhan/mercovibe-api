import "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { ensureDefaultCurrencies, refreshRates } from "../modules/currencies/currency.service.js";

const run = async () => {
  await connectDB();
  await ensureDefaultCurrencies();
  console.log(await refreshRates());
};

run()
  .catch((err) => {
    console.error("Refresh failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
    process.exit();
  });