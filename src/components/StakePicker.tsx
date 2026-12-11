'use client';
import { useState } from 'react';

const QUICK = [25, 50, 100, 250];

/** Match size, stake with one-tap amounts, and a live "winner gets" line. */
export default function StakePicker({ max, rake, balance, maxTeam = 1, initial = 50 }: { max: number; rake: number; balance: number; maxTeam?: number; initial?: number }) {
  const [stake, setStake] = useState(initial);
  const [size, setSize] = useState(1);
  const valid = Number.isFinite(stake) && stake >= 1 && stake <= max;
  const pot = stake * size * 2;
  const payout = valid ? Math.floor((pot - Math.floor((pot * rake) / 100)) / size) : 0;
  return (
    <div className="space-y-4">
    {maxTeam > 1 && (
      <div>
        <label className="label" htmlFor="team_size">Match size</label>
        <select className="input" id="team_size" name="team_size" value={size} onChange={(e) => setSize(Number(e.target.value))}>
          {Array.from({ length: maxTeam }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>{n === 1 ? '1v1' : `${n}v${n} team match`}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted">
          Team match: every player puts in the same entry and the winning team splits the prize. The opponent you name captains the other team.
        </p>
      </div>
    )}
    <div>
      <label className="label" htmlFor="stake">{size > 1 ? "Each player's entry (credits)" : 'Entry (credits)'}</label>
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
        {valid ? <>{size > 1 ? 'Each winner gets' : 'Winner gets'} <b className="text-brand">{payout} cr</b> ({rake}% platform fee).</> : `Pick 1 to ${max} credits.`}
        {valid && stake > balance && <span className="text-red-300"> You only have {balance} cr.</span>}
      </p>
    </div>
    </div>
  );
}
