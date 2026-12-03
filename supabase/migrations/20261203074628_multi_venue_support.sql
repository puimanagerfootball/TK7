-- Run transactionally. Existing rows and headerless legacy clients remain at tk7.
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.match_days,public.tk7_signup_sessions in access exclusive mode;
create temporary table tk7_venue_migration_before on commit drop as
 select 'fixtures'::text as dataset,count(*) as row_count,md5(coalesce(string_agg((to_jsonb(t)-'venue_id')::text,'' order by match_date),'')) as fingerprint from public.match_days t
 union all select 'sessions',count(*),md5(coalesce(string_agg((to_jsonb(t)-'venue_id')::text,'' order by id),'')) from public.tk7_signup_sessions t;

create table public.tk7_venues (
 id text primary key check(id ~ '^[a-z][a-z0-9-]{0,63}$'),
 name text not null check(length(btrim(name)) between 1 and 80),
 map_url text not null check(length(map_url)<=2048 and map_url ~ '^https://(maps\.app\.goo\.gl|maps\.google\.com|www\.google\.com|www\.google\.co\.th|goo\.gl)/'),
 default_start_time time not null default '20:15',
 default_minutes integer not null default 8 check(default_minutes between 1 and 60),
 default_teams text[] not null default array['green','red','blue','black','yellow'] check(cardinality(default_teams) between 2 and 10 and default_teams<@array['green','red','white','blue','black','yellow','pink','orange','navy','purple']),
 default_template_id uuid references public.match_templates(id) on delete set null,
 is_primary boolean not null default false,
 is_visible boolean not null default true,
 updated_at timestamptz not null default now(),
 check(not is_primary or is_visible)
);
create unique index tk7_one_primary_venue on public.tk7_venues(is_primary) where is_primary;
create index tk7_venue_default_template_idx on public.tk7_venues(default_template_id);
insert into public.tk7_venues(id,name,map_url,is_primary) values('tk7','TK7 Stadium','https://maps.app.goo.gl/37K6rD4LqWA5Qz5KA',true);
-- Preserve valid defaults from the latest saved fixture; never edit that fixture.
do $$declare settings jsonb;teams text[];template uuid;minutes integer:=8;kickoff time:='20:15';
begin
 select t.settings into settings from public.match_days t where jsonb_typeof(t.settings)='object' and case when jsonb_typeof(t.schedule)='array' then jsonb_array_length(t.schedule)>0 else false end order by t.match_date desc limit 1;
 teams:=array['green','red','blue','black','yellow'];
 if settings->>'timePerMatch' ~ '^[0-9]{1,2}$' then
  if (settings->>'timePerMatch')::integer between 1 and 60 then minutes:=(settings->>'timePerMatch')::integer;end if;
 end if;
 if settings->>'startTime' ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:00)?$' then kickoff:=(settings->>'startTime')::time;end if;
 if jsonb_typeof(settings->'activeTeams')='array' then
  select array_agg(value) into teams from jsonb_array_elements_text(settings->'activeTeams');
  if teams is null or cardinality(teams) not between 2 and 10 or not(teams<@array['green','red','white','blue','black','yellow','pink','orange','navy','purple'])
   or (select count(distinct t) from unnest(teams) t)<>cardinality(teams) then teams:=array['green','red','blue','black','yellow'];end if;
 end if;
 if settings->>'templateId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
  select id into template from public.match_templates where id=(settings->>'templateId')::uuid and team_count=cardinality(teams);
 end if;
 update public.tk7_venues set default_start_time=kickoff,default_minutes=minutes,default_teams=teams,default_template_id=template where id='tk7';
end $$;
alter table public.tk7_venues enable row level security;
create policy tk7_venues_read on public.tk7_venues for select to anon,authenticated using(true);
revoke all on public.tk7_venues from public,anon,authenticated;
grant select on public.tk7_venues to anon,authenticated;
grant all on public.tk7_venues to service_role;

