# Arena (demo)

A play-credit demo of the console challenge platform: accounts, profiles, follows, challenges with escrow,
result reporting, disputes, wallet history, leaderboard and referral invites. **No real money.** Credits have no cash value.

## Run it for free (about 15 minutes)

You need two free accounts: a Postgres database (Neon or Supabase) and Vercel for hosting.

1. **Database.** Create a free project at [neon.tech](https://neon.tech) (or [supabase.com](https://supabase.com)).
   Copy the connection string (it starts with `postgres://` or `postgresql://`). On Supabase use the
   "Transaction pooler" string.
2. **Create the tables.** On your computer, with Node.js 22+ installed, in this folder:
   ```bash
   npm install
   DATABASE_URL="<your connection string>" npm run migrate
   ```
3. **Put the code on GitHub** (a private repo is fine).
4. **Deploy.** At [vercel.com](https://vercel.com), "Add New Project", pick the repo, and add these environment variables:
   - `DATABASE_URL` = your connection string
   - `ADMIN_USERNAMES` = your gamertag (you'll be able to resolve disputes at `/admin`)
   - `NEXT_PUBLIC_APP_NAME` = the product name (optional, defaults to "Arena")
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
- Winner gets the pot minus a 10% fee (simulated, to show the economics).
- A friend who signs up with your link follows you (and you them). When they finish their first match,
  you both get 100 credits.
- Wins and losses are always public. Credit amounts are private unless the player turns them on in settings.
- Every credit movement is in the `ledger` table.

Settings live in `src/lib/config.ts` (credits, fee, games list, max stake).
