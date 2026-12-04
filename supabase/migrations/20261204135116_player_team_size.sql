-- Per-venue defaults; historical sessions retain their original capacity.
alter table public.tk7_venues add column team_size integer not null default 7 check(team_size between 4 and 11);
alter table public.tk7_signup_sessions add column team_size integer not null default 7 check(team_size between 4 and 11);
alter table public.tk7_signup_entries drop constraint if exists tk7_signup_entries_slot_check;
alter table public.tk7_signup_entries add constraint tk7_signup_entries_slot_check check(slot between 1 and 11);
create or replace function tk7_private.session_team_size() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if TG_OP='INSERT' then select v.team_size into new.team_size from public.tk7_venues v where v.id=new.venue_id;
 elsif new.team_size is distinct from old.team_size then raise exception 'Session team size cannot change';end if;
 return new;end$$;
revoke all on function tk7_private.session_team_size() from public,anon,authenticated;
create trigger tk7_session_team_size before insert or update of team_size on public.tk7_signup_sessions for each row execute function tk7_private.session_team_size();
create or replace function tk7_private.entry_team_size() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare capacity integer;
begin select team_size into capacity from public.tk7_signup_sessions where id=new.session_id for update;
 if capacity is null or new.slot not between 1 and capacity then raise exception 'Slot exceeds team size';end if;return new;end$$;
revoke all on function tk7_private.entry_team_size() from public,anon,authenticated;
create trigger tk7_entry_team_size before insert or update of session_id,slot on public.tk7_signup_entries for each row execute function tk7_private.entry_team_size();

