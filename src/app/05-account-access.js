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
