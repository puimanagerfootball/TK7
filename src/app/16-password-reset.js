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

