import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { ensureOfficialStore } from "./modules/stores/store.service.js";
import {
  ensureDefaultCurrencies,
  refreshRatesIfStale,
} from "./modules/currencies/currency.service.js";
import { expireUnpaidOrders } from "./modules/orders/order.service.js";

const start = async () => {
  await connectDB();
  await ensureOfficialStore();
  await ensureDefaultCurrencies();

  // হার পুরনো হলে পেছনে নতুন করে আনে। ব্যর্থ হলেও server চলে
  refreshRatesIfStale()
    .then((r) => r && console.log("Exchange rates refreshed:", r))
    .catch((e) => console.error("Exchange rate refresh failed:", e.message));

  const server = app.listen(env.port,  () => {
    console.log(`Server running on http://localhost:${env.port}`);
      if (env.nodeEnv === "development") {
    const release = () =>
      expireUnpaidOrders()
        .then((r) => r.cancelled && console.log(`Released ${r.cancelled} expired order(s)`))
        .catch((e) => console.error("Order expiry failed:", e.message));
    release();
    setInterval(release, 5 * 60 * 1000).unref();
  }
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (err) => {
    console.error("Unhandled Rejection:", err);
    shutdown("unhandledRejection");
  });
};

start();