import Link from 'next/link';
import type { Alert } from '@/lib/alerts';

const ACTION: Record<Alert['kind'], string> = { invite: 'Respond', report: 'Report', confirm: 'Confirm', dispute: 'Add proof' };

function title(a: Alert) {
  const who = a.team_size > 1 ? `${a.other}'s team` : a.other;
  switch (a.kind) {
    case 'invite': return `${a.other} challenged you`;
    case 'confirm': return `${who} ${a.team_size > 1 ? 'say' : 'says'} they ${a.claim}. Confirm or dispute`;
    case 'dispute': return `Your match vs ${a.other} is disputed`;
    default: return `Report your match vs ${a.other}`;
  }
}

/** Top-of-home list of things waiting on the player: incoming challenges and results to report. */
export default function NeedsYou({ alerts }: { alerts: Alert[] }) {
  if (!alerts.length) return null;
  return (
    <section className="card border-amber-400/50" data-testid="needs-you" aria-labelledby="needs-you-h">
      <h2 id="needs-you-h" className="font-bold">Needs you <span className="ml-1 rounded-full bg-amber-300 px-2 text-xs text-black">{alerts.length}</span></h2>
      <ul className="mt-2 space-y-2">
        {alerts.map((a) => (
          <li key={`${a.kind}-${a.id}`}>
            <Link href={`/c/${a.id}`} className="flex items-center justify-between gap-3 rounded-lg bg-bg p-3 hover:ring-1 hover:ring-brand/60">
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {title(a)}
                </span>
                <span className="block text-xs text-muted">{a.game}{a.team_size > 1 ? ` · ${a.team_size}v${a.team_size}` : ''} · {a.stake} cr</span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-brand">{ACTION[a.kind]} →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
