// One config for every NODE_ENV, as in bitnevex_api/Config/config.js: all values come from the env file
// that loadEnv.js picked (.env.local / .env.staging / .env.live, or .env when that file doesn't exist).
module.exports = require("./common/development_config.js");
