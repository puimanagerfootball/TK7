// --- SECTION: TEMPLATES ---
        let setupTemplatesLoaded = false, setupTemplatesFlight = null;
        function loadSetupTemplates() {
            if (setupTemplatesLoaded || setupTemplatesFlight) return setupTemplatesFlight;
            const epoch=venueEpoch;
            const flight = fetchTemplates().then(loaded => {
                if(epoch!==venueEpoch)return;
                setupTemplatesLoaded = loaded;
                if (loaded && activePage === 'page-setup') {
                    updateTemplateSelector();
                    renderSchedulePreview(true);
                }
            }).finally(() => { if(setupTemplatesFlight===flight)setupTemplatesFlight = null; });
            setupTemplatesFlight=flight;
            return setupTemplatesFlight;
        }

        async function fetchTemplates() {
            const epoch=venueEpoch,user=currentUser?.id||null;
            const { data, error } = await db.from('match_templates').select('*').order('created_at', { ascending: true });
            if(epoch!==venueEpoch||user!==(currentUser?.id||null))return false;
            if (!error) dbTemplates = data;
            return !error;
        }

        async function openTemplateManager() {
            await loadSetupTemplates();
            const activeTeams = Array.from(document.querySelectorAll('.team-switch:checked')).map(sw => sw.dataset.teamSlug);
            if (activeTeams.length < 2) return alert('โปรดเลือกทีมก่อนอย่างน้อย 2 ทีม');
            
            document.getElementById('current-team-count-label').textContent = activeTeams.length;
            document.getElementById('template-manager-modal').style.display = 'block';
            document.getElementById('match-input-list').innerHTML = '';
            addMatchInputRow(); 
            renderTemplateList(activeTeams.length);
        }

        function addMatchInputRow(h = "", a = "") {
            const container = document.getElementById('match-input-list');
            const div = document.createElement('div');
            div.className = "match-input-row";
            div.style = "display:flex; gap:10px; margin-bottom:8px; align-items:center;";
            div.innerHTML = `
                <input type="number" class="h-n" placeholder="ทีมที่" style="width:70px">
                <span style="color:var(--text-muted)">VS</span> 
                <input type="number" class="a-n" placeholder="ทีมที่" style="width:70px">
                <button class="remove-row-btn" style="background:none; border:none; color:var(--text-muted); cursor:pointer; font-size:18px; padding:0 5px;">✕</button>
            `;
            // Saved templates are untrusted: never interpolate their values into HTML.
            const teamNumber = value => {
                if (typeof value !== 'number' && typeof value !== 'string') return '';
                const number = Number(value);
                return Number.isInteger(number) && number >= 1 && number <= TEAMS.length ? number : '';
            };
            div.querySelector('.h-n').value = teamNumber(h);
            div.querySelector('.a-n').value = teamNumber(a);
            // กด x เพื่อลบแถวนี้
            div.querySelector('.remove-row-btn').onclick = () => div.remove();
            container.appendChild(div);
        }

        async function saveTemplate() {
            if(!canManage()||fixtureChanges)return;
            const name = document.getElementById('new-template-name').value;
            const teamCount = parseInt(document.getElementById('current-team-count-label').textContent);
            const rows = document.querySelectorAll('.match-input-row');
            const data = [];
            rows.forEach(r => {
                const h = parseInt(r.querySelector('.h-n').value), a = parseInt(r.querySelector('.a-n').value);
                if(h && a) data.push({home: h, away: a});
            });
            if(!name || data.length === 0) return alert('กรุณากรอกข้อมูลให้ครบ');

            fixtureChanges++;
            try{
            const { error } = await db.from('match_templates').insert([{ name, team_count: teamCount, data }]);
            if(error)throw error;
            if(!error) { 
                alert('บันทึกสำเร็จ!'); 
                await fetchTemplates(); 
                openTemplateManager(); 
                updateTemplateSelector();
            }
            }catch(error){showToast('บันทึกรูปแบบตารางไม่สำเร็จ: '+error.message);}finally{fixtureChanges--;}
        }

        function renderTemplateList(teamCount) {
            const listArea = document.getElementById('template-list-area');
            const filtered = dbTemplates.filter(t => t.team_count === teamCount);
            
            if (filtered.length === 0) {
                listArea.innerHTML = '<p style="color: var(--text-muted); text-align:center;">ยังไม่มี Template สำหรับ ' + teamCount + ' ทีม</p>';
                return;
            }

            listArea.innerHTML = filtered.map(t => {
                const safeId = escapeHtml(t.id);
                const safeName = escapeHtml(t.name);
                const pairs = (t.data || []).map((m, idx) =>
                    `<div>คู่ที่ ${idx + 1}: <b>${escapeHtml(m.home)}-${escapeHtml(m.away)}</b></div>`
                ).join('');
                return `
                <div style="background:#dce8d6; border-radius:10px; margin-bottom:8px; border: 1px solid rgba(27,94,32,0.16); overflow:hidden;">
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px;">
                        <span style="font-weight:600;">${safeName} <small style="color:var(--text-muted)">(${(t.data || []).length} คู่)</small></span>
                        <div style="display:flex; gap:8px;">
                            <button class="action-btn view-detail-btn" data-id="${safeId}" title="ดูรายละเอียด" style="background:none; border:none; cursor:pointer;">${globalThis.TK7Icons?.html('view')||''}</button>
                            <button class="action-btn copy-template-btn" data-id="${safeId}" title="คัดลอกมาแก้ไข" style="background:none; border:none; cursor:pointer;">${globalThis.TK7Icons?.html('list')||''}</button>
                            <button class="action-btn delete-template-btn" data-id="${safeId}" style="color:var(--team-red)">${SVG_TRASH}</button>
                        </div>
                    </div>
                    <div id="detail-${safeId}" style="display:none; padding:12px; background:#1a1a1a; border-top:1px solid #333; font-size:13px; color:#bbb;">
                        <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap:8px;">
                            ${pairs}
                        </div>
                    </div>
                </div>`;
            }).join('');

            // ผูกเหตุการณ์ปุ่มต่างๆ
            listArea.querySelectorAll('.view-detail-btn').forEach(btn => {
                btn.onclick = () => {
                    const detailDiv = document.getElementById(`detail-${btn.dataset.id}`);
                    detailDiv.style.display = detailDiv.style.display === 'none' ? 'block' : 'none';
                };
            });

            listArea.querySelectorAll('.copy-template-btn').forEach(btn => {
                btn.onclick = () => {
                    const t = dbTemplates.find(x => x.id === btn.dataset.id);
                    if (t) copyToEditForm(t);
                };
            });

            listArea.querySelectorAll('.delete-template-btn').forEach(btn => {
                btn.onclick = async () => {
                    if (canManage()&&!fixtureChanges&&confirm('คุณแน่ใจหรือไม่ว่าต้องการลบ Template นี้?')) {
                        fixtureChanges++;
                        try{
                        const { error } = await db.from('match_templates').delete().eq('id', btn.dataset.id);
                        if (!error) {
                            showToast('ลบสำเร็จ');
                            await fetchTemplates();
                            renderTemplateList(teamCount);
                            updateTemplateSelector();
                        }
                        if(error)throw error;
                        }catch(error){showToast('ลบรูปแบบตารางไม่สำเร็จ: '+error.message);}finally{fixtureChanges--;}
                    }
                };
            });
        }
