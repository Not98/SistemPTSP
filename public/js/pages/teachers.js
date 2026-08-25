let currentPage = 1;
let bsFormModal, bsGenModal;

document.addEventListener('DOMContentLoaded', function() {
    bsFormModal = new bootstrap.Modal(document.getElementById('formModal'));
    bsGenModal = new bootstrap.Modal(document.getElementById('autoGenModal'));
    loadTeachers();
});

async function loadTeachers(page) {
    if (page) currentPage = page;
    const q = document.getElementById('searchInput').value;
    const tbody = document.getElementById('tableBody');
    try {
        const res = await PTSP.api('teachers?page=' + currentPage + '&per_page=' + (window._teachersPerPage || 20) + '&q=' + encodeURIComponent(q));
        const rows = Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
        const pag = res.pagination || null;
        if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="text-secondary">Tidak ada data</td></tr>'; return; }
        tbody.innerHTML = rows.map(t => '<tr><td>'+t.id+'</td><td>'+PTSP.esc(t.name||'-')+'</td><td>'+PTSP.esc(t.nip||'-')+'</td><td>'+PTSP.esc(t.position||'-')+'</td><td>'+PTSP.esc(t.subject||'-')+'</td><td>'+PTSP.esc(t.employment_status||'-')+'</td><td><div class="d-flex gap-1"><button class="btn btn-sm btn-outline-primary" onclick="viewTeacher('+t.id+')">Detail</button><button class="btn btn-sm btn-outline-warning" onclick="openForm(\'edit\','+JSON.stringify(t).replace(/"/g,'&quot;')+')">Edit</button><button class="btn btn-sm btn-outline-danger" onclick="deleteTeacher('+t.id+')"><i class="bi bi-trash"></i></button></div></td></tr>').join('');
        PTSP.renderPagination(pag, loadTeachers, 'paginationWrap', function(lim) { window._teachersPerPage = lim; currentPage = 1; loadTeachers(); });
    } catch(e) { tbody.innerHTML = '<tr><td colspan="7"><div class="alert alert-warning mb-0">' + PTSP.esc(e.message) + '</div></td></tr>'; }
}

async function loadUserOptions(selectId, selectedId) {
    try {
        const users = await PTSP.api('teachers/available-users');
        const sel = document.getElementById(selectId);
        sel.innerHTML = '<option value="">Pilih user...</option>' + users.map(u => '<option value="'+u.id+'"'+(String(u.id)===String(selectedId)?' selected':'')+'>'+PTSP.esc(u.name)+' ('+u.email+')</option>').join('');
        PTSP.initSelect2();
    } catch(e) { console.error(e); }
}

function openForm(mode, data) {
    document.getElementById('formTitle').textContent = mode==='edit' ? 'Edit Guru' : 'Tambah Guru';
    document.getElementById('formId').value = data?.id || '';
    document.getElementById('formNip').value = data?.nip || '';
    document.getElementById('formGender').value = data?.gender || '';
    document.getElementById('formBirthPlace').value = data?.birth_place || '';
    document.getElementById('formBirthDate').value = data?.birth_date || '';
    document.getElementById('formPosition').value = data?.position || '';
    document.getElementById('formSubject').value = data?.subject || '';
    document.getElementById('formEmployment').value = data?.employment_status || '';
    document.getElementById('formEducation').value = data?.education || '';
    document.getElementById('formAddress').value = data?.address || '';
    loadUserOptions('formUserId', data?.user_id);
    bsFormModal.show();
}

async function saveForm() {
    const id = document.getElementById('formId').value;
    const userId = parseInt(document.getElementById('formUserId').value) || 0;
    const nip = document.getElementById('formNip').value.trim();
    if (!userId) { Swal.fire('Warning', 'User ID harus dipilih', 'warning'); return; }
    if (!nip) { Swal.fire('Warning', 'NIP harus diisi', 'warning'); return; }
    const body = {
        user_id: userId, nip: nip,
        gender: document.getElementById('formGender').value,
        birth_place: document.getElementById('formBirthPlace').value,
        birth_date: document.getElementById('formBirthDate').value,
        position: document.getElementById('formPosition').value,
        subject: document.getElementById('formSubject').value,
        employment_status: document.getElementById('formEmployment').value,
        education: document.getElementById('formEducation').value,
        address: document.getElementById('formAddress').value,
    };
    try {
        await PTSP.api(id ? 'teachers/'+id : 'teachers', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
        bsFormModal.hide();
        Swal.fire('Berhasil', 'Data guru tersimpan', 'success');
        loadTeachers();
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

async function deleteTeacher(id) {
    const r = await Swal.fire({ title: 'Hapus guru ini?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Ya' });
    if (!r.isConfirmed) return;
    try { await PTSP.api('teachers/'+id, {method:'DELETE'}); Swal.fire('Berhasil','Dihapus','success'); loadTeachers(); } catch(e) { Swal.fire('Error',e.message,'error'); }
}

async function viewTeacher(id) {
    try {
        const t = await PTSP.api('teachers/'+id);
        Swal.fire({ title: t.name || 'Guru', html: '<b>NIP:</b> '+t.nip+'<br><b>Jabatan:</b> '+(t.position||'-')+'<br><b>Pelajaran:</b> '+(t.subject||'-')+'<br><b>Kepegawaian:</b> '+(t.employment_status||'-')+'<br><b>Pendidikan:</b> '+(t.education||'-'), width: 500 });
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
}

function openAutoGenerate() {
    document.getElementById('genCount').value = 1;
    document.getElementById('genPassword').value = 'Sekolah123!';
    bsGenModal.show();
}

async function doAutoGenerate() {
    const count = parseInt(document.getElementById('genCount').value) || 1;
    const password = document.getElementById('genPassword').value.trim();
    if (!password) { Swal.fire('Warning', 'Password harus diisi', 'warning'); return; }
    try {
        const result = await PTSP.api('auth/generate-users', { method: 'POST', body: JSON.stringify({ role: 'guru_gtk', count: count, password: password, prefix: 'guru' }) });
        bsGenModal.hide();
        Swal.fire('Berhasil', result.message + '\nPassword: ' + (result.default_password||password), 'success');
        loadUserOptions('formUserId');
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

// ===== Export / Import CSV =====

async function exportGuru() {
    try {
        const token = localStorage.getItem('ptsp_jwt') || '';
        const res = await fetch(PTSP.API_BASE + '/teachers/export', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        if (!res.ok) throw new Error('Export gagal: ' + res.status);
        const blob = await res.blob();
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = 'guru-export-' + new Date().toISOString().slice(0,10) + '.xlsx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
}

async function importGuru(input) {
    const file = input.files[0];
    if (!file) return;
    input.value = '';

    const { isConfirmed, value: overwrite } = await Swal.fire({
        title: 'Import Guru',
        html: '<p style="font-size:.9rem">File: <b>' + file.name + '</b></p>' +
              '<p style="font-size:.85rem;color:#555">Kolom wajib: <code>nip, nama, email</code><br>Kolom opsional: gender, birth_place, birth_date, position, subject, employment_status, education, address<br><b>Format: XLSX atau CSV</b></p>' +
              '<div class="form-check mt-2 text-start"><input class="form-check-input" type="checkbox" id="swOverwriteGuru"><label class="form-check-label" for="swOverwriteGuru">Timpa data jika NIP sudah ada</label></div>',
        showCancelButton: true,
        confirmButtonText: 'Import',
        cancelButtonText: 'Batal',
        preConfirm: () => document.getElementById('swOverwriteGuru').checked,
    });

    if (!isConfirmed) return;

    const resultEl = document.getElementById('importResultGuru');
    resultEl.style.display = 'block';
    resultEl.innerHTML = '<div class="alert alert-info py-2">Mengimport data...</div>';

    try {
        const formData = new FormData();
        formData.append('file', file);
        const token = localStorage.getItem('ptsp_jwt') || '';
        const url = PTSP.API_BASE + '/teachers/import' + (overwrite ? '?overwrite=1' : '');
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token },
            body: formData,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Import gagal');

        let html = '<div class="alert alert-success py-2"><b>' + (data.message || 'Selesai') + '</b>';
        if (data.errors?.length) {
            html += '<br><small class="text-danger">' + data.errors.slice(0,5).join('<br>') + (data.errors.length > 5 ? '<br>...dan ' + (data.errors.length - 5) + ' error lainnya' : '') + '</small>';
        }
        html += '</div>';
        resultEl.innerHTML = html;
        requireAuth('user.manage').then(me => { if (!me) return; loadTeachers(); });
    } catch(e) {
        resultEl.innerHTML = '<div class="alert alert-danger py-2">' + PTSP.esc(e.message) + '</div>';
    }
}