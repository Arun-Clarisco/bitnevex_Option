const GENESIS_HASH = "0".repeat(64);
const HEAD_ID = "main";
const VERIFY_BATCH = 1000;

const MIN_KEEP_DAYS = 1825;
const MAX_KEEP_DAYS = 36500;

const PURGEABLE_RECORDS = Object.freeze({
  userActivity: { label: "User activity log (logins, security changes)", model: "UserActivity", dateField: "dateTime" },
  adminRequestLog: { label: "Admin request log", model: "SubAdminActivityLog", dateField: "dateTime" },
  adminActivity: { label: "Admin sign-in activity", model: "AdminActivity", dateField: "dateTime" },
});

const PERMANENT_RECORDS = Object.freeze([
  { recordType: "auditTrail", label: "Tamper-evident audit trail", reason: "Never deleted: it is the permanent evidence chain." },
  { recordType: "transactions", label: "Deposits and withdrawals", reason: "Never deleted by the system." },
  { recordType: "ledger", label: "Double-entry ledger journals", reason: "Never deleted: balances are rebuilt from it." },
  { recordType: "kyc", label: "KYC documents and decisions", reason: "Never deleted by the system." },
]);

const DEFAULT_KEEP_DAYS = MIN_KEEP_DAYS;

const DEPOSIT_TYPES = Object.freeze(["Deposit", "deposit"]);
const WITHDRAW_TYPES = Object.freeze(["Withdraw", "withdraw"]);

const TRANSACTION_STATUS = Object.freeze({ 0: "Pending", 1: "Completed", 2: "Cancelled", 3: "Awaiting user" });

const SUSPICIOUS_DEFAULTS = Object.freeze({ largeUsd: 10000, rapidHours: 24, burstCount: 5, securityHours: 48 });

const SECURITY_ACTIVITY_TYPES = Object.freeze([
  "Password Change", "Reset password", "2FA Update", "Email Update", "Phone Number Update",
]);

const REPORT_ROW_LIMIT = 500;

module.exports = {
  GENESIS_HASH, HEAD_ID, VERIFY_BATCH, MIN_KEEP_DAYS, MAX_KEEP_DAYS, PURGEABLE_RECORDS, PERMANENT_RECORDS,
  DEFAULT_KEEP_DAYS, DEPOSIT_TYPES, WITHDRAW_TYPES, TRANSACTION_STATUS, SUSPICIOUS_DEFAULTS, SECURITY_ACTIVITY_TYPES, REPORT_ROW_LIMIT,
};

module.exports.RETENTION_SCHEDULE = "30 2 * * *";
module.exports.AUDIT_VERIFY_SCHEDULE = "0 3 * * *";
