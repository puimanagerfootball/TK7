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

