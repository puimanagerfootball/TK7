// Local-only recovery. No player names, tokens, settings or automatic server writes.
globalThis.TK7ScoreRecovery = (() => {
    const prefix = 'tk7.score-recovery.v1.';
    const lifetime = 7 * 24 * 60 * 60 * 1000;
    const teams = new Set(['green','red','white','blue','black','yellow','pink','orange','navy','purple']);
    const score = value => {
        if(value==null)return null;
        if(typeof value==='string'&&!/^\d+$/.test(value))return NaN;
        const number=Number(value);
        return typeof value!=='boolean'&&Number.isSafeInteger(number)&&number>=0?number:NaN;
    };
    function cleanMatch(match) {
        if (!match || !teams.has(match.home) || !teams.has(match.away)) throw Error('Invalid teams');
        const homeScore=score(match.homeScore), awayScore=score(match.awayScore);
        if (Number.isNaN(homeScore)||Number.isNaN(awayScore)) throw Error('Invalid score');
        return {home:match.home,away:match.away,homeScore,awayScore};
    }
    const same = (a,b) => JSON.stringify(cleanMatch(a)) === JSON.stringify(cleanMatch(b));
    function create(storage, now=Date.now, venue='tk7') {
        const venueId=()=>typeof venue==='function'?venue():venue;
        const key = (user,date) => prefix+encodeURIComponent(user)+'.'+(venueId()==='tk7'?'':venueId()+'.')+date;
        function remove(user,date) {try {storage.removeItem(key(user,date));return true;} catch {return false;}}
        function read(user,date) {
            if (!user || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
            try {
                const raw=storage.getItem(key(user,date));
                if (!raw) return null;
                if (raw.length>300000) throw Error('Too large');
                const value=JSON.parse(raw);
                if (value.user!==user||value.date!==date||(value.venue||'tk7')!==venueId()||!Number.isFinite(value.savedAt)||
                    value.savedAt>now()+60000||now()-value.savedAt>=lifetime||
                    !Array.isArray(value.baseline)||!Array.isArray(value.desired)||
                    value.baseline.length!==value.desired.length||value.baseline.length>200) throw Error('Invalid recovery');
                value.baseline=value.baseline.map(cleanMatch);
                value.desired=value.desired.map(cleanMatch);
                if(value.desired.some((m,i)=>m.home!==value.baseline[i].home||m.away!==value.baseline[i].away))throw Error('Changed fixtures');
                return value;
            } catch {remove(user,date);return null;}
        }
        function save(user,date,baseline,desired) {
            if (!user) return false;
            try {
                const base=baseline.map(cleanMatch), next=desired.map(cleanMatch);
                if (base.length!==next.length||base.length>200) return false;
                if(next.some((m,i)=>m.home!==base[i].home||m.away!==base[i].away))return false;
                if (base.every((m,i)=>same(m,next[i]))) return remove(user,date);
                storage.setItem(key(user,date),JSON.stringify({user,date,venue:venueId(),savedAt:now(),baseline:base,desired:next}));
                return true;
            } catch {return false;}
        }
        function plan(record,schedule) {
            const drafts=[],conflicts=[];
            if (!Array.isArray(schedule)||schedule.length!==record.baseline.length||
                schedule.some((m,i)=>m.home!==record.baseline[i].home||m.away!==record.baseline[i].away)) {
                const backup=record.desired.map((m,i)=>same(m,record.baseline[i])?'':
                    'แมตช์ที่ '+(i+1)+' '+(m.homeScore??'–')+' - '+(m.awayScore??'–')).filter(Boolean).join(' · ');
                return {drafts,conflicts:['ลำดับหรือทีมแข่งขันเปลี่ยนแล้ว · คะแนนสำรอง: '+backup]};
            }
            for(let i=0;i<schedule.length;i++) {
                const base=record.baseline[i], desired=record.desired[i], live=schedule[i];
                if (same(base,desired)||same(live,desired)) continue;
                if (!same(live,base)) conflicts.push('แมตช์ที่ '+(i+1)+': ในเครื่อง '+(desired.homeScore??'–')+' - '+(desired.awayScore??'–')+
                    ' / ล่าสุด '+(live.homeScore??'–')+' - '+(live.awayScore??'–'));
                else drafts.push({index:i,homeScore:desired.homeScore,awayScore:desired.awayScore,original:JSON.stringify(live)});
            }
            return {drafts,conflicts};
        }
        function clearUser(user) {
            try {const own=prefix+encodeURIComponent(user)+'.';const keys=[];
                for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(own))keys.push(k);}
                keys.forEach(k=>storage.removeItem(k));
            } catch {}
        }
        // Prune expired records when the store opens, without touching other app storage.
        try {const keys=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(prefix))keys.push(k);}
            for(const k of keys){try {const v=JSON.parse(storage.getItem(k));if(!Number.isFinite(v?.savedAt)||now()-v.savedAt>=lifetime)storage.removeItem(k);}catch{storage.removeItem(k);}}
        } catch {}
        return {save,read,remove,plan,clearUser};
    }
    return {create,lifetime};
})();
