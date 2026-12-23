const mongoose = require("mongoose");

const BLOCKED_WRITES = [
  "updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace",
  "deleteOne", "deleteMany", "findOneAndDelete", "findOneAndRemove", "remove", "update",
];

const schema = new mongoose.Schema({
  seq: { type: Number, required: true, unique: true },
  actorType: { type: String, enum: ["admin", "user", "system"], required: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
  action: { type: String, required: true },
  category: { type: String, default: "" },
  details: { type: Object, default: {} },
  ip: { type: String, default: "" },
  userAgent: { type: String, default: "" },
  createdAt: { type: Date, required: true },
  prevHash: { type: String, required: true },
  hash: { type: String, required: true },
}, { versionKey: false });

schema.index({ actorType: 1, actorId: 1, seq: -1 });
schema.index({ createdAt: -1 });
schema.index({ category: 1, seq: -1 });

const refuseChange = function refuseChange() {
  throw new Error("Audit trail entries cannot be changed or deleted.");
};
BLOCKED_WRITES.forEach((operation) => schema.pre(operation, refuseChange));
schema.pre("save", function blockResave(next) {
  if (!this.isNew) return next(new Error("Audit trail entries cannot be changed or deleted."));
  return next();
});

module.exports = mongoose.model("AuditTrail", schema, "AuditTrail");
