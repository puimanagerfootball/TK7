// --- SECTION: LINEUP ---
        function lineupTeamSize(){const day=appData[currentDateKey];return window.TK7Venue.teamSize({teamSize:day?(day.settings?.playersPerTeam??7):currentVenue.teamSize});}
        function getLineupFormations(){
            const count=lineupTeamSize();if(count===7)return FORMATIONS;
            const plans={4:[[1,1,1],[2,1]],5:[[2,1,1],[1,2,1],[2,2]],6:[[2,2,1],[2,1,2],[3,1,1]],8:[[3,3,1],[2,3,2],[3,2,2]],9:[[3,3,2],[3,4,1],[2,4,2]],10:[[3,4,2],[4,3,2],[3,3,3]],11:[[4,4,2],[4,3,3],[3,5,2]]};
            return plans[count].map(rows=>({id:rows.join('-'),name:rows.join('-'),slots:[{id:'GK',label:'GK',x:50,y:90},...rows.flatMap((n,row)=>Array.from({length:n},(_,i)=>({id:'R'+row+'P'+i,label:(row===0?'D':row===rows.length-1?'F':'M')+(i+1),x:n===1?50:18+i*64/(n-1),y:rows.length===2?(row===0?68:28):[70,47,22][row]})))]}));
        }
        function getCurrentFormation() {
            const formations=getLineupFormations();return formations.find(f => f.id === lineupFormationId) || formations[0];
        }

        function getLineupTeamOptions() {
            return TEAMS.map(t => t.slug);
        }

        function emptyNamesForFormation(formation) {
            const names = {};
            (formation?.slots || []).forEach(s => { names[s.id] = ''; });
            return names;
        }

        function lineupDraftKey(teamSlug = lineupTeamSlug) {
            return currentVenue.id+'|'+lineupTeamSize()+'|'+teamSlug;
        }

        function rememberLineupDraft() {
            lineupDrafts[lineupDraftKey()] = {
                formationId: lineupFormationId,
                names: { ...lineupNames }
            };
        }

        function loadLineupStateForCurrent() {
            const draft = lineupDrafts[lineupDraftKey()];
            const formations=getLineupFormations();lineupFormationId = formations.some(f=>f.id===draft?.formationId)?draft.formationId:formations[0].id;
            const formation = getCurrentFormation();
            lineupNames = emptyNamesForFormation(formation);
            if (draft?.names) {
                formation.slots.forEach(s => {
                    lineupNames[s.id] = draft.names[s.id] || '';
                });
            }
            lineupActiveSlotId = null;
        }

        function renderLineupPage() {
            const teams = getLineupTeamOptions();
            if (!teams.includes(lineupTeamSlug)) lineupTeamSlug = teams[0];
            loadLineupStateForCurrent();

            const teamBox = document.getElementById('lineup-team-chips');
            teamBox.innerHTML = teams.map(slug => {
                const team = TEAMS.find(t => t.slug === slug);
                const name = team ? team.name : slug;
                const activeClass = slug === lineupTeamSlug ? 'active-team' : '';
                return `<button type="button" class="lineup-team-dot ${escapeHtml(slug)} ${activeClass}" data-slug="${escapeHtml(slug)}" title="${escapeHtml(name)}" aria-label="${escapeHtml(name)}"></button>`;
            }).join('');
            teamBox.querySelectorAll('.lineup-team-dot').forEach(el => {
                el.onclick = () => {
                    rememberLineupDraft();
                    lineupTeamSlug = el.dataset.slug;
                    renderLineupPage();
                };
            });

            const formBox = document.getElementById('formation-chips');
            formBox.innerHTML = getLineupFormations().map(f =>
                `<option value="${f.id}" ${f.id === lineupFormationId ? 'selected' : ''}>${f.name}</option>`
            ).join('');
            formBox.onchange = () => {
                    const oldNames = { ...lineupNames };
                    lineupFormationId = formBox.value;
                    const formation = getCurrentFormation();
                    lineupNames = emptyNamesForFormation(formation);
                    formation.slots.forEach((s, i) => {
                        const oldVals = Object.values(oldNames);
                        lineupNames[s.id] = oldVals[i] || '';
                    });
                    rememberLineupDraft();
                    renderLineupPitchAndNames();
            };

            renderLineupPitchAndNames();
            ensureLineupTools();
            requestAnimationFrame(fitLineupPitch);
        }

        function beginEditLineupSlot(slotId) {
            const pitch = document.getElementById('lineup-pitch');
            if (!pitch) return;
            // ถ้ากำลังแก้ช่องอื่นอยู่ ให้บันทึกก่อน
            const existing = pitch.querySelector('.slot-name-input');
            if (existing) {
                const sid = existing.dataset.slot;
                lineupNames[sid] = sanitizeDisplayName(existing.value);
                rememberLineupDraft();
            }
            lineupActiveSlotId = slotId;
            renderLineupPitchAndNames(true);
            const input = pitch.querySelector(`.slot-name-input[data-slot="${slotId}"]`);
            if (input) {
                input.focus();
                input.select();
            }
        }

        function renderLineupPitchAndNames(editing = false) {
            const formation = getCurrentFormation();
            const pitch = document.getElementById('lineup-pitch');
            pitch.className = `pitch team-${lineupTeamSlug}`;
            pitch.innerHTML = `
                <div class="pitch-half"></div>
                <div class="pitch-box pitch-box-top"></div>
                <div class="pitch-box pitch-box-bottom"></div>
                <div class="pitch-six pitch-six-top"></div>
                <div class="pitch-six pitch-six-bottom"></div>
                <div class="pitch-goal pitch-goal-top"></div>
                <div class="pitch-goal pitch-goal-bottom"></div>
            `;
            formation.slots.forEach((slot,index) => {
                const name = (lineupNames[slot.id] || '').trim();
                const isEditing = editing && lineupActiveSlotId === slot.id;
                const el = document.createElement('div');
                el.className = `pitch-slot${name ? ' filled' : ''}${lineupActiveSlotId === slot.id ? ' active' : ''}`;
                el.style.left = slot.x + '%';
                el.style.top = slot.y + '%';
                el.dataset.slotId = slot.id;
                el.dataset.playerNumber=String(index+1);
                el.innerHTML = `<div class="slot-dot"><span class="slot-dot-lip"></span><span class="slot-dot-face" aria-hidden="true"></span></div>`;
                if (isEditing) {
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.className = 'slot-name-input';
                    input.dataset.slot = slot.id;
                    input.value = lineupNames[slot.id] || '';
                    input.maxLength = 24;
                    input.placeholder = 'ชื่อ';
                    input.onclick = (e) => e.stopPropagation();
                    const commit = () => {
                        lineupNames[slot.id] = sanitizeDisplayName(input.value);
                        rememberLineupDraft();
                        lineupActiveSlotId = null;
                        renderLineupPitchAndNames(false);
                    };
                    input.onblur = commit;
                    input.onkeydown = (e) => {
                        if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
                        if (e.key === 'Escape') {
                            e.preventDefault();
                            lineupActiveSlotId = null;
                            renderLineupPitchAndNames(false);
                        }
                    };
                    el.appendChild(input);
                } else {
                    const nameDiv = document.createElement('div');
                    nameDiv.className = 'slot-name';
                    nameDiv.textContent = name || 'ว่าง';
                    el.appendChild(nameDiv);
                    el.onclick = () => beginEditLineupSlot(slot.id);
                }
                pitch.appendChild(el);
            });
            pitch.classList.toggle('lineup-large-team',lineupTeamSize()>=9);
            applyLineupPieceStyles(pitch, lineupTeamSlug);
            window.TK7Tactics?.mount(pitch, currentVenue.id+':'+lineupTeamSlug + ':' + lineupFormationId, {
                venue:{...currentVenue},
                teamName: TEAMS.find(team => team.slug === lineupTeamSlug)?.name || lineupTeamSlug,
                formation: formation.name,
                onFormationChange:updateLineupFormationLabel
            });
        }

        function updateLineupFormationLabel(name,custom){
            const select=document.getElementById('formation-chips');
            let option=select.querySelector('[data-custom-formation]');
            if(custom){
                if(!option){option=document.createElement('option');option.dataset.customFormation='';option.value='custom';option.disabled=true;select.prepend(option);}
                option.textContent=name;option.selected=true;
            }else{option?.remove();select.value=lineupFormationId;}
        }
        // Preserve a usable minimum on very short screens; those can still scroll.
        function fitLineupPitch(){
            if(activePage!=='page-lineup')return;
            const pitch=document.getElementById('lineup-pitch'),wrap=pitch.parentElement;
            const container=contentContainer.getBoundingClientRect(),bounds=pitch.getBoundingClientRect();
            if(!container.height||!bounds.width)return;
            const nav=document.querySelector('.bottom-nav').getBoundingClientRect();
            const bottom=Math.min(container.bottom,nav.top||innerHeight,window.visualViewport?.height||innerHeight);
            const offset=bounds.top-container.top+contentContainer.scrollTop;
            const width=Math.max(216,Math.min(420,(bottom-container.top-offset-16)*2/3));
            wrap.style.setProperty('--lineup-pitch-width',width+'px');
        }

        async function shareCurrentLineup() {
            window.TK7Tactics?.stop();
            rememberLineupDraft();
            const btn = document.getElementById('share-lineup-btn');
            const originalText = btn.innerHTML;
            btn.innerHTML = 'กำลังสร้าง...';
            btn.disabled = true;
            purgeCaptureStages();

            const pitch = document.getElementById('lineup-pitch');
            if (!pitch) {
                btn.innerHTML = originalText;
                btn.disabled = false;
                return;
            }

            const prevActive = lineupActiveSlotId;
            lineupActiveSlotId = null;
            pitch.querySelectorAll('.pitch-slot.active').forEach(el => el.classList.remove('active'));

            const formation = getCurrentFormation();
            const info = TEAM_SHIRT_INFO[lineupTeamSlug] || { label: lineupTeamSlug };
            const team = TEAMS.find(t => t.slug === lineupTeamSlug);
            const teamLabel = team ? team.name : (info.label || lineupTeamSlug);

            const exportCard = document.createElement('div');
            exportCard.className = 'lineup-export-card capture-stage pitch-export-bg';
            exportCard.style.width = '460px';
            const surface = document.createElement('div');
            surface.className = 'export-surface-card';
            // แยกบรรทัดด้วย div ชัด ๆ — html2canvas เรนเดอร์ <br> ใน h2 ทับกันบ่อย
            surface.innerHTML = `
                <h1>แผนการเล่น TK7</h1>
                <div class="lineup-export-meta">
                    <div class="meta-line">${escapeHtml(teamLabel)}</div>
                    <div class="meta-line">แผน ${escapeHtml(window.TK7Tactics?.snapshot()?.formation||formation.name)}</div>
                </div>`;
            const pitchWrap = document.createElement('div');
            pitchWrap.className = 'pitch-wrap';
            const pitchClone = pitch.cloneNode(true);
            const venueLabel=document.createElement('p');venueLabel.textContent=currentVenue.name+' · '+currentVenue.mapUrl;surface.append(venueLabel);
            pitchClone.id = 'lineup-pitch-export';
            pitchClone.querySelectorAll('.lineup-routes').forEach(route=>route.remove());
            pitchClone.querySelectorAll('.pitch-slot').forEach(el => el.classList.remove('active'));
            pitchClone.querySelectorAll('.slot-name-input').forEach(inp => {
                const span = document.createElement('div');
                span.className = 'slot-name';
                span.textContent = inp.value || 'ว่าง';
                inp.replaceWith(span);
            });
            applyLineupPieceStyles(pitchClone, lineupTeamSlug);
            pitchWrap.appendChild(pitchClone);
            surface.appendChild(pitchWrap);
            exportCard.appendChild(surface);
            document.body.appendChild(exportCard);

            // รอ layout สนามก่อนแคป
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

            try {
                await loadHtml2Canvas();
                const canvas = await html2canvas(exportCard, {
                    backgroundColor: '#3d8b37',
                    useCORS: true,
                    scale: 2,
                    logging: false,
                    onclone: (doc) => {
                        const stage = doc.querySelector('.capture-stage');
                        prepareCaptureStage(stage);
                        applyLineupPieceStyles(stage, lineupTeamSlug);
                    }
                });
                // ถอด stage ทันทีก่อนแชร์ — ไม่ให้รูปสนามโผล่มุมจอระหว่างรอแชร์
                if (exportCard.parentNode) document.body.removeChild(exportCard);
                const blob = await canvasToBlob(canvas, 'image/png');
                if (!blob || blob.size < 500) throw new Error('รูปที่ได้ว่างหรือเล็กเกินไป');
                const filename = `TK7-Lineup-${lineupTeamSlug}.png`;
                await shareImageBlob(blob, filename, `TK7 ${teamLabel} ${formation.name}`);
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    showToast('ยกเลิกการแชร์');
                } else {
                    console.error('Lineup share failed:', err);
                    alert('สร้างรูปแผนไม่สำเร็จ: ' + (err.message || err));
                }
            } finally {
                if (exportCard.parentNode) document.body.removeChild(exportCard);
                purgeCaptureStages();
                lineupActiveSlotId = prevActive;
                if (prevActive) {
                    const activeEl = pitch.querySelector(`[data-slot-id="${prevActive}"]`);
                    if (activeEl) activeEl.classList.add('active');
                }
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        }


        let lineupToolsFlight=null,lineupVideoFlight=null,lineupResumeFlight=null;
        function lineupToolsBusy(busy){const pitch=document.getElementById('lineup-pitch');pitch.inert=busy;pitch.classList.toggle('lineup-loading',busy);pitch.setAttribute('aria-busy',String(busy));for(const id of ['lineup-play','lineup-reset-points','lineup-duration-trigger','lineup-video'])document.getElementById(id).disabled=busy;}
        function ensureLineupTools(){
            const retry=document.getElementById('lineup-tools-retry'),hint=document.getElementById('lineup-tactic-hint');
            if(window.TK7Tactics){if(document.getElementById('lineup-pitch').inert&&activePage==='page-lineup'){lineupToolsBusy(false);renderLineupPitchAndNames();}retry.hidden=true;return Promise.resolve(true);}
            if(lineupToolsFlight)return lineupToolsFlight;
            lineupToolsBusy(true);retry.hidden=true;hint.textContent='กำลังโหลดเครื่องมือ…';
            lineupToolsFlight=window.TK7LineupTools.tactics().then(()=>{if(activePage==='page-lineup'){lineupToolsBusy(false);renderLineupPitchAndNames();}return true;}).catch(()=>{if(activePage==='page-lineup'){hint.textContent='โหลดเครื่องมือไม่สำเร็จ กรุณาลองอีกครั้ง';retry.hidden=false;}return false;}).finally(()=>{lineupToolsFlight=null;});
            return lineupToolsFlight;
        }
        function openLineupVideo(){
            if(lineupVideoFlight)return lineupVideoFlight;
            const button=document.getElementById('lineup-video'),epoch=venueEpoch,key=lineupTeamSlug+':'+lineupFormationId,user=currentUser?.id;
            const current=()=>activePage==='page-lineup'&&venueEpoch===epoch&&key===lineupTeamSlug+':'+lineupFormationId&&currentUser?.id===user;
            button.disabled=true;
            lineupVideoFlight=(async()=>{if(!await ensureLineupTools()||!current())return;window.TK7Tactics?.stop();lineupToolsBusy(true);document.getElementById('lineup-tactic-hint').textContent='กำลังโหลดวิดีโอ…';await window.TK7LineupTools.video();if(current())return window.TK7LineupVideo.openCurrent();})().catch(()=>{if(current())showToast('โหลดวิดีโอไม่สำเร็จ กรุณากดแชร์วิดีโออีกครั้ง');}).finally(()=>{if(current()){lineupToolsBusy(false);renderLineupPitchAndNames();}lineupVideoFlight=null;});return lineupVideoFlight;
        }
        function resumePendingLineupVideo(){
            if(lineupResumeFlight||!window.TK7LineupTools.hasPending())return;
            const scope=window.TK7GetShareScope(),current=()=>{const now=window.TK7GetShareScope();return now.user===scope.user&&now.venue===scope.venue;};
            lineupResumeFlight=(async()=>{await window.TK7LineupTools.media();if(!current()||!window.TK7LineupMedia.pending())return;await window.TK7LineupTools.video();if(current())return window.TK7LineupVideo.resumePending();})().catch(()=>{if(current())showToast('โหลดวิดีโอที่ค้างไว้ไม่สำเร็จ กรุณาเปิดแชร์วิดีโออีกครั้ง');}).finally(()=>{lineupResumeFlight=null;});
        }
