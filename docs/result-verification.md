# Verifying match results: research and plan

Today players self-report wins and losses, and a disagreement goes to an admin with no evidence. This note covers what can verify results automatically, what it costs, and what to build in what order. Researched December 2026.

## Short answer

No official Microsoft or publisher API gives per-match results for private 1v1 wagers across these games. So nobody in this space fully automates results: Players' Lounge and 1v1Me use self-reporting plus evidence and human review. The cheap, workable path is screenshot proof now (this PR), then an AI read of the screenshot to suggest a winner, then Xbox sign-in to tie each account to a real gamertag. Full auto-settlement is only realistic for Halo Infinite.

## What exists

### Xbox / Microsoft
- **Xbox Live services (official)** are for licensed game developers inside their own titles (GDK). A third-party site cannot read another game's match results through them.
- **OpenXBL (xbl.io)** is an unofficial wrapper over Xbox Live with user sign-in. It covers profiles, presence ("currently playing X"), achievements, friends and the user's own captures (screenshots and clips taken on the console). It gives no match scores. Useful for: proving a player owns their gamertag, checking both were playing the right game at match time, and pulling a console capture straight from Xbox, which is much harder to fake than an uploaded file. Pricing and limits need checking on xbl.io before relying on it.

### Per-game stats
| Game | Match-result API? | Notes |
|---|---|---|
| Halo Infinite | Unofficial, yes | Reverse-engineered Halo Waypoint API returns match history and per-match stats with every player. Needs a Spartan token; privacy settings can hide matches; custom-game coverage unconfirmed. Best candidate for true auto-settlement. |
| Call of Duty | No | Activision locked its stats API in 2021; trackers run on private deals. |
| Fortnite | No | Public stats sites show lifetime stats, not private match results. |
| EA SPORTS FC, Madden, NBA 2K | No | No public match API. |
| Rocket League | No | No public API; replay sites (ballchasing) are PC-only. |

### AI screenshot checking
A vision model can read a scoreboard photo: both gamertags, the score and the winner, then compare with what each player claimed. On Claude Haiku 5.5 ($0.10 per million input tokens), one screenshot is roughly 1,600 tokens, about $0.0002 per check. Even 10,000 checks a month is a couple of dollars. Weak spots: edited images and reused old screenshots, which is why it should suggest a winner to an admin rather than move credits on its own, at least at first.

### What competitors do
- **Players' Lounge:** self-report; on a dispute, pictures, video, notes, pre-game chat and each player's dispute record decide it. They tell players to record matches.
- **1v1Me:** live referees per match, ID video check before play, footage review after, geolocation and payout pattern checks.
- **PLLAY Vision AI:** B2B gameplay-footage AI that reads outcomes and holds results it can't read clearly; announced with PureWager in Oct 2026 for social wagering. Worth a sales call later; no public pricing.

## Recommended plan

1. **Screenshot proof on results (built in this PR, $0).** Players attach up to 3 scoreboard screenshots per match; only the two players and admins can see them; admins see them on the dispute card. Stored in Postgres (no new service), shrunk in the browser first.
2. **Dispute record (small, $0).** Count disputes lost per player and show it to admins and on challenges; ban repeat false claimers. This is Players' Lounge's main deterrent.
3. **AI read on disputes (cents a month).** When a match is disputed, send the screenshots to Haiku 5.5, extract gamertags and score, and pre-fill "Likely winner: X (reason)" for the admin. Later, auto-settle when both screenshots agree with high confidence and the loser does not object within a time window.
4. **Sign in with Xbox (via OpenXBL).** Proves gamertag ownership, blocks impersonation, and lets players attach a console capture straight from Xbox instead of an upload.
5. **Halo auto-settle.** For Halo only, look up the match through the Halo API and settle with no reporting at all.

Before real money: video evidence for high stakes, and a written dispute policy.

## Sources
- Players' Lounge, dispute evidence: https://www.slimfaq.com/players-lounge-inc/3434-disputes-no-shows-other-match-issues/14581-what-kind-of-evidence-do-you-accept-for-disputes
- Players' Lounge, how disputes are decided: https://www.slimfaq.com/players-lounge-inc/3434-disputes-no-shows-other-match-issues/14580-how-do-disputes-work-how-is-a-winner-determined
- 1v1Me, match integrity: https://intercom.help/1v1me-fcd437bc0275/en/articles/10751341-match-integrity-101
- PLLAY and PureWager AI-verified results: https://g3newswire.com/pllay-and-purewager-bring-ai-verified-results-to-social-wagering/
- Halo Infinite match stats API: https://den.dev/blog/halo-api-match-stats/
- Call of Duty API lockdown: https://www.charlieintel.com/news/call-of-duty-api-changes-kill-third-party-statistic-tracking-websites-and-services-52576/
- OpenXBL: https://github.com/OpenXBL and https://xbl.io
- Xbox Live captures download: https://den.dev/blog/xbox-live-download-captures/
