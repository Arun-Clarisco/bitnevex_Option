const mongoose = require("mongoose");

const ledgerEntrySchema = new mongoose.Schema({
  journalId: { type: mongoose.Schema.Types.ObjectId, ref: "LedgerJournal", required: true, index: true },
  key: { type: String, required: true },
  type: { type: String, required: true },
  account: { type: String, required: true },
  kind: { type: String, enum: ["user", "system"], required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "Users" },
  currencyId: { type: mongoose.Schema.Types.ObjectId, ref: "CurrencySymbol", required: true },
  field: { type: String },
  name: { type: String },
  amount: { type: mongoose.Schema.Types.Decimal128, required: true },
  balanceAfter: { type: Number, default: null },
  createdAt: { type: Date, default: Date.now },
});

ledgerEntrySchema.index({ account: 1, createdAt: -1 });
ledgerEntrySchema.index({ kind: 1, field: 1, userId: 1, currencyId: 1 });

module.exports = mongoose.models.LedgerEntry || mongoose.model("LedgerEntry", ledgerEntrySchema, "LedgerEntry");
