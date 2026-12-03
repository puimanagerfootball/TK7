-- Separate platform authority, ownership and venue operations. Run transactionally.
set local lock_timeout='5s';
set local statement_timeout='30s';
lock table public.match_days,public.tk7_signup_sessions,public.tk7_venues,public.match_templates in access exclusive mode;
create temporary table tk7_organization_before(dataset text,rows bigint,fingerprint text) on commit drop;
do $$declare tab text;begin foreach tab in array array['match_days','tk7_signup_sessions','tk7_venues','match_templates'] loop
 execute format('insert into tk7_organization_before select %L,count(*),md5(coalesce(string_agg((to_jsonb(t)-''organization_id'')::text,'''' order by (to_jsonb(t)-''organization_id'')::text),'''')) from public.%I t',tab,tab);
end loop;end$$;
create schema if not exists tk7_private;
revoke all on schema tk7_private from public;
grant usage on schema tk7_private to anon,authenticated,service_role;

create table public.tk7_organizations(
 id text primary key default ('org-'||gen_random_uuid()::text),
 owner_id uuid not null unique references public.profiles(id),
 name text not null check(length(btrim(name)) between 1 and 80),
 status text not null default 'pending' check(status in ('pending','active','suspended','rejected')),
 plan_name text not null default 'รออนุมัติ' check(length(plan_name) between 1 and 80),
 max_venues integer not null default 2 check(max_venues between 1 and 100),
 max_admins integer not null default 5 check(max_admins between 0 and 100),
 expires_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 reviewed_by uuid references public.profiles(id)
);
insert into public.tk7_organizations(id,owner_id,name,status,plan_name,max_venues,max_admins)
 select 'tk7',id,'TK7','active','ผู้ก่อตั้ง',100,100 from public.profiles where role='superadmin' and status='approved' order by created_at,id limit 1;
do $$begin if not exists(select 1 from public.tk7_organizations where id='tk7') then raise exception 'Existing platform owner required';end if;end$$;
alter table public.tk7_venues add column organization_id text not null default 'tk7' references public.tk7_organizations(id);
drop index public.tk7_one_primary_venue;
create unique index tk7_one_primary_per_organization on public.tk7_venues(organization_id) where is_primary;
create index tk7_venues_organization_idx on public.tk7_venues(organization_id,id);
create table public.tk7_venue_admins(
 venue_id text not null references public.tk7_venues(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),added_by uuid references public.profiles(id),
 primary key(venue_id,user_id)
);
create index tk7_admin_venues_by_user on public.tk7_venue_admins(user_id,venue_id);
-- Preserve the pre-platform approved administrators' existing TK7 access only.
insert into public.tk7_venue_admins(venue_id,user_id)
 select v.id,p.id from public.tk7_venues v cross join public.profiles p where v.organization_id='tk7' and p.role='admin' and p.status='approved';
alter table public.match_templates add column organization_id text not null default 'tk7' references public.tk7_organizations(id);
create index tk7_templates_by_organization on public.match_templates(organization_id);

create function tk7_private.organization_active(p_org text) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select 1 from public.tk7_organizations where id=p_org and status='active' and (expires_at is null or expires_at>now()))
$$;
create function tk7_private.owns_organization(p_org text) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select auth.uid() is not null and exists(select 1 from public.tk7_organizations o join public.profiles p on p.id=o.owner_id where o.id=p_org and o.owner_id=auth.uid() and p.status<>'rejected')
$$;
create function tk7_private.can_admin_venue(p_venue text) returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$
 select auth.uid() is not null and (public.is_superadmin() or exists(
  select 1 from public.tk7_venues v join public.tk7_organizations o on o.id=v.organization_id join public.profiles p on p.id=auth.uid()
  where v.id=p_venue and p.status<>'rejected' and tk7_private.organization_active(o.id)
  and (o.owner_id=auth.uid() or exists(select 1 from public.tk7_venue_admins a where a.venue_id=v.id and a.user_id=auth.uid()))))
$$;
create function tk7_private.can_view_venue(p_venue text) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select auth.uid() is not null and (public.is_superadmin() or exists(
  select 1 from public.tk7_venues v join public.tk7_organizations o on o.id=v.organization_id join public.profiles p on p.id=auth.uid()
  where v.id=p_venue and p.status<>'rejected' and (o.owner_id=auth.uid() or exists(select 1 from public.tk7_venue_admins a where a.venue_id=v.id and a.user_id=auth.uid()))))
