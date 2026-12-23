const decimal = require("./decimal");

const DECIMALS = decimal.MONEY_DECIMALS;
const FACTOR = 10n ** BigInt(DECIMALS);
const DOUBLE_FRACTION_BITS = 52;

const textUnits = (value) => {
  const parsed = decimal.parse(value);
  if (!parsed) throw new TypeError(`Not a valid amount: ${value}`);
  return decimal.unitsOf(parsed, DECIMALS, decimal.ROUNDING.HALF);
};

const toUnits = (value) => {
  if (typeof value !== "number") return textUnits(String(value));
  if (!Number.isFinite(value)) throw new TypeError(`Not a valid amount: ${value}`);
  return textUnits(value.toFixed(DECIMALS));
};

const fromUnits = (units) => {
  const negative = units < 0n;
  const absolute = negative ? -units : units;
  const whole = absolute / FACTOR;
  const fraction = String(absolute % FACTOR).padStart(DECIMALS, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
};

const toNumber = (units) => Number(fromUnits(units));

const normalizeAmount = (value) => toNumber(toUnits(value));

const storagePrecisionUnits = (value) => {
  const magnitude = Math.abs(Number(value));
  if (!(magnitude > 1)) return 1n;
  const spacing = 2 ** (Math.floor(Math.log2(magnitude)) - DOUBLE_FRACTION_BITS);
  return BigInt(Math.max(1, Math.ceil(spacing * Number(FACTOR))));
};

module.exports = { DECIMALS, toUnits, fromUnits, toNumber, normalizeAmount, storagePrecisionUnits };
