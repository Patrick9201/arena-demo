import { ImageResponse } from 'next/og';
import { headToHead } from '@/lib/queries';
import { userByName } from '@/lib/rivalry';

// Share card for a rivalry: the series score, big. No credit amounts, ever (they follow each
// player's privacy setting, and a card can travel anywhere).
export const alt = 'Rematchr rivalry';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const LIME = '#C6F432';

export default async function Image({ params }: { params: Promise<{ a: string; b: string }> }) {
  const { a, b } = await params;
  let na = a, nb = b;
  try { na = decodeURIComponent(a); nb = decodeURIComponent(b); } catch { /* fall back to raw */ }
  const [ua, ub] = await Promise.all([userByName(na), userByName(nb)]);
  const h = ua && ub && ua.id !== ub.id ? await headToHead(ua.id, ub.id) : null;
  const left = ua?.username ?? na;
  const right = ub?.username ?? nb;
  const streakName = h?.streakName === ua?.id ? left : h?.streakName === ub?.id ? right : null;
  const line = !h || h.total === 0
    ? 'No matches yet. Someone has to go first.'
    : h.streak >= 2 && streakName ? `${streakName} has won ${h.streak} straight` : `${h.total} ${h.total === 1 ? 'match' : 'matches'} played`;
  const score = (n: number, lead: boolean) => (
    <div style={{ display: 'flex', fontSize: 180, fontWeight: 900, color: lead ? LIME : '#ffffff', lineHeight: 1 }}>{n}</div>
  );
  const name = (s: string) => (
    <div style={{ display: 'flex', fontSize: 52, fontWeight: 800, color: '#ffffff', maxWidth: 460, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{s}</div>
  );
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0B0D10', padding: 64, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 900, color: LIME }}>Rematchr</div>
          <div style={{ display: 'flex', fontSize: 28, color: '#9aa3ad', letterSpacing: 4 }}>RIVALRY</div>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 480 }}>
            {name(left)}
            {score(h?.aWins ?? 0, !!h && h.aWins > h.bWins)}
          </div>
          <div style={{ display: 'flex', fontSize: 56, fontWeight: 900, color: '#9aa3ad' }}>VS</div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 480 }}>
            {name(right)}
            {score(h?.bWins ?? 0, !!h && h.bWins > h.aWins)}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontSize: 34, color: '#d7dde3' }}>{line}</div>
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 800, color: '#0B0D10', background: LIME, padding: '10px 26px', borderRadius: 999 }}>Run it back</div>
        </div>
      </div>
    ),
    size,
  );
}
