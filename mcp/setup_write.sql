-- 쓰기 도구용 DB 함수. setup.sql(읽기)을 먼저 실행한 뒤 이 파일을 SQL Editor에서 실행한다.
-- 토큰·UID가 들어가는 부분은 없다. (setup.sql에서 이미 등록됨)
-- 모든 함수는 todos 배열만 한 번의 UPDATE로 바꾸고 updated_at을 갱신한다.
-- 그래서 앱이 열려 있어도 "저장 시 서버 변경 확인"이 변경을 감지해 합친다.
begin;

create or replace function haru_private.mcp_uid(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select user_id into v from haru_private.mcp_config
  where token_hash = encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex');
  if v is null then raise exception 'Access denied' using errcode='42501'; end if;
  return v;
end;
$$;
revoke all on function haru_private.mcp_uid(text) from public, anon, authenticated;

create or replace function haru_private.mcp_date(p text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid date' using errcode='22023'; end if;
  perform p::date; -- 2026-02-31 같은 없는 날짜는 여기서 오류
  return p;
end;
$$;
revoke all on function haru_private.mcp_date(text) from public, anon, authenticated;

-- 할 일 추가
create or replace function public.haru_mcp_add_todo(p_token text, p_title text, p_date text, p_time text default '', p_cat text default '기타')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := haru_private.mcp_uid(p_token);
  title text := btrim(coalesce(p_title,''));
  tm text := coalesce(p_time,'');
  t jsonb;
begin
  if title = '' or char_length(title) > 200 then raise exception 'Invalid title' using errcode='22023'; end if;
  perform haru_private.mcp_date(p_date);
  if tm <> '' and tm !~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'Invalid time' using errcode='22023'; end if;
  if p_cat is null or p_cat not in ('건강','업무','친구','집안일','공과금','기타') then p_cat := '기타'; end if;
  t := jsonb_build_object('id', substr(md5(random()::text || clock_timestamp()::text),1,8),
    'title', title, 'date', p_date, 'time', tm, 'cat', p_cat, 'done', false);
  update public.user_data set data = jsonb_set(coalesce(data,'{}'::jsonb), '{todos}', coalesce(data->'todos','[]'::jsonb) || t),
    updated_at = now() where user_id = uid;
  if not found then raise exception 'No data' using errcode='P0002'; end if;
  return t;
end;
$$;

-- 지정한 할 일들의 날짜 이동
create or replace function public.haru_mcp_reschedule(p_token text, p_ids text[], p_to text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := haru_private.mcp_uid(p_token); n int;
begin
  perform haru_private.mcp_date(p_to);
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 50 then raise exception 'Invalid ids' using errcode='22023'; end if;
  perform 1 from public.user_data where user_id = uid for update;
  select count(*) into n from public.user_data u, jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) e
    where u.user_id = uid and (e->>'id') = any(p_ids);
  update public.user_data u set updated_at = now(), data = jsonb_set(u.data, '{todos}',
    coalesce((select jsonb_agg(case when (x.e->>'id') = any(p_ids) then jsonb_set(x.e, '{date}', to_jsonb(p_to)) else x.e end order by x.ord)
      from jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) with ordinality as x(e, ord)), '[]'::jsonb))
  where u.user_id = uid;
  return jsonb_build_object('moved', n, 'to', p_to);
end;
$$;

-- 못 끝낸 밀린 일(오늘 이전, 미완료)을 한꺼번에 이동. p_from을 주면 그 날짜 것만
create or replace function public.haru_mcp_move_overdue(p_token text, p_to text, p_from text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := haru_private.mcp_uid(p_token); n int; today text := to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM-DD');
begin
  perform haru_private.mcp_date(p_to);
  if p_from is not null then perform haru_private.mcp_date(p_from); end if;
  perform 1 from public.user_data where user_id = uid for update;
  select count(*) into n from public.user_data u, jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) e
    where u.user_id = uid and not coalesce((e->>'done')::boolean, false) and (e->>'date') < today
      and (p_from is null or (e->>'date') = p_from);
  update public.user_data u set updated_at = now(), data = jsonb_set(u.data, '{todos}',
    coalesce((select jsonb_agg(case when not coalesce((x.e->>'done')::boolean, false) and (x.e->>'date') < today
        and (p_from is null or (x.e->>'date') = p_from) then jsonb_set(x.e, '{date}', to_jsonb(p_to)) else x.e end order by x.ord)
      from jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) with ordinality as x(e, ord)), '[]'::jsonb))
  where u.user_id = uid;
  return jsonb_build_object('moved', n, 'to', p_to);
end;
$$;

