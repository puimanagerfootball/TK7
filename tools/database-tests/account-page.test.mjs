import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM,VirtualConsole} from 'jsdom';
const root=new URL('../../',import.meta.url),uid='11111111-1111-4111-8111-111111111111';
const org={id:'org-owner',name:'Owner Club',status:'active',plan_name:'Starter',max_venues:2,max_admins:5,expires_at:null,updated_at:'2026-12-03T10:00:00.123456Z'};
const venue={id:'venue-a',organization_id:org.id,name:'สนาม A',map_url:'https://maps.app.goo.gl/a',default_start_time:'20:15:00',default_minutes:8,default_teams:['green','red'],is_primary:true,is_visible:true,updated_at:'2026-12-03T10:00:00.123456Z'};
const wait=async p=>{for(let i=0;i<100;i++){if(p())return;await new Promise(r=>setTimeout(r,5));}throw Error('Account page did not reach expected state');};
async function page({platform=false,organization=org,venues=[venue],admins=[],signedIn=true,gate=null,users=[]}={}){
 const errors=[],calls=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM(fs.readFileSync(new URL('account.html',root),'utf8'),{url:'https://example.test/TK7/account.html',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc}),w=dom.window;
 const state={platform_admin:platform,organizations:organization?[structuredClone(organization)]:[],venues:structuredClone(venues),admins:structuredClone(admins)};
 w.confirm=()=>true;w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 const from=()=>{const query={select:()=>query,eq:()=>query,maybeSingle:async()=>({data:{id:uid}}),order:async()=>{calls.push({name:'profiles.list'});return{data:structuredClone(users)};},update:payload=>{const filters=[];const write={eq:(key,value)=>{filters.push([key,value]);return write;},select:async()=>{calls.push({name:'profiles.update',payload,filters});const user=users.find(u=>filters.every(([key,value])=>u[key]===value));if(user)Object.assign(user,payload);return{data:user?[{id:user.id}]:[]};}};return write;}};return query;};
 w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:signedIn?{user:{id:uid,email:'owner@example.invalid'}}:null}}),onAuthStateChange(){}},from,rpc:async(name,args)=>{
  calls.push({name,args});if(gate&&name==='tk7_save_owned_venue')await gate;
  if(name==='tk7_my_account')return{data:structuredClone(state)};
  if(name==='tk7_platform_accounts')return{data:[{...org,owner_email:'owner@example.invalid',owner_name:'Owner',venue_count:1,admin_count:0}]};
  if(name==='tk7_request_organization'){state.organizations=[{...org,status:'pending',name:args.p_name}];return{data:state.organizations[0]};}
  if(name==='tk7_save_owned_venue'){
   const value={...venue,id:args.p_id,name:args.p_name,map_url:args.p_map_url,is_primary:args.p_primary,is_visible:args.p_visible,default_teams:args.p_teams,default_minutes:args.p_minutes,default_start_time:args.p_start_time};if(value.is_primary)state.venues.forEach(v=>v.is_primary=false);const i=state.venues.findIndex(v=>v.id===value.id);if(i<0)state.venues.push(value);else state.venues[i]=value;return{data:value};
  }
  if(name==='tk7_assign_venue_admin')return{data:null};if(name==='tk7_set_subscription')return{data:{}};
  throw Error('Unexpected RPC '+name);
 }})};
 w.eval(fs.readFileSync(new URL('line-registration/venue.js',root),'utf8'));w.eval(fs.readFileSync(new URL('js/account.js',root),'utf8'));await wait(()=>signedIn?calls.some(c=>c.name==='tk7_my_account')&&!w.document.querySelector('#owner-view').hidden:!w.document.querySelector('#signed-out').hidden);
 return{w,state,calls,errors,close:()=>w.close()};
}
test('new accounts can request a workspace and then see pending approval without venue controls',async()=>{
 const p=await page({organization:null,venues:[]});try{const d=p.w.document;assert.equal(d.querySelector('#application').hidden,false);d.querySelector('#application-form input').value='My Club';d.querySelector('#application-form').dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>d.querySelector('#application').hidden);assert.equal(d.querySelector('#add-venue').hidden,true);assert.match(d.querySelector('#organization-summary').textContent,/รออนุมัติ/);assert.equal(p.calls.filter(c=>c.name==='tk7_request_organization').length,1);assert.deepEqual(p.errors,[]);}finally{p.close();}
});
test('the founder sees independent owner and platform tabs and saves an exact subscription revision',async()=>{
 const p=await page({platform:true});try{const d=p.w.document;assert.equal(d.querySelector('#tab-platform').hidden,false);d.querySelector('#tab-platform').click();await wait(()=>d.querySelector('.plan-form'));assert.equal(d.querySelector('#owner-view').hidden,true);const form=d.querySelector('.plan-form');form.querySelector('select').value='active';form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>p.calls.some(c=>c.name==='tk7_set_subscription'));assert.equal(p.calls.find(c=>c.name==='tk7_set_subscription').args.p_version,org.updated_at);assert.equal(d.querySelector('#owner-view').hidden,true);assert.deepEqual(p.errors,[]);}finally{p.close();}
});
test('owners add a venue once, preserve the primary venue, and use the correct organization',async()=>{
 let release;const gate=new Promise(r=>release=r),p=await page({gate});try{const d=p.w.document;d.querySelector('#add-venue').click();const form=d.querySelector('#venue-form');form.elements.namedItem('name').value='สนาม B';form.elements.namedItem('map').value='https://maps.app.goo.gl/b';form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>p.calls.some(c=>c.name==='tk7_save_owned_venue'));assert.equal(p.calls.filter(c=>c.name==='tk7_save_owned_venue').length,1);const payload=p.calls.find(c=>c.name==='tk7_save_owned_venue').args;assert.equal(payload.p_org,org.id);assert.equal(payload.p_primary,false);assert.equal(payload.p_version,null);release();await wait(()=>!d.querySelector('#venue-dialog').open);assert.equal(p.state.venues.find(v=>v.is_primary).id,venue.id);assert.deepEqual(p.errors,[]);}finally{release();p.close();}
});
test('editing a venue keeps its microsecond revision and rejects unsafe map URLs before requests',async()=>{
 const p=await page();try{const d=p.w.document;[...d.querySelectorAll('.venue-card button')].find(n=>n.textContent==='แก้ไขสนาม').click();const form=d.querySelector('#venue-form');form.elements.namedItem('map').value='https://evil.test/phishing';form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));assert.equal(p.calls.some(c=>c.name==='tk7_save_owned_venue'),false);form.elements.namedItem('map').value=venue.map_url;form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>p.calls.some(c=>c.name==='tk7_save_owned_venue'));assert.equal(p.calls.find(c=>c.name==='tk7_save_owned_venue').args.p_version,venue.updated_at);}finally{p.close();}
});
test('assigned staff have no platform, venue configuration or delegation controls',async()=>{
 const p=await page({organization:null});try{const d=p.w.document;assert.equal(d.querySelector('#tab-platform').hidden,true);assert.equal(d.querySelector('#add-venue').hidden,true);assert.equal(d.querySelectorAll('.admin-form').length,0);assert.equal([...d.querySelectorAll('.venue-card button')].some(n=>n.textContent==='แก้ไขสนาม'),false);assert.equal(d.querySelector('.venue-card a').search,'?venue=venue-a');assert.deepEqual(p.errors,[]);}finally{p.close();}
});
test('untrusted venue and administrator names render as text, and signed-out users cannot operate',async()=>{
 const p=await page({venues:[{...venue,name:'<img src=x onerror=alert(1)>'}],admins:[{venue_id:venue.id,user_id:'staff',name:'<script>oops</script>',email:'staff@example.invalid'}]});try{assert.equal(p.w.document.querySelectorAll('.venue-card img,.venue-card script').length,0);assert.match(p.w.document.querySelector('.venue-card').textContent,/<img/);}finally{p.close();}
 const out=await page({signedIn:false});try{assert.equal(out.w.document.querySelector('#signed-out').hidden,false);assert.equal(out.calls.length,0);assert.equal(out.w.document.querySelector('#owner-view').hidden,true);}finally{out.close();}
});
test('venue and plan details start collapsed, search preserves drafts, and editing stays in the header',async()=>{
 const p=await page({platform:true,admins:[{venue_id:venue.id,user_id:'staff',name:'Alex',email:'alex@example.invalid'}]});try{const d=p.w.document,fold=d.querySelector('details.venue-card');assert.equal(fold.open,false);assert.ok(fold.querySelector('summary .venue-edit'));assert.equal(fold.querySelector('.actions'),null);assert.equal(fold.querySelector('.venue-title-link').textContent,venue.name);
 fold.open=true;const email=fold.querySelector('.admin-form input');email.value='draft@example.invalid';const search=d.querySelector('#venue-search');search.value='alex';search.dispatchEvent(new p.w.Event('input'));assert.equal(fold.hidden,false);search.value='missing';search.dispatchEvent(new p.w.Event('input'));assert.equal(fold.hidden,true);search.value='';search.dispatchEvent(new p.w.Event('input'));assert.equal(fold.hidden,false);assert.equal(email.value,'draft@example.invalid');assert.equal(fold.open,true);
 d.querySelector('#tab-platform').click();await wait(()=>d.querySelector('.platform-card'));const plan=d.querySelector('details.platform-card');assert.equal(plan.open,false);plan.querySelector('.plan-form input').value='Draft plan';d.querySelector('#account-search').value='missing';d.querySelector('#account-search').dispatchEvent(new p.w.Event('input'));assert.equal(plan.hidden,true);d.querySelector('#account-search').value='';d.querySelector('#account-search').dispatchEvent(new p.w.Event('input'));assert.equal(plan.querySelector('.plan-form input').value,'Draft plan');
 }finally{p.close();}
});
test('venue editor saves the selected default team colours and count, and clears an incompatible template',async()=>{
 const p=await page({venues:[{...venue,default_template_id:'old-two-team-template'}]});try{const d=p.w.document;d.querySelector('.venue-edit').click();const form=d.querySelector('#venue-form');assert.equal(form.querySelector('.venue-defaults').open,false);for(const input of form.querySelectorAll('[name=defaultTeam]'))input.checked=['blue','yellow','pink'].includes(input.value);form.querySelector('#default-team-options').dispatchEvent(new p.w.Event('change'));assert.equal(d.querySelector('#default-team-count').textContent,'3 ทีม');form.dispatchEvent(new p.w.Event('submit',{cancelable:true}));await wait(()=>p.calls.some(c=>c.name==='tk7_save_owned_venue'));const payload=p.calls.find(c=>c.name==='tk7_save_owned_venue').args;assert.deepEqual(Array.from(payload.p_teams),['blue','yellow','pink']);assert.equal(payload.p_template,null);await wait(()=>!d.querySelector('#venue-dialog').open);d.querySelector('.venue-edit').click();assert.deepEqual([...form.querySelectorAll('[name=defaultTeam]:checked')].map(n=>n.value),['blue','yellow','pink']);
 }finally{p.close();}
});
test('platform user controls load only when expanded, escape names and never moderate platform admins',async()=>{
 const people=[{id:uid,email:'owner@example.invalid',display_name:'<img src=x onerror=alert(1)>',role:'superadmin',status:'approved'},{id:'staff',email:'staff@example.invalid',display_name:'Staff',role:'admin',status:'approved'}];const p=await page({platform:true,users:people});try{const d=p.w.document;d.querySelector('#tab-platform').click();await wait(()=>d.querySelector('.platform-card'));assert.equal(p.calls.some(c=>c.name==='profiles.list'),false);d.querySelector('#platform-users').open=true;await wait(()=>d.querySelectorAll('.user-row').length===2);assert.equal(d.querySelectorAll('#user-list img').length,0);assert.equal(d.querySelector('.user-row').querySelector('button'),null);d.querySelectorAll('.user-row')[1].querySelector('button').click();await wait(()=>p.calls.some(c=>c.name==='profiles.update'));const write=p.calls.find(c=>c.name==='profiles.update');assert.deepEqual(write.filters,[['id','staff'],['role','admin'],['status','approved']]);assert.equal(write.payload.status,'rejected');}finally{p.close();}
});
test('a venue owner cannot trigger the platform user list even through a synthetic toggle',async()=>{
 const p=await page();try{p.w.document.querySelector('#platform-users').open=true;await new Promise(r=>setTimeout(r,20));assert.equal(p.calls.some(c=>c.name==='profiles.list'),false);}finally{p.close();}
});
