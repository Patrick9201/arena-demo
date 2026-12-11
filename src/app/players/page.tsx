import Link from 'next/link';
import { searchUsers } from '@/lib/queries';

export default async function Players({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 40) : '';
  const users = await searchUsers(q);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-black">Find players</h1>
      <form className="mb-4 flex gap-2">
        <input className="input" name="q" defaultValue={q} placeholder="Search gamertags" />
        <button className="btn-primary">Search</button>
      </form>
      <div className="space-y-2">
        {users.map((u) => (
          <Link key={u.username} href={`/u/${encodeURIComponent(u.username)}`} className="card block font-semibold hover:border-brand/60">{u.username}</Link>
        ))}
      </div>
    </div>
  );
}