function copyToEditForm(template) {
            // 1. ใส่ชื่อเดิมต่อท้ายด้วย (Copy)
            document.getElementById('new-template-name').value = template.name + " (Copy)";
            
            // 2. ล้างรายการคู่แข่งเดิมในฟอร์มออก
            const container = document.getElementById('match-input-list');
            container.innerHTML = '';
            
            // 3. วนลูปเอาคู่แข่งจาก Template มาเพิ่มเป็นแถว
            template.data.forEach(match => {
                addMatchInputRow(match.home, match.away);
            });
            
            showToast('คัดลอกข้อมูลลงฟอร์มแล้ว');
            
            // เลื่อนลงไปที่ฟอร์มด้านล่างให้เห็นชัดๆ
            document.getElementById('new-template-name').scrollIntoView({ behavior: 'smooth' });
        }

let openerFormDate = '';
function refreshOpenerDropdowns(forceT1 = null, forceT2 = null) {
    const activeTeams = Array.from(document.querySelectorAll('.team-switch:checked')).map(sw => sw.dataset.teamSlug);
    const s1 = document.getElementById('lock-team-1');
    const s2 = document.getElementById('lock-team-2');
    const previewCard = document.getElementById('schedule-preview-card');
    if (!s1 || !s2) return;

    if (activeTeams.length < 2) {
        if (previewCard) previewCard.style.display = 'none';
        s1.innerHTML = '';
        s2.innerHTML = '';
        return;
    }

    const date = document.getElementById('match-date')?.value || currentDateKey;
    const sameDate = openerFormDate === date;
    openerFormDate = date;
    const oldVal1 = sameDate ? s1.value : '';
    const oldVal2 = sameDate ? s2.value : '';
    const optionsHtml = activeTeams.map(slug => {
        const team = TEAMS.find(t => t.slug === slug);
        return `<option value="${slug}">${team ? team.name : slug}</option>`;
    }).join('');
    s1.innerHTML = '<option value="">รอสุ่ม / เลือกทีม</option>' + optionsHtml;
    s2.innerHTML = '<option value="">รอสุ่ม / เลือกทีม</option>' + optionsHtml;

    if (forceT1 && activeTeams.includes(forceT1)) s1.value = forceT1;
    else if (activeTeams.includes(oldVal1)) s1.value = oldVal1;
    else s1.value = '';

    if (forceT2 && activeTeams.includes(forceT2) && forceT2 !== s1.value) s2.value = forceT2;
    else if (activeTeams.includes(oldVal2) && oldVal2 !== s1.value) s2.value = oldVal2;
    else s2.value = '';

    renderSchedulePreview(false);
}

