-- Rematchr demo schema (play credits only, no real money)
create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  bio text not null default '',
  show_amounts boolean not null default false,
  balance integer not null default 0 check (balance >= 0),
  referred_by uuid references users(id),
  referral_paid boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists users_username_lower on users (lower(username));

create table if not exists sessions (
  token text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists follows (
  follower_id uuid not null references users(id) on delete cascade,
  followee_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table if not exists challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references users(id),
  opponent_id uuid references users(id),
  invited_id uuid references users(id),
  game text not null,
  mode text not null default '',
  rules text not null default '',
  stake integer not null check (stake > 0),
  status text not null default 'open'
    check (status in ('open','accepted','disputed','settled','cancelled')),
  creator_report uuid references users(id),
  opponent_report uuid references users(id),
  winner_id uuid references users(id),
  rake integer not null default 0,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  settled_at timestamptz
);
create index if not exists challenges_status on challenges (status, created_at desc);

-- Every credit movement is recorded here. balance on users is the running total.
create table if not exists ledger (
  id bigserial primary key,
  user_id uuid not null references users(id),
  challenge_id uuid references challenges(id),
  amount integer not null,
  kind text not null check (kind in ('signup_bonus','referral_bonus','escrow','refund','payout')),
  created_at timestamptz not null default now()
);
create index if not exists ledger_user on ledger (user_id, created_at desc);

-- Match proof: screenshots players upload for a result. Stored in Postgres so the
-- demo needs no file-storage service. Images are shrunk in the browser first.
create table if not exists proofs (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references users(id),
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  bytes integer not null check (bytes > 0),
  data bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists proofs_challenge on proofs (challenge_id, created_at);
-- Proof checks (roadmap #4): a hash of the stored image to catch the same screenshot reused
-- across matches, and the photo's own "taken" time from EXIF when it has one.
alter table proofs add column if not exists sha256 text;
alter table proofs add column if not exists taken_at timestamptz;
alter table proofs add column if not exists taken_tz boolean;
create index if not exists proofs_sha256 on proofs (sha256);

-- Report deadline: when the first side reported, and the side that never did (counts against Fair Play).
alter table challenges add column if not exists first_report_at timestamptz;
alter table challenges add column if not exists no_show_team text check (no_show_team in ('A','B'));

-- Dispute timeline: when the dispute started, when an admin took it, and the reason for the ruling.
alter table challenges add column if not exists disputed_at timestamptz;
alter table challenges add column if not exists reviewed_at timestamptz;
alter table challenges add column if not exists decision_note text;

-- AI read of proof screenshots: a suggestion for the admin, never a payout.
create table if not exists ai_verdicts (
  challenge_id uuid primary key references challenges(id) on delete cascade,
  suggested_winner uuid references users(id),
  confidence text not null check (confidence in ('high','medium','low')),
  score text not null default '',
  reason text not null default '',
  model text not null,
  proof_count integer not null,
  created_at timestamptz not null default now()
);

-- Public waitlist for the full launch. Not tied to user accounts or credits.
-- Position: join order, moved up WAITLIST_BOOST spots for each friend who joins with your link.
create table if not exists waitlist (
  id bigserial primary key,
  email text not null,
  gamertag text not null,
  state text not null,
  games text[] not null default '{}',
  code text not null unique,
  referred_by bigint references waitlist(id),
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_lower on waitlist (lower(email));
create index if not exists waitlist_referred_by on waitlist (referred_by);
-- Optional: who they want to beat first. Marketing uses it for rivalry callouts.
alter table waitlist add column if not exists rival text;

-- Verified Xbox identity (from Sign in with Xbox). Proves the player owns this gamertag.
alter table users add column if not exists xbox_xuid text;
alter table users add column if not exists xbox_gamertag text;
alter table users add column if not exists xbox_verified_at timestamptz;
create unique index if not exists users_xbox_xuid on users (xbox_xuid);

-- Team matches (1v1 up to 6v6). Every player in a match, including both captains, is in
-- match_players. creator_id captains team A, opponent_id captains team B. In team matches every
-- player votes on the result (match_players.report = the team they say won); a team's majority decides.
alter table challenges add column if not exists team_size integer not null default 1;
alter table challenges add column if not exists winning_team text;
do $$ begin
  alter table challenges add constraint challenges_team_size check (team_size between 1 and 6);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table challenges add constraint challenges_winning_team check (winning_team in ('A','B'));
exception when duplicate_object then null; end $$;
create table if not exists match_players (
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references users(id),
  team text not null check (team in ('A','B')),
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index if not exists match_players_user on match_players (user_id);
alter table match_players add column if not exists report text;
do $$ begin
  alter table match_players add constraint match_players_report check (report in ('A','B'));
exception when duplicate_object then null; end $$;
-- Backfill 1v1 matches made before team matches existed.
insert into match_players (challenge_id, user_id, team, joined_at)
  select id, creator_id, 'A', created_at from challenges on conflict do nothing;
insert into match_players (challenge_id, user_id, team, joined_at)
  select id, opponent_id, 'B', coalesce(accepted_at, created_at) from challenges
  where opponent_id is not null and status <> 'open' on conflict do nothing;
update challenges set winning_team = case when winner_id = creator_id then 'A' else 'B' end
  where status = 'settled' and winning_team is null and winner_id is not null;
-- Waitlist analytics. No cookies, no IP addresses, no user agents: only where a visit came from.
-- source: utm_source, else "referral" (?r= link), else the referring site, else "direct".
alter table waitlist add column if not exists source text;
alter table waitlist add column if not exists campaign text;
create table if not exists waitlist_views (
  id bigserial primary key,
  source text not null,
  campaign text,
  created_at timestamptz not null default now()
);
create index if not exists waitlist_views_created on waitlist_views (created_at);

-- Private beta (Pat hands out codes himself). Invite-only signup is a switch on /admin/invites.
create table if not exists app_settings (
  key text primary key,
  value text not null
);
create table if not exists beta_invites (
  code text primary key,
  note text not null default '',
  created_at timestamptz not null default now(),
  used_by uuid unique references users(id) on delete set null,
  used_at timestamptz
);

-- Direct messages between players. Only friends (mutual follows) and past opponents can message.
create table if not exists messages (
  id bigserial primary key,
  sender_id uuid not null references users(id) on delete cascade,
  recipient_id uuid not null references users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists messages_recipient_unread on messages (recipient_id) where read_at is null;
create index if not exists messages_pair on messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), id desc);

-- A block stops messages both ways.
create table if not exists blocks (
  blocker_id uuid not null references users(id) on delete cascade,
  blocked_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Players can report abusive messages; admins review them at /admin/reports.
create table if not exists reports (
  id bigserial primary key,
  reporter_id uuid not null references users(id) on delete cascade,
  reported_id uuid not null references users(id) on delete cascade,
  reason text not null,
  details text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (reporter_id <> reported_id)
);
create index if not exists reports_open on reports (created_at) where resolved_at is null;

-- Crews: a friend group with its own leaderboard of matches played inside the group.
create table if not exists crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 30),
  code text not null unique,
  owner_id uuid not null references users(id),
  created_at timestamptz not null default now()
);
create table if not exists crew_members (
  crew_id uuid not null references crews(id) on delete cascade,
  user_id uuid not null references users(id),
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index if not exists crew_members_user on crew_members (user_id);

-- Promo codes (roadmap #12): admin-made codes that add play credits once per player, through the ledger.
create table if not exists promo_codes (
  code text primary key check (code ~ '^[A-Z0-9]{3,20}$'),
  credits integer not null check (credits between 1 and 1000),
  max_uses integer not null check (max_uses between 1 and 100000),
  uses integer not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists promo_redemptions (
  code text not null references promo_codes(code) on delete cascade,
  user_id uuid not null references users(id),
  created_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table ledger drop constraint if exists ledger_kind_check;
alter table ledger add constraint ledger_kind_check
  check (kind in ('signup_bonus','referral_bonus','escrow','refund','payout','promo'));

-- Private profiles: record, rivals and match history visible only to friends (roadmap #8).
alter table users add column if not exists is_private boolean not null default false;

-- Counter-offers: an invited player answers a 1v1 challenge with their own terms (roadmap, competitor gap).
alter table challenges add column if not exists counter_of uuid references challenges(id);
