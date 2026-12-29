-- 외부 AI 앱(OAuth 클라이언트)의 토큰으로 DB·Storage에 직접 접근하는 것을 막는다.
-- OAuth 토큰에는 client_id가 있고, 앱에서 직접 로그인한 세션에는 없다.
-- restrictive 정책이라 기존의 "내 행만" 정책과 AND로 결합된다.
-- MCP 서버는 anon 키 + DB 토큰으로 RPC를 부르므로 영향이 없다.
-- Supabase SQL Editor에서 실행. 다시 실행해도 안전하다.
begin;

drop policy if exists block_oauth_clients on public.user_data;
create policy block_oauth_clients on public.user_data
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'client_id') is null)
  with check ((select auth.jwt() ->> 'client_id') is null);

drop policy if exists block_oauth_clients on public.push_subs;
create policy block_oauth_clients on public.push_subs
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'client_id') is null)
  with check ((select auth.jwt() ->> 'client_id') is null);

drop policy if exists block_oauth_clients on storage.objects;
create policy block_oauth_clients on storage.objects
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'client_id') is null)
  with check ((select auth.jwt() ->> 'client_id') is null);

commit;
