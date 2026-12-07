import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const oldTest=fs.readFileSync(new URL('./venues.test.mjs',import.meta.url),'utf8');
const bootstrap=oldTest.match(/const bootstrap=`([\s\S]*?)`;/)[1];
const read=name=>fs.readFileSync(new URL('../../supabase/migrations/'+name,import.meta.url),'utf8');
const platform='11111111-1111-4111-8111-111111111111',alice='22222222-2222-4222-8222-222222222222',bob='33333333-3333-4333-8333-333333333333',staff='44444444-4444-4444-8444-444444444444';
const rows=async(db,sql,params=[]) => (await db.query(sql,params)).rows;
async function login(db,id,venue='tk7'){
 await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.headers',$2,false),set_config('request.method','GET',false)",[id||'',JSON.stringify({'x-tk7-venue':venue})]);await db.exec('set role '+(id?'authenticated':'anon'));
}
async function setup(actual=false){
 const db=new PGlite();await db.exec(bootstrap);
 await db.exec(`create table public.profiles(id uuid primary key,email text,display_name text,role text,status text,created_at timestamptz default now());
 insert into public.profiles(id,email,display_name,role,status) values('${platform}','platform@test.invalid','Platform','superadmin','approved'),('${alice}','alice@test.invalid','Alice','admin','pending'),('${bob}','bob@test.invalid','Bob','admin','pending'),('${staff}','staff@test.invalid','Staff','admin','pending');
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 insert into auth.users select id,email,now() from public.profiles;
 alter table public.profiles enable row level security;grant select,insert on public.profiles to authenticated;
 create policy profiles_insert_own_pending on public.profiles for insert to authenticated with check(id=auth.uid() and role='admin' and status='pending');
 create policy profiles_select_own on public.profiles for select to authenticated using(id=auth.uid());
 create or replace function public.is_superadmin() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and role='superadmin' and status='approved')$$;
 alter table public.match_templates enable row level security;
 grant select on public.match_templates to anon;grant all on public.match_templates to authenticated;
 create policy tk7_public_read_match_templates on public.match_templates for select to anon,authenticated using(true);
 create policy tk7_approved_admin_insert_match_templates on public.match_templates for insert to authenticated with check(public.is_approved_admin());
 create policy tk7_approved_admin_update_match_templates on public.match_templates for update to authenticated using(public.is_approved_admin()) with check(public.is_approved_admin());
 create policy tk7_approved_admin_delete_match_templates on public.match_templates for delete to authenticated using(public.is_approved_admin());`);
 await db.exec(`create schema storage;grant usage on schema storage to authenticated;create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;grant select,insert,delete on storage.objects to authenticated;
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 create policy tk7_media_owner_insert on storage.objects for insert to authenticated with check(public.is_approved_admin());create policy tk7_media_owner_read on storage.objects for select to authenticated using(public.is_approved_admin());create policy tk7_media_owner_delete on storage.objects for delete to authenticated using(public.is_approved_admin());`);
 await db.transaction(tx=>tx.exec(read('20261203074628_multi_venue_support.sql')));
 if(actual){
  const fixture=JSON.parse(fs.readFileSync(new URL('./production-admin-schema.json',import.meta.url),'utf8'));
  for(const table of fixture.schema){
   await db.exec(`create table if not exists public."${table.table}" (${table.columns.map(c=>'"'+c.name+'" '+c.type).join(',')})`);
   for(const c of table.columns)await db.exec(`alter table public."${table.table}" add column if not exists "${c.name}" ${c.type}`);
  }
  await db.exec('drop function public.tk7_admin_recolor(uuid,text,text)');
  for(const definition of fixture.functions)await db.exec(definition);
  await db.exec(`do $$declare f record;begin for f in select oid::regprocedure signature from pg_proc where pronamespace='public'::regnamespace and proname like 'tk7_admin_%' loop execute format('grant execute on function %s to authenticated',f.signature);end loop;end$$`);
 }else{
  // Lightweight targets isolate membership/quota tests from legacy roster behavior.
  for(const name of ['clear_session','delete_session','import_roster','log','push_summary','recolor','roster_edit','session_log','set_open','set_preset','set_teams'])await db.exec(`create or replace function public.tk7_admin_${name}(p_session uuid) returns void language plpgsql security definer set search_path=public as $$begin if not public.is_approved_admin() then raise exception 'Admin required';end if;perform 1 from public.tk7_signup_sessions where id=p_session;end$$;grant execute on function public.tk7_admin_${name}(uuid) to authenticated;`);
 }
 await db.transaction(tx=>tx.exec(read('20261203090417_organization_accounts.sql')));
 return db;
}
async function apply(db,user,name){await login(db,user);return (await rows(db,'select public.tk7_request_organization($1) result',[name]))[0].result;}
async function approve(db,org,venues=2,admins=2){await login(db,platform);return (await rows(db,"select public.tk7_set_subscription($1,'active','Starter',$2,$3,now()+interval '30 days',$4) result",[org.id,venues,admins,org.updated_at]))[0].result;}
async function venue(db,user,org,id){await login(db,user);return (await rows(db,"select public.tk7_save_owned_venue($1,$2,$2,'https://maps.app.goo.gl/test','20:15',8,true,false,array['green','red'],null,null) result",[org.id,id]))[0].result;}
async function logoDatabase(){const db=await setup(true);await db.exec('create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[])');await db.transaction(tx=>tx.exec(read('20261203105234_venue_png_logos.sql')));return db;}
const logoName='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png';
async function putLogo(db,path){await rows(db,"insert into storage.objects(bucket_id,name) values('tk7-venue-logos',$1)",[path]);}
async function saveLogo(db,org,v,path,version=v.updated_at){return(await rows(db,'select public.tk7_save_owned_venue($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) result',[org.id,v.id,v.name,v.map_url,v.default_start_time,v.default_minutes,v.is_visible,v.is_primary,v.default_teams,v.default_template_id||null,version,path]))[0].result;}
test('applications are pending and only platform admin can activate a subscription',async()=>{
 const db=await setup();try{const o=await apply(db,alice,'Alice Club');assert.equal(o.status,'pending');
 await assert.rejects(venue(db,alice,o,'alice-a'),/Owner required/);
 await assert.rejects(rows(db,"select public.tk7_set_subscription($1,'active','Free',99,99,null,$2)",[o.id,o.updated_at]),/Platform admin required/);
 const active=await approve(db,o);assert.equal(active.status,'active');await venue(db,alice,active,'alice-a');
 await login(db,alice);const a=(await rows(db,'select public.tk7_my_account() result'))[0].result;assert.equal(a.platform_admin,false);assert.equal(a.organizations.length,1);
 }finally{await db.close();}
});
test('platform owner also owns TK7 without requiring a second account',async()=>{
 const db=await setup();try{await login(db,platform);const a=(await rows(db,'select public.tk7_my_account() result'))[0].result;assert.equal(a.platform_admin,true);assert.equal(a.organizations[0].id,'tk7');assert.equal(a.venues[0].can_configure,true);}finally{await db.close();}
});
test('owners cannot inspect accounts, edit venues or overwrite fixtures of another owner',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A')),b=await approve(db,await apply(db,bob,'B'));const av=await venue(db,alice,a,'alice-a'),bv=await venue(db,bob,b,'bob-b');
 await login(db,alice,'alice-a');await db.exec("insert into public.match_days(venue_id,match_date,settings,schedule) values('alice-a','2030-01-01','{}','[]')");
 await login(db,bob,'bob-b');await db.exec("insert into public.match_days(venue_id,match_date,settings,schedule) values('bob-b','2030-01-01','{}','[]')");
 await login(db,alice,'bob-b');await assert.rejects(db.exec("update public.match_days set settings='{\"tampered\":true}' where venue_id='bob-b' returning *").then(r=>{assert.equal(r[0].rows.length,1);}),/0 !== 1/);
 await assert.rejects(rows(db,"select public.tk7_save_owned_venue($1,'bob-b','Hacked','https://maps.app.goo.gl/test','20:15',8,true,true,array['green','red'],null,$2)",[b.id,bv.updated_at]),/Owner required/);
 await assert.rejects(rows(db,'select public.tk7_platform_accounts()'),/Platform admin required/);
 const account=(await rows(db,'select public.tk7_my_account() result'))[0].result;assert.deepEqual(account.organizations.map(x=>x.id),[a.id]);
 }finally{await db.close();}
});
test('venue administrators only operate assigned venues and cannot configure or delegate',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A'));await venue(db,alice,a,'alice-a');await venue(db,alice,a,'alice-b');
 await rows(db,"select public.tk7_assign_venue_admin('alice-a','staff@test.invalid')");
 await login(db,staff,'alice-a');const sid=(await rows(db,"select public.tk7_admin_open_session('2030-01-01',8,'20:15',true,'alice-a') id"))[0].id;
 await rows(db,'select public.tk7_admin_set_open($1)',[sid]);
 await assert.rejects(rows(db,"select public.tk7_admin_open_session('2030-01-01',8,'20:15',true,'alice-b')"),/Admin required/);
 await assert.rejects(rows(db,"select public.tk7_assign_venue_admin('alice-a','bob@test.invalid')"),/Owner required/);
 await login(db,alice,'alice-b');const other=(await rows(db,"select public.tk7_admin_open_session('2030-01-01',8,'20:15',true,'alice-b') id"))[0].id;
 await login(db,staff,'alice-a');await assert.rejects(rows(db,'select public.tk7_admin_set_open($1)',[other]),/Venue access denied/);
 }finally{await db.close();}
});
test('venue and distinct administrator quotas are enforced and revocation is immediate',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A'),2,1);await venue(db,alice,a,'alice-a');await venue(db,alice,a,'alice-b');await assert.rejects(venue(db,alice,a,'alice-c'),/Venue limit reached/);
 await rows(db,"select public.tk7_assign_venue_admin('alice-a','staff@test.invalid')");await rows(db,"select public.tk7_assign_venue_admin('alice-b','staff@test.invalid')");await assert.rejects(rows(db,"select public.tk7_assign_venue_admin('alice-b','bob@test.invalid')"),/Administrator limit reached/);
 await rows(db,"select public.tk7_assign_venue_admin('alice-a','staff@test.invalid',true)");await login(db,staff,'alice-a');assert.equal((await rows(db,'select public.is_approved_admin() allowed'))[0].allowed,false);
 }finally{await db.close();}
});
test('suspension and expiry block writes and public signup while preserving data',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A'));await venue(db,alice,a,'alice-a');
 await login(db,platform);await rows(db,"select public.tk7_set_subscription($1,'suspended','Paused',2,2,null,$2)",[a.id,a.updated_at]);await login(db,alice,'alice-a');assert.equal((await rows(db,'select public.is_approved_admin() allowed'))[0].allowed,false);
 await assert.rejects(rows(db,"select public.tk7_admin_open_session('2030-01-01',8,'20:15',true,'alice-a')"),/Admin required/);
 await db.exec('reset role');await db.exec('set role service_role');await assert.rejects(rows(db,"select public.tk7_signup_context('alice-a')"),/Venue unavailable/);
 await db.exec('reset role');assert.equal((await rows(db,"select count(*)::int n from public.tk7_venues where id='alice-a'"))[0].n,1);
 }finally{await db.close();}
});
test('legacy public clients stay on TK7 and owner registration contexts never expose another organization',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A'));await venue(db,alice,a,'alice-a');await login(db,null);const catalog=(await rows(db,'select public.tk7_venue_catalog() result'))[0].result;assert.deepEqual(catalog.map(x=>x.id),['tk7']);
 const shared=(await rows(db,"select public.tk7_venue_catalog('alice-a') result"))[0].result;assert.deepEqual(shared.map(x=>x.id),['alice-a']);await assert.rejects(rows(db,'select public.tk7_my_account()'),/permission denied/);
 await db.exec('reset role');await db.exec('set role service_role');const ctx=(await rows(db,"select public.tk7_signup_context('alice-a') result"))[0].result;assert.equal(ctx.group,'tenant:'+a.id);assert.deepEqual(ctx.venues.map(x=>x.id),['alice-a']);assert.equal(ctx.owner_email,undefined);
 }finally{await db.close();}
});
test('every shipped legacy session RPC rejects a session belonging to another owner before any work',async()=>{
 const db=await setup(true);try{
  const a=await approve(db,await apply(db,alice,'A')),b=await approve(db,await apply(db,bob,'B'));await venue(db,alice,a,'alice-a');await venue(db,bob,b,'bob-b');
  await login(db,bob,'bob-b');const sid=(await rows(db,"select public.tk7_admin_open_session('2099-01-01',8,'20:15',true,'bob-b') id"))[0].id;
  await login(db,alice,'alice-a');const functions=await rows(db,"select proname,proargnames,pg_get_function_identity_arguments(oid) args from pg_proc where pronamespace='public'::regnamespace and proname like 'tk7_admin_%' and 'p_session'=any(proargnames)");
  assert.ok(functions.length>=10);
  for(const f of functions){const args=f.args.split(', ').map((arg,i)=>'$'+(i+1)+'::'+arg.split(' ').slice(1).join(' ')),params=f.proargnames.map(n=>n==='p_session'?sid:null);await assert.rejects(rows(db,`select public.${f.proname}(${args.join(',')})`,params),/Venue access denied/,f.proname);}
  await assert.rejects(rows(db,"select public.tk7_admin_overview('bob-b')"),/Admin required/);
  const overview=(await rows(db,"select public.tk7_admin_overview('alice-a') result"))[0].result;assert.equal(overview.settings.group_id,'tenant:'+a.id);assert.deepEqual(overview.groups,[]);
  await login(db,platform);const catalog=(await rows(db,'select public.tk7_venue_catalog() result'))[0].result;assert.deepEqual(catalog.map(v=>v.id),['tk7']);
 }finally{await db.close();}
});
test('media uploads work without a venue header and never allow another account folder',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A'));await venue(db,alice,a,'alice-a');await login(db,alice);
 await rows(db,"insert into storage.objects values('tk7-tactics-media',$1)",[alice+'/video/video.mp4']);
 await assert.rejects(rows(db,"insert into storage.objects values('tk7-tactics-media',$1)",[bob+'/video/video.mp4']),/row-level security/);
 await login(db,bob);assert.equal((await rows(db,'select * from storage.objects')).length,0);
 }finally{await db.close();}
});
test('administrator assignment uses verified Auth email rather than a user-supplied profile email',async()=>{
 const db=await setup();try{const a=await approve(db,await apply(db,alice,'A'));await venue(db,alice,a,'alice-a');
 await db.exec('reset role');await db.query("update public.profiles set email='staff@test.invalid' where id=$1",[bob]);
 await login(db,alice,'alice-a');await rows(db,"select public.tk7_assign_venue_admin('alice-a','staff@test.invalid')");
 const account=(await rows(db,'select public.tk7_my_account() result'))[0].result;assert.equal(account.admins[0].user_id,staff);assert.equal(account.admins[0].email,'staff@test.invalid');
 await db.exec('reset role');await db.query('delete from public.profiles where id=$1',[bob]);await login(db,bob);
 await assert.rejects(rows(db,"insert into public.profiles(id,email,display_name,role,status) values($1,'staff@test.invalid','Fake','admin','pending')",[bob]),/row-level security/);
 await rows(db,"insert into public.profiles(id,email,display_name,role,status) values($1,'bob@test.invalid','Bob','admin','pending')",[bob]);
 }finally{await db.close();}
});
test('internal ownership, subscription and session assertion functions are not client APIs',async()=>{
 const db=await setup();try{
 for(const role of ['anon','authenticated'])for(const fn of ['organization_active(text)','owns_organization(text)','can_configure_venue(text)','assert_session_admin(uuid)']){
  const result=(await rows(db,"select has_function_privilege($1,$2,'execute') allowed",[role,'tk7_private.'+fn]))[0];assert.equal(result.allowed,false,role+' '+fn);
 }
 await login(db,null);await assert.rejects(rows(db,"select tk7_private.owns_organization('tk7')"),/permission denied/);
 await login(db,alice);await assert.rejects(rows(db,"select tk7_private.assert_session_admin(gen_random_uuid())"),/permission denied/);
 }finally{await db.close();}
});
test('PNG logos can be uploaded for a new owned venue while assigned staff and other owners are denied',async()=>{
 const db=await logoDatabase();try{const a=await approve(db,await apply(db,alice,'A'));await login(db,alice);const path=a.id+'/alice-new/'+logoName;await putLogo(db,path);
 const v=await saveLogo(db,a,{id:'alice-new',name:'New',map_url:'https://maps.app.goo.gl/new',default_start_time:'20:15',default_minutes:8,is_visible:true,is_primary:true,default_teams:['green','red']},path,null);assert.equal(v.logo_path,path);
 await rows(db,"select public.tk7_assign_venue_admin('alice-new','staff@test.invalid')");await login(db,staff,'alice-new');await assert.rejects(putLogo(db,a.id+'/alice-new/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png'),/row-level security/);await assert.rejects(saveLogo(db,a,v,null),/Owner required/);
 await login(db,bob);await assert.rejects(putLogo(db,a.id+'/alice-new/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png'),/row-level security/);
 await login(db,null);const catalog=(await rows(db,"select public.tk7_venue_catalog('alice-new') result"))[0].result;assert.equal(catalog[0].logo_path,path);
 }finally{await db.close();}
});
test('current logos survive failed cleanup, stale saves and replayed creation responses',async()=>{
 const db=await logoDatabase();try{const a=await approve(db,await apply(db,alice,'A'));const v=await venue(db,alice,a,'alice-a'),path=a.id+'/alice-a/'+logoName;await putLogo(db,path);const saved=await saveLogo(db,a,v,path);
 assert.equal((await rows(db,"delete from storage.objects where name=$1 returning name",[path])).length,0);
 const other=a.id+'/alice-a/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';await putLogo(db,other);await assert.rejects(saveLogo(db,a,saved,other,v.updated_at),/Venue changed/);
 await assert.rejects(saveLogo(db,a,saved,other,null),/Venue changed/);
 const repeated=await saveLogo(db,a,saved,path,null);assert.equal(repeated.logo_path,path);
 const replaced=await saveLogo(db,a,saved,other);assert.equal(replaced.logo_path,other);assert.equal((await rows(db,'delete from storage.objects where name=$1 returning name',[path])).length,1);assert.equal((await rows(db,'delete from storage.objects where name=$1 returning name',[other])).length,0);
 }finally{await db.close();}
});
test('logo saves require an uploaded PNG in the same organization and venue',async()=>{
 const db=await logoDatabase();try{const a=await approve(db,await apply(db,alice,'A')),v=await venue(db,alice,a,'alice-a');await assert.rejects(saveLogo(db,a,v,a.id+'/alice-a/'+logoName),/Uploaded PNG/);await assert.rejects(saveLogo(db,a,v,'https://evil.test/logo.png'),/Uploaded PNG/);
 await login(db,null);assert.equal((await rows(db,"select has_function_privilege('anon','tk7_private.can_write_venue_logo(text)','execute') allowed"))[0].allowed,false);
 await db.exec('reset role');const bucket=(await rows(db,"select * from storage.buckets where id='tk7-venue-logos'"))[0];assert.equal(bucket.public,true);assert.deepEqual(bucket.allowed_mime_types,['image/png']);assert.equal(Number(bucket.file_size_limit),2097152);
 }finally{await db.close();}
});

