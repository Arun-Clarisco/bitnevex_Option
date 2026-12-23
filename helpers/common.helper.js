const Mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const config = require("../config/config");

const Users = Mongoose.model("Users");
const Admin = Mongoose.model("Admin");
const SubAdminActivityLog = Mongoose.model("SubAdminActivityLog");
const adminAccess = require("./adminAccess");
const auditTrail = require("./auditTrail");

const { jwtTokenAdmin, jwtTokenCustomers } = config;
const { ObjectId } = Mongoose.Types;

//** ---------- customer token ---------- */

const readCookieTokens = (cookieHeader = "") =>
  cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("userToken="))
    .map((part) => {
      try { return decodeURIComponent(part.slice("userToken=".length)); } catch (e) { return ""; }
    })
    .filter(Boolean);

/**
 * Customer token from the auth cookie (web) or the Authorization header (apps).
 * A browser can hold two userToken cookies (a stale host-only one next to the shared-domain one),
 * so when several are sent the newest valid one wins.
 */
const getCustomerToken = (headers = {}, cookies = {}) => {
  const cookieTokens = readCookieTokens(headers.cookie);
  if (cookieTokens.length > 1) {
    let newest = null;
    let newestIat = -1;
    for (const candidate of cookieTokens) {
      try {
        const { iat = 0 } = jwt.verify(candidate, jwtTokenCustomers);
        if (iat > newestIat) { newest = candidate; newestIat = iat; }
      } catch (e) { /* invalid cookie token, ignore */ }
    }
    if (newest) return newest;
  }
  if (cookieTokens.length === 1) return cookieTokens[0];
  if (cookies && cookies.userToken) return cookies.userToken;
  const auth = headers.authorization;
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    return token && token !== "null" ? token : null;
  }
  return null;
};

/**
 * Verifies a customer token the same way the main API does: a valid JWT whose
 * securityKey still matches the user (the key changes on logout / new login).
 * Returns { user, securityKey } or null.
 */
const resolveCustomer = async (token) => {
  if (!token || token === "null") return null;
  let payload;
  try {
    payload = jwt.verify(token, jwtTokenCustomers);
  } catch (e) {
    return null;
  }
  if (!payload || !payload.subject || !payload.securityKey || !ObjectId.isValid(payload.subject)) return null;
  try {
    const user = await Users.findOne({ _id: ObjectId(payload.subject), status: 1, securityKey: payload.securityKey }).lean();
    return user ? { user, securityKey: payload.securityKey } : null;
  } catch (e) {
    return null; // malformed claims (e.g. securityKey of the wrong type)
  }
};

exports.tokenMiddlewareCustomers = async (req, res, next) => {
  try {
    const resolved = await resolveCustomer(getCustomerToken(req.headers, req.cookies));
    if (!resolved) return res.status(401).json({ status: false, message: "unauthorized" });
    req.reqUserData = resolved.user;
    req.userId = String(resolved.user._id);
    req.securityKey = resolved.securityKey;
    next();
  } catch (e) {
    console.log("tokenMiddlewareCustomers", e.message);
    return res.status(401).json({ status: false, message: "unauthorized" });
  }
};

/**
 * Socket auth: token from the handshake cookie, handshake query or the event payload.
 * Returns the user id string, or null when the socket is not logged in.
 */
exports.resolveSocketUser = async (socket, data = {}) => {
  const handshake = socket.handshake || {};
  const token = getCustomerToken(handshake.headers || {}, {})
    || (handshake.query && handshake.query.token)
    || (data && typeof data.token === "string" ? data.token : null);
  const resolved = await resolveCustomer(token);
  return resolved ? String(resolved.user._id) : null;
};

//** ---------- admin token ---------- */

// Same checks as bitnevex_api: the token's securityKey must still match (it changes on admin logout),
// the request must come from an allowed IP, and a sub-admin needs the route's permission.
const verifyAdminToken = async (request) => {
  const auth = request.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token === "null") return null;
  try {
    const payload = jwt.verify(token, jwtTokenAdmin);
    if (!payload || !payload.subject || !ObjectId.isValid(payload.subject)) return null;
    return await Admin.findOne(
      { _id: ObjectId(payload.subject), status: 1, securityKey: payload.securityKey },
      { role: 1, roles: 1, allowedIps: 1 }
    ).lean();
  } catch (e) {
    return null;
  }
};

