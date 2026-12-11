'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sql } from './db';
import { isAdmin, requireUser } from './auth';
import { MESSAGE_MAX, MESSAGES_PER_MINUTE, REPORT_REASONS, relation } from './messages';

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
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from messages where sender_id = ${me.id} and created_at > now() - interval '1 minute'`;
  if (n >= MESSAGES_PER_MINUTE) convo(u.username, 'Slow down a little. Try again in a minute.');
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
  if (!del.length) {
    // Blocking also ends the friendship both ways.
    await sql.begin(async (tx) => {
      await tx`insert into blocks (blocker_id, blocked_id) values (${me.id}, ${u.id}) on conflict do nothing`;
      await tx`delete from follows where (follower_id = ${me.id} and followee_id = ${u.id}) or (follower_id = ${u.id} and followee_id = ${me.id})`;
    });
  }
  revalidatePath('/messages', 'layout');
  convo(u.username);
}

export async function reportPlayer(form: FormData) {
  const me = await requireUser();
  const to = String(form.get('to') ?? '').trim();
  const reason = String(form.get('reason') ?? '');
  const details = String(form.get('details') ?? '').trim().slice(0, 500);
  const [u] = await sql<{ id: string; username: string }[]>`select id, username from users where lower(username) = lower(${to})`;
  if (!u || u.id === me.id) redirect('/messages');
  if (!REPORT_REASONS.includes(reason)) convo(u.username, 'Pick a reason for the report.');
  await sql`insert into reports (reporter_id, reported_id, reason, details) values (${me.id}, ${u.id}, ${reason}, ${details})`;
  redirect(`/messages/${encodeURIComponent(u.username)}?reported=1`);
}

export async function resolveReport(form: FormData) {
  const me = await requireUser();
  if (!isAdmin(me)) redirect('/');
  const id = Number(form.get('id'));
  if (Number.isInteger(id)) await sql`update reports set resolved_at = now() where id = ${id} and resolved_at is null`;
  revalidatePath('/admin/reports');
  redirect('/admin/reports');
}
