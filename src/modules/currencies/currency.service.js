import { Currency } from "./currency.model.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

const BASE = "USD";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_CURRENCIES = [
  { code: "USD", name: "US Dollar", symbol: "$", decimals: 2, sortOrder: 1, isBase: true },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "৳", decimals: 0, sortOrder: 2 },
  { code: "EUR", name: "Euro", symbol: "€", decimals: 2, sortOrder: 3 },
  { code: "GBP", name: "British Pound", symbol: "£", decimals: 2, sortOrder: 4 },
  { code: "INR", name: "Indian Rupee", symbol: "₹", decimals: 0, sortOrder: 5 },
];

// Server চালু হলে না থাকলে বানায়। বারবার চালালে কিছু দ্বিগুণ হয় না
export const ensureDefaultCurrencies = async () => {
  await Promise.all(
    DEFAULT_CURRENCIES.map(({ code, ...rest }) =>
      Currency.updateOne({ code }, { $setOnInsert: { ...rest, status: "active" } }, { upsert: true })
    )
  );
  await Currency.updateOne(
    { code: BASE },
    { $set: { rate: 1, rateUpdatedAt: new Date(), rateSource: "base" } }
  );
};

// উৎস থেকে নতুন হার এনে রাখে। অস্বাভাবিক হার বাদ যায়, আগেরটাই থাকে
export const refreshRates = async () => {
  const res = await fetch(env.exchangeRateUrl, {
    signal: AbortSignal.timeout(10_000),
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new AppError(`Exchange rate provider returned ${res.status}`, 502);

  const data = await res.json();
  const rates = data.rates ?? data.conversion_rates;
  if (data.result !== "success" || !rates || typeof rates !== "object") {
    throw new AppError("Exchange rate provider returned an unexpected response", 502);
  }
  if (data.base_code && data.base_code !== BASE) {
    throw new AppError("Exchange rate provider used a different base currency", 502);
  }

  const currencies = await Currency.find({ status: "active", code: { $ne: BASE } });
  const updated = [];
  const skipped = [];
  const source = new URL(env.exchangeRateUrl).hostname;

  for (const c of currencies) {
    const next = rates[c.code];
    if (typeof next !== "number" || !Number.isFinite(next) || next <= 0) {
      skipped.push({ code: c.code, reason: "missing or invalid rate" });
      continue;
    }
    // হঠাৎ অর্ধেক বা দ্বিগুণ হয়ে গেলে ভুল ধরে নিয়ে বাদ
    if (c.rate && (next / c.rate > 2 || next / c.rate < 0.5)) {
      skipped.push({ code: c.code, reason: "change too large, check manually" });
      continue;
    }
    c.rate = next;
    c.rateUpdatedAt = new Date();
    c.rateSource = source;
    await c.save();
    updated.push(c.code);
  }

  return { updated, skipped };
};

export const refreshRatesIfStale = async () => {
  const stale = await Currency.exists({
    status: "active",
    code: { $ne: BASE },
    $or: [{ rate: null }, { rateUpdatedAt: { $lt: new Date(Date.now() - MAX_AGE_MS) } }],
  });
  return stale ? refreshRates() : null;
};

// হার আছে এমন সক্রিয় মুদ্রা। হার না থাকলে সেই মুদ্রা তালিকায় আসে না
export const getConfig = async () => {
  const rows = await Currency.find({ status: "active", rate: { $gt: 0 } })
    .sort({ sortOrder: 1 })
    .lean();

  return {
    baseCurrency: BASE,
    currencies: rows.map((c) => ({
      code: c.code,
      name: c.name,
      symbol: c.symbol,
      decimals: c.decimals,
      rate: c.rate,
      updatedAt: c.rateUpdatedAt,
    })),
  };
};