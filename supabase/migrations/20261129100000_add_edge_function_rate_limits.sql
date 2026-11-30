create table if not exists public.edge_function_rate_limits (
  function_name text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (function_name, user_id)
);

alter table public.edge_function_rate_limits enable row level security;
revoke all on table public.edge_function_rate_limits from public, anon, authenticated;
grant all on table public.edge_function_rate_limits to service_role;

create or replace function public.consume_edge_function_rate_limit(
  p_function_name text,
  p_user_id uuid,
  p_max_requests integer default 10,
  p_window_seconds integer default 60
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_started_at timestamptz;
  v_request_count integer;
begin
  if p_function_name is null or p_function_name !~ '^[a-z0-9_-]{1,80}$'
    or p_user_id is null
    or p_max_requests is null
    or p_max_requests < 1 or p_max_requests > 1000
    or p_window_seconds is null
    or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate-limit parameters.';
  end if;

  v_window_started_at := to_timestamp(
    floor(extract(epoch from statement_timestamp()) / p_window_seconds)
      * p_window_seconds
  );

  insert into public.edge_function_rate_limits (
    function_name, user_id, window_started_at, request_count
  )
  values (p_function_name, p_user_id, v_window_started_at, 1)
  on conflict (function_name, user_id) do update
    set window_started_at = excluded.window_started_at,
        request_count = case
          when public.edge_function_rate_limits.window_started_at =
            excluded.window_started_at
          then public.edge_function_rate_limits.request_count + 1
          else 1
        end
  returning request_count into v_request_count;

  return v_request_count <= p_max_requests;
end;
$$;

revoke all on function public.consume_edge_function_rate_limit(
  text, uuid, integer, integer
) from public, anon, authenticated;
grant execute on function public.consume_edge_function_rate_limit(
  text, uuid, integer, integer
) to service_role;
