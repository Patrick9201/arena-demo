import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/auth';
import { logout } from '@/lib/actions';
import { APP_NAME } from '@/lib/config';
import { unreadCount } from '@/lib/messages';
import { alertCount } from '@/lib/alerts';

export default async function Nav() {
  const me = await currentUser();
  const [unread, needs] = me ? await Promise.all([unreadCount(me.id), alertCount(me.id)]) : [0, 0];
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
      <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
        <Link href="/" className="text-lg font-black tracking-tight text-brand">{APP_NAME}</Link>
        {me ? (
          <>
            <div className="ml-auto flex items-center gap-3 sm:order-last">
              <Link href="/wallet" className="whitespace-nowrap rounded-full bg-panel px-3 py-1 font-semibold text-brand">
                {me.balance.toLocaleString()} cr
              </Link>
              <Link href={`/u/${encodeURIComponent(me.username)}`} className="font-semibold hover:text-brand">{me.username}</Link>
            </div>
            <div className="flex w-full items-center gap-4 overflow-x-auto sm:w-auto">
              <Link href="/" className="whitespace-nowrap text-muted hover:text-white">
                Matches{needs > 0 && <span className="ml-1 rounded-full bg-amber-300 px-1.5 text-xs font-bold text-black" aria-hidden="true">{needs}</span>}{needs > 0 && <span className="sr-only"> ({needs} {needs === 1 ? 'needs' : 'need'} you)</span>}
              </Link>
              <Link href="/challenges" className="text-muted hover:text-white">Challenges</Link>
              <Link href="/leaderboard" className="text-muted hover:text-white">Leaderboard</Link>
              <Link href="/crews" className="text-muted hover:text-white">Crews</Link>
              <Link href="/players" className="text-muted hover:text-white">Players</Link>
              <Link href="/messages" className="whitespace-nowrap text-muted hover:text-white">
                Messages{unread > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-xs font-bold text-black" aria-label={`${unread} unread`}>{unread}</span>}
              </Link>
              {isAdmin(me) && <Link href="/admin" className="text-muted hover:text-white">Disputes</Link>}
              {isAdmin(me) && <Link href="/admin/reports" className="text-muted hover:text-white">Reports</Link>}
              <form action={logout} className="ml-auto sm:ml-0"><button className="whitespace-nowrap text-muted hover:text-white">Log out</button></form>
            </div>
          </>
        ) : (
          <div className="ml-auto flex gap-2">
            <Link href="/login" className="btn-ghost">Log in</Link>
            <Link href="/signup" className="btn-primary">Sign up</Link>
          </div>
        )}
      </nav>
    </header>
  );
}
