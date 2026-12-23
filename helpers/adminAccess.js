// Sub-admin permissions for the options game admin API, in the same shape as bitnevex_api/helpers/adminAccess.js.
// Each route maps to the admin panel module that shows it (see helpers/subAdminRoles.js);
// main admins (role 1) may use every route, sub-admins only what their roles allow.
const { sanitizeRoles } = require("./subAdminRoles");

// [path pattern, module, routes that change data]. Paths are relative to /admapi.
const ROUTES = [
  [/\/v1\/options_game\/(?:getOptionsHistory|getPairs)$/, "Options History", null],
];

const routePath = (request) => `${request.baseUrl || ""}${request.path || ""}`;

// { module, action } for this request, or null if the route isn't listed (sub-admins are refused).
function resolvePermission(request) {
  const path = routePath(request);
  const route = ROUTES.find(([pattern]) => pattern.test(path));
  if (!route) return null;
  const [, module, edit] = route;
  return { module, action: edit && edit.test(path) ? "Edit" : "View" };
}

function hasPermission(admin, request) {
  if (Number(admin.role) === 1) return true;
  const permission = resolvePermission(request);
  if (!permission) return false;
  return sanitizeRoles(admin.roles)[permission.module]?.[permission.action] === 1;
}

function normalizeIp(value = "") {
  return String(value).trim().replace(/^::ffff:/, "");
}

// Only the connection address (or what Express's trust proxy setting allows), so X-Forwarded-For can't be spoofed.
function requestIp(request) {
  return normalizeIp(request.ip || request.socket?.remoteAddress || "");
}

function ipAllowed(admin, request) {
  const allowed = Array.isArray(admin.allowedIps) ? admin.allowedIps.map(normalizeIp).filter(Boolean) : [];
  return !allowed.length || allowed.includes(requestIp(request));
}

module.exports = { ROUTES, resolvePermission, hasPermission, requestIp, ipAllowed };
