-- 拾谱 2.6，专用 Supabase 项目。仅用于新建的合唱团数据库。
-- 安装后使用学号和一次性初始码注册。不要在公开文件中录入真实名单或初始码。
begin;
create schema if not exists choir_private;
revoke all on schema choir_private from public, anon, authenticated;
create table if not exists choir_private.roster (
  student_id text primary key check (student_id ~ '^[0-9]{5,20}$'),
  full_name text not null check (length(trim(full_name)) between 1 and 80),
  role text not null default 'member' check (role in ('member','admin')),
  active boolean not null default true,
  activation_code text unique default upper(encode(extensions.gen_random_bytes(10),'hex')),
  user_id uuid unique references auth.users(id) on delete restrict deferrable initially deferred,
  registered_at timestamptz,
  check ((user_id is null and registered_at is null and activation_code is not null)
    or (user_id is not null and registered_at is not null and activation_code is null))
);
alter table choir_private.roster enable row level security;
revoke all on choir_private.roster from public, anon, authenticated;

-- 初始码只在创建时提交。在写入 Auth 前移除，不能用用户元数据指定角色。
create or replace function choir_private.enroll()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  sid text := split_part(lower(new.email),'@',1);
  activation text := upper(trim(new.raw_user_meta_data->>'activation_code'));
begin
  if new.email is null or new.email !~ '^[0-9]{5,20}@members[.]muse[.]invalid$'
     or new.encrypted_password is null or coalesce(new.is_anonymous,false) then
    raise exception 'Registration unavailable';
  end if;
  update choir_private.roster
    set user_id = new.id, activation_code = null, registered_at = now()
    where student_id = sid and user_id is null and active and activation_code = activation;
  if not found then raise exception 'Registration unavailable'; end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'activation_code' - 'role';
  return new;
end $$;
revoke all on function choir_private.enroll() from public, anon, authenticated;
drop trigger if exists muse_enroll on auth.users;
create trigger muse_enroll before insert on auth.users for each row execute function choir_private.enroll();

create or replace function choir_private.keep_login()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.email is distinct from old.email then raise exception 'Student login cannot change'; end if;
  return new;
end $$;
revoke all on function choir_private.keep_login() from public, anon, authenticated;
drop trigger if exists muse_keep_login on auth.users;
create trigger muse_keep_login before update of email on auth.users for each row execute function choir_private.keep_login();

-- 从数据库会话创建时间计算绝对期限。刷新令牌不会延长可用天数。
create or replace function public.my_choir_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('student_id',r.student_id,'full_name',r.full_name,'role',r.role,
    'valid_until',s.created_at + interval '14 days')
  from choir_private.roster r join auth.sessions s on s.user_id=r.user_id
  where r.user_id=auth.uid() and r.active
    and s.id=(auth.jwt()->>'session_id')::uuid
    and s.created_at + interval '14 days'>now()
    and (s.not_after is null or s.not_after>now())
$$;
revoke all on function public.my_choir_profile() from public, anon, authenticated;
grant execute on function public.my_choir_profile() to authenticated;

create table if not exists public.choir_scores (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  title text not null check (length(trim(title)) between 1 and 120),
  xml text not null check (octet_length(xml) between 1 and 8388608),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null
);
-- 管理页只能管理普通成员。没有客户端设置角色的入口。
alter table public.choir_scores add column if not exists withdrawn boolean not null default false;
create or replace function public.choir_manage(
  action text, target text default '', member_name text default ''
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  response jsonb;
  issued text;
begin
  if (public.my_choir_profile()->>'role') is distinct from 'admin' then
    raise insufficient_privilege using message='Administrator required';
  end if;
  if action='members' then
    select coalesce(jsonb_agg(jsonb_build_object('student_id',student_id,'full_name',full_name,
      'role',role,'active',active,'registered',user_id is not null) order by student_id),'[]')
      into response from choir_private.roster;
    return response;
  elsif action='scores' then
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'created_at',created_at,
      'withdrawn',withdrawn) order by created_at desc),'[]') into response from public.choir_scores;
    return response;
  elsif action='add' then
    insert into choir_private.roster(student_id,full_name,role)
      values (target,trim(member_name),'member') returning activation_code into issued;
  elsif action='rename' then
    update choir_private.roster set full_name=trim(member_name) where student_id=target and role='member';
  elsif action='reissue' then
    update choir_private.roster set activation_code=default
      where student_id=target and role='member' and active and user_id is null returning activation_code into issued;
  elsif action='suspend' then
    update choir_private.roster set active=false where student_id=target and role='member' and active;
  elsif action='enable' then
    update choir_private.roster set active=true where student_id=target and role='member' and not active;
  elsif action in ('withdraw','restore') then
    update public.choir_scores set withdrawn=(action='withdraw') where id=target;
  else
    raise invalid_parameter_value using message='Invalid operation';
  end if;
  if not found then raise invalid_parameter_value using message='No matching record'; end if;
  return jsonb_build_object('ok',true,'code',issued);
end $$;
revoke all on function public.choir_manage(text,text,text) from public, anon, authenticated;
grant execute on function public.choir_manage(text,text,text) to authenticated;


alter table public.choir_scores enable row level security;
revoke all on public.choir_scores from public, anon, authenticated;
grant select (id, title, created_at, xml), insert (id, title, xml) on public.choir_scores to authenticated;
drop policy if exists choir_read on public.choir_scores;
create policy choir_read on public.choir_scores for select to authenticated
using (not withdrawn and (select public.my_choir_profile()) is not null);
drop policy if exists choir_publish on public.choir_scores;
create policy choir_publish on public.choir_scores for insert to authenticated
with check (created_by=(select auth.uid()) and (select public.my_choir_profile()->>'role')='admin');
commit;

-- 仅项目所有者在控制台私下维护名单，切勿把真实数据提交到代码仓库。
-- insert into choir_private.roster (student_id,full_name,role) values ('00000000','示例','member');
-- select student_id,full_name,role,activation_code from choir_private.roster where active and user_id is null;
-- update choir_private.roster set activation_code=default where student_id='00000000' and user_id is null;
-- update choir_private.roster set active=false where student_id='00000000';
