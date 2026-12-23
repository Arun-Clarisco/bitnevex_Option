// Canonical list of sub-admin modules and the actions each one supports.
// Keep in sync with Admin/admin/source/src/app/_shared/sub-admin-modules.ts.
const SUB_ADMIN_MODULES = Object.freeze({
  "Users List": ["View", "Edit"],
  "Wallet Balance": ["View"],
  "Transactions": ["View", "Edit"],
  "Offline Ledger": ["View", "Edit"],
  "Ledger Audit": ["View", "Edit"],
  "Crypto Gift Cards": ["View", "Edit"],
  "Mini Games": ["View", "Edit"],
  "Fan Tokens": ["View", "Edit"],
  "Audit & Compliance": ["View", "Edit"],
  "Reports & Analytics": ["View"],
  "P2p Appeal History": ["View", "Edit"],
  "P2p Transaction History": ["View", "Edit"],
  "P2p Pairs List": ["View", "Edit"],
  "P2p Orders": ["View"],
  "P2p Report": ["View"],
  "P2p Blocked Users": ["View", "Edit"],
  "P2p Feedback List": ["View"],
  "P2p Settings": ["View", "Edit"],
  "P2p Merchants": ["View", "Edit"],
  "Trade History": ["View"],
  "Order History": ["View"],
  "Currency List": ["View", "Edit"],
  "Fee & VIP Configuration": ["View", "Edit"],
  "Spot Pairs List": ["View", "Edit"],
  "Site Settings": ["View", "Edit"],
  "News Letter": ["View", "Edit"],
  "CMS List": ["View", "Edit"],
  "Push Notification": ["View", "Edit"],
  "Announcements": ["View", "Edit"],
  "Faq": ["View", "Edit"],
  "Launchpad": ["View", "Edit"],
  "Launchpad Banner": ["View", "Edit"],
  "Manual Balance Updation": ["View", "Edit"],
  "Manual User Balance": ["View", "Edit"],
  "Coin List": ["View"],
  "Admin Activity": ["View"],
  "Affiliate": ["View"],
  "Referral": ["View"],
  "Email Template": ["View", "Edit"],
  "Order TDS History": ["View"],
  "Support Ticket": ["View", "Edit"],
  "USD-M Position List": ["View", "Edit"],
  "USD-M Pairs": ["View", "Edit"],
  "USD-M Open Orders": ["View", "Edit"],
  "USD-M Order History": ["View", "Edit"],
  "USD-M Trade History": ["View", "Edit"],
  "Insurance Fund": ["View", "Edit"],
  "Game Prediction History": ["View"],
  "Game Time Setting": ["View", "Edit"],
  "Options History": ["View"],
  "Trading Competition": ["View", "Edit"],
  "Trading New Competition Add": ["View", "Edit"],
  "Trading Competition Transactionlist": ["View"],
  "Trading Winner Add": ["View", "Edit"],
  "Trading Competition Winnerlist": ["View"],
  "Trading Competition Distribute": ["View", "Edit"],
  "Simple Earn": ["View", "Edit"],
  "Simple Earn Aprlist": ["View", "Edit"],
  "SimpleEarn History": ["View"],
  "Crypto Loan": ["View", "Edit"],
  "Crypto Loan History": ["View"],
  "Maintenance": ["View", "Edit"],
});

const isOn = (v) => v === 1 || v === "1" || v === true;

/**
 * Returns a roles object containing exactly the known modules and actions, each 0 or 1.
 * Unknown modules/actions are dropped, and Edit without View is turned into View + Edit,
 * so what is stored always matches what the admin panel shows as ticked.
 */
function sanitizeRoles(input) {
  const src = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const out = {};
  for (const [module, actions] of Object.entries(SUB_ADMIN_MODULES)) {
    const given = src[module] && typeof src[module] === "object" ? src[module] : {};
    const perms = {};
    for (const action of actions) perms[action] = isOn(given[action]) ? 1 : 0;
    if (perms.Edit === 1) perms.View = 1;
    out[module] = perms;
  }
  return out;
}

const hasAnyPermission = (roles) =>
  Object.values(roles || {}).some((perms) => Object.values(perms || {}).some((v) => v === 1));

// Fields that must never leave the server in an admin record
const SENSITIVE_ADMIN_FIELDS = ["password", "otp", "OTPTime", "forgotId", "forgotDate", "securityKey", "attempt", "attemptTime"];

function publicAdmin(admin) {
  if (!admin) return admin;
  const obj = typeof admin.toObject === "function" ? admin.toObject() : { ...admin };
  for (const f of SENSITIVE_ADMIN_FIELDS) delete obj[f];
  if (obj.role == 0) obj.roles = sanitizeRoles(obj.roles);
  return obj;
}

module.exports = { SUB_ADMIN_MODULES, sanitizeRoles, hasAnyPermission, publicAdmin };
