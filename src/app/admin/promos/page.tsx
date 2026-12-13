import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { createPromo } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';

type Promo = { code: string; credits: number; max_uses: number; uses: number; expires_at: Date | null };

/** Promo codes: free play credits, once per player. Share as /wallet?promo=CODE. */
export default async function AdminPromos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const rows = await sql<Promo[]>`select code, credits, max_uses, uses, expires_at from promo_codes order by created_at desc`;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Promo codes</h1>
      <p className="text-sm text-muted">Each player can use a code once. Share it as a link: /wallet?promo=CODE. Play credits only, no cash value.</p>
      <ErrorBanner error={error} />
      <form action={createPromo} className="card grid gap-3 sm:grid-cols-5 sm:items-end">
        <div className="sm:col-span-2"><label className="label" htmlFor="pcode">Code</label><input className="input uppercase" id="pcode" name="code" required maxLength={20} placeholder="RUNITBACK" /></div>
        <div><label className="label" htmlFor="credits">Credits</label><input className="input" id="credits" name="credits" type="number" min={1} max={1000} defaultValue={250} required /></div>
        <div><label className="label" htmlFor="max_uses">Max uses</label><input className="input" id="max_uses" name="max_uses" type="number" min={1} defaultValue={100} required /></div>
        <div><label className="label" htmlFor="days">Days (0 = no end)</label><input className="input" id="days" name="days" type="number" min={0} max={365} defaultValue={7} /></div>
        <button className="btn-primary sm:col-span-5">Create code</button>
      </form>
      <table className="w-full rounded-xl border border-line bg-panel text-sm">
        <thead className="text-left text-muted"><tr><th className="px-3 py-2">Code</th><th className="px-3 py-2">Credits</th><th className="px-3 py-2">Used</th><th className="px-3 py-2">Ends</th></tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map((p) => (
            <tr key={p.code}>
              <td className="px-3 py-2 font-mono font-semibold">{p.code}</td>
              <td className="px-3 py-2">{p.credits}</td>
              <td className="px-3 py-2">{p.uses} / {p.max_uses}</td>
              <td className="px-3 py-2 text-muted">{p.expires_at ? new Date(p.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No end'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
