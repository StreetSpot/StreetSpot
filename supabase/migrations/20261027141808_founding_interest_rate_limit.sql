begin;

create table if not exists public.founding_interest_rate_limits (
  ip_hash text primary key check (char_length(ip_hash) = 64),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1 check (request_count >= 1),
  updated_at timestamptz not null default now()
);

alter table public.founding_interest_rate_limits enable row level security;
revoke all on table public.founding_interest_rate_limits from public, anon, authenticated;
grant all on table public.founding_interest_rate_limits to service_role;

create or replace function public.consume_founding_interest_rate_limit(
  p_ip_hash text,
  p_limit integer default 5,
  p_window_seconds integer default 86400
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if p_ip_hash is null or char_length(p_ip_hash) <> 64
     or p_limit < 1 or p_limit > 100
     or p_window_seconds < 60 or p_window_seconds > 604800 then
    return false;
  end if;

  insert into public.founding_interest_rate_limits (ip_hash, window_started_at, request_count, updated_at)
  values (p_ip_hash, now(), 1, now())
  on conflict (ip_hash) do update
  set
    request_count = case
      when public.founding_interest_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
      else public.founding_interest_rate_limits.request_count + 1
    end,
    window_started_at = case
      when public.founding_interest_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
      else public.founding_interest_rate_limits.window_started_at
    end,
    updated_at = now()
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_founding_interest_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_founding_interest_rate_limit(text, integer, integer) to service_role;

commit;
