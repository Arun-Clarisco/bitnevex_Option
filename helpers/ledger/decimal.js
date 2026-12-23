const MONEY_DECIMALS = 8;
const WORKING_DECIMALS = 12;
const MAX_EXPONENT = 400;
const DECIMAL_PATTERN = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;

const ROUNDING = Object.freeze({ HALF: "half", DOWN: "down", UP: "up" });

const powerOfTen = (exponent) => 10n ** BigInt(exponent);

const parse = (value) => {
  if (value === null || value === undefined || value === "") return { digits: 0n, scale: 0 };
  const match = DECIMAL_PATTERN.exec(String(value).trim());
  if (!match || !(match[2] || match[3])) return null;
  const [, sign, whole, fraction = "", exponent = "0"] = match;
  if (Math.abs(Number(exponent)) > MAX_EXPONENT) return null;
  const magnitude = BigInt(`${whole}${fraction}`);
  const digits = sign === "-" ? -magnitude : magnitude;
  const scale = fraction.length - Number(exponent);
  return scale < 0 ? { digits: digits * powerOfTen(-scale), scale: 0 } : { digits, scale };
};

const divideRounded = (numerator, denominator, rounding) => {
  const negative = numerator < 0n !== denominator < 0n;
  const top = numerator < 0n ? -numerator : numerator;
  const bottom = denominator < 0n ? -denominator : denominator;
  const remainder = top % bottom;
  let quotient = top / bottom;
  if (rounding === ROUNDING.UP && remainder > 0n) quotient += 1n;
  if (rounding === ROUNDING.HALF && remainder * 2n >= bottom) quotient += 1n;
  return negative ? -quotient : quotient;
};

const unitsOf = ({ digits, scale }, decimals, rounding) =>
  divideRounded(digits * powerOfTen(decimals), powerOfTen(scale), rounding);

const textOf = (units, decimals) => {
  const digits = String(units < 0n ? -units : units).padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals);
  const fraction = digits.slice(digits.length - decimals).replace(/0+$/, "");
  return `${units < 0n ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
};

const compute = (operation) => (left, right, decimals = MONEY_DECIMALS, rounding = ROUNDING.HALF) => {
  const a = parse(left);
  const b = parse(right);
  if (!a || !b) return NaN;
  const result = operation(a, b);
  return result ? Number(textOf(divideRounded(result.top * powerOfTen(decimals), result.bottom, rounding), decimals)) : NaN;
};

const add = compute((a, b) => ({
  top: a.digits * powerOfTen(b.scale) + b.digits * powerOfTen(a.scale),
  bottom: powerOfTen(a.scale + b.scale),
}));

const subtract = compute((a, b) => ({
  top: a.digits * powerOfTen(b.scale) - b.digits * powerOfTen(a.scale),
  bottom: powerOfTen(a.scale + b.scale),
}));

const multiply = compute((a, b) => ({ top: a.digits * b.digits, bottom: powerOfTen(a.scale + b.scale) }));

const divide = compute((a, b) =>
  b.digits === 0n ? null : { top: a.digits * powerOfTen(b.scale), bottom: b.digits * powerOfTen(a.scale) });

const percentOf = compute((a, b) => ({ top: a.digits * b.digits, bottom: powerOfTen(a.scale + b.scale + 2) }));

const toText = (value, decimals = MONEY_DECIMALS, rounding = ROUNDING.HALF) => {
  const parsed = parse(value);
  return parsed ? textOf(unitsOf(parsed, decimals, rounding), decimals) : "NaN";
};

const round = (value, decimals = MONEY_DECIMALS, rounding = ROUNDING.HALF) => Number(toText(value, decimals, rounding));

const roundDown = (value, decimals = MONEY_DECIMALS) => round(value, decimals, ROUNDING.DOWN);

const floorComputed = (value, decimals = MONEY_DECIMALS) => roundDown(round(value, WORKING_DECIMALS), decimals);

const OPERATIONS = Object.freeze({ addition: add, subtraction: subtract, multiplication: multiply, division: divide });

const mathRound = (left, right, type) => {
  const operation = OPERATIONS[type];
  return operation ? operation(left, right, WORKING_DECIMALS) : undefined;
};

module.exports = {
  MONEY_DECIMALS, ROUNDING, parse, unitsOf, add, subtract, multiply, divide, percentOf, round, roundDown, floorComputed, toText, mathRound,
};