$$;
create function tk7_private.can_configure_venue(p_venue text) returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$
 select auth.uid() is not null and (public.is_superadmin() or exists(select 1 from public.tk7_venues v where v.id=p_venue and tk7_private.owns_organization(v.organization_id) and tk7_private.organization_active(v.organization_id)))
$$;
create function tk7_private.requested_organization() returns text language sql stable security definer set search_path=pg_catalog,public as $$
 select organization_id from public.tk7_venues where id=public.tk7_requested_venue()
$$;
create function tk7_private.venue_active(p_venue text) returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$
 select exists(select 1 from public.tk7_venues v where v.id=p_venue and tk7_private.organization_active(v.organization_id))
$$;
create function tk7_private.can_upload_media() returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$
 select auth.uid() is not null and (public.is_superadmin() or exists(select 1 from public.tk7_venues v where tk7_private.can_admin_venue(v.id)))
$$;
create function tk7_private.own_email_matches(p_email text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select auth.uid() is not null and exists(select 1 from auth.users u where u.id=auth.uid() and lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null)
$$;
create function tk7_private.assert_session_admin(p_session uuid) returns void language plpgsql stable security definer set search_path=pg_catalog,public,tk7_private as $$
begin
 if not exists(select 1 from public.tk7_signup_sessions s where s.id=p_session and tk7_private.can_admin_venue(s.venue_id)) then raise exception 'Venue access denied';end if;
end$$;
revoke all on all functions in schema tk7_private from public,anon,authenticated,service_role;
-- Only predicates evaluated directly by client RLS policies are executable by clients.
-- Ownership lookups, subscription helpers and session assertions remain owner-only.
grant execute on function tk7_private.can_view_venue(text),tk7_private.requested_organization(),tk7_private.venue_active(text) to anon,authenticated;
grant execute on function tk7_private.can_admin_venue(text),tk7_private.can_upload_media(),tk7_private.own_email_matches(text) to authenticated;
alter policy profiles_insert_own_pending on public.profiles with check(id=(select auth.uid()) and role='admin' and status='pending' and tk7_private.own_email_matches(email));
-- Existing clients cannot gain access to another owner's venue by changing a header.
create or replace function public.is_approved_admin() returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$select tk7_private.can_admin_venue(public.tk7_requested_venue())$$;
alter policy tk7_public_read_match_days on public.match_days using(
 ((select nullif(current_setting('request.method',true),'')) is null or venue_id=(select public.tk7_requested_venue()))
 and (tk7_private.venue_active(venue_id) or tk7_private.can_view_venue(venue_id)));
alter policy tk7_approved_admin_insert_match_days on public.match_days with check(venue_id=(select public.tk7_requested_venue()) and tk7_private.can_admin_venue(venue_id));
alter policy tk7_approved_admin_update_match_days on public.match_days using(venue_id=(select public.tk7_requested_venue()) and tk7_private.can_admin_venue(venue_id)) with check(venue_id=(select public.tk7_requested_venue()) and tk7_private.can_admin_venue(venue_id));
alter policy tk7_approved_admin_delete_match_days on public.match_days using(venue_id=(select public.tk7_requested_venue()) and tk7_private.can_admin_venue(venue_id));
alter table public.tk7_organizations enable row level security;
alter table public.tk7_venue_admins enable row level security;
revoke all on public.tk7_organizations,public.tk7_venue_admins from public,anon,authenticated;
grant all on public.tk7_organizations,public.tk7_venue_admins to service_role;
-- Public catalog access is through a scoped RPC; direct table access is management only.
alter policy tk7_venues_read on public.tk7_venues using(tk7_private.can_view_venue(id));
alter policy tk7_public_read_match_templates on public.match_templates using(organization_id=(select tk7_private.requested_organization()));
alter policy tk7_approved_admin_insert_match_templates on public.match_templates with check(organization_id=(select tk7_private.requested_organization()) and (select public.is_approved_admin()));
alter policy tk7_approved_admin_update_match_templates on public.match_templates using(organization_id=(select tk7_private.requested_organization()) and (select public.is_approved_admin())) with check(organization_id=(select tk7_private.requested_organization()) and (select public.is_approved_admin()));
alter policy tk7_approved_admin_delete_match_templates on public.match_templates using(organization_id=(select tk7_private.requested_organization()) and (select public.is_approved_admin()));
-- Storage requests do not carry the venue header; ownership of each object is still required.
do $$declare rule text;begin
 if to_regclass('storage.objects') is not null then
  execute 'alter policy tk7_media_owner_insert on storage.objects with check(bucket_id=''tk7-tactics-media'' and (storage.foldername(name))[1]=(select auth.uid())::text and (select tk7_private.can_upload_media()))';
  foreach rule in array array['tk7_media_owner_read','tk7_media_owner_delete'] loop
   execute format('alter policy %I on storage.objects using(bucket_id=''tk7-tactics-media'' and (storage.foldername(name))[1]=(select auth.uid())::text and (select tk7_private.can_upload_media()))',rule);
  end loop;
 end if;
end$$;

create function public.tk7_venue_catalog(p_venue text default null) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,tk7_private as $$
declare target_org text;
begin
 if p_venue is not null then select organization_id into target_org from public.tk7_venues where id=p_venue;end if;
 return coalesce((select jsonb_agg(to_jsonb(v)||jsonb_build_object('can_manage',tk7_private.can_admin_venue(v.id),'can_configure',tk7_private.can_configure_venue(v.id)) order by v.organization_id,v.is_primary desc,v.name)
 from public.tk7_venues v where tk7_private.owns_organization(v.organization_id)
 or (exists(select 1 from public.tk7_venue_admins a join public.profiles p on p.id=a.user_id where a.venue_id=v.id and a.user_id=auth.uid() and p.status<>'rejected')) or
 (tk7_private.organization_active(v.organization_id) and (v.is_visible or v.id=p_venue) and v.organization_id=coalesce(target_org,'tk7'))),'[]'::jsonb);
end$$;
create function public.tk7_my_account() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,tk7_private as $$
begin
 if auth.uid() is null then raise exception 'Sign in required';end if;
 return jsonb_build_object('platform_admin',public.is_superadmin(),
 'organizations',coalesce((select jsonb_agg(to_jsonb(o) order by created_at) from public.tk7_organizations o where owner_id=auth.uid()),'[]'::jsonb),
 'venues',coalesce((select jsonb_agg(to_jsonb(v)||jsonb_build_object('can_configure',tk7_private.can_configure_venue(v.id)) order by v.name) from public.tk7_venues v join public.tk7_organizations o on o.id=v.organization_id where o.owner_id=auth.uid() or exists(select 1 from public.tk7_venue_admins a where a.venue_id=v.id and a.user_id=auth.uid())),'[]'::jsonb),
 'admins',coalesce((select jsonb_agg(jsonb_build_object('venue_id',a.venue_id,'user_id',a.user_id,'email',u.email,'name',p.display_name)) from public.tk7_venue_admins a join public.tk7_venues v on v.id=a.venue_id join public.profiles p on p.id=a.user_id join auth.users u on u.id=a.user_id where tk7_private.owns_organization(v.organization_id)),'[]'::jsonb));
end$$;
create function public.tk7_request_organization(p_name text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare result public.tk7_organizations;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p join auth.users u on u.id=p.id where p.id=auth.uid() and p.status<>'rejected' and u.email_confirmed_at is not null) then raise exception 'Account required';end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 80 then raise exception 'Invalid organization name';end if;
 perform pg_advisory_xact_lock(hashtextextended('tk7.application.'||auth.uid()::text,0));
 select * into result from public.tk7_organizations where owner_id=auth.uid();
 if found then return to_jsonb(result);end if;
 insert into public.tk7_organizations(owner_id,name) values(auth.uid(),btrim(p_name)) returning * into result;
 return to_jsonb(result);
end$$;
create function public.tk7_platform_accounts() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or not public.is_superadmin() then raise exception 'Platform admin required';end if;
 return coalesce((select jsonb_agg(to_jsonb(o)||jsonb_build_object('owner_email',u.email,'owner_name',p.display_name,'venue_count',(select count(*) from public.tk7_venues v where v.organization_id=o.id),'admin_count',(select count(distinct a.user_id) from public.tk7_venue_admins a join public.tk7_venues v on v.id=a.venue_id where v.organization_id=o.id)) order by o.created_at desc) from public.tk7_organizations o join public.profiles p on p.id=o.owner_id join auth.users u on u.id=o.owner_id),'[]'::jsonb);
end$$;
create function public.tk7_set_subscription(p_org text,p_status text,p_plan text,p_venues integer,p_admins integer,p_expires timestamptz,p_version timestamptz) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare previous public.tk7_organizations;
begin
 if auth.uid() is null or not public.is_superadmin() then raise exception 'Platform admin required';end if;
 select * into previous from public.tk7_organizations where id=p_org for update;
 if not found or previous.updated_at is distinct from p_version then raise exception 'Account changed; refresh first';end if;
 if p_status is null or p_status not in ('pending','active','suspended','rejected') or p_plan is null or length(btrim(p_plan)) not between 1 and 80 or p_venues is null or p_venues not between 1 and 100 or p_admins is null or p_admins not between 0 and 100 then raise exception 'Invalid subscription';end if;
 if p_status='active' and p_expires is not null and p_expires<=now() then raise exception 'Expiry must be in the future';end if;
 if p_org='tk7' and (p_status<>'active' or p_expires is not null) then raise exception 'Founder workspace must remain active';end if;
 if p_venues<(select count(*) from public.tk7_venues where organization_id=p_org) or p_admins<(select count(distinct a.user_id) from public.tk7_venue_admins a join public.tk7_venues v on v.id=a.venue_id where v.organization_id=p_org) then raise exception 'Limits below current usage';end if;
 update public.tk7_organizations set status=p_status,plan_name=btrim(p_plan),max_venues=p_venues,max_admins=p_admins,expires_at=p_expires,reviewed_by=auth.uid(),updated_at=clock_timestamp() where id=p_org returning * into previous;
 return to_jsonb(previous);
end$$;
create function public.tk7_assign_venue_admin(p_venue text,p_email text,p_remove boolean default false) returns void language plpgsql security definer set search_path=pg_catalog,public,tk7_private as $$
declare org public.tk7_organizations;target uuid;
begin
 select o.* into org from public.tk7_organizations o join public.tk7_venues v on v.organization_id=o.id where v.id=p_venue for update of o;
 if not found or auth.uid() is null or not(public.is_superadmin() or (tk7_private.owns_organization(org.id) and tk7_private.organization_active(org.id))) then raise exception 'Owner required';end if;
 if p_email is null or length(p_email)>320 then raise exception 'Invalid administrator email';end if;
 if (select count(*) from public.profiles p join auth.users u on u.id=p.id where lower(u.email)=lower(btrim(p_email)) and p.status<>'rejected' and u.email_confirmed_at is not null)<>1 then raise exception 'Registered account not found';end if;
 select p.id into target from public.profiles p join auth.users u on u.id=p.id where lower(u.email)=lower(btrim(p_email)) and p.status<>'rejected' and u.email_confirmed_at is not null;
 if target=org.owner_id then raise exception 'Owner already has access';end if;
 if coalesce(p_remove,false) then delete from public.tk7_venue_admins where venue_id=p_venue and user_id=target;return;end if;
 if not exists(select 1 from public.tk7_venue_admins a join public.tk7_venues v on v.id=a.venue_id where v.organization_id=org.id and a.user_id=target)
 and (select count(distinct a.user_id) from public.tk7_venue_admins a join public.tk7_venues v on v.id=a.venue_id where v.organization_id=org.id)>=org.max_admins then raise exception 'Administrator limit reached';end if;
 insert into public.tk7_venue_admins(venue_id,user_id,added_by) values(p_venue,target,auth.uid()) on conflict do nothing;
end$$;

-- The old venue writer remains a compatibility wrapper, never a bypass.
create function public.tk7_save_owned_venue(p_org text,p_id text,p_name text,p_map_url text,p_start_time time,p_minutes integer,p_visible boolean,p_primary boolean,p_teams text[],p_template uuid,p_version timestamptz) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,tk7_private as $$
declare org public.tk7_organizations;previous public.tk7_venues;
begin
 select * into org from public.tk7_organizations where id=p_org for update;
 if not found or auth.uid() is null or not(public.is_superadmin() or (tk7_private.owns_organization(p_org) and tk7_private.organization_active(p_org))) then raise exception 'Owner required';end if;
 if p_id is null or p_id!~'^[a-z][a-z0-9-]{0,63}$' or p_name is null or length(btrim(p_name)) not between 1 and 80 or p_map_url is null or length(p_map_url)>2048 or p_map_url!~'^https://(maps\.app\.goo\.gl|maps\.google\.com|www\.google\.com|www\.google\.co\.th|goo\.gl)/'
 or p_start_time is null or p_minutes is null or p_minutes not between 1 and 60 or p_visible is null or p_primary is null then raise exception 'Invalid venue';end if;
 if p_primary and not p_visible then raise exception 'Primary venue must be visible';end if;
 if p_teams is null or cardinality(p_teams) not between 2 and 10 or not(p_teams<@array['green','red','white','blue','black','yellow','pink','orange','navy','purple']) or (select count(distinct t) from unnest(p_teams) t)<>cardinality(p_teams) then raise exception 'Invalid default teams';end if;
 if p_template is not null and not exists(select 1 from public.match_templates where id=p_template and organization_id=p_org and team_count=cardinality(p_teams)) then raise exception 'Default template does not match organization or team count';end if;
 select * into previous from public.tk7_venues where id=p_id for update;
 if found then
  if previous.organization_id<>p_org then raise exception 'Venue access denied';end if;
  if previous.updated_at is distinct from p_version then
   if p_version is null and previous.name=btrim(p_name) and previous.map_url=p_map_url and previous.default_start_time=p_start_time and previous.default_minutes=p_minutes and previous.is_visible=p_visible and previous.is_primary=p_primary and previous.default_teams=p_teams and previous.default_template_id is not distinct from p_template then return to_jsonb(previous);end if;
   raise exception 'Venue changed; refresh first';
  end if;
  if previous.is_primary and not p_primary then raise exception 'Choose another primary venue first';end if;
 else
  if p_version is not null then raise exception 'Venue not found';end if;
  if (select count(*) from public.tk7_venues where organization_id=p_org)>=org.max_venues then raise exception 'Venue limit reached';end if;
  if not exists(select 1 from public.tk7_venues where organization_id=p_org) then p_primary:=true;p_visible:=true;end if;
 end if;
 if p_primary then update public.tk7_venues set is_primary=false,updated_at=clock_timestamp() where organization_id=p_org and is_primary and id<>p_id;end if;
 insert into public.tk7_venues(id,organization_id,name,map_url,default_start_time,default_minutes,is_visible,is_primary,default_teams,default_template_id)
 values(p_id,p_org,btrim(p_name),p_map_url,p_start_time,p_minutes,p_visible,p_primary,p_teams,p_template)
 on conflict(id) do update set name=excluded.name,map_url=excluded.map_url,default_start_time=excluded.default_start_time,default_minutes=excluded.default_minutes,is_visible=excluded.is_visible,is_primary=excluded.is_primary,default_teams=excluded.default_teams,default_template_id=excluded.default_template_id,updated_at=clock_timestamp();
 return (select to_jsonb(v) from public.tk7_venues v where id=p_id);
end$$;
create or replace function public.tk7_admin_save_venue(p_id text,p_name text,p_map_url text,p_start_time time,p_minutes integer,p_visible boolean,p_primary boolean,p_teams text[] default array['green','red','blue','black','yellow'],p_template uuid default null,p_version timestamptz default null) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare org text;
begin
 select organization_id into org from public.tk7_venues where id=p_id;
 return public.tk7_save_owned_venue(coalesce(org,'tk7'),p_id,p_name,p_map_url,p_start_time,p_minutes,p_visible,p_primary,p_teams,p_template,p_version);
end$$;

-- Enforce target-session authorization in every existing registration/admin operation.
do $$declare fn record;definition text;seen integer:=0;
begin
 for fn in select oid,proname,prosrc,proargnames from pg_proc where pronamespace='public'::regnamespace and proname like 'tk7_admin_%' loop
  if 'p_session'=any(fn.proargnames) then
   definition:=pg_get_functiondef(fn.oid);
   if definition!~*'LANGUAGE plpgsql' then raise exception 'Review non-PLpgSQL session function: %',fn.proname;end if;
   execute regexp_replace(definition,'\mbegin\M','begin perform tk7_private.assert_session_admin(p_session);','i');seen:=seen+1;
  end if;
 end loop;
 if seen<10 then raise exception 'Expected session functions missing';end if;
 -- Parameterized venue RPCs authorize the parameter, not just a request header.
 for fn in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in ('tk7_admin_open_session','tk7_admin_overview') and 'p_venue'=any(proargnames) loop
  definition:=pg_get_functiondef(fn.oid);
  definition:=replace(definition,'if not public.is_approved_admin() then','if not tk7_private.can_admin_venue(p_venue) then');
  if fn.proname='tk7_admin_open_session' then
   definition:=replace(definition,'select * into cfg from public.tk7_line_settings where id;',
    'select * into cfg from public.tk7_line_settings where id; if (select organization_id from public.tk7_venues where id=p_venue)<>''tk7'' then cfg.group_id:=''tenant:''||(select organization_id from public.tk7_venues where id=p_venue);cfg.environment:=''production'';end if;');
  else
   definition:=replace(definition,'''settings'',(select to_jsonb(x)', '''settings'',case when public.is_superadmin() then (select to_jsonb(x)');
   definition:=replace(definition,'from public.tk7_line_settings x where x.id),','from public.tk7_line_settings x where x.id) else jsonb_build_object(''group_id'',''tenant:''||(select organization_id from public.tk7_venues where id=p_venue),''environment'',''production'',''push_summary'',false) end,');
   definition:=replace(definition,'''groups'',coalesce((select jsonb_agg(g order by g.seen_at desc) from public.tk7_line_groups g),''[]''::jsonb),','''groups'',case when public.is_superadmin() then coalesce((select jsonb_agg(g order by g.seen_at desc) from public.tk7_line_groups g),''[]''::jsonb) else ''[]''::jsonb end,');
  end if;
  execute definition;
 end loop;
 -- Global legacy settings and date-only session creation remain platform-only.
 for fn in select oid from pg_proc where pronamespace='public'::regnamespace and proname in ('tk7_admin_set_group','tk7_admin_set_push','tk7_admin_session') loop
  execute replace(pg_get_functiondef(fn.oid),'if not public.is_approved_admin() then','if not public.is_superadmin() then');
 end loop;
end$$;

-- Service-only public registration context. No account/email/membership data leaves the API.
create function public.tk7_signup_context(p_venue text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,tk7_private as $$
declare venue public.tk7_venues;cfg public.tk7_line_settings;
begin
 select * into venue from public.tk7_venues where id=p_venue;
 if not found or not tk7_private.organization_active(venue.organization_id) then raise exception 'Venue unavailable';end if;
 select * into cfg from public.tk7_line_settings where id;
 if venue.organization_id<>'tk7' then cfg.group_id:='tenant:'||venue.organization_id;cfg.environment:='production';end if;
 return jsonb_build_object('group',cfg.group_id,'environment',cfg.environment,'venue',to_jsonb(venue),
 'venues',coalesce((select jsonb_agg(to_jsonb(v) order by is_primary desc,name) from public.tk7_venues v where v.organization_id=venue.organization_id and (v.is_visible or v.id=venue.id)),'[]'::jsonb));
end$$;
revoke all on function public.tk7_signup_context(text) from public,anon,authenticated;
grant execute on function public.tk7_signup_context(text) to service_role;
do $$declare fn record;begin
 for fn in select oid::regprocedure signature,proname from pg_proc where pronamespace='public'::regnamespace and proname in ('tk7_venue_catalog','tk7_my_account','tk7_request_organization','tk7_platform_accounts','tk7_set_subscription','tk7_assign_venue_admin','tk7_save_owned_venue') loop
  execute format('revoke all on function %s from public,anon,authenticated',fn.signature);
  execute format('grant execute on function %s to authenticated',fn.signature);
 end loop;
end$$;
grant execute on function public.tk7_venue_catalog(text) to anon;
-- Recheck subscription status inside the existing signup write transaction as well.
create or replace function public.tk7_require_open_signup() returns trigger language plpgsql set search_path=pg_catalog,public,tk7_private as $$
declare session_row public.tk7_signup_sessions;
begin
 select * into session_row from public.tk7_signup_sessions where id=new.session_id for share;
 if not found or not session_row.is_open or not tk7_private.venue_active(session_row.venue_id)
 or session_row.match_date+coalesce(session_row.start_time,time '20:00')<=(clock_timestamp() at time zone 'Asia/Bangkok') then raise exception 'Registration closed';end if;
 return new;
end$$;
revoke all on function public.tk7_require_open_signup() from public,anon,authenticated;
do $$declare previous record;current_count bigint;current_fingerprint text;begin
 for previous in select * from tk7_organization_before loop
  execute format('select count(*),md5(coalesce(string_agg((to_jsonb(t)-''organization_id'')::text,'''' order by (to_jsonb(t)-''organization_id'')::text),'''')) from public.%I t',previous.dataset) into current_count,current_fingerprint;
  if current_count<>previous.rows or current_fingerprint<>previous.fingerprint then raise exception 'Existing data changed; migration aborted';end if;
 end loop;
end$$;
notify pgrst,'reload schema';
