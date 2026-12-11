import { requireUser } from '@/lib/auth';
import CopyLink from '@/components/CopyLink';
import { APP_NAME, REFERRAL_CREDITS } from '@/lib/config';

export default async function Invite() {
  const me = await requireUser();
  const path = `/signup?ref=${encodeURIComponent(me.username)}`;
  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="text-2xl font-black">Bring your squad</h1>
      <p className="mt-2 text-muted">
        Send your link. When a friend signs up and finishes their first match, you both get {REFERRAL_CREDITS} credits,
        and you automatically follow each other.
      </p>
      <p className="mt-6 break-all rounded-lg bg-panel p-3 font-mono text-sm">{path}</p>
      <div className="mt-4"><CopyLink path={path} text={`Run it back on ${APP_NAME}. Sign up with my link:`} /></div>
    </div>
  );
}
