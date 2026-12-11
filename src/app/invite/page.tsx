import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import CopyLink from '@/components/CopyLink';
import { APP_NAME, REFERRAL_CREDITS, REFERRAL_MIN_MATCHES, REFERRAL_MIN_OPPONENTS, REFERRAL_MIN_STAKE } from '@/lib/config';

export default async function Invite() {
  const me = await requireUser();
  const path = `/signup?ref=${encodeURIComponent(me.username)}`;
  const queue = `/q/${encodeURIComponent(me.username)}`;
  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="text-2xl font-black">Bring your squad</h1>
      <p className="mt-2 text-muted">
        Send your link. When a friend signs up and finishes {REFERRAL_MIN_MATCHES} matches against {REFERRAL_MIN_OPPONENTS} different players, you both get {REFERRAL_CREDITS} credits,
        and you automatically follow each other.
      </p>
      <p className="mt-6 break-all rounded-lg bg-panel p-3 font-mono text-sm">{path}</p>
      <div className="mt-4"><CopyLink path={path} text={`Run it back on ${APP_NAME}. Sign up with my link:`} /></div>

      <div className="card mt-10 text-left" data-testid="streamer-queue">
        <p className="font-bold">Streaming? Open a challenge queue</p>
        <p className="mt-1 text-sm text-muted">
          Share one link and viewers line up to challenge you, in order. Play them live and the results land on your record.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={queue} className="btn-primary">Open my queue</Link>
          <CopyLink path={queue} label="Copy queue link" text={`Think you can beat me? Get in my ${APP_NAME} queue:`} />
        </div>
      </div>
    </div>
  );
}
