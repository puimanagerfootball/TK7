// --- SECTION: DATA/REALTIME ---
        let realtimeDatesLoadSequence=0;
        let realtimeDayFlight=null;
        function refreshRealtimeDay(date){
            if(realtimeDayFlight?.date===date&&realtimeDayFlight.epoch===venueEpoch){
                realtimeDayFlight.dirty=true;
                return realtimeDayFlight.promise;
            }
            const flight={date,epoch:venueEpoch,dirty:false};
            flight.promise=(async()=>{
                do{
                    flight.dirty=false;
                    if(flight.epoch!==venueEpoch||date!==currentDateKey)return;
                    await loadDataForDate(date,{syncSetupDate:false});
                }while(flight.dirty);
            })().finally(()=>{if(realtimeDayFlight===flight)realtimeDayFlight=null;});
            realtimeDayFlight=flight;
            return flight.promise;
        }
        function listenToRealtimeChanges() {
            db.channel('match_days_changes', { config: { broadcast: { self: false } } })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'match_days' }, async (payload) => {
                    const changedDate = payload.new?.match_date || payload.old?.match_date;
                    const changedVenue=payload.new?.venue_id||payload.old?.venue_id||'tk7';
                    if(changedVenue!==currentVenue.id)return;
                    if (!changedDate) return;
                    if (scoreWriter.hasPending(changedDate) || scoreWriter.isSaving(changedDate)) {
                        deferredScoreRefresh.add(changedDate);
                        return;
                    }
                    if (changedDate === currentDateKey) {
                        // กำลังแก้คะแนนอยู่ / เพิ่งบันทึกเอง → อย่ารีโหลดทับ UI
                        saveScrollPosition();
                        shouldRestoreScroll = true;
                        await refreshRealtimeDay(currentDateKey);
                        return;
                    }
                    if (Object.prototype.hasOwnProperty.call(appData, changedDate)) {
                        delete appData[changedDate];
                    }
                    // An update to an existing offscreen date does not change the date list.
                    if(payload.eventType==='UPDATE'&&(!payload.old?.match_date||payload.old.match_date===changedDate)&&[...document.getElementById('schedule-date-selector').options].some(option=>option.value===changedDate))return;
                    // วันอื่น: รีเฟรชรายการวันที่เท่านั้น — อย่ากระโดดหน้าผู้ใช้
                    const readVenueEpoch=venueEpoch,datesSequence=++realtimeDatesLoadSequence;
                    const { data: datesData } = await db.from('match_days').select('match_date').order('match_date', { ascending: false });
                    if(readVenueEpoch!==venueEpoch||datesSequence!==realtimeDatesLoadSequence)return;
                    if (datesData) updateDateSelectorsUI(datesData.map(d => d.match_date));
                    const selectors = [
                        document.getElementById('schedule-date-selector'),
                        document.getElementById('scores-date-selector'),
                        document.getElementById('leaderboard-date-selector')
                    ];
                    selectors.forEach(s => {
                        if (s && [...s.options].some(o => o.value === currentDateKey)) s.value = currentDateKey;
                    });
                })
                .subscribe();
        }
        function setupNavigation() { navButtons.forEach(button => { button.addEventListener('click', () => setActivePage(button.dataset.page)); }); }
        
        let matchDayLoadSeq=0;
        async function loadDataForDate(date, options = {}) {
            const venueAtStart=venueEpoch;
            const requestSeq=++matchDayLoadSeq;
            const { syncSetupDate = true } = options;
            const dateChanged = currentDateKey !== date;
            currentDateKey = date;
            [
                document.getElementById('schedule-date-selector'),
                document.getElementById('scores-date-selector'),
                document.getElementById('leaderboard-date-selector')
            ].forEach(s => { if (s && [...s.options].some(o => o.value === date)) s.value = date; });
            if (syncSetupDate && document.getElementById('match-date')) {
                document.getElementById('match-date').value = date;
            }
            // Never leave the previous day's score controls under the new date.
            if (dateChanged) renderVisiblePage(date);
            
            const { data: results, error } = await db.from('match_days').select('*').eq('match_date', date);
            if (venueAtStart!==venueEpoch||requestSeq!==matchDayLoadSeq||currentDateKey!==date) return;
            if (typeof scoreWriter !== 'undefined' && scoreWriter.hasPending(date)) {
                deferredScoreRefresh.add(date);
                renderAllPagesForDate(date);
                return;
            }
            if (error) { console.error("Error fetching data for date:", error); alert("เกิดข้อผิดพลาดในการโหลดข้อมูล: " + error.message); return; }
            const data = results && results.length > 0 ? results[0] : null;

            appData[date] = data;
            renderAllPagesForDate(date, {syncSetup:syncSetupDate});
            const setupDate = document.getElementById('match-date')?.value;
            if (setupDate) updateGenerateButtonForDate(setupDate);
            else updateGenerateButtonForDate(date);
            restoreScrollPosition();
        }
        
        function loadSettingsFromData(settings, dateKey = null) {
    if (!settings || !canManage()) return;
    document.getElementById('time-per-match').value = settings.timePerMatch || 8;
    document.getElementById('start-time').value = settings.startTime || '20:00';
    
    // ติ๊กทีมที่เข้าร่วม
    document.querySelectorAll('.team-switch').forEach(sw => {
        sw.checked = settings.activeTeams ? settings.activeTeams.includes(sw.dataset.teamSlug) : true;
    });

    const openerDate = dateKey || document.getElementById('match-date')?.value || currentDateKey;
    const dayData = appData[openerDate];
    let firstTeam = null;
    let secondTeam = null;
    if (dayData && dayData.schedule && dayData.schedule.length > 0) {
        firstTeam = dayData.schedule[0].home;
        secondTeam = dayData.schedule[0].away;
    }
    refreshOpenerDropdowns(firstTeam, secondTeam);
    updateAdvancedOptions();
    document.getElementById('template-selector').value = settings.templateId || '';
    renderSchedulePreview(true);
}

        function resetSettingsForm() {
            if (!canManage()) return;
            document.getElementById('time-per-match').value = currentVenue.defaultMinutes;
            document.getElementById('start-time').value = currentVenue.defaultStartTime;
            document.querySelectorAll('.team-switch').forEach((sw, index) => {
                sw.checked = currentVenue.defaultTeams.includes(sw.dataset.teamSlug);
            });
            document.getElementById('template-selector').value='';
            refreshOpenerDropdowns();
            updateAdvancedOptions();
            const selector=document.getElementById('template-selector');
            if([...selector.options].some(o=>o.value===currentVenue.defaultTemplateId))selector.value=currentVenue.defaultTemplateId;
            renderSchedulePreview(false);
        }

        let deletingDay = false;
        async function deleteDay() {
            if (!canManage()) return alert('ต้องเป็นผู้ดูแลที่อนุมัติแล้วเท่านั้น');
            if (deletingDay) return;
            const dateToDelete = document.getElementById('schedule-date-selector').value;
            const ownerId=currentUser?.id;
            if (!dateToDelete || !confirm('คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลของวันที่ '+dateToDelete+' ทั้งหมด?')) return;
            deletingDay = true;
            try {
                if (!await flushScoreSave(dateToDelete)) return;
                if(ownerId!==currentUser?.id)return;
                await window.TK7ScoreWriter.deleteFixture(db, {date: dateToDelete, version: appData[dateToDelete]?.updated_at});
                scoreRecoveryStore.remove(ownerId,dateToDelete);
                delete appData[dateToDelete];
                for (const key of scoreEdits.keys()) if (key.startsWith(dateToDelete+'#')) scoreEdits.delete(key);
                showToast('ลบข้อมูลเรียบร้อยแล้ว');
                await loadInitialData();
            } catch (error) { alert('เกิดข้อผิดพลาด: '+error.message); }
            finally { deletingDay = false; }
        }
        
        function updateDateSelectorsUI(dates) {
            const dateList = Array.isArray(dates) ? [...dates] : [];
            const selectors = [
                document.getElementById('schedule-date-selector'),
                document.getElementById('scores-date-selector'),
                document.getElementById('leaderboard-date-selector')
            ];
            selectors.forEach(selector => {
                if (!selector) return;
                selector.innerHTML = '';
                if (dateList.length === 0) {
                    selector.innerHTML = '<option>ยังไม่มีข้อมูล</option>';
                } else {
                    dateList.forEach(date => {
                        const option = document.createElement('option');
                        option.value = date;
                        option.textContent = new Date(date + 'T00:00:00').toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
                        selector.appendChild(option);
                    });
                }
            });
            const mainSelector = document.getElementById('schedule-date-selector');
            // วันล่าสุดที่มีข้อมูล (เรียงจาก DB แบบใหม่ → เก่า)
            if (dateList.length > 0) {
                mainSelector.value = dateList[0];
            }
            const selectDate = e => {
                datePreference('view', e.target.value);
                shouldRestoreScroll = false;
                loadDataForDate(e.target.value, { syncSetupDate: false });
            };
            mainSelector.onchange = selectDate;
            [
                document.getElementById('scores-date-selector'),
                document.getElementById('leaderboard-date-selector')
            ].forEach(s => {
                if (!s) return;
                s.value = mainSelector.value;
                s.onchange = selectDate;
            });
            document.getElementById('delete-day-btn').onclick = deleteDay;
        }

        function createNoDataMessage(message, icon) { return `<div id="no-data-message"><div class="icon">${globalThis.TK7Icons?.html(icon)||''}</div><p>${message}</p></div>`; }
        
