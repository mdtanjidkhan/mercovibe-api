// import app from "./app.js";
// import { env } from "./config/env.js";
// import { connectDB, disconnectDB } from "./config/db.js";

// const start = async () => {
//   await connectDB();

//   const server = app.listen(env.port, () => {
//     console.log(`Server running on http://localhost:${env.port}`);
//   });

//   const shutdown = async (signal) => {
//     console.log(`${signal} received, shutting down...`);
//     server.close(async () => {
//       await disconnectDB();
//       process.exit(0);
//     });
//   };

//   process.on("SIGINT", () => shutdown("SIGINT"));
//   process.on("SIGTERM", () => shutdown("SIGTERM"));
//   process.on("unhandledRejection", (err) => {
//     console.error("Unhandled Rejection:", err);
//     shutdown("unhandledRejection");
//   });
// };

// start();



import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { ensureOfficialStore } from "./modules/stores/store.service.js";

const start = async () => {
  await connectDB();
  await ensureOfficialStore();

  const server = app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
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