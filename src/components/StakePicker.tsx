'use client';
import { useState } from 'react';

const QUICK = [25, 50, 100, 250];

/** Stake input with one-tap amounts and a live "winner gets" line. */
export default function StakePicker({ max, rake, balance, initial = 50 }: { max: number; rake: number; balance: number; initial?: number }) {
  const [stake, setStake] = useState(initial);
  const valid = Number.isFinite(stake) && stake >= 1 && stake <= max;
  const payout = valid ? stake * 2 - Math.floor((stake * 2 * rake) / 100) : 0;
  return (
    <div>
      <label className="label" htmlFor="stake">Credits each</label>
      <div className="mb-2 flex flex-wrap gap-2">
        {QUICK.filter((q) => q <= max).map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setStake(q)}
            disabled={q > balance}
            aria-pressed={stake === q}
            className={`rounded-full border px-3 py-1 text-sm font-semibold transition disabled:opacity-40 ${stake === q ? 'border-brand bg-brand text-black' : 'border-line hover:border-brand/60'}`}
          >
            {q}
          </button>
        ))}
      </div>
      <input
        className="input"
        id="stake"
        name="stake"
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={Number.isFinite(stake) ? stake : ''}
        onChange={(e) => setStake(e.target.value === '' ? NaN : Math.floor(Number(e.target.value)))}
        required
      />
      <p className="mt-1 text-xs text-muted" data-testid="payout-preview">
        {valid ? <>Winner gets <b className="text-brand">{payout} cr</b> ({rake}% platform fee).</> : `Pick 1 to ${max} credits.`}
        {valid && stake > balance && <span className="text-red-300"> You only have {balance} cr.</span>}
      </p>
    </div>
  );
}
