import { requireUser } from '@/lib/auth';
import { unlinkXbox, updateSettings } from '@/lib/actions';
import { sql } from '@/lib/db';
import { XBOX_ENABLED } from '@/lib/config';
import ErrorBanner from '@/components/ErrorBanner';

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const [x] = await sql<{ xbox_gamertag: string | null }[]>`select xbox_gamertag from users where id = ${me.id}`;
  return (
    <div className="mx-auto max-w-md space-y-8">
      <ErrorBanner error={sp.error} />
      <h1 className="text-2xl font-black">Profile settings</h1>

      {XBOX_ENABLED && (
        <section className="card space-y-3" aria-labelledby="xbox-h">
          <h2 id="xbox-h" className="font-semibold">Xbox account</h2>
          {x?.xbox_gamertag ? (
            <>
              <p className="text-sm">
                <span className="text-brand">✓ Verified</span> as <b>{x.xbox_gamertag}</b>
                {sp.xbox === 'linked' && <span className="text-muted"> (just now)</span>}
              </p>
              <p className="text-sm text-muted">Opponents see a verified badge on your profile and matches. You can also log in with Xbox.</p>
              <form action={unlinkXbox}><button className="btn-ghost">Remove Xbox verification</button></form>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">Prove you own your gamertag. Verified players get a badge opponents can trust, and can log in with Xbox.</p>
              <a href="/xbox/start?mode=link" className="btn-primary">Verify with Xbox</a>
            </>
          )}
        </section>
      )}

      <form action={updateSettings} className="space-y-5">
        <div>
          <label className="label" htmlFor="bio">Bio</label>
          <textarea className="input" id="bio" name="bio" rows={3} maxLength={280} defaultValue={me.bio} placeholder="Main game, platform, best time to play…" />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="show_amounts" defaultChecked={me.show_amounts} className="mt-1" />
          <span>
            <b>Show credit amounts on my profile</b>
            <span className="block text-muted">Your wins and losses are always public so opponents can find fair matches. This only controls whether amounts won and lost are visible.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="is_private" defaultChecked={me.is_private} className="mt-1" />
          <span>
            <b>Private profile</b>
            <span className="block text-muted">Only friends see your record, rivals and match history, and you are left off public leaderboards. Your name and Fair Play badges stay visible so people can still add you.</span>
          </span>
        </label>
        <button className="btn-primary w-full">Save</button>
      </form>
    </div>
  );
}
