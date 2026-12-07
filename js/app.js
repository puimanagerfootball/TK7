/* Generated from src/app/. Edit source sections, then run node scripts/build-browser.mjs. */
/* TK7 app logic (Ver 7.4.2) */
    document.addEventListener('DOMContentLoaded', () => {
// Source: src/app/00-worker-recovery.js
    if ('serviceWorker' in navigator) {
        globalThis.TK7BrowserSafety.retireOwnWorker(navigator.serviceWorker, document.baseURI).then(function(removed) {
            if(removed) {
                console.log('ล้างระบบเก่าสำเร็จ กำลังโหลดเวอร์ชันใหม่...');
                location.reload(true);
            }
        });
    }

// Source: src/app/01-config.js
// --- SECTION: CONFIG ---
        const SUPABASE_URL = 'https://rwsyiiulfbolymxppvmy.supabase.co';
        const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ3c3lpaXVsZmJvbHlteHBwdm15Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMjAzMDQsImV4cCI6MjA4ODU5NjMwNH0.3CUw-Bjq_wzzCp6YSl3lThr8f0tWXLHVYnaVL8l1TVs';

        const { createClient } = supabase;
        let currentUser = null, userProfile = null, hasSuperadmin = false, pendingPasswordRecovery = false;

        // implicit = คลิกลิงก์รีเซ็ตรหัสจากอีเมลแล้วตั้งรหัสได้แม้คนละเครื่อง/เบราว์เซอร์
        let currentVenue={...window.TK7Venue.legacy},venueEpoch=0,venueReady=false,fixtureChanges=0;
        const baseDb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
                flowType: 'implicit'
            }
        });
        const db=window.TK7Venue.scopedDb(baseDb,()=>currentVenue.id);
        window.TK7GetVenue=()=>currentVenue;
        window.TK7GetShareScope=()=>({user:currentUser?.id||null,venue:currentVenue.id});

// Source: src/app/02-auth-redirect.js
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

