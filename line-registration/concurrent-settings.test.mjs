import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const app=fs.readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const admin=fs.readFileSync(new URL('admin-integration.js',import.meta.url),'utf8');
await import('../js/score-writer.js');
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test('a fixture edit cannot overwrite a score committed while waiting for the previous save',async()=>{
 const pending=deferred(),writes=[],messages=[];
 const original=[{home:'green',away:'red',homeScore:1,awayScore:0}];
 const ctx={venueEpoch:0,fixtureChanges:0,currentVenue:{id:"tk7"},currentDateKey:'a',appData:{a:{schedule:original,updated_at:'v1'}},db:{},
  canManage:()=>true,saveScrollPosition(){},shouldRestoreScroll:false,
  flushScoreSave:()=>pending.promise,showToast:m=>messages.push(m),alert:assert.fail,renderVisiblePage(){},
  window:{TK7ScoreWriter:{persist:async(_,input)=>{writes.push(input);return {updated_at:'v3'};}}}};
 vm.createContext(ctx);vm.runInContext(app.slice(app.indexOf('        async function updateScheduleInDB('),app.indexOf('        function renderWithMorph(')),ctx);
 const save=ctx.updateScheduleInDB([...original,{home:'red',away:'blue'}]);
 ctx.appData.a={schedule:[{...original[0],homeScore:2}],updated_at:'v2'};
 pending.resolve(true);assert.equal(await save,false);assert.equal(writes.length,0);
 assert.equal(ctx.appData.a.schedule[0].homeScore,2);assert.equal(messages.length,1);
});
function formHarness(){
 const calls=[],timers=[];let selected='a',minutes=8,time='20:15';
 const sessions={a:{id:'sa',time_per_match:8,start_time:'20:15',is_open:true},b:{id:'sb',time_per_match:8,start_time:'20:15',is_open:true}};
 const ctx={venueEpoch:0,fixtureChanges:0,currentVenue:{id:"tk7"},syncTimer:null,presetTimer:null,s:sessions.a,date:()=>selected,session:()=>sessions[selected],
  minutes:()=>minutes,startTime:()=>time,checkedTeams:()=>selected==='a'?['green']:['blue'],canManage:()=>true,
  clearTimeout(){},setTimeout:fn=>{timers.push(fn);return timers.length;},
  rpc:async(name,args)=>{calls.push({name,args});},load:async()=>{},logWeb:async()=>{},say(){},render(){},errText:e=>e.message};
 vm.createContext(ctx);
 return {ctx,calls,timers,choose:d=>selected=d,setTime:t=>time=t};
}
test('changing dates cancels the queued registration time edit instead of editing the newly viewed day',async()=>{
 const h=formHarness();
 vm.runInContext(fs.readFileSync(new URL('../src/registration-admin/08-form-sync.js',import.meta.url),'utf8'),h.ctx);
 h.setTime('21:00');h.ctx.pushFormSoon();h.choose('b');h.setTime('22:00');
 await h.timers[0]();assert.equal(h.calls.length,0);
});
test('queued team colours cannot apply the next day’s controls to the previous session',async()=>{
 const h=formHarness();
 const start=admin.indexOf('  const presetDate=');
 vm.runInContext(admin.slice(start,admin.indexOf('},700);',start)+8),h.ctx);
 h.choose('b');await h.timers[0]();assert.equal(h.calls.length,0);
});
test('flushing one date cannot cancel automatic saving of another date',async()=>{
 const timers=new Map(),writes=[];let id=0;
 const writer=globalThis.TK7ScoreWriter.create({save:async input=>{writes.push(input.date);return {updated_at:'v2'};},
  setTimer:fn=>{timers.set(++id,fn);return id;},clearTimer:key=>timers.delete(key)});
 writer.mark('a',[], 'v1');writer.mark('b',[], 'v1');
 await writer.flush('b');assert.deepEqual(writes,['b']);
 assert.equal(timers.size,1,'date a must retain a scheduled save');
 for(const fn of [...timers.values()])fn();
 await writer.flush();assert.deepEqual(writes,['b','a']);assert.equal(writer.hasPending(),false);
});
test('the surviving background timer saves other dates without retrying a failed draft',async()=>{
 const timers=new Map(),writes=[];let id=0;
 const writer=globalThis.TK7ScoreWriter.create({save:async input=>{writes.push(input.date);if(input.date==='a')throw Error('offline');return {updated_at:'v2'};},
  setTimer:fn=>{timers.set(++id,fn);return id;},clearTimer:key=>timers.delete(key)});
 writer.mark('a',[],'v1');writer.mark('b',[],'v1');
 assert.equal(await writer.flush('a'),false);
 const tick=[...timers.values()][0];tick();
 await writer.flush('b');
 assert.deepEqual(writes,['a','b']);assert.equal(writer.hasPending('a'),true);
});
test('ordinary fixture edits use the revision returned by the preceding score save',async()=>{
 const schedule=[{home:'green',away:'red',homeScore:2,awayScore:1}],writes=[];
 const ctx={venueEpoch:0,fixtureChanges:0,currentVenue:{id:"tk7"},currentDateKey:'a',appData:{a:{schedule,updated_at:'v1'}},db:{},canManage:()=>true,
  saveScrollPosition(){},shouldRestoreScroll:false,showToast(){},alert:assert.fail,renderVisiblePage(){},
  flushScoreSave:async()=>{ctx.appData.a.updated_at='v2';return true;},
  window:{TK7ScoreWriter:{persist:async(_,input)=>{writes.push(input);return {updated_at:'v3'};}}}};
 vm.createContext(ctx);vm.runInContext(app.slice(app.indexOf('        async function updateScheduleInDB('),app.indexOf('        function renderWithMorph(')),ctx);
 assert.equal(await ctx.updateScheduleInDB([...schedule,{home:'red',away:'blue'}]),true);
 assert.equal(writes.length,1);assert.equal(writes[0].version,'v2');assert.equal(ctx.appData.a.schedule[0].homeScore,2);
});
test('an ordinary time edit writes the selected date and the captured time once',async()=>{
 const h=formHarness();
 vm.runInContext(fs.readFileSync(new URL('../src/registration-admin/08-form-sync.js',import.meta.url),'utf8'),h.ctx);
 h.setTime('21:00');h.ctx.pushFormSoon();await h.timers[0]();
 assert.equal(h.calls.length,1);assert.equal(h.calls[0].args.p_date,'a');assert.equal(h.calls[0].args.p_start_time,'21:00');
});
test('queued colours retain the chosen snapshot rather than reading changed controls later',async()=>{
 const h=formHarness(),start=admin.indexOf('  const presetDate=');
 vm.runInContext(admin.slice(start,admin.indexOf('},700);',start)+8),h.ctx);
 h.ctx.checkedTeams=()=>['yellow'];await h.timers[0]();
 assert.equal(h.calls.length,1);assert.equal(h.calls[0].args.p_session,'sa');
 assert.deepEqual(Array.from(h.calls[0].args.p_teams),['green']);
});
