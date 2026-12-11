import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_NAME, MAX_STAKE, RAKE_PERCENT, REFERRAL_CREDITS, REFERRAL_MIN_MATCHES, REFERRAL_MIN_OPPONENTS, REFERRAL_MIN_STAKE, SIGNUP_CREDITS, SUPPORT_EMAIL, DISCORD_URL } from '@/lib/config';

export const metadata: Metadata = { title: `Help and FAQ – ${APP_NAME}` };

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: `What is ${APP_NAME}?`, a: <>A place to challenge friends and other players to console matches, put play credits on the line, and build a win/loss record. 1v1s work today, and squad vs squad team matches are coming next.</> },
  { q: 'Is this real money?', a: <>No. This demo uses play credits only. They can&apos;t be bought, sold, withdrawn or swapped for anything of value.</> },
  { q: 'How do I get credits?', a: <>You get {SIGNUP_CREDITS.toLocaleString()} free credits when you sign up. Win matches to earn more, or <Link href="/invite" className="text-brand">invite friends</Link>: you both get {REFERRAL_CREDITS} credits once they finish {REFERRAL_MIN_MATCHES} matches of {REFERRAL_MIN_STAKE}+ credits against {REFERRAL_MIN_OPPONENTS} different players (not you).</> },
  { q: 'How does a challenge work?', a: <>Pick a game, mode and entry (up to {MAX_STAKE} credits), and either send it to a player or leave it open. Your entry is held when you create it. When someone accepts, their entry is held too. Play the match, then both report the result.</> },
  { q: 'How much does the winner get?', a: <>Both entries, minus a {RAKE_PERCENT}% demo fee. For example, two 100-credit entries pay the winner 180.</> },
  { q: 'Can I cancel a challenge?', a: <>Yes, while it&apos;s still open and nobody has accepted it. Your entry comes straight back.</> },
  { q: 'What if we both say we won?', a: <>The match is marked disputed and both entries stay held. Upload a scoreboard screenshot as proof and a moderator will decide. See the <Link href="/dispute-rules" className="text-brand">dispute rules</Link>.</> },
  { q: 'What counts as proof?', a: <>A clear screenshot of the final result screen showing both gamertags and the score. JPG, PNG or WebP, up to 3 per player per match.</> },
  { q: 'Can other people see my credits?', a: <>Not unless you choose to. Turn amounts on or off in <Link href="/settings" className="text-brand">Settings</Link>.</> },
  { q: 'Which games and consoles are supported?', a: <>Any game you and your opponent can both play. The list includes Call of Duty, Halo Infinite, EA SPORTS FC, NBA 2K, Madden NFL, Rocket League and Fortnite. {APP_NAME} isn&apos;t affiliated with Xbox or any publisher.</> },
  { q: 'Someone is cheating or abusive. What do I do?', a: <>Open your chat with them in <Link href="/messages" className="text-brand">Messages</Link> and tap <b>Report</b>, pick a reason and send it. An admin reviews every report. For cheating in a match, also email {SUPPORT_EMAIL} with the match link and any screenshots. Read the <Link href="/fair-play" className="text-brand">Fair Play rules</Link> for what&apos;s not allowed.</> },
  { q: 'How do I stop someone messaging me?', a: <>Open the chat and tap <b>Block</b>. Neither of you can message the other while the block is on, and you both stop following each other. You can unblock them from the same chat any time.</> },
  { q: 'How do I delete my account or get my data?', a: <>Email {SUPPORT_EMAIL} from any address and include your gamertag. See the <Link href="/privacy" className="text-brand">Privacy Policy</Link>.</> },
  { q: 'I forgot my password.', a: <>Password reset isn&apos;t built yet. Email {SUPPORT_EMAIL} with your gamertag and we&apos;ll help.</> },
];

export default function Help() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-black">Help and FAQ</h1>

      <section aria-labelledby="contact" className="mt-4 rounded-lg border border-line bg-panel p-4">
        <h2 id="contact" className="font-bold">Contact support</h2>
        <p className="mt-1 text-sm text-muted">
          Email <a className="font-semibold text-brand" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} support`)}`}>{SUPPORT_EMAIL}</a>.
          Include your gamertag and, for a match, the match link. We usually reply within 1–2 days.
        </p>
        <p className="mt-2 text-sm text-muted">
          Want a faster answer or someone to play? <a className="font-semibold text-brand" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Join the {APP_NAME} Discord</a> and ask in #get-help.
        </p>
      </section>

      <h2 className="mt-8 text-lg font-bold">Common questions</h2>
      <div className="mt-3 divide-y divide-line rounded-lg border border-line">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group p-4">
            <summary className="cursor-pointer font-semibold marker:text-muted">{q}</summary>
            <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-bold">Rules and policies</h2>
      <ul className="mt-2 space-y-1 text-sm">
        <li><Link href="/terms" className="text-brand">Terms of Service</Link></li>
        <li><Link href="/privacy" className="text-brand">Privacy Policy</Link></li>
        <li><Link href="/fair-play" className="text-brand">Fair Play and Code of Conduct</Link></li>
        <li><Link href="/dispute-rules" className="text-brand">Dispute rules</Link></li>
      </ul>
    </div>
  );
}
