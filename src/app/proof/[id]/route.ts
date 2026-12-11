import { currentUser, isAdmin } from '@/lib/auth';
import { getProofImage } from '@/lib/queries';

// Proof screenshots are private: only the two players and admins can see them.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  // Anything that isn't a real uuid can't be a proof (and Postgres would throw on it).
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response('Not found', { status: 404 });
  const me = await currentUser();
  const proof = await getProofImage(id);
  const allowed = !!me && !!proof && (isAdmin(me) || me.id === proof.creator_id || me.id === proof.opponent_id);
  if (!proof || !allowed) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(proof.data), {
    headers: {
      'Content-Type': proof.mime,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}
