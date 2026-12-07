import test from 'node:test';
// The setup save control is moved, never recreated, as the opener changes.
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
async function page({search='',primary='tk7',signedIn=true,role='superadmin',defaults={},avatarPath=null,initialAuthEvent=false,assetGate=null,fixtureTeamSize=null,profileWaitsForCatalog=false}={}){
 const errors=[],calls=[],catalog=[{...venueA,...defaults,is_primary:primary==='tk7'},{...venueB,is_primary:primary==='venue-b'}];
 const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',error=>errors.push(error.message));virtualConsole.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM(fs.readFileSync(root+'/index.html','utf8'),{url:'https://puimanagerfootball.github.io/TK7/'+search,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const w=dom.window;let authListener,realtimeListener,authClient;let releaseProfile;const catalogReady=new Promise(resolve=>releaseProfile=resolve);
 const assets=[],append=w.document.head.append.bind(w.document.head);
 w.document.head.append=(...nodes)=>{append(...nodes);for(const node of nodes){if(node.tagName!=='SCRIPT')continue;const file=new URL(node.src).pathname.split('/').pop();if(!/^lineup-(path|tactics|media|video)\.js$/.test(file))continue;assets.push(file);Promise.resolve().then(()=>assetGate?.(file)).then(()=>{w.eval(fs.readFileSync(root+'/js/'+file,'utf8'));node.onload?.();}).catch(()=>node.onerror?.());}};
 Object.assign(w,{Headers,Request,Response,TextEncoder,TextDecoder,structuredClone});
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
 w.IntersectionObserver=class{observe(){}disconnect(){}};w.ResizeObserver=class{observe(){}disconnect(){}};
 w.alert=message=>errors.push('alert: '+message);w.confirm=()=>true;w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 w.fetch=async(url,options={})=>{
  const u=new URL(url),headers=new Headers(options.headers),method=options.method||'GET',body=options.body?JSON.parse(options.body):null;
  calls.push({path:u.pathname,params:u.searchParams,headers,method,body});
  if(u.pathname.endsWith('/tk7_venue_catalog'))releaseProfile();
  if(profileWaitsForCatalog&&u.pathname.endsWith('/profiles'))await catalogReady;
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
   return json([{venue_id:id,match_date:date,updated_at:'2026-12-03T12:00:00Z',settings:{...(fixtureTeamSize?{playersPerTeam:fixtureTeamSize}:{}),startTime:id==='tk7'?'20:15':'19:00',timePerMatch:id==='tk7'?8:10,activeTeams:['green','red','blue','black','yellow']},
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
    const client=create(...args);authClient=client;client.auth.getSession=async()=>({data:{session:signedIn?{user:{id:uid,email:'admin@example.invalid'},access_token:'test-token'}:null},error:null});
    client.auth.onAuthStateChange=callback=>{authListener=callback;if(initialAuthEvent)w.setTimeout(()=>callback('INITIAL_SESSION',signedIn?{user:{id:uid,email:'admin@example.invalid'}}:null),0);return{data:{subscription:{unsubscribe(){}}}};};
    client.channel=()=>{const channel={on:(event,filter,callback)=>{if(filter?.table==='match_days')realtimeListener=callback;return channel;},subscribe:()=>channel};return channel;};return client;
   };
  }
 }
 await wait(()=>w.document.getElementById('venue-select').options.length===2&&w.document.querySelectorAll('#schedule-container .match-card').length===1);
 return {dom,w,errors,calls,catalog,assets,authClient,emitAuth:(event,session)=>authListener?.(event,session),auth:event=>authListener?.(event,signedIn?{user:{id:uid,email:'admin@example.invalid'}}:null),realtime:payload=>realtimeListener?.(payload),close:()=>w.close()};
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

test('initial Auth notification does not repeat completed profile and venue reads',async()=>{const p=await page({initialAuthEvent:true});try{await new Promise(r=>setTimeout(r,80));assert.equal(p.calls.filter(c=>c.path.endsWith('/profiles')).length,1);assert.equal(p.calls.filter(c=>c.path.endsWith('/tk7_venue_catalog')).length,1);assert.deepEqual(p.errors,[]);}finally{p.close();}});
test('a late Realtime date list cannot replace the newly selected venue',async()=>{const p=await page();let release;try{const fetch=p.w.fetch;let started=false;p.w.fetch=(url,options)=>{const u=new URL(url);if(u.pathname.endsWith('/match_days')&&u.searchParams.get('select')==='match_date'&&new Headers(options.headers).get('x-tk7-venue')==='tk7'){started=true;return new Promise(r=>release=()=>r(new Response(JSON.stringify([{match_date:'2024-01-01'}]),{headers:{'Content-Type':'application/json'}})));}return fetch(url,options);};const pending=p.realtime({new:{venue_id:'tk7',match_date:'2025-01-01'}});await wait(()=>started);await choose(p,'venue-b');release();await pending;const selector=p.w.document.querySelector('#schedule-date-selector');assert.ok([...selector.options].some(o=>o.value===date));assert.equal([...selector.options].some(o=>o.value==='2024-01-01'),false);}finally{release?.();p.close();}});
test('out-of-order Realtime lists keep the newest date options',async()=>{const p=await page();const resolve=[];try{const fetch=p.w.fetch;p.w.fetch=(url,options)=>{const u=new URL(url);if(u.pathname.endsWith('/match_days')&&u.searchParams.get('select')==='match_date')return new Promise(r=>resolve.push(rows=>r(new Response(JSON.stringify(rows),{headers:{'Content-Type':'application/json'}}))));return fetch(url,options);};const a=p.realtime({new:{venue_id:'tk7',match_date:'2025-01-01'}}),b=p.realtime({new:{venue_id:'tk7',match_date:'2025-02-01'}});await wait(()=>resolve.length===2);resolve[1]([{match_date:date},{match_date:'2026-12-11'}]);await b;resolve[0]([{match_date:'2024-01-01'}]);await a;const values=[...p.w.document.querySelector('#schedule-date-selector').options].map(o=>o.value);assert.ok(values.includes('2026-12-11'));assert.equal(values.includes('2024-01-01'),false);}finally{for(const r of resolve)r([]);p.close();}});
test('profile upload stops showing busy text when an Auth refresh invalidates its operation',async()=>{const p=await page();let release;try{const d=p.w.document;let started=false;const gate=new Promise(r=>release=r);p.w.TK7ProfileAvatar={...p.w.TK7ProfileAvatar,save:async(db,id,file,expected,guard)=>{started=true;await gate;if(!guard())throw Error('account updated');return null;}};const input=d.querySelector('#profile-avatar-file');Object.defineProperty(input,'files',{value:[{name:'photo.png'}]});input.dispatchEvent(new p.w.Event('change'));await wait(()=>started);const before=p.calls.filter(c=>c.path.endsWith('/profiles')).length;p.auth('TOKEN_REFRESHED');await wait(()=>p.calls.filter(c=>c.path.endsWith('/profiles')).length>before);await new Promise(r=>setTimeout(r,10));release();await wait(()=>!input.disabled);assert.doesNotMatch(d.querySelector('#profile-avatar-status').textContent,/กำลัง/);assert.match(d.querySelector('#profile-avatar-status').textContent,/อีกครั้ง|ลองใหม่/);}finally{release?.();p.close();}});
test('account menu has a viewport height cap and internal scrolling',async()=>{const p=await page();try{const d=p.w.document,style=d.createElement('style');style.textContent=fs.readFileSync(root+'/css/header.css','utf8');d.head.append(style);const css=p.w.getComputedStyle(d.querySelector('#auth-section'));assert.equal(css.overflowY,'auto');assert.ok(parseFloat(css.maxHeight)>0);assert.ok(parseFloat(css.maxHeight)<=p.w.innerHeight-100);}finally{p.close();}});

test('actual page defers tactics until entry and video until requested',async()=>{const p=await page();try{assert.deepEqual(p.assets,[]);p.w.document.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!p.w.document.querySelector('#lineup-pitch').inert);assert.deepEqual(p.assets,['lineup-path.js','lineup-tactics.js']);await p.w.TK7LineupTools.video();assert.ok(p.w.TK7LineupVideo.openCurrent);assert.equal(p.assets.length,4);await p.w.TK7LineupTools.video();assert.equal(p.assets.length,4);assert.deepEqual(p.errors,[]);}finally{p.close();}});
test('actual page retries failed tactics and handles completion after navigation',async()=>{let first=true,release;const gate=new Promise(r=>release=r);const p=await page({assetGate:async file=>{if(file==='lineup-path.js'&&first){first=false;throw Error('offline');}if(file==='lineup-tactics.js')await gate;}});try{p.w.document.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>!p.w.document.querySelector('#lineup-tools-retry').hidden);p.w.document.querySelector('#lineup-tools-retry').click();await wait(()=>p.assets.includes('lineup-tactics.js'));p.w.document.querySelector('.nav-btn[data-page="page-schedule"]').click();release();await wait(()=>p.w.TK7Tactics);assert.ok(p.w.document.querySelector('#page-schedule').classList.contains('active'));p.w.document.querySelector('.nav-btn[data-page="page-lineup"]').click();await new Promise(r=>setTimeout(r,30));assert.equal(p.w.document.querySelector('#lineup-pitch').inert,false,JSON.stringify(p.errors));assert.deepEqual(p.errors,[]);}finally{release();p.close();}});

