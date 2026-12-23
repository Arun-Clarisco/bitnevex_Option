const accounts = require("./accounts");
const amounts = require("./amounts");
const decimal = require("./decimal");
const { post, transaction, LedgerError } = require("./post");

const move = ({ key, type, refId, meta, amount, from, to }, options) =>
  post({ key, type, refId, meta, lines: [{ account: from, amount: -amount }, { account: to, amount }] }, options);

module.exports = { ...accounts, ...amounts, decimal, post, move, transaction, LedgerError };
