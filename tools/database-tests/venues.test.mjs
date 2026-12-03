import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const migration=fs.readFileSync(new URL('../../supabase/migrations/20261203074628_multi_venue_support.sql',import.meta.url),'utf8');
const bootstrap=`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; grant usage on schema auth to public;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function public.is_approved_admin() returns boolean language sql stable as $$select auth.uid() is not null and coalesce(current_setting('tk7.test_admin',true),'')='yes'$$;
create function public.is_superadmin() returns boolean language sql stable as $$select public.is_approved_admin() and coalesce(current_setting('tk7.test_super',true),'')='yes'$$;
select set_config('request.method','GET',false);
create table public.match_templates(id uuid primary key,name text,team_count integer,data jsonb,created_at timestamptz default now());
create table public.match_days(match_date date primary key,settings jsonb,schedule jsonb,created_at timestamptz default now(),updated_at timestamptz default now());
alter table public.match_days enable row level security;
grant select on public.match_days to anon;grant select,insert,update,delete on public.match_days to authenticated;
create policy tk7_public_read_match_days on public.match_days for select to anon,authenticated using(true);
create policy tk7_approved_admin_insert_match_days on public.match_days for insert to authenticated with check(public.is_approved_admin());
create policy tk7_approved_admin_update_match_days on public.match_days for update to authenticated using(public.is_approved_admin()) with check(public.is_approved_admin());
create policy tk7_approved_admin_delete_match_days on public.match_days for delete to authenticated using(public.is_approved_admin());
create table public.tk7_line_settings(id boolean primary key,group_id text,environment text,push_summary boolean default false,updated_at timestamptz default now());
create table public.tk7_line_groups(group_id text primary key,group_name text,seen_at timestamptz default now());
insert into public.tk7_line_settings values(true,'test-dataset','production',false,now());
insert into public.tk7_line_groups values('test-dataset','Test',now());
create table public.tk7_signup_sessions(id uuid primary key default gen_random_uuid(),match_date date not null,environment text not null,group_id text not null,teams text[] not null,is_open boolean not null default true,revision bigint not null default 0,time_per_match integer not null default 8,start_time time not null default '20:15',preset_teams text[] default '{}',constraint tk7_signup_sessions_group_id_match_date_environment_key unique(group_id,match_date,environment));
create table public.tk7_signup_log(session_id uuid,actor_name text,source text,action text,detail text,created_at timestamptz default now());
create function public.tk7_read_roster(uuid) returns jsonb language sql as $$select '{"entries":[]}'::jsonb$$;
create function public.tk7_admin_recolor(uuid,text,text) returns void language sql as $$select$$;
create function public.tk7_admin_log(uuid,text,text) returns void language sql as $$select$$;
create function public.tk7_admin_session(p_date date,p_group text,p_environment text,p_open boolean,p_teams text[]) returns uuid language plpgsql security definer set search_path=public as $$declare sid uuid;begin
 if not public.is_approved_admin() then raise exception 'Admin required';end if;
 select id into sid from tk7_signup_sessions where group_id=p_group and match_date=p_date and environment=p_environment;
 if sid is null then insert into tk7_signup_sessions(match_date,group_id,environment,is_open,teams) values(p_date,p_group,p_environment,p_open,p_teams) returning id into sid;end if;return sid;end$$;
create function public.tk7_admin_set_group(p_group text,p_environment text,p_move_upcoming boolean default true) returns jsonb language plpgsql as $$begin
 perform 1 from tk7_signup_sessions a join tk7_signup_sessions b on b.match_date=a.match_date;return '{}';end$$;
insert into public.match_days(match_date,settings,schedule) values('2026-12-04','{"startTime":"20:15","timePerMatch":8}','[{"home":"green","away":"red","homeScore":3,"awayScore":2}]');
insert into public.tk7_signup_sessions(match_date,environment,group_id,teams) values('2026-12-04','production','test-dataset',array['green','red']);
`;
async function database(){const db=new PGlite();await db.exec(bootstrap);return db;}
const rows=async(db,sql,params=[]) => (await db.query(sql,params)).rows;
async function admin(db,superadmin=true){await db.exec(`select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);select set_config('tk7.test_admin','yes',false);select set_config('tk7.test_super','${superadmin?'yes':'no'}',false);`);}
async function migrate(db){await db.transaction(tx=>tx.exec(migration));}
async function addVenue(db){await admin(db);await db.query("select public.tk7_admin_save_venue('venue-b','สนาม B','https://maps.app.goo.gl/test-b','19:00',10,true,false)");}

