import { connection } from 'next/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { followList, getProfile } from '@/lib/queries';

export default async function FollowListPage({ params }: { params: Promise<{ username: string; list: string }> }) {
  await connection();
  const { username, list } = await params;
  if (list !== 'followers' && list !== 'following') notFound();
  const p = await getProfile(decodeURIComponent(username));
  if (!p) notFound();
  const people = await followList(p.id, list);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-black">
        <Link href={`/u/${encodeURIComponent(p.username)}`} className="hover:text-brand">{p.username}</Link>
        <span className="text-muted"> · {list}</span>
      </h1>
      {people.length === 0 && <p className="text-muted">Nobody yet.</p>}
      <div className="space-y-2">
        {people.map((u) => (
          <Link key={u.username} href={`/u/${encodeURIComponent(u.username)}`} className="card block font-semibold hover:border-brand/60">{u.username}</Link>
        ))}
      </div>
    </div>
  );
}
