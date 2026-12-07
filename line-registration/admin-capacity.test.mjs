import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import './venue.js';
const source=fs.readFileSync(new URL('../src/registration-admin/05-team-list.js',import.meta.url),'utf8');
const code=source.slice(0,source.indexOf(' async function act('));
for(const capacity of [4,5,7,11])test('team count and full badge use the registration capacity '+capacity,()=>{
 for(const count of [capacity-1,capacity]){
  const badges=[],row={classList:{remove(){},add(){}},querySelector:()=>null,append:n=>badges.push(n)};
  const sw={dataset:{teamSlug:'green'},closest:()=>row};
  const s={id:'day',team_size:capacity};
  const context={window:{TK7Venue:globalThis.TK7Venue},document:{querySelectorAll:()=>[sw]},playersOf:()=>Array.from({length:count},()=>({name:'Player'})),ORDER:['green'],presetOf:()=>['green'],lastSig:'day:green|green',el:(tag,props)=>props};
  vm.runInNewContext(code,context);context.renderTeams(s);
  assert.equal(badges[0].text,count+'/'+capacity);
  assert.equal(badges[0].class.includes(' full'),count===capacity);
 }
});
