import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import './venue.js';
import './roster-summary.js';
import {buildMenuMessage} from './share-card.mjs';
const V=globalThis.TK7Venue;
const b={id:'venue-b',name:'สนาม B',mapUrl:'https://maps.app.goo.gl/venue-b',defaultStartTime:'19:00',defaultMinutes:10,isPrimary:false,isVisible:true};
function sdk(fetch){const context={fetch};for(const key of ['Headers','Request','Response','URL','URLSearchParams','AbortController','Blob','FormData','crypto','WebSocket','process','setTimeout','clearTimeout','setInterval','clearInterval','TextEncoder','TextDecoder','console'])context[key]=globalThis[key];return vm.runInNewContext(fs.readFileSync(new URL('../vendor/supabase-2.119.0.js',import.meta.url),'utf8')+';supabase',context);}
test('real shipped database client captures the venue on every read and write request',async()=>{
 const calls=[];const S=sdk(async(url,options)=>{calls.push({url:String(url),headers:new Headers(options.headers),body:options.body});return new Response('[]',{headers:{'Content-Type':'application/json'}});});
 const base=S.createClient('https://db.test','test-anon',{auth:{persistSession:false,autoRefreshToken:false}});
 let selected='tk7';const db=V.scopedDb(base,()=>selected);
 const a=db.from('match_days').update({schedule:[]}).eq('match_date','2026-12-04');selected='venue-b';
 const next=db.from('match_days').select('*').eq('match_date','2026-12-04');
 await Promise.all([a,next]);
 assert.equal(calls[0].headers.get('x-tk7-venue'),'tk7');assert.match(calls[0].url,/venue_id=eq.tk7/);
 assert.equal(calls[1].headers.get('x-tk7-venue'),'venue-b');assert.match(calls[1].url,/venue_id=eq.venue-b/);
 await db.from('match_days').insert({venue_id:'tk7',match_date:'2026-12-04'});
 assert.equal(JSON.parse(calls[2].body).venue_id,'venue-b');
});
test('old links stay at the original venue and new links retain venue through LIFF redirects',()=>{
 assert.equal(V.requested('?date=2026-12-04'),null);
 assert.equal(V.requested('?liff.state='+encodeURIComponent('/?date=2026-12-04&venue=venue-b')),'venue-b');
 assert.equal(new URL(V.link('https://liff.line.me/example?date=2026-12-04',b)).searchParams.get('venue'),'venue-b');
 assert.equal(new URL(V.link('https://liff.line.me/example?date=2026-12-04',V.legacy)).searchParams.get('date'),'2026-12-04');
 assert.throws(()=>V.requested('?venue=%3Cscript%3E'));
});
test('venue metadata rejects executable and unrelated map URLs',()=>{
 for(const mapUrl of ['javascript:alert(1)','https://evil.test/maps','https://maps.app.goo.gl.evil.test/maps','https://user@maps.app.goo.gl/x'])assert.throws(()=>V.normalize({...b,mapUrl}));
 assert.equal(V.normalize({...b,map_url:b.mapUrl}).name,'สนาม B');
});
test('LINE text and cards share the selected venue name, map and signup link together',()=>{
 const text=globalThis.TK7RosterSummary.build({venue:b,match_date:'2026-12-04',start_time:'19:00',preset_teams:['green'],roster:{entries:[]}});
 assert.ok(text.includes(b.name));assert.ok(text.includes(b.mapUrl));assert.equal(text.includes(V.legacy.mapUrl),false);
 const card=buildMenuMessage('https://liff.line.me/example',b),json=JSON.stringify(card);
 assert.ok(json.includes(b.name));assert.ok(json.includes(b.mapUrl));assert.ok(json.includes('venue=venue-b'));assert.equal(json.includes(V.legacy.mapUrl),false);
});
test('RPC creation and overview are scoped without changing session-specific RPC arguments',async()=>{
 const calls=[],base={rpc:(...args)=>{calls.push(args);return Promise.resolve({data:null});}};
 const db=V.scopedDb(base,()=>b.id);
 await db.rpc('tk7_admin_overview');await db.rpc('tk7_admin_open_session',{p_date:'2026-12-04'});await db.rpc('tk7_admin_set_open',{p_session:'session-b',p_open:false});
 assert.equal(calls[0][1].p_venue,b.id);assert.equal(calls[1][1].p_venue,b.id);assert.equal(calls[2][1].p_venue,undefined);
});
