import mongoose from "mongoose";

const currencySchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{3}$/,
    },
    name: { type: String, required: true, trim: true },
    symbol: { type: String, required: true, trim: true },
    // দশমিকের পর কয়টা অঙ্ক দেখানো হবে (BDT: 0, USD: 2)
    decimals: { type: Number, required: true, min: 0, max: 3 },
    // ১ USD = rate × এই মুদ্রা
    rate: { type: Number, default: null, min: 0 },
    rateUpdatedAt: { type: Date, default: null },
    rateSource: { type: String, default: "" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    sortOrder: { type: Number, default: 0 },
    isBase: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Currency = mongoose.models.Currency || mongoose.model("Currency", currencySchema);