const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  _id: { type: String },
  seq: { type: Number, default: 0 },
  lastHash: { type: String, default: "" },
  verifiedAt: { type: Date, default: null },
  verifiedUpTo: { type: Number, default: 0 },
  verifyResult: { type: Object, default: null },
}, { versionKey: false });

module.exports = mongoose.model("AuditTrailHead", schema, "AuditTrailHead");