// Source: src/app/03-state.js
        function todayDateKey() {
            const d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        function datePreference(kind, date) {
            const key = 'tk7.match-date.' + kind + (currentVenue.id==='tk7'?'':'.'+currentVenue.id);
            try {
                if (date !== undefined) sessionStorage.setItem(key, date);
                const saved = sessionStorage.getItem(key);
                return /^\d{4}-\d{2}-\d{2}$/.test(saved) ? saved : '';
            } catch { return ''; }
        }
        let appData = {}, activePage = 'page-schedule', currentDateKey = todayDateKey(), isInitialSetupDone = false;
        let setupDateChosen = false;
        let lastScrollPosition = 0, shouldRestoreScroll = false;
        const contentContainer = document.getElementById('content');
        const pages = document.querySelectorAll('.page'), navButtons = document.querySelectorAll('.nav-btn'), loginBtn = document.getElementById('login-btn'), logoutBtn = document.getElementById('logout-btn'), userInfo = document.getElementById('user-info'), loginModal = document.getElementById('login-modal');
        let dbTemplates = [];

        function canManage() {
            if(!venueReady)return false;
            if (pendingPasswordRecovery) return false;
            return !!(currentUser && userProfile && userProfile.id === currentUser.id && userProfile.status !== 'rejected' && currentVenue.canManage);
        }
        function isSuperAdmin() {
            return !!(currentUser && userProfile?.id === currentUser.id && userProfile.status === 'approved' && userProfile.role === 'superadmin');
        }
        function canConfigureVenue(){return !!(!pendingPasswordRecovery&&currentUser&&userProfile?.id===currentUser.id&&userProfile.status!=='rejected'&&(isSuperAdmin()||currentVenue.canConfigure));}
        function escapeHtml(value) {
            return String(value ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
        function sanitizeDisplayName(value) {
            return String(value ?? '').replace(/[<>]/g, '').trim().slice(0, 40);
        } 

        // Mapping ชื่อสีและ Emoji สำหรับลงทะเบียน
        const TEAM_SHIRT_INFO = {
            green: { label: 'Green Shirt (สีเขียว)' },
            red: { label: 'Red Shirt (สีแดง)' },
            white: { label: 'White Shirt (สีขาว)' },
            blue: { label: 'Blue Shirt (สีน้ำเงิน)' },
            black: { label: 'Black Shirt (สีดำ)' },
            yellow: { label: 'Yellow Shirt (สีเหลือง)' },
            pink: { label: 'Pink Shirt (สีชมพู)' },
            orange: { label: 'Orange Shirt (สีส้ม)' },
            navy: { label: 'Navy Shirt (สีน้ำเงินเข้ม)' },
            purple: { label: 'Purple Shirt (สีม่วง)' }
        };

        // แผน 7 คน (x/y เป็น % บนสนาม — บน = รุก, ล่าง = เซฟ)
        const FORMATIONS = [
            {
                id: '2-3-1',
                name: '2-3-1',
                slots: [
                    { id: 'GK', label: 'GK', x: 50, y: 90 },
                    { id: 'LB', label: 'LB', x: 28, y: 70 },
                    { id: 'RB', label: 'RB', x: 72, y: 70 },
                    { id: 'LM', label: 'LM', x: 22, y: 48 },
                    { id: 'CM', label: 'CM', x: 50, y: 50 },
                    { id: 'RM', label: 'RM', x: 78, y: 48 },
                    { id: 'ST', label: 'ST', x: 50, y: 22 }
                ]
            },
            {
                id: '3-2-1',
                name: '3-2-1',
                slots: [
                    { id: 'GK', label: 'GK', x: 50, y: 90 },
                    { id: 'LB', label: 'LB', x: 22, y: 70 },
                    { id: 'CB', label: 'CB', x: 50, y: 72 },
                    { id: 'RB', label: 'RB', x: 78, y: 70 },
                    { id: 'LM', label: 'LM', x: 32, y: 45 },
                    { id: 'RM', label: 'RM', x: 68, y: 45 },
                    { id: 'ST', label: 'ST', x: 50, y: 20 }
                ]
            },
            {
                id: '2-2-2',
                name: '2-2-2',
                slots: [
                    { id: 'GK', label: 'GK', x: 50, y: 90 },
                    { id: 'LB', label: 'LB', x: 30, y: 70 },
                    { id: 'RB', label: 'RB', x: 70, y: 70 },
                    { id: 'CM', label: 'CM', x: 38, y: 48 },
                    { id: 'AM', label: 'AM', x: 62, y: 48 },
                    { id: 'LW', label: 'LW', x: 28, y: 22 },
                    { id: 'RW', label: 'RW', x: 72, y: 22 }
                ]
            },
            {
                id: '3-1-2',
                name: '3-1-2',
                slots: [
                    { id: 'GK', label: 'GK', x: 50, y: 90 },
                    { id: 'LB', label: 'LB', x: 22, y: 70 },
                    { id: 'CB', label: 'CB', x: 50, y: 72 },
                    { id: 'RB', label: 'RB', x: 78, y: 70 },
                    { id: 'CM', label: 'CM', x: 50, y: 48 },
                    { id: 'ST1', label: 'ST', x: 35, y: 22 },
                    { id: 'ST2', label: 'ST', x: 65, y: 22 }
                ]
            },
            {
                id: '2-1-3',
                name: '2-1-3',
                slots: [
                    { id: 'GK', label: 'GK', x: 50, y: 90 },
                    { id: 'LB', label: 'LB', x: 30, y: 70 },
                    { id: 'RB', label: 'RB', x: 70, y: 70 },
                    { id: 'CDM', label: 'CDM', x: 50, y: 55 },
                    { id: 'LW', label: 'LW', x: 22, y: 28 },
                    { id: 'ST', label: 'ST', x: 50, y: 20 },
                    { id: 'RW', label: 'RW', x: 78, y: 28 }
                ]
            }
        ];

        let lineupTeamSlug = 'green';
        let lineupFormationId = '2-3-1';
        let lineupNames = {};
        let lineupActiveSlotId = null;
        // จำคร่าว ๆ ระหว่างเปิดหน้าไว้เท่านั้น (ไม่เซฟ DB)
        let lineupDrafts = {};

        /* สีหมาก hex ตรงทีม — ทาสีที่ .slot-dot-face / .slot-dot-lip (html2canvas อ่านได้ชัวร์) */
        const LINEUP_PITCH_BG = '#7cb342';
        const LINEUP_PIECE_STYLE = {
            /* ทีมเขียวใช้โทนเข้มกว่า emblem เล็กน้อย เพื่อตัดกับสนาม */
            green:  { bg: '#2e7d32', lip: '#1b5e20', fg: '#ffffff', border: '#ffffff' },
            red:    { bg: '#e53935', lip: '#9a1c1c', fg: '#ffffff', border: '#ffffff' },
            white:  { bg: '#f5f5f5', lip: '#8a8a8a', fg: '#222222', border: '#333333' },
            blue:   { bg: '#1e88e5', lip: '#0d47a1', fg: '#ffffff', border: '#ffffff' },
            black:  { bg: '#212121', lip: '#000000', fg: '#ffffff', border: '#ffffff' },
            yellow: { bg: '#fdd835', lip: '#c49000', fg: '#222222', border: '#333333' },
            pink:   { bg: '#ec407a', lip: '#ad1457', fg: '#ffffff', border: '#ffffff' },
            orange: { bg: '#fb8c00', lip: '#e65100', fg: '#ffffff', border: '#ffffff' },
            navy:   { bg: '#1a237e', lip: '#000051', fg: '#ffffff', border: '#ffffff' },
            purple: { bg: '#8e24aa', lip: '#4a148c', fg: '#ffffff', border: '#ffffff' }
        };

        function applyLineupPieceStyles(root, teamSlug = lineupTeamSlug) {
            if (!root) return;
            const s = LINEUP_PIECE_STYLE[teamSlug] || LINEUP_PIECE_STYLE.green;
            root.querySelectorAll('.slot-dot').forEach((dot) => {
                dot.style.background = 'transparent';
                dot.style.backgroundColor = 'transparent';
                dot.style.backgroundImage = 'none';
                dot.style.border = 'none';
                dot.style.boxShadow = 'none';
                let face = dot.querySelector('.slot-dot-face');
                let lip = dot.querySelector('.slot-dot-lip');
                if (!face) {
                    const label = (dot.textContent || '').trim();
                    dot.textContent = '';
                    lip = document.createElement('span');
                    lip.className = 'slot-dot-lip';
                    face = document.createElement('span');
                    face.className = 'slot-dot-face';
                    face.textContent = label;
                    dot.appendChild(lip);
                    dot.appendChild(face);
                }
                if (lip) {
                    lip.style.background = s.lip;
                    lip.style.backgroundColor = s.lip;
                    lip.style.backgroundImage = 'none';
                }
                face.style.background = s.bg;
                face.style.backgroundColor = s.bg;
                face.style.backgroundImage = 'none';
                face.style.color = s.fg;
                face.style.border = `2.5px solid ${s.border}`;
                face.style.boxShadow = 'none';
            });
            const pitchEl = root.classList?.contains('pitch') ? root : root.querySelector('.pitch');
            if (pitchEl) {
                pitchEl.style.background = LINEUP_PITCH_BG;
                pitchEl.style.backgroundColor = LINEUP_PITCH_BG;
                pitchEl.style.backgroundImage = 'none';
                pitchEl.style.boxShadow = 'none';
            }
        }
        
        function saveScrollPosition() { lastScrollPosition = contentContainer.scrollTop; }
        function restoreScrollPosition() { if (shouldRestoreScroll) { requestAnimationFrame(() => { contentContainer.scrollTop = lastScrollPosition; }); } shouldRestoreScroll = false; }

// Source: src/app/04-initialize.js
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
            document.getElementById('help-btn').addEventListener('click', () => {
                location.href='help.html';
            });
            
            document.getElementById('export-schedule-btn').addEventListener('click', (e) => handleExport('schedule-container', `TK7-Schedule-${currentDateKey}.png`, e.currentTarget));
            document.getElementById('export-scores-btn').addEventListener('click', (e) => handleExport('scores-container', `TK7-Scores-${currentDateKey}.png`, e.currentTarget));
            document.getElementById('export-leaderboard-btn').addEventListener('click', (e) => handleExport('leaderboard-container', `TK7-Leaderboard-${currentDateKey}.png`, e.currentTarget));
            document.getElementById('lineup-name-form').addEventListener('submit',saveLineupPlayerName);
            document.getElementById('lineup-name-cancel').addEventListener('click',closeLineupNameEditor);
            document.getElementById('lineup-name-dialog').addEventListener('close',finishLineupNameEdit);
            document.getElementById('lineup-name-dialog').addEventListener('click',event=>{if(event.target===event.currentTarget)closeLineupNameEditor();});
            document.addEventListener('tk7:venue-changed',closeLineupNameEditor);
            document.getElementById('share-lineup-btn').addEventListener('click', shareCurrentLineup);
            window.addEventListener('resize',queueLineupFit);
            window.visualViewport?.addEventListener('resize',queueLineupFit);
            if(window.ResizeObserver){const observer=new ResizeObserver(queueLineupFit);observer.observe(contentContainer);}
            document.getElementById('lineup-video').addEventListener('click',openLineupVideo);
            document.getElementById('lineup-tools-retry').addEventListener('click',ensureLineupTools);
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
            window.addEventListener('click', (event) => {
                if (event.target == loginModal) {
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
            await Promise.all([refreshUserAccess(),readVenues()]);
            await initializeVenues({catalogReady:true});
            if(new URLSearchParams(location.search).get('account')==='1'){
                if(currentUser){location.replace('account.html');return;}
                setAuthModalTab('login');loginModal.style.display='block';
            }
            await loadInitialData();

            // Return before querying the database: Auth holds a session lock here.
            let authRefreshSequence = 0;
            db.auth.onAuthStateChange((event, session) => {
                // Startup already loaded this identity before registering the listener.
                if(event==='INITIAL_SESSION'&&(session?.user?.id||null)===(currentUser?.id||null))return;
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
                            await Promise.all([refreshUserAccess({refreshVenues:false}),readVenues()]);
                            if(currentUser&&new URLSearchParams(location.search).get('account')==='1'){location.replace('account.html');return;}
                            if(sequence===authRefreshSequence)await initializeVenues({catalogReady:true});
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

// Source: src/app/05-account-access.js
        function setAuthModalTab(tab) {
            const isLogin = tab === 'login';
            document.getElementById('auth-tab-login').classList.toggle('active', isLogin);
            document.getElementById('auth-tab-signup').classList.toggle('active', !isLogin);
            document.getElementById('auth-tab-login').setAttribute('aria-pressed', String(isLogin));
            document.getElementById('auth-tab-signup').setAttribute('aria-pressed', String(!isLogin));
            document.getElementById('login-form').style.display = isLogin ? 'block' : 'none';
            document.getElementById('signup-form').style.display = isLogin ? 'none' : 'block';
            document.getElementById('forgot-password-wrap').style.display = isLogin ? 'block' : 'none';
            document.getElementById('auth-modal-title').replaceChildren(globalThis.TK7Icons?.node(isLogin?'lock':'edit')||'', isLogin?' เข้าสู่ระบบ':' สมัครสมาชิก');
        }

        let profileLoadSequence = 0;
        let profileAvatarIdentity=null;
        async function loadUserProfile() {
            const sequence = ++profileLoadSequence;
            const user = currentUser;
            userProfile = null;
            if (!user) return;
            const { data, error } = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
            if (sequence !== profileLoadSequence || currentUser?.id !== user.id) return;
            if (error) {
                console.error('profiles error:', error);
                if (error.code === '42P01' || (error.message || '').includes('profiles')) {
                    showToast('ยังไม่ได้รัน SQL ระบบสมาชิกใน Supabase');
                }
                return;
            }
            if (!data) {
                const { data: created, error: insertErr } = await db.from('profiles').insert({
                    id: user.id,
                    email: user.email,
                    display_name: sanitizeDisplayName(user.user_metadata?.display_name || (user.email || '').split('@')[0]),
                    role: 'admin',
                    status: 'pending'
                }).select('*').maybeSingle();
                if (sequence !== profileLoadSequence || currentUser?.id !== user.id) return;
                if (insertErr) console.error('create profile error:', insertErr);
                userProfile = created || null;
                return;
            }
            userProfile = data;
        }

        async function refreshSuperadminFlag() {
            if (isSuperAdmin()) { hasSuperadmin = true; return; }
            const { data, error } = await db.rpc('superadmin_exists');
            if (error) {
                console.error('superadmin_exists error:', error);
                hasSuperadmin = false;
                return;
            }
            hasSuperadmin = !!data;
        }

        async function refreshUserAccess({refreshVenues=true}={}) {
            await loadUserProfile();
            await refreshSuperadminFlag();
            if(venueReady&&refreshVenues){
                try{await readVenues();currentVenue=venueCatalog.find(v=>v.id===currentVenue.id)||{...currentVenue,canManage:false,canConfigure:false};}
                catch{currentVenue={...currentVenue,canManage:false,canConfigure:false};}
                renderVenueControls();
            }
            refreshAuthUI();
        }

        function refreshAuthUI() {
            const loggedIn = !!currentUser;
            if(profileAvatarIdentity!==(currentUser?.id||null)){const status=document.getElementById('profile-avatar-status');if(status)status.textContent='PNG / JPG / JPEG ไม่เกิน 5 MB';profileAvatarIdentity=currentUser?.id||null;}
            const manage = canManage();
            loginBtn.style.display = loggedIn ? 'none' : 'inline-block';
            logoutBtn.style.display = loggedIn ? 'inline-block' : 'none';
            userInfo.style.display = loggedIn ? 'inline-block' : 'none';
            const accountButton=document.getElementById('my-account-btn');if(accountButton)accountButton.hidden=!loggedIn||canConfigureVenue();
            document.querySelector('.nav-btn[data-page="page-setup"]').style.display = manage ? 'flex' : 'none';
            document.getElementById('delete-day-btn').style.display = manage ? 'inline-flex' : 'none';
            const pendingBanner = document.getElementById('pending-approval-banner');
            if (loggedIn && userProfile && userProfile.status === 'pending' && !manage) {
                pendingBanner.style.display = 'block';
                pendingBanner.replaceChildren('เริ่มต้นที่ ',Object.assign(document.createElement('a'),{href:'account.html',textContent:'สนามของฉัน'}),' เพื่อส่งคำขอเปิดพื้นที่ หรือรอเจ้าของสนามเพิ่มสิทธิ์แอดมิน');
            } else if (loggedIn && userProfile && userProfile.status === 'rejected') {
                pendingBanner.style.display = 'block';
                pendingBanner.textContent = 'บัญชีของคุณถูกปฏิเสธ — ติดต่อ Superadmin หากต้องการใช้งาน';
            } else {
                pendingBanner.style.display = 'none';
            }

            if (loggedIn && userProfile) {
                const roleLabel = userProfile.role === 'superadmin'
                    ? 'Superadmin'
                    : (manage ? (canConfigureVenue()?'เจ้าของสนาม':'แอดมินสนาม') : (userProfile.status === 'rejected' ? 'ถูกปฏิเสธ' : 'สมาชิก'));
                userInfo.textContent = `${userProfile.display_name || currentUser.email} (${roleLabel})`;
            } else if (loggedIn) {
                userInfo.textContent = `${currentUser.email}`;
            } else {
                userInfo.textContent = '';
            }

            const shortName=document.getElementById('account-short-name'),shortRole=document.getElementById('account-short-role'),avatar=document.getElementById('account-avatar'),trigger=document.getElementById('account-menu-trigger');
            const displayName=loggedIn?(userProfile?.display_name||currentUser.email?.split('@')[0]||'บัญชี'):'เข้าสู่ระบบ';
            const compactRole=loggedIn?(isSuperAdmin()?'ผู้ดูแล':canConfigureVenue()?'เจ้าของ':manage?'แอดมิน':'สมาชิก'):'';
            if(shortName)shortName.textContent=displayName;
            if(shortRole)shortRole.textContent=compactRole;
            if(avatar)avatar.textContent=loggedIn?Array.from(displayName)[0].toUpperCase():'👤';
            if(trigger){trigger.title=loggedIn?displayName+' · '+compactRole:'เข้าสู่ระบบ';trigger.setAttribute?.('aria-label',trigger.title+' · เปิดเมนูบัญชี');}

            const photo=document.getElementById('account-avatar-image'),avatarActions=document.getElementById('profile-avatar-actions'),removeAvatar=document.getElementById('profile-avatar-remove');
            const photoUrl=loggedIn?globalThis.TK7ProfileAvatar?.url(currentUser.id,userProfile?.avatar_path):null;
            if(avatarActions)avatarActions.hidden=!loggedIn||!userProfile;
            if(removeAvatar)removeAvatar.hidden=!photoUrl;
            if(photo){photo.hidden=!photoUrl;if(avatar)avatar.hidden=!!photoUrl;if(photoUrl){photo.src=photoUrl;photo.onerror=()=>{if(photo.src===photoUrl){photo.hidden=true;if(avatar)avatar.hidden=false;}};}else photo.removeAttribute?.('src');}

            if (!manage && activePage === 'page-setup') {
                activePage = 'page-schedule';
                pages.forEach(page => page.classList.remove('active'));
                document.getElementById('page-schedule').classList.add('active');
                navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.page === 'page-schedule'));
            }

            const claimBtn = document.getElementById('claim-superadmin-btn');
            if (claimBtn) {
                const showClaim = loggedIn && !hasSuperadmin && !!userProfile;
                claimBtn.style.display = showClaim ? 'inline-block' : 'none';
            }
            if (currentDateKey) renderAllPagesForDate(currentDateKey);
            const venueButton=document.getElementById('venue-manager-btn');if(venueButton)venueButton.hidden=!canConfigureVenue();
            const platformButton=document.getElementById('platform-admin-btn');if(platformButton)platformButton.hidden=!isSuperAdmin();
        }

        async function claimSuperadmin() {
            if (!currentUser) return;
            if (!confirm('ตั้งบัญชีนี้เป็น Superadmin คนแรกของระบบ?\n(ทำได้ครั้งเดียวเมื่อยังไม่มี Superadmin)')) return;
            const { data, error } = await db.rpc('claim_superadmin');
            if (error) {
                alert('ตั้ง Superadmin ไม่สำเร็จ: ' + (error.message || ''));
                return;
            }
            userProfile = data || userProfile;
            hasSuperadmin = true;
            showToast('ตั้งเป็น Superadmin แล้ว');
            refreshAuthUI();
        }


        const accountMenu=document.getElementById('account-menu');
        accountMenu?.addEventListener?.('keydown',event=>{if(event.key==='Escape'){accountMenu.open=false;accountMenu.querySelector('summary')?.focus();}});
        document.addEventListener?.('click',event=>{if(accountMenu?.open&&!accountMenu.contains(event.target))accountMenu.open=false;});

        let profileAvatarBusy=false;
        async function changeProfileAvatar(file){
            if(profileAvatarBusy||!currentUser||!userProfile)return;
            const id=currentUser.id,sequence=profileLoadSequence,expected=userProfile.avatar_path||null;
            const isCurrent=()=>currentUser?.id===id&&profileLoadSequence===sequence;
            const input=document.getElementById('profile-avatar-file'),remove=document.getElementById('profile-avatar-remove'),status=document.getElementById('profile-avatar-status');
            profileAvatarBusy=true;if(input)input.disabled=true;if(remove)remove.disabled=true;if(status)status.textContent='กำลังบันทึกรูป…';
            try{const path=await TK7ProfileAvatar.save(baseDb,id,file,expected,isCurrent);if(isCurrent()){userProfile.avatar_path=path;refreshAuthUI();if(status)status.textContent=file?'บันทึกรูปโปรไฟล์แล้ว':'ลบรูปโปรไฟล์แล้ว';}}
            catch(error){if(isCurrent()){if(status)status.textContent=/changed/.test(error.message||'')?'รูปถูกแก้จากเครื่องอื่น กรุณาโหลดหน้าใหม่':error.message||'บันทึกรูปไม่สำเร็จ';}}
            finally{if(currentUser?.id===id&&profileLoadSequence!==sequence&&status)status.textContent='สถานะบัญชีอัปเดตแล้ว กรุณาโหลดหน้าใหม่ก่อนเปลี่ยนรูปอีกครั้ง';profileAvatarBusy=false;if(input){input.disabled=false;input.value='';}if(remove)remove.disabled=false;}
        }
        document.getElementById('profile-avatar-file')?.addEventListener?.('change',event=>{const file=event.target.files?.[0];if(file)changeProfileAvatar(file);});
        document.getElementById('profile-avatar-remove')?.addEventListener?.('click',()=>changeProfileAvatar(null));

// Source: src/app/06-date-selection.js
        function updateGenerateButtonForDate(date) {
            const generateBtn = document.getElementById('generate-schedule-btn');
            if (!generateBtn) return;
            const hasSchedule = !!(appData[date]?.schedule && appData[date].schedule.length > 0);
            if (hasSchedule) {
                generateBtn.replaceChildren(globalThis.TK7Icons?.node('save')||'', ' อัปเดตตารางแข่ง');
                generateBtn.classList.remove('btn-primary', 'btn-secondary');
                generateBtn.classList.add('btn-warning');
            } else {
                generateBtn.replaceChildren(globalThis.TK7Icons?.node('save')||'', ' บันทึกตารางแข่ง');
                generateBtn.classList.remove('btn-warning', 'btn-secondary');
                generateBtn.classList.add('btn-primary');
            }
        }

        const setupDayFlights = new Map();
        async function ensureDateLoaded(date) {
            const epoch=venueEpoch;
            if (!date) return null;
            if (Object.prototype.hasOwnProperty.call(appData, date)) return appData[date];
            if (setupDayFlights.has(date)) return setupDayFlights.get(date);
            const flight = (async () => {
                const { data, error } = await db.from('match_days').select('*').eq('match_date', date).maybeSingle();
                if(epoch!==venueEpoch)return null;
                // A foreground refresh or score edit may have supplied a newer day while this read was pending.
                if (Object.prototype.hasOwnProperty.call(appData, date)) return appData[date];
                if (error) {
                    console.error('Error fetching match day:', error);
                    throw Error('โหลดการตั้งค่าวันแข่งไม่สำเร็จ กรุณาเลือกวันอีกครั้ง');
                }
                appData[date] = data || null;
                return appData[date];
            })();
            setupDayFlights.set(date, flight);
            try { return await flight; }
            finally { if (setupDayFlights.get(date) === flight) setupDayFlights.delete(date); }
        }

        async function prepareSetupFormForDate(date) {
            const epoch=venueEpoch;
            if (!date) return;
            const matchDateInput = document.getElementById('match-date');
            if (matchDateInput) matchDateInput.value = date;
            try {
                await ensureDateLoaded(date);
            } catch (error) {
                if (matchDateInput?.value === date) showToast(error.message);
                return;
            }
            if (epoch!==venueEpoch || (matchDateInput && matchDateInput.value !== date)) return;
            updateGenerateButtonForDate(date);
            if (!canManage()) return;
            const dayData = appData[date];
            if (dayData?.settings) loadSettingsFromData(dayData.settings, date);
            else resetSettingsForm();
            document.dispatchEvent(new CustomEvent('tk7:setup-date-ready', { detail: { date } }));
        }

        let initialDataLoadSeq = 0;
        async function loadInitialData(options = {}) {
            const sequence = ++initialDataLoadSeq;
            const startingViewSequence = matchDayLoadSeq;
            const startingSetupDate = document.getElementById('match-date')?.value;
            const { preferDate = null } = options;
            const { data: datesData, error } = await db.from('match_days').select('match_date').order('match_date', { ascending: false });
            if (sequence !== initialDataLoadSeq || startingViewSequence !== matchDayLoadSeq) return;
            if (error) { console.error("Error fetching dates:", error); return; }
            const availableDates = datesData.map(d => d.match_date);
            const today = todayDateKey();
            updateDateSelectorsUI(availableDates);
            const viewDate = [preferDate, matchDayLoadSeq ? currentDateKey : null, datePreference('view')].find(date => availableDates.includes(date))
                || availableDates[0] || today;
            if (preferDate === viewDate) datePreference('view', viewDate);
            await loadDataForDate(viewDate, { syncSetupDate: false });
            if (sequence !== initialDataLoadSeq || matchDayLoadSeq !== startingViewSequence + 1 || currentDateKey !== viewDate) return;
            const setupDate = document.getElementById('match-date')?.value;
            if (setupDate !== startingSetupDate) return;
            if (preferDate) {
                setupDateChosen = true;
                datePreference('setup', preferDate);
            }
            await prepareSetupFormForDate(preferDate || setupDate || datePreference('setup') || viewDate);
            if(!activePage || (!canManage() && activePage === 'page-setup')) { activePage = 'page-schedule'; }
            setActivePage(activePage);
        }

// Source: src/app/07-account-actions.js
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

// Source: src/app/08-fixture-writes.js
        async function updateScheduleInDB(newSchedule, options = {}) {
            const { toastMessage = 'อัปเดตตารางแล้ว' } = options;
            saveScrollPosition();
            shouldRestoreScroll = true;
            if (!canManage()) return false;
            fixtureChanges++;
            try {
            const date = currentDateKey;
            const originalSchedule = JSON.stringify(appData[date]?.schedule);
            if (!await flushScoreSave(date)) return false;
            const day = appData[date];
            if (JSON.stringify(day?.schedule) !== originalSchedule) {
                showToast('คะแนนหรือตารางเปลี่ยนระหว่างบันทึก กรุณาตรวจแล้วลองอีกครั้ง');
                return false;
            }
            let result;
            try {
                result = await window.TK7ScoreWriter.persist(db, {date,schedule:newSchedule,version:day?.updated_at,baseline:day?.schedule});
            } catch (error) {
                alert('เกิดข้อผิดพลาดในการอัปเดตตาราง: ' + error.message);
                return false;
            }
            if (appData[date]) { appData[date].schedule = newSchedule; appData[date].updated_at = result.updated_at; }
            if (currentDateKey === date) renderVisiblePage(date);
            if (toastMessage) showToast(toastMessage);
            return true;
            } finally {fixtureChanges--;}
        }
        function renderWithMorph(container, newHtml) { morphdom(container, `<div>${newHtml}</div>`, { childrenOnly: true }); }

// Source: src/app/09-schedule.js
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
            showToast('อัปเดตตารางแข่งแล้ว');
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
                renderWithMorph(container, createNoDataMessage('ยังไม่มีตารางแข่งสำหรับวันนี้', 'calendar'));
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

// Source: src/app/10-lineup.js
// --- SECTION: LINEUP ---
        function lineupTeamSize(){const day=appData[currentDateKey];return window.TK7Venue.teamSize({teamSize:day?(day.settings?.playersPerTeam??7):currentVenue.teamSize});}
        function getLineupFormations(){
            const count=lineupTeamSize();if(count===7)return FORMATIONS;
            const plans={4:[[1,1,1],[2,1]],5:[[2,1,1],[1,2,1],[2,2]],6:[[2,2,1],[2,1,2],[3,1,1]],8:[[3,3,1],[2,3,2],[3,2,2]],9:[[3,3,2],[3,4,1],[2,4,2]],10:[[3,4,2],[4,3,2],[3,3,3]],11:[[4,4,2],[4,3,3],[3,5,2]]};
            return plans[count].map(rows=>({id:rows.join('-'),name:rows.join('-'),slots:[{id:'GK',label:'GK',x:50,y:90},...rows.flatMap((n,row)=>Array.from({length:n},(_,i)=>({id:'R'+row+'P'+i,label:(row===0?'D':row===rows.length-1?'F':'M')+(i+1),x:n===1?50:18+i*64/(n-1),y:rows.length===2?(row===0?68:28):[70,47,22][row]})))]}));
        }
        function getCurrentFormation() {
            const formations=getLineupFormations();return formations.find(f => f.id === lineupFormationId) || formations[0];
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
            return currentVenue.id+'|'+lineupTeamSize()+'|'+teamSlug;
        }

        function rememberLineupDraft() {
            lineupDrafts[lineupDraftKey()] = {
                formationId: lineupFormationId,
                names: { ...lineupNames }
            };
        }

        function loadLineupStateForCurrent() {
            const draft = lineupDrafts[lineupDraftKey()];
            const formations=getLineupFormations();lineupFormationId = formations.some(f=>f.id===draft?.formationId)?draft.formationId:formations[0].id;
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
            formBox.innerHTML = getLineupFormations().map(f =>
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
            ensureLineupTools();
            queueLineupFit();
        }

        let lineupNameEdit=null,lineupNameSettling=false,lineupNameSettleTimer;
        function beginEditLineupSlot(slotId){
            const dialog=document.getElementById('lineup-name-dialog');
            if(dialog.open||!getCurrentFormation().slots.some(slot=>slot.id===slotId))return;
            window.TK7Tactics?.stop();
            lineupNameEdit={slotId,epoch:venueEpoch,key:lineupDraftKey(),formation:lineupFormationId,user:currentUser?.id};
            const input=document.getElementById('lineup-name-input');input.value=lineupNames[slotId]||'';
            document.documentElement.classList.add('lineup-name-open');dialog.showModal();input.focus({preventScroll:true});input.select();
        }
        function closeLineupNameEditor(){const dialog=document.getElementById('lineup-name-dialog');if(dialog.open)dialog.close();}
        function finishLineupNameEdit(){
            const edit=lineupNameEdit;lineupNameEdit=null;document.documentElement.classList.remove('lineup-name-open');
            lineupNameSettling=true;clearTimeout(lineupNameSettleTimer);
            lineupNameSettleTimer=setTimeout(()=>{lineupNameSettling=false;fitLineupPitch();},350);
            if(edit&&activePage==='page-lineup'&&edit.key===lineupDraftKey())document.querySelector('#lineup-pitch [data-slot-id="'+edit.slotId+'"]')?.focus({preventScroll:true});
        }
        function saveLineupPlayerName(event){
            event.preventDefault();const edit=lineupNameEdit;
            if(edit&&activePage==='page-lineup'&&edit.epoch===venueEpoch&&edit.key===lineupDraftKey()&&edit.formation===lineupFormationId&&edit.user===currentUser?.id){
                lineupNames[edit.slotId]=sanitizeDisplayName(document.getElementById('lineup-name-input').value);rememberLineupDraft();renderLineupPitchAndNames();
            }
            closeLineupNameEditor();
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
            formation.slots.forEach((slot,index) => {
                const name = (lineupNames[slot.id] || '').trim();
                const el = document.createElement('div');
                el.className = `pitch-slot${name ? ' filled' : ''}${lineupActiveSlotId === slot.id ? ' active' : ''}`;
                el.style.left = slot.x + '%';
                el.style.top = slot.y + '%';
                el.dataset.slotId = slot.id;
                el.dataset.playerNumber=String(index+1);
                el.innerHTML = `<div class="slot-dot"><span class="slot-dot-lip"></span><span class="slot-dot-face" aria-hidden="true"></span></div>`;

                    const nameDiv = document.createElement('div');
                    nameDiv.className = 'slot-name';
                    nameDiv.textContent = name || 'ว่าง';
                    el.appendChild(nameDiv);
                    el.onclick = () => beginEditLineupSlot(slot.id);
                pitch.appendChild(el);
            });
            pitch.classList.toggle('lineup-large-team',lineupTeamSize()>=9);
            applyLineupPieceStyles(pitch, lineupTeamSlug);
            window.TK7Tactics?.mount(pitch, currentVenue.id+':'+lineupTeamSlug + ':' + lineupFormationId, {
                venue:{...currentVenue},
                teamName: TEAMS.find(team => team.slug === lineupTeamSlug)?.name || lineupTeamSlug,
                formation: formation.name,
                onFormationChange:updateLineupFormationLabel,
                onEditName:beginEditLineupSlot
            });
        }

        function updateLineupFormationLabel(name,custom){
            const select=document.getElementById('formation-chips');
            let option=select.querySelector('[data-custom-formation]');
            if(custom){
                if(!option){option=document.createElement('option');option.dataset.customFormation='';option.value='custom';option.disabled=true;select.prepend(option);}
                option.textContent=name;option.selected=true;
            }else{option?.remove();select.value=lineupFormationId;}
        }
        // Preserve a usable minimum on very short screens; those can still scroll.
        let lineupFitFrame=null;
        function queueLineupFit(){if(activePage!=='page-lineup'||lineupFitFrame!==null)return;lineupFitFrame=requestAnimationFrame(()=>{lineupFitFrame=null;fitLineupPitch();});}
        function fitLineupPitch(){
            if(activePage!=='page-lineup'||document.getElementById('lineup-name-dialog').open||lineupNameSettling)return;
            const pitch=document.getElementById('lineup-pitch'),wrap=pitch.parentElement;
            const container=contentContainer.getBoundingClientRect(),bounds=pitch.getBoundingClientRect();
            if(!container.height||!bounds.width)return;
            const nav=document.querySelector('.bottom-nav').getBoundingClientRect();
            const bottom=Math.min(container.bottom,nav.top||innerHeight,window.visualViewport?.height||innerHeight);
            const offset=bounds.top-container.top+contentContainer.scrollTop;
            const width=Math.max(216,Math.min(420,(bottom-container.top-offset-16)*2/3));
            if(wrap.style.getPropertyValue('--lineup-pitch-width')!==width+'px')wrap.style.setProperty('--lineup-pitch-width',width+'px');
            const page=document.getElementById('page-lineup');if(page.style.getPropertyValue('--lineup-pitch-width')!==width+'px')page.style.setProperty('--lineup-pitch-width',width+'px');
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
                    <div class="meta-line">แผน ${escapeHtml(window.TK7Tactics?.snapshot()?.formation||formation.name)}</div>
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


        let lineupToolsFlight=null,lineupVideoFlight=null,lineupResumeFlight=null;
        function lineupToolsBusy(busy){const pitch=document.getElementById('lineup-pitch');pitch.inert=busy;pitch.classList.toggle('lineup-loading',busy);pitch.setAttribute('aria-busy',String(busy));for(const id of ['lineup-play','lineup-reset-points','lineup-duration-trigger','lineup-video'])document.getElementById(id).disabled=busy;}
        function ensureLineupTools(){
            const retry=document.getElementById('lineup-tools-retry'),hint=document.getElementById('lineup-tactic-hint');
            if(window.TK7Tactics){if(document.getElementById('lineup-pitch').inert&&activePage==='page-lineup'){lineupToolsBusy(false);renderLineupPitchAndNames();}retry.hidden=true;return Promise.resolve(true);}
            if(lineupToolsFlight)return lineupToolsFlight;
            lineupToolsBusy(true);retry.hidden=true;hint.textContent='กำลังโหลดเครื่องมือ…';
            lineupToolsFlight=window.TK7LineupTools.tactics().then(()=>{if(activePage==='page-lineup'){lineupToolsBusy(false);renderLineupPitchAndNames();}return true;}).catch(()=>{if(activePage==='page-lineup'){hint.textContent='โหลดเครื่องมือไม่สำเร็จ กรุณาลองอีกครั้ง';retry.hidden=false;}return false;}).finally(()=>{lineupToolsFlight=null;});
            return lineupToolsFlight;
        }
        function openLineupVideo(){
            if(lineupVideoFlight)return lineupVideoFlight;
            const button=document.getElementById('lineup-video'),epoch=venueEpoch,key=lineupTeamSlug+':'+lineupFormationId,user=currentUser?.id;
            const current=()=>activePage==='page-lineup'&&venueEpoch===epoch&&key===lineupTeamSlug+':'+lineupFormationId&&currentUser?.id===user;
            button.disabled=true;
            lineupVideoFlight=(async()=>{if(!await ensureLineupTools()||!current())return;window.TK7Tactics?.stop();lineupToolsBusy(true);document.getElementById('lineup-tactic-hint').textContent='กำลังโหลดวิดีโอ…';await window.TK7LineupTools.video();if(current())return window.TK7LineupVideo.openCurrent();})().catch(()=>{if(current())showToast('โหลดวิดีโอไม่สำเร็จ กรุณากดแชร์วิดีโออีกครั้ง');}).finally(()=>{if(current()){lineupToolsBusy(false);renderLineupPitchAndNames();}lineupVideoFlight=null;});return lineupVideoFlight;
        }
        function resumePendingLineupVideo(){
            if(lineupResumeFlight||!window.TK7LineupTools.hasPending())return;
            const scope=window.TK7GetShareScope(),current=()=>{const now=window.TK7GetShareScope();return now.user===scope.user&&now.venue===scope.venue;};
            lineupResumeFlight=(async()=>{await window.TK7LineupTools.media();if(!current()||!window.TK7LineupMedia.pending())return;await window.TK7LineupTools.video();if(current())return window.TK7LineupVideo.resumePending();})().catch(()=>{if(current())showToast('โหลดวิดีโอที่ค้างไว้ไม่สำเร็จ กรุณาเปิดแชร์วิดีโออีกครั้ง');}).finally(()=>{lineupResumeFlight=null;});
        }

// Source: src/app/11-setup.js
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

// Source: src/app/12-share-export.js
// --- SECTION: SHARE/EXPORT ---
        let html2canvasFlight = null;
        function loadHtml2Canvas() {
            if (typeof window.html2canvas === 'function') return Promise.resolve();
            if (html2canvasFlight) return html2canvasFlight;
            html2canvasFlight = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                const timeout = setTimeout(() => {
                    script.remove();
                    reject(Error('โหลดเครื่องมือสร้างรูปนานเกินไป กรุณาลองอีกครั้ง'));
                }, 15000);
                script.src = 'line-registration/vendor/html2canvas-1.4.1.min.js';
                script.integrity = 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H';
                script.crossOrigin = 'anonymous';
                script.onload = () => { clearTimeout(timeout); resolve(); };
                script.onerror = () => {
                    clearTimeout(timeout);
                    script.remove();
                    reject(Error('โหลดเครื่องมือสร้างรูปไม่สำเร็จ กรุณาลองอีกครั้ง'));
                };
                document.head.appendChild(script);
            }).catch(error => {
                html2canvasFlight = null;
                throw error;
            });
            return html2canvasFlight;
        }

        async function handleExport(elementId, filename, buttonElement) {
            const originalText = buttonElement.innerHTML;
            buttonElement.innerHTML = 'กำลังโหลด...';
            buttonElement.disabled = true;

            try {
                await loadHtml2Canvas();
                await shareElementToLine(elementId, filename, buttonElement);
            } catch (error) {
                console.error("Failed to load html2canvas script:", error);
                alert("เกิดข้อผิดพลาดในการโหลดเครื่องมือแชร์");
            } finally {
                buttonElement.innerHTML = originalText;
                buttonElement.disabled = false;
            }
        }


        function canvasToBlob(canvas, type = 'image/png', quality) {
            return new Promise((resolve, reject) => {
                canvas.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('สร้างไฟล์รูปไม่สำเร็จ'));
                }, type, quality);
            });
        }

        const PITCH_EXPORT_STRIPE =
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect width='48' height='96' fill='%234fa84a'/%3E%3Crect x='48' width='48' height='96' fill='%233d8b37'/%3E%3C/svg%3E\")";

        function prepareCaptureStage(stage) {
            if (!stage) return;
            stage.style.opacity = '1';
            stage.style.zIndex = '1';
            stage.style.left = '0';
            stage.style.top = '0';
            stage.style.right = 'auto';
            stage.style.margin = '0';
            stage.style.boxSizing = 'border-box';
            stage.style.clipPath = 'none';
            stage.style.webkitClipPath = 'none';
            const isLineupExport = stage.classList.contains('lineup-export-card');
            stage.style.overflow = isLineupExport ? 'visible' : 'hidden';
            stage.style.backgroundColor = '#3d8b37';
            stage.style.backgroundImage = PITCH_EXPORT_STRIPE;
            stage.style.backgroundSize = '96px 96px';
            stage.style.backgroundRepeat = 'repeat';
            const grid = stage.querySelector('.export-mode-grid');
            if (grid) {
                grid.style.width = '100%';
                grid.style.margin = '0 auto';
                grid.style.boxSizing = 'border-box';
            }
            stage.querySelectorAll('.pitch').forEach((pitchEl) => {
                pitchEl.style.overflow = 'visible';
                pitchEl.style.background = LINEUP_PITCH_BG;
                pitchEl.style.backgroundColor = LINEUP_PITCH_BG;
                pitchEl.style.backgroundImage = 'none';
                pitchEl.style.boxShadow = 'none';
            });
            stage.querySelectorAll('.team-emblem').forEach((el) => {
                el.style.display = 'flex';
                el.style.alignItems = 'center';
                el.style.justifyContent = 'center';
                el.style.lineHeight = '1';
                el.style.padding = '0 10px 3px';
                el.style.boxSizing = 'border-box';
            });
        }

        function isMobileShareDevice() {
            const ua = navigator.userAgent || '';
            const coarse = typeof window.matchMedia === 'function'
                && window.matchMedia('(pointer: coarse)').matches;
            return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarse && 'ontouchstart' in window);
        }

        function purgeCaptureStages() {
            document.querySelectorAll('body > .capture-stage').forEach((el) => el.remove());
        }

        async function ensurePngBlob(blob) {
            if (!blob) return null;
            if (blob.type === 'image/png') return blob;
            let imgBitmap, canvas;
            try {
                imgBitmap = await createImageBitmap(blob);
                canvas = document.createElement('canvas');
                canvas.width = imgBitmap.width;
                canvas.height = imgBitmap.height;
                canvas.getContext('2d').drawImage(imgBitmap, 0, 0);
                return await canvasToBlob(canvas, 'image/png');
            } catch (err) {
                console.warn('ensurePngBlob failed', err);
                return blob;
            } finally {
                imgBitmap?.close?.();
                if (canvas) { canvas.width = 0; canvas.height = 0; }
            }
        }

        async function shareImageBlob(blob, filename = 'TK7.png', title = 'TK7') {
            // มือถือแชร์ไฟล์ · คอมคัดลอก PNG · ดาวน์โหลดเมื่อเบราว์เซอร์ไม่รองรับ
            purgeCaptureStages();
            const pngBlob = await ensurePngBlob(blob);
            if (!pngBlob) throw Error('ไม่มีรูปให้แชร์');
            if (isMobileShareDevice() && navigator.canShare) {
                try {
                    const file = new File([pngBlob], filename, {type:'image/png'});
                    if (navigator.canShare({files:[file]})) {
                        await navigator.share({files:[file],title});
                        showToast('แชร์แล้ว');
                        return 'shared';
                    }
                } catch (error) {
                    if (error?.name === 'AbortError') { showToast('ยกเลิกการแชร์'); return 'aborted'; }
                }
            }
            if (navigator.clipboard?.write && window.ClipboardItem) {
                try {
                    await navigator.clipboard.write([new ClipboardItem({'image/png':pngBlob})]);
                    showToast('คัดลอกรูปแล้ว — เปิด LINE แล้ววางได้เลย');
                    return 'copied';
                } catch { /* Fall back to a download without retaining the image in app state. */ }
            }
            const url = URL.createObjectURL(pngBlob);
            const link = document.createElement('a');
            link.download = filename; link.href = url;
            document.body.appendChild(link); link.click(); link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
            showToast('คัดลอกไม่ได้ — ดาวน์โหลดรูปแทน');
            return 'download';
        }

        async function shareElementToLine(elementId, filename, buttonElement) {
            const element = document.getElementById(elementId);
            if (!element || element.innerHTML.includes('no-data-message')) { alert('ไม่มีข้อมูลให้แชร์'); return; }
            const originalText = buttonElement.innerHTML; buttonElement.innerHTML = 'กำลังสร้าง...'; buttonElement.disabled = true;
            const exportWrapper = document.createElement('div');
            exportWrapper.className = 'temp-export-container capture-stage pitch-export-bg';
            exportWrapper.style.left = '0';
            const headerDiv = document.createElement('div'); headerDiv.className = 'export-header';
            let title = '';
            if (elementId === 'schedule-container') title = 'ตารางแข่ง'; else if (elementId === 'scores-container') title = 'ผลการแข่งขัน'; else if (elementId === 'leaderboard-container') title = 'ตารางคะแนน';
            const formattedDate = new Date(currentDateKey + 'T00:00:00').toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
            headerDiv.innerHTML = `<h1>${globalThis.TK7Icons?.html('ball')||''} ${title}</h1><h2>วันที่ ${formattedDate}</h2>`;
            const venueLabel=document.createElement('p');venueLabel.textContent=currentVenue.name;
            headerDiv.append(venueLabel);
            exportWrapper.appendChild(headerDiv);
            const contentClone = element.cloneNode(true);
            contentClone.querySelectorAll('.match-actions, .action-btn, #add-match-btn, .interactive-controls').forEach(el => el.remove());
            contentClone.querySelectorAll('.match-card').forEach(card => card.classList.remove('dragging'));
            const isGridExport = (elementId === 'schedule-container' || elementId === 'scores-container');
            if (isGridExport) {
                contentClone.classList.add('export-mode-grid');
                contentClone.style.width = '100%';
                contentClone.style.margin = '0 auto';
                contentClone.style.boxSizing = 'border-box';
                contentClone.querySelectorAll('.match-card .match-header').forEach(header => {
                    const parts = header.querySelectorAll(':scope > span');
                    if (parts[0]) {
                        const match = parts[0].textContent.match(/^แมตช์(?:ที่)?\s*(\d+)$/);
                        if (match) {
                            const label = document.createElement('span');
                            label.textContent = 'แมตซ์ที่';
                            const number = document.createElement('span');
                            number.className = 'export-match-index';
                            number.textContent = match[1];
                            parts[0].replaceChildren(label, number);
                        }
                    }
                    if (parts[1]) {
                        parts[1].querySelectorAll('.tk7-icon').forEach(icon => icon.remove());
                        parts[1].textContent = parts[1].textContent.trim();
                    }
                });
                const matchCards = contentClone.querySelectorAll('.match-card');
                if (matchCards.length > 0) {
                    const rows = Math.ceil(matchCards.length / 2);
                    contentClone.style.gridTemplateRows = `repeat(${rows}, auto)`;

                }
            }
            exportWrapper.style.width = (elementId === 'leaderboard-container') ? '1100px' : '860px';
            exportWrapper.style.boxSizing = 'border-box';
            exportWrapper.style.overflow = 'hidden';
            exportWrapper.appendChild(contentClone);
            document.body.appendChild(exportWrapper);
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            
            try {
                const canvas = await html2canvas(exportWrapper, {
                    backgroundColor: '#3d8b37',
                    useCORS: true,
                    scale: 2.2,
                    logging: false,
                    onclone: (doc) => prepareCaptureStage(doc.querySelector('.capture-stage'))
                });
                if (exportWrapper.parentNode) document.body.removeChild(exportWrapper);
                const blob = await canvasToBlob(canvas, 'image/png');
                if (!blob || blob.size < 500) throw new Error('รูปที่ได้ว่างหรือเล็กเกินไป');
                await shareImageBlob(blob, filename, `TK7 ${title} ${formattedDate}`);
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    showToast('ยกเลิกการแชร์');
                } else {
                    console.error('Share failed:', err);
                    alert('เกิดข้อผิดพลาดในการแชร์รูปภาพ: ' + (err.message || err));
                }
            } finally {
                if (exportWrapper.parentNode) document.body.removeChild(exportWrapper);
                purgeCaptureStages();
                buttonElement.innerHTML = originalText;
                buttonElement.disabled = false;
            }
        }

// Source: src/app/13-realtime.js
// --- SECTION: DATA/REALTIME ---
        let realtimeDatesLoadSequence=0;
        let realtimeDayFlight=null;
        function refreshRealtimeDay(date){
            if(realtimeDayFlight?.date===date&&realtimeDayFlight.epoch===venueEpoch){
                realtimeDayFlight.dirty=true;
                return realtimeDayFlight.promise;
            }
            const flight={date,epoch:venueEpoch,dirty:false};
            flight.promise=(async()=>{
                do{
                    flight.dirty=false;
                    if(flight.epoch!==venueEpoch||date!==currentDateKey)return;
                    await loadDataForDate(date,{syncSetupDate:false});
                }while(flight.dirty);
            })().finally(()=>{if(realtimeDayFlight===flight)realtimeDayFlight=null;});
            realtimeDayFlight=flight;
            return flight.promise;
        }
        function listenToRealtimeChanges() {
            db.channel('match_days_changes', { config: { broadcast: { self: false } } })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'match_days' }, async (payload) => {
                    const changedDate = payload.new?.match_date || payload.old?.match_date;
                    const changedVenue=payload.new?.venue_id||payload.old?.venue_id||'tk7';
                    if(changedVenue!==currentVenue.id)return;
                    if (!changedDate) return;
                    if (scoreWriter.hasPending(changedDate) || scoreWriter.isSaving(changedDate)) {
                        deferredScoreRefresh.add(changedDate);
                        return;
                    }
                    if (changedDate === currentDateKey) {
                        // กำลังแก้คะแนนอยู่ / เพิ่งบันทึกเอง → อย่ารีโหลดทับ UI
                        saveScrollPosition();
                        shouldRestoreScroll = true;
                        await refreshRealtimeDay(currentDateKey);
                        return;
                    }
                    if (Object.prototype.hasOwnProperty.call(appData, changedDate)) {
                        delete appData[changedDate];
                    }
                    // An update to an existing offscreen date does not change the date list.
                    if(payload.eventType==='UPDATE'&&(!payload.old?.match_date||payload.old.match_date===changedDate)&&[...document.getElementById('schedule-date-selector').options].some(option=>option.value===changedDate))return;
                    // วันอื่น: รีเฟรชรายการวันที่เท่านั้น — อย่ากระโดดหน้าผู้ใช้
                    const readVenueEpoch=venueEpoch,datesSequence=++realtimeDatesLoadSequence;
                    const { data: datesData } = await db.from('match_days').select('match_date').order('match_date', { ascending: false });
                    if(readVenueEpoch!==venueEpoch||datesSequence!==realtimeDatesLoadSequence)return;
                    if (datesData) updateDateSelectorsUI(datesData.map(d => d.match_date));
                    const selectors = [
                        document.getElementById('schedule-date-selector'),
                        document.getElementById('scores-date-selector'),
                        document.getElementById('leaderboard-date-selector')
                    ];
                    selectors.forEach(s => {
                        if (s && [...s.options].some(o => o.value === currentDateKey)) s.value = currentDateKey;
                    });
                })
                .subscribe();
        }
        function setupNavigation() { navButtons.forEach(button => { button.addEventListener('click', () => setActivePage(button.dataset.page)); }); }
        
        let matchDayLoadSeq=0;
        async function loadDataForDate(date, options = {}) {
            const venueAtStart=venueEpoch;
            const requestSeq=++matchDayLoadSeq;
            const { syncSetupDate = true } = options;
            const dateChanged = currentDateKey !== date;
            currentDateKey = date;
            [
                document.getElementById('schedule-date-selector'),
                document.getElementById('scores-date-selector'),
                document.getElementById('leaderboard-date-selector')
            ].forEach(s => { if (s && [...s.options].some(o => o.value === date)) s.value = date; });
            if (syncSetupDate && document.getElementById('match-date')) {
                document.getElementById('match-date').value = date;
            }
            // Never leave the previous day's score controls under the new date.
            if (dateChanged) renderVisiblePage(date);
            
            const { data: results, error } = await db.from('match_days').select('*').eq('match_date', date);
            if (venueAtStart!==venueEpoch||requestSeq!==matchDayLoadSeq||currentDateKey!==date) return;
            if (typeof scoreWriter !== 'undefined' && scoreWriter.hasPending(date)) {
                deferredScoreRefresh.add(date);
                renderAllPagesForDate(date);
                return;
            }
            if (error) { console.error("Error fetching data for date:", error); alert("เกิดข้อผิดพลาดในการโหลดข้อมูล: " + error.message); return; }
            const data = results && results.length > 0 ? results[0] : null;

            appData[date] = data;
            renderAllPagesForDate(date, {syncSetup:syncSetupDate});
            const setupDate = document.getElementById('match-date')?.value;
            if (setupDate) updateGenerateButtonForDate(setupDate);
            else updateGenerateButtonForDate(date);
            restoreScrollPosition();
        }
        
        function loadSettingsFromData(settings, dateKey = null) {
    if (!settings || !canManage()) return;
    document.getElementById('time-per-match').value = settings.timePerMatch || 8;
    document.getElementById('start-time').value = settings.startTime || '20:00';
    
    // ติ๊กทีมที่เข้าร่วม
    document.querySelectorAll('.team-switch').forEach(sw => {
        sw.checked = settings.activeTeams ? settings.activeTeams.includes(sw.dataset.teamSlug) : true;
    });

    const openerDate = dateKey || document.getElementById('match-date')?.value || currentDateKey;
    const dayData = appData[openerDate];
    let firstTeam = null;
    let secondTeam = null;
    if (dayData && dayData.schedule && dayData.schedule.length > 0) {
        firstTeam = dayData.schedule[0].home;
        secondTeam = dayData.schedule[0].away;
    }
    refreshOpenerDropdowns(firstTeam, secondTeam);
    updateAdvancedOptions();
    document.getElementById('template-selector').value = settings.templateId || '';
    renderSchedulePreview(true);
}

        function resetSettingsForm() {
            if (!canManage()) return;
            document.getElementById('time-per-match').value = currentVenue.defaultMinutes;
            document.getElementById('start-time').value = currentVenue.defaultStartTime;
            document.querySelectorAll('.team-switch').forEach((sw, index) => {
                sw.checked = currentVenue.defaultTeams.includes(sw.dataset.teamSlug);
            });
            document.getElementById('template-selector').value='';
            refreshOpenerDropdowns();
            updateAdvancedOptions();
            const selector=document.getElementById('template-selector');
            if([...selector.options].some(o=>o.value===currentVenue.defaultTemplateId))selector.value=currentVenue.defaultTemplateId;
            renderSchedulePreview(false);
        }

        let deletingDay = false;
        async function deleteDay() {
            if (!canManage()) return alert('ต้องเป็นผู้ดูแลที่อนุมัติแล้วเท่านั้น');
            if (deletingDay) return;
            const dateToDelete = document.getElementById('schedule-date-selector').value;
            const ownerId=currentUser?.id;
            if (!dateToDelete || !confirm('คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลของวันที่ '+dateToDelete+' ทั้งหมด?')) return;
            deletingDay = true;
            try {
                if (!await flushScoreSave(dateToDelete)) return;
                if(ownerId!==currentUser?.id)return;
                await window.TK7ScoreWriter.deleteFixture(db, {date: dateToDelete, version: appData[dateToDelete]?.updated_at});
                scoreRecoveryStore.remove(ownerId,dateToDelete);
                delete appData[dateToDelete];
                for (const key of scoreEdits.keys()) if (key.startsWith(dateToDelete+'#')) scoreEdits.delete(key);
                showToast('ลบข้อมูลเรียบร้อยแล้ว');
                await loadInitialData();
            } catch (error) { alert('เกิดข้อผิดพลาด: '+error.message); }
            finally { deletingDay = false; }
        }
        
        function updateDateSelectorsUI(dates) {
            const dateList = Array.isArray(dates) ? [...dates] : [];
            const selectors = [
                document.getElementById('schedule-date-selector'),
                document.getElementById('scores-date-selector'),
                document.getElementById('leaderboard-date-selector')
            ];
            selectors.forEach(selector => {
                if (!selector) return;
                selector.innerHTML = '';
                if (dateList.length === 0) {
                    selector.innerHTML = '<option>ยังไม่มีข้อมูล</option>';
                } else {
                    dateList.forEach(date => {
                        const option = document.createElement('option');
                        option.value = date;
                        option.textContent = new Date(date + 'T00:00:00').toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
                        selector.appendChild(option);
                    });
                }
            });
            const mainSelector = document.getElementById('schedule-date-selector');
            // วันล่าสุดที่มีข้อมูล (เรียงจาก DB แบบใหม่ → เก่า)
            if (dateList.length > 0) {
                mainSelector.value = dateList[0];
            }
            const selectDate = e => {
                datePreference('view', e.target.value);
                shouldRestoreScroll = false;
                loadDataForDate(e.target.value, { syncSetupDate: false });
            };
            mainSelector.onchange = selectDate;
            [
                document.getElementById('scores-date-selector'),
                document.getElementById('leaderboard-date-selector')
            ].forEach(s => {
                if (!s) return;
                s.value = mainSelector.value;
                s.onchange = selectDate;
            });
            document.getElementById('delete-day-btn').onclick = deleteDay;
        }

        function createNoDataMessage(message, icon) { return `<div id="no-data-message"><div class="icon">${globalThis.TK7Icons?.html(icon)||''}</div><p>${message}</p></div>`; }

