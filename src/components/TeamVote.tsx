import { reportResult } from '@/lib/actions';
import type { RosterRow } from '@/lib/queries';

/** Team matches: every player votes. A team's result counts once most of that team agrees. */
export default function TeamVote({ id, roster, teamSize, meId }: { id: string; roster: RosterRow[]; teamSize: number; meId: string }) {
  const mine = roster.find((r) => r.user_id === meId);
  if (!mine) return null;
  const myTeam = mine.team;
  const need = Math.floor(teamSize / 2) + 1;
  const tally = (t: 'A' | 'B') => {
    const team = roster.filter((r) => r.team === t);
    return { voted: team.filter((r) => r.report).length, size: team.length };
  };
  const myVote = mine.report ? (mine.report === myTeam ? 'won' : 'lost') : null;
  return (
    <div className="card space-y-3" data-testid="team-vote">
      <p className="font-semibold">Match done? Vote on the result.</p>
      <p className="text-sm text-muted">
        Everyone on both teams votes. Your team&apos;s answer counts once {need} of {teamSize} agree. If both teams agree, the
        credits are sent instantly. If they don&apos;t, an admin reviews the scoreboard.
      </p>
      {myVote && (
        <p className="text-sm" role="status">
          You voted that your team {myVote}. You can change your vote until the match settles.
        </p>
      )}
      <div className="flex gap-3">
        <form action={reportResult}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="outcome" value="won" />
          <button className="btn-primary" disabled={myVote === 'won'}>We won</button>
        </form>
        <form action={reportResult}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="outcome" value="lost" />
          <button className="btn-ghost" disabled={myVote === 'lost'}>We lost</button>
        </form>
      </div>
      <ul className="text-sm text-muted">
        {(['A', 'B'] as const).map((t) => {
          const v = tally(t);
          return (
            <li key={t} data-testid={`votes-${t}`}>
              Team {t}{t === myTeam ? ' (your team)' : ''}: {v.voted} of {v.size} voted
            </li>
          );
        })}
      </ul>
    </div>
  );
}
