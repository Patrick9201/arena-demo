'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sql } from './db';
import { currentUser, isAdmin } from './auth';
import { newCode } from './beta';

async function requireAdmin() {
  const me = await currentUser();
  if (!isAdmin(me)) redirect('/');
}

/** Admin: make 1 to 20 single-use invite codes. The note is private (e.g. tester initials). */
export async function createInvites(form: FormData) {
  await requireAdmin();
  const count = Math.min(20, Math.max(1, Number(form.get('count')) || 1));
  const note = String(form.get('note') ?? '').trim().slice(0, 60);
  for (let i = 0; i < count; i++) {
    await sql`insert into beta_invites (code, note) values (${newCode()}, ${note}) on conflict do nothing`;
  }
  revalidatePath('/admin/invites');
  redirect('/admin/invites');
}

/** Admin: delete a code nobody has used yet. */
export async function revokeInvite(form: FormData) {
  await requireAdmin();
  const code = String(form.get('code') ?? '');
  await sql`delete from beta_invites where code = ${code} and used_by is null`;
  revalidatePath('/admin/invites');
  redirect('/admin/invites');
}

/** Admin: turn invite-only signup on or off. */
export async function setInviteOnly(form: FormData) {
  await requireAdmin();
  const value = form.get('value') === 'on' ? 'on' : 'off';
  await sql`insert into app_settings (key, value) values ('invite_only', ${value})
    on conflict (key) do update set value = excluded.value`;
  revalidatePath('/', 'layout');
  redirect('/admin/invites');
}