// Source: src/app/14-score-recovery.js
// Recovery belongs to the signed-in administrator and never writes to the server.
        const scoreRecoveryStore = (() => {
            try {return window.TK7ScoreRecovery.create(localStorage,Date.now,()=>currentVenue.id);} catch {return window.TK7ScoreRecovery.create(null,Date.now,()=>currentVenue.id);}
        })();
        const activeScoreRecoveries = new Set();
        let recoveryStorageWarning = false;
        const recoveryKey = date => (currentUser?.id||'')+'|'+currentVenue.id+'|'+date;
        function recoveryForDate(date) {
            if (!canManage()||!currentUser?.id||activeScoreRecoveries.has(recoveryKey(date))) return null;
            return scoreRecoveryStore.read(currentUser.id,date);
        }
        function saveScoreRecovery(date) {
            if (!canManage()||!currentUser?.id||!appData[date]?.schedule) return;
            activeScoreRecoveries.add(recoveryKey(date));
            const pending=scoreWriter.snapshot(date), day=appData[date];
            const desired=day.schedule.map(match=>({...match}));
            for(const [key,draft] of scoreEdits) {
                if(!key.startsWith(date+'#'))continue;
                const index=Number(key.slice(date.length+1));
                if(draft.original===JSON.stringify(day.schedule[index]))
                    desired[index]={...desired[index],homeScore:draft.homeScore,awayScore:draft.awayScore};
            }
            if(!scoreRecoveryStore.save(currentUser.id,date,pending?.baseline||day.schedule,desired)&&!recoveryStorageWarning) {
                recoveryStorageWarning=true;
                showToast('เครื่องนี้เก็บคะแนนสำรองไม่ได้ กรุณาบันทึกก่อนปิดหน้า');
            }
        }
        function renderScoreRecovery(date) {
            const bar=document.getElementById('score-recovery');
            if(!bar)return false;
            const record=recoveryForDate(date);
            bar.hidden=!record;
            if(!record)return false;
            const owner=currentUser.id;
            const venue=currentVenue.id;
            bar.querySelector('[data-recovery-message]').textContent='พบคะแนนที่ยังไม่บันทึกในเครื่องนี้ · '+date;
            const detail=bar.querySelector('[data-recovery-detail]');detail.textContent='';
            const restore=bar.querySelector('[data-recovery-restore]');restore.disabled=false;
            restore.onclick=async()=>{
                if(venue!==currentVenue.id||owner!==currentUser?.id||date!==currentDateKey||!canManage())return;
                const user=owner;restore.disabled=true;
                try {
                    const {data:day,error}=await db.from('match_days').select('*').eq('match_date',date).maybeSingle();
                    if(venue!==currentVenue.id||user!==currentUser?.id||date!==currentDateKey||!canManage())return;
                    if(error)throw error;
                    const result=scoreRecoveryStore.plan(record,day?.schedule);
                    if(result.conflicts.length) {
                        detail.textContent='ข้อมูลล่าสุดเปลี่ยนแล้ว จึงยังไม่กู้ทับ: '+result.conflicts.join(' · ');
                        return;
                    }
                    appData[date]=day;
                    activeScoreRecoveries.add(recoveryKey(date));
                    for(const draft of result.drafts)scoreEdits.set(scoreEditKey(date,draft.index),draft);
                    scoreRecoveryStore.remove(user,date);
                    if(result.drafts.length)saveScoreRecovery(date);
                    renderScoresPage(date);
                    showToast(result.drafts.length?'กู้คะแนนแล้ว ตรวจผลและกดบันทึกแต่ละแมตช์':'คะแนนชุดนี้บันทึกบนเซิร์ฟเวอร์แล้ว');
                }catch {detail.textContent='โหลดคะแนนล่าสุดไม่สำเร็จ คะแนนสำรองยังอยู่ กรุณาลองอีกครั้ง';}
                finally {restore.disabled=false;}
            };
            bar.querySelector('[data-recovery-discard]').onclick=()=>{
                if(venue!==currentVenue.id||owner!==currentUser?.id||date!==currentDateKey||!canManage())return;
                if(!confirm('ลบคะแนนสำรองวันที่ '+date+' ในเครื่องนี้?'))return;
                scoreRecoveryStore.remove(currentUser.id,date);
                activeScoreRecoveries.add(recoveryKey(date));
                renderScoresPage(date);
            };
            return true;
        }

