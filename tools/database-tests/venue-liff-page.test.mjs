import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../line-registration');
const venues=[{id:'tk7',name:'TK7 Stadium',mapUrl:'https://maps.app.goo.gl/a',isPrimary:true,isVisible:true},{id:'venue-b',name:'สนาม B',mapUrl:'https://maps.app.goo.gl/b',isPrimary:false,isVisible:true}];
const wait=async predicate=>{for(let i=0;i<150;i++){if(predicate())return;await new Promise(r=>setTimeout(r,10));}throw Error('LIFF page did not reach expected state');};
async function page(search='',teamSize=7){
 const errors=[],calls=[],sdk={init:0,login:0};let hold=null;
 const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>errors.push(e.message));virtualConsole.on('error',(...args)=>errors.push(args.join(' ')));
 const source=fs.readFileSync(root+'/register.html','utf8'),dom=new JSDOM(source,{url:'https://tk7-line-registration-odf.md-8887.chatgpt.site/'+search,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole}),w=dom.window;
 Object.assign(w,{Headers,Request,Response,AbortSignal,AbortController,TextEncoder,TextDecoder});
 w.liff={init:async()=>{sdk.init++;},isLoggedIn:()=>true,getDecodedIDToken:()=>({name:'Test player'}),getLanguage:()=> 'th',getIDToken:()=> 'test-id',getAccessToken:()=> 'test-access',login:()=>sdk.login++,isInClient:()=>false};
 w.fetch=async(url,options)=>{
  const body=JSON.parse(options.body);calls.push({...body,signal:options.signal});const venue=venues.find(v=>v.id===body.venue);if(!venue)throw Error('Unexpected venue');
  if(body.action==='dates')return new Response(JSON.stringify({venue,venues,account:{name:'Test player',status:'ready'},dates:[{id:venue.id+'-session',date:'2026-12-04',startTime:'20:15',timePerMatch:8,isOpen:true}]}));
  if(body.action==='roster'){
   if(hold&&venue.id==='tk7')await hold;
   const team=venue.id==='tk7'?'green':'blue';
   return new Response(JSON.stringify({venue,teamSize,revision:1,matchDate:'2026-12-04',startTime:'20:15',isOpen:true,presetTeams:[team],teams:['green','red','blue','yellow','black'],entries:[{id:'one',team,slot:1,name:venue.id==='tk7'?'Player A':'Player B'}]}));
  }
  throw Error('Unexpected action '+body.action);
 };
 let currentScript=null;Object.defineProperty(w.document,'currentScript',{get:()=>currentScript,configurable:true});
 for(const match of source.matchAll(/<script\b([^>]*)src="([^"]+)"[^>]*>/g)){
  if(match[1].includes('module')||match[2].startsWith('https:'))continue;
  currentScript=w.document.createElement('script');currentScript.src=match[2];
  const file=match[2].split('?')[0];w.eval(fs.readFileSync(root+'/'+file,'utf8')+'\n//# sourceURL='+file);
 }
 currentScript=null;
 await wait(()=>w.document.querySelector('#board').textContent.includes(search.includes('venue-b')?'Player B':'Player A'));
 return {w,errors,calls,sdk,setHold:promise=>hold=promise,close:()=>w.close()};
}
test('LIFF changes venue, roster and map without repeating LINE init or login',async()=>{
 const p=await page();try{
  assert.equal(p.w.document.querySelector('#info a[href]').href,venues[0].mapUrl);
  const picker=p.w.document.getElementById('venue-select');picker.value='venue-b';picker.dispatchEvent(new p.w.Event('change'));
  await wait(()=>p.w.document.getElementById('board').textContent.includes('Player B'));
  assert.equal(p.w.document.querySelector('#info a[href]').href,venues[1].mapUrl);
  assert.equal(p.w.document.getElementById('board').textContent.includes('Player A'),false);
  assert.equal(p.sdk.init,1);assert.equal(p.sdk.login,0);assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});
test('late roster responses from the old venue cannot replace the selected venue',async()=>{
 const p=await page();let release;try{
  const hold=new Promise(r=>release=r);p.setHold(hold);
  p.w.document.dispatchEvent(new p.w.Event('visibilitychange'));
  await wait(()=>p.calls.filter(c=>c.action==='roster'&&c.venue==='tk7').length===2);
  const picker=p.w.document.getElementById('venue-select');picker.value='venue-b';picker.dispatchEvent(new p.w.Event('change'));
  await wait(()=>p.w.document.getElementById('board').textContent.includes('Player B'));
  assert.equal(p.calls.filter(c=>c.action==='roster'&&c.venue==='tk7').at(-1).signal.aborted,true);
  release();await new Promise(r=>setTimeout(r,30));
  assert.equal(p.w.document.getElementById('board').textContent.includes('Player A'),false);
  assert.equal(p.w.document.querySelector('#info a[href]').href,venues[1].mapUrl);assert.deepEqual(p.errors,[]);
 }finally{release?.();p.close();}
});
test('a nested LIFF venue link selects that venue instead of TK7',async()=>{
 const p=await page('?liff.state='+encodeURIComponent('/?venue=venue-b&date=2026-12-04'));try{
  assert.equal(p.w.document.getElementById('venue-select').value,'venue-b');assert.equal(p.w.document.querySelector('#info a[href]').href,venues[1].mapUrl);assert.deepEqual(p.errors,[]);
 }finally{p.close();}
});

test('LIFF renders the session capacity for five and eleven players',async()=>{for(const count of [5,11]){const p=await page('',count);try{const d=p.w.document;assert.ok(d.querySelector('#board .team .count').textContent.endsWith('/'+count));assert.equal(d.querySelectorAll('#board .team .prow').length,count);assert.deepEqual(p.errors,[]);}finally{p.close();}}});
