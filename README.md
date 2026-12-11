# Rematchr (demo)

A play-credit demo of the console challenge platform: accounts, profiles, follows, challenges with escrow,
result reporting, disputes, wallet history, leaderboard and referral invites. **No real money.** Credits have no cash value.

## Run it for free (about 15 minutes)

You need two free accounts: a Postgres database (Neon or Supabase) and Vercel for hosting.

1. **Database.** Create a free project at [neon.tech](https://neon.tech) (or [supabase.com](https://supabase.com)).
   Copy the connection string (it starts with `postgres://` or `postgresql://`). On Supabase use the
   "Transaction pooler" string.
2. **Create the tables** (optional: every Vercel build does this automatically). On your computer, with Node.js 22+ installed, in this folder:
   ```bash
   npm install
   DATABASE_URL="<your connection string>" npm run migrate
   ```
3. **Put the code on GitHub** (a private repo is fine).
4. **Deploy.** At [vercel.com](https://vercel.com), "Add New Project", pick the repo, and add these environment variables:
   - `DATABASE_URL` = your connection string
   - `ADMIN_USERNAMES` = your gamertag (you'll be able to resolve disputes at `/admin`)
   - `NEXT_PUBLIC_APP_NAME` = the product name (optional, defaults to "Rematchr")
   - `ANTHROPIC_API_KEY` = optional, turns on AI winner suggestions for disputes (key from console.anthropic.com)
5. Open the Vercel URL, sign up with your gamertag first, then send friends your invite link from the "Invite friends" page.

## Run it on your computer

```bash
npm install
cp .env.example .env.local   # then edit DATABASE_URL
npm run migrate
npm run dev                  # http://localhost:3000
```

## How it works

- Sign up gives 1,000 credits. Stakes are 1 to 500 credits.
- Creating a challenge locks your stake. Accepting locks the opponent's stake.
- Each player reports "I won" or "I lost". "I lost" settles immediately. Two matching reports settle;
  two "I won" reports go to the admin dispute queue, where the admin picks the winner or voids and refunds.
- Players can attach up to 3 scoreboard screenshots per match as proof. Only the two players and admins
  can see them, and admins see them on the dispute card. See `docs/result-verification.md` for the plan
  to verify results automatically.
- If `ANTHROPIC_API_KEY` is set, Claude Haiku reads the screenshots as soon as a match is disputed (and again
  when new proof arrives) and shows the admin a suggested winner with its reason. It never moves credits;
  the admin still decides. Cost is roughly $0.0002 per screenshot. Tests use a fake Claude server, so CI
  never calls the real API.
- **Sign in with Xbox (optional).** Players can verify their gamertag in Settings. Verified players get a badge
  on their profile and matches, and can log in with Xbox. One Xbox account per player. Off until
  `XBOX_CLIENT_ID` is set. Setup:
  1. In the [Azure portal](https://portal.azure.com) go to App registrations, New registration, choose
     "Personal Microsoft accounts only", and add a Web redirect URI of `https://<your site>/xbox/callback`.
  2. Under Certificates & secrets, create a client secret.
  3. In Vercel set `XBOX_CLIENT_ID`, `XBOX_CLIENT_SECRET` and `APP_URL` (your site's address), then redeploy.
  Microsoft says Xbox sign-in for third-party apps is meant for approved partners. If Microsoft rejects
  the app's `XboxLive.signin` request, OpenXBL (xbl.io) offers an approved "Sign in with Xbox" flow that
  can replace `src/lib/xbox.ts`.
- Winner gets the pot minus a 10% fee (simulated, to show the economics).
- A friend who signs up with your link follows you (and you them). When they finish their first match,
  you both get 100 credits.
- Wins and losses are always public. Credit amounts are private unless the player turns them on in settings.
- Every credit movement is in the `ledger` table.
- `/waitlist` is the public Rematchr landing page with an early-access waitlist (email, gamertag, state,
  favorite games). Each signup gets a share link (`/waitlist?r=code`); every friend who joins with it moves
  them up 5 spots. Admins see the list and download a CSV at `/admin/waitlist`. The waitlist is separate
  from demo accounts and never touches credits.

Settings live in `src/lib/config.ts` (credits, fee, games list, max stake).

## Automated QA

Three layers, cheapest first:

| Layer | What it does | When it runs | Cost |
| --- | --- | --- | --- |
| Test suite (`npm run qa`) | 29+ browser tests on desktop and phone sizes: accounts, follows, privacy, challenges, cancels, guards, a two-player race, disputes, admin, referrals, proof screenshots, AI winner suggestions, waitlist, Xbox sign-in. Then the money-integrity checker. | Every push and pull request (`.github/workflows/qa.yml`) | Free |
| Money-integrity checker (`npm run qa:ledger`) | 9 SQL checks that every balance equals its ledger and every pot pays out to the credit | After every test run, and nightly against production | Free |
| Live check | Crawls every page and link on the live site, fails on any crash, slow hang or error; checks the production ledger if `PROD_DATABASE_URL` is set | Every 6 hours, and on demand from the Actions tab | Free |
| Claude QA agent | Reads a pull request, writes tests for new or changed workflows, runs everything, pushes the tests | Only when you add the `qa-agent` label to a PR (uses Haiku, max 30 turns) | API tokens; needs `ANTHROPIC_API_KEY` secret and the Claude GitHub App |

In Claude Code, the `qa` agent (`.claude/agents/qa.md`) and `/qa` skill do the same thing locally, and `CLAUDE.md` tells Claude to run it after every feature change.