-- 완료 처리 (앱과 같이 doneDate도 기록)
create or replace function public.haru_mcp_complete(p_token text, p_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := haru_private.mcp_uid(p_token); n int; today text := to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM-DD');
begin
  if p_id is null or p_id = '' then raise exception 'Invalid id' using errcode='22023'; end if;
  perform 1 from public.user_data where user_id = uid for update;
  select count(*) into n from public.user_data u, jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) e
    where u.user_id = uid and (e->>'id') = p_id;
  update public.user_data u set updated_at = now(), data = jsonb_set(u.data, '{todos}',
    coalesce((select jsonb_agg(case when (x.e->>'id') = p_id then x.e || jsonb_build_object('done', true, 'doneDate', today) else x.e end order by x.ord)
      from jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) with ordinality as x(e, ord)), '[]'::jsonb))
  where u.user_id = uid;
  return jsonb_build_object('completed', n);
end;
$$;

-- 할 일 수정: 제목·날짜·시간·분류·완료 여부 (허용된 키만, 값 검사 후 적용). 삭제는 없음
create or replace function public.haru_mcp_update_todo(p_token text, p_id text, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := haru_private.mcp_uid(p_token);
  today text := to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM-DD');
  patch jsonb := '{}'::jsonb; n int; v text;
begin
  if p_id is null or p_id = '' then raise exception 'Invalid id' using errcode='22023'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then raise exception 'Invalid patch' using errcode='22023'; end if;
  if exists (select 1 from jsonb_object_keys(p_patch) k where k not in ('title','date','time','cat','done')) then
    raise exception 'Invalid field' using errcode='22023'; end if;
  if p_patch ? 'title' then
    if jsonb_typeof(p_patch->'title') <> 'string' then raise exception 'Invalid title' using errcode='22023'; end if;
    v := btrim(p_patch->>'title');
    if v = '' or char_length(v) > 200 then raise exception 'Invalid title' using errcode='22023'; end if;
    patch := patch || jsonb_build_object('title', v);
  end if;
  if p_patch ? 'date' then
    if jsonb_typeof(p_patch->'date') <> 'string' then raise exception 'Invalid date' using errcode='22023'; end if;
    perform haru_private.mcp_date(p_patch->>'date');
    patch := patch || jsonb_build_object('date', p_patch->>'date');
  end if;
  if p_patch ? 'time' then
    if jsonb_typeof(p_patch->'time') <> 'string' then raise exception 'Invalid time' using errcode='22023'; end if;
    v := p_patch->>'time';
    if v <> '' and v !~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'Invalid time' using errcode='22023'; end if;
    patch := patch || jsonb_build_object('time', v);
  end if;
  if p_patch ? 'cat' then
    if jsonb_typeof(p_patch->'cat') <> 'string' or (p_patch->>'cat') not in ('건강','업무','친구','집안일','공과금','기타') then
      raise exception 'Invalid cat' using errcode='22023'; end if;
    patch := patch || jsonb_build_object('cat', p_patch->>'cat');
  end if;
  if p_patch ? 'done' then
    if jsonb_typeof(p_patch->'done') <> 'boolean' then raise exception 'Invalid done' using errcode='22023'; end if;
    patch := patch || jsonb_build_object('done', (p_patch->>'done')::boolean,
      'doneDate', case when (p_patch->>'done')::boolean then to_jsonb(today) else 'null'::jsonb end);
  end if;
  perform 1 from public.user_data where user_id = uid for update;
  select count(*) into n from public.user_data u, jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) e
    where u.user_id = uid and (e->>'id') = p_id;
  update public.user_data u set updated_at = now(), data = jsonb_set(u.data, '{todos}',
    coalesce((select jsonb_agg(case when (x.e->>'id') = p_id then x.e || patch else x.e end order by x.ord)
      from jsonb_array_elements(coalesce(u.data->'todos','[]'::jsonb)) with ordinality as x(e, ord)), '[]'::jsonb))
  where u.user_id = uid;
  return jsonb_build_object('updated', n);
end;
$$;

revoke all on function public.haru_mcp_add_todo(text,text,text,text,text) from public, authenticated;
revoke all on function public.haru_mcp_reschedule(text,text[],text) from public, authenticated;
revoke all on function public.haru_mcp_move_overdue(text,text,text) from public, authenticated;
revoke all on function public.haru_mcp_complete(text,text) from public, authenticated;
revoke all on function public.haru_mcp_update_todo(text,text,jsonb) from public, authenticated;
grant execute on function public.haru_mcp_add_todo(text,text,text,text,text) to anon;
grant execute on function public.haru_mcp_reschedule(text,text[],text) to anon;
grant execute on function public.haru_mcp_move_overdue(text,text,text) to anon;
grant execute on function public.haru_mcp_complete(text,text) to anon;
grant execute on function public.haru_mcp_update_todo(text,text,jsonb) to anon;
commit;
