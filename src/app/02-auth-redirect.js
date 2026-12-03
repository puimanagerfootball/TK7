// --- SECTION: AUTH ---
        function openResetPasswordModal() {
            pendingPasswordRecovery = true;
            const modal = document.getElementById('reset-password-modal');
            if (modal) modal.style.display = 'block';
            const login = document.getElementById('login-modal');
            if (login) login.style.display = 'none';
            // ล้าง token ใน URL หลัง session ถูก detect แล้ว
            setTimeout(() => clearAuthRedirectParamsFromUrl(), 0);
            setTimeout(() => {
                const input = document.getElementById('new-password');
                if (input) input.focus();
            }, 100);
        }

        function isPasswordRecoveryRedirect() {
            const hash = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
            const query = new URLSearchParams(window.location.search || '');
            return hash.get('type') === 'recovery' || query.get('type') === 'recovery';
        }

        function getAuthRedirectError() {
            const hash = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
            const query = new URLSearchParams(window.location.search || '');
            const error = query.get('error') || hash.get('error');
            const code = query.get('error_code') || hash.get('error_code');
            const description = query.get('error_description') || hash.get('error_description');
            if (!error && !code) return null;
            return {
                error,
                code,
                // URLSearchParams already decodes percent escapes and plus signs.
                description: description || ''
            };
        }

        function clearAuthRedirectParamsFromUrl() {
            if (!window.history.replaceState) return;
            const cleanPath = window.location.pathname || '/TK7/';
            window.history.replaceState(null, '', cleanPath);
        }

        function handleAuthRedirectError() {
            const authErr = getAuthRedirectError();
            if (!authErr) return false;
            clearAuthRedirectParamsFromUrl();

            const code = (authErr.code || '').toLowerCase();
            const desc = (authErr.description || '').toLowerCase();
            let message = 'ลิงก์จากอีเมลใช้ไม่ได้\n\n';
            if (code === 'otp_expired' || desc.includes('expired') || desc.includes('invalid')) {
                message += 'สาเหตุ: ลิงก์หมดอายุ หรือถูกใช้ไปแล้ว (ใช้ได้ครั้งเดียว)\n\n'
                    + 'ทำต่อแบบนี้:\n'
                    + '1) กด "เข้าสู่ระบบ" → "ลืมรหัสผ่าน?"\n'
                    + '2) รอเมลใหม่ (อย่ากดลิงก์เก่า)\n'
                    + '3) คลิกลิงก์ใหม่ทันที\n\n'
                    + 'หมายเหตุ: บางแอปเมลเปิดลิงก์ล่วงหน้า ทำให้ลิงก์หมดอายุก่อนคุณกด';
            } else {
                message += (authErr.description || authErr.error || 'เกิดข้อผิดพลาด');
            }
            alert(message);
            return true;
        }

        // onAuthStateChange ลงทะเบียนครั้งเดียวใน initializeApp (กันซ้ำ)

        const SVG_TRASH = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M6.5 1h3a.5.5 0 0 1 .5.5v1H6v-1a.5.5 0 0 1 .5-.5M11 2.5v-1A1.5 1.5 0 0 0 9.5 0h-3A1.5 1.5 0 0 0 5 1.5v1H1.5a.5.5 0 0 0 0 1h.538l.853 10.66A2 2 0 0 0 4.885 16h6.23a2 2 0 0 0 1.994-1.84l.853-10.66h.538a.5.5 0 0 0 0-1zm1.958 1-.846 10.58a1 1 0 0 1-.997.92h-6.23a1 1 0 0 1-.997-.92L3.042 3.5zm-7.487 1a.5.5 0 0 1 .528.47l.5 8.5a.5.5 0 0 1-.998.06L5 5.03a.5.5 0 0 1 .47-.53Zm5.058 0a.5.5 0 0 1 .47.53l-.5 8.5a.5.5 0 1 1-.998-.06l.5-8.5a.5.5 0 0 1 .528-.47M8 4.5a.5.5 0 0 1 .5.5v8.5a.5.5 0 0 1-1 0V5a.5.5 0 0 1 .5-.5"/></svg>`;
        const SVG_MOVE_TOP = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M7.646 2.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1-.708.708L8 3.707 2.354 9.354a.5.5 0 1 1-.708-.708z"/><path d="M7.646 6.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1-.708.708L8 7.707l-5.646 5.647a.5.5 0 0 1-.708-.708z"/></svg>`;
        const TEAMS = [ { name: 'ทีมเขียว', slug: 'green' }, { name: 'ทีมแดง', slug: 'red' }, { name: 'ทีมขาว', slug: 'white' }, { name: 'ทีมฟ้า', slug: 'blue' }, { name: 'ทีมดำ', slug: 'black' }, { name: 'ทีมเหลือง', slug: 'yellow' }, { name: 'ทีมชมพู', slug: 'pink' }, { name: 'ทีมส้ม', slug: 'orange' }, { name: 'ทีมน้ำเงิน', slug: 'navy' }, { name: 'ทีมม่วง', slug: 'purple' } ];
        
        const teamOrderMap = new Map(TEAMS.map((team, index) => [team.slug, index]));
        
