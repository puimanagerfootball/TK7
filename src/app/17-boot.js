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
