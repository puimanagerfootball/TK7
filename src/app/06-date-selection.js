        function updateGenerateButtonForDate(date) {
            const generateBtn = document.getElementById('generate-schedule-btn');
            if (!generateBtn) return;
            const hasSchedule = !!(appData[date]?.schedule && appData[date].schedule.length > 0);
            if (hasSchedule) {
                generateBtn.replaceChildren(globalThis.TK7Icons?.node('save')||'', ' อัปเดตตารางแข่งขัน');
                generateBtn.classList.remove('btn-primary', 'btn-secondary');
                generateBtn.classList.add('btn-warning');
            } else {
                generateBtn.replaceChildren(globalThis.TK7Icons?.node('save')||'', ' บันทึกตารางแข่งขัน');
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

