        function formatAuthError(error, fallback) {
            const msg = (error && error.message) ? error.message : '';
            const lower = msg.toLowerCase();
            if (lower.includes('rate limit') || lower.includes('email rate limit')) {
                return 'ส่งอีเมลเกินโควต้าหรือถี่เกินไป กรุณารอสักครู่แล้วลองใหม่\n\n'
                    + 'หากยังไม่สำเร็จ ให้ผู้ดูแลตรวจ Auth rate limits และ SMTP โดยคงการยืนยันอีเมลไว้\n\n'
                    + 'รายละเอียด: ' + msg;
            }
            return (fallback || 'เกิดข้อผิดพลาด') + ': ' + msg;
        }

        async function handleLogin(e) {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            const { error } = await db.auth.signInWithPassword({ email, password });
            if (error) alert(formatAuthError(error, 'เข้าสู่ระบบไม่สำเร็จ'));
        }

        async function handleSignup(e) {
            e.preventDefault();
            const displayName = sanitizeDisplayName(document.getElementById('signup-name').value);
            const email = document.getElementById('signup-email').value.trim();
            const password = document.getElementById('signup-password').value;
            if (password.length < 15) return alert('กรุณาใช้รหัสผ่านอย่างน้อย 15 ตัวอักษร หรือวลีผ่านที่จำได้');
            if (!displayName) { alert('กรุณากรอกชื่อที่แสดง'); return; }
            const { data, error } = await db.auth.signUp({
                email,
                password,
                options: { data: { display_name: displayName } }
            });
            if (error) { alert(formatAuthError(error, 'สมัครไม่สำเร็จ')); return; }
            if (data.user && !data.session) {
                alert('สมัครสำเร็จ! กรุณายืนยันอีเมลก่อน แล้วค่อยเข้าสู่ระบบ (รอ Superadmin อนุมัติหลังล็อกอิน)\n\nหากไม่ได้รับอีเมล ให้ตรวจโฟลเดอร์สแปมหรือติดต่อผู้ดูแล');
                setAuthModalTab('login');
                document.getElementById('login-email').value = email;
                document.getElementById('signup-form').reset();
                return;
            }
            showToast('สมัครสำเร็จ — รอ Superadmin อนุมัติ');
            loginModal.style.display = 'none';
            document.getElementById('signup-form').reset();
        }

        async function handleLogout() {
            if (!await flushScoreSave() || scoreEdits.size) {
                if (!confirm('คะแนนยังไม่บันทึก ต้องการออกจากระบบและยกเลิกคะแนนที่แก้ในเครื่องหรือไม่?')) return;
                scoreRecoveryStore.clearUser(currentUser?.id);
                scoreWriter.discard();
                scoreEdits.clear();
                showScoreSaveStatus('');
            }
            const { error } = await db.auth.signOut();
            if (error) { alert('ออกจากระบบไม่สำเร็จ: ' + error.message); return; }
            userProfile = null;
            hasSuperadmin = false;
            document.getElementById('login-form').reset();
            document.getElementById('signup-form').reset();
            refreshAuthUI();
        }

        async function openMembersModal() {
            if (!isSuperAdmin()) return;
            await renderMembersList();
            membersModal.style.display = 'block';
        }

        async function renderMembersList() {
            const list = document.getElementById('members-list');
            list.innerHTML = '<p style="text-align:center;color:var(--text-muted);">กำลังโหลด...</p>';
            const { data, error } = await db.from('profiles').select('*').order('created_at', { ascending: true });
            if (error) {
                list.textContent = '';
                const errP = document.createElement('p');
                errP.style.cssText = 'color:var(--team-red);text-align:center;';
                errP.textContent = 'โหลดไม่สำเร็จ: ' + (error.message || '');
                list.appendChild(errP);
                return;
            }
            if (!data || data.length === 0) {
                list.innerHTML = '<p style="text-align:center;color:var(--text-muted);">ยังไม่มีสมาชิก</p>';
                return;
            }
            const pendingCount=data.filter(p=>p.status!=='approved'&&p.status!=='rejected').length;
            const ordered=[...data].sort((a,b)=>({pending:0,approved:1,rejected:2}[a.status]??0)-({pending:0,approved:1,rejected:2}[b.status]??0));
            list.innerHTML = '<div class="member-summary"><span>สมาชิก '+data.length+' คน</span><span>รออนุมัติ '+pendingCount+' คน</span></div>'+ordered.map(p => {
                const statusLabel = p.status === 'approved' ? 'อนุมัติแล้ว' : (p.status === 'rejected' ? 'ปฏิเสธ' : 'รออนุมัติ');
                const roleLabel = p.role === 'superadmin' ? 'Superadmin' : 'Admin';
                const isSelf = currentUser && p.id === currentUser.id;
                const safeName = escapeHtml(p.display_name || '-');
                const safeEmail = escapeHtml(p.email || '');
                const safeId = escapeHtml(p.id);
                let actions = '';
                if (p.role !== 'superadmin') {
                    if (p.status !== 'approved') {
                        actions += `<button type="button" class="export-btn member-approve-btn" data-id="${safeId}" ><span data-tk7-icon="check" aria-hidden="true"></span> อนุมัติ</button>`;
                    }
                    if (p.status !== 'rejected') {
                        actions += `<button type="button" class="export-btn member-reject-btn" data-id="${safeId}" ><span data-tk7-icon="close" aria-hidden="true"></span> ปฏิเสธ</button>`;
                    }
                    if (p.status === 'approved') {
                        actions += `<button type="button" class="export-btn member-pending-btn" data-id="${safeId}"><span data-tk7-icon="lock" aria-hidden="true"></span> พักสิทธิ์</button>`;
                    }
                }
                const statusClass=['approved','rejected'].includes(p.status)?p.status:'pending';
                return `<article class="member-card">
                    <div class="member-identity"><div class="member-name">${safeName} ${isSelf ? '<small>คุณ</small>' : ''}</div><div class="member-email">${safeEmail}</div></div>
                    <div class="member-badges"><span class="member-role">${roleLabel}</span><span class="member-status ${statusClass}">${statusLabel}</span></div>
                    ${actions ? '<div class="member-actions">'+actions+'</div>' : ''}
                </article>`;
            }).join('');

            list.querySelectorAll('.member-approve-btn').forEach(btn => btn.onclick = () => updateMemberStatus(btn.dataset.id, 'approved'));
            list.querySelectorAll('.member-reject-btn').forEach(btn => btn.onclick = () => updateMemberStatus(btn.dataset.id, 'rejected'));
            list.querySelectorAll('.member-pending-btn').forEach(btn => btn.onclick = () => updateMemberStatus(btn.dataset.id, 'pending'));
        }

        async function updateMemberStatus(memberId, status) {
            if (!isSuperAdmin()) return;
            const payload = {
                status,
                approved_at: status === 'approved' ? new Date().toISOString() : null,
                approved_by: status === 'approved' ? currentUser.id : null
            };
            const { error } = await db.from('profiles').update(payload).eq('id', memberId);
            if (error) { alert('อัปเดตไม่สำเร็จ: ' + error.message); return; }
            showToast(status === 'approved' ? 'อนุมัติแล้ว' : (status === 'rejected' ? 'ปฏิเสธแล้ว' : 'พักสิทธิ์แล้ว'));
            await renderMembersList();
        }

