import type { Metadata } from 'next';
import Link from 'next/link';
import PolicyPage from '@/components/PolicyPage';
import { APP_NAME, SUPPORT_EMAIL } from '@/lib/config';

export const metadata: Metadata = { title: `Dispute rules – ${APP_NAME}` };

export default function DisputeRules() {
  return (
    <PolicyPage title="Dispute rules">
      <h2>How results are settled</h2>
      <ul>
        <li>After the match, both players report &quot;I won&quot; or &quot;I lost&quot; on the match page.</li>
        <li>If either player reports &quot;I lost&quot;, the match settles right away for the other player.</li>
        <li>If both players report the same winner, the match settles.</li>
        <li>If both players say they won, the match becomes <b>disputed</b> and both entries stay held until a moderator decides.</li>
      </ul>

      <h2>What to do in a dispute</h2>
      <ul>
        <li>Upload up to 3 screenshots of the final scoreboard or result screen on the match page. Show both gamertags and the score.</li>
        <li>Proof can be added while the result is open or disputed. After a decision, new proof isn&apos;t accepted.</li>
        <li>Video clips (for example an Xbox capture link) can be emailed to {SUPPORT_EMAIL} with the match link.</li>
      </ul>

      <h2>How moderators decide</h2>
      <ul>
        <li>Moderators review the challenge rules, both players&apos; proof, and each player&apos;s history.</li>
        <li>Clear proof wins. A screenshot that shows the final result beats a claim without one.</li>
        <li>Rules written in the challenge come first. If the rules don&apos;t cover it, the game&apos;s own default rules apply.</li>
        <li>A player who quits, disconnects on purpose or doesn&apos;t show up loses the match, unless the challenge rules say otherwise.</li>
        <li>If nobody can show who won, the match is <b>voided</b> and both entries are returned.</li>
        <li>We may use automated tools, including AI, to help read screenshots, but a person makes the final call.</li>
        <li>We aim to decide within 48 hours.</li>
      </ul>

      <h2>Outcomes</h2>
      <ul>
        <li><b>Win awarded:</b> the winner gets both entries minus the demo fee, the same as a normal settle.</li>
        <li><b>Void:</b> both players get their entry back.</li>
        <li>Faked proof, or a false &quot;I won&quot; report, can lead to penalties under the <Link href="/fair-play" className="text-brand">Fair Play rules</Link>.</li>
      </ul>

      <h2>Appeals</h2>
      <p>
        If you think a decision was wrong, email {SUPPORT_EMAIL} within 7 days with the match link and any new evidence.
        A different moderator will review it when possible. The appeal decision is final for the {APP_NAME} demo.
      </p>
    </PolicyPage>
  );
}
