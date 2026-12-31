export const UNPAID_HOLD_MINUTES = 30; // টাকা না এলে কতক্ষণ stock আটকে থাকবে

export const ORDER_STATUSES = [
  "pending_payment",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
];
export const PAYMENT_STATUSES = ["unpaid", "paid", "failed", "refunded"];