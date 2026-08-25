    let bsModal;
    let _wmPage = 1;
    let _wmPerPage = 20;
    document.addEventListener('DOMContentLoaded', function() {
        bsModal = new bootstrap.Modal(document.getElementById('formModal'));
        loadData();
    });

    async function loadData(page) {
        if (page) _wmPage = page;
        try {
            const response = await PTSP.api('wali-murid?page=' + _wmPage + '&per_page=' + _wmPerPage);
            const rows = Array.isArray(response.data) ? response.data : (Array.isArray(response) ? response : []);
            const pag = response.pagination || null;
            const tb = document.getElementById('tableBody');
            if (!rows.length) { tb.innerHTML = '<tr><td colspan="8" class="text-secondary">Belum ada data</td></tr>'; PTSP.renderPagination(pag, function(p) { _wmPage = p; loadData(); }, 'wmPaginationWrap', function(lim) { _wmPerPage = lim; _wmPage = 1; loadData(); }); return; }
            tb.innerHTML = rows.map(r => `
                <tr>
                    <td>${r.id}</td>
                    <td>${PTSP.esc(r.parent_name||'-')}</td>
                    <td>${PTSP.esc(r.parent_email||'-')}</td>
                    <td>${PTSP.esc(r.student_name||'-')}</td>
                    <td>${PTSP.esc(r.nisn||'-')}</td>
                    <td>${PTSP.esc(r.class_name||'-')}</td>
                    <td>${PTSP.esc(r.relationship_type||'-')}</td>
                    <td><button class="btn btn-outline-danger btn-sm" onclick="deleteData(${r.id})"><i class="bi bi-trash"></i></button></td>
                </tr>
            `).join('');
            PTSP.renderPagination(pag, function(p) { _wmPage = p; loadData(); }, 'wmPaginationWrap', function(lim) { _wmPerPage = lim; _wmPage = 1; loadData(); });
        } catch (e) { Swal.fire('Error', e.message, 'error'); }
    }

    async function openForm() {
        try {
            const [parents, students] = await Promise.all([PTSP.api('wali-murid/available-parents'), PTSP.api('wali-murid/available-students')]);
            const parentSelect = document.getElementById('formParentId');
            const studentSelect = document.getElementById('formStudentId');
            parentSelect.innerHTML = '<option value="">Pilih wali murid...</option>' + parents.map(p => `<option value="${p.id}">${PTSP.esc(p.name)} (${p.email})</option>`).join('');
            studentSelect.innerHTML = '<option value="">Pilih siswa...</option>' + students.map(s => `<option value="${s.id}">${PTSP.esc(s.name||'-')} - ${s.nisn||''} (${s.class_name||''})</option>`).join('');
            PTSP.initSelect2();
            bsModal.show();
        } catch (e) { Swal.fire('Error', e.message, 'error'); }
    }

    async function saveData() {
        const parentUserId = parseInt(document.getElementById('formParentId').value) || 0;
        const studentId = parseInt(document.getElementById('formStudentId').value) || 0;
        const relationshipType = document.getElementById('formRelType').value;
        if (!parentUserId || !studentId) { Swal.fire('Warning', 'Pilih wali dan siswa', 'warning'); return; }
        try {
            await PTSP.api('wali-murid', { method: 'POST', body: JSON.stringify({parent_user_id: parentUserId, student_id: studentId, relationship_type: relationshipType}) });
            bsModal.hide();
            Swal.fire('Berhasil', 'Relasi ditambahkan', 'success');
            loadData();
        } catch (e) { Swal.fire('Error', e.message, 'error'); }
    }

    async function deleteData(id) {
        const result = await Swal.fire({ title: 'Hapus?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Ya' });
        if (!result.isConfirmed) return;
        try {
            await PTSP.api('wali-murid/' + id, { method: 'DELETE' });
            Swal.fire('Berhasil', 'Relasi dihapus', 'success');
            requireAuth('user.manage').then(me => { if (!me) return; loadData(); });
        } catch (e) { Swal.fire('Error', e.message, 'error'); }
    }