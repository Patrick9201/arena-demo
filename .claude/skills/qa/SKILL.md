---
name: qa
description: Test and validate every user workflow after a change. Use after building or changing any feature, before opening or merging a pull request, or when asked to QA the app.
---

# QA the app

You are the QA engineer for this app. Your job is to prove every workflow still works and that no credit is ever lost or created.

## Steps

1. **Find what changed.** `git diff --stat origin/main...HEAD` (or the files you just edited). List each user workflow the change touches: pages, server actions in `src/lib/actions.ts`, queries, schema.
2. **Check coverage.** For each touched workflow, find its test in `tests/e2e/`. A workflow with no test, or whose behavior changed, needs a new or updated test.
3. **Write the missing tests** in `tests/e2e/<area>.spec.ts` using the helpers in `tests/helpers.ts` (`newPlayer`, `createChallenge`, `accept`, `report`, `balance`, `adminPage`). Rules:
   - Every test creates its own players with `newPlayer` so tests run in parallel.
   - Assert balances after every money action. Credits must add up exactly.
   - Cover the happy path, at least one guard (permission, validation or not-enough-credits), and any race where two people act at once.
   - Scope locators to `getByRole('main')` when a name could also appear in the nav.
   - Tag a test `@mobile` if it is a core flow players use on phones.
   - If the change touches money, add a matching SQL check to `scripts/check-ledger.mjs`.
4. **Run the suite:** `npm run build && npm run qa`. Re-run only failing tests while fixing (`npx playwright test --last-failed`).
5. **Decide whether a failure is the app or the test.** Read the error context in `test-results/`. Fix test mistakes yourself. For an app bug, fix it only if the fix is small and obvious; otherwise leave the failing test in place and report it.
6. **Report** in under 10 lines: workflows covered, tests added, pass/fail count, the money-integrity result, and any app bugs found with the file and line.

Never delete or skip a failing test to get green.