test('moving a midfielder updates the displayed and exported formation without replacing players',async()=>{
 const p=await page();try{
 p.w.document.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!p.w.document.querySelector('#lineup-pitch').inert);
 const d=p.w.document,slot=d.querySelector('[data-slot-id="CM"]'),select=d.querySelector('#formation-chips');
 for(let i=0;i<10;i++)slot.dispatchEvent(new p.w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
 assert.equal(select.selectedOptions[0].textContent,'3-2-1');assert.equal(p.w.TK7Tactics.snapshot().formation,'3-2-1');assert.equal(d.querySelector('[data-slot-id="CM"]'),slot);
 d.querySelector('#lineup-reset-points').click();assert.equal(select.value,'2-3-1');assert.equal(select.querySelector('[data-custom-formation]'),null);assert.equal(slot.style.top,'50%');assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});
test('pitch fits the remaining viewport and recalculates after resizing',async()=>{
 const p=await page();try{
 p.w.document.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics);
 const d=p.w.document,pitch=d.querySelector('#lineup-pitch'),content=d.querySelector('#content'),nav=d.querySelector('.bottom-nav');
 for(const height of [667,844,937,1080]){
 Object.defineProperty(p.w,'innerHeight',{value:height,configurable:true});content.getBoundingClientRect=()=>({top:70,bottom:height,height:height-70});pitch.getBoundingClientRect=()=>({top:250,width:420,height:630});nav.getBoundingClientRect=()=>({top:height-76});
 p.w.dispatchEvent(new p.w.Event('resize'));await new Promise(r=>setTimeout(r,30));
 const width=parseFloat(pitch.parentElement.style.getPropertyValue('--lineup-pitch-width'));assert.ok(width>=216&&width<=420);assert.ok(250+width*1.5+16<=height-76+.01);
 }
 assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('every supported team size has matching tactical presets and goalkeeper',async()=>{for(const count of [4,5,6,7,8,9,10,11]){const p=await page({fixtureTeamSize:count,defaults:{team_size:count}});try{const d=p.w.document;d.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!d.querySelector('#lineup-pitch').inert);const select=d.querySelector('#formation-chips');for(const option of [...select.options]){select.value=option.value;select.dispatchEvent(new p.w.Event('change'));assert.equal(d.querySelectorAll('#lineup-pitch .pitch-slot').length,count);assert.equal(p.w.TK7Tactics.snapshot().players.length,count);assert.ok([...d.querySelectorAll('#lineup-pitch .slot-dot-face')].every(n=>n.textContent===''));assert.ok(p.w.TK7Tactics.snapshot().players.every(player=>player.label===''));assert.ok(d.querySelector('#lineup-pitch .pitch-slot').getAttribute('aria-label'));assert.equal(option.value.split('-').reduce((n,v)=>n+Number(v),1),count);}assert.deepEqual(p.errors,[]);}finally{p.close();}}});

test('double click edits a name in a dialog and keyboard resizing leaves the pitch stable',async()=>{const p=await page();try{const d=p.w.document;d.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!d.querySelector('#lineup-pitch').inert);const pitch=d.querySelector('#lineup-pitch'),wrap=pitch.parentElement;wrap.style.setProperty('--lineup-pitch-width','350px');pitch.querySelector('[data-slot-id="CM"]').dispatchEvent(new p.w.MouseEvent('dblclick',{bubbles:true}));const dialog=d.querySelector('#lineup-name-dialog'),input=d.querySelector('#lineup-name-input');assert.equal(dialog.open,true);assert.equal(d.activeElement,input);assert.equal(pitch.querySelector('.slot-name-input'),null);d.querySelector('#content').getBoundingClientRect=()=>({top:70,bottom:400,height:330});pitch.getBoundingClientRect=()=>({top:250,width:350,height:525});p.w.dispatchEvent(new p.w.Event('resize'));await new Promise(r=>setTimeout(r,30));assert.equal(wrap.style.getPropertyValue('--lineup-pitch-width'),'350px');input.value='Pui';d.querySelector('#lineup-name-form').dispatchEvent(new p.w.Event('submit',{bubbles:true,cancelable:true}));assert.equal(dialog.open,false);assert.equal(pitch.querySelector('[data-slot-id="CM"] .slot-name').textContent,'Pui');assert.equal(d.querySelector('.lineup-name-open'),null);assert.deepEqual(p.errors,[]);}finally{p.close();}});
test('cancelled names are discarded and leaving the lineup closes the editor',async()=>{const p=await page();try{const d=p.w.document;d.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!d.querySelector('#lineup-pitch').inert);const open=()=>d.querySelector('#lineup-pitch [data-slot-id="CM"]').dispatchEvent(new p.w.MouseEvent('dblclick',{bubbles:true}));open();d.querySelector('#lineup-name-input').value='discard';d.querySelector('#lineup-name-cancel').click();assert.equal(d.querySelector('#lineup-pitch [data-slot-id="CM"] .slot-name').textContent,'ว่าง');open();d.querySelector('.nav-btn[data-page="page-schedule"]').click();assert.equal(d.querySelector('#lineup-name-dialog').open,false);assert.equal(d.documentElement.classList.contains('lineup-name-open'),false);assert.deepEqual(p.errors,[]);}finally{p.close();}});

