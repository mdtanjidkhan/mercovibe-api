import "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { expireUnpaidOrders } from "../modules/orders/order.service.js";

const run = async () => {
  await connectDB();
  console.log(await expireUnpaidOrders());
};

run()
  .catch((err) => {
    console.error("Expire failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
    process.exit();
  });