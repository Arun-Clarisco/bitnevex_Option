var mongoose = require("mongoose");
var Schema = mongoose.Schema;

var walletSchema = new Schema({
	"userId": { type: mongoose.Schema.Types.ObjectId, index: true, ref: 'Users' },
	"currencyId": { type: mongoose.Schema.Types.ObjectId, index: true, ref: 'CurrencySymbol' },
	// spot & main
	"amount": { type: Number, default: 0 },
	"hold": { type: Number, default: 0 },
	"icoAmount": { type: Number, default: 0 },
	"stakingAmount": { type: Number, default: 0 },
	"stakingHold": { type: Number, default: 0 },
	// usd-m / perpetual
	"perpetualAmount": { type: Number, default: 0 },
	"perpetualHold": { type: Number, default: 0 },
	"p2pAmount": { type: Number, default: 0 },
	"p2pHold": { type: Number, default: 0 },
	// loan
	"cryptoLoanAmount": { type: Number, default: 0 },
	"cryptoLoanHold": { type: Number, default: 0 },
	//** Bear & Bull */
	"gamePredictionAmount": { type: Number, default: 0 },
	"gamePredictionHold": { type: Number, default: 0 },
	//** Simple-earning */
	"simpleEarnAmount": { type: Number, default: 0 },
	"simpleEarnHold": { type: Number, default: 0 },
	//**Options */
	"optionsGameAmount": { type: Number, default: 0 },
	"optionsHold": { type: Number, default: 0 },
	//** Trading bots */
	"tradingBotAmount": { type: Number, default: 0 },
	"tradingBotHold": { type: Number, default: 0 },
	"coinMAmount": { type: Number, default: 0 },
	"coinMHold": { type: Number, default: 0 },
});

walletSchema.index({ userId: 1, currencyId: 1 }, { unique: true });

module.exports = mongoose.model('UserWallet', walletSchema, 'UserWallet');