async function avatarDatabase(){const db=await logoDatabase();const dir=new URL('../../supabase/migrations/',import.meta.url);const name=fs.readdirSync(dir).find(n=>n.endsWith('_profile_avatars.sql'));const sql=fs.readFileSync(name?new URL(name,dir):new URL('../../supabase/profile-avatars.sql',import.meta.url),'utf8');await db.transaction(tx=>tx.exec(sql));return db;}
const avatarName='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png';
const putAvatar=(db,path)=>rows(db,"insert into storage.objects(bucket_id,name) values('tk7-profile-avatars',$1)",[path]);
const saveAvatar=(db,path,expected=null)=>rows(db,'select public.tk7_set_profile_avatar($1,$2) path',[path,expected]);
test('personal avatars only allow the signed-in profile and cannot alter role or status',async()=>{const db=await avatarDatabase();try{await login(db,alice);const path=alice+'/'+avatarName;await putAvatar(db,path);assert.equal((await saveAvatar(db,path))[0].path,path);assert.equal((await rows(db,'select role,status from public.profiles where id=$1',[alice]))[0].status,'pending');await assert.rejects(putAvatar(db,bob+'/'+avatarName),/row-level security/);await login(db,bob);await assert.rejects(saveAvatar(db,path),/Own uploaded image/);assert.equal((await rows(db,'delete from storage.objects where name=$1 returning name',[path])).length,0);await login(db,null);await assert.rejects(saveAvatar(db,path),/permission denied/);}finally{await db.close();}});
test('personal avatars protect referenced files, stale revisions and lost-response retries',async()=>{const db=await avatarDatabase();try{await login(db,alice);const first=alice+'/'+avatarName,next=alice+'/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';await putAvatar(db,first);await putAvatar(db,next);await saveAvatar(db,first);assert.equal((await rows(db,'delete from storage.objects where name=$1 returning name',[first])).length,0);await assert.rejects(saveAvatar(db,next),/changed/);await saveAvatar(db,first);await saveAvatar(db,next,first);assert.equal((await rows(db,'delete from storage.objects where name=$1 returning name',[first])).length,1);await assert.rejects(saveAvatar(db,null,first),/changed/);await saveAvatar(db,null,next);assert.equal((await rows(db,'delete from storage.objects where name=$1 returning name',[next])).length,1);}finally{await db.close();}});