function getFinalShuffledOrder() {
    const allSelected = Array.from(document.querySelectorAll('.team-switch:checked')).map(sw => sw.dataset.teamSlug);
    const s1 = document.getElementById('lock-team-1');
    const s2 = document.getElementById('lock-team-2');
    const t1 = s1?.value;
    const t2 = s2?.value;
    const finalOrder = buildTeamOrderFromOpener(allSelected, t1, t2);
    if (!finalOrder) {
        alert('กรุณาเลือกทีมเปิดสนามให้ครบ 2 ทีม (ไม่ซ้ำกัน)');
        return null;
    }
    return finalOrder;
}

document.getElementById('forgot-password-link').onclick = async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    if (!email) {
        alert('กรุณากรอกอีเมลในช่องด้านบนก่อนกดลืมรหัสผ่าน');
        return;
    }

    return runAuthAction('login-form','กำลังส่งลิงก์…',async()=>{
    const { error } = await db.auth.resetPasswordForEmail(email, {
        redirectTo: 'https://puimanagerfootball.github.io/TK7/',
    });

    if (error) {
        alert(formatAuthError(error, 'ส่งลิงก์รีเซ็ตรหัสไม่สำเร็จ'));
    } else {
        alert('ถ้ามีบัญชีนี้ ระบบจะส่งลิงก์ไปที่อีเมล\n\nขั้นตอนถัดไป:\n1) เปิดอีเมล แล้วคลิกลิงก์\n2) เว็บจะเปิดพร้อมฟอร์ม "ตั้งรหัสผ่านใหม่"\n3) กรอกรหัสใหม่ → กดบันทึก → ล็อกอินใหม่\n\n(เช็ค Junk Mail ด้วย / โควต้าเมล ~2 ฉบับต่อชม.)');
        loginModal.style.display = 'none';
    }
    });
};

