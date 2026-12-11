import type { Metadata } from 'next';
import Link from 'next/link';
import PolicyPage from '@/components/PolicyPage';
import { APP_NAME, SUPPORT_EMAIL } from '@/lib/config';

export const metadata: Metadata = { title: `Fair Play and Code of Conduct – ${APP_NAME}` };

export default function FairPlay() {
  return (
    <PolicyPage title="Fair Play and Code of Conduct">
      <p>{APP_NAME} only works if every result is real. Play to win, report honestly, and treat opponents like people you&apos;d run it back with.</p>

      <h2>Play fair</h2>
      <ul>
        <li>Play the match yourself, on your own account. No account sharing, boosting or ringers.</li>
        <li>No cheats, mods, macros, aimbots, lag switches, exploits or anything that breaks the game&apos;s own rules.</li>
        <li>No match-fixing, throwing, or agreeing results in advance.</li>
        <li>One {APP_NAME} account per person. Extra accounts used to farm credits or invite rewards will be closed.</li>
        <li>Agree the game, mode and rules in the challenge before you play. What&apos;s written there is what counts.</li>
      </ul>

      <h2>Report honestly</h2>
      <ul>
        <li>Report the real result as soon as the match ends. If you lost, tap &quot;I lost&quot;: it settles instantly and builds your reputation.</li>
        <li>Upload a clear screenshot of the final scoreboard as proof, especially if you think your opponent may disagree.</li>
        <li>Never edit, crop out or fake a screenshot. Faked proof is an automatic ban.</li>
      </ul>

      <h2>Respect</h2>
      <ul>
        <li>No harassment, threats, hate speech, slurs or sexual content, in bios, challenge rules or anywhere you represent {APP_NAME}.</li>
        <li>No doxxing or sharing anyone&apos;s personal information.</li>
        <li>No spam, scams, or offers to trade credits for money or items. Credits have no cash value.</li>
        <li>Trash talk is fine. Personal attacks are not.</li>
      </ul>

      <h2>What happens if you break the rules</h2>
      <p>Depending on how serious it is and whether it&apos;s happened before, moderators may:</p>
      <ul>
        <li>Give a warning.</li>
        <li>Void a match or award it to the other player.</li>
        <li>Remove credits gained by breaking the rules.</li>
        <li>Suspend or permanently ban the account, and any linked accounts.</li>
      </ul>

      <h2>Report a problem</h2>
      <p>
        For a match result, use the dispute process on the match page (see the <Link href="/dispute-rules" className="text-brand">dispute rules</Link>).
        For anything else, such as cheating, abuse or a suspicious account, email {SUPPORT_EMAIL} with the gamertag and,
        if you have it, the match link and screenshots.
      </p>
    </PolicyPage>
  );
}
