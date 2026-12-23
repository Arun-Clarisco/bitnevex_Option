const mongoose = require("mongoose");

const UNITS_PER_COIN = 100000000;
const ONE_UNIT = "0.00000001";

const decimalLiteral = (text) => mongoose.Types.Decimal128.fromString(text);

const exactStoredBalance = (field) => {
  const stored = { $ifNull: [`$${field}`, 0] };
  const whole = { $trunc: [stored, 0] };
  const fractionUnits = { $round: [{ $multiply: [{ $subtract: [stored, whole] }, UNITS_PER_COIN] }, 0] };
  return { $add: [{ $toDecimal: whole }, { $multiply: [{ $toDecimal: fractionUnits }, decimalLiteral(ONE_UNIT)] }] };
};

const balanceAfterChange = (field, changeText) => ({
  $toDouble: { $add: [exactStoredBalance(field), decimalLiteral(changeText)] },
});

module.exports = { balanceAfterChange };
