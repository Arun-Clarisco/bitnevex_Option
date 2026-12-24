# bitnevex_Option

Options Trading (the up/down prediction game, "Bear & Bull") API and socket, port 4006.
It uses the same database and the same structure as `bitnevex_api`, the common API.

## Run

```
npm install
npm start            # pm2, NODE_ENV=development
npm test             # unit tests (node --test test/)
```

`loadEnv.js` picks the env file from `NODE_ENV`, as in `bitnevex_api`, and falls back to `.env`.
Balance changes use MongoDB transactions, so the database must be a replica set.

## Settings (env file)

| Variable | Use |
|---|---|
| `JWT_TOKEN_ADMIN`, `JWT_TOKEN_CUSTOMERS` | Same values as `bitnevex_api`. The app won't start without them. |
| `CORS_ORIGINS` | Comma-separated allowed origins. If it's not set, the built-in list in `corsOrigins.js` is used. |
| `CORS_ALLOW_LOCALHOST` | `true` also allows `http://localhost:<port>`. It defaults to true except when `NODE_ENV` is production or live. |
| `TRUST_PROXY` | Express trust proxy setting, for the real client IP (rate limit, admin IP allowlist). |
| `NODE_ENV` | `local`, `staging`, `production` or `live`. Set in `.env`; it wins over the npm/pm2 value. `production`/`live` turns on HSTS. |
| `OPTIONS_GAME_CRON` | `Disable` stops the cron that closes expired and liquidated bets. |

## Balances

Bets change `optionsGameAmount` and `optionsHold` only through `helpers/optionsLedger.js`, which
posts to the shared ledger (`bitnevex_api`'s nightly ledger audit compares the wallets with it):

- **Place:** the wager moves from `optionsGameAmount` to `optionsHold` (key `options-bet:<id>:place`).
- **Settle:** the held wager is released. The fee goes to the `fees` account, the payout (stake + profit,
  the stake, or nothing) to the user, and the rest to the `optionsgame` account (key `options-bet:<id>:settle`).

## Shared with bitnevex_api

`helpers/ledger/*`, `helpers/auditTrail.js`, `helpers/subAdminRoles.js`, `constants/compliance.js`,
`middleware/security.js`, `loadEnv.js` and the models `LedgerJournal`, `LedgerEntry`, `AuditTrail`,
`AuditTrailHead`, `Admin`, `SubAdminActivityLog`, `UserWallet`, `OptionsGameBalanceUpdation` are copies of
`bitnevex_api`. `test/sharedWithApi.test.js` fails when one differs: change it in `bitnevex_api` and copy it here.

## Admin access

The admin routes need a current admin token (`securityKey`), an allowed IP, and for sub-admins the
"Options History" permission (`helpers/adminAccess.js`). Every admin request is logged.