// Source: src/app/14-scores.js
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

// Source: src/app/15-templates.js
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

// Source: src/app/16-password-reset.js
// --- บันทึกรหัสผ่านใหม่หลังคลิกลิงก์จากอีเมล ---
document.getElementById('reset-password-form').onsubmit = async (e) => {
    e.preventDefault();
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('new-password-confirm').value;
    if (!newPassword || newPassword.length < 15) {
        alert('รหัสผ่านต้องมีอย่างน้อย 15 ตัวอักษร');
        return;
    }
    if (newPassword !== confirmPassword) {
        alert('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
        return;
    }

    return runAuthAction('reset-password-form','กำลังบันทึกรหัสผ่าน…',async()=>{
    const { error } = await db.auth.updateUser({ password: newPassword });

    if (error) {
        alert('เปลี่ยนรหัสไม่สำเร็จ: ' + error.message + '\n\nให้กดลืมรหัสผ่านใหม่ แล้วคลิกลิงก์จากอีเมลอีกครั้ง (ลิงก์ใช้ได้ครั้งเดียว)');
    } else {
        alert('เปลี่ยนรหัสผ่านใหม่สำเร็จแล้ว!\nกรุณาเข้าสู่ระบบด้วยรหัสใหม่');
        pendingPasswordRecovery = false;
        document.getElementById('reset-password-modal').style.display = 'none';
        document.getElementById('reset-password-form').reset();
        await db.auth.signOut();
        if (window.history.replaceState) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search.replace(/\?.*$/, ''));
            // เก็บ path ของ GitHub Pages ให้ถูกต้อง
            const base = window.location.pathname.endsWith('/') ? window.location.pathname : window.location.pathname.replace(/\/[^/]*$/, '/');
            window.history.replaceState(null, '', base || '/');
        }
        location.href = 'https://puimanagerfootball.github.io/TK7/';
    }
    });
};

