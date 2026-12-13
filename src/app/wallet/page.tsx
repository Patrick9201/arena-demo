import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { ledgerFor } from '@/lib/queries';
import { redeemPromo } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';

const KIND: Record<string, string> = {
  signup_bonus: 'Welcome credits',
  referral_bonus: 'Referral reward',
  escrow: 'Entry held',
  refund: 'Entry returned',
  payout: 'Match winnings',
  promo: 'Promo code',
};

export default async function Wallet({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const added = typeof sp.added === 'string' ? Number(sp.added) : 0;
  const promo = typeof sp.promo === 'string' ? sp.promo.toUpperCase().slice(0, 20) : '';
  const rows = await ledgerFor(me.id);
  return (
    <div className="space-y-6">
      <div className="card text-center">
        <p className="text-sm text-muted">Balance</p>
        <p className="text-4xl font-black text-brand">{me.balance.toLocaleString()} cr</p>
        <p className="mt-2 text-xs text-muted">Play credits for the demo. They have no cash value.</p>
      </div>
      <ErrorBanner error={sp.error} />
      {added > 0 && <p role="status" className="card text-center font-semibold text-brand">+{added} credits added. Have fun.</p>}
      <form action={redeemPromo} className="card flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <label className="label" htmlFor="code">Promo code</label>
          <input className="input uppercase" id="code" name="code" required maxLength={20} autoComplete="off" defaultValue={promo} />
        </div>
        <button className="btn-primary">Redeem</button>
      </form>
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Transactions</h2>
        <div className="divide-y divide-line rounded-xl border border-line bg-panel">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-semibold">{KIND[r.kind] ?? r.kind}</p>
                <p className="text-xs text-muted">
                  {new Date(r.created_at).toLocaleString()}
                  {r.challenge_id && <> · <Link href={`/c/${r.challenge_id}`} className="text-brand">match</Link></>}
                </p>
              </div>
              <span className={`font-bold ${r.amount >= 0 ? 'text-brand' : 'text-red-300'}`}>{r.amount >= 0 ? '+' : ''}{r.amount}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
