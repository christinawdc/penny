> Historical review of the original FinTwin 2.0 release. See README.md for PostgreSQL edition setup and test scope.

# FinTwin 2.0 review

This review covers the source archive, its dependencies, the Phase I requirements and practical classroom workflows. It is an engineering assessment, not an independent security or financial certification.

| Finding in version 1 | Change in this release | Verification |
| --- | --- | --- |
| First visit silently created a demo account | Login first, explicit registration, optional disposable demo and new-user guidance | Chrome workflow |
| Logout left an issued token usable | Server session records, sign-out revocation, password change and sign-out across devices | Two-account test, old cookie and password rejection |
| Existing accounts need to survive a password upgrade | Argon2id with 32 MiB, three iterations and one lane for new passwords, migration from PBKDF2 at sign-in | Synthetic older account migrated |
| Each browser loaded all charts immediately | React 19.3.1, Vite 8.4.2, Recharts 3.11.3, dynamic chart imports, immutable caching for hashed assets | Initial JS approximately 278 kB, down from 625 kB uncompressed. Charts add about 471 kB after sign-in |
| All entries rendered at once, PDF only | Fifty rows at a time, monthly filters and totals, PDF and CSV review, transaction and projection downloads | Sample imports and Chrome downloads |
| Incomplete months and unbounded trends could distort predictions | Exclude partial month when possible, compare three models via rolling validation, damp trends, show separate holdout error | Forecast unit tests and demo. Accuracy on real accounts still needs evaluation |
| A purchase could briefly overdraw cash before the first salary | Account for upfront gap, minimum cash, reserved goal funds and missed contributions | Negative initial balance regression test |
| Simulations occupied a write transaction | Compute new paths outside the write transaction, recheck the revision before saving, compress larger encrypted records | Five-path test and deterministic replay |
| Limited browser defenses | Content policy, restrictive framing and permissions, origin checks, session revocation, configurable registration and demo, local request throttling | API and browser behavior tests |

## Test evidence

- All 12 unittest cases passed separately with SQLite and PostgreSQL 16.2 on Python 3.12. The demo test with five paths and 120 months took less than 0.1 seconds on both in these single-user runs. This is not a load test.
- Google Chrome Headless Shell 159.0.8154.59 on Linux completed sign-in, registration, password change, the demo, financial edits, PDF review, forecast, comparison, feedback, history replay and CSV downloads. Login layouts checked at widths of 320, 390, 1366 and 1400 pixels. Automated axe checks found no violations on the tested login and overview screens. This is partial accessibility coverage.
- npm audit and pip-audit returned no known vulnerabilities for the checked dependency sets at review time. Re-run both as advisories change. The backend API uses FastAPI 0.168.0 and scikit-learn 1.10.0. The Starlette test adapter warns that httpx support is deprecated. The tests still pass.
- The external LLM used a mock for consent, redaction and timeout checks. There was no live billing or external transfer of user records. The full graphical Chrome binary could not start in the test sandbox. Native Windows launch, public hosting, TLS deployment, user email verification, recovery by email, 500 simultaneous users, 99% availability, 10 MB PDF deadlines and four-hour recovery have not been validated.
- Use fictitious statements. Keyword parsing may miss or misclassify bank rows. Uploaded documents are processed in a worker thread, without a hardened document sandbox. The app has no OCR. Incorrect PDF entries can be removed or edited during review.
- Sensitive fields are encrypted, while metadata, exported CSVs and in-memory values are readable. Keep the encryption key separate in deployed environments. Backups and snapshots can retain earlier data. Demo logout removes active demo records, but an expired demo may persist in storage. Financial calculations use rounded floating-point estimates and are unsuitable for bookkeeping or automated transactions.

## Further reading

- [React release history](https://react.dev/versions)
- [Vite 8 and Rolldown](https://vite.dev/blog/announcing-vite8)
- [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [Time series cross-validation](https://otexts.com/fpp3/tscv.html)
- [Chrome for Testing](https://developer.chrome.com/docs/automation-and-testing/chrome-for-testing)
