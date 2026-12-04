// --- SECTION: SCHEDULE ---
        let scheduleOpenerDraft = null; // { date, home, away }

        function getScheduleTeamPool(date) {
            const dayData = appData[date];
            return [...new Set(dayData?.settings?.activeTeams || [])];
        }

        function getScheduleOpenerPair(date) {
            if (scheduleOpenerDraft?.date === date) {
                return { home: scheduleOpenerDraft.home, away: scheduleOpenerDraft.away };
            }
            const opener = appData[date]?.schedule?.[0];
            if (!opener?.home || !opener?.away) return null;
            return { home: opener.home, away: opener.away };
        }

        function shuffleTeamSlugs(slugs) {
            const arr = [...slugs];
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
            return arr;
        }

        function buildTeamOrderFromOpener(teamPool, t1, t2) {
            if (!Array.isArray(teamPool) || teamPool.length < 2 || !t1 || !t2 || t1 === t2) return null;
            if (!teamPool.includes(t1) || !teamPool.includes(t2)) return null;
            const others = shuffleTeamSlugs(teamPool.filter(slug => slug !== t1 && slug !== t2));
            return [t1, t2, ...others];
        }

        function buildScheduleFromTeamOrder(finalOrder, templateId) {
            const selectedTemplate = dbTemplates.find(t => t.id === templateId);
            let schedule = [];
            if (selectedTemplate) {
                schedule = selectedTemplate.data.map(match => ({
                    home: finalOrder[match.home - 1],
                    away: finalOrder[match.away - 1]
                })).filter(m => m.home && m.away);
            } else {
                schedule = generateDoubleRoundRobin(finalOrder);
            }
            return schedule.map(match => ({ ...match, homeScore: null, awayScore: null }));
        }

        let openerDrawing = false;

        function openerPairKey(pair) {
            return pair?.home && pair?.away && pair.home !== pair.away ? [pair.home, pair.away].sort().join('|') : '';
        }
        function pickRandomOpenerPair(teamPool, currentPair = null, previousPairs = [], random = Math.random) {
            const pool = [...new Set((teamPool || []).filter(t => typeof t === 'string' && t))];
            const pairs = [];
            for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push({ home: pool[i], away: pool[j] });
            if (!pairs.length) return null;
            const currentKey = openerPairKey(currentPair);
            // Prefer neither team from the latest saved opener; relax only when necessary.
            const previous = previousPairs.find(pair => openerPairKey(pair)) || currentPair;
            const previousTeams = new Set(previous ? [previous.home, previous.away] : []);
            const overlap = pair => Number(previousTeams.has(pair.home)) + Number(previousTeams.has(pair.away));
            const minimumOverlap = Math.min(...pairs.map(overlap));
            let choices = pairs.filter(pair => overlap(pair) === minimumOverlap);
            const different = choices.filter(pair => openerPairKey(pair) !== currentKey);
            if (different.length) choices = different;
            const history = previousPairs.map(openerPairKey).filter(Boolean);
            const unseen = choices.filter(pair => !history.includes(openerPairKey(pair)));
            if (unseen.length) choices = unseen;
            else {
                // If every available pair has been used, choose the least recently used.
                const oldest = Math.max(...choices.map(pair => history.indexOf(openerPairKey(pair))));
                choices = choices.filter(pair => history.indexOf(openerPairKey(pair)) === oldest);
            }
            const pair = choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
            return random() < 0.5 ? { ...pair } : { home: pair.away, away: pair.home };
        }
        async function readPreviousOpenerPairs(date) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('กรุณาเลือกวันที่ก่อนสุ่ม');
            const { data, error } = await db.from('match_days').select('match_date,schedule').lt('match_date', date).order('match_date', { ascending: false }).limit(12);
            if (error) throw new Error('อ่านคู่เปิดสนามครั้งก่อนยังไม่สำเร็จ กรุณาลองสุ่มอีกครั้ง');
            const saved = appData[date]?.schedule?.[0];
            return [saved, ...(data || []).map(day => day.schedule?.[0])].filter(pair => openerPairKey(pair));
        }

        function setOpenerTeam(teamChoice, slug, { clickable = false, side = '' } = {}) {
            if (!teamChoice) return;
            const team = TEAMS.find(t => t.slug === slug);
            if (!team) return;
            const clickableClass = clickable ? ' opener-pick' : '';
            const sideAttr = side ? ` data-side="${side}"` : '';
            const title = clickable ? ` title="แตะเพื่อเปลี่ยนทีม"` : '';
            const teamHtml = clickable
                ? `<button type="button" class="team-emblem ${team.slug}${clickableClass}"${sideAttr}${title}>${escapeHtml(team.name)}</button>`
                : `<div class="team-emblem ${team.slug}">${escapeHtml(team.name)}</div>`;
            teamChoice.innerHTML = teamHtml;
        }

        function getOpenerPairFromRoot(root) {
            const homeBtn = root.querySelector('[data-team-side="home"] .team-emblem');
            const awayBtn = root.querySelector('[data-team-side="away"] .team-emblem');
            const homeSlug = [...(homeBtn?.classList || [])].find(c => TEAMS.some(t => t.slug === c));
            const awaySlug = [...(awayBtn?.classList || [])].find(c => TEAMS.some(t => t.slug === c));
            if (!homeSlug || !awaySlug) return null;
            return { home: homeSlug, away: awaySlug };
        }

        function cycleOpenerPairSide(currentPair, side, teamPool) {
            if (!currentPair || !teamPool || teamPool.length < 2) return null;
            const other = side === 'home' ? currentPair.away : currentPair.home;
            const current = side === 'home' ? currentPair.home : currentPair.away;
            const candidates = teamPool.filter(slug => slug !== other);
            if (!candidates.length) return null;
            const idx = candidates.indexOf(current);
            const next = candidates[(idx + 1) % candidates.length];
            return {
                home: side === 'home' ? next : currentPair.home,
                away: side === 'away' ? next : currentPair.away
            };
        }

        function buildOpenerBoardHtml(homeSlug, awaySlug, { showRandom = true, clickable = true } = {}) {
            const teamPanel = (side, slug) => {
                const team = TEAMS.find(t => t.slug === slug) || { name: 'รอสุ่ม', slug: 'opener-pending' };
                const name = escapeHtml(team.name);
                const teamLabel = clickable
                    ? '<button type="button" class="team-emblem ' + team.slug + ' opener-pick" data-side="' + side + '" title="แตะเพื่อเปลี่ยนทีม">' + name + '</button>'
                    : '<div class="team-emblem ' + team.slug + '">' + name + '</div>';
                return '<div class="opener-team" data-team-side="' + side + '"><div class="opener-team-choice">' + teamLabel + '</div></div>';
            };
            const versus = showRandom
                ? '<button type="button" class="opener-random" aria-label="สุ่มคู่เปิดสนาม"><span class="opener-random-cap" aria-hidden="true">VS</span></button>'
                : '<span class="opener-versus">VS</span>';
            const status = showRandom
                ? '<div class="opener-board-actions"><span class="opener-random-label" role="status">กด VS เพื่อสุ่มคู่เปิดสนาม</span></div>'
                : '';
            return '<section class="opener-board" aria-label="นัดเปิดสนาม">' +
                '<header class="opener-board-header"><span class="opener-board-kicker">TK7 FOOTBALL</span><h2>นัดเปิดสนาม</h2></header>' +
                '<div class="opener-pitch" aria-live="polite">' +
                    teamPanel('home', homeSlug) +
                    versus +
                    teamPanel('away', awaySlug) +
                '</div>' + status + '</section>';
        }

        function wireOpenerBoardControls(root, { teamPool, getPair, onPairChange, getDate = () => document.getElementById('match-date')?.value || currentDateKey, enableRandom = true, clickable = true } = {}) {
            if (!root) return;
            const homeWindow = root.querySelector('[data-team-side="home"] .opener-team-choice');
            const awayWindow = root.querySelector('[data-team-side="away"] .opener-team-choice');

            const applyPair = (pair) => {
                if (!pair) return;
                setOpenerTeam(homeWindow, pair.home, { clickable, side: 'home' });
                setOpenerTeam(awayWindow, pair.away, { clickable, side: 'away' });
                if (clickable) bindPicks();
                if (typeof onPairChange === 'function') onPairChange(pair);
            };

            const bindPicks = () => {
                root.querySelectorAll('.opener-pick').forEach(btn => {
                    btn.onclick = () => {
                        if (openerDrawing) return;
                        const pool = typeof teamPool === 'function' ? teamPool() : teamPool;
                        const current = (typeof getPair === 'function' ? getPair() : null) || getOpenerPairFromRoot(root);
                        const next = cycleOpenerPairSide(current, btn.dataset.side, pool);
                        if (next) applyPair(next);
                    };
                });
            };

            if (clickable) bindPicks();

            const randomButton = root.querySelector('.opener-random');
            if (randomButton && enableRandom) {
                root.tk7DrawOpener = () => {
                    const pool = typeof teamPool === 'function' ? teamPool() : teamPool;
                    const current = (typeof getPair === 'function' ? getPair() : null) || getOpenerPairFromRoot(root);
                    return drawOpenerPair({
                        root,
                        teamPool: pool,
                        currentPair: current,
                        matchDate: getDate(),
                        isCurrent: (date) => getDate() === date && root.isConnected !== false,
                        onDone: (result) => applyPair(result)
                    });
                };
                randomButton.onclick = root.tk7DrawOpener;
            }
        }

        async function drawOpenerPair({ root, teamPool, currentPair, onDone, matchDate, isCurrent = () => true }) {
            if (openerDrawing || !root) return;
            if (!teamPool || new Set(teamPool).size < 2) {
                alert('ต้องมีทีมอย่างน้อย 2 ทีมเพื่อสุ่มคู่เปิดสนาม');
                return;
            }
            const randomButton = root.querySelector('.opener-random');
            const randomLabel = root.querySelector('.opener-random-label');
            const pitch = root.querySelector('.opener-pitch');
            const homeChoice = root.querySelector('[data-team-side="home"] .opener-team-choice');
            const awayChoice = root.querySelector('[data-team-side="away"] .opener-team-choice');
            const pool = [...new Set(teamPool)];
            openerDrawing = true;
            if (randomButton) randomButton.disabled = true;
            if (randomLabel) randomLabel.textContent = 'กำลังสุ่มคู่เปิดสนาม…';
            pitch?.setAttribute('aria-busy', 'true');
            try {
                const history = await readPreviousOpenerPairs(matchDate);
                if (!isCurrent(matchDate)) return;
                const result = pickRandomOpenerPair(teamPool, currentPair, history);
                if (!result || typeof onDone !== 'function') return;
                if (homeChoice && awayChoice && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
                    const offset = Math.floor(Math.random() * pool.length);
                    for (const [step, delay] of [70, 75, 85, 105, 125, 155, 190].entries()) {
                        if (!isCurrent(matchDate)) return;
                        // Only the display cycles; the result above uses the saved matchup history.
                        setOpenerTeam(homeChoice, pool[(offset + step) % pool.length]);
                        setOpenerTeam(awayChoice, pool[(offset + step + 1) % pool.length]);
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }
                }
                if (isCurrent(matchDate)) onDone(result);
            } catch (error) {
                if (isCurrent(matchDate)) showToast(error.message || 'สุ่มคู่เปิดสนามไม่สำเร็จ');
            } finally {
                pitch?.removeAttribute('aria-busy');
                if (randomButton) randomButton.disabled = false;
                if (randomLabel) randomLabel.textContent = 'กด VS เพื่อสุ่มคู่เปิดสนาม';
                openerDrawing = false;
                if (!isCurrent(matchDate)) {
                    renderSchedulePreview(true);
                    renderScheduleOpenerCard(currentDateKey);
                }
            }
        }

        async function updateScheduleFromOpenerCard() {
            if (!canManage()) return alert('ต้องเป็นผู้ดูแลที่อนุมัติแล้วเท่านั้น');
            const date = currentDateKey;
            const dayData = appData[date];
            if (!dayData?.settings) return alert('ยังไม่มีข้อมูลวันแข่งขัน');
            const opener = getScheduleOpenerPair(date);
            if (!opener) return alert('กรุณาเลือกคู่เปิดสนาม');
            const teamPool = getScheduleTeamPool(date);
            const finalOrder = buildTeamOrderFromOpener(teamPool, opener.home, opener.away);
            if (!finalOrder) return alert('กรุณาเลือกทีมเปิดสนามให้ครบ 2 ทีม (ไม่ซ้ำกัน)');

            if (dayData.schedule && dayData.schedule.length > 0) {
                const hasScores = dayData.schedule.some(m => m.homeScore !== null || m.awayScore !== null);
                const message = hasScores
                    ? 'คำเตือน: การอัปเดตตารางใหม่จะลบ "ผลการแข่งขัน" ที่มีอยู่ทั้งหมดของวันนี้!'
                    : 'คุณแน่ใจหรือไม่ว่าต้องการอัปเดตตารางใหม่ทั้งชุดทับของเดิม?';
                if (!confirm(message)) return;
            }

            const settings = { ...dayData.settings, activeTeams: finalOrder };
            const finalSchedule = buildScheduleFromTeamOrder(finalOrder, settings.templateId);
            const existing = {updated_at:dayData.updated_at};
            fixtureChanges++;
            try {
                if (!await flushScoreSave(date)) return;
                await window.TK7ScoreWriter.replaceFixture(db, {date,settings,schedule:finalSchedule,existing});
            } catch (error) {
                alert('เกิดข้อผิดพลาด: ' + error.message);
                return;
            } finally {fixtureChanges--;}
            scheduleOpenerDraft = null;
            showToast('อัปเดตตารางแข่งขันแล้ว');
            if (date === currentDateKey) await loadDataForDate(date, { syncSetupDate: false });
            else delete appData[date];
        }

        function renderScheduleOpenerCard(date) {
            const card = document.getElementById('schedule-opener-card');
            const content = document.getElementById('schedule-opener-content');
            const updateBtn = document.getElementById('schedule-update-btn');
            if (!card || !content) return;
            if (openerDrawing && content.querySelector('.opener-board')) return;
            const dayData = appData[date];
            if (!dayData?.schedule?.length) {
                card.style.display = 'none';
                content.innerHTML = '';
                if (updateBtn) updateBtn.style.display = 'none';
                if (scheduleOpenerDraft?.date === date) scheduleOpenerDraft = null;
                return;
            }
            if (scheduleOpenerDraft && scheduleOpenerDraft.date !== date) {
                scheduleOpenerDraft = null;
            }
            const opener = getScheduleOpenerPair(date);
            const homeTeam = TEAMS.find(t => t.slug === opener?.home);
            const awayTeam = TEAMS.find(t => t.slug === opener?.away);
            if (!homeTeam || !awayTeam) {
                card.style.display = 'none';
                if (updateBtn) updateBtn.style.display = 'none';
                return;
            }
            const editable = canManage();
            const hint = card.querySelector('.opener-pick-hint');
            if (hint) {
                hint.textContent = editable
                    ? 'แตะสีทีมหรือกดสุ่ม แล้วกดอัปเดตเพื่อสร้างตารางใหม่ทั้งชุด'
                    : 'คู่เปิดสนามของวันนี้';
            }
            content.innerHTML = buildOpenerBoardHtml(homeTeam.slug, awayTeam.slug, {
                showRandom: editable,
                clickable: editable
            });
            if (editable) {
                wireOpenerBoardControls(content, {
                    teamPool: () => getScheduleTeamPool(date),
                    getDate: () => currentDateKey,
                    getPair: () => getScheduleOpenerPair(date),
                    onPairChange: (pair) => {
                        scheduleOpenerDraft = { date, home: pair.home, away: pair.away };
                    }
                });
            }
            if (updateBtn) {
                updateBtn.style.display = editable ? 'block' : 'none';
                updateBtn.onclick = () => updateScheduleFromOpenerCard();
            }
            card.style.display = 'block';
        }

        function renderSchedulePage(date) {
            const container = document.getElementById('schedule-container');
            const templateInfoBadge = document.getElementById('schedule-template-info');
            const dayData = appData[date];

            if (!dayData || !dayData.schedule || dayData.schedule.length === 0) {
                renderWithMorph(container, createNoDataMessage('ยังไม่มีตารางการแข่งขันสำหรับวันนี้', 'calendar'));
                applyColumnMajorGrid(container);
                templateInfoBadge.textContent = '';
                templateInfoBadge.style.display = 'none';
                renderScheduleOpenerCard(date);
                return;
            }

            const { settings } = dayData;
            let templateName = 'ตารางแบบพบกันหมด';

            if (settings.templateId) {
                const tmpl = dbTemplates.find(t => t.id === settings.templateId);
                if (tmpl) templateName = tmpl.name;
            } else {
                templateName = "รูปแบบดั้งเดิม";
            }

            templateInfoBadge.textContent = `${templateName}`;
            templateInfoBadge.style.display = 'inline-block';

            const { schedule } = dayData;
            const startTime = new Date(`${date}T${settings.startTime}`);
            let html = schedule.map((match, index) => {
                const matchTime = new Date(startTime.getTime() + index * settings.timePerMatch * 60000);
                const timeStr = matchTime.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit'});
                const homeTeam = TEAMS.find(t => t.slug === match.home) || { name: 'N/A', slug: 'black' };
                const awayTeam = TEAMS.find(t => t.slug === match.away) || { name: 'N/A', slug: 'black' };

                let adminActions = '';
                if(canManage()) {
                    const moveTopBtn = index > 0 ? `<button class="action-btn move-top-btn" data-index="${index}" title="ตั้งเป็นคู่เปิดสนาม">${SVG_MOVE_TOP}</button>` : '';
                    const deleteBtn = `<button class="action-btn delete-match-btn" data-index="${index}" title="ลบแมตช์นี้">${SVG_TRASH}</button>`;
                    adminActions = `<div class="match-actions">${moveTopBtn}${deleteBtn}</div>`;
                }
                
                const matchLabel = `แมตช์ที่ ${index + 1}`;

                return `<div class="card match-card" data-index="${index}"><div class="match-header"><span>${matchLabel}</span><span>${globalThis.TK7Icons?.html('clock')||''} ${timeStr}</span>${adminActions}</div><div class="match-body"><div class="team-emblem ${homeTeam.slug}">${homeTeam.name}</div><span class="vs">VS</span><div class="team-emblem ${awayTeam.slug}">${awayTeam.name}</div></div></div>`;
            }).join('');
            if (canManage() && dayData.schedule) { html += `<button id="add-match-btn" class="btn btn-primary">${globalThis.TK7Icons?.html('plus')||''} เพิ่มแมตช์ใหม่</button>`; }
            renderWithMorph(container, html);
            applyColumnMajorGrid(container);
            renderScheduleOpenerCard(date);
        }

        function applyColumnMajorGrid(container) {
            if (!container) return;
            const cards = container.querySelectorAll(':scope > .match-card');
            const addBtn = container.querySelector(':scope > #add-match-btn');
            const wide = window.matchMedia('(min-width: 1024px)').matches;
            if (!wide || cards.length === 0) {
                container.style.gridTemplateRows = '';
                if (addBtn) addBtn.style.gridRow = '';
                return;
            }
            const rows = Math.ceil(cards.length / 2);
            container.style.gridTemplateRows = `repeat(${rows}, auto)`;
            if (addBtn) addBtn.style.gridRow = String(rows + 1);
        }
        
        async function handleMainClick(event) { 
            const target = event.target; 
            const deleteBtn = target.closest('.delete-match-btn'); if (deleteBtn) { handleDeleteMatch(deleteBtn.dataset.index); return; } 
            const moveTopBtn = target.closest('.move-top-btn'); if (moveTopBtn) { handleMoveMatchToTop(moveTopBtn.dataset.index); return; }
            /* หน้าตารางแข่ง: ไม่ให้แตะเปลี่ยนทีมจากป้ายสี — ใช้เฉพาะนัดเปิดสนาม / เพิ่มแมตช์ */ 
            const addBtn = target.closest('#add-match-btn'); if (addBtn) { handleAddMatch(); return; } 
            const scoreBtn = target.closest('.score-btn'); if (scoreBtn) { updateScoreFromButton(scoreBtn); return; } 
            const scoreAction = target.closest('.score-action-btn');
            if (scoreAction) {
                if (scoreAction.disabled) return;
                if (scoreAction.dataset.action === 'reset') resetScore(scoreAction.dataset.index);
                else commitScore(scoreAction.dataset.index);
            }
        }
        
        async function handleAddMatch() { if (!canManage()) return; const dayData = appData[currentDateKey]; if (!dayData || !dayData.settings.activeTeams || dayData.settings.activeTeams.length < 2) { alert('ต้องมีทีมที่เข้าร่วมอย่างน้อย 2 ทีมเพื่อเพิ่มแมตช์'); return; } let newSchedule = dayData.schedule ? [...dayData.schedule] : []; newSchedule.push({ home: dayData.settings.activeTeams[0], away: dayData.settings.activeTeams[1], homeScore: null, awayScore: null }); await updateScheduleInDB(newSchedule); }
        async function handleDeleteMatch(index) { const idx = parseInt(index, 10); if (!canManage()) return; const dayData = appData[currentDateKey]; if (!dayData) return; if (confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบ "แมตช์ที่ ${idx + 1}" ?`)) { let newSchedule = [...dayData.schedule]; newSchedule.splice(idx, 1); await updateScheduleInDB(newSchedule); } }
        
        async function handleMoveMatchToTop(index) {
            const idx = parseInt(index, 10);
            if (!canManage() || isNaN(idx) || idx === 0) return;
            const dayData = appData[currentDateKey];
            if (!dayData || !dayData.schedule) return;

            let currentSchedule = [...dayData.schedule];
            const matchesToBecomeLast = currentSchedule.slice(0, idx);
            const matchesToBecomeFirst = currentSchedule.slice(idx);
            
            const newSchedule = [...matchesToBecomeFirst, ...matchesToBecomeLast];
            await updateScheduleInDB(newSchedule, { toastMessage: 'อัปเดตคู่เปิดสนามแล้ว' });
        }

        function setActivePage(pageId) { 
            if (pageId !== 'page-lineup'){window.TK7Tactics?.stop();closeLineupNameEditor();}
            if (!canManage() && pageId === 'page-setup') { alert(currentUser ? 'บัญชีของคุณยังไม่ได้รับอนุมัติจาก Superadmin' : 'คุณต้องเข้าสู่ระบบผู้ดูแลเพื่อเข้าถึงหน้านี้'); if (!currentUser) loginModal.style.display = 'block'; return; } 
            if (activePage === 'page-scores' && pageId !== 'page-scores') flushScoreSave();
            activePage = pageId; shouldRestoreScroll = false; 
            pages.forEach(page => page.classList.remove('active')); 
            document.getElementById(pageId).classList.add('active'); 
            navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.page === pageId)); 
            contentContainer.scrollTop = 0;
            renderVisiblePage(currentDateKey);
            if (pageId === 'page-setup') loadSetupTemplates();
        }

