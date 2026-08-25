    async function loadProfile() {
        try {
            const data = await PTSP.me();
            const u = data.user || {};
            document.getElementById('profileName').value = u.name || '';
            document.getElementById('profileEmail').value = u.email || '';
            document.getElementById('profileRoles').value = (data.roles || []).join(', ');
        } catch (e) {
            Swal.fire('Error', e.message, 'error');
        }
    }
    async function saveProfile() {
        const name = document.getElementById('profileName').value.trim();
        if (!name) { Swal.fire('Warning', 'Nama harus diisi', 'warning'); return; }
        try {
            await PTSP.api('auth/profile', { method: 'PUT', body: JSON.stringify({name}) });
            Swal.fire('Berhasil', 'Profile diupdate', 'success');
        } catch (e) { Swal.fire('Error', e.message, 'error'); }
    }
    async function changePassword() {
        const oldP = document.getElementById('oldPassword').value;
        const newP = document.getElementById('newPassword').value;
        const conf = document.getElementById('confirmPassword').value;
        if (!oldP || !newP) { Swal.fire('Warning', 'Isi semua field', 'warning'); return; }
        if (newP !== conf) { Swal.fire('Warning', 'Konfirmasi tidak cocok', 'warning'); return; }
        if (newP.length < 6) { Swal.fire('Warning', 'Minimal 6 karakter', 'warning'); return; }
        try {
            await PTSP.api('auth/password', { method: 'PUT', body: JSON.stringify({old_password: oldP, new_password: newP}) });
            Swal.fire('Berhasil', 'Password diubah', 'success');
            document.getElementById('oldPassword').value = '';
            document.getElementById('newPassword').value = '';
            document.getElementById('confirmPassword').value = '';
        } catch (e) { Swal.fire('Error', e.message, 'error'); }
    }
    loadProfile();