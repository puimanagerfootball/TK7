// Venue changes are navigation boundaries: never reuse another venue's cache or drafts.
        let venueCatalog=[],changingVenue=false;
        async function readVenues() {
            const user=currentUser?.id||null;
            const {data,error}=await baseDb.rpc('tk7_venue_catalog',{p_venue:window.TK7Venue.requested(location.search)});
            if(user!==(currentUser?.id||null))throw Error('บัญชีเปลี่ยนระหว่างโหลดสนาม กรุณาลองอีกครั้ง');
            if(error)throw error;
            const rows=(data||[]).map(window.TK7Venue.normalize);
            if(!rows.length)throw Error('ไม่พบสนามที่ใช้งานได้');
            venueCatalog=rows;return rows;
        }
        function renderVenueControls() {
            const root=document.getElementById('venue-controls');if(!root)return;
            root.hidden=false;
            const picker=document.getElementById('venue-select');picker.replaceChildren();
            const choices=venueCatalog.filter(v=>v.isVisible||v.id===currentVenue.id||isSuperAdmin());
            for(const venue of choices){const option=document.createElement('option');option.value=venue.id;option.textContent=venue.name;picker.append(option);}
            picker.value=currentVenue.id;picker.hidden=choices.length<=1;picker.disabled=changingVenue;
            const label=document.getElementById('venue-name');label.textContent=currentVenue.name;label.hidden=choices.length>1;
            const map=document.getElementById('venue-map');map.href=currentVenue.mapUrl;
            document.getElementById('venue-manager-btn').hidden=!canConfigureVenue();
            document.getElementById('venue-save-defaults').hidden=!canConfigureVenue();
        }
        async function initializeVenues() {
            await readVenues();
            const requested=window.TK7Venue.requested(location.search)??(new URLSearchParams(location.search).has('date')?'tk7':null);
            const selected=requested?venueCatalog.find(v=>v.id===requested):(venueCatalog.find(v=>v.canManage&&v.isPrimary)||venueCatalog.find(v=>v.canManage)||venueCatalog.find(v=>v.isPrimary)||venueCatalog[0]);
            if(!selected)throw Error('ไม่พบสนามในลิงก์ กรุณาตรวจลิงก์อีกครั้ง');
            document.dispatchEvent(new CustomEvent('tk7:venue-changing'));
            currentVenue=selected;venueEpoch++;venueReady=true;
            setupTemplatesLoaded=false;setupTemplatesFlight=null;dbTemplates=[];
            setupDayFlights.clear();appData={};
            document.getElementById('start-time').value=currentVenue.defaultStartTime;
            document.getElementById('time-per-match').value=currentVenue.defaultMinutes;
            document.getElementById('venue-select').onchange=event=>changeVenue(event.target.value);
            document.getElementById('venue-manager-btn').onclick=openVenueManager;
            document.getElementById('venue-save-defaults').onclick=saveVenueDefaults;
            renderVenueControls();refreshAuthUI();
            resetSettingsForm();
            document.dispatchEvent(new CustomEvent('tk7:venue-changed'));
        }
        async function changeVenue(id) {
            if(changingVenue||id===currentVenue.id)return renderVenueControls();
            const next=venueCatalog.find(v=>v.id===id);if(!next)return;
            if(creatingSchedule||deletingDay||fixtureChanges||openerDrawing||window.TK7Admin?.isBusy?.()){
                showToast('กำลังบันทึกข้อมูล กรุณารอก่อนเปลี่ยนสนาม');return renderVenueControls();
            }
            changingVenue=true;renderVenueControls();
            try {
                const saved=await flushScoreSave();
                if((!saved||scoreEdits.size)&&!confirm('ยังมีคะแนนที่ไม่บันทึก ระบบเก็บคะแนนร่างไว้ในเครื่องแล้ว ต้องการเปลี่ยนสนามหรือไม่?'))return;
                rememberLineupDraft();window.TK7Tactics?.stop();
                window.TK7LineupMedia?.forget();
                document.dispatchEvent(new CustomEvent('tk7:venue-changing'));
                scoreWriter.discard();scoreEdits.clear();activeScoreRecoveries.clear();deferredScoreRefresh.clear();
                currentVenue=next;venueEpoch++;matchDayLoadSeq++;initialDataLoadSeq++;
                setupTemplatesLoaded=false;setupTemplatesFlight=null;dbTemplates=[];
                appData={};setupDayFlights.clear();scheduleOpenerDraft=null;setupDateChosen=false;
                currentDateKey=todayDateKey();showScoreSaveStatus('');
                const url=new URL(location.href);url.searchParams.set('venue',id);url.searchParams.delete('date');history.replaceState(null,'',url);
                document.getElementById('match-date').value='';
                resetSettingsForm();
                document.getElementById('start-time').value=next.defaultStartTime;
                document.getElementById('time-per-match').value=next.defaultMinutes;
                renderVisiblePage(currentDateKey);renderVenueControls();
                document.dispatchEvent(new CustomEvent('tk7:venue-changed'));
                await loadInitialData();
            }catch(error){showToast('เปลี่ยนสนามไม่สำเร็จ: '+error.message);}
            finally{changingVenue=false;renderVenueControls();}
        }
        async function saveVenueDefaults() {
            if(!canConfigureVenue())return;
            const owner=currentUser.id,id=currentVenue.id;
            if(!canConfigureVenue()||owner!==currentUser?.id||id!==currentVenue.id)return;
            const teams=[...document.querySelectorAll('.team-switch:checked')].map(sw=>sw.dataset.teamSlug);
            const minutes=Number(document.getElementById('time-per-match').value),time=document.getElementById('start-time').value;
            const template=document.getElementById('template-selector').value||null;
            if(teams.length<2||teams.length>10||!Number.isInteger(minutes)||minutes<1||minutes>60||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return showToast('ตรวจจำนวนทีม เวลาเริ่ม และนาทีต่อแมตช์ก่อนบันทึก');
            const button=document.getElementById('venue-save-defaults');button.disabled=true;fixtureChanges++;
            try{
                const {error}=await baseDb.rpc('tk7_save_owned_venue',{p_org:currentVenue.organizationId,p_id:id,p_name:currentVenue.name,p_map_url:currentVenue.mapUrl,p_start_time:time,p_minutes:minutes,p_visible:currentVenue.isVisible,p_primary:currentVenue.isPrimary,p_teams:teams,p_template:template,p_version:currentVenue.updatedAt});
                if(error)throw error;
                await readVenues();
                if(owner===currentUser?.id&&id===currentVenue.id){currentVenue=venueCatalog.find(v=>v.id===id);renderVenueControls();showToast('บันทึกค่าเริ่มต้นของ '+currentVenue.name+' แล้ว ใช้กับวันแข่งใหม่');}
            }catch(error){if(error.message==='Venue changed; refresh first'){await readVenues().catch(()=>{});if(owner===currentUser?.id&&id===currentVenue.id){currentVenue=venueCatalog.find(v=>v.id===id)||currentVenue;showToast('มีผู้เปลี่ยนค่าประจำสนามแล้ว กรุณาตรวจค่าและกดบันทึกอีกครั้ง');}}else showToast('บันทึกค่าเริ่มต้นไม่สำเร็จ: '+error.message);}
            finally{fixtureChanges--;button.disabled=false;}
        }
        function openVenueManager() { if(canConfigureVenue())location.href='account.html'; }
