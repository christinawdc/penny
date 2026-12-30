# Implementation and evaluation notes

## Requirements map

| Report area | Implementation | Evidence and boundary |
| --- | --- | --- |
| Accounts and data | api.py, store.py, statements.py | JWT cookie, encrypted documents, owner-scoped records, editable imports and permission checks |
| Capacity and twin | engine.py, explain.py | Current balances, monthly calendar history and timestamped snapshots |
| Planning | optimize.py, engine.py | Priority allocation, feasibility and remaining savings, category budgets and alerts |
| Prediction | forecast.py | Rolling validation, model selection, holdout errors and rule fallback |
| Simulation | engine.py | Thread pool with current plan and up to four alternatives over 1–120 months |
| Ranking and explanation | optimize.py, explain.py | Additive utility, exact grouped Shapley values, feedback |
| Assistant | api.py | Consent-gated OpenAI adapter and local rules |
| UI | src/main.jsx, src/style.css | React, Vite, Recharts, responsive navigation and forms |
| Audit | store.py | Encrypted saved inputs, versioned results, feedback and activity log |

## How to explain the mathematics

The timeline uses monthly bins. Net worth equals cash plus investments minus outstanding principal. Cash changes by net flows and transfers. The health heuristic combines four bounded contributions. Savings rate saturates at 35% for 30 points. Repayment burden reduces a 25-point allowance to zero at 50% of income. A six-month reserve earns 30 points. Debt equal to a year's income exhausts the 15-point debt allowance. With no income the income-dependent components are zero. No recorded outflows means no coverage points. These are project design choices, not validated underwriting thresholds. The debt burden indicator uses recorded principal payments as a proxy.

The optimizer solves a lexicographic allocation. After observed expenses, scheduled debt service and the user's savings floor, each goal gets the smaller of remaining funds and its required monthly contribution. This maximizes each allocation in priority order, with date breaking ties. The rest stays in savings. A funded target is complete. Coverage below 65% or a past deadline is unrealistic, partial coverage above that threshold is at risk, full coverage is achievable. Category limits use relative spending over up to four months. Spikes exceed the recent mean by 40%. Three shopping or entertainment entries can trigger a possible impulse flag. These are indicators for review.

Each series compares last observation, three-month median and ridge regression with alpha 8 and geometric trend damping of 0.9. Expanding training windows predict the next month over two to five folds. The winner minimizes validation MAE. The most recent complete month is reserved for a separate one-step holdout error before refitting on all usable data. With at least six months the band is ±1.96 times the larger of the winning validation RMSE and the absolute holdout error. Short histories use averages and ±20%. Income and expense bands combine into conservative cumulative cash envelopes. They have no calibrated coverage. Selection for one-month performance does not establish ten-year accuracy. Current partial data is excluded if other months exist.

The simulated new loan goes to the seller. EMI equals principal times monthly rate divided by one minus (one plus rate) raised to the negative term. At zero interest divide principal by term. Existing debt uses the scheduled principal payment. Monthly income and expense changes are constant offsets to forecasts. Investment balances are held flat, with no asset appreciation, inflation, taxes, resale proceeds or investment returns. Planned goal amounts remain inside cash until spent. A shortfall means negative cash or monthly flow below the chosen savings floor. A high rank can still involve a deficit.

Ranking awards up to 40 signed points for cash growth, subtracts up to 25 for remaining debt, adds one quarter of final health and subtracts the shortfall fraction times 40, 30 or 20 for low, medium or high risk tolerance. Cash and debt scale against the larger of six months of current income, absolute cash and ₹1. An upfront cost greater than available cash incurs a 150-point penalty. The scenario table reports the immediate gap and minimum cash, including the time of purchase. Acceptance adds one and rejection subtracts one for the winning plan family, bounded to ±4 applied points. Ignoring is neutral. This is a weighted utility model. It cannot price the personal value of a house or education. Compare alternatives for the same objective.

Explanation uses a small exact implementation of grouped interventional SHAP. With zero as the reference in transformed feature space, each additive term has the same marginal contribution under every feature ordering. For single-feature median, average and persistence forecasts, the feature contributes the entire predicted level. For the clipped regression output f(a,b) = max(0,a+b), the mean contribution is half of f(a,0) + f(a,b) − f(0,b). The trend receives the remainder. Explanations concern transformed factors, not raw transaction-level causal effects. There is no dependence on the shap Python package. Rounding may affect the displayed sum by a fraction of a point.

## API and persistence

FastAPI exposes /api/auth/{demo,register,login,logout}, GET /api/state, POST /api/change/{profile,tx,goals,permissions}, POST /api/pdf (raw body), POST /api/scenarios/run (empty options for a forecast), GET /api/events and /api/events/{id}, POST /api/replay/{id}, /api/feedback and /api/chat. Use the running OpenAPI schema for request types. Edits carry the current revision. A 409 means either stale data or a possible duplicate. Data changes and snapshots commit together.

The report's ten logical entities are implemented in two financial tables and a session table for this prototype. accounts stores an HMAC email lookup, salt, Argon2id digest and encrypted JSON with profile, transactions, goals, votes, permissions and revision. sessions tracks a random JWT ID, the account and expiry. It is excluded from backups. events has a random ID, owner foreign key, event type, UTC timestamp and encrypted payload. Forecasts and scenarios retain the original input data and version. Feedback updates the result and records a separate event. Budgets are derived on demand. Replay uses the installed engine with original inputs. Archive the code alongside results to reproduce an older engine after upgrades.

The local deployment uses HTTP only on loopback. A sample Caddyfile is included for TLS termination with DOMAIN and HTTPS_ONLY=1. Protect master.key separately from data and backups or supply MASTER_KEY as a persistent Fernet key via a secrets manager. Losing the key prevents recovery. Financial payloads are encrypted, but timestamps and event types are visible. Deleting a transaction does not erase historical copies. Signing out removes the server session and clears the cookie. Password changes revoke all sessions. Legacy PBKDF2 records are upgraded on successful authentication.

## Backup drill

While the server runs it checks hourly for a logical backup for the current UTC day. Files are local-data/backup-YYYY-MM-DD.json with encrypted financial payloads. They contain the first successful snapshot of that day. Keep protected off-machine copies and separately secure the matching master key. Stop the service for restoration. Select a new empty DATA_DIR and, for PostgreSQL, an empty DATABASE_URL target. Put the original master.key in the new directory or supply MASTER_KEY. Then run the virtual environment's Python with store.py and the full backup file path as its argument. It refuses nonempty account tables. Start the app with the same settings and check login, balances and history before switching over.

## Verification and remaining engineering

See AUDIT.md for test results and remaining work. The synthetic demo is for a trusted local computer. Use a separate staging environment before deployment. The document-per-user storage, historical input copies and single-process backup scheduler favor classroom use. Confirm retention, key rotation and restore objectives before relying on this system.
