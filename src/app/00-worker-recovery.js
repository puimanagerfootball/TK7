    if ('serviceWorker' in navigator) {
        globalThis.TK7BrowserSafety.retireOwnWorker(navigator.serviceWorker, document.baseURI).then(function(removed) {
            if(removed) {
                console.log('ล้างระบบเก่าสำเร็จ กำลังโหลดเวอร์ชันใหม่...');
                location.reload(true);
            }
        });
    }

