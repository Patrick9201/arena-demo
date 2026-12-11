'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sql } from './db';
import { requireUser } from './auth';
import { MESSAGE_MAX, relation } from './messages';

function convo(username: string, error?: string): never {
  redirect(`/messages/${encodeURIComponent(username)}${error ? `?error=${encodeURIComponent(error)}` : ''}`);
}

export async function sendMessage(form: FormData) {
  const me = await requireUser();
  const to = String(form.get('to') ?? '').trim();
  const body = String(form.get('body') ?? '').trim();
  const [u] = await sql<{ id: string; username: string }[]>`select id, username from users where lower(username) = lower(${to})`;
  if (!u) redirect('/messages?error=' + encodeURIComponent('That player does not exist.'));
  if (!body) convo(u.username, 'Write a message first.');
  if (body.length > MESSAGE_MAX) convo(u.username, `Messages can be up to ${MESSAGE_MAX} characters.`);
  const r = await relation(me.id, u.id);
  if (!r.canMessage) convo(u.username, r.iBlocked || r.blockedMe ? "You can't message this player." : 'You can message friends and players you have matched with.');
  await sql`insert into messages (sender_id, recipient_id, body) values (${me.id}, ${u.id}, ${body})`;
  revalidatePath('/messages', 'layout');
  convo(u.username);
}

export async function toggleBlock(form: FormData) {
  const me = await requireUser();
  const to = String(form.get('to') ?? '').trim();
  const [u] = await sql<{ id: string; username: string }[]>`select id, username from users where lower(username) = lower(${to})`;
  if (!u || u.id === me.id) redirect('/messages');
  const del = await sql`delete from blocks where blocker_id = ${me.id} and blocked_id = ${u.id} returning 1`;
  if (!del.length) await sql`insert into blocks (blocker_id, blocked_id) values (${me.id}, ${u.id}) on conflict do nothing`;
  revalidatePath('/messages', 'layout');
  convo(u.username);
}
