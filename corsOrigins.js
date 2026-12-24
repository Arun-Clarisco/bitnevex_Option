// Same as bitnevex_api/corsOrigins.js. Origins come from the env file that loadEnv.js picked:
//   CORS_ORIGINS          comma-separated list, e.g. "https://nvxo.io,https://www.nvxo.io"
//   CORS_ALLOW_LOCALHOST  "true" also accepts http://localhost:<port> and http://127.0.0.1:<port>
//                         (default: true, except when NODE_ENV is production/live)
// If CORS_ORIGINS is missing (a server whose env file was not updated yet) the old built-in list is used.
const FALLBACK_ORIGINS = [
  "https://nvxo.io",
  "https://www.nvxo.io",
  "https://7lxqmpsow7obo7evycdsp.nvxo.io",
  "https://api-test-console.vercel.app",
  "https://stagingexchange.nvxo.io",
  "https://0xfo81i6a7dpc7gf1f3u.nvxo.io",
];

const CORS_ERROR = "Origin is not allowed by CORS";
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

const raw = process.env.CORS_ORIGINS;
const list = raw && raw.trim()
  ? raw.split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean)
  : FALLBACK_ORIGINS;
if (!raw || !raw.trim()) console.warn("[cors] CORS_ORIGINS is not set, using the built-in origin list");

const mode = (process.env.NODE_ENV || "local").toLowerCase();
const allowLocalhost = process.env.CORS_ALLOW_LOCALHOST !== undefined
  ? String(process.env.CORS_ALLOW_LOCALHOST).toLowerCase() === "true"
  : !["production", "live"].includes(mode);

const allowedOrigins = new Set(list);
console.log(`[cors] ${allowedOrigins.size} origin(s), localhost ${allowLocalhost ? "allowed" : "blocked"}`);

function corsOrigin(origin, callback) {
  if (!origin || allowedOrigins.has(origin) || (allowLocalhost && LOCAL_ORIGIN.test(origin))) return callback(null, true);
  return callback(new Error(CORS_ERROR));
}

module.exports = { corsOrigin, allowedOrigins, allowLocalhost, CORS_ERROR };