CREATE OR REPLACE FUNCTION public.tk7_signup_batch(p_session uuid, p_request uuid, p_owner text, p_team text, p_names text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s tk7_signup_sessions; prior tk7_signup_batches; normalized text[]; available int[]; i int; payload jsonb;
begin
 if p_owner is null or length(p_owner)<1 then raise exception 'Missing identity'; end if;
 select * into s from tk7_signup_sessions where id=p_session for update;
 if not found then raise exception 'Session not found'; end if;
 select array_agg(btrim(regexp_replace(n,'\s+',' ','g')) order by ord) into normalized from unnest(p_names) with ordinality as x(n,ord);
 if coalesce(cardinality(normalized),0) not between 1 and s.team_size then raise exception 'Invalid number of names'; end if;
 if exists(select 1 from unnest(normalized) n where n is null or length(n) not between 1 and 40) then raise exception 'Invalid name'; end if;
 payload=jsonb_build_object('team',p_team,'names',normalized);
 select * into prior from tk7_signup_batches where id=p_request;
 if found then
  if prior.owner_id<>p_owner or prior.session_id<>p_session or prior.payload<>payload then raise exception 'Request conflict'; end if;
  return jsonb_build_object('batchId',p_request,'replayed',true);
 end if;
 if not s.is_open then raise exception 'Registration closed'; end if;
 if p_team is null or not p_team=any(s.teams) then raise exception 'Team unavailable'; end if;
 select array_agg(n order by n) into available from generate_series(1,s.team_size) n where not exists(select 1 from tk7_signup_entries e where e.session_id=p_session and e.team=p_team and e.slot=n);
 if coalesce(cardinality(available),0)<cardinality(normalized) then raise exception 'Not enough seats'; end if;
 insert into tk7_signup_batches(id,session_id,owner_id,payload) values(p_request,p_session,p_owner,payload);
 for i in 1..cardinality(normalized) loop
  insert into tk7_signup_entries(session_id,batch_id,team,slot,name,name_key) values(p_session,p_request,p_team,available[i],normalized[i],lower(normalized[i]));
 end loop;
 insert into tk7_signup_outbox(batch_id,session_id) values(p_request,p_session);
 return jsonb_build_object('batchId',p_request,'replayed',false,'count',cardinality(normalized));
end $function$
;

CREATE OR REPLACE FUNCTION public.tk7_change_entry(p_session uuid, p_request uuid, p_actor text, p_revision bigint, p_action text, p_entry uuid, p_team text DEFAULT NULL::text, p_other uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s tk7_signup_sessions; a tk7_signup_entries; b tk7_signup_entries; previous tk7_signup_changes; target_slot int; data jsonb; result_data jsonb;
begin
 if p_actor is null or p_actor='' then raise exception 'Missing identity'; end if;
 data=jsonb_build_object('action',p_action,'entry',p_entry,'team',p_team,'other',p_other,'revision',p_revision);
 select * into s from tk7_signup_sessions where id=p_session for update;
 if not found then raise exception 'Session not found'; end if;
 select * into previous from tk7_signup_changes where request_id=p_request;
 if found then
  if previous.session_id<>p_session or previous.actor_id<>p_actor or previous.payload<>data then raise exception 'Request conflict'; end if;
  return previous.result;
 end if;
 if not s.is_open then raise exception 'Session closed'; end if;
 if p_revision is null or s.revision<>p_revision then raise exception 'Roster changed; refresh first'; end if;
 select * into a from tk7_signup_entries where id=p_entry and session_id=p_session;
 if not found then raise exception 'Player not found'; end if;
 if p_action='cancel' then
  delete from tk7_signup_entries where id=a.id;
 elsif p_action='move' then
  if p_team is null or not p_team=any(s.teams) or p_team=a.team then raise exception 'Invalid destination'; end if;
  select n into target_slot from generate_series(1,s.team_size) n where not exists(select 1 from tk7_signup_entries where session_id=p_session and team=p_team and slot=n) order by n limit 1;
  if target_slot is null then raise exception 'Destination full; choose swap'; end if;
  update tk7_signup_entries set team=p_team,slot=target_slot where id=a.id;
 elsif p_action='swap' then
  select * into b from tk7_signup_entries where id=p_other and session_id=p_session;
  if not found or a.team=b.team then raise exception 'Select a player on another team'; end if;
  set constraints tk7_signup_seat_unique deferred;
  update tk7_signup_entries set team=b.team,slot=b.slot where id=a.id;
  update tk7_signup_entries set team=a.team,slot=a.slot where id=b.id;
  set constraints tk7_signup_seat_unique immediate;
 else raise exception 'Invalid action';
 end if;
 update tk7_signup_sessions set revision=revision+1 where id=p_session;
 result_data=jsonb_build_object('ok',true,'revision',s.revision+1);
 insert into tk7_signup_changes values(p_request,p_session,p_actor,data,result_data,now());
 insert into tk7_signup_outbox(session_id,change_id) values(p_session,p_request);
 return result_data;
end $function$
;

CREATE OR REPLACE FUNCTION public.tk7_team_action(p_session uuid, p_request uuid, p_actor text, p_revision bigint, p_action text, p_entries uuid[] DEFAULT NULL::uuid[], p_team text DEFAULT NULL::text, p_from text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s tk7_signup_sessions; previous tk7_signup_changes; data jsonb; result_data jsonb;
 colors text[]:=array['green','red','white','blue','black','yellow','pink','orange','navy','purple'];
 n int; moving uuid[]; free_slots int[]; i int;
begin
 if p_actor is null or p_actor='' then raise exception 'Missing identity'; end if;
 data=jsonb_build_object('action',p_action,'entries',to_jsonb(p_entries),'team',p_team,'from',p_from,'revision',p_revision);
 select * into s from tk7_signup_sessions where id=p_session for update;
 if not found then raise exception 'Session not found'; end if;
 select * into previous from tk7_signup_changes where request_id=p_request;
 if found then
  if previous.session_id<>p_session or previous.actor_id<>p_actor or previous.payload<>data then raise exception 'Request conflict'; end if;
  return previous.result;
 end if;
 if not s.is_open then raise exception 'Session closed'; end if;
 if p_revision is null or s.revision<>p_revision then raise exception 'Roster changed; refresh first'; end if;

 if p_action='recolor' then
  if p_from is null or p_team is null or p_from=p_team or not p_from=any(colors) or not p_team=any(colors) or not p_team=any(s.teams) then raise exception 'Invalid destination'; end if;
  set constraints tk7_signup_seat_unique deferred;
  update tk7_signup_entries set team=case when team=p_from then p_team else p_from end where session_id=p_session and team in (p_from,p_team);
  set constraints tk7_signup_seat_unique immediate;
  -- สีที่เปิดไว้ล่วงหน้าตามไปด้วย
  update tk7_signup_sessions set preset_teams=array(select case when t=p_from then p_team when t=p_team then p_from else t end from unnest(preset_teams) t) where id=p_session;
 elsif p_action in ('bulk_cancel','bulk_move') then
  if coalesce(cardinality(p_entries),0) not between 1 and (s.team_size*cardinality(s.teams)) then raise exception 'Select players'; end if;
  select count(*) into n from tk7_signup_entries where session_id=p_session and id=any(p_entries);
  if n<>(select count(distinct x) from unnest(p_entries) x) then raise exception 'Player not found'; end if;
  if p_action='bulk_cancel' then
   delete from tk7_signup_entries where session_id=p_session and id=any(p_entries);
  else
   if p_team is null or not p_team=any(s.teams) then raise exception 'Invalid destination'; end if;
   select array_agg(id order by team,slot) into moving from tk7_signup_entries where session_id=p_session and id=any(p_entries) and team<>p_team;
   if moving is not null then
    select array_agg(x order by x) into free_slots from generate_series(1,s.team_size) x where not exists(select 1 from tk7_signup_entries where session_id=p_session and team=p_team and slot=x);
    if coalesce(cardinality(free_slots),0)<cardinality(moving) then raise exception 'Not enough seats'; end if;
    for i in 1..cardinality(moving) loop
     update tk7_signup_entries set team=p_team,slot=free_slots[i] where id=moving[i];
    end loop;
   end if;
  end if;
 else raise exception 'Invalid action';
 end if;

 update tk7_signup_sessions set revision=revision+1 where id=p_session;
 result_data=jsonb_build_object('ok',true,'revision',s.revision+1);
 insert into tk7_signup_changes values(p_request,p_session,p_actor,data,result_data,now());
 insert into tk7_signup_outbox(session_id,change_id) values(p_session,p_request);
 return result_data;
end $function$
;

CREATE OR REPLACE FUNCTION public.tk7_admin_roster_edit(p_session uuid, p_request uuid, p_revision bigint, p_action text, p_team text, p_entries uuid[] DEFAULT NULL::uuid[], p_names text[] DEFAULT NULL::text[], p_target text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s tk7_signup_sessions; prior tk7_signup_changes; payload jsonb; result_data jsonb;
 actor text; normalized text[]; chosen uuid[]; slots int[]; i int; n int; detail text;
 labels jsonb:='{"green":"เขียว","red":"แดง","white":"ขาว","blue":"ฟ้า","black":"ดำ","yellow":"เหลือง","pink":"ชมพู","orange":"ส้ม","navy":"น้ำเงิน","purple":"ม่วง"}';
begin perform tk7_private.assert_session_admin(p_session);
 if auth.uid() is null or not public.is_approved_admin() then raise exception 'Admin required'; end if;
 actor=auth.uid()::text;
 select * into s from tk7_signup_sessions where id=p_session for update;
 if not found then raise exception 'Session not found'; end if;
 if not (exists(select 1 from public.tk7_line_settings c where c.id and c.group_id=s.group_id and c.environment=s.environment) or (s.environment='production' and s.group_id='tenant:'||(select v.organization_id from public.tk7_venues v where v.id=s.venue_id))) then raise exception 'Session unavailable'; end if;
 if p_request is null then raise exception 'Invalid request'; end if;
 payload=jsonb_build_object('action',p_action,'team',p_team,'entries',p_entries,'names',p_names,'target',p_target,'revision',p_revision);
 select * into prior from tk7_signup_changes where request_id=p_request;
 if found then
  if prior.session_id<>p_session or prior.actor_id<>actor or prior.payload<>payload then raise exception 'Request conflict'; end if;
  return prior.result;
 end if;
 if not s.is_open then raise exception 'Registration closed'; end if;
 if p_revision is null or p_revision<>s.revision then raise exception 'Roster changed; refresh first'; end if;
 if p_team is null or not p_team=any(s.teams) then raise exception 'Team unavailable'; end if;
 if p_action='add' then
  select array_agg(btrim(regexp_replace(x,'\s+',' ','g')) order by ord) into normalized from unnest(p_names) with ordinality u(x,ord);
  if coalesce(cardinality(normalized),0) not between 1 and s.team_size or exists(select 1 from unnest(normalized) x where x is null or length(x) not between 1 and 40) then raise exception 'Invalid names'; end if;
  select array_agg(x order by x) into slots from generate_series(1,s.team_size) x where not exists(select 1 from tk7_signup_entries e where e.session_id=s.id and e.team=p_team and e.slot=x);
  n=cardinality(normalized);
  if coalesce(cardinality(slots),0)<n then raise exception 'Not enough seats'; end if;
  insert into tk7_signup_batches(id,session_id,owner_id,payload) values(p_request,s.id,actor,payload);
  for i in 1..n loop
   insert into tk7_signup_entries(session_id,batch_id,team,slot,name,name_key) values(s.id,p_request,p_team,slots[i],normalized[i],lower(normalized[i]));
  end loop;
  detail='ลงสี'||(labels->>p_team)||': '||array_to_string(normalized,', ');
 elsif p_action in ('delete','clear','move') then
  if p_action='clear' then
   select array_agg(id order by slot) into chosen from tk7_signup_entries where session_id=s.id and team=p_team;
  else
   if coalesce(cardinality(p_entries),0) not between 1 and s.team_size or array_position(p_entries,null) is not null then raise exception 'Select players'; end if;
   select array_agg(id order by slot) into chosen from tk7_signup_entries where session_id=s.id and team=p_team and id=any(p_entries);
   if coalesce(cardinality(chosen),0)<>(select count(distinct x) from unnest(p_entries) x) then raise exception 'Player not found'; end if;
  end if;
  n=coalesce(cardinality(chosen),0);
  if n=0 then raise exception 'Select players'; end if;
  select string_agg(name,', ' order by slot) into detail from tk7_signup_entries where id=any(chosen);
  if p_action='move' then
   if p_target is null or p_target=p_team or not p_target=any(s.teams) then raise exception 'Invalid destination'; end if;
   select array_agg(x order by x) into slots from generate_series(1,s.team_size) x where not exists(select 1 from tk7_signup_entries e where e.session_id=s.id and e.team=p_target and e.slot=x);
   if coalesce(cardinality(slots),0)<n then raise exception 'Not enough seats'; end if;
   for i in 1..n loop update tk7_signup_entries set team=p_target,slot=slots[i] where id=chosen[i]; end loop;
   detail='ย้ายไปสี'||(labels->>p_target)||': '||detail;
  else
   delete from tk7_signup_entries where session_id=s.id and id=any(chosen);
   detail='ยกเลิกสี'||(labels->>p_team)||': '||detail;
  end if;
 else raise exception 'Invalid action';
 end if;
 update tk7_signup_sessions set revision=revision+1 where id=s.id;
 perform public.tk7_admin_log(s.id,case when p_action='add' then 'register' when p_action='move' then 'bulk_move' else 'bulk_cancel' end,detail);
 result_data=jsonb_build_object('ok',true,'count',n,'revision',s.revision+1);
 insert into tk7_signup_changes(request_id,session_id,actor_id,payload,result) values(p_request,s.id,actor,payload,result_data);
 return result_data;
end $function$
;

CREATE OR REPLACE FUNCTION public.tk7_admin_import_roster(p_session uuid, p_request uuid, p_revision bigint, p_match_date date, p_blocks jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare s public.tk7_signup_sessions; prior public.tk7_signup_changes;
 actor text:=auth.uid()::text; payload jsonb; normalized jsonb:='[]'; block_data jsonb; slots_data jsonb;
 seen text[]:='{}'; team_name text; player_name text; old_name text; old_id uuid; i integer;
 added integer:=0; changed integer:=0; removed integer:=0; new_revision bigint; result_data jsonb;
begin perform tk7_private.assert_session_admin(p_session);
 if auth.uid() is null or not public.is_approved_admin() then raise exception 'Admin required';end if;
 select * into s from public.tk7_signup_sessions where id=p_session for update;
 if not found then raise exception 'Session not found';end if;
 if not (exists(select 1 from public.tk7_line_settings c where c.id and c.group_id=s.group_id and c.environment=s.environment) or (s.environment='production' and s.group_id='tenant:'||(select v.organization_id from public.tk7_venues v where v.id=s.venue_id))) then raise exception 'Session unavailable';end if;
 if p_request is null or p_match_date is null or p_match_date<>s.match_date then raise exception 'Invalid import date';end if;
 if jsonb_typeof(p_blocks) is distinct from 'array' then raise exception 'Invalid import blocks';end if;
 if jsonb_array_length(p_blocks) not between 1 and 10 then raise exception 'Invalid import blocks';end if;
 for block_data in select value from jsonb_array_elements(p_blocks) loop
  team_name=block_data->>'team';slots_data='[]';
  if team_name is null or not team_name=any(s.teams) or team_name=any(seen) then raise exception 'Invalid import team';end if;
  seen=array_append(seen,team_name);
  if jsonb_typeof(block_data->'slots') is distinct from 'array' then raise exception 'Import requires all team slots';end if;
  if jsonb_array_length(block_data->'slots')<>s.team_size then raise exception 'Import requires all team slots';end if;
  for i in 0..(s.team_size-1) loop
   if jsonb_typeof(block_data->'slots'->i) not in ('string','null') then raise exception 'Invalid import name';end if;
   player_name=block_data->'slots'->>i;
   if player_name ~ '[[:cntrl:]]' then raise exception 'Invalid import name';end if;
   player_name=nullif(btrim(regexp_replace(player_name,'\s+',' ','g')),'');
   if player_name is not null and char_length(player_name)>40 then raise exception 'Invalid import name';end if;
   slots_data=slots_data||jsonb_build_array(player_name);
  end loop;
  normalized=normalized||jsonb_build_array(jsonb_build_object('team',team_name,'slots',slots_data));
 end loop;
 payload=jsonb_build_object('action','import','date',p_match_date,'revision',p_revision,'blocks',normalized);
 select * into prior from public.tk7_signup_changes where request_id=p_request;
 if found then
  if prior.session_id<>p_session or prior.actor_id<>actor or prior.payload<>payload then raise exception 'Request conflict';end if;
  return prior.result;
 end if;
 if exists(select 1 from public.tk7_signup_batches where id=p_request) then raise exception 'Request conflict';end if;
 if not s.is_open then raise exception 'Registration closed';end if;
 if p_revision is null or p_revision<>s.revision then raise exception 'Roster changed; refresh first';end if;
 for block_data in select value from jsonb_array_elements(normalized) loop
  team_name=block_data->>'team';
  for i in 1..s.team_size loop
   player_name=block_data->'slots'->>(i-1);old_name=null;old_id=null;
   select id,name into old_id,old_name from public.tk7_signup_entries where session_id=s.id and team=team_name and slot=i;
   if old_name is not distinct from player_name then continue;end if;
   if old_id is not null then delete from public.tk7_signup_entries where id=old_id;end if;
   if player_name is not null then
    if not exists(select 1 from public.tk7_signup_batches where id=p_request) then
     insert into public.tk7_signup_batches(id,session_id,owner_id,payload) values(p_request,s.id,actor,payload);
    end if;
    insert into public.tk7_signup_entries(session_id,batch_id,team,slot,name,name_key)
    values(s.id,p_request,team_name,i,player_name,lower(player_name));
    if old_id is null then added=added+1;else changed=changed+1;end if;
   else removed=removed+1;end if;
  end loop;
 end loop;
 if added+changed+removed>0 then
  update public.tk7_signup_sessions set revision=revision+1 where id=s.id;
  perform public.tk7_admin_log(s.id,'import','นำเข้าข้อความ LINE: เพิ่ม '||added||' · เปลี่ยน '||changed||' · ลบ '||removed||' · เฉพาะทีม '||array_to_string(seen,', '));
 end if;
 select revision into new_revision from public.tk7_signup_sessions where id=s.id;
 result_data=jsonb_build_object('ok',true,'added',added,'changed',changed,'deleted',removed,'revision',new_revision,'roster',public.tk7_read_roster(s.id));
 insert into public.tk7_signup_changes(request_id,session_id,actor_id,payload,result) values(p_request,s.id,actor,payload,result_data);
 return result_data;
end $function$
;

CREATE OR REPLACE FUNCTION public.tk7_read_roster(p_session uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select jsonb_build_object('teamSize',s.team_size,'revision',s.revision,'teams',s.teams,'presetTeams',s.preset_teams,'isOpen',s.is_open,
 'matchDate',s.match_date,'startTime',to_char(s.start_time,'HH24:MI'),'timePerMatch',s.time_per_match,
 'entries',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'team',e.team,'slot',e.slot,'name',e.name) order by e.team,e.slot)
 from tk7_signup_entries e where e.session_id=s.id),'[]'::jsonb))
 from tk7_signup_sessions s where s.id=p_session
$function$
;

-- Separate RPC name avoids ambiguous PostgREST overload resolution; the existing
-- writer retains owner authorization, quotas, logo validation and revision checks.
create or replace function public.tk7_save_venue_settings(p_org text,p_id text,p_name text,p_map_url text,p_start_time time,p_minutes integer,p_visible boolean,p_primary boolean,p_teams text[],p_template uuid,p_version timestamptz,p_logo_path text,p_team_size integer) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,tk7_private as $$
declare prior public.tk7_venues;result jsonb;
begin
 if p_team_size is null or p_team_size not between 4 and 11 then raise exception 'Invalid team size';end if;
 if auth.uid() is null or not(public.is_superadmin() or (tk7_private.owns_organization(p_org) and tk7_private.organization_active(p_org))) then raise exception 'Owner required';end if;
 perform 1 from public.tk7_organizations where id=p_org for update;
 select * into prior from public.tk7_venues where id=p_id for update;
 if found and prior.team_size<>p_team_size and prior.updated_at is distinct from p_version then raise exception 'Venue changed; refresh first';end if;
 result:=public.tk7_save_owned_venue(p_org,p_id,p_name,p_map_url,p_start_time,p_minutes,p_visible,p_primary,p_teams,p_template,p_version,p_logo_path);
 update public.tk7_venues set team_size=p_team_size,updated_at=clock_timestamp() where id=p_id and organization_id=p_org and team_size is distinct from p_team_size;
 return (select to_jsonb(v) from public.tk7_venues v where id=p_id and organization_id=p_org);
end$$;
revoke all on function public.tk7_save_venue_settings(text,text,text,text,time,integer,boolean,boolean,text[],uuid,timestamptz,text,integer) from public,anon;
grant execute on function public.tk7_save_venue_settings(text,text,text,text,time,integer,boolean,boolean,text[],uuid,timestamptz,text,integer) to authenticated;
