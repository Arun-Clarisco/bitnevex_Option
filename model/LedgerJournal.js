const mongoose = require("mongoose");

const ledgerJournalSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  type: { type: String, required: true, index: true },
  refId: { type: String, default: "" },
  lineCount: { type: Number, required: true },
  meta: { type: Object, default: {} },
  createdAt: { type: Date, default: Date.now, index: true },
});

module.exports = mongoose.models.LedgerJournal || mongoose.model("LedgerJournal", ledgerJournalSchema, "LedgerJournal");
