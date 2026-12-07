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

        let authActionFlight=null,logoutFlight=null;
        function runAuthAction(formId,label,work){
            if(authActionFlight)return authActionFlight;
            const form=document.getElementById(formId),button=form.querySelector('[type="submit"]'),content=[...button.childNodes];
            const controls=[...document.querySelectorAll('#login-form input,#login-form button,#signup-form input,#signup-form button,#reset-password-form input,#reset-password-form button,#auth-tab-login,#auth-tab-signup')],disabled=controls.map(node=>node.disabled);
            form.setAttribute('aria-busy','true');controls.forEach(node=>node.disabled=true);button.replaceChildren(label);
            authActionFlight=Promise.resolve().then(work).catch(error=>alert(formatAuthError(error,'เชื่อมต่อระบบบัญชีไม่สำเร็จ กรุณาลองใหม่'))).finally(()=>{form.removeAttribute('aria-busy');button.replaceChildren(...content);controls.forEach((node,i)=>node.disabled=disabled[i]);authActionFlight=null;});
            return authActionFlight;
        }
        function handleLogin(e){
            e.preventDefault();if(authActionFlight)return authActionFlight;
            const email=document.getElementById('login-email').value.trim(),password=document.getElementById('login-password').value;
            return runAuthAction('login-form','กำลังเข้าสู่ระบบ…',async()=>{
                const {data,error}=await db.auth.signInWithPassword({email,password});
                if(error){alert(formatAuthError(error,'เข้าสู่ระบบไม่สำเร็จ'));return;}
                if(data?.session&&currentUser?.id===data.session.user.id){loginModal.style.display='none';document.getElementById('login-password').value='';}
            });
        }

        async function handleSignup(e) {
            e.preventDefault();
            const displayName = sanitizeDisplayName(document.getElementById('signup-name').value);
            const email = document.getElementById('signup-email').value.trim();
            const password = document.getElementById('signup-password').value;
            if (password.length < 15) return alert('กรุณาใช้รหัสผ่านอย่างน้อย 15 ตัวอักษร หรือวลีผ่านที่จำได้');
            if (!displayName) { alert('กรุณากรอกชื่อที่แสดง'); return; }
            return runAuthAction('signup-form','กำลังสมัครสมาชิก…',async()=>{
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
            });
        }

        function handleLogout(){if(logoutFlight)return logoutFlight;const disabled=logoutBtn.disabled;logoutBtn.disabled=true;logoutFlight=performLogout().catch(error=>alert(formatAuthError(error,'ออกจากระบบไม่สำเร็จ'))).finally(()=>{logoutBtn.disabled=disabled;logoutFlight=null;});return logoutFlight;}
        async function performLogout() {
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

