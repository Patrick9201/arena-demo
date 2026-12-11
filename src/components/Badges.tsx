import { fairPlay, FAIR_PLAY_MIN_MATCHES, type Trust } from '@/lib/badges';

/** Fair Play score and Founder badge for one player. */
export default function Badges({ t }: { t: Trust }) {
  const fp = fairPlay(t);
  const tone = fp === null ? 'border-line text-muted' : fp >= 90 ? 'border-brand/50 text-brand' : fp >= 70 ? 'border-amber-400/50 text-amber-300' : 'border-red-500/50 text-red-300';
  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-1.5 align-middle">
      <span
        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone}`}
        title={fp === null
          ? `Fair Play shows after ${FAIR_PLAY_MIN_MATCHES} finished matches`
          : `${t.clean} of ${t.clean + t.overturned} reported results held up`}
        data-testid="fair-play"
      >
        {fp === null ? 'Fair Play: new' : `Fair Play ${fp}%`}
      </span>
      {t.founder_no !== null && (
        <span className="rounded-full border border-amber-300/60 bg-amber-300/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200" title={`Founder #${t.founder_no} of the first 1,000 players`} data-testid="founder">
          Founder #{t.founder_no}
        </span>
      )}
    </span>
  );
}
