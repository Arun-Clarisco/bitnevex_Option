const mongoose = require("mongoose");
const LedgerJournal = require("../../model/LedgerJournal");
const LedgerEntry = require("../../model/LedgerEntry");
const { toUnits, fromUnits, toNumber } = require("./amounts");
const { balanceAfterChange } = require("./balanceUpdate");
const { subtract } = require("./decimal");
const { WALLET_FIELDS, HOLD_FIELDS, LEGACY_LOG_MODELS, accountKey } = require("./accounts");

const HOLD_DUST_UNITS = 100n;
const DUPLICATE_KEY = 11000;

class LedgerError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "LedgerError";
    this.code = code;
    this.details = details;
  }
}

const isJournalDuplicate = (error) =>
  error && error.code === DUPLICATE_KEY && (Boolean(error.keyPattern && error.keyPattern.key) || /LedgerJournal/.test(error.message));

const isWalletDuplicate = (error) => error && error.code === DUPLICATE_KEY && /UserWallet/.test(error.message);

const resolveLines = (lines) => {
  const byCurrency = new Map();
  lines.forEach((line) => {
    const currency = String(line.account.currencyId);
    if (!byCurrency.has(currency)) byCurrency.set(currency, { sum: 0n, rest: null });
    const group = byCurrency.get(currency);
    if (line.rest) {
      if (group.rest) throw new LedgerError("INVALID_LINE", `Only one rest line is allowed per currency (${currency}).`);
      group.rest = line;
      return;
    }
    line.units = toUnits(line.amount);
    group.sum += line.units;
  });

  byCurrency.forEach((group, currency) => {
    if (group.rest) {
      group.rest.units = -group.sum;
      group.sum = 0n;
    }
    if (group.sum !== 0n) {
      throw new LedgerError("UNBALANCED", `Journal does not balance for currency ${currency}: off by ${fromUnits(group.sum)}.`);
    }
  });

  return lines.filter((line) => line.units !== 0n);
};

const walletDefaults = () =>
  Object.fromEntries(WALLET_FIELDS.map((field) => [field, { $ifNull: [`$${field}`, 0] }]));

const applyToWallet = async (line, session) => {
  const { userId, currencyId, field } = line.account;
  const filter = { userId, currencyId };
  if (line.units < 0n) {
    const dust = HOLD_FIELDS.includes(field) ? HOLD_DUST_UNITS : 0n;
    filter[field] = { $gte: toNumber(-line.units - dust) };
  }
  const update = [{
    $set: {
      ...walletDefaults(),
      [field]: balanceAfterChange(field, fromUnits(line.units)),
    },
  }];
  const result = await mongoose.model("UserWallet").collection.findOneAndUpdate(filter, update, {
    session,
    upsert: line.units > 0n,
    returnDocument: "after",
    projection: { [field]: 1 },
  });
  if (!result.value) {
    throw new LedgerError("INSUFFICIENT_FUNDS", "Not enough balance for this operation.", {
      userId: String(userId),
      currencyId: String(currencyId),
      field,
      required: fromUnits(-line.units),
    });
  }
  return result.value[field];
};

const legacyLog = (journal, line, balanceAfter) => {
  const modelName = LEGACY_LOG_MODELS[line.account.field];
  if (!modelName || !mongoose.modelNames().includes(modelName)) return null;
  const difference = toNumber(line.units);
  return {
    modelName,
    doc: {
      userId: String(line.account.userId),
      currencyId: line.account.currencyId,
      amount: balanceAfter,
      difference,
      oldBalance: subtract(balanceAfter, difference),
      lastId: journal.refId || journal.key,
      type: journal.type,
      notes: journal.meta && journal.meta.notes ? JSON.stringify(journal.meta.notes) : "",
    },
  };
};

const writeJournal = async (journal, lines, session) => {
  const applyWallets = journal.applyToWallet !== false;
  const [created] = await LedgerJournal.create([{
    key: journal.key,
    type: journal.type,
    refId: journal.refId ? String(journal.refId) : "",
    lineCount: lines.length,
    meta: journal.meta || {},
  }], { session });

  const entries = [];
  const legacy = [];
  for (const line of lines) {
    const isUser = line.account.kind === "user";
    const balanceAfter = isUser && applyWallets ? await applyToWallet(line, session) : null;
    entries.push({
      journalId: created._id,
      key: journal.key,
      type: journal.type,
      account: accountKey(line.account),
      kind: line.account.kind,
      userId: line.account.userId,
      currencyId: line.account.currencyId,
      field: line.account.field,
      name: line.account.name,
      amount: mongoose.Types.Decimal128.fromString(fromUnits(line.units)),
      balanceAfter,
    });
    if (balanceAfter !== null) {
      const log = legacyLog(journal, line, balanceAfter);
      if (log) legacy.push(log);
    }
  }

  await LedgerEntry.insertMany(entries, { session });
  for (const { modelName, doc } of legacy) {
    await mongoose.model(modelName).create([doc], { session });
  }
  return { journal: created.toObject(), entries };
};

const prepare = (journal) => {
  if (!journal || typeof journal.key !== "string" || !journal.key) throw new LedgerError("INVALID_LINE", "A journal needs a key.");
  if (!journal.type) throw new LedgerError("INVALID_LINE", "A journal needs a type.");
  if (!Array.isArray(journal.lines) || !journal.lines.length) throw new LedgerError("INVALID_LINE", "A journal needs lines.");
  return resolveLines(journal.lines.map((line) => ({ ...line })));
};

const postInSession = async (journal, session) => {
  const lines = prepare(journal);
  if (!lines.length) return { journal: null, entries: [], skipped: true };
  try {
    return await writeJournal(journal, lines, session);
  } catch (error) {
    if (isJournalDuplicate(error)) throw new LedgerError("DUPLICATE", `Journal ${journal.key} was already posted.`, { key: journal.key });
    throw error;
  }
};

const transaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    session.endSession();
  }
};

const post = async (journal, { session } = {}) => {
  if (session) return postInSession(journal, session);
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await transaction((txn) => postInSession(journal, txn));
    } catch (error) {
      if (error instanceof LedgerError && error.code === "DUPLICATE") {
        const existing = await LedgerJournal.findOne({ key: journal.key }).lean();
        return { journal: existing, entries: [], duplicate: true };
      }
      if (isWalletDuplicate(error) && attempt === 0) continue;
      throw error;
    }
  }
};

module.exports = { post, transaction, LedgerError, isJournalDuplicate };
