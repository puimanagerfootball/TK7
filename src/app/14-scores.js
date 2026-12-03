// --- SECTION: SCORES ---
        const deferredScoreRefresh = new Set();
        const scoreEdits = new Map();
        const scoreEditKey = (date,index) => date+'#'+index;
        const scorePairReady = ({homeScore,awayScore}) => (homeScore == null)===(awayScore == null);
        const scoreActionIcons = {
            save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4Zm-1 2v5H7V5h9Zm3 14h-2v-6H7v6H5V5h1v7h12V6.8L19 8v11Zm-4 0H9v-4h6v4Z"/></svg>',
            reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.93 9h-2.02A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z"/></svg>'
        };
        function scoreActionFor(match,draft) {
            if (!draft && (match.homeScore != null || match.awayScore != null)) {
                return { action:'reset', label:'รีเซ็ตผล', disabled:false };
            }
            return { action:'save', label:'บันทึกผล', disabled:!draft || !scorePairReady(draft) };
        }
        function scoreEditFor(date,index,match) {
            const draft=scoreEdits.get(scoreEditKey(date,index));
            return draft?.original===JSON.stringify(match) ? draft : null;
        }
        const SCORE_SAVE_DEBOUNCE_MS = 500;
        function showScoreSaveStatus(message) {
            const status = document.getElementById('score-save-status');
            if (!status) return;
            status.hidden = !message;
            status.querySelector('span').textContent = message || '';
        }
        const scoreWriter = window.TK7ScoreWriter.create({
            delay: SCORE_SAVE_DEBOUNCE_MS,
            save: input => {
                if (!canManage() || pendingPasswordRecovery) throw Error('ต้องเข้าสู่ระบบผู้ดูแลก่อนบันทึกคะแนน');
                return window.TK7ScoreWriter.persist(db, input);
            },
            onError: (error, date) => {saveScoreRecovery(date);showScoreSaveStatus('คะแนนวันที่ '+date+' ยังไม่บันทึก: '+error.message);},
            onSaved: (date, result) => {
                if (appData[date]) appData[date].updated_at = result.updated_at;
                saveScoreRecovery(date);
                if (!scoreWriter.hasPending()) showScoreSaveStatus('');
                if (!scoreWriter.hasPending(date) && deferredScoreRefresh.delete(date)) {
                    if (date === currentDateKey) loadDataForDate(date, {syncSetupDate:false});
                    else delete appData[date];
                }
            }
        });
        let leaderboardRefreshTimer = null;

        function patchMatchScoreCardUI(index) {
            const match = appData[currentDateKey]?.schedule?.[index];
            if (!match) return;
            const card = document.querySelector(`#scores-container .match-card[data-score-card][data-index="${index}"]`);
            if (!card) return;
            const homeInput = card.querySelector('.score-input[data-team="home"]');
            const awayInput = card.querySelector('.score-input[data-team="away"]');
            const draft = scoreEditFor(currentDateKey,index,match);
            const inputs = draft || match;
            if (homeInput) homeInput.value = inputs.homeScore == null ? '' : String(inputs.homeScore);
            if (awayInput) awayInput.value = inputs.awayScore == null ? '' : String(inputs.awayScore);
            const button = card.querySelector('.score-action-btn');
            if (button) {
                const {action,label,disabled} = scoreActionFor(match,draft);
                if (button.dataset.action !== action) button.innerHTML = scoreActionIcons[action];
                button.dataset.action = action;
                button.title = label;
                button.setAttribute('aria-label',label);
                button.disabled = !canManage() || disabled;
            }
            const scoreValues = card.querySelectorAll('.score-line-export .score-value');
            const vs = card.querySelector('.score-line-export .vs-export');
            if (scoreValues[0]) scoreValues[0].textContent = match.homeScore !== null ? String(match.homeScore) : '\u00a0';
            if (scoreValues[1]) scoreValues[1].textContent = match.awayScore !== null ? String(match.awayScore) : '\u00a0';
            if (vs) vs.textContent = (match.homeScore !== null && match.awayScore !== null) ? '-' : 'vs';
        }

        function scheduleLeaderboardRefresh(date = currentDateKey) {
            clearTimeout(leaderboardRefreshTimer);
            leaderboardRefreshTimer = setTimeout(() => {
                if (activePage === 'page-leaderboard' && date === currentDateKey) renderLeaderboardPage(date);
            }, 350);
        }

        function queueScoreSave(date = currentDateKey, baseline) {
            const day = appData[date];
            scoreWriter.mark(date, day.schedule, day.updated_at, baseline);
            saveScoreRecovery(date);
            showScoreSaveStatus('กำลังรอบันทึกคะแนน…');
        }

        function flushScoreSave(date) {
            return scoreWriter.flush(date);
        }

        function renderScoresPage(date) {
            const waitingForRecovery = renderScoreRecovery(date);
            const container = document.getElementById('scores-container');
            const dayData = appData[date];
            let staleDraft = false;
            for (const [key,draft] of scoreEdits) {
                if (!key.startsWith(date+'#')) continue;
                const index = Number(key.slice(date.length+1));
                if (draft.original===JSON.stringify(dayData?.schedule?.[index])) continue;
                scoreEdits.delete(key);
                staleDraft = true;
            }
            if (staleDraft) showToast('ตารางหรือคะแนนเปลี่ยนแล้ว กรุณากรอกผลของแมตช์ที่เปลี่ยนอีกครั้ง');
            if (!dayData || !dayData.schedule || dayData.schedule.length === 0) {
                renderWithMorph(container, createNoDataMessage('ยังไม่มีข้อมูลการแข่งขันสำหรับวันนี้', 'edit'));
                applyColumnMajorGrid(container);
                return;
            }
            const svgMinus = `<svg viewBox="0 0 24 24"><path d="M19 13H5v-2h14v2z"/></svg>`, svgPlus = `<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>`;
            const { schedule, settings } = dayData, startTime = new Date(`${date}T${settings.startTime}`);
            const isReadOnly = !canManage() || waitingForRecovery, disabledAttr = isReadOnly ? 'disabled' : '';
            const html = schedule.map((rawMatch, index) => {
                const match = {...rawMatch,homeScore:window.TK7MatchStats.score(rawMatch.homeScore),awayScore:window.TK7MatchStats.score(rawMatch.awayScore)};
                const draft = !isReadOnly && scoreEditFor(date,index,rawMatch);
                const inputs = draft || match;
                const action = scoreActionFor(match,draft);
                const timeStr = new Date(startTime.getTime() + index * settings.timePerMatch * 60000).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit'});
                const homeTeam = TEAMS.find(t => t.slug === match.home) || { name: 'N/A', slug: 'black' }, awayTeam = TEAMS.find(t => t.slug === match.away) || { name: 'N/A', slug: 'black' };
                const readonlyAttr = isReadOnly ? 'readonly' : '';
                const homeScoreText = match.homeScore !== null ? match.homeScore : ' ', awayScoreText = match.awayScore !== null ? match.awayScore : ' ';
                const separator = (match.homeScore !== null && match.awayScore !== null) ? '-' : 'vs';
                return `<div class="card match-card" data-score-card="1" data-index="${index}"><div class="match-header"><span>แมตช์ที่ ${index + 1}</span><span>${globalThis.TK7Icons?.html('clock')||''} ${timeStr}</span></div><div class="score-line-export"><div class="team-emblem ${homeTeam.slug}">${homeTeam.name}</div><div class="score-block"><span class="score-value">${homeScoreText}</span><span class="vs-export">${separator}</span><span class="score-value">${awayScoreText}</span></div><div class="team-emblem ${awayTeam.slug}">${awayTeam.name}</div></div><div class="interactive-controls"><div class="team-score-wrapper"><div class="team-emblem ${homeTeam.slug}">${homeTeam.name}</div><div class="score-control"><button class="score-btn" data-index="${index}" data-team="home" data-op="-1" ${disabledAttr}>${svgMinus}</button><input type="number" class="score-input" value="${inputs.homeScore == null ? '' : inputs.homeScore}" data-index="${index}" data-team="home" ${readonlyAttr}><button class="score-btn" data-index="${index}" data-team="home" data-op="1" ${disabledAttr}>${svgPlus}</button></div></div><div class="match-center-controls"><span class="vs">VS</span>${isReadOnly ? "" : `<button type="button" class="score-action-btn" data-index="${index}" data-action="${action.action}" aria-label="${action.label}" title="${action.label}" ${action.disabled ? "disabled" : ""}>${scoreActionIcons[action.action]}</button>`}</div><div class="team-score-wrapper"><div class="team-emblem ${awayTeam.slug}">${awayTeam.name}</div><div class="score-control"><button class="score-btn" data-index="${index}" data-team="away" data-op="-1" ${disabledAttr}>${svgMinus}</button><input type="number" class="score-input" value="${inputs.awayScore == null ? '' : inputs.awayScore}" data-index="${index}" data-team="away" ${readonlyAttr}><button class="score-btn" data-index="${index}" data-team="away" data-op="1" ${disabledAttr}>${svgPlus}</button></div></div></div></div>`;
            }).join('');
            renderWithMorph(container, html);
            applyColumnMajorGrid(container);
        }

        function renderLeaderboardPage(date) { 
            const container = document.getElementById('leaderboard-container'), dayData = appData[date]; 
            if (!dayData || !dayData.settings || !dayData.settings.activeTeams) { renderWithMorph(container, createNoDataMessage('ยังไม่มีข้อมูลตารางคะแนน', 'chart')); return; }
            const stats = calculateLeaderboard(date); 
            const sortedTeams = Object.values(stats).sort((a, b) => { if (b.pts !== a.pts) return b.pts - a.pts; if (b.gd !== a.gd) return b.gd - a.gd; if (b.gf !== a.gf) return b.gf - a.gf; return a.name.localeCompare(b.name); }); 

            const html = `<table class="leaderboard-table" role="table" aria-label="ตารางคะแนน"><thead><tr role="row"><th role="columnheader" scope="col">#</th><th class="team-name" role="columnheader" scope="col">ทีม</th><th role="columnheader" scope="col">แข่ง</th><th role="columnheader" scope="col">ชนะ</th><th role="columnheader" scope="col">เสมอ</th><th role="columnheader" scope="col">แพ้</th><th role="columnheader" scope="col">ได้</th><th role="columnheader" scope="col">เสีย</th><th role="columnheader" scope="col">+/-</th><th role="columnheader" scope="col">คะแนน</th></tr></thead><tbody>${sortedTeams.map((team, index) => `<tr role="row"><td role="cell">${index + 1}</td><td class="team-name" role="cell"><div class="team-emblem ${team.slug}"><span class="standing-team-full">${team.name}</span><span class="standing-team-short">${escapeHtml(team.name.replace(/^ทีม/, ""))}</span></div></td><td role="cell" data-label="แข่ง">${team.p}</td><td role="cell" data-label="ชนะ">${team.w}</td><td role="cell" data-label="เสมอ">${team.d}</td><td role="cell" data-label="แพ้">${team.l}</td><td role="cell" data-label="ได้">${team.gf}</td><td role="cell" data-label="เสีย">${team.ga}</td><td role="cell" data-label="+/-">${team.gd}</td><td role="cell"><strong>${team.pts}</strong></td></tr>`).join('')}</tbody></table>`;
            renderWithMorph(container, html); 
        }

        function updateScore(index, team, value) {
            if (!canManage() || pendingPasswordRecovery) return;
            if (recoveryForDate(currentDateKey)) return;
            const date = currentDateKey, dayData = appData[date];
            if (!dayData?.schedule) return;
            const idx = parseInt(index, 10);
            if (Number.isNaN(idx) || !dayData.schedule[idx]) return;
            let safeValue = value;
            if (safeValue !== null) {
                safeValue = Number(safeValue);
                if (!Number.isSafeInteger(safeValue) || safeValue < 0) return;
            }
            if (!['home','away'].includes(team)) return;
            const match=dayData.schedule[idx], current=scoreEditFor(date,idx,match)||match;
            const pair={homeScore:current.homeScore??null,awayScore:current.awayScore??null};
            pair[team+'Score']=safeValue;
            stageScore(date,idx,match,pair);
        }
        function stageScore(date,index,match,pair) {
            const key=scoreEditKey(date,index);
            if ((match.homeScore??null)===pair.homeScore&&(match.awayScore??null)===pair.awayScore) scoreEdits.delete(key);
            else scoreEdits.set(key,{...pair,original:JSON.stringify(match)});
            saveScoreRecovery(date);
            patchMatchScoreCardUI(index);
        }
        function commitScore(index) {
            if (!canManage() || pendingPasswordRecovery) return;
            const date=currentDateKey, idx=Number(index), day=appData[date], match=day?.schedule?.[idx];
            const draft=match&&scoreEditFor(date,idx,match);
            if (!draft||!scorePairReady(draft)) return;
            const previous=day.schedule;
            day.schedule=previous.map((item,i)=>i===idx ? {...item,homeScore:draft.homeScore,awayScore:draft.awayScore} : item);
            scoreEdits.delete(scoreEditKey(date,idx));
            patchMatchScoreCardUI(idx);
            scheduleLeaderboardRefresh(date);
            queueScoreSave(date,previous);
        }
        function updateScoreFromButton(button) {
            const { index, team, op } = button.dataset;
            const dayData = appData[currentDateKey];
            const idx = parseInt(index, 10);
            const saved = dayData?.schedule?.[idx];
            const match = saved && (scoreEditFor(currentDateKey,idx,saved)||saved);
            const currentValue = match
                ? (Number.parseInt(team === 'home' ? match.homeScore : match.awayScore, 10) || 0)
                : 0;
            const newValue = (op === '1') ? currentValue + 1 : Math.max(0, currentValue - 1);
            updateScore(index, team, newValue);
        }
        function updateScoreFromInput(input) {
            const { index, team } = input.dataset;
            if (input.value === '') { updateScore(index, team, null); return; }
            const parsed = Number(input.value);
            if (!/^\d+$/.test(input.value) || !Number.isSafeInteger(parsed)) {
                patchMatchScoreCardUI(Number(index));
                showToast('กรอกคะแนนเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
                return;
            }
            updateScore(index, team, parsed);
        }
        function resetScore(index) {
            if (!canManage() || pendingPasswordRecovery) return;
            const date = currentDateKey, dayData = appData[date];
            if (!dayData?.schedule) return;
            const idx = parseInt(index, 10);
            const match = dayData.schedule[idx];
            if (!match || scoreActionFor(match,scoreEditFor(date,idx,match)).action !== 'reset') return;
            if (!confirm('ยืนยันรีเซ็ตผลแมตช์ที่ '+(idx+1)+'?')) return;
            stageScore(date,idx,match,{homeScore:null,awayScore:null});
            commitScore(idx);
        }

        function calculateLeaderboard(date) {
            return window.TK7MatchStats.calculate(appData[date], TEAMS);
        }

