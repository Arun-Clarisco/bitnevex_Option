// Options game balance changes, posted to the shared double-entry ledger (helpers/ledger, the same
// code as bitnevex_api). Each journal changes UserWallet and writes LedgerEntry rows plus the old
// OptionsGameBalanceUpdation log in one transaction, so bitnevex_api's nightly ledger audit matches.
//
// Keys make each step happen once per bet: posting the same key again changes nothing.
const mongoose = require("mongoose");
const ledger = require("./ledger");

const { user, system, SYSTEM_ACCOUNTS } = ledger;
const AVAILABLE = "optionsGameAmount";
const HOLD = "optionsHold";

const isInsufficient = (error) => error instanceof ledger.LedgerError && error.code === "INSUFFICIENT_FUNDS";

// Placing a bet holds the whole wager (stake + fee) until the bet is settled.
const placeBet = ({ userId, currencyId, wager, betId }) =>
  ledger.move({
    key: `options-bet:${betId}:place`,
    type: "Options Game",
    refId: String(betId),
    amount: wager,
    from: user(userId, currencyId, AVAILABLE),
    to: user(userId, currencyId, HOLD),
  });

// The bet could not be saved: give the wager back.
const refundBet = ({ userId, currencyId, wager, betId }) =>
  ledger.move({
    key: `options-bet:${betId}:refund`,
    type: "Options Game Refund",
    refId: String(betId),
    amount: wager,
    from: user(userId, currencyId, HOLD),
    to: user(userId, currencyId, AVAILABLE),
  });

const settleLines = (bet, holdAmount, credit) => [
  { account: user(bet.userId, bet.currencyId, HOLD), amount: -holdAmount },
  { account: system(SYSTEM_ACCOUNTS.FEES, bet.currencyId), amount: Number(bet.feeAmount) || 0 },
  { account: user(bet.userId, bet.currencyId, AVAILABLE), amount: credit },
  // Stake not paid back (a loss), or the profit paid out (a win, negative here)
  { account: system(SYSTEM_ACCOUNTS.OPTIONS_GAME, bet.currencyId), rest: true },
];

// Settling releases the held wager: the fee goes to the fees account, `credit` (stake + profit,
// the stake alone, or nothing) to the user's options wallet, and the rest to the game account.
const settleBet = async (bet, credit, type) => {
  const journal = { key: `options-bet:${bet._id}:settle`, type, refId: String(bet._id) };
  const wager = Number(bet.predictionAmt);
  try {
    return await ledger.post({ ...journal, lines: settleLines(bet, wager, credit) });
  } catch (error) {
    if (!isInsufficient(error) || error.details.field !== HOLD) throw error;
    // Bets placed before the ledger could have less on hold than the wager (the old code reset a
    // negative hold to 0). Release what is held instead of leaving the bet open forever.
    const wallet = await mongoose.model("UserWallet").findOne({ userId: bet.userId, currencyId: bet.currencyId }, { [HOLD]: 1 }).lean();
    const held = Math.max(Number(wallet && wallet[HOLD]) || 0, 0);
    if (held >= wager) throw error;
    console.warn("[options-ledger] bet", String(bet._id), "had only", held, "on hold for a wager of", wager);
    return ledger.post({ ...journal, meta: { notes: `hold short: ${held} of ${wager}` }, lines: settleLines(bet, held, credit) });
  }
};

module.exports = { isInsufficient, placeBet, refundBet, settleBet };
