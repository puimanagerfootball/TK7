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
        const pages = document.querySelectorAll('.page'), navButtons = document.querySelectorAll('.nav-btn'), loginBtn = document.getElementById('login-btn'), logoutBtn = document.getElementById('logout-btn'), userInfo = document.getElementById('user-info'), loginModal = document.getElementById('login-modal'), membersModal = document.getElementById('members-modal');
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

