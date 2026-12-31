import express from "express";
import devRoutes from "./modules/dev/dev.routes.js";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { auth } from "./modules/auth/auth.js";
import userRoutes from "./modules/users/user.routes.js";
import { apiLimiter, authLimiter } from "./middlewares/rateLimiter.js";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";
import { publicCategoryRoutes, manageCategoryRoutes } from "./modules/categories/category.routes.js";
import { publicBrandRoutes, manageBrandRoutes } from "./modules/brands/brand.routes.js";
import { manageOfficialStoreRoutes } from "./modules/stores/store.routes.js";
import { manageInvitationRoutes, publicInvitationRoutes } from "./modules/invitations/invitation.routes.js";
import { manageProductManagerRoutes } from "./modules/product-managers/pm.routes.js";
import uploadRoutes from "./modules/uploads/upload.routes.js";
import { manageProductRoutes } from "./modules/products/product.routes.js";
import storefrontRoutes from "./modules/storefront/storefront.routes.js";
import { publicI18nRoutes, internalRoutes } from "./modules/currencies/currency.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import { orderRoutes, orderInternalRoutes } from "./modules/orders/order.routes.js";
const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
if (env.nodeEnv === "development") app.use(morgan("dev"));

app.use("/api", apiLimiter);
app.use(
  [
    "/api/auth/sign-in",
    "/api/auth/sign-up",
    "/api/auth/request-password-reset",
    "/api/auth/send-verification-email",
  ],
  authLimiter
);

// ⚠️ Better Auth handler অবশ্যই express.json() এর আগে থাকবে
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  res.json({
    success: true,
    message: "API is running",
    database: dbStates[mongoose.connection.readyState],
  });
});

app.use("/api/users", userRoutes);
app.use("/api/categories", publicCategoryRoutes);
app.use("/api/brands", publicBrandRoutes);
app.use("/api/storefront", storefrontRoutes);
app.use("/api/i18n", publicI18nRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/internal", authLimiter, internalRoutes);
app.use("/api/internal", authLimiter, orderInternalRoutes);
app.use("/api/manage/categories", manageCategoryRoutes);
app.use("/api/manage/brands", manageBrandRoutes);
app.use("/api/manage/official-store", manageOfficialStoreRoutes);
app.use("/api/manage/invitations", manageInvitationRoutes);
app.use("/api/manage/product-managers", manageProductManagerRoutes);
app.use("/api/manage/products", manageProductRoutes);
app.use("/api/uploads", uploadRoutes);

// token আন্দাজ করার চেষ্টা আটকাতে এখানে rate limit আছে
app.use("/api/invitations", authLimiter, publicInvitationRoutes);

if (env.nodeEnv === "development") {
  app.use("/api/dev", devRoutes);
}

app.use(notFound);
app.use(errorHandler);

export default app;