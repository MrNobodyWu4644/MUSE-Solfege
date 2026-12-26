-- 在一个新的 Supabase 项目中执行，一套表服务一个合唱团。
begin;
create table if not exists public.choir_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('member','admin'))
);
create table if not exists public.choir_scores (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  title text not null check (length(trim(title)) between 1 and 120),
  xml text not null check (octet_length(xml) between 1 and 8388608),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null
);
alter table public.choir_members enable row level security;
alter table public.choir_scores enable row level security;
revoke all on public.choir_members, public.choir_scores from public, anon, authenticated;
grant select (user_id, role) on public.choir_members to authenticated;
grant select (id, title, created_at, xml), insert (id, title, xml) on public.choir_scores to authenticated;
drop policy if exists member_self on public.choir_members;
create policy member_self on public.choir_members for select to authenticated
using (user_id = (select auth.uid()));
drop policy if exists choir_read on public.choir_scores;
create policy choir_read on public.choir_scores for select to authenticated
using (exists (select 1 from public.choir_members where user_id = (select auth.uid())));
drop policy if exists choir_publish on public.choir_scores;
create policy choir_publish on public.choir_scores for insert to authenticated
with check (created_by = (select auth.uid()) and exists (
  select 1 from public.choir_members where user_id = (select auth.uid()) and role = 'admin'
));
commit;

-- 由项目所有者在 SQL 编辑器内单独执行。把示例邮箱换成已验证的 Auth 用户。
-- insert into public.choir_members (user_id,role)
-- select id,'admin' from auth.users where lower(email)=lower('conductor@example.org') and email_confirmed_at is not null
-- on conflict (user_id) do update set role=excluded.role;
-- 加团员时将 'admin' 换成 'member'。移除团员使用下句，先核对其邮箱。
-- delete from public.choir_members where user_id in (select id from auth.users where lower(email)=lower('member@example.org'));