test('migration preserves existing fixtures, scores, settings and registration IDs',async()=>{
 const db=await database();try{
  const fixtures=await rows(db,'select * from public.match_days'),sessions=await rows(db,'select * from public.tk7_signup_sessions');
  await migrate(db);
  assert.deepEqual((await rows(db,'select * from public.match_days')).map(({venue_id,...r})=>r),fixtures);
  assert.deepEqual((await rows(db,'select * from public.tk7_signup_sessions')).map(({venue_id,...r})=>r),sessions);
  assert.equal((await rows(db,'select venue_id from public.match_days'))[0].venue_id,'tk7');
 }finally{await db.close();}
});
test('the same date can have independent fixtures and registrations at two venues',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  await db.query("insert into public.match_days(venue_id,match_date,schedule) values('venue-b','2026-12-04','[]')");
  await db.query("select public.tk7_admin_open_session('2026-12-04',10,'19:00',true,'venue-b')");
  const sessions=await rows(db,'select venue_id,time_per_match,start_time from public.tk7_signup_sessions order by venue_id');
  assert.equal(sessions.length,2);assert.equal(sessions[0].time_per_match,8);assert.equal(sessions[1].time_per_match,10);
  assert.equal((await rows(db,'select * from public.match_days')).length,2);
  const legacy=(await rows(db,'select public.tk7_admin_overview() as value'))[0].value;
  const next=(await rows(db,"select public.tk7_admin_overview('venue-b') as value"))[0].value;
  assert.equal(legacy.sessions.length,1);assert.equal(legacy.sessions[0].venue_id,'tk7');
  assert.equal(next.sessions.length,1);assert.equal(next.venue.name,'สนาม B');
 }finally{await db.close();}
});
test('headerless old clients cannot read, update or delete a second venue on the same date',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  await db.exec("insert into public.match_days(venue_id,match_date,schedule) values('venue-b','2026-12-04','[]');set role authenticated;");
  assert.equal((await rows(db,'select * from public.match_days')).length,1);
  assert.equal((await rows(db,"update public.match_days set schedule='[1]' where match_date='2026-12-04' returning venue_id"))[0].venue_id,'tk7');
  await db.exec("delete from public.match_days where match_date='2026-12-04';reset role;");
  assert.equal((await rows(db,'select * from public.match_days'))[0].venue_id,'venue-b');
 }finally{await db.close();}
});
test('the new venue context cannot insert or move a fixture into another venue',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  await db.exec(`select set_config('request.headers','{"x-tk7-venue":"venue-b"}',false);set role authenticated;`);
  await assert.rejects(db.query("insert into public.match_days(venue_id,match_date) values('tk7','2026-12-11')"),/row-level security/);
  await db.query("insert into public.match_days(venue_id,match_date) values('venue-b','2026-12-11')");
  await assert.rejects(db.query("update public.match_days set venue_id='tk7' where match_date='2026-12-11'"),/row-level security/);
 }finally{await db.close();}
});
test('only superadmins can change venues and there is always one visible primary venue',async()=>{
 const db=await database();try{await migrate(db);await admin(db,false);
  await assert.rejects(db.query("select public.tk7_admin_save_venue('venue-b','B','https://maps.app.goo.gl/b','19:00',8,true,false)"),/Superadmin required/);
  await addVenue(db);
  await assert.rejects(db.query("select public.tk7_admin_save_venue('tk7','TK7','https://maps.app.goo.gl/a','20:15',8,false,false,p_version=>(select updated_at from public.tk7_venues where id='tk7'))"),/Choose another primary/);
  await db.query("select public.tk7_admin_save_venue('venue-b','B','https://maps.app.goo.gl/b','19:00',8,true,true,p_version=>(select updated_at from public.tk7_venues where id='venue-b'))");
  assert.equal((await rows(db,'select id from public.tk7_venues where is_primary'))[0].id,'venue-b');
  await assert.rejects(db.query("select public.tk7_admin_save_venue('venue-c','C','https://evil.example/x','19:00',8,true,true)"),/Invalid venue/);
  assert.equal((await rows(db,'select id from public.tk7_venues where is_primary'))[0].id,'venue-b');
 }finally{await db.close();}
});
test('legacy session calls remain at TK7 even when a second venue has the same date',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  await db.query("select public.tk7_admin_open_session('2026-12-04',10,'19:00',true,'venue-b')");
  const id=(await rows(db,"select public.tk7_admin_session('2026-12-04','test-dataset','production',true,array['green','red']) as id"))[0].id;
  assert.equal((await rows(db,'select venue_id from public.tk7_signup_sessions where id=$1',[id]))[0].venue_id,'tk7');
 }finally{await db.close();}
});
test('recolouring a fixture touches only the venue attached to its registration session',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  await db.query("select public.tk7_admin_open_session('2026-12-04',10,'19:00',true,'venue-b')");
  await db.query("insert into public.match_days(venue_id,match_date,schedule,settings) values('venue-b','2026-12-04','[]','{}')");
  const [session]=await rows(db,"select id,revision from public.tk7_signup_sessions where venue_id='venue-b'");
  const [fixture]=await rows(db,"select updated_at from public.match_days where venue_id='venue-b'");
  const [before]=await rows(db,"select schedule from public.match_days where venue_id='tk7'");
  await db.query("select public.tk7_admin_recolor_fixture($1,'green','blue',$2,$3,'[{\"home\":\"blue\",\"away\":\"red\"}]','{}')",[session.id,session.revision,fixture.updated_at]);
  assert.deepEqual((await rows(db,"select schedule from public.match_days where venue_id='tk7'"))[0],before);
  assert.equal((await rows(db,"select schedule from public.match_days where venue_id='venue-b'"))[0].schedule[0].home,'blue');
 }finally{await db.close();}
});
test('anonymous and unapproved accounts cannot invoke venue management or admin overview',async()=>{
 const db=await database();try{await migrate(db);await db.exec('set role anon');
  await assert.rejects(db.query("select public.tk7_admin_overview('tk7')"),/permission denied/);
  await assert.rejects(db.query("insert into public.tk7_venues(id,name,map_url) values('x','X','https://maps.app.goo.gl/x')"),/permission denied/);
  await db.exec("reset role;select set_config('tk7.test_admin','no',false);set role authenticated;");
  await assert.rejects(db.query("select public.tk7_admin_overview('tk7')"),/Admin required/);
  await assert.rejects(db.query("select public.tk7_admin_open_session('2026-12-11',8,'20:15',true)"),/Admin required/);
 }finally{await db.close();}
});
test('venue defaults retain teams, time and a compatible template without changing saved fixtures',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  const id='22222222-2222-4222-8222-222222222222';await db.query("insert into public.match_templates(id,name,team_count,data) values($1,'Four teams',4,'[]')",[id]);
  const before=await rows(db,'select * from public.match_days');
  await db.query("select public.tk7_admin_save_venue('tk7','TK7','https://maps.app.goo.gl/a','19:30',12,true,true,array['green','red','white','blue'],$1,p_version=>(select updated_at from public.tk7_venues where id='tk7'))",[id]);
  const [venue]=await rows(db,"select * from public.tk7_venues where id='tk7'");
  assert.equal(venue.default_minutes,12);assert.equal(venue.default_start_time,'19:30:00');assert.deepEqual(venue.default_teams,['green','red','white','blue']);assert.equal(venue.default_template_id,id);
  assert.deepEqual(await rows(db,'select * from public.match_days'),before);
  await assert.rejects(db.query("select public.tk7_admin_save_venue('tk7','TK7','https://maps.app.goo.gl/a','19:30',12,true,true,array['green','red','blue'],$1)",[id]),/template does not match/);
  assert.equal((await rows(db,"select default_minutes from public.tk7_venues where id='venue-b'"))[0].default_minutes,10);
 }finally{await db.close();}
});
test('Realtime context can read public venue events while old REST clients remain at TK7',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  await db.exec("insert into public.match_days(venue_id,match_date,schedule) values('venue-b','2026-12-04','[]');set role anon;");
  assert.equal((await rows(db,'select venue_id from public.match_days')).length,1);
  await db.exec("select set_config('request.method','',false);");
  assert.equal((await rows(db,'select venue_id from public.match_days')).length,2);
  await db.exec(`select set_config('request.method','GET',false);select set_config('request.headers','{"x-tk7-venue":"venue-b"}',false);`);
  assert.equal((await rows(db,'select venue_id from public.match_days'))[0].venue_id,'venue-b');
 }finally{await db.close();}
});
test('stale venue settings cannot overwrite another admin or switch the primary venue back',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);
  const [old]=await rows(db,"select updated_at::text as version from public.tk7_venues where id='tk7'");
  await db.query("select public.tk7_admin_save_venue('tk7','Owner one','https://maps.app.goo.gl/a','20:15',8,true,true,p_version=>$1::timestamptz)",[old.version]);
  await db.exec("update public.tk7_venues set updated_at=updated_at+interval '1 second' where id='tk7'");
  await assert.rejects(db.query("select public.tk7_admin_save_venue('tk7','Stale owner','https://maps.app.goo.gl/stale','20:15',8,true,false,p_version=>$1::timestamptz)",[old.version]),/Venue changed/);
  assert.equal((await rows(db,"select name from public.tk7_venues where id='tk7'"))[0].name,'Owner one');
  assert.equal((await rows(db,'select id from public.tk7_venues where is_primary'))[0].id,'tk7');
 }finally{await db.close();}
});
test('retrying identical venue creation after a lost response does not create a duplicate',async()=>{
 const db=await database();try{await migrate(db);await addVenue(db);await addVenue(db);
  assert.equal((await rows(db,"select count(*)::int as total from public.tk7_venues where id='venue-b'"))[0].total,1);
 }finally{await db.close();}
});
test('the original venue adopts valid latest saved defaults during migration',async()=>{
 const db=await database();try{
  const id='33333333-3333-4333-8333-333333333333';
  await db.query("insert into public.match_templates(id,name,team_count,data) values($1,'Four teams',4,'[]')",[id]);
  await db.query('update public.match_days set settings=$1',[JSON.stringify({startTime:'19:45',timePerMatch:12,activeTeams:['green','red','white','blue'],templateId:id})]);
  await migrate(db);const [v]=await rows(db,"select * from public.tk7_venues where id='tk7'");
  assert.equal(v.default_start_time,'19:45:00');assert.equal(v.default_minutes,12);assert.equal(v.default_template_id,id);assert.deepEqual(v.default_teams,['green','red','white','blue']);
 }finally{await db.close();}
});
