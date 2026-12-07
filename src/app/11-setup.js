// --- SECTION: SETUP ---
        function setupPageSetup() {
            const contentWrapper = document.getElementById('setup-content-wrapper');
            const loginPrompt = document.getElementById('setup-login-prompt');
            if (!canManage()) {
                contentWrapper.style.display = 'none';
                loginPrompt.style.display = 'block';
                const msg = currentUser
                    ? (userProfile?.status === 'pending' ? 'บัญชีของคุณรอการอนุมัติจาก Superadmin' : 'คุณไม่มีสิทธิ์จัดการการแข่งขัน')
                    : 'กรุณาเข้าสู่ระบบผู้ดูแลเพื่อตั้งค่าการแข่งขัน';
                loginPrompt.innerHTML = createNoDataMessage(msg, currentUser ? 'clock' : 'lock');
                return;
            }
            contentWrapper.style.display = '';
            loginPrompt.style.display = 'none';
            if (!isInitialSetupDone) {
                const container = document.getElementById('team-toggle-container');
                container.innerHTML = TEAMS.map((team, index) => {
                    const isChecked = index < 5 ? 'checked' : '';
                    return `<div class="team-toggle"><div class="team-emblem ${team.slug}">${team.name}</div><label class="switch"><input type="checkbox" class="team-switch" aria-label="เลือก${team.name}" data-team-slug="${team.slug}" ${isChecked}><span class="slider"></span></label></div>`;
                }).join('');
                refreshOpenerDropdowns();
                document.getElementById('match-date').addEventListener('change', async (e) => {
                    shouldRestoreScroll = false;
                    const date = e.target.value;
                    if (!date) return;
                    if (!e.detail?.registrationDefault) {
                        setupDateChosen = true;
                        datePreference('setup', date);
                    }
                    // เปลี่ยนแค่วันในฟอร์มตั้งค่า — ไม่สลับ/ทับวันตารางที่กำลังดู
                    await prepareSetupFormForDate(date);
                });
                document.getElementById('generate-schedule-btn').addEventListener('click', generateAndSaveSchedule);
                document.querySelectorAll('.team-switch').forEach(el => el.addEventListener('change', () => {
                    refreshOpenerDropdowns();
                    updateAdvancedOptions();
                }));
                document.getElementById('template-selector').addEventListener('change', () => renderSchedulePreview(false));
                document.querySelectorAll('#page-setup .num-stepper-btn').forEach(btn => btn.addEventListener('click', handleNumberStepper));
                isInitialSetupDone = true;
            }
        }

        function renderSchedulePreview(isInitialLoad) {
            const previewCard = document.getElementById('schedule-preview-card');
            const previewContent = document.getElementById('schedule-preview-content');
            if (!previewCard || !previewContent) return;
            if (openerDrawing && previewContent.querySelector('.opener-board')) return;
            const date = document.getElementById('match-date')?.value || currentDateKey;
            const dayData = appData[date];
            const s1 = document.getElementById('lock-team-1'), s2 = document.getElementById('lock-team-2');
            const teams = [...document.querySelectorAll('.team-switch:checked')].map(sw => sw.dataset.teamSlug);
            if (teams.length < 2) { previewCard.style.display = 'none'; return; }
            if (isInitialLoad && dayData?.schedule?.length) {
                const saved = dayData.schedule[0];
                if (s1 && teams.includes(saved.home)) s1.value = saved.home;
                if (s2 && teams.includes(saved.away)) s2.value = saved.away;
            }
            const home = teams.includes(s1?.value) ? s1.value : null;
            const away = teams.includes(s2?.value) && s2.value !== home ? s2.value : null;
            const saveButton=document.getElementById('generate-schedule-btn');
            saveButton?.remove();
            previewContent.innerHTML = buildOpenerBoardHtml(home, away, { showRandom: true, clickable: true });
            if(saveButton)previewContent.querySelector('.opener-board-actions').append(saveButton);
            wireOpenerBoardControls(previewContent, {
                teamPool: () => [...document.querySelectorAll('.team-switch:checked')].map(sw => sw.dataset.teamSlug),
                getDate: () => document.getElementById('match-date')?.value || currentDateKey,
                getPair: () => ({ home: s1?.value, away: s2?.value }),
                onPairChange: pair => {
                    if (s1) s1.value = teams.includes(pair.home) ? pair.home : '';
                    if (s2) s2.value = teams.includes(pair.away) ? pair.away : '';
                }
            });
            previewCard.style.display = 'block';
        }

        function updateAdvancedOptions() { updateTemplateSelector(); }
        function handleNumberStepper(event) { const op = parseInt(event.currentTarget.dataset.op); const targetId = event.currentTarget.dataset.target; const input = document.getElementById(targetId); if (input) { const step = parseFloat(input.step) || 1; const min = parseFloat(input.min); let currentValue = parseFloat(input.value) || 0; let newValue = currentValue + (op * step); if (!isNaN(min) && newValue < min) newValue = min; input.value = parseFloat(newValue.toPrecision(12)); } }
        
        function renderVisiblePage(date) {
            if (activePage === 'page-schedule') renderSchedulePage(date);
            else if (activePage === 'page-scores') renderScoresPage(date);
            else if (activePage === 'page-leaderboard') renderLeaderboardPage(date);
            else if (activePage === 'page-lineup') renderLineupPage();
        }

        function renderAllPagesForDate(date, {syncSetup = false} = {}) {
            setupPageSetup();
            const setupDate = document.getElementById('match-date')?.value || date;
            // ฟอร์มจัดการทีมตามวันที่ในฟอร์มเท่านั้น — ไม่ดึงค่าจากวันตารางที่กำลังดู
            if (syncSetup && setupDate === date) {
                const dayData = appData[date];
                if (dayData && dayData.settings) {
                    loadSettingsFromData(dayData.settings, date);
                } else if (canManage()) {
                    resetSettingsForm();
                }
                updateGenerateButtonForDate(date);
            }
            renderVisiblePage(date);
        }

        function updateTemplateSelector() {
            const templateContainer = document.getElementById('template-selector-container');
            const selector = document.getElementById('template-selector');
            const teamCount = document.querySelectorAll('.team-switch:checked').length;
            const setupDate = document.getElementById('match-date')?.value;
            const selectedTemplate = selector.value || appData[setupDate]?.settings?.templateId;
            
            const filtered = dbTemplates.filter(t => t.team_count === teamCount);

            if (filtered.length > 0) {
                selector.innerHTML = filtered.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
                if (filtered.some(template => String(template.id) === String(selectedTemplate))) selector.value = selectedTemplate;
                templateContainer.style.display = 'block';
            } else {
                selector.innerHTML = '<option value="">(ไม่มี Template สำหรับจำนวนทีมนี้)</option>';
                templateContainer.style.display = 'block';
            }
        }
        
        function getCanonicallySortedTeams(teamSlugs) {
            return [...teamSlugs].sort((a, b) => teamOrderMap.get(a) - teamOrderMap.get(b));
        }

        function generateDoubleRoundRobin(teams) { let teamList = getCanonicallySortedTeams(teams); const BYE = "BYE_TEAM_PLACEHOLDER"; if (teamList.length % 2 !== 0) { teamList.push(BYE); } const numTeams = teamList.length, numRounds = numTeams - 1; const leg1 = []; for (let round = 0; round < numRounds; round++) { for (let i = 0; i < numTeams / 2; i++) { const home = teamList[i], away = teamList[numTeams - 1 - i]; if (home !== BYE && away !== BYE) { leg1.push({ home, away }); } } teamList.splice(1, 0, teamList.pop()); } const leg2 = leg1.map(match => ({ home: match.away, away: match.home })); return [...leg1, ...leg2]; }
        
        let creatingSchedule = false;
        async function generateAndSaveSchedule() {
            const venueAtStart=venueEpoch;
            if (!canManage()) return alert('ต้องเป็นผู้ดูแลที่อนุมัติแล้วเท่านั้น');
            if (setupTemplatesFlight) await setupTemplatesFlight;
            if(venueAtStart!==venueEpoch)return;
            if (creatingSchedule || openerDrawing) return;
            const input = document.getElementById('match-date');
            const date = input.value;
            if (!date) return alert('กรุณาเลือกวันที่แข่งขัน');
            const duration = Number(document.getElementById('time-per-match').value);
            const startTime = document.getElementById('start-time').value;
            if (!Number.isInteger(duration) || duration < 1 || duration > 60) return alert('เวลาแข่งขันต้องเป็นจำนวนเต็ม 1–60 นาที');
            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return alert('กรุณากำหนดเวลาเริ่มแข่งขันให้ถูกต้อง');
            const button = document.getElementById('generate-schedule-btn');
            const formSnapshot = () => JSON.stringify([input.value, [...document.querySelectorAll('.team-switch:checked')].map(sw => sw.dataset.teamSlug), document.getElementById('template-selector').value, document.getElementById('start-time').value, document.getElementById('time-per-match').value]);
            const snapshot = formSnapshot();
            creatingSchedule = true;
            if (button) { button.disabled = true; button.textContent = 'กำลังเตรียมตาราง…'; }
            try {
                // Confirm against the latest saved data before spinning or replacing anything.
                const { data: targetDay, error: readError } = await db.from('match_days').select('*').eq('match_date', date).maybeSingle();
                if (readError) throw new Error('ตรวจตารางเดิมไม่สำเร็จ กรุณาลองใหม่');
                if (formSnapshot() !== snapshot) return;
                if (targetDay?.schedule?.length) {
                    const hasScores = targetDay.schedule.some(m => m.homeScore != null || m.awayScore != null);
                    const message = hasScores
                        ? 'คำเตือน: การสร้างตารางใหม่จะลบผลการแข่งขันของวันที่ '+date+' ทั้งหมด!'
                        : 'คุณแน่ใจหรือไม่ว่าต้องการสร้างตารางใหม่ทับของวันที่ '+date+'?';
                    if (!confirm(message)) return;
                }
                const s1 = document.getElementById('lock-team-1'), s2 = document.getElementById('lock-team-2');
                if (!s1.value || !s2.value || s1.value === s2.value) {
                    renderSchedulePreview(false);
                    const root = document.getElementById('schedule-preview-content');
                    if (!root?.tk7DrawOpener) return alert('ต้องเลือกอย่างน้อย 2 ทีมก่อนสร้างตาราง');
                    if (button) button.textContent = 'กำลังสุ่มคู่เปิดสนาม…';
                    await root.tk7DrawOpener();
                    if (formSnapshot() !== snapshot) return;
                    if (!s1.value || !s2.value || s1.value === s2.value) return;
                }
                const finalOrder = getFinalShuffledOrder();
                if (!finalOrder) return;
                const templateId = document.getElementById('template-selector').value;
                const settings = { playersPerTeam:targetDay?.settings?.playersPerTeam??(targetDay?7:currentVenue.teamSize), timePerMatch: duration, startTime, activeTeams: finalOrder, templateId };
                const finalSchedule = buildScheduleFromTeamOrder(finalOrder, templateId);
                if (button) button.textContent = 'กำลังบันทึกตาราง…';
                if (!await flushScoreSave(date) || formSnapshot() !== snapshot) return;
                const savedDay = await window.TK7ScoreWriter.replaceFixture(db, {date,settings,schedule:finalSchedule,existing:targetDay});
                scheduleOpenerDraft = null;
                appData[date] = { match_date: date, settings, schedule: finalSchedule, updated_at:savedDay.updated_at };
                showToast(targetDay?.schedule?.length ? 'อัปเดตตารางเรียบร้อย!' : 'บันทึกตารางเรียบร้อย!');
                if (input.value === date) { await loadInitialData({ preferDate: date }); setActivePage('page-schedule'); }
            } catch (error) {
                alert('เกิดข้อผิดพลาด: '+error.message);
            } finally {
                creatingSchedule = false;
                if (button) button.disabled = false;
                updateGenerateButtonForDate(input.value);
            }
        }

        function showToast(message) {
            const toast = document.createElement('div');
            toast.className = 'toast-notification';
            toast.textContent = message;
            document.body.appendChild(toast);
            setTimeout(() => {
                toast.classList.add('fade-out');
                setTimeout(() => { toast.remove(); }, 2500);
            }, 2500);
        }
        
