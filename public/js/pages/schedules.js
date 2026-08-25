    let userCache = [];
    let serviceCache = [];
    let scheduleData = [];

    async function loadOptions() {
        try {
            const [users, svcRaw] = await Promise.all([
                PTSP.api('students/available-users'),
                PTSP.api('services')
            ]);
            userCache = users;
            const uSel = document.getElementById('scUserId');
            uSel.innerHTML = '<option value=""></option>' + users.map(u => '<option value="'+u.id+'">'+PTSP.esc(u.name)+' ('+u.email+')</option>').join('');

            serviceCache = Array.isArray(svcRaw.data) ? svcRaw.data : (Array.isArray(svcRaw) ? svcRaw : []);
            const sSel = document.getElementById('scServiceId');
            sSel.innerHTML = '<option value=""></option>' + serviceCache.map(s => '<option value="'+s.id+'">'+PTSP.esc(s.name)+'</option>').join('');
        } catch(e) { console.error('loadOptions', e); }
        PTSP.initSelect2();
    }

    async function loadSchedules() {
        const target = document.getElementById('scheduleList');
        target.innerHTML = '<div class="small text-secondary">Memuat jadwal...</div>';
        try {
            scheduleData = PTSP.extractData(await PTSP.api('schedules'));
            renderCalendar(scheduleData);
            if (!scheduleData.length) { target.innerHTML = '<div class="small text-secondary">Belum ada jadwal.</div>'; return; }
            const userName = (uid) => { const u = userCache.find(x => String(x.id)===String(uid)); return u ? u.name : 'User #'+uid; };
            const svcName  = (sid) => { const s = serviceCache.find(x => String(x.id)===String(sid)); return s ? s.name : (sid ? 'Layanan #'+sid : '-'); };
            const recBadge = (r) => r && r !== 'none' ? `<span class="badge text-bg-info ms-1">${r}</span>` : '';
            target.innerHTML = scheduleData.map(s => `
                <div class="border rounded-3 p-2 mb-2 d-flex justify-content-between align-items-start">
                    <div>
                        <div class="fw-semibold">${PTSP.esc(s.title||'-')}${recBadge(s.recurrence)}</div>
                        <div class="small text-secondary">User: ${PTSP.esc(userName(s.user_id))} &bull; Layanan: ${PTSP.esc(svcName(s.service_id))}</div>
                        <div class="small">${PTSP.esc(s.start_at||'-')} &rarr; ${PTSP.esc(s.end_at||'-')}</div>
                    </div>
                    <div class="d-flex gap-1">
                        <button class="btn btn-sm btn-outline-primary" onclick="editSchedule(${s.id})">Edit</button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteSchedule(${s.id})">Hapus</button>
                    </div>
                </div>`).join('');
        } catch(error) { target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>'; }
    }

    function renderCalendar(schedules) {
        const cal = document.getElementById('scheduleCalendar');
        if (!schedules.length) { cal.innerHTML = '<div class="small text-secondary px-2">Tidak ada jadwal.</div>'; return; }
        // Group by date
        const byDate = {};
        schedules.forEach(s => {
            const d = (s.start_at||'').slice(0,10);
            if (!byDate[d]) byDate[d] = [];
            byDate[d].push(s);
        });
        const dates = Object.keys(byDate).sort();
        cal.innerHTML = '<div class="d-flex flex-wrap gap-2">' + dates.map(d => `
            <div class="border rounded-2 p-2" style="min-width:120px">
                <div class="small fw-bold text-success mb-1">${d}</div>
                ${byDate[d].map(s => `<div class="small">${PTSP.esc(s.title||'-')}</div>`).join('')}
            </div>`).join('') + '</div>';
    }

    function editSchedule(id) {
        const s = scheduleData.find(x => x.id == id);
        if (!s) return;
        document.getElementById('editScheduleId').value = id;
        document.getElementById('scTitle').value = s.title || '';
        document.getElementById('scStart').value = (s.start_at||'').replace(' ','T').slice(0,16);
        document.getElementById('scEnd').value = (s.end_at||'').replace(' ','T').slice(0,16);
        document.getElementById('scRecurrence').value = s.recurrence || 'none';
        document.getElementById('scRecurrenceEnd').value = s.recurrence_end || '';
        document.getElementById('recurrenceEndGroup').classList.toggle('d-none', !s.recurrence || s.recurrence === 'none');
        document.getElementById('scheduleFormTitle').textContent = 'Edit Jadwal';
        document.getElementById('saveScheduleBtn').textContent = 'Update Jadwal';
        document.getElementById('cancelEditScheduleBtn').classList.remove('d-none');
        if (window.jQuery) {
            jQuery('#scUserId').val(s.user_id).trigger('change');
            jQuery('#scServiceId').val(s.service_id).trigger('change');
        }
        document.getElementById('scheduleResult').textContent = '';
    }

    function cancelEdit() {
        document.getElementById('editScheduleId').value = '';
        document.getElementById('scTitle').value = '';
        document.getElementById('scStart').value = '';
        document.getElementById('scEnd').value = '';
        document.getElementById('scRecurrence').value = 'none';
        document.getElementById('scRecurrenceEnd').value = '';
        document.getElementById('recurrenceEndGroup').classList.add('d-none');
        document.getElementById('scheduleFormTitle').textContent = 'Tambah Jadwal';
        document.getElementById('saveScheduleBtn').textContent = 'Simpan Jadwal';
        document.getElementById('cancelEditScheduleBtn').classList.add('d-none');
        if (window.jQuery) {
            jQuery('#scUserId').val('').trigger('change');
            jQuery('#scServiceId').val('').trigger('change');
        }
    }

    async function deleteSchedule(id) {
        const conf = await Swal.fire({ title: 'Hapus jadwal ini?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Hapus', cancelButtonText: 'Batal' });
        if (!conf.isConfirmed) return;
        try {
            await PTSP.api('schedules/' + id, { method: 'DELETE' });
            Swal.fire('Dihapus', 'Jadwal berhasil dihapus.', 'success');
            await loadSchedules();
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    }

    document.getElementById('scRecurrence').addEventListener('change', (e) => {
        document.getElementById('recurrenceEndGroup').classList.toggle('d-none', e.target.value === 'none');
    });

    document.getElementById('saveScheduleBtn').addEventListener('click', async () => {
        const out = document.getElementById('scheduleResult');
        const editId = document.getElementById('editScheduleId').value;
        const recurrence = document.getElementById('scRecurrence').value;
        const payload = {
            user_id: Number(jQuery ? jQuery('#scUserId').val() : document.getElementById('scUserId').value),
            service_id: Number(jQuery ? jQuery('#scServiceId').val() : document.getElementById('scServiceId').value) || null,
            title: document.getElementById('scTitle').value.trim(),
            start_at: document.getElementById('scStart').value,
            end_at: document.getElementById('scEnd').value,
            is_available: 1,
            recurrence,
            recurrence_end: recurrence !== 'none' ? (document.getElementById('scRecurrenceEnd').value || null) : null,
        };
        if (!payload.user_id || !payload.title || !payload.start_at || !payload.end_at) { out.textContent = 'Lengkapi semua field wajib.'; return; }
        try {
            if (editId) {
                await PTSP.api('schedules/' + editId, { method: 'PUT', body: JSON.stringify(payload) });
                out.textContent = 'Jadwal diperbarui.';
                cancelEdit();
            } else {
                await PTSP.api('schedules', { method: 'POST', body: JSON.stringify(payload) });
                out.textContent = 'Jadwal tersimpan.';
                cancelEdit();
            }
            await loadSchedules();
        } catch(error) {
            out.textContent = error.message;
        }
    });

    document.getElementById('cancelEditScheduleBtn').addEventListener('click', cancelEdit);
    document.getElementById('reloadSchedules').addEventListener('click', loadSchedules);
    requireAuth('schedule.manage').then(me => { if (!me) return; Promise.all([loadOptions(), loadSchedules()]); });