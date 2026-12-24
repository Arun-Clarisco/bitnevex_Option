const mongoose = require("mongoose");

const WALLET_FIELDS = Object.freeze([
  "amount", "hold",
  "icoAmount", "stakingAmount", "stakingHold",
  "p2pAmount", "p2pHold",
  "perpetualAmount", "perpetualHold",
  "cryptoLoanAmount", "cryptoLoanHold",
  "gamePredictionAmount", "gamePredictionHold",
  "simpleEarnAmount", "simpleEarnHold",
  "optionsGameAmount", "optionsHold",
  "tradingBotAmount", "tradingBotHold",
  "coinMAmount", "coinMHold",
]);

const HOLD_FIELDS = Object.freeze(["hold", "stakingHold", "p2pHold", "perpetualHold", "cryptoLoanHold", "gamePredictionHold", "simpleEarnHold", "optionsHold", "tradingBotHold", "coinMHold"]);

const LEGACY_LOG_MODELS = Object.freeze({
  amount: "BalanceUpdation",
  stakingAmount: "StakeBalanceUpdation",
  p2pAmount: "P2PBalanceUpdation",
  perpetualAmount: "USDMBalanceUpdation",
  cryptoLoanAmount: "CryptoLoanBalanceUpdation",
  gamePredictionAmount: "gamePreditionBalanceUpdation",
  simpleEarnAmount: "SimpleEarnBalanceUpdation",
  optionsGameAmount: "OptionsGameBalanceUpdation",
  tradingBotAmount: "TradingBotBalanceUpdation",
  coinMAmount: "USDMBalanceUpdation",
});

const SYSTEM_ACCOUNTS = Object.freeze({
  EXTERNAL: "external",
  FEES: "fees",
  TDS: "tds",
  REFERRAL: "referral",
  CONVERT: "convert",
  ADJUSTMENT: "adjustment",
  OPENING: "opening",
  CRYPTO_LOAN: "cryptoloan",
  SIMPLE_EARN: "simpleearn",
  LAUNCHPAD: "launchpad",
  GIFT_CARD: "giftcard",
  FAN_TOKEN: "fantoken",
  P2P: "p2p",
  OPTIONS_GAME: "optionsgame",
  GAME_PREDICTION: "gameprediction",
  TRADING_COMPETITION: "tradingcompetition",
  BINANCE: "binance",
  FUTURES: "futures",
  INSURANCE: "insurance",
});

const objectId = (value) => mongoose.Types.ObjectId(String(value));

const user = (userId, currencyId, field = "amount") => {
  if (!WALLET_FIELDS.includes(field)) throw new TypeError(`Unknown wallet field: ${field}`);
  return { kind: "user", userId: objectId(userId), currencyId: objectId(currencyId), field };
};

const system = (name, currencyId) => {
  if (!Object.values(SYSTEM_ACCOUNTS).includes(name)) throw new TypeError(`Unknown system account: ${name}`);
  return { kind: "system", name, currencyId: objectId(currencyId) };
};

const accountKey = (account) =>
  account.kind === "user"
    ? `user:${account.userId}:${account.currencyId}:${account.field}`
    : `system:${account.name}:${account.currencyId}`;

module.exports = { WALLET_FIELDS, HOLD_FIELDS, LEGACY_LOG_MODELS, SYSTEM_ACCOUNTS, user, system, accountKey };
