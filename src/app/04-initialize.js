        async function initializeApp() {
            loginBtn.addEventListener('click', () => { setAuthModalTab('login'); loginModal.style.display = 'block'; });
            logoutBtn.addEventListener('click', handleLogout);
            const claimBtn = document.getElementById('claim-superadmin-btn');
            if (claimBtn) claimBtn.addEventListener('click', claimSuperadmin);
            const resetClose = document.querySelector('#reset-password-modal .close-modal-btn');
            if (resetClose) {
                resetClose.addEventListener('click', () => {
                    pendingPasswordRecovery = false;
                    document.getElementById('reset-password-modal').style.display = 'none';
                    clearAuthRedirectParamsFromUrl();
                });
            }
            document.getElementById('login-form').addEventListener('submit', handleLogin);
            document.getElementById('signup-form').addEventListener('submit', handleSignup);
            document.getElementById('auth-tab-login').addEventListener('click', () => setAuthModalTab('login'));
            document.getElementById('auth-tab-signup').addEventListener('click', () => setAuthModalTab('signup'));
            document.getElementById('members-btn').addEventListener('click', openMembersModal);
            document.getElementById('help-btn').addEventListener('click', () => {
                document.getElementById('help-modal').style.display = 'block';
            });
            document.getElementById('share-help-btn').addEventListener('click', shareHelpInfographic);
            document.querySelector('#help-modal .close-modal-btn').addEventListener('click', () => {
                document.getElementById('help-modal').style.display = 'none';
            });
            
            document.getElementById('export-schedule-btn').addEventListener('click', (e) => handleExport('schedule-container', `TK7-Schedule-${currentDateKey}.png`, e.currentTarget));
            document.getElementById('export-scores-btn').addEventListener('click', (e) => handleExport('scores-container', `TK7-Scores-${currentDateKey}.png`, e.currentTarget));
            document.getElementById('export-leaderboard-btn').addEventListener('click', (e) => handleExport('leaderboard-container', `TK7-Leaderboard-${currentDateKey}.png`, e.currentTarget));
            document.getElementById('share-lineup-btn').addEventListener('click', shareCurrentLineup);
            globalThis.TK7SpeedDial?.mount(document.getElementById('lineup-share-menu'),'แชร์');
            const lineupShareTrigger=document.querySelector('#lineup-share-menu > .speed-dial-trigger');
            if(lineupShareTrigger){
                lineupShareTrigger.classList.add('export-btn','line-share-btn');
                lineupShareTrigger.setAttribute('aria-label','แชร์ LINE');
                lineupShareTrigger.querySelector('.speed-dial-caption').textContent='แชร์ LINE';
                const lineLogo=document.querySelector('#export-schedule-btn .line-icon');
                if(lineLogo)lineupShareTrigger.prepend(lineLogo.cloneNode(true));
            }

            // ตั้งค่าปุ่มสำหรับ Template
            document.getElementById('manage-templates-btn').onclick = openTemplateManager;
            document.getElementById('add-match-row-btn').onclick = addMatchInputRow;
            document.getElementById('save-template-btn').onclick = saveTemplate;
            document.querySelector('#template-manager-modal .close-modal-btn').onclick = () => {
                document.getElementById('template-manager-modal').style.display = 'none';
            };

            setupNavigation();
            window.matchMedia('(min-width: 1024px)').addEventListener('change', () => {
                for (const id of ['schedule-container','scores-container']) {
                    applyColumnMajorGrid(document.getElementById(id));
                }
            });
            document.querySelector('#login-modal .close-modal-btn').addEventListener('click', () => loginModal.style.display = 'none');
            document.querySelector('#members-modal .close-modal-btn').addEventListener('click', () => membersModal.style.display = 'none');
            window.addEventListener('click', (event) => {
                if (event.target == loginModal || event.target == membersModal) {
                    event.target.style.display = "none";
                }
            });
            contentContainer.addEventListener('click', handleMainClick);
            contentContainer.addEventListener('change', event => {
                if (event.target.matches('.score-input')) updateScoreFromInput(event.target);
            });
            contentContainer.addEventListener('input', event => {
                if(event.target.matches('.score-input')&&(/^\d+$/.test(event.target.value)||event.target.value===''))
                    updateScoreFromInput(event.target);
            });
            
            // ลิงก์รีเซ็ตรหัสหมดอายุ/ใช้แล้ว → แจ้งชัด ๆ แทนการเงียบ
            if (handleAuthRedirectError()) {
                // ไม่เปิดฟอร์มตั้งรหัส
            } else if (isPasswordRecoveryRedirect() || pendingPasswordRecovery) {
                openResetPasswordModal();
            }

            const { data: { session } } = await db.auth.getSession();
            currentUser = session ? session.user : null;
            if (!getAuthRedirectError() && (isPasswordRecoveryRedirect() || pendingPasswordRecovery)) {
                openResetPasswordModal();
            }
            await refreshUserAccess();
            await initializeVenues();
            if(new URLSearchParams(location.search).get('account')==='1'){
                if(currentUser){location.replace('account.html');return;}
                setAuthModalTab('login');loginModal.style.display='block';
            }
            await loadInitialData();

            // Return before querying the database: Auth holds a session lock here.
            let authRefreshSequence = 0;
            db.auth.onAuthStateChange((event, session) => {
                const sequence = ++authRefreshSequence;
                if (event === 'PASSWORD_RECOVERY') {
                    if(currentUser?.id!==session?.user?.id){scoreWriter.discard();scoreEdits.clear();activeScoreRecoveries.clear();}
                    currentUser = session ? session.user : null;
                    openResetPasswordModal();
                    return;
                }
                const prevId = currentUser?.id || null;
                currentUser = session ? session.user : null;
                const nextId = currentUser?.id || null;
                if (prevId !== nextId) { scoreWriter.discard();scoreEdits.clear();activeScoreRecoveries.clear();userProfile = null;currentVenue={...currentVenue,canManage:false,canConfigure:false};refreshAuthUI(); }
                setTimeout(async () => {
                    if (sequence !== authRefreshSequence) return;
                    try {
                        if (prevId !== nextId) {
                            if (currentUser && !pendingPasswordRecovery) loginModal.style.display = 'none';
                            await refreshUserAccess();
                            if(currentUser&&new URLSearchParams(location.search).get('account')==='1'){location.replace('account.html');return;}
                            if(sequence===authRefreshSequence)await initializeVenues();
                            if (sequence === authRefreshSequence) await loadInitialData();
                        } else if (currentUser) {
                            await refreshUserAccess();
                        }
                    } catch { showToast('ตรวจสถานะเข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่'); }
                }, 0);
            });
            listenToRealtimeChanges();
            document.getElementById('retry-score-save-btn').onclick = () => flushScoreSave();
            window.addEventListener('beforeunload', event => {
                if (scoreWriter.hasPending() || scoreEdits.size) { event.preventDefault(); event.returnValue = ''; }
            });
            window.addEventListener('pagehide', () => { flushScoreSave(); });
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') flushScoreSave();
            });
        }

