import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { ledgerFor } from '@/lib/queries';

const KIND: Record<string, string> = {
  signup_bonus: 'Welcome credits',
  referral_bonus: 'Referral reward',
  escrow: 'Stake locked',
  refund: 'Stake returned',
  payout: 'Match winnings',
};

export default async function Wallet() {
  const me = await requireUser();
  const rows = await ledgerFor(me.id);
  return (
    <div className="space-y-6">
      <div className="card text-center">
        <p className="text-sm text-muted">Balance</p>
        <p className="text-4xl font-black text-brand">{me.balance.toLocaleString()} cr</p>
        <p className="mt-2 text-xs text-muted">Play credits for the demo. They have no cash value.</p>
      </div>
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
