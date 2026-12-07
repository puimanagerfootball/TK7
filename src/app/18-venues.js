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
            document.getElementById('venue-toolbar').hidden=false;
            document.getElementById('platform-admin-btn').hidden=!isSuperAdmin();
            const picker=document.getElementById('venue-select');picker.replaceChildren();
            const choices=venueCatalog.filter(v=>v.isVisible||v.id===currentVenue.id||isSuperAdmin());
            for(const venue of choices){const option=document.createElement('option');option.value=venue.id;option.textContent=(venue.id===currentVenue.id?'✓ ':'')+venue.name;picker.append(option);}
            picker.value=currentVenue.id;picker.hidden=choices.length<=1;picker.disabled=changingVenue;
            picker.setAttribute('aria-label','สลับสนาม · ปัจจุบัน '+currentVenue.name);picker.title='กดโลโก้หรือชื่อเพื่อสลับสนาม';
            const label=document.getElementById('venue-name');label.textContent=currentVenue.name;label.title=currentVenue.name;label.hidden=false;
            const map=document.getElementById('venue-map');map.href=currentVenue.mapUrl;
            const logo=document.getElementById('venue-logo'),fallback=root.querySelector('.venue-pitch-icon'),logoUrl=window.TK7Venue.logoUrl(currentVenue);
            logo.onerror=null;logo.hidden=!logoUrl;fallback.toggleAttribute('hidden',!!logoUrl);
            if(logoUrl){logo.src=logoUrl;logo.onerror=()=>{if(logo.getAttribute('src')===logoUrl){logo.hidden=true;fallback.removeAttribute('hidden');}};}else logo.removeAttribute('src');
            document.getElementById('venue-manager-btn').hidden=!canConfigureVenue();
            document.getElementById('my-account-btn').hidden=!currentUser||canConfigureVenue();
        }
        async function initializeVenues({catalogReady=false}={}) {
            if(!catalogReady)await readVenues();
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
        function openVenueManager() { if(canConfigureVenue())location.href='account.html'; }
