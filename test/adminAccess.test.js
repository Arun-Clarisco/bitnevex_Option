const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const access = require("../helpers/adminAccess");
const { SUB_ADMIN_MODULES } = require("../helpers/subAdminRoles");

const req = (url, ip = "10.0.0.5") => ({ baseUrl: "/admapi", path: url, ip });
const admin = (roles = {}, role = 0, allowedIps = []) => ({ role, roles, allowedIps });

// Every route that uses tokenMiddlewareAdmin, read from the admin route file (mounted at /v1/options_game)
const adminRoutes = () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "routes", "v1", "option-admin-route.js"), "utf8");
  return [...src.matchAll(/router\.(?:get|post)\("([^"]+)",\s*tokenMiddlewareAdmin/g)].map((m) => "/v1/options_game" + m[1]);
};

test("every admin route maps to a real sub-admin module", () => {
  const urls = adminRoutes();
  assert.deepStrictEqual(urls.sort(), ["/v1/options_game/getOptionsHistory", "/v1/options_game/getPairs"]);
  for (const url of urls) {
    const p = access.resolvePermission(req(url));
    assert.ok(p && SUB_ADMIN_MODULES[p.module], url);
  }
});

test("sub-admins need the Options History permission", () => {
  const url = "/v1/options_game/getOptionsHistory";
  assert.strictEqual(access.hasPermission(admin({ "Options History": { View: 1 } }), req(url)), true);
  assert.strictEqual(access.hasPermission(admin({ "Users List": { View: 1 } }), req(url)), false);
  assert.strictEqual(access.hasPermission(admin({}, 1), req(url)), true, "main admin");
  assert.strictEqual(access.hasPermission(admin({ "Options History": { View: 1 } }), req("/v1/options_game/unknown")), false);
});

test("IP allowlist", () => {
  assert.strictEqual(access.ipAllowed(admin({}, 1), req("/x")), true, "empty list allows all");
  assert.strictEqual(access.ipAllowed(admin({}, 1, ["10.0.0.5"]), req("/x", "::ffff:10.0.0.5")), true);
  assert.strictEqual(access.ipAllowed(admin({}, 1, ["10.0.0.9"]), req("/x")), false);
});