test('two finger taps with ordinary touch drift and a slower interval open the name dialog directly',async()=>{const p=await page();try{const d=p.w.document;d.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!d.querySelector('#lineup-pitch').inert);const pitch=d.querySelector('#lineup-pitch'),slot=pitch.querySelector('[data-slot-id="CM"]');pitch.setPointerCapture=()=>{};pitch.hasPointerCapture=()=>false;pitch.getBoundingClientRect=()=>({left:0,top:0,width:300,height:450});let now=1000;p.w.Date.now=()=>now;const fire=(node,type,x,y)=>{const event=new p.w.Event(type,{bubbles:true,cancelable:true});Object.assign(event,{button:0,isPrimary:true,pointerId:1,pointerType:'touch',clientX:x,clientY:y});node.dispatchEvent(event);};fire(slot,'pointerdown',150,225);fire(pitch,'pointermove',160,227);fire(pitch,'pointerup',160,227);now+=450;fire(slot,'pointerdown',150,225);fire(pitch,'pointerup',150,225);assert.equal(d.querySelector('#lineup-name-dialog').open,true);assert.equal(d.activeElement,d.querySelector('#lineup-name-input'));assert.equal(p.w.TK7Tactics.snapshot().players.find(p=>p.id==='CM').route.length,0);assert.deepEqual(p.errors,[]);}finally{p.close();}});

