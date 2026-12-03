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
        
