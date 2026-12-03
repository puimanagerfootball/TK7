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
                alert('สมัครสำเร็จ! กรุณายืนยันอีเมลก่อน แล้วเข้าสู่ระบบเพื่อเปิด “สนามของฉัน”\n\nหากไม่ได้รับอีเมล ให้ตรวจโฟลเดอร์สแปมหรือติดต่อผู้ดูแล');
                setAuthModalTab('login');
                document.getElementById('login-email').value = email;
                document.getElementById('signup-form').reset();
                return;
            }
            showToast('สมัครสำเร็จ — เปิดสนามของฉันเพื่อเริ่มใช้งาน');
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

