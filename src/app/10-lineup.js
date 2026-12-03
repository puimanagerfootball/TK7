// --- SECTION: LINEUP ---
        function getCurrentFormation() {
            return FORMATIONS.find(f => f.id === lineupFormationId) || FORMATIONS[0];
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
            return currentVenue.id+'|'+teamSlug;
        }

        function rememberLineupDraft() {
            lineupDrafts[lineupDraftKey()] = {
                formationId: lineupFormationId,
                names: { ...lineupNames }
            };
        }

        function loadLineupStateForCurrent() {
            const draft = lineupDrafts[lineupDraftKey()];
            lineupFormationId = draft?.formationId || '2-3-1';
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
            formBox.innerHTML = FORMATIONS.map(f =>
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
            formation.slots.forEach(slot => {
                const name = (lineupNames[slot.id] || '').trim();
                const isEditing = editing && lineupActiveSlotId === slot.id;
                const el = document.createElement('div');
                el.className = `pitch-slot${name ? ' filled' : ''}${lineupActiveSlotId === slot.id ? ' active' : ''}`;
                el.style.left = slot.x + '%';
                el.style.top = slot.y + '%';
                el.dataset.slotId = slot.id;
                el.innerHTML = `<div class="slot-dot"><span class="slot-dot-lip"></span><span class="slot-dot-face">${escapeHtml(slot.label)}</span></div>`;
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
            applyLineupPieceStyles(pitch, lineupTeamSlug);
            window.TK7Tactics?.mount(pitch, currentVenue.id+':'+lineupTeamSlug + ':' + lineupFormationId, {
                venue:{...currentVenue},
                teamName: TEAMS.find(team => team.slug === lineupTeamSlug)?.name || lineupTeamSlug,
                formation: formation.name
            });
        }

        async function shareHelpInfographic() {
            const btn = document.getElementById('share-help-btn');
            const source = document.getElementById('help-infographic');
            if (!btn || !source) return;
            const originalText = btn.innerHTML;
            btn.innerHTML = 'กำลังสร้าง...';
            btn.disabled = true;

            const exportCard = document.createElement('div');
            exportCard.className = 'capture-stage pitch-export-bg';
            exportCard.style.width = '720px';
            exportCard.style.padding = '24px';
            const clone = source.cloneNode(true);
            clone.id = 'help-infographic-export';
            clone.style.border = 'none';
            clone.style.borderRadius = '14px';
            exportCard.appendChild(clone);
            document.body.appendChild(exportCard);

            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

            try {
                await loadHtml2Canvas();
                const canvas = await html2canvas(exportCard, {
                    backgroundColor: '#3d8b37',
                    useCORS: true,
                    scale: 2,
                    logging: false,
                    onclone: (doc) => prepareCaptureStage(doc.querySelector('.capture-stage'))
                });
                if (exportCard.parentNode) document.body.removeChild(exportCard);
                const blob = await canvasToBlob(canvas, 'image/png');
                if (!blob || blob.size < 500) throw new Error('รูปที่ได้ว่างหรือเล็กเกินไป');
                await shareImageBlob(blob, 'TK7-HowTo.png', 'TK7 วิธีใช้งาน');
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    showToast('ยกเลิกการแชร์');
                } else {
                    console.error('Help share failed:', err);
                    alert('สร้างรูปคู่มือไม่สำเร็จ: ' + (err.message || err));
                }
            } finally {
                if (exportCard.parentNode) document.body.removeChild(exportCard);
                purgeCaptureStages();
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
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
                    <div class="meta-line">แผน ${escapeHtml(formation.name)}</div>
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
        
