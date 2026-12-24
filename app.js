// NODE_ENV can be set in .env (local / staging / production / live). When it is,
// it wins over the value pm2 / the npm script set, so the mode is changed in one place.
{
	const envFile = require('path').join(__dirname, '.env');
	if (require('fs').existsSync(envFile)) {
		const fromFile = require('dotenv').parse(require('fs').readFileSync(envFile)).NODE_ENV;
		if (fromFile) process.env.NODE_ENV = fromFile.trim();
	}
}
require('./loadEnv');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const cors = require('cors');
const config = require("./config/config");
// Fail fast instead of running with empty signing secrets
for (const [name, value] of [["JWT_TOKEN_ADMIN", config.jwtTokenAdmin], ["JWT_TOKEN_CUSTOMERS", config.jwtTokenCustomers]]) {
  if (!value) throw new Error(`${name} is not set in .env`);
  if (String(value).length < 32) console.warn(`[security] ${name} is shorter than 32 characters; use a long random value`);
}
const { corsOrigin } = require("./corsOrigins");
const { securityHeaders, blockPrivateFiles, sanitizeBody, globalLimiter } = require("./middleware/security");

require("./model/db"); //** mongo-db connection imported */

const webapiRouter = require('./routes/base/webapiRouter');
const apiRouter = require("./routes/base/apiRouter");
const appapiRouter = require("./routes/base/appapiRouter");
const admapiRouter = require("./routes/base/admapiRouter");
const commonHelper = require('./helpers/common.helper');
const optionsService = require('./services/options-game.services');
const placeBetController = require('./controllers/place-bet.controller');

const app = express();
const port = config.port;

app.disable('x-powered-by');
// Real client IP for rate limiting and admin IP allowlists. Default trusts only proxies on loopback/private networks.
// Set TRUST_PROXY (e.g. "1" or a CIDR list) in .env if the API sits behind another proxy such as Cloudflare.
app.set('trust proxy', process.env.TRUST_PROXY || 'loopback, linklocal, uniquelocal');
app.use(securityHeaders);
app.use(morgan("dev"));
app.use(cookieParser());

app.use(cors({
  origin: corsOrigin, // allowed origins: CORS_ORIGINS in the .env file
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "x-web-client-module", "X-Security-Header", "secure-header-value", "X-Client-IP"],
}));
// Reject abusive API traffic before static handling and body parsing consume resources.
app.use(['/api', '/appapi', '/webapi', '/admapi'], globalLimiter);
// The maintenance settings file lives under public/ but must never be downloadable
app.use(blockPrivateFiles);
app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'deny', index: false }));
app.set('port', port);
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ limit: "100kb", extended: false }));
app.use(sanitizeBody);

app.use('/api', commonHelper.middlewareApi, apiRouter);
app.use('/webapi', commonHelper.middlewareWebapi, webapiRouter);
app.use('/appapi', commonHelper.middlewareAppApi, appapiRouter);
app.use('/admapi', commonHelper.middlewareAdmapi, admapiRouter);

const server = require('http').createServer(app);
server.listen(port, () => console.log('Express started'));

const io = require("socket.io")(server, {
  serveClient: false,
  pingTimeout: 6000000,
  pingInterval: 30000,
  cookie: false,
});
optionsService.SocketInit(io);

// Each request is answered to the asking socket only. User data is always the logged-in
// user of that socket (cookie or token); a userLoginId sent by the client is never trusted.
const onSocket = (socket, event, handler) => {
  socket.on(event, async (data = {}) => {
    try {
      await handler(data || {});
    } catch (error) {
      console.log(`${event} socket error`, error.message);
    }
  });
};

io.on('connection', function (socket) {
  onSocket(socket, 'getTotalPairs', async () => {
    socket.emit('getTotalPairsResp', await placeBetController.getTotalPairs());
  });

  onSocket(socket, 'getSelectedPair', async (pair) => {
    socket.emit('getSelectedPairResp', await placeBetController.getSelectedPair(pair));
  });

  onSocket(socket, 'getUserBalance', async (data) => {
    const userId = await commonHelper.resolveSocketUser(socket, data);
    if (!userId) return;
    socket.emit('getUserBalanceResp', await placeBetController.getUserWalletBalance(userId, data.currencyId));
  });

  onSocket(socket, 'getActiveBets', async (data) => {
    const userId = await commonHelper.resolveSocketUser(socket, data);
    if (!userId) return;
    const bets = await placeBetController.getUserPredictions(userId);
    socket.emit('getActiveBetsResp', bets);
    socket.emit('getActiveBetsRespMobile', bets);
  });
});

app.use(function (req, res, next) {
  res.json({ status: false, message: 'Not found' });
});

// error handler (no view engine is configured, so answer with JSON)
app.use(function (err, req, res, next) {
  if (err && err.message === "Origin is not allowed by CORS") return res.status(403).json({ status: false, message: "Origin not allowed" });
  if (err && err.type === "entity.too.large") return res.status(413).json({ status: false, message: "Request is too large" });
  if (err && err.type === "entity.parse.failed") return res.status(400).json({ status: false, message: "Invalid JSON" });
  console.error("Unhandled error:", err.message);
  res.status(err.status || 500).json({ status: false, message: "Something went wrong" });
});
module.exports = app;
