-- Run in Supabase SQL editor after replacing both placeholders locally.
-- Never commit real tokens. Generate a random token with openssl rand -hex 32.
begin;
create schema if not exists haru_private;
revoke all on schema haru_private from public, anon, authenticated;
create table if not exists haru_private.mcp_config (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users(id),
  token_hash text not null
);
revoke all on haru_private.mcp_config from public, anon, authenticated;
-- Replace placeholders before execution.
insert into haru_private.mcp_config(singleton,user_id,token_hash)
values(true,'REPLACE_WITH_USER_UUID'::uuid,encode(sha256(convert_to('REPLACE_WITH_RANDOM_DB_TOKEN','UTF8')),'hex'))
on conflict(singleton) do update set user_id=excluded.user_id,token_hash=excluded.token_hash;
create or replace function public.haru_mcp_daily_data(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  select jsonb_build_object('todos',coalesce(u.data->'todos','[]'::jsonb),
    'routines',coalesce(u.data->'routines','[]'::jsonb))
  into result from haru_private.mcp_config c
  join public.user_data u on u.user_id=c.user_id
  where c.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex');
  if result is null then raise exception 'Access denied' using errcode='42501'; end if;
  return result;
end;
$$;
revoke all on function public.haru_mcp_daily_data(text) from public, authenticated;
grant execute on function public.haru_mcp_daily_data(text) to anon;
commit;
