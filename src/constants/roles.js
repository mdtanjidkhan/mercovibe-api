export const ROLES = Object.freeze({
  ADMIN: "admin",
  PRODUCT_MANAGER: "product_manager",
  SELLER: "seller",
  CUSTOMER: "customer",
});

export const ALL_ROLES = Object.values(ROLES);

export const PERMISSIONS = Object.freeze({
  PRODUCTS_VIEW: "products.view",
  PRODUCTS_CREATE: "products.create",
  PRODUCTS_EDIT: "products.edit",
  PRODUCTS_APPROVE: "products.approve",
  PRODUCTS_REJECT: "products.reject",
  PRODUCTS_DELETE: "products.delete",
  CATEGORIES_MANAGE: "categories.manage",
  BRANDS_MANAGE: "brands.manage",
  INVENTORY_MANAGE: "inventory.manage",
  REPORTS_VIEW: "reports.view",
});

export const ALL_PERMISSIONS = Object.values(PERMISSIONS);