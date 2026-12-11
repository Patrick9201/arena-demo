import { requireUser } from '@/lib/auth';
import { updateSettings } from '@/lib/actions';

export default async function Settings() {
  const me = await requireUser();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-black">Profile settings</h1>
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
        <button className="btn-primary w-full">Save</button>
      </form>
    </div>
  );
}