test('per-venue team sizes govern registration atomically and preserve existing sessions',async()=>{
 const db=await logoDatabase();try{
 await db.exec('reset role');
 for(const definition of JSON.parse(fs.readFileSync(new URL('./team-size-bootstrap.json',import.meta.url),'utf8')))await db.exec(definition);
 await db.exec(read('20261204135116_player_team_size.sql'));await db.exec(read('20261204135550_fixture_team_size_consistency.sql'));
 assert.equal((await rows(db,'select team_size from public.tk7_signup_sessions limit 1'))[0].team_size,7);
 await login(db,platform);let v=(await rows(db,"select * from public.tk7_venues where id='tk7'"))[0];
 const save=async n=>(await rows(db,'select public.tk7_save_venue_settings($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) result',[v.organization_id,v.id,v.name,v.map_url,v.default_start_time,v.default_minutes,v.is_visible,v.is_primary,v.default_teams,v.default_template_id,v.updated_at,null,n]))[0].result;
 v=await save(5);assert.equal(v.team_size,5);
 await db.exec('reset role');await rows(db,"insert into public.match_days(venue_id,match_date,settings,schedule) values('tk7','2099-02-01','{}','[]')");await login(db,platform);

 const sid=(await rows(db,"select public.tk7_admin_open_session('2099-01-01',8,'20:15',true,'tk7') id"))[0].id;
 await db.exec('reset role');assert.equal((await rows(db,'select team_size from public.tk7_signup_sessions where id=$1',[sid]))[0].team_size,5);
 await db.exec('reset role');
 await rows(db,'select public.tk7_signup_batch($1,gen_random_uuid(),$2,$3,$4)',[sid,'line-owner','green',['a','b','c','d','e']]);
 await assert.rejects(rows(db,'select public.tk7_signup_batch($1,gen_random_uuid(),$2,$3,$4)',[sid,'line-owner','green',['overflow']]),/Not enough seats/);
 assert.equal((await rows(db,"select count(*)::int n from public.tk7_signup_entries where session_id=$1",[sid]))[0].n,5);
 assert.equal((await rows(db,'select public.tk7_read_roster($1) result',[sid]))[0].result.teamSize,5);
 await db.exec('alter table public.tk7_signup_entries alter column id set default gen_random_uuid();update public.tk7_signup_entries set id=gen_random_uuid() where id is null');
 const revision=(await rows(db,'select revision from public.tk7_signup_sessions where id=$1',[sid]))[0].revision;
 await assert.rejects(rows(db,"select public.tk7_admin_import_roster($1,gen_random_uuid(),$2,'2099-01-01',$3)",[sid,revision,JSON.stringify([{team:'green',slots:Array(7).fill('wrong size')}])]),/all team slots/);
 await rows(db,"select public.tk7_admin_import_roster($1,gen_random_uuid(),$2,'2099-01-01',$3)",[sid,revision,JSON.stringify([{team:'green',slots:Array(5).fill('updated')}])]);
 assert.equal((await rows(db,"select count(*)::int n from public.tk7_signup_entries where session_id=$1 and name='updated'",[sid]))[0].n,5);

 await login(db,platform);v=await save(11);
 const oldFixtureSession=(await rows(db,"select public.tk7_admin_open_session('2099-02-01',8,'20:15',true,'tk7') id"))[0].id;
 await db.exec('reset role');assert.equal((await rows(db,'select team_size from public.tk7_signup_sessions where id=$1',[oldFixtureSession]))[0].team_size,5);
 await rows(db,"insert into public.match_days(venue_id,match_date,settings,schedule) values('tk7','2099-01-01','{}','[]')");assert.equal((await rows(db,"select settings->>'playersPerTeam' n from public.match_days where venue_id='tk7' and match_date='2099-01-01'"))[0].n,'5');await login(db,platform);

 await rows(db,"select public.tk7_admin_open_session('2099-01-01',8,'20:15',true,'tk7')");
 await db.exec('reset role');assert.equal((await rows(db,'select team_size from public.tk7_signup_sessions where id=$1',[sid]))[0].team_size,5);
 await login(db,platform);const big=(await rows(db,"select public.tk7_admin_open_session('2099-01-02',8,'20:15',true,'tk7') id"))[0].id;
 await db.exec('reset role');await rows(db,'select public.tk7_signup_batch($1,gen_random_uuid(),$2,$3,$4)',[big,'line-owner','green',Array.from({length:11},(_,i)=>'name '+i)]);
 assert.equal((await rows(db,'select max(slot) n from public.tk7_signup_entries where session_id=$1',[big]))[0].n,11);
 await assert.rejects(rows(db,'update public.tk7_signup_entries set slot=6 where session_id=$1',[sid]),/Slot exceeds/);
 await assert.rejects(rows(db,'update public.tk7_signup_sessions set team_size=6 where id=$1',[sid]),/cannot change/);
 await login(db,staff);await assert.rejects(save(6),/Owner required/);
 }finally{await db.close();}
});

