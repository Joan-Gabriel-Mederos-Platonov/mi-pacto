begin;
create schema if not exists pact_private;
revoke all on schema pact_private from public, anon, authenticated;
create table public.profiles (
 user_id uuid primary key references auth.users on delete cascade,
 name text not null default '' check(length(name)<=60),
 zone text not null, since date not null check(extract(isodow from since)=1),
 dark boolean not null default false, points boolean not null default false,
 purpose text not null default '' check(length(purpose)<=280),
 alerts jsonb not null default '{"daily":"","sunday":"","breakMinutes":0,"desktop":false}' check(jsonb_typeof(alerts)='object')
);
create table public.habits (
 user_id uuid references public.profiles on delete cascade, id uuid not null,
 name text not null check(length(trim(name)) between 1 and 80), icon text not null, color text not null,
 target smallint not null check(target between 1 and 7), minimum smallint not null check(minimum between 1 and target),
 cap smallint check(cap between target and 7), weight integer not null check(weight between 1 and 999),
 archived boolean not null default false, essential boolean not null default true,
 started date not null check(extract(isodow from started)=1),
 created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.marks (
 user_id uuid, id text, habit_id uuid not null, day date not null,
 primary key(user_id,id), foreign key(user_id,habit_id) references public.habits on delete cascade,
 unique(user_id,habit_id,day), check(id=habit_id::text||'_'||to_char(day,'YYYY-MM-DD'))
);
create index marks_user_day on public.marks(user_id,day);
create index habits_active on public.habits(user_id,started) where not archived;
create table public.weeks (
 user_id uuid references public.profiles on delete cascade, id date check(extract(isodow from id)=1),
 habits jsonb not null, marks jsonb not null, primary key(user_id,id)
);
create table public.goals (
 user_id uuid references public.profiles on delete cascade, id uuid, name text not null check(length(trim(name)) between 1 and 100),
 due date not null, progress smallint not null check(progress between 0 and 100),
 revisions date[] not null default '{}', award boolean not null default false,
 completed date, check((progress=100)=(completed is not null)), primary key(user_id,id)
);
create index goals_due on public.goals(user_id,due);
create table public.cycles (
 user_id uuid references public.profiles on delete cascade, id uuid, name text not null check(length(trim(name)) between 1 and 80),
 start_at date not null, end_at date not null check(end_at between start_at and start_at+3660), primary key(user_id,id)
);
create table public.reflections (
 user_id uuid references public.profiles on delete cascade, id text, favorite boolean not null,
 note text not null check(length(note)<=160), primary key(user_id,id)
);
create table public.awards (
 user_id uuid references public.profiles on delete cascade, id text, name text not null, day date not null, primary key(user_id,id)
);
do $$
declare t text;
begin
 foreach t in array array['profiles','habits','marks','weeks','cycles','goals','reflections','awards'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated, public',t);
  execute format('grant select on public.%I to authenticated',t);
  if t not in ('weeks','profiles') then
   execute format('grant insert,update,delete on public.%I to authenticated',t);
  end if;
  execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',t);
 end loop;
end$$;
grant update(name,zone,dark,points,purpose,alerts) on public.profiles to authenticated;

-- One lock per account. A snapshot contains both rules and evidence.
create function pact_private.close_weeks(owner_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare p public.profiles; current_week date; w date;
begin
 select * into p from public.profiles where user_id=owner_id for update;
 if not found then return; end if;
 current_week:=date_trunc('week',now() at time zone p.zone)::date;
 select coalesce(max(id)+7,p.since) into w from public.weeks where user_id=owner_id;
 while w<current_week loop
  insert into public.weeks(user_id,id,habits,marks)
  select owner_id,w,
  coalesce((select jsonb_agg(to_jsonb(h)-'user_id'-'created_at' order by h.created_at) from public.habits h
   where h.user_id=owner_id and not h.archived and h.started<=w),'[]'),
  coalesce((select jsonb_agg(to_jsonb(m)-'user_id') from public.marks m
   join public.habits h on h.user_id=m.user_id and h.id=m.habit_id
   where m.user_id=owner_id and m.day between w and w+6 and not h.archived and h.started<=w),'[]')
  on conflict do nothing;
  w:=w+7;
 end loop;
end$$;
create function pact_private.guard_week() returns trigger language plpgsql security definer set search_path='' as $$
declare u uuid; today date;
begin
 u:=case when tg_op='DELETE' then old.user_id else new.user_id end;
 perform pact_private.close_weeks(u);
 if tg_table_name='profiles' then
  if not exists(select 1 from pg_timezone_names where name=new.zone) then raise exception 'Invalid time zone'; end if;
 elsif tg_table_name='marks' then
  select (now() at time zone zone)::date into today from public.profiles where user_id=u;
  if tg_op='UPDATE' and (old.day<>new.day or old.habit_id<>new.habit_id) then raise exception 'Immutable mark'; end if;
  if tg_op<>'DELETE' and (new.day not between date_trunc('week',today)::date and today
    or exists(select from public.weeks where user_id=u and id=date_trunc('week',today)::date)
    or not exists(select from public.habits where user_id=u and id=new.habit_id and not archived and started<=new.day))
  then raise exception 'Invalid day or habit'; end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end$$;
create trigger freeze_rules before update or delete or insert on public.habits for each row execute function pact_private.guard_week();
create trigger freeze_marks before update or delete or insert on public.marks for each row execute function pact_private.guard_week();
create trigger freeze_zone before update of zone on public.profiles for each row execute function pact_private.guard_week();

create function public.open_pact(tz text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from pg_timezone_names where name=tz) then raise exception 'Invalid time zone'; end if;
 insert into public.profiles(user_id,zone,since) values(u,tz,date_trunc('week',now() at time zone tz)::date) on conflict do nothing;
 perform pact_private.close_weeks(u);
 return jsonb_build_object(
 'profile',(select to_jsonb(p)-'user_id' from public.profiles p where p.user_id=u),
 'habits',coalesce((select jsonb_agg(to_jsonb(h)-'user_id'-'created_at' order by created_at) from public.habits h where user_id=u),'[]'),
 'weeks',coalesce((select jsonb_agg(to_jsonb(w)-'user_id' order by id) from public.weeks w where user_id=u),'[]'),
 'marks',coalesce((select jsonb_agg(to_jsonb(m)-'user_id') from public.marks m join public.profiles p using(user_id)
  where m.user_id=u and m.day>=date_trunc('week',now() at time zone p.zone)::date),'[]'),
 'goals',coalesce((select jsonb_agg(to_jsonb(g)-'user_id' order by due) from public.goals g where user_id=u),'[]'),
 'cycles',coalesce((select jsonb_agg(to_jsonb(c)-'user_id' order by start_at) from public.cycles c where user_id=u),'[]'),
 'reflections',coalesce((select jsonb_agg(to_jsonb(r)-'user_id') from public.reflections r where user_id=u),'[]'),
 'awards',coalesce((select jsonb_agg(to_jsonb(a)-'user_id' order by day) from public.awards a where user_id=u),'[]'));
end$$;
revoke execute on function public.open_pact(text) from public, anon;
grant execute on function public.open_pact(text) to authenticated;
revoke execute on all functions in schema pact_private from public, anon, authenticated;
commit;
