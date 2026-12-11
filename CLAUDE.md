@AGENTS.md

# Project rules

- This is a play-credit demo. No real money, payments or cash-out features without the owner's explicit approval.
- All credit movements go through a transaction in `src/lib/actions.ts` and write a `ledger` row. Never edit `users.balance` without a matching ledger entry.
- After any change to a user workflow, run the `qa` agent (or `/qa`). A change is done only when `npm run qa` passes, including the money-integrity check.
- Local test setup: Postgres with `DATABASE_URL` in `.env.local`, then `npm run migrate && npm run build && npm run qa`. Set `PW_CHROME` to a local Chrome path if Playwright's browser isn't installed.