// Source: src/app/18-venues.js
// Venue changes are navigation boundaries: never reuse another venue's cache or drafts.
        let venueCatalog=[],changingVenue=false;
        async function readVenues() {
            const user=currentUser?.id||null;
            const {data,error}=await baseDb.rpc('tk7_venue_catalog',{p_venue:window.TK7Venue.requested(location.search)});
            if(user!==(currentUser?.id||null))throw Error('บัญชีเปลี่ยนระหว่างโหลดสนาม กรุณาลองอีกครั้ง');
            if(error)throw error;
            const rows=(data||[]).map(window.TK7Venue.normalize);
            if(!rows.length)throw Error('ไม่พบสนามที่ใช้งานได้');
            venueCatalog=rows;return rows;
        }
        function renderVenueControls() {
            const root=document.getElementById('venue-controls');if(!root)return;
            root.hidden=false;
            document.getElementById('venue-toolbar').hidden=false;
            document.getElementById('platform-admin-btn').hidden=!isSuperAdmin();
            const picker=document.getElementById('venue-select');picker.replaceChildren();
            const choices=venueCatalog.filter(v=>v.isVisible||v.id===currentVenue.id||isSuperAdmin());
            for(const venue of choices){const option=document.createElement('option');option.value=venue.id;option.textContent=(venue.id===currentVenue.id?'✓ ':'')+venue.name;picker.append(option);}
            picker.value=currentVenue.id;picker.hidden=choices.length<=1;picker.disabled=changingVenue;
            picker.setAttribute('aria-label','สลับสนาม · ปัจจุบัน '+currentVenue.name);picker.title='กดโลโก้หรือชื่อเพื่อสลับสนาม';
            const label=document.getElementById('venue-name');label.textContent=currentVenue.name;label.title=currentVenue.name;label.hidden=false;
            const map=document.getElementById('venue-map');map.href=currentVenue.mapUrl;
            const logo=document.getElementById('venue-logo'),fallback=root.querySelector('.venue-pitch-icon'),logoUrl=window.TK7Venue.logoUrl(currentVenue);
            logo.onerror=null;logo.hidden=!logoUrl;fallback.toggleAttribute('hidden',!!logoUrl);
            if(logoUrl){logo.src=logoUrl;logo.onerror=()=>{if(logo.getAttribute('src')===logoUrl){logo.hidden=true;fallback.removeAttribute('hidden');}};}else logo.removeAttribute('src');
            document.getElementById('venue-manager-btn').hidden=!canConfigureVenue();
            document.getElementById('my-account-btn').hidden=!currentUser||canConfigureVenue();
        }
        async function initializeVenues({catalogReady=false}={}) {
            if(!catalogReady)await readVenues();
            const requested=window.TK7Venue.requested(location.search)??(new URLSearchParams(location.search).has('date')?'tk7':null);
            const selected=requested?venueCatalog.find(v=>v.id===requested):(venueCatalog.find(v=>v.canManage&&v.isPrimary)||venueCatalog.find(v=>v.canManage)||venueCatalog.find(v=>v.isPrimary)||venueCatalog[0]);
            if(!selected)throw Error('ไม่พบสนามในลิงก์ กรุณาตรวจลิงก์อีกครั้ง');
            document.dispatchEvent(new CustomEvent('tk7:venue-changing'));
            currentVenue=selected;venueEpoch++;venueReady=true;
            setupTemplatesLoaded=false;setupTemplatesFlight=null;dbTemplates=[];
            setupDayFlights.clear();appData={};
            document.getElementById('start-time').value=currentVenue.defaultStartTime;
            document.getElementById('time-per-match').value=currentVenue.defaultMinutes;
            document.getElementById('venue-select').onchange=event=>changeVenue(event.target.value);
            document.getElementById('venue-manager-btn').onclick=openVenueManager;
            renderVenueControls();refreshAuthUI();
            resetSettingsForm();
            document.dispatchEvent(new CustomEvent('tk7:venue-changed'));
        }
        async function changeVenue(id) {
            if(changingVenue||id===currentVenue.id)return renderVenueControls();
            const next=venueCatalog.find(v=>v.id===id);if(!next)return;
            if(creatingSchedule||deletingDay||fixtureChanges||openerDrawing||window.TK7Admin?.isBusy?.()){
                showToast('กำลังบันทึกข้อมูล กรุณารอก่อนเปลี่ยนสนาม');return renderVenueControls();
            }
            changingVenue=true;renderVenueControls();
            try {
                const saved=await flushScoreSave();
                if((!saved||scoreEdits.size)&&!confirm('ยังมีคะแนนที่ไม่บันทึก ระบบเก็บคะแนนร่างไว้ในเครื่องแล้ว ต้องการเปลี่ยนสนามหรือไม่?'))return;
                rememberLineupDraft();window.TK7Tactics?.stop();
                window.TK7LineupMedia?.forget();
                document.dispatchEvent(new CustomEvent('tk7:venue-changing'));
                scoreWriter.discard();scoreEdits.clear();activeScoreRecoveries.clear();deferredScoreRefresh.clear();
                currentVenue=next;venueEpoch++;matchDayLoadSeq++;initialDataLoadSeq++;
                setupTemplatesLoaded=false;setupTemplatesFlight=null;dbTemplates=[];
                appData={};setupDayFlights.clear();scheduleOpenerDraft=null;setupDateChosen=false;
                currentDateKey=todayDateKey();showScoreSaveStatus('');
                const url=new URL(location.href);url.searchParams.set('venue',id);url.searchParams.delete('date');history.replaceState(null,'',url);
                document.getElementById('match-date').value='';
                resetSettingsForm();
                document.getElementById('start-time').value=next.defaultStartTime;
                document.getElementById('time-per-match').value=next.defaultMinutes;
                renderVisiblePage(currentDateKey);renderVenueControls();
                document.dispatchEvent(new CustomEvent('tk7:venue-changed'));
                await loadInitialData();
            }catch(error){showToast('เปลี่ยนสนามไม่สำเร็จ: '+error.message);}
            finally{changingVenue=false;renderVenueControls();}
        }
        function openVenueManager() { if(canConfigureVenue())location.href='account.html'; }

// Source: src/app/17-boot.js
// --- SECTION: BOOT ---
        window.TK7UploadTactics = (video,poster) => window.TK7LineupMedia.upload({
            db, userId:currentUser?.id, approved:canManage(), video, poster
        });
        window.TK7Admin?.mount({
            db,canManage,getDisplayName:()=>userProfile?.display_name||'',
            selectDefaultSetupDate:date=>{
                const input = document.getElementById('match-date');
                if (!input || setupDateChosen || datePreference('setup') || input.value === date) return;
                input.value = date;
                input.dispatchEvent(new CustomEvent('change',{bubbles:true,detail:{registrationDefault:true}}));
            }
        });
        document.addEventListener('tk7:venue-changed',resumePendingLineupVideo);
        initializeApp().catch(error=>showToast('เริ่มระบบไม่สำเร็จ: '+error.message));
    });