test('different owners keep independent capacities and their own LINE imports',async()=>{
 const db=await logoDatabase();try{
 await db.exec('reset role');for(const definition of JSON.parse(fs.readFileSync(new URL('./team-size-bootstrap.json',import.meta.url),'utf8')))await db.exec(definition);await db.exec(read('20261204135116_player_team_size.sql'));await db.exec(read('20261204135550_fixture_team_size_consistency.sql'));
 const org=await approve(db,await apply(db,alice,'Six a side'));let v=await venue(db,alice,org,'alice-six');
 await login(db,alice,'alice-six');
 v=(await rows(db,'select public.tk7_save_venue_settings($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) result',[org.id,v.id,v.name,v.map_url,v.default_start_time,v.default_minutes,v.is_visible,v.is_primary,v.default_teams,v.default_template_id,v.updated_at,null,6]))[0].result;
 const sid=(await rows(db,"select public.tk7_admin_open_session('2099-01-03',8,'20:15',true,'alice-six') id"))[0].id;
 await rows(db,"select public.tk7_admin_import_roster($1,gen_random_uuid(),0,'2099-01-03',$2)",[sid,JSON.stringify([{team:'green',slots:Array(6).fill('Alice squad')}])]);
 await db.exec('reset role');assert.equal((await rows(db,'select team_size from public.tk7_signup_sessions where id=$1',[sid]))[0].team_size,6);assert.equal((await rows(db,"select team_size from public.tk7_venues where id='tk7'"))[0].team_size,7);
 await login(db,bob,'alice-six');await assert.rejects(rows(db,"select public.tk7_admin_import_roster($1,gen_random_uuid(),0,'2099-01-03',$2)",[sid,JSON.stringify([{team:'green',slots:Array(6).fill('other owner')}])]),/denied|Admin required/);
 }finally{await db.close();}
});

