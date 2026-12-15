import { DISPUTE_DECISION_HOURS } from '@/lib/config';

type Props = {
  status: string;
  disputedAt: Date | null;
  reviewedAt: Date | null;
  decisionNote: string | null;
  fallbackStart: Date | null;
};

const STEPS = ['Disputed', 'Under review', 'Decided'] as const;

/** Where a disputed match stands, when to expect a ruling, and why it went the way it did. */
export default function DisputeTimeline({ status, disputedAt, reviewedAt, decisionNote, fallbackStart }: Props) {
  const decided = status !== 'disputed';
  const stage = decided ? 2 : reviewedAt ? 1 : 0;
  const start = disputedAt ?? fallbackStart;
  const dueMs = start ? new Date(start).getTime() + DISPUTE_DECISION_HOURS * 3600_000 : null;
  const hoursLeft = dueMs ? Math.ceil((dueMs - Date.now()) / 3600_000) : null;
  return (
    <div className="card space-y-3" data-testid="dispute-timeline">
      <ol className="flex items-center gap-2 text-sm" aria-label="Dispute status">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-2" aria-current={i === stage ? 'step' : undefined}>
            <span
              className={`rounded-full px-3 py-1 font-semibold ${i === stage ? 'bg-amber-400/20 text-amber-200' : i < stage ? 'text-brand' : 'text-muted'}`}
            >
              {i < stage ? '✓ ' : ''}{label}
            </span>
            {i < STEPS.length - 1 && <span aria-hidden className="text-muted">›</span>}
          </li>
        ))}
      </ol>
      {!decided && (
        <p className="text-sm text-muted" data-testid="dispute-deadline">
          {hoursLeft === null
            ? `An admin aims to decide within ${DISPUTE_DECISION_HOURS}h.`
            : hoursLeft > 0
              ? `Decision expected within ${hoursLeft}h. Credits stay locked until then.`
              : 'This is taking longer than usual. An admin will decide as soon as possible. Credits stay locked until then.'}
        </p>
      )}
      {decided && decisionNote && (
        <p className="text-sm" data-testid="dispute-reason">
          <span className="text-muted">Reason: </span>
          {decisionNote}
        </p>
      )}
    </div>
  );
}
