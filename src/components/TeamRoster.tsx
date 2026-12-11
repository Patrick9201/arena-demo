import Link from 'next/link';
import type { RosterRow } from '@/lib/queries';
import { acceptChallenge, leaveChallenge } from '@/lib/actions';
import XboxBadge from './XboxBadge';

type Props = {
  id: string;
  teamSize: number;
  stake: number;
  status: string;
  roster: RosterRow[];
  captains: { A: string; B: string | null };
  meId: string | null;
  canJoinB: boolean;
  winningTeam: 'A' | 'B' | null;
  signupHref: string;
};

/** Both team lists for a team match, with join and leave buttons while it's filling. */
export default function TeamRoster({ id, teamSize, stake, status, roster, captains, meId, canJoinB, winningTeam, signupHref }: Props) {
  const mine = roster.find((r) => r.user_id === meId);
  const open = status === 'open';
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2" data-testid="team-roster">
      {(['A', 'B'] as const).map((team) => {
        const players = roster.filter((r) => r.team === team);
        const spots = teamSize - players.length;
        const canJoin = open && !!meId && !mine && spots > 0 && (team === 'A' || canJoinB);
        return (
          <section
            key={team}
            aria-label={`Team ${team}`}
            data-testid={`team-${team}`}
            className={`rounded-lg border p-3 ${winningTeam === team ? 'border-brand' : 'border-line'}`}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-black">Team {team}{winningTeam === team ? ' · Winners' : ''}</h2>
              <span className="text-xs text-muted">{players.length}/{teamSize}</span>
            </div>
            <ul className="space-y-1">
              {players.map((p) => (
                <li key={p.user_id} className="flex items-center gap-2 text-sm">
                  <Link href={`/u/${encodeURIComponent(p.username)}`} className="font-semibold hover:text-brand">{p.username}</Link>
                  {p.xbox_gamertag && <XboxBadge gamertag={p.xbox_gamertag} username={p.username} />}
                  {(p.user_id === captains.A || p.user_id === captains.B) && <span className="text-xs text-muted">Captain</span>}
                </li>
              ))}
              {Array.from({ length: Math.max(0, spots) }).map((_, i) => (
                <li key={`open-${i}`} className="text-sm text-muted">Open spot</li>
              ))}
            </ul>
            {canJoin && (
              <form action={acceptChallenge} className="mt-3">
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="team" value={team} />
                <button className="btn-primary w-full">Join Team {team} · {stake} credit entry</button>
              </form>
            )}
            {open && !meId && spots > 0 && (
              <Link href={signupHref} className="btn-primary mt-3 block w-full text-center">Sign up to join</Link>
            )}
            {open && mine?.team === team && meId !== captains.A && (
              <form action={leaveChallenge} className="mt-3">
                <input type="hidden" name="id" value={id} />
                <button className="btn-ghost w-full">Leave team and refund</button>
              </form>
            )}
          </section>
        );
      })}
    </div>
  );
}
