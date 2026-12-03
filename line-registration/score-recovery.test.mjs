import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../js/score-recovery.js';
import '../js/score-writer.js';
const recovery=globalThis.TK7ScoreRecovery;
const base=[{home:'green',away:'red',homeScore:null,awayScore:null}];
const desired=[{...base[0],homeScore:3,awayScore:2}];
function memory(){const map=new Map();return {get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};}
test('closing and reopening preserves incomplete scores and isolates accounts and dates',()=>{
 const storage=memory();recovery.create(storage).save('one','2026-12-04',base,[{...base[0],homeScore:3}]);
 const reopened=recovery.create(storage);
 assert.equal(reopened.read('one','2026-12-04').desired[0].homeScore,3);
 assert.equal(reopened.read('one','2026-12-04').desired[0].awayScore,null);
 assert.equal(reopened.read('two','2026-12-04'),null);assert.equal(reopened.read('one','2026-12-11'),null);
});
test('recovery stores score fields only, expires after seven days and leaves unrelated storage intact',()=>{
 const storage=memory();let now=1000;storage.setItem('other-app','keep');
 const store=recovery.create(storage,()=>now);
 store.save('one','2026-12-04',base,[{...desired[0],playerName:'private name',token:'private token'}]);
 const raw=[...storage.map.values()].join('');assert.equal(raw.includes('private'),false);
 now+=recovery.lifetime;const reopened=recovery.create(storage,()=>now);
 assert.equal(reopened.read('one','2026-12-04'),null);assert.equal(storage.getItem('other-app'),'keep');
});
test('blocked storage and malformed backups do not crash the page',()=>{
 const blocked={getItem(){throw Error('blocked');},setItem(){throw Error('quota');},removeItem(){throw Error('blocked');}};
 assert.equal(recovery.create(blocked).save('one','2026-12-04',base,desired),false);
 assert.equal(recovery.create(blocked).read('one','2026-12-04'),null);
 const storage=memory();storage.setItem('tk7.score-recovery.v1.one.2026-12-04','not-json');
 assert.equal(recovery.create(storage).read('one','2026-12-04'),null);
});
test('a lost save response is recognized when the server already contains the desired scores',()=>{
 const storage=memory(),store=recovery.create(storage);store.save('one','2026-12-04',base,desired);
 assert.deepEqual(store.plan(store.read('one','2026-12-04'),desired),{drafts:[],conflicts:[]});
});
test('server score conflicts and changed fixture order cannot be restored over newer data',()=>{
 const store=recovery.create(memory());store.save('one','2026-12-04',base,desired);
 const record=store.read('one','2026-12-04');
 assert.equal(store.plan(record,[{...desired[0],awayScore:4}]).conflicts.length,1);
 assert.equal(store.plan(record,[{...base[0],home:'blue'}]).conflicts.length,1);
 assert.equal(store.plan(record,null).conflicts.length,1);
 assert.equal(store.read('one','2026-12-04').desired[0].awayScore,2);
});
function uiHarness(){
 const storage=memory(),store=recovery.create(storage);store.save('one','2026-12-04',base,desired);
 const nodes={};for(const key of ['message','detail','restore','discard'])nodes[key]={textContent:'',disabled:false};
 const bar={hidden:false,querySelector:selector=>nodes[selector.match(/data-recovery-(\w+)/)[1]]};
 const calls=[],ctx={currentVenue:{id:'tk7'},window:{TK7ScoreRecovery:recovery},localStorage:storage,currentUser:{id:'one'},currentDateKey:'2026-12-04',
  canManage:()=>true,document:{getElementById:()=>bar},appData:{},scoreEdits:new Map(),scoreEditKey:(d,i)=>d+'#'+i,
  scoreWriter:{snapshot:()=>null},showToast:m=>calls.push(['toast',m]),confirm:()=>true,renderScoresPage:()=>calls.push(['render']),
  db:{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>{calls.push(['read']);return {data:{schedule:base,updated_at:'latest'}};}})})})}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/app/14-score-recovery.js',import.meta.url),'utf8'),ctx);
 return {ctx,nodes,storage,calls,store};
}
test('choosing recovery reads the latest day and stages scores without a database write',async()=>{
 const h=uiHarness();assert.equal(h.ctx.renderScoreRecovery('2026-12-04'),true);
 assert.equal(h.calls.length,0);await h.nodes.restore.onclick();
 assert.equal(h.calls.filter(x=>x[0]==='read').length,1);
 assert.equal(h.ctx.appData['2026-12-04'].schedule[0].homeScore,null);
 const draft=h.ctx.scoreEdits.get('2026-12-04#0');assert.equal(draft.homeScore,3);assert.equal(draft.awayScore,2);
 assert.equal(h.ctx.appData['2026-12-04'].updated_at,'latest');
 assert.equal(h.store.read('one','2026-12-04').desired[0].homeScore,3);
});
test('failed fresh reads keep the backup and allow retry',async()=>{
 const h=uiHarness();h.ctx.db.from=()=>({select:()=>({eq:()=>({maybeSingle:async()=>({error:Error('offline')})})})});
 h.ctx.renderScoreRecovery('2026-12-04');await h.nodes.restore.onclick();
 assert.equal(h.ctx.scoreEdits.size,0);assert.ok(h.nodes.detail.textContent.includes('ยังอยู่'));
 assert.equal(h.nodes.restore.disabled,false);assert.ok(h.store.read('one','2026-12-04'));
});
test('a recovery panel from the previous account cannot restore or delete its backup',async()=>{
 const h=uiHarness();h.ctx.renderScoreRecovery('2026-12-04');h.ctx.currentUser={id:'two'};
 await h.nodes.restore.onclick();h.nodes.discard.onclick();
 assert.equal(h.calls.length,0);assert.equal(h.ctx.scoreEdits.size,0);assert.ok(h.store.read('one','2026-12-04'));
});
test('a successful score save removes the local backup once no edits remain',async()=>{
 const h=uiHarness();h.ctx.renderScoreRecovery('2026-12-04');await h.nodes.restore.onclick();
 h.ctx.scoreEdits.clear();h.ctx.appData['2026-12-04'].schedule=desired;
 h.ctx.saveScoreRecovery('2026-12-04');assert.equal(h.store.read('one','2026-12-04'),null);
});
test('conflicting live scores are shown for comparison and the backup remains intact',async()=>{
 const h=uiHarness();h.ctx.db.from=()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{schedule:[{...desired[0],awayScore:4}]}})})})});
 h.ctx.renderScoreRecovery('2026-12-04');await h.nodes.restore.onclick();
 assert.equal(h.ctx.scoreEdits.size,0);assert.ok(h.nodes.detail.textContent.includes('3 - 4'));
 assert.equal(h.store.read('one','2026-12-04').desired[0].awayScore,2);
});
test('an old account save finishing after discard cannot consume the new account draft',async()=>{
 let finish;const writes=[],saved=[];
 const writer=globalThis.TK7ScoreWriter.create({setTimer(){},clearTimer(){},onSaved:d=>saved.push(d),
  save:async input=>{writes.push(input);if(writes.length===1)return new Promise(r=>finish=r);return {updated_at:'new-user-v2'};}});
 writer.mark('a',base,'old-v1');const saving=writer.flush();await Promise.resolve();
 writer.discard();writer.mark('a',desired,'new-user-v1');finish({updated_at:'old-user-v2'});await saving;
 assert.equal(writes.length,2);assert.equal(writes[1].version,'new-user-v1');
 assert.equal(saved.length,1);assert.equal(writer.hasPending(),false);
});