test('startup fetches the authorized catalog while the profile read is still pending',async()=>{const p=await page({profileWaitsForCatalog:true});try{assert.equal(p.calls.filter(c=>c.path.endsWith('/tk7_venue_catalog')).length,1);assert.equal(p.calls.filter(c=>c.path.endsWith('/profiles')).length,1);assert.ok(p.w.document.querySelector('#schedule-container .match-card'));assert.equal(p.calls.some(c=>c.method!=='GET'&&c.path.endsWith('/match_days')),false);assert.deepEqual(p.errors,[]);}finally{p.close();}});

test('known offscreen updates do not reload the date list but inserts do',async()=>{const p=await page();try{const select=p.w.document.querySelector('#schedule-date-selector'),option=p.w.document.createElement('option');option.value='2026-12-11';select.append(option);const before=p.calls.length;await p.realtime({eventType:'UPDATE',old:{match_date:'2026-12-11'},new:{venue_id:'tk7',match_date:'2026-12-11'}});assert.equal(p.calls.length,before);await p.realtime({eventType:'INSERT',new:{venue_id:'tk7',match_date:'2026-12-18'}});assert.equal(p.calls.length,before+1);assert.deepEqual(p.errors,[]);}finally{p.close();}});
test('a resize burst schedules only one tactical layout frame',async()=>{const p=await page();try{p.w.document.querySelector('.nav-btn[data-page="page-lineup"]').click();await wait(()=>p.w.TK7Tactics&&!p.w.document.querySelector('#lineup-pitch').inert);await new Promise(r=>setTimeout(r,30));let frames=0,run;p.w.requestAnimationFrame=callback=>{frames++;run=callback;return frames;};for(let i=0;i<5;i++)p.w.dispatchEvent(new p.w.Event('resize'));assert.equal(frames,1);run();p.w.dispatchEvent(new p.w.Event('resize'));assert.equal(frames,2);run();assert.deepEqual(p.errors,[]);}finally{p.close();}});