alter table public.match_days add column venue_id text not null default 'tk7' references public.tk7_venues(id);
alter table public.match_days drop constraint match_days_pkey;
alter table public.match_days add primary key(venue_id,match_date);
alter table public.tk7_signup_sessions add column venue_id text not null default 'tk7' references public.tk7_venues(id);
alter table public.tk7_signup_sessions drop constraint tk7_signup_sessions_group_id_match_date_environment_key;
alter table public.tk7_signup_sessions add constraint tk7_sessions_venue_date_key unique(group_id,environment,venue_id,match_date);
create index tk7_sessions_by_venue_date on public.tk7_signup_sessions(venue_id,match_date desc);

-- This is request context, not an authorization claim. Admin approval is still required.
-- Without the new header, old cached clients can only read/write the original venue.
create function public.tk7_requested_venue() returns text language sql stable
set search_path=pg_catalog as $$
 select coalesce(nullif(coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-tk7-venue',''),'tk7')
$$;
revoke all on function public.tk7_requested_venue() from public;
grant execute on function public.tk7_requested_venue() to anon,authenticated,service_role;
-- Realtime applies RLS outside a PostgREST request and has no request headers.
-- Fixtures are public; old REST clients remain scoped while Realtime can deliver filtered venues.
alter policy tk7_public_read_match_days on public.match_days using(nullif(current_setting('request.method',true),'') is null or venue_id=(select public.tk7_requested_venue()));
alter policy tk7_approved_admin_insert_match_days on public.match_days with check(public.is_approved_admin() and venue_id=(select public.tk7_requested_venue()));
alter policy tk7_approved_admin_update_match_days on public.match_days using(public.is_approved_admin() and venue_id=(select public.tk7_requested_venue())) with check(public.is_approved_admin() and venue_id=(select public.tk7_requested_venue()));
alter policy tk7_approved_admin_delete_match_days on public.match_days using(public.is_approved_admin() and venue_id=(select public.tk7_requested_venue()));

create function public.tk7_admin_save_venue(p_id text,p_name text,p_map_url text,p_start_time time,p_minutes integer,p_visible boolean,p_primary boolean,p_teams text[] default array['green','red','blue','black','yellow'],p_template uuid default null,p_version timestamptz default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare previous public.tk7_venues;
begin
 if auth.uid() is null or not public.is_superadmin() then raise exception 'Superadmin required'; end if;
 if p_id is null or p_id !~ '^[a-z][a-z0-9-]{0,63}$' or p_name is null or length(btrim(p_name)) not between 1 and 80
  or p_map_url is null or length(p_map_url)>2048 or p_map_url !~ '^https://(maps\.app\.goo\.gl|maps\.google\.com|www\.google\.com|www\.google\.co\.th|goo\.gl)/'
  or p_start_time is null or p_minutes is null or p_minutes not between 1 and 60 or p_visible is null or p_primary is null then raise exception 'Invalid venue'; end if;
 if p_primary and not p_visible then raise exception 'Primary venue must be visible'; end if;
 if p_teams is null or cardinality(p_teams) not between 2 and 10 or not(p_teams<@array['green','red','white','blue','black','yellow','pink','orange','navy','purple'])
  or (select count(distinct t) from unnest(p_teams) t)<>cardinality(p_teams) then raise exception 'Invalid default teams'; end if;
 if p_template is not null and not exists(select 1 from public.match_templates where id=p_template and team_count=cardinality(p_teams)) then raise exception 'Default template does not match team count'; end if;
 perform pg_advisory_xact_lock(hashtextextended('tk7.venue-settings',0));
 select * into previous from public.tk7_venues where id=p_id for update;
 if found and previous.updated_at is distinct from p_version then
  -- A retry after a lost creation response may acknowledge the identical result.
  if p_version is null and previous.name=btrim(p_name) and previous.map_url=p_map_url and previous.default_start_time=p_start_time
   and previous.default_minutes=p_minutes and previous.is_visible=p_visible and previous.is_primary=p_primary
   and previous.default_teams=p_teams and previous.default_template_id is not distinct from p_template then return to_jsonb(previous); end if;
  raise exception 'Venue changed; refresh first';
 end if;
 if not found and p_version is not null then raise exception 'Venue not found'; end if;
 if not p_primary and exists(select 1 from public.tk7_venues where id=p_id and is_primary) then
  raise exception 'Choose another primary venue first';
 end if;
 if p_primary then update public.tk7_venues set is_primary=false,updated_at=now() where is_primary and id<>p_id; end if;
 insert into public.tk7_venues(id,name,map_url,default_start_time,default_minutes,is_visible,is_primary,default_teams,default_template_id)
 values(p_id,btrim(p_name),p_map_url,p_start_time,p_minutes,p_visible,p_primary,p_teams,p_template)
 on conflict(id) do update set name=excluded.name,map_url=excluded.map_url,default_start_time=excluded.default_start_time,
  default_minutes=excluded.default_minutes,is_visible=excluded.is_visible,is_primary=excluded.is_primary,default_teams=excluded.default_teams,default_template_id=excluded.default_template_id,updated_at=now();
 return (select to_jsonb(v) from public.tk7_venues v where id=p_id);
end $$;
revoke all on function public.tk7_admin_save_venue(text,text,text,time,integer,boolean,boolean,text[],uuid,timestamptz) from public,anon;
grant execute on function public.tk7_admin_save_venue(text,text,text,time,integer,boolean,boolean,text[],uuid,timestamptz) to authenticated;

create function public.tk7_admin_overview(p_venue text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not public.is_approved_admin() then raise exception 'Admin required'; end if;
 if not exists(select 1 from public.tk7_venues where id=p_venue) then raise exception 'Venue not found'; end if;
 return jsonb_build_object(
  'settings',(select to_jsonb(x)||jsonb_build_object('group_name',(select group_name from public.tk7_line_groups g where g.group_id=x.group_id)) from public.tk7_line_settings x where x.id),
  'groups',coalesce((select jsonb_agg(g order by g.seen_at desc) from public.tk7_line_groups g),'[]'::jsonb),
  'venue',(select to_jsonb(v) from public.tk7_venues v where id=p_venue),
  'sessions',coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('venue',(select to_jsonb(v) from public.tk7_venues v where v.id=s.venue_id),'roster',public.tk7_read_roster(s.id),
   'log',coalesce((select jsonb_agg(l order by l.created_at desc) from (select actor_name,source,action,detail,created_at from public.tk7_signup_log where session_id=s.id order by created_at desc limit 3) l),'[]'::jsonb)) order by s.match_date desc)
   from public.tk7_signup_sessions s where s.venue_id=p_venue),'[]'::jsonb));
end $$;


revoke all on function public.tk7_admin_overview(text) from public,anon;
grant execute on function public.tk7_admin_overview(text) to authenticated;
create or replace function public.tk7_admin_overview() returns jsonb language plpgsql security definer
set search_path=pg_catalog,public as $$begin
 if not public.is_approved_admin() then raise exception 'Admin required';end if;
 return public.tk7_admin_overview('tk7');end$$;
revoke all on function public.tk7_admin_overview() from public,anon;
grant execute on function public.tk7_admin_overview() to authenticated;

create function public.tk7_admin_open_session(p_date date,p_time_per_match integer,p_start_time time,p_open boolean,p_venue text)
returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare cfg public.tk7_line_settings;sid uuid;
 all_colors text[]:=array['green','red','white','blue','black','yellow','pink','orange','navy','purple'];
begin
 if not public.is_approved_admin() then raise exception 'Admin required'; end if;
 if not exists(select 1 from public.tk7_venues where id=p_venue) then raise exception 'Venue not found'; end if;
 select * into cfg from public.tk7_line_settings where id;
 if cfg.group_id is null then raise exception 'Choose a LINE group first'; end if;
 if p_date is null or p_time_per_match is null or p_time_per_match not between 1 and 60 or p_start_time is null then raise exception 'Invalid session'; end if;
 perform pg_advisory_xact_lock(hashtextextended(cfg.group_id||p_date::text||cfg.environment||p_venue,0));
 update public.tk7_signup_sessions set time_per_match=p_time_per_match,start_time=p_start_time,is_open=coalesce(p_open,true),revision=revision+1
  where group_id=cfg.group_id and match_date=p_date and environment=cfg.environment and venue_id=p_venue returning id into sid;
 if sid is null then
  insert into public.tk7_signup_sessions(match_date,group_id,environment,venue_id,is_open,teams,time_per_match,start_time)
  values(p_date,cfg.group_id,cfg.environment,p_venue,coalesce(p_open,true),all_colors,p_time_per_match,p_start_time) returning id into sid;
 end if;
 return sid;
end $$;
revoke all on function public.tk7_admin_open_session(date,integer,time,boolean,text) from public,anon;
grant execute on function public.tk7_admin_open_session(date,integer,time,boolean,text) to authenticated;
create or replace function public.tk7_admin_open_session(p_date date,p_time_per_match integer,p_start_time time,p_open boolean default true)
returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$begin
 if not public.is_approved_admin() then raise exception 'Admin required';end if;
 return public.tk7_admin_open_session(p_date,p_time_per_match,p_start_time,p_open,'tk7');end
$$;
revoke all on function public.tk7_admin_open_session(date,integer,time,boolean) from public,anon;
grant execute on function public.tk7_admin_open_session(date,integer,time,boolean) to authenticated;

create or replace function public.tk7_admin_recolor_fixture(p_session uuid,p_from text,p_to text,p_revision bigint,p_updated_at timestamptz,p_schedule jsonb,p_settings jsonb)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare s public.tk7_signup_sessions;
begin
 if auth.uid() is null or not public.is_approved_admin() then raise exception 'Admin required'; end if;
 select * into s from public.tk7_signup_sessions where id=p_session for update;
 if not found then raise exception 'Session not found'; end if;
 if not exists(select 1 from public.tk7_line_settings c where c.id and c.group_id=s.group_id and c.environment=s.environment) then raise exception 'Session unavailable'; end if;
 if not s.is_open then raise exception 'Registration closed'; end if;
 if s.revision is distinct from p_revision then raise exception 'Roster changed; refresh first'; end if;
 if p_updated_at is null then
  if exists(select 1 from public.match_days where venue_id=s.venue_id and match_date=s.match_date) then raise exception 'Fixture changed; refresh first'; end if;
 else
  update public.match_days set schedule=p_schedule,settings=p_settings where venue_id=s.venue_id and match_date=s.match_date and updated_at=p_updated_at;
  if not found then raise exception 'Fixture changed; refresh first'; end if;
 end if;
 perform public.tk7_admin_recolor(p_session,p_from,p_to);
 perform public.tk7_admin_log(s.id,'recolor','เปลี่ยนสีทั้งทีม: '||p_from||' → '||p_to);
 return p_updated_at is not null;
end $$;
revoke all on function public.tk7_admin_recolor_fixture(uuid,text,text,bigint,timestamptz,jsonb,jsonb) from public,anon;
grant execute on function public.tk7_admin_recolor_fixture(uuid,text,text,bigint,timestamptz,jsonb,jsonb) to authenticated;

-- Scope the retired date-based compatibility API to the original venue as well.
do $$declare definition text;
begin
 select pg_get_functiondef('public.tk7_admin_session(date,text,text,boolean,text[])'::regprocedure) into definition;
 if position('where group_id=p_group and match_date=p_date and environment=p_environment' in definition)=0 then raise exception 'Unexpected legacy session function; review migration'; end if;
 definition:=replace(definition,'where group_id=p_group and match_date=p_date and environment=p_environment','where venue_id=''tk7'' and group_id=p_group and match_date=p_date and environment=p_environment');
 execute definition;
 select pg_get_functiondef('public.tk7_admin_set_group(text,text,boolean)'::regprocedure) into definition;
 if position('b.match_date=a.match_date' in definition)=0 then raise exception 'Unexpected group function; review migration'; end if;
 execute replace(definition,'b.match_date=a.match_date','b.match_date=a.match_date and b.venue_id=a.venue_id');
end $$;

do $$begin
 if exists(select 1 from tk7_venue_migration_before b where
  b.dataset='fixtures' and (b.row_count<>(select count(*) from public.match_days) or b.fingerprint<>(select md5(coalesce(string_agg((to_jsonb(t)-'venue_id')::text,'' order by match_date),'')) from public.match_days t)) or
  b.dataset='sessions' and (b.row_count<>(select count(*) from public.tk7_signup_sessions) or b.fingerprint<>(select md5(coalesce(string_agg((to_jsonb(t)-'venue_id')::text,'' order by id),'')) from public.tk7_signup_sessions t))) then
  raise exception 'Existing data changed; migration aborted';
 end if;
end $$;

notify pgrst, 'reload schema';
