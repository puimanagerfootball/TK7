import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const venueA={id:'tk7',name:'TK7 Stadium',map_url:'https://maps.app.goo.gl/venue-a',default_start_time:'20:15',default_minutes:8,is_primary:true,is_visible:true,updated_at:'2026-12-03T12:00:00.123456+00:00'};
const venueB={id:'venue-b',name:'สนาม B',map_url:'https://maps.app.goo.gl/venue-b',default_start_time:'19:00',default_minutes:10,is_primary:false,is_visible:true,updated_at:'2026-12-03T12:00:00.123456+00:00'};
const date='2026-12-04',uid='11111111-1111-4111-8111-111111111111';
const wait=async predicate=>{for(let i=0;i<150;i++){if(predicate())return;await new Promise(r=>setTimeout(r,10));}throw Error('Page did not reach expected state');};
async function page({search='',primary='tk7',signedIn=true,role='superadmin',defaults={},avatarPath=null}={}){
 const errors=[],calls=[],catalog=[{...venueA,...defaults,is_primary:primary==='tk7'},{...venueB,is_primary:primary==='venue-b'}];
 const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',error=>errors.push(error.message));virtualConsole.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM(fs.readFileSync(root+'/index.html','utf8'),{url:'https://puimanagerfootball.github.io/TK7/'+search,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const w=dom.window;
 Object.assign(w,{Headers,Request,Response,AbortController,TextEncoder,TextDecoder});
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
 w.IntersectionObserver=class{observe(){}disconnect(){}};w.ResizeObserver=class{observe(){}disconnect(){}};
 w.alert=message=>errors.push('alert: '+message);w.confirm=()=>true;w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 w.fetch=async(url,options={})=>{
  const u=new URL(url),headers=new Headers(options.headers),method=options.method||'GET',body=options.body?JSON.parse(options.body):null;
  calls.push({path:u.pathname,params:u.searchParams,headers,method,body});
  const json=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
  if(u.pathname.endsWith('/tk7_venues'))return json(catalog);
  if(u.pathname.endsWith('/profiles'))return json([{id:uid,display_name:'Test admin',role,status:'approved',avatar_path:avatarPath}]);
  if(u.pathname.includes('/rpc/')){
   const name=u.pathname.split('/').pop();
   if(name==='superadmin_exists')return json(true);
   if(name==='tk7_venue_catalog')return json(catalog.map(v=>({...v,organization_id:'tk7',can_manage:signedIn,can_configure:signedIn&&role==='superadmin'})));
   if(name==='tk7_admin_overview')return json({settings:{group_id:'test',environment:'production'},groups:[],sessions:[]});
   if(name==='tk7_save_owned_venue'){
    const original=catalog.find(v=>v.id===body.p_id);assert.equal(body.p_version,original?.updated_at??null);
    const value={id:body.p_id,name:body.p_name,map_url:body.p_map_url,default_start_time:body.p_start_time,default_minutes:body.p_minutes,is_primary:body.p_primary,is_visible:body.p_visible,default_teams:body.p_teams,default_template_id:body.p_template,updated_at:new Date().toISOString()};
    if(value.is_primary)catalog.forEach(v=>v.is_primary=false);
    const old=catalog.findIndex(v=>v.id===value.id);if(old<0)catalog.push(value);else catalog[old]=value;
    return json(value);
   }
   throw Error('Unexpected RPC '+name);
  }
  if(u.pathname.endsWith('/match_days')){
   const id=headers.get('x-tk7-venue');assert.equal(u.searchParams.get('venue_id'),'eq.'+id);
   if(method!=='GET')throw Error('Navigation must not write match days');
   if(u.searchParams.get('match_date')?.startsWith('lt.'))return json([]);
   if(u.searchParams.get('match_date')?.startsWith('eq.')&&u.searchParams.get('match_date')!=='eq.'+date)return json([]);
   return json([{venue_id:id,match_date:date,updated_at:'2026-12-03T12:00:00Z',settings:{startTime:id==='tk7'?'20:15':'19:00',timePerMatch:id==='tk7'?8:10,activeTeams:['green','red','blue','black','yellow']},
    schedule:[{home:id==='tk7'?'green':'blue',away:id==='tk7'?'red':'yellow',homeScore:null,awayScore:null}]}]);
  }
  if(method==='GET')return json([]);
  throw Error('Unexpected network request '+url);
 };
 const source=fs.readFileSync(root+'/index.html','utf8');
 const scripts=[...source.matchAll(/<script\b([^>]*)src="([^"]+)"[^>]*>/g)].filter(m=>!m[1].includes('module')&&!m[2].startsWith('https:')).map(m=>m[2].split('?')[0]);
 for(const file of scripts){
  w.eval(fs.readFileSync(root+'/'+file,'utf8')+'\n//# sourceURL='+file);
  if(file.startsWith('vendor/supabase')){
   const create=w.supabase.createClient;
   w.supabase.createClient=(...args)=>{
    const client=create(...args);client.auth.getSession=async()=>({data:{session:signedIn?{user:{id:uid,email:'admin@example.invalid'},access_token:'test-token'}:null},error:null});
    client.auth.onAuthStateChange=()=>({data:{subscription:{unsubscribe(){}}}});
    client.channel=()=>{const channel={on:()=>channel,subscribe:()=>channel};return channel;};return client;
   };
  }
 }
 await wait(()=>w.document.getElementById('venue-select').options.length===2&&w.document.querySelectorAll('#schedule-container .match-card').length===1);
 return {dom,w,errors,calls,catalog,close:()=>w.close()};
}
const choose=async(p,id)=>{const select=p.w.document.getElementById('venue-select');select.value=id;select.dispatchEvent(new p.w.Event('change',{bubbles:true}));await wait(()=>!select.disabled&&select.value===id&&p.w.document.querySelector('.page.active .match-card .team-emblem')?.classList.contains(id==='tk7'?'green':'blue'));};
test('the actual page starts and switches same-date fixtures and maps without writes',async()=>{
 const p=await page();try{
  assert.equal(p.w.document.querySelector('#venue-map').href,venueA.map_url);
  await choose(p,'venue-b');assert.equal(p.w.document.querySelector('#venue-map').href,venueB.map_url);
  assert.ok(p.w.document.querySelector('#schedule-container').textContent.includes('ทีมฟ้า'));
  assert.equal(p.calls.some(c=>c.path.endsWith('/match_days')&&c.method!=='GET'),false);
  assert.equal(p.calls.some(c=>c.path.endsWith('/tk7_admin_open_session')),false);
  assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});
test('explicit venue links override the configured primary venue',async()=>{
 const p=await page({search:'?venue=tk7',primary:'venue-b',signedIn:false});try{
  assert.equal(p.w.document.querySelector('#venue-select').value,'tk7');assert.equal(p.w.document.querySelector('#venue-map').href,venueA.map_url);
  assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});
test('a generic new visit uses the primary venue while an old date-only link stays at TK7',async()=>{
 const first=await page({primary:'venue-b',signedIn:false});try{
  assert.equal(first.w.document.querySelector('#venue-select').value,'venue-b');assert.equal(first.w.document.querySelector('#venue-map').href,venueB.map_url);assert.deepEqual(first.errors,[]);
 }finally{first.close();}
 const legacy=await page({search:'?date='+date,primary:'venue-b',signedIn:false});try{
  assert.equal(legacy.w.document.querySelector('#venue-select').value,'tk7');assert.equal(legacy.w.document.querySelector('#venue-map').href,venueA.map_url);assert.deepEqual(legacy.errors,[]);
 }finally{legacy.close();}
});
test('score recovery stays at its venue when switching away and returning',async()=>{
 const p=await page();try{
  p.w.document.querySelector('.nav-btn[data-page="page-scores"]').click();
  const input=p.w.document.querySelector('#scores-container .score-input[data-team="home"]');input.value='3';input.dispatchEvent(new p.w.Event('input',{bubbles:true}));
  await choose(p,'venue-b');assert.equal(p.w.document.querySelector('#score-recovery').hidden,true);
  await choose(p,'tk7');assert.equal(p.w.document.querySelector('#score-recovery').hidden,false);
  p.w.document.querySelector('[data-recovery-restore]').click();
  await wait(()=>p.w.document.querySelector('#score-recovery').hidden);
  assert.equal(p.w.document.querySelector('#scores-container .score-input[data-team="home"]').value,'3');
  assert.equal(p.calls.some(c=>c.path.endsWith('/match_days')&&c.method!=='GET'),false);assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});
test('owner-configured team colours and time apply to new dates without changing an already saved fixture',async()=>{
 const p=await page({defaults:{default_teams:['green','red','white','blue'],default_minutes:12,default_start_time:'19:30'}});try{
  p.w.document.querySelector('.nav-btn[data-page="page-setup"]').click();
  assert.equal(p.w.document.getElementById('venue-save-defaults'),null);
  const input=p.w.document.getElementById('match-date');input.value='2026-12-11';input.dispatchEvent(new p.w.Event('change',{bubbles:true}));
  await wait(()=>p.calls.some(c=>c.params.get('match_date')==='eq.2026-12-11'));
  await new Promise(r=>setTimeout(r,20));
  assert.equal(p.w.document.getElementById('start-time').value,'19:30');assert.equal(p.w.document.getElementById('time-per-match').value,'12');
  assert.deepEqual([...p.w.document.querySelectorAll('.team-switch:checked')].map(sw=>sw.dataset.teamSlug),['green','red','white','blue']);
  input.value=date;input.dispatchEvent(new p.w.Event('change',{bubbles:true}));
  await wait(()=>p.w.document.getElementById('time-per-match').value==='8');assert.equal(p.w.document.getElementById('start-time').value,'20:15');
  assert.equal(p.calls.some(c=>c.path.endsWith('/match_days')&&c.method!=='GET'),false);assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});
test('approved admins cannot use venue settings or save default settings',async()=>{
 const p=await page({role:'admin'});try{
  assert.equal(p.w.document.getElementById('venue-manager-btn').hidden,true);assert.equal(p.w.document.getElementById('venue-save-defaults'),null);
  p.w.document.getElementById('venue-manager-btn').click();
  await new Promise(r=>setTimeout(r,20));assert.equal(p.calls.some(c=>c.path.endsWith('/tk7_save_owned_venue')),false);assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('single-row header keeps identity in a closed account menu with keyboard and outside-click dismissal',async()=>{const p=await page();try{const d=p.w.document,menu=d.querySelector('#account-menu'),trigger=d.querySelector('#account-menu-trigger');await wait(()=>d.querySelector('#account-short-role').textContent==='ผู้ดูแล');assert.equal(menu.open,false);assert.equal(menu.querySelector('#auth-section')!==null,true);assert.equal(menu.parentElement,d.querySelector('.app-topbar'));assert.equal(d.querySelector('#venue-toolbar').parentElement,menu.parentElement);assert.equal(d.querySelector('#account-short-name').textContent,'Test admin');assert.match(trigger.getAttribute('aria-label'),/Test admin.*ผู้ดูแล/);menu.open=true;trigger.dispatchEvent(new p.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(menu.open,false);menu.open=true;d.querySelector('#content').dispatchEvent(new p.w.MouseEvent('click',{bubbles:true}));assert.equal(menu.open,false);assert.equal(d.querySelectorAll('#logout-btn').length,1);assert.equal(d.querySelectorAll('#help-btn').length,1);assert.deepEqual(p.errors,[]);}finally{p.close();}});

test('profile photo persists from the account and change/remove controls update the header',async()=>{const first=uid+'/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png',next=uid+'/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png',p=await page({avatarPath:first});try{const d=p.w.document;await wait(()=>!d.querySelector('#account-avatar-image').hidden);assert.ok(d.querySelector('#account-avatar-image').src.endsWith(first));assert.equal(d.querySelector('#account-avatar').hidden,true);assert.equal(d.querySelector('#profile-avatar-actions').hidden,false);const calls=[],api=p.w.TK7ProfileAvatar;p.w.TK7ProfileAvatar={...api,save:async(db,id,file,expected,guard)=>{calls.push({id,file,expected,current:guard()});return file?next:null;}};const input=d.querySelector('#profile-avatar-file');Object.defineProperty(input,'files',{value:[{name:'photo.jpg'}]});input.dispatchEvent(new p.w.Event('change'));await wait(()=>d.querySelector('#account-avatar-image').src.endsWith(next));assert.equal(calls[0].id,uid);assert.equal(calls[0].expected,first);assert.equal(calls[0].current,true);d.querySelector('#profile-avatar-remove').click();await wait(()=>d.querySelector('#account-avatar-image').hidden);assert.equal(d.querySelector('#account-avatar').hidden,false);assert.equal(calls[1].expected,next);assert.deepEqual(p.errors,[]);}finally{p.close();}});
