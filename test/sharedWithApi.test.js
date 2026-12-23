// These files are copies of bitnevex_api's and must stay identical (same ledger, audit trail,
// security middleware and shared models). Skipped when bitnevex_api isn't checked out next to this repo.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const API = path.join(__dirname, "..", "..", "bitnevex_api");
const SHARED = [
  "loadEnv.js",
  "helpers/ledger/accounts.js",
  "helpers/ledger/amounts.js",
  "helpers/ledger/balanceUpdate.js",
  "helpers/ledger/decimal.js",
  "helpers/ledger/index.js",
  "helpers/ledger/post.js",
  "helpers/auditTrail.js",
  "helpers/subAdminRoles.js",
  "constants/compliance.js",
  "model/LedgerJournal.js",
  "model/LedgerEntry.js",
  "model/AuditTrail.js",
  "model/AuditTrailHead.js",
  "model/Admin.js",
  "model/SubAdminActivityLog.js",
  "model/UserWallet.js",
  "model/OptionsGameBalanceUpdation.js",
];

test("shared files match bitnevex_api", { skip: !fs.existsSync(API) && "bitnevex_api is not next to this repo" }, () => {
  for (const file of SHARED) {
    const ours = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const theirs = fs.readFileSync(path.join(API, file), "utf8");
    assert.ok(ours === theirs, `${file} differs from bitnevex_api/${file}: copy the newer one over`);
  }
  // This repo's config folder is config/, not Config/: that is the only allowed difference
  const ours = fs.readFileSync(path.join(__dirname, "..", "middleware/security.js"), "utf8");
  const theirs = fs.readFileSync(path.join(API, "middleware/security.js"), "utf8");
  assert.strictEqual(ours, theirs.replace("require('../Config/config')", 'require("../config/config")'), "middleware/security.js differs from bitnevex_api");
});
