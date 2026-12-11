import type { Metadata } from 'next';
import Link from 'next/link';
import PolicyPage from '@/components/PolicyPage';
import { APP_NAME, MAX_STAKE, RAKE_PERCENT, SIGNUP_CREDITS, SUPPORT_EMAIL } from '@/lib/config';

export const metadata: Metadata = { title: `Terms of Service – ${APP_NAME}` };

export default function Terms() {
  return (
    <PolicyPage title="Terms of Service">
      <p>
        These terms are an agreement between you and {APP_NAME} (&quot;we&quot;, &quot;us&quot;) for using this demo. By creating
        an account you agree to them. If you don&apos;t agree, don&apos;t use the service.
      </p>

      <h2>1. What this demo is</h2>
      <p>
        {APP_NAME} lets players challenge each other to skill-based console matches and track results using <b>play
        credits</b>. Play credits are not money. They cannot be bought, sold, transferred outside the app, exchanged for
        cash, prizes or anything of value, or withdrawn. We may change, reset or remove credit balances at any time,
        for example when the demo ends or the database is reset.
      </p>

      <h2>2. Who can use it</h2>
      <ul>
        <li>You must be 18 or older.</li>
        <li>You must be located in the United States.</li>
        <li>One account per person. Don&apos;t share, sell or transfer your account.</li>
        <li>You are responsible for keeping your password safe and for everything done from your account.</li>
      </ul>

      <h2>3. Challenges and credits</h2>
      <ul>
        <li>New accounts get {SIGNUP_CREDITS.toLocaleString()} free credits. Invite rewards are paid as described on the invite page.</li>
        <li>When you create or accept a challenge, your entry (up to {MAX_STAKE} credits) is held until the match is settled or cancelled.</li>
        <li>The winner receives both entries minus a {RAKE_PERCENT}% demo fee, which is removed from play.</li>
        <li>Results are settled by the players&apos; reports, or by a moderator under the <Link href="/dispute-rules" className="text-brand">dispute rules</Link>.</li>
        <li>Every credit movement is recorded in your wallet history.</li>
      </ul>

      <h2>4. Playing fair</h2>
      <p>
        You agree to follow the <Link href="/fair-play" className="text-brand">Fair Play and Code of Conduct</Link>.
        Cheating, match-fixing, multiple accounts, harassment or false reports can lead to lost credits, voided matches
        and a ban.
      </p>

      <h2>5. Your content</h2>
      <p>
        You own what you post (bio, challenge rules, proof screenshots). You give us permission to store and display it
        to run the service, including showing proof to your opponent and to moderators. Don&apos;t upload anything you
        don&apos;t have the right to share, or anything illegal, hateful or sexual.
      </p>

      <h2>6. Games and platforms</h2>
      <p>
        {APP_NAME} is not affiliated with, endorsed or sponsored by Microsoft, Xbox, or any game publisher. Game names
        belong to their owners. You must follow each game&apos;s and platform&apos;s own terms when you play.
      </p>

      <h2>7. Suspension and closing your account</h2>
      <p>
        We may suspend or close accounts that break these terms. You can ask us to close your account at any time by
        emailing {SUPPORT_EMAIL}.
      </p>

      <h2>8. No warranty, limited liability</h2>
      <p>
        This is an early demo and is provided &quot;as is&quot;, without warranties of any kind. It may have bugs, go offline or
        lose data. To the extent the law allows, we are not liable for any indirect or consequential loss, and since the
        service is free and credits have no value, our total liability to you is zero dollars.
      </p>

      <h2>9. Changes</h2>
      <p>
        We may update these terms. We&apos;ll change the date at the top, and if a change is significant we&apos;ll tell you in
        the app. Using the demo after a change means you accept it.
      </p>

      <h2>10. Contact</h2>
      <p>Email {SUPPORT_EMAIL}.</p>
    </PolicyPage>
  );
}