// Every admin API call is logged, like in bitnevex_api: the request log and the tamper-evident audit trail.
const auditAdminRequest = (request, res, adminId) => {
  res.once("finish", () => {
    const path = String(request.originalUrl || request.path || "");
    const action = request.adminAction;
    const log = {
      adminuserid: ObjectId(adminId),
      ip: adminAccess.requestIp(request),
      browser: String(request.headers["user-agent"] || "").slice(0, 300),
      type: "Admin API",
      lastId: "",
      remark: `${request.method} ${path}`.slice(0, 500),
      comment: `HTTP ${res.statusCode}${action ? `; ${action.module} ${action.action}` : ""}`,
      path: path.slice(0, 1000),
      method: request.method,
      statusCode: res.statusCode,
    };
    SubAdminActivityLog.create(log).catch((error) => console.error("[admin-audit] failed to record request", error.message));
    auditTrail.record({
      actorType: "admin",
      actorId: adminId,
      action: `${request.method} ${path.split("?")[0]}`,
      category: (action && action.module) || "Options admin",
      details: { statusCode: res.statusCode, permission: (action && action.action) || "" },
      ip: log.ip,
      userAgent: log.browser,
    });
  });
};

exports.tokenMiddlewareAdmin = async (req, res, next) => {
  try {
    const admin = await verifyAdminToken(req);
    if (!admin) return res.status(401).send("unauthorized");
    const adminId = String(admin._id);
    req.adminAction = adminAccess.resolvePermission(req);
    auditAdminRequest(req, res, adminId);
    if (!adminAccess.ipAllowed(admin, req)) {
      return res.status(403).json({ status: false, message: "This staff account cannot access the API from this IP address." });
    }
    if (!adminAccess.hasPermission(admin, req)) {
      return res.status(403).json({ status: false, message: "You do not have permission to perform this action." });
    }
    req.userId = adminId;
    req.adminRole = Number(admin.role);
    next();
  } catch (error) {
    console.error("tokenMiddlewareAdmin", error.message);
    return res.status(401).send("unauthorized");
  }
};

//** ---------- maintenance settings ---------- */

const SETTINGS_FILE = path.join(__dirname, "../public/settings/settings.json");
let settingsCache = { mtimeMs: 0, data: null };

// Re-read settings.json only when the file changes, instead of on every request
const readSettings = async () => {
  const { mtimeMs } = await fs.promises.stat(SETTINGS_FILE);
  if (!settingsCache.data || mtimeMs !== settingsCache.mtimeMs) {
    settingsCache = { mtimeMs, data: JSON.parse(await fs.promises.readFile(SETTINGS_FILE, "utf8")) };
  }
  return settingsCache.data;
};

const maintenanceMiddleware = (section) => async (req, res, next) => {
  try {
    const settings = await readSettings();
    const sectionSettings = settings && settings[section];
    if (!sectionSettings) return res.json({ status: false, message: "Something went wrong" });
    if (sectionSettings.api == "enable" && settings.deploy == "no") return next();
    if (sectionSettings.api == "disable" && sectionSettings.message != "") {
      return res.json({ status: false, message: sectionSettings.message });
    }
    if (settings.deploy == "yes" && settings.message != "") {
      return res.json({ status: false, message: settings.message });
    }
    return res.json({ status: false, message: "Something went wrong" });
  } catch (error) {
    console.error(`maintenance middleware (${section}) error:`, error.message);
    return res.json({ status: false, message: "Something went wrong" });
  }
};

exports.middlewareWebapi = maintenanceMiddleware("web");
exports.middlewareAppApi = maintenanceMiddleware("app");
exports.middlewareApi = maintenanceMiddleware("app");
exports.middlewareAdmapi = maintenanceMiddleware("adm");
