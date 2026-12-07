-- The server only ever stores ciphertext: it never sees keys or plaintext.
-- Every vault row belongs to a user.

create table if not exists users (
  id            text primary key,
  username      text not null unique,
  password_hash text not null,
  -- bumped on password change so older session cookies stop validating
  session_epoch text not null default '1',
  created_at    timestamptz not null default now()
);

create table if not exists vault_meta (
  user_id    text primary key references users(id) on delete cascade,
  body       jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists vault_records (
  user_id    text not null references users(id) on delete cascade,
  id         text not null,
  body       jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- last-write-wins sync reads the newest record of one user first
create index if not exists vault_records_user_updated_idx
  on vault_records (user_id, updated_at desc);

-- Key-value store for process settings that must survive a restart, e.g. the
-- session signing secret (generated once, never derived from credentials).
create table if not exists app_settings (
  key   text primary key,
  value text not null
);
