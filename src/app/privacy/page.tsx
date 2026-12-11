import type { Metadata } from 'next';
import PolicyPage from '@/components/PolicyPage';
import { APP_NAME, SUPPORT_EMAIL } from '@/lib/config';

export const metadata: Metadata = { title: `Privacy Policy – ${APP_NAME}` };

export default function Privacy() {
  return (
    <PolicyPage title="Privacy Policy">
      <p>This explains what the {APP_NAME} demo collects, why, and what you can do about it. We keep it to the minimum the demo needs.</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Account:</b> your gamertag, a scrambled (hashed) version of your password, your bio, your 18+ confirmation and who invited you.</li>
        <li><b>Activity:</b> challenges you create or accept, results you report, follows, and your credit history.</li>
        <li><b>Proof screenshots</b> you upload for a match.</li>
        <li><b>A login cookie</b> that keeps you signed in. We don&apos;t use advertising or tracking cookies.</li>
        <li><b>Basic technical logs</b> kept by our hosting providers (such as IP address and browser type) for security and troubleshooting.</li>
        <li><b>Emails</b> you send to support.</li>
      </ul>
      <p>We don&apos;t ask for your real name, address, payment details or government ID in this demo.</p>

      <h2>How we use it</h2>
      <ul>
        <li>To run your account, challenges, results, leaderboards and invites.</li>
        <li>To settle disputes and enforce the Fair Play rules.</li>
        <li>To keep the service secure and fix bugs.</li>
        <li>To answer your support requests.</li>
      </ul>

      <h2>What other people see</h2>
      <p>
        Your gamertag, bio, followers, win/loss record and public challenges are visible to other players. Credit amounts on
        your profile are hidden unless you turn them on in Settings. Proof screenshots are shown to the two players in the
        match and to moderators.
      </p>

      <h2>Who we share it with</h2>
      <p>
        We don&apos;t sell your data. We use service providers to host the app and database (currently Vercel and Neon). If
        a dispute is checked with an AI tool, the match proof may be sent to that provider only to review the result. We
        may share data if the law requires it, or to protect players from fraud or abuse.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. If you ask us to delete your account, we delete or anonymise your
        data within 30 days, except records we must keep for security or legal reasons. The demo database may also be
        wiped when the demo ends.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Edit your bio and amount visibility in Settings.</li>
        <li>Ask for a copy of your data, a correction, or deletion by emailing {SUPPORT_EMAIL}.</li>
        <li>Depending on your state (for example California), you may have extra rights; email us and we&apos;ll honour them.</li>
      </ul>

      <h2>Age</h2>
      <p>The demo is for adults 18+. We don&apos;t knowingly collect data from anyone younger. If you think a minor has an account, tell us and we&apos;ll remove it.</p>

      <h2>Security</h2>
      <p>Passwords are hashed, connections use HTTPS, and only moderators can see dispute proof. No system is perfectly secure, so use a password you don&apos;t use anywhere else.</p>

      <h2>Changes and contact</h2>
      <p>We&apos;ll update the date at the top when this changes. Questions or requests: {SUPPORT_EMAIL}.</p>
    </PolicyPage>
  );
}
