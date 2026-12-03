// Recovery belongs to the signed-in administrator and never writes to the server.
        const scoreRecoveryStore = (() => {
            try {return window.TK7ScoreRecovery.create(localStorage,Date.now,()=>currentVenue.id);} catch {return window.TK7ScoreRecovery.create(null,Date.now,()=>currentVenue.id);}
        })();
        const activeScoreRecoveries = new Set();
        let recoveryStorageWarning = false;
        const recoveryKey = date => (currentUser?.id||'')+'|'+currentVenue.id+'|'+date;
        function recoveryForDate(date) {
            if (!canManage()||!currentUser?.id||activeScoreRecoveries.has(recoveryKey(date))) return null;
            return scoreRecoveryStore.read(currentUser.id,date);
        }
        function saveScoreRecovery(date) {
            if (!canManage()||!currentUser?.id||!appData[date]?.schedule) return;
            activeScoreRecoveries.add(recoveryKey(date));
            const pending=scoreWriter.snapshot(date), day=appData[date];
            const desired=day.schedule.map(match=>({...match}));
            for(const [key,draft] of scoreEdits) {
                if(!key.startsWith(date+'#'))continue;
                const index=Number(key.slice(date.length+1));
                if(draft.original===JSON.stringify(day.schedule[index]))
                    desired[index]={...desired[index],homeScore:draft.homeScore,awayScore:draft.awayScore};
            }
            if(!scoreRecoveryStore.save(currentUser.id,date,pending?.baseline||day.schedule,desired)&&!recoveryStorageWarning) {
                recoveryStorageWarning=true;
                showToast('เครื่องนี้เก็บคะแนนสำรองไม่ได้ กรุณาบันทึกก่อนปิดหน้า');
            }
        }
        function renderScoreRecovery(date) {
            const bar=document.getElementById('score-recovery');
            if(!bar)return false;
            const record=recoveryForDate(date);
            bar.hidden=!record;
            if(!record)return false;
            const owner=currentUser.id;
            const venue=currentVenue.id;
            bar.querySelector('[data-recovery-message]').textContent='พบคะแนนที่ยังไม่บันทึกในเครื่องนี้ · '+date;
            const detail=bar.querySelector('[data-recovery-detail]');detail.textContent='';
            const restore=bar.querySelector('[data-recovery-restore]');restore.disabled=false;
            restore.onclick=async()=>{
                if(venue!==currentVenue.id||owner!==currentUser?.id||date!==currentDateKey||!canManage())return;
                const user=owner;restore.disabled=true;
                try {
                    const {data:day,error}=await db.from('match_days').select('*').eq('match_date',date).maybeSingle();
                    if(venue!==currentVenue.id||user!==currentUser?.id||date!==currentDateKey||!canManage())return;
                    if(error)throw error;
                    const result=scoreRecoveryStore.plan(record,day?.schedule);
                    if(result.conflicts.length) {
                        detail.textContent='ข้อมูลล่าสุดเปลี่ยนแล้ว จึงยังไม่กู้ทับ: '+result.conflicts.join(' · ');
                        return;
                    }
                    appData[date]=day;
                    activeScoreRecoveries.add(recoveryKey(date));
                    for(const draft of result.drafts)scoreEdits.set(scoreEditKey(date,draft.index),draft);
                    scoreRecoveryStore.remove(user,date);
                    if(result.drafts.length)saveScoreRecovery(date);
                    renderScoresPage(date);
                    showToast(result.drafts.length?'กู้คะแนนแล้ว ตรวจผลและกดบันทึกแต่ละแมตช์':'คะแนนชุดนี้บันทึกบนเซิร์ฟเวอร์แล้ว');
                }catch {detail.textContent='โหลดคะแนนล่าสุดไม่สำเร็จ คะแนนสำรองยังอยู่ กรุณาลองอีกครั้ง';}
                finally {restore.disabled=false;}
            };
            bar.querySelector('[data-recovery-discard]').onclick=()=>{
                if(venue!==currentVenue.id||owner!==currentUser?.id||date!==currentDateKey||!canManage())return;
                if(!confirm('ลบคะแนนสำรองวันที่ '+date+' ในเครื่องนี้?'))return;
                scoreRecoveryStore.remove(currentUser.id,date);
                activeScoreRecoveries.add(recoveryKey(date));
                renderScoresPage(date);
            };
            return true;
        }
