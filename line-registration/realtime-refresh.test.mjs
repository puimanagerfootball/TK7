import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/app/13-realtime.js',import.meta.url),'utf8');
const code=source.slice(0,source.indexOf('        function listenToRealtimeChanges()'));
test('leaving a venue stops a queued realtime follow-up from restoring its old date',async()=>{
 let release;const reads=[],gate=new Promise(r=>release=r);
 const context={venueEpoch:1,currentDateKey:'old',loadDataForDate:async date=>{reads.push(date);await gate;}};
 vm.runInNewContext(code,context);
 const first=context.refreshRealtimeDay('old'),joined=context.refreshRealtimeDay('old');
 context.venueEpoch=2;context.currentDateKey='new';release();
 await Promise.all([first,joined]);assert.deepEqual(reads,['old']);
 await context.refreshRealtimeDay('new');assert.deepEqual(reads,['old','new']);
});
test('a failed realtime read releases its shared request so retry remains possible',async()=>{
 let attempts=0;const context={venueEpoch:1,currentDateKey:'day',loadDataForDate:async()=>{if(++attempts===1)throw Error('offline');}};
 vm.runInNewContext(code,context);
 await assert.rejects(context.refreshRealtimeDay('day'),/offline/);
 await context.refreshRealtimeDay('day');assert.equal(attempts,2);
});
