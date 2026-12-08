-- 푸시 구독 저장 테이블 (Supabase → SQL Editor에서 한 번 실행)
create table public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;

create policy push_subs_select_own on public.push_subs for select using (auth.uid() = user_id);
create policy push_subs_insert_own on public.push_subs for insert with check (auth.uid() = user_id);
create policy push_subs_update_own on public.push_subs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy push_subs_delete_own on public.push_subs for delete using (auth.uid() = user_id);
