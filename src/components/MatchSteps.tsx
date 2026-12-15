import type { ChallengeRow } from '@/lib/queries';
import { GAMES, matchCode } from '@/lib/config';

const STEPS = ['Posted', 'Accepted', 'Play', 'Report', 'Settled'];

/** A progress bar plus one plain sentence on what to do next, for the person looking at the match. */
export default function MatchSteps({ c, viewerId }: { c: ChallengeRow; viewerId: string | null }) {
  if (c.status === 'cancelled') return null;
  const isCreator = viewerId === c.creator_id;
  const isOpponent = viewerId === c.opponent_id;
  const myReport = isCreator ? c.creator_report : isOpponent ? c.opponent_report : null;
  const other = isCreator ? c.opponent_name : c.creator_name;
  // Only video games are played online. Cornhole, pool, chess and the rest are played in person.
  const online = GAMES.includes(c.game);
  const otherTag = isCreator ? c.opponent_xbox : c.creator_xbox;

  let step = 0;
  let next = '';
  if (c.status === 'open') {
    step = 0;
    if (isCreator) next = c.invited_name
      ? `Waiting for ${c.invited_name} to accept. Send them the link so they see it.`
      : 'Waiting for someone to accept. Share the link with your squad to fill the spot faster.';
    else if (c.team_size > 1) next = `Join a team to lock in your entry. The match starts when both teams have ${c.team_size} players.`;
    else next = online
      ? 'Accept to lock in your entry. Then add your opponent on Xbox and play.'
      : 'Accept to lock in your entry. Then meet up and play.';
  } else if (c.status === 'accepted') {
    if (c.team_size > 1) {
      // Team matches: every player votes, so the captain-level columns don't say what this viewer did.
      step = 2;
      next = online
        ? 'Get both squads into a lobby, play, then everyone votes on the result below. Snap the final scoreboard just in case.'
        : `Get both teams together, play, then everyone votes on the result below. Snap the final score with match code ${matchCode(c.id)} in the shot.`;
    } else {
      step = myReport ? 3 : 2;
      if (isCreator || isOpponent) next = myReport
        ? `You reported. Waiting on ${other}. This page updates by itself.`
        : online
          ? `Add ${other} on Xbox (${otherTag ? `gamertag: ${otherTag}` : 'message them for their gamertag'}), play the match, then report the result here. Snap the final scoreboard just in case.`
          : `Meet up with ${other}, play, then report the result here. Snap the final score with match code ${matchCode(c.id)} in the shot.`;
    }
  } else if (c.status === 'disputed') {
    step = 3; // the dispute card below already explains what to do
  } else if (c.status === 'settled') {
    step = 4;
  }

  return (
    <div className="card space-y-3" data-testid="match-steps">
      <ol className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 flex-col items-center gap-1">
            <span className={`h-1.5 w-full rounded-full ${i <= step ? (c.status === 'disputed' && i === step ? 'bg-amber-400' : 'bg-brand') : 'bg-line'}`} />
            <span className={i === step ? 'text-white' : 'text-muted'}>{s}</span>
          </li>
        ))}
      </ol>
      {next && <p className="text-sm"><span className="font-semibold text-brand">Next: </span>{next}</p>}
    </div>
  );
}
