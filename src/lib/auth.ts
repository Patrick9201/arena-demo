import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomBytes } from 'node:crypto';
import { sql } from './db';
import { ADMIN_USERNAMES } from './config';

const COOKIE = 'arena_session';
const DAYS = 30;

export type User = {
  id: string;
  username: string;
  bio: string;
  show_amounts: boolean;
  is_private: boolean;
  balance: number;
};

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + DAYS * 864e5);
  await sql`insert into sessions (token, user_id, expires_at) values (${token}, ${userId}, ${expires})`;
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires,
    path: '/',
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await sql`delete from sessions where token = ${token}`;
  store.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<User[]>`
    select u.id, u.username, u.bio, u.show_amounts, u.is_private, u.balance
    from sessions s join users u on u.id = s.user_id
    where s.token = ${token} and s.expires_at > now()`;
  return rows[0] ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}

export function isAdmin(user: User | null) {
  return !!user && ADMIN_USERNAMES.includes(user.username.toLowerCase());
}