test('login submits once, keeps the password exact, and overlaps profile with authorized venue loading',async()=>{const p=await page({signedIn:false});let release;try{const d=p.w.document,modal=d.querySelector('#login-modal'),form=d.querySelector('#login-form'),gate=new Promise(r=>release=r);modal.style.display='block';form.querySelector('#login-email').value='user@example.invalid';form.querySelector('#login-password').value=' password with spaces ';let attempts=0;const session={user:{id:uid,email:'user@example.invalid'},access_token:'test-token'};let releaseCatalog;const catalogGate=new Promise(r=>releaseCatalog=r),fetch=p.w.fetch;let profilePending=false,catalogDuringProfile=false;p.w.fetch=async(url,options)=>{if(new URL(url).pathname.endsWith('/profiles')){profilePending=true;await catalogGate;}if(new URL(url).pathname.endsWith('/tk7_venue_catalog')){catalogDuringProfile=profilePending;releaseCatalog();}return fetch(url,options);};p.authClient.auth.signInWithPassword=async credentials=>{attempts++;assert.equal(credentials.password,' password with spaces ');await gate;p.authClient.auth.getSession=async()=>({data:{session},error:null});p.emitAuth('SIGNED_IN',session);return{data:{session},error:null};};const before=p.calls.filter(c=>c.path.endsWith('/tk7_venue_catalog')).length;form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>attempts===1);assert.equal(form.querySelector('button[type=submit]').disabled,true);assert.equal(form.getAttribute('aria-busy'),'true');release();await wait(()=>catalogDuringProfile);await wait(()=>form.querySelector('button[type=submit]').disabled===false);assert.equal(attempts,1);assert.equal(modal.style.display,'none');assert.equal(p.calls.filter(c=>c.path.endsWith('/tk7_venue_catalog')).length,before+1);assert.deepEqual(p.errors,[]);}finally{release?.();p.close();}});
test('a thrown login request restores the form and retains the retry draft',async()=>{const p=await page({signedIn:false});try{const d=p.w.document,form=d.querySelector('#login-form');d.querySelector('#login-password').value='retry password';let attempts=0;p.authClient.auth.signInWithPassword=async()=>{attempts++;throw Error('Network unavailable');};form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>attempts===1&&!form.querySelector('button[type=submit]').disabled);assert.equal(d.querySelector('#login-password').value,'retry password');form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>attempts===2&&!form.querySelector('button[type=submit]').disabled);assert.equal(form.hasAttribute('aria-busy'),false);assert.equal(p.errors.filter(e=>e.startsWith('alert:')).length,2);assert.equal(p.errors.filter(e=>!e.startsWith('alert:')).length,0);}finally{p.close();}});
test('signup and recovery email clicks do not issue duplicate requests',async()=>{const p=await page({signedIn:false});let release;try{const d=p.w.document;let calls=0;const gate=new Promise(r=>release=r);p.authClient.auth.signUp=async()=>{calls++;await gate;return{data:{user:{id:uid},session:null},error:null};};d.querySelector('#signup-name').value='Player';d.querySelector('#signup-email').value='player@example.invalid';d.querySelector('#signup-password').value='long enough password';const form=d.querySelector('#signup-form');form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>calls===1);release();await wait(()=>!form.querySelector('button[type=submit]').disabled);let recover=0,finish;const recovery=new Promise(r=>finish=r);p.authClient.auth.resetPasswordForEmail=async()=>{recover++;await recovery;return{error:null};};d.querySelector('#forgot-password-link').click();d.querySelector('#forgot-password-link').click();await wait(()=>recover===1);finish();await wait(()=>!d.querySelector('#login-form button[type=submit]').disabled);assert.equal(recover,1);assert.equal(p.errors.filter(e=>!e.startsWith('alert:')).length,0);}finally{release?.();p.close();}});
test('password reset and logout each submit once and unlock after a recoverable failure',async()=>{const p=await page();let release,finish;try{const d=p.w.document,form=d.querySelector('#reset-password-form');d.querySelector('#new-password').value='long enough password';d.querySelector('#new-password-confirm').value='long enough password';let resets=0;const gate=new Promise(r=>release=r);p.authClient.auth.updateUser=async()=>{resets++;await gate;return{error:{message:'Try again'}};};form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>resets===1);assert.equal(form.getAttribute('aria-busy'),'true');release();await wait(()=>!form.querySelector('button[type=submit]').disabled);assert.equal(d.querySelector('#new-password').value,'long enough password');let logouts=0;const logoutGate=new Promise(r=>finish=r);p.authClient.auth.signOut=async()=>{logouts++;await logoutGate;throw Error('Offline');};const logout=d.querySelector('#logout-btn');logout.click();logout.click();await wait(()=>logouts===1);assert.equal(logout.disabled,true);finish();await wait(()=>!logout.disabled);assert.equal(logouts,1);assert.equal(p.errors.filter(e=>!e.startsWith('alert:')).length,0);}finally{release?.();finish?.();p.close();}});

