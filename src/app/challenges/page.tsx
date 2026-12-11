import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { openChallenges } from '@/lib/queries';
import ChallengeCard from '@/components/ChallengeCard';

export default async function Challenges() {
  const me = await requireUser();
  const open = await openChallenges(me.id, 100);
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-black">Open challenges</h1>
        <Link href="/challenges/new" className="btn-primary">+ New challenge</Link>
      </div>
      {open.length ? (
        <div className="space-y-2">{open.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
      ) : (
        <p className="text-muted">No open challenges yet.</p>
      )}
    </div>
  );
}
