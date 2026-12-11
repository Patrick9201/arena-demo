import Link from 'next/link';

export default function SocialTabs({ active, unread, requests }: { active: 'messages' | 'friends'; unread: number; requests: number }) {
  const tab = (href: string, label: string, count: number, on: boolean) => (
    <Link href={href} aria-current={on ? 'page' : undefined} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${on ? 'bg-brand text-black' : 'border border-line text-white hover:bg-panel'}`}>
      {label}{count > 0 && <span className={`ml-1.5 rounded-full px-1.5 text-xs ${on ? 'bg-black/20' : 'bg-brand text-black'}`}>{count}</span>}
    </Link>
  );
  return (
    <div className="mb-5 flex gap-2">
      {tab('/messages', 'Messages', unread, active === 'messages')}
      {tab('/friends', 'Friends', requests, active === 'friends')}
    </div>
  );
}
