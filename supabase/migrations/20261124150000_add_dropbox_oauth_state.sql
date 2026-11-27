create table if not exists public.dropbox_oauth_states (
  state text primary key,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used_at timestamptz
);

create index if not exists dropbox_oauth_states_expires_idx
  on public.dropbox_oauth_states (expires_at);

alter table public.dropbox_oauth_states enable row level security;

revoke all on public.dropbox_oauth_states
  from public, anon, authenticated;

grant all on public.dropbox_oauth_states to service_role;