test('setup keeps one original save button inside the scoreboard after team selection changes',async()=>{const p=await page();try{const d=p.w.document,button=d.querySelector('#generate-schedule-btn');assert.ok(d.querySelector('#schedule-preview-content .opener-board-actions').contains(button));const sw=d.querySelector('.team-switch[data-team-slug="purple"]');sw.checked=!sw.checked;sw.dispatchEvent(new p.w.Event('change',{bubbles:true}));assert.equal(d.querySelector('#generate-schedule-btn'),button);assert.equal(d.querySelectorAll('#generate-schedule-btn').length,1);assert.ok(d.querySelector('#schedule-preview-content .opener-board-actions').contains(button));assert.deepEqual(p.errors,[]);}finally{p.close();}});

test('a realtime burst shares the active fixture read and performs one fresh follow-up',async()=>{const p=await page();let release;try{const d=p.w.document,selected=d.querySelector('#schedule-date-selector').value,gate=new Promise(r=>release=r),fetch=p.w.fetch;let reads=0;p.w.fetch=async(url,options)=>{const u=new URL(url);if(u.pathname.endsWith('/match_days')&&u.searchParams.get('select')==='*'&&u.searchParams.get('match_date')==='eq.'+selected){reads++;if(reads===1)await gate;}return fetch(url,options);};const event={eventType:'UPDATE',new:{venue_id:'tk7',match_date:selected}};const jobs=Array.from({length:6},()=>p.realtime(event));await wait(()=>reads===1);release();await Promise.all(jobs);assert.equal(reads,2);assert.ok(d.querySelector('#schedule-container .match-card'));assert.equal(p.calls.some(c=>c.method!=='GET'&&c.path.endsWith('/match_days')),false);assert.deepEqual(p.errors,[]);}finally{release?.();p.close();}});

test('header keeps venue name visible and marks exactly the selected venue in its logo picker',async()=>{const p=await page();try{const d=p.w.document,picker=d.querySelector('#venue-select'),name=d.querySelector('#venue-name');assert.equal(name.hidden,false);assert.equal(picker.hidden,false);assert.equal(picker.options[picker.selectedIndex].textContent,'✓ TK7 Stadium');await picker.onchange({target:{value:'venue-b'}});assert.equal(name.textContent,'สนาม B');assert.equal(name.hidden,false);assert.equal([...picker.options].filter(o=>o.textContent.startsWith('✓ ')).length,1);assert.equal(picker.options[picker.selectedIndex].textContent,'✓ สนาม B');assert.match(picker.getAttribute('aria-label'),/สนาม B/);assert.deepEqual(p.errors,[]);}finally{p.close();}});
