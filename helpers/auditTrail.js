const crypto = require("crypto");
const mongoose = require("mongoose");
const { GENESIS_HASH, HEAD_ID, VERIFY_BATCH } = require("../constants/compliance");

const DUPLICATE_KEY = 11000;
const MAX_TEXT = 500;
const SECRET_KEY = /(password|passcode|otp|tfa|2fa|secret|privatekey|mnemonic|seed|token|pin|signature|apikey)/i;

const AuditTrail = () => mongoose.model("AuditTrail");
const AuditTrailHead = () => mongoose.model("AuditTrailHead");

const canonical = (value) => {
  if (value === null || value === undefined) return "null";
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value instanceof mongoose.Types.ObjectId) return JSON.stringify(String(value));
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
};

const hashedFields = (entry) => ({
  seq: entry.seq,
  actorType: entry.actorType,
  actorId: entry.actorId ? String(entry.actorId) : null,
  action: entry.action,
  category: entry.category || "",
  details: entry.details || {},
  ip: entry.ip || "",
  userAgent: entry.userAgent || "",
  createdAt: new Date(entry.createdAt).toISOString(),
});

const entryHash = (entry, prevHash) =>
  crypto.createHash("sha256").update(`${prevHash}\n${canonical(hashedFields(entry))}`).digest("hex");

const cleanDetails = (details = {}, depth = 0) => {
  if (details === null || typeof details !== "object") {
    return typeof details === "string" ? details.slice(0, MAX_TEXT) : details;
  }
  if (depth > 2) return "[...]";
  if (Array.isArray(details)) return details.slice(0, 20).map((item) => cleanDetails(item, depth + 1));
  return Object.fromEntries(Object.keys(details).slice(0, 30).map((key) => [
    key, SECRET_KEY.test(key) ? "[hidden]" : cleanDetails(details[key], depth + 1),
  ]));
};

const appendOnce = async ({ actorType, actorId, action, category, details, ip, userAgent }) => {
  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      const head = await AuditTrailHead().findOneAndUpdate(
        { _id: HEAD_ID },
        { $inc: { seq: 1 } },
        { upsert: true, new: true, session, setDefaultsOnInsert: true }
      ).lean();
      const prevHash = head.lastHash || GENESIS_HASH;
      const entry = {
        seq: head.seq,
        actorType,
        actorId: actorId ? mongoose.Types.ObjectId(String(actorId)) : null,
        action: String(action).slice(0, MAX_TEXT),
        category: String(category || "").slice(0, 120),
        details: cleanDetails(details),
        ip: String(ip || "").slice(0, 100),
        userAgent: String(userAgent || "").slice(0, 300),
        createdAt: new Date(),
      };
      entry.prevHash = prevHash;
      entry.hash = entryHash(entry, prevHash);
      await AuditTrailHead().collection.updateOne({ _id: HEAD_ID }, { $set: { lastHash: entry.hash } }, { session });
      [created] = await AuditTrail().create([entry], { session });
    });
    return created;
  } finally {
    session.endSession();
  }
};

const append = async (event) => {
  try {
    return await appendOnce(event);
  } catch (error) {
    if (error.code === DUPLICATE_KEY) return appendOnce(event);
    throw error;
  }
};

const record = (event) => {
  append(event).catch((error) => console.error("[audit-trail] failed to record", error.message));
};

const verify = async ({ batch = VERIFY_BATCH } = {}) => {
  let prevHash = GENESIS_HASH;
  let expectedSeq = 1;
  let checked = 0;
  for (;;) {
    const rows = await AuditTrail().find({ seq: { $gte: expectedSeq } }).sort({ seq: 1 }).limit(batch).lean();
    if (!rows.length) break;
    for (const row of rows) {
      if (row.seq !== expectedSeq) {
        return { ok: false, checked, brokenAt: expectedSeq, reason: `Entry ${expectedSeq} is missing (next entry found is ${row.seq}).` };
      }
      if (row.prevHash !== prevHash) {
        return { ok: false, checked, brokenAt: row.seq, reason: `Entry ${row.seq} does not link to the entry before it.` };
      }
      if (entryHash(row, prevHash) !== row.hash) {
        return { ok: false, checked, brokenAt: row.seq, reason: `Entry ${row.seq} was changed after it was written.` };
      }
      prevHash = row.hash;
      expectedSeq += 1;
      checked += 1;
    }
  }
  const head = await AuditTrailHead().findById(HEAD_ID).lean();
  if (head && head.seq > checked) {
    return { ok: false, checked, brokenAt: checked + 1, reason: `The last ${head.seq - checked} entries are missing.` };
  }
  return { ok: true, checked, brokenAt: null, reason: "" };
};

module.exports = { canonical, entryHash, cleanDetails, append, record, verify };

const verifyAndStore = async () => {
  const result = await verify();
  await mongoose.model("AuditTrailHead").updateOne(
    { _id: HEAD_ID },
    { $set: { verifiedAt: new Date(), verifiedUpTo: result.checked, verifyResult: result } },
    { upsert: true }
  );
  return result;
};

module.exports.verifyAndStore = verifyAndStore;