const deleteMigration=()=>read(fs.readdirSync(new URL('../../supabase/migrations/',import.meta.url)).find(n=>n.endsWith('_delete_empty_venue.sql')));
test('only an owner can delete an empty secondary venue with its exact revision',async()=>{
 const db=await setup();try{await db.exec(deleteMigration());const o=await approve(db,await apply(db,alice,'Alice'),3,3);const primary=await venue(db,alice,o,'alice-main'),secondary=await venue(db,alice,o,'alice-extra');
 await login(db,staff);await assert.rejects(rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[o.id,secondary.id,secondary.updated_at]),/Owner required/);
 await login(db,null);await assert.rejects(rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[o.id,secondary.id,secondary.updated_at]),/permission denied/);
 await login(db,alice);await assert.rejects(rows(db,'select public.tk7_delete_empty_venue($1,$2,null)',[o.id,secondary.id]),/Venue changed/);
 await assert.rejects(rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[o.id,primary.id,primary.updated_at]),/Primary venue/);
 await rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[o.id,secondary.id,secondary.updated_at]);
 await rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[o.id,secondary.id,secondary.updated_at]);
 assert.equal((await rows(db,'select count(*)::int n from public.tk7_venues where organization_id=$1',[o.id]))[0].n,1);
 }finally{await db.close();}
});
test('venue deletion preserves fixtures and sessions and cannot cross ownership boundaries',async()=>{
 const db=await setup();try{await db.exec(deleteMigration());const o=await approve(db,await apply(db,alice,'Alice'),4,3);await venue(db,alice,o,'alice-main');const fixtures=await venue(db,alice,o,'alice-fixtures'),sessions=await venue(db,alice,o,'alice-sessions');
 await login(db,alice,fixtures.id);await rows(db,"insert into public.match_days(venue_id,match_date,settings,schedule) values($1,'2030-01-01','{}','[]')",[fixtures.id]);
 await db.exec('reset role');await rows(db,"insert into public.tk7_signup_sessions(venue_id,match_date,environment,group_id,teams) values($1,'2030-01-01','production','tk7',array['green','red'])",[sessions.id]);
 await login(db,alice);for(const v of [fixtures,sessions])await assert.rejects(rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[o.id,v.id,v.updated_at]),/Venue has history/);
 const other=await approve(db,await apply(db,bob,'Bob'));await venue(db,bob,other,'bob-main');await login(db,bob);
 await assert.rejects(rows(db,'select public.tk7_delete_empty_venue($1,$2,$3)',[other.id,fixtures.id,fixtures.updated_at]),/Venue access denied/);
 await db.exec('reset role');assert.equal((await rows(db,'select count(*)::int n from public.match_days where venue_id=$1',[fixtures.id]))[0].n,1);assert.equal((await rows(db,'select count(*)::int n from public.tk7_signup_sessions where venue_id=$1',[sessions.id]))[0].n,1);
 }finally{await db.close();}
});
