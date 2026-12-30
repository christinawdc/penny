# FinTwin 2.0 · PostgreSQL edition

This edition retains the original FinTwin screens, calculations, forecasting and scenario engine. It uses PostgreSQL for accounts, encrypted financial documents, sessions and history. No SQLite fallback. Finny 4 runs separately on port 8000. FinTwin uses port 8001.

## Windows 10 or 11, x64

1. Extract the whole ZIP into a new folder, for example D:\FinTwin.
2. Double-click **Start-FinTwin.cmd**. In VS Code you can instead open that folder and run `.\Start-FinTwin.cmd` in PowerShell.
3. Stay online during initial setup. The launcher downloads a private Python 3.13 runtime, the application libraries and PostgreSQL 18. It creates the database, generates local credentials and opens [FinTwin](http://127.0.0.1:8001). You do not need Docker, a separate Python installation, Node.js or pgAdmin.
4. Keep the terminal open while using the site. Press Ctrl+C there to stop. If prompted to terminate the batch job after shutdown, answer Y. Use the same launcher next time. The installed runtime works offline for normal use. Online assistant features still need internet.

**First run** uses Windows PowerShell, NuGet (Python 3.13.17), PyPI (windows.lock) and the npm registry (@embedded-postgres/windows-x64 18.7.0-beta.19). Downloads are checked against pinned SHA-256 hashes. This installs files for the current Windows user only. No separate Windows service is created. If the download is interrupted, reconnect and rerun the launcher. If port 8001 is busy, close the other FinTwin copy first. PostgreSQL listens locally on 55435.

**Data** lives in `%LOCALAPPDATA%\FinTwin2PG` under your Windows account. Keep this folder private. For a full backup stop FinTwin with Ctrl+C, wait for the database to stop and copy that entire folder to protected storage. Keep the database and encryption keys together. The automatic logical snapshot in local-data captures the first successful backup each UTC day and can be older than your latest changes.

**Previous versions** keep their own data. This package starts with a separate database. Do not delete your previous installation or its database. For an earlier FinTwin 2.0 encrypted backup, keep its matching master.key and use the restore instructions in DESIGN.md with a separate empty database. For Finny 4 follow the JSON steps below.

## Mac without Docker

Install [Homebrew](https://brew.sh) first. From the extracted FinTwin folder run `bash Start-Mac.sh`. This installs missing Python 3.12 and PostgreSQL 18 packages, creates an isolated database on loopback port 55435, then starts the app. Keep Terminal open. Control+C stops the app and local database. Keep ~/Library/Application Support/FinTwin2PG private and backed up.

## Bring in Finny 4

1. In Finny 4 sign in, open Privacy centre and choose Export JSON. Keep the file private. For a demo use demos/Finny4-demo.json instead. This fictional seven-month profile has 56 ledger entries, two accounts and two goals.
2. In FinTwin choose Create account. Use a new personal account for each import. Leave all opening amounts at zero. Explore demo still opens the original FinTwin example.
3. Open Transactions → Import Finny 4 JSON. Choose the export, check counts and confirm. A successful import is saved once. A nonempty target or invalid plan is rejected without a partial write.
4. Review Profile and Goals. Set age, stage, income sources, risk and monthly savings floor yourself. Check principal payment because Finny EMI may include interest. Refresh to confirm persistence.

This is a one-time copy. No passwords, permissions, trained models or simulation history move across. FinTwin combines opening account values in cash and replays income and expenses once. Internal transfers between accounts have no effect on combined cash. Assets map to investments. Unknown debt and EMI default to zero. Goals use month-end deadlines and list order for priority. FinTwin allocates contributions using its existing logic. Download original Finny plan under Transactions retrieves the validated financial input including accounts, transfers, reserve, spending limit and goal payments. This file excludes simulation history and disables assistant consent. It reflects the import, not subsequent edits. Emergency savings are distinct from the monthly savings floor.

For CSV demonstrations enable statement processing under Privacy, then use Transactions → Import PDF or CSV. The student, freelancer and salaried files are separate fictional examples. Use one per new account. Review the rows before saving.

## Alternative PostgreSQL server and tests

For an existing PostgreSQL installation create a dedicated empty database owned by an application role. Set DATABASE_URL in your terminal to its PostgreSQL connection URI, e.g. postgresql://USER:PASSWORD@127.0.0.1:5432/fintwin. Use a distinct DATA_DIR for each database, retain its master.key and keep credentials private. Then run `py -3.12 run.py --chrome` on Windows or `python3.12 run.py --chrome` on macOS/Linux. F5 also uses this native route. Do not run both routes at once.

The backend suite and Chromium registration, JSON import and refresh were tested on Linux with PostgreSQL 16.2. The local launcher initialization, first registration, import and restart were also exercised on Linux. The Windows and Mac launchers target PostgreSQL 18 and have not been run on those platforms. For tests install requirements.txt in a Python 3.12 virtual environment, set TEST_DATABASE_URL to a disposable empty PostgreSQL database and run `python -m unittest -v`. Never use a real account database for tests.

## Five-minute presentation

1. Choose Explore demo for a synthetic twelve-month example. Select the health information icon to explain the score. Switch the cash-flow chart between 3, 6 and 12 months.
2. Add a ₹500 Food expense. Check savings, the updated budget and Digital twin snapshots. In Goals change a priority or deadline to see how limited capacity affects other goals.
3. Open Forecast. Show the mean absolute error, root mean squared error and signed contributions. Select another month. A new account with fewer than six months uses the fallback.
4. In Scenario Studio run the defaults. Compare current spending, a ₹3,000 monthly cut and a purchase with ₹20,000 down and ₹1,00,000 borrowed. Change the horizon to 120 months. Inspect cash, debt, goal funding dates, score and the explanation for each ranking. Submit feedback. In Decision history select two checkboxes or open a record to replay the original inputs.
5. In Privacy enable local PDF and CSV processing. Open Transactions → Import PDF or CSV and choose sample.pdf. Check the three entries before saving. Try a repeat import for the duplicate warning. Under Privacy toggle assistant access and ask “How much can I save?” in Assistant.
6. For a clean profile select Sign in → Create account. On mobile use the sidebar sign-out icon or Privacy. Update the suggested profile defaults and opening balances, then add dated salary and expenses. Give goals distinct names and future dates.

## Data conventions

- Opening balances precede every ledger entry. Income and Expense are flows. Monthly savings means income minus expenses and principal repayments. Savings is an external cash adjustment, not another way to record the same surplus. Investment moves cash to holdings, Withdrawal moves it back. Loan raises both cash and debt. Repayment is principal only. Split existing EMIs into interest expense and principal. The profile payment is the projected principal payment, not an automatic ledger entry.
- The digital twin rebuilds balances chronologically. A goal's saved amount earmarks cash without deducting it twice. Update earmarks manually. Projected dates use monthly contributions and month-level deadlines. Amounts already earmarked can exceed cash, in which case an alert appears.
- Import accepts unlocked text PDFs up to 10 MiB. For best results use one row per line such as “03/01/2026 Zomato 350.00 DR”. Dates must start the row. Supported dates include DD/MM/YYYY and YYYY-MM-DD. Classification uses keywords, not a trained bank classifier. Date-less lines are skipped. Scans, complex tables, encrypted files, multiline descriptions, multiple balances and differing debit/credit conventions may fail or require edits. Review amounts, types and the number of entries. The original PDF is not retained. Repeated dates, types and amounts require confirmation.
- Use sample.csv as a template for UTF-8 imports. Columns are Date, Description, Category, Type and Amount. Use YYYY-MM-DD, a supported transaction type and a positive amount. Limit each file to 1,000 transactions. Export CSV downloads filtered transactions. Export projection CSV downloads the simulated monthly paths. Downloads contain readable financial data and should be kept private.
- Historical month bins include zeros for missing months. The forecast uses up to twelve months, excluding a partial current month when earlier entries exist. Long horizons magnify errors. Check assumptions against real data before drawing conclusions.

## Optional OpenAI mode

Set OPENAI_API_KEY in the backend process environment before starting it. OPENAI_MODEL optionally overrides gpt-4o-mini. Keep credentials out of source and screenshots. Under Privacy permit external questions, then check online mode in Assistant. Separate consent allows four aggregate metrics to accompany the question. Raw transactions and the stored profile are excluded. Basic redaction cannot recognize every identifier in free text. Never enter identifying information. External usage can incur charges. The local fallback answers common prompts with rules. Each online request is independent. No chat transcript is persisted.

## Development

The site runs from dist. To modify the frontend install Node.js 24 and use a second terminal in FinTwin.

~~~powershell
npm ci
npm run dev
~~~

Open the Vite URL while FastAPI runs on port 8001. Vite proxies /api. Run npm run build after edits to update dist. For backend edits restart Python. Swagger API documentation is at [local docs](http://127.0.0.1:8001/docs).

## Sharing and deployment

The default address is local to the machine running FinTwin. Different copies of the folder have separate data. To offer a shared site, host one server with persistent storage, a managed database, private key management and a domain with TLS. Never distribute the running server's data folder with the source code. The packaged Caddyfile is a reverse proxy example for a server with Caddy and the app running on the same machine. Configure DOMAIN for Caddy and HTTPS_ONLY=1 in the application only when serving it over HTTPS. DISABLE_DEMO=1 hides and blocks demo creation. DISABLE_REGISTRATION=1 closes new registration after users have joined. Keep the internal port private. The default limiter is in memory per application process. Provide a deployment-level limiter, trusted proxy configuration, monitoring, backups, identity verification and recovery before allowing public access.

