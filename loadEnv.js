// Loads the env file for the current NODE_ENV (set by ecosystem.config.js / npm scripts):
//   local, development, (unset)  -> .env.local
//   staging                      -> .env.staging
//   production, live             -> .env.live
// Falls back to .env when that file does not exist (e.g. a server not migrated yet).
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const FILES = {
	local: '.env.local',
	development: '.env.local',
	staging: '.env.staging',
	production: '.env.live',
	live: '.env.live',
};

const mode = (process.env.NODE_ENV || 'local').toLowerCase();
const wanted = FILES[mode] || '.env.local';
let file = path.join(__dirname, wanted);
if (!fs.existsSync(file)) file = path.join(__dirname, '.env');

dotenv.config({ path: file });
console.log(`[env] NODE_ENV=${mode} -> ${path.basename(file)}`);

module.exports = { file, mode };
