let currentPage = 1;
let bsFormModal, bsGenModal, bsBulkPromoteModal, bsBulkGraduateModal;

let _classOptions = [];
let _majorOptions = [];

async function loadClassOptions() {
    try {
        _classOptions = await PTSP.api('classes/options');
    } catch(e) { _classOptions = []; }
}

async function loadMajorOptions() {
    try {
        _majorOptions = await PTSP.api('majors/options');
    } catch(e) { _majorOptions = []; }
}

function populateClassSelect(selectId, selectedId) {
    var sel = document.getElementById(selectId);
    if (!sel) return;
    sel.innerHTML = '<option value="">Pilih kelas...</option>' + _classOptions.map(function(c) {
        return '<option value="' + c.id + '"' + (String(c.id) === String(selectedId) ? ' selected' : '') + '>' + PTSP.esc(c.label || (c.level + ' ' + c.group_number)) + ' (' + PTSP.esc(c.academic_year || '') + ')</option>';
    }).join('');
    PTSP.initSelect2('#' + selectId);
}

function populateMajorSelect(selectId, selectedId) {
    var sel = document.getElementById(selectId);
    if (!sel) return;
    sel.innerHTML = '<option value="">Pilih jurusan...</option>' + _majorOptions.map(function(m) {
        return '<option value="' + m.id + '"' + (String(m.id) === String(selectedId) ? ' selected' : '') + '>' + PTSP.esc(m.name) + ' (' + PTSP.esc(m.code) + ')</option>';
    }).join('');
    PTSP.initSelect2('#' + selectId);
}

document.addEventListener('DOMContentLoaded', function() {
    bsFormModal       = new bootstrap.Modal(document.getElementById('formModal'));
    bsGenModal        = new bootstrap.Modal(document.getElementById('autoGenModal'));
    bsBulkPromoteModal  = new bootstrap.Modal(document.getElementById('bulkPromoteModal'));
    bsBulkGraduateModal = new bootstrap.Modal(document.getElementById('bulkGraduateModal'));
    Promise.all([loadClassOptions(), loadMajorOptions()]).then(function() { loadStudents(); });
});

async function loadStudents(page) {
    if (page) currentPage = page;
    const q = document.getElementById('searchInput').value;
    const tbody = document.getElementById('tableBody');
    try {
        const res = await PTSP.api('students?page=' + currentPage + '&per_page=' + (window._studentsPerPage || 20) + '&q=' + encodeURIComponent(q));
        const rows = Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
        const pag = res.pagination || null;
        if (!rows.length) { tbody.innerHTML = '<tr><td colspan="8" class="text-secondary">Tidak ada data</td></tr>'; return; }
        tbody.innerHTML = rows.map(s => '<tr><td>'+s.id+'</td><td>'+PTSP.esc(s.name||'-')+'</td><td>'+PTSP.esc(s.nisn||'-')+'</td><td>'+PTSP.esc(s.class_name||'-')+'</td><td>'+PTSP.esc(s.major||'-')+'</td><td>'+PTSP.esc(s.academic_year||'-')+'</td><td><span class="badge '+(s.status==='active'?'text-bg-success':'text-bg-secondary')+'">'+PTSP.esc(s.status||'-')+'</span></td><td><div class="d-flex gap-1"><button class="btn btn-sm btn-outline-primary" onclick="viewStudent('+s.id+')">Detail</button><button class="btn btn-sm btn-outline-warning" onclick="editStudent('+s.id+')">Edit</button><button class="btn btn-sm btn-outline-success" onclick="printStudentCard('+s.id+')" title="Print Kartu"><i class="bi bi-credit-card"></i></button><button class="btn btn-sm btn-outline-danger" onclick="deleteStudent('+s.id+')"><i class="bi bi-trash"></i></button></div></td></tr>').join('');
        PTSP.renderPagination(pag, loadStudents, 'paginationWrap', function(lim) { window._studentsPerPage = lim; currentPage = 1; loadStudents(); });
    } catch(e) { tbody.innerHTML = '<tr><td colspan="8"><div class="alert alert-warning mb-0">' + PTSP.esc(e.message) + '</div></td></tr>'; }
}

async function loadUserOptions(selectId, selectedId) {
    try {
        const users = await PTSP.api('students/available-users');
        const sel = document.getElementById(selectId);
        sel.innerHTML = '<option value="">Pilih user...</option>' + users.map(u => '<option value="'+u.id+'"'+(String(u.id)===String(selectedId)?' selected':'')+'>'+PTSP.esc(u.name)+' ('+u.email+')</option>').join('');
        PTSP.initSelect2();
    } catch(e) { console.error(e); }
}

function openForm(mode, data) {
    document.getElementById('formTitle').textContent = mode==='edit' ? 'Edit Siswa' : 'Tambah Siswa';
    document.getElementById('formId').value = data?.id || '';
    document.getElementById('formNisn').value = data?.nisn || '';
    document.getElementById('formGender').value = data?.gender || '';
    document.getElementById('formBirthPlace').value = data?.birth_place || '';
    document.getElementById('formBirthDate').value = data?.birth_date || '';
    document.getElementById('formClassName').value = data?.class_name || '';
    document.getElementById('formMajor').value = data?.major || '';
    populateClassSelect('formClassId', data?.class_id || '');
    populateMajorSelect('formMajorId', data?.major_id || '');
    document.getElementById('formAcademicYear').value = data?.academic_year || '';
    document.getElementById('formGuardianName').value = data?.guardian_name || '';
    document.getElementById('formGuardianPhone').value = data?.guardian_phone || '';
    document.getElementById('formAddress').value = data?.address || '';
    document.getElementById('formRt').value = data?.rt || '';
    document.getElementById('formRw').value = data?.rw || '';
    document.getElementById('formVillage').value = data?.village || '';
    document.getElementById('formDistrict').value = data?.district || '';
    document.getElementById('formCity').value = data?.city || '';
    document.getElementById('formProvince').value = data?.province || '';
    document.getElementById('formPostalCode').value = data?.postal_code || '';
    loadUserOptions('formUserId', data?.user_id);
    bsFormModal.show();
}

async function saveForm() {
    const id = document.getElementById('formId').value;
    const userId = parseInt(document.getElementById('formUserId').value) || 0;
    const nisn = document.getElementById('formNisn').value.trim();
    if (!userId) { Swal.fire('Warning', 'User ID harus dipilih', 'warning'); return; }
    if (!nisn) { Swal.fire('Warning', 'NISN harus diisi', 'warning'); return; }
    const body = {
        user_id: userId, nisn: nisn,
        gender: document.getElementById('formGender').value,
        birth_place: document.getElementById('formBirthPlace').value,
        birth_date: document.getElementById('formBirthDate').value,
        class_id: parseInt(document.getElementById('formClassId').value) || null,
        major_id: parseInt(document.getElementById('formMajorId').value) || null,
        class_name: document.getElementById('formClassName').value,
        major: document.getElementById('formMajor').value,
        academic_year: document.getElementById('formAcademicYear').value,
        guardian_name: document.getElementById('formGuardianName').value,
        guardian_phone: document.getElementById('formGuardianPhone').value,
        address: document.getElementById('formAddress').value,
        rt: document.getElementById('formRt').value,
        rw: document.getElementById('formRw').value,
        village: document.getElementById('formVillage').value,
        district: document.getElementById('formDistrict').value,
        city: document.getElementById('formCity').value,
        province: document.getElementById('formProvince').value,
        postal_code: document.getElementById('formPostalCode').value,
    };
    try {
        await PTSP.api(id ? 'students/'+id : 'students', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
        bsFormModal.hide();
        Swal.fire('Berhasil', 'Data siswa tersimpan', 'success');
        loadStudents();
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

async function deleteStudent(id) {
    const r = await Swal.fire({ title: 'Hapus siswa ini?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Ya' });
    if (!r.isConfirmed) return;
    try { await PTSP.api('students/'+id, {method:'DELETE'}); Swal.fire('Berhasil','Dihapus','success'); loadStudents(); } catch(e) { Swal.fire('Error',e.message,'error'); }
}

async function editStudent(id) {
    try {
        const s = await PTSP.api('students/' + id);
        console.log('editStudent data:', JSON.stringify(s, null, 2));
        openForm('edit', s);
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
}

async function viewStudent(id) {
    try {
        const s = await PTSP.api('students/'+id);
        let html = '<b>NISN:</b> '+s.nisn+'<br><b>Kelas:</b> '+(s.class_name||'-')+'<br><b>Jurusan:</b> '+(s.major||'-')+'<br><b>Status:</b> '+(s.status||'-');
        if (s.history?.length) { html += '<hr><b>Histori:</b><ul>' + s.history.map(h => '<li>'+h.academic_year+': '+h.class_name+' ('+h.status+')</li>').join('') + '</ul>'; }
        if (s.parents?.length) { html += '<hr><b>Orang Tua:</b><ul>' + s.parents.map(p => '<li>'+(p.name||'-')+' ('+p.relationship_type+')</li>').join('') + '</ul>'; }
        Swal.fire({ title: s.name || 'Siswa', html: html, width: 600 });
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
        const result = await PTSP.api('auth/generate-users', { method: 'POST', body: JSON.stringify({ role: 'siswa', count: count, password: password, prefix: 'siswa' }) });
        bsGenModal.hide();
        Swal.fire('Berhasil', result.message + '\nPassword: ' + (result.default_password||password), 'success');
        loadUserOptions('formUserId');
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

// ===== Export / Import CSV =====

async function exportSiswa() {
    try {
        const token = localStorage.getItem('ptsp_jwt') || '';
        const res = await fetch(PTSP.API_BASE + '/students/export', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        if (!res.ok) throw new Error('Export gagal: ' + res.status);
        const blob = await res.blob();
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = 'siswa-export-' + new Date().toISOString().slice(0,10) + '.xlsx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
}

async function importSiswa(input) {
    const file = input.files[0];
    if (!file) return;
    input.value = '';

    const { isConfirmed, value: overwrite } = await Swal.fire({
        title: 'Import Siswa',
        html: '<p style="font-size:.9rem">File: <b>' + file.name + '</b></p>' +
              '<p style="font-size:.85rem;color:#555">Kolom wajib: <code>nisn, nama, email</code><br>Kolom opsional: gender, birth_place, birth_date, class_name, major, academic_year, guardian_name, guardian_phone, address<br><b>Format: XLSX atau CSV</b></p>' +
              '<div class="form-check mt-2 text-start"><input class="form-check-input" type="checkbox" id="swOverwrite"><label class="form-check-label" for="swOverwrite">Timpa data jika NISN sudah ada</label></div>',
        showCancelButton: true,
        confirmButtonText: 'Import',
        cancelButtonText: 'Batal',
        preConfirm: () => document.getElementById('swOverwrite').checked,
    });

    if (!isConfirmed) return;

    const resultEl = document.getElementById('importResultSiswa');
    resultEl.style.display = 'block';
    resultEl.innerHTML = '<div class="alert alert-info py-2">Mengimport data...</div>';

    try {
        const formData = new FormData();
        formData.append('file', file);
        const token = localStorage.getItem('ptsp_jwt') || '';
        const url = PTSP.API_BASE + '/students/import' + (overwrite ? '?overwrite=1' : '');
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token },
            body: formData,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Import gagal');

        let html = '<div class="alert alert-success py-2">' + (data.format === 'EMIS' ? '<span class="badge text-bg-info me-1">Format EMIS</span>' : '') + '<b>' + (data.message || 'Selesai') + '</b>';
        if (data.errors?.length) {
            html += '<br><small class="text-danger">' + data.errors.slice(0,5).join('<br>') + (data.errors.length > 5 ? '<br>...dan ' + (data.errors.length - 5) + ' error lainnya' : '') + '</small>';
        }
        html += '</div>';
        resultEl.innerHTML = html;
        loadStudents();
    } catch(e) {
        resultEl.innerHTML = '<div class="alert alert-danger py-2">' + PTSP.esc(e.message) + '</div>';
    }
}

// ===== Bulk Promote =====

function openBulkPromote() {
    document.getElementById('proSrcClass').value = '';
    document.getElementById('proSrcYear').value  = '';
    document.getElementById('proSrcMajor').value = '';
    document.getElementById('proDstClass').value = '';
    document.getElementById('proDstYear').value  = '';
    document.getElementById('proResult').innerHTML = '';
    bsBulkPromoteModal.show();
}

async function doBulkPromote() {
    const srcClass = document.getElementById('proSrcClass').value.trim();
    const srcYear  = document.getElementById('proSrcYear').value.trim();
    const srcMajor = document.getElementById('proSrcMajor').value.trim();
    const dstClass = document.getElementById('proDstClass').value.trim();
    const dstYear  = document.getElementById('proDstYear').value.trim();

    if (!srcClass || !srcYear || !dstClass || !dstYear) {
        Swal.fire('Warning', 'Semua field wajib (kecuali jurusan) harus diisi', 'warning');
        return;
    }

    const resEl = document.getElementById('proResult');
    resEl.innerHTML = '<div class="alert alert-info py-2">Memproses...</div>';

    try {
        const body = { class_name: srcClass, academic_year: srcYear, new_class: dstClass, new_academic_year: dstYear };
        if (srcMajor) body.major = srcMajor;
        const data = await PTSP.api('students/bulk-promote', { method: 'POST', body: JSON.stringify(body) });

        let html = '<div class="alert alert-success py-2">' + (data.format === 'EMIS' ? '<span class="badge text-bg-info me-1">Format EMIS</span>' : '') + '<b>' + (data.message || 'Selesai') + '</b>';
        if (data.errors?.length) {
            html += '<br><small class="text-danger">' + data.errors.slice(0,5).join('<br>') + '</small>';
        }
        html += '</div>';
        resEl.innerHTML = html;
        loadStudents();
    } catch(e) {
        resEl.innerHTML = '<div class="alert alert-danger py-2">' + PTSP.esc(e.message) + '</div>';
    }
}

// ===== Bulk Graduate =====

function openBulkGraduate() {
    document.getElementById('gradClass').value = '';
    document.getElementById('gradYear').value  = '';
    document.getElementById('gradMajor').value = '';
    document.getElementById('gradResult').innerHTML = '';
    bsBulkGraduateModal.show();
}

async function doBulkGraduate() {
    const cls   = document.getElementById('gradClass').value.trim();
    const year  = document.getElementById('gradYear').value.trim();
    const major = document.getElementById('gradMajor').value.trim();

    if (!cls || !year) { Swal.fire('Warning', 'Kelas dan Tahun Ajaran wajib diisi', 'warning'); return; }

    const r = await Swal.fire({
        title: 'Konfirmasi Lulus Massal',
        html: 'Tandai <b>semua siswa kelas ' + cls + ' (' + year + ')</b> sebagai Lulus?<br><small class="text-danger">Tindakan ini tidak dapat dibalik secara massal.</small>',
        icon: 'warning', showCancelButton: true, confirmButtonText: 'Ya, Luluskan', cancelButtonText: 'Batal',
    });
    if (!r.isConfirmed) return;

    const resEl = document.getElementById('gradResult');
    resEl.innerHTML = '<div class="alert alert-info py-2">Memproses...</div>';

    try {
        const body = { class_name: cls, academic_year: year };
        if (major) body.major = major;
        const data = await PTSP.api('students/bulk-graduate', { method: 'POST', body: JSON.stringify(body) });

        let html = '<div class="alert alert-success py-2">' + (data.format === 'EMIS' ? '<span class="badge text-bg-info me-1">Format EMIS</span>' : '') + '<b>' + (data.message || 'Selesai') + '</b>';
        if (data.errors?.length) {
            html += '<br><small class="text-danger">' + data.errors.slice(0,5).join('<br>') + '</small>';
        }
        html += '</div>';
        resEl.innerHTML = html;
        requireAuth('user.manage').then(me => { if (!me) return; loadStudents(); });
    } catch(e) {
        resEl.innerHTML = '<div class="alert alert-danger py-2">' + PTSP.esc(e.message) + '</div>';
    }
}

// ===== Print Kartu Pelajar =====

async function printStudentCard(id) {
    try {
        const s = await PTSP.api('students/' + id + '/card');

        const genderMap = { L: 'Laki-laki', P: 'Perempuan' };
        const parentsHtml = (s.parents || []).map(p =>
            `<div style="font-size:.8rem;margin-top:4px"><b>${p.relationship_type||'Wali'}:</b> ${p.parent_name||'-'} ${p.parent_phone ? '('+p.parent_phone+')' : ''}</div>`
        ).join('');

        const cardHtml = `
        <div id="studentCardPrint" style="
            width:340px;min-height:200px;border-radius:14px;overflow:hidden;
            background:linear-gradient(135deg,#17344b 0%,#1f6f65 100%);
            color:#fff;font-family:'Segoe UI',sans-serif;box-shadow:0 4px 24px #0003;
        ">
            <div style="padding:14px 16px 10px;border-bottom:1px solid rgba(255,255,255,.15)">
                <div style="font-size:.65rem;letter-spacing:2px;text-transform:uppercase;opacity:.7">${s.school_name||'PTSP'}</div>
                <div style="font-size:.9rem;font-weight:700;margin-top:2px">Kartu Pelajar</div>
            </div>
            <div style="display:flex;gap:14px;padding:14px 16px">
                <div style="width:64px;height:80px;background:rgba(255,255,255,.15);border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0">
                    <i class="bi bi-person-fill" style="font-size:2.5rem;opacity:.7"></i>
                </div>
                <div style="flex:1;min-width:0">
                    <div style="font-size:1.05rem;font-weight:700;word-break:break-word">${s.name||'-'}</div>
                    <div style="font-size:.75rem;opacity:.75;margin-top:2px">NISN: ${s.nisn||'-'}</div>
                    <div style="font-size:.8rem;margin-top:6px">
                        <div><b>Kelas:</b> ${s.class_name||'-'} &bull; ${s.major||'-'}</div>
                        <div><b>T.A.:</b> ${s.academic_year||'-'}</div>
                        <div><b>L/P:</b> ${genderMap[s.gender]||s.gender||'-'}</div>
                        <div><b>TTL:</b> ${s.birth_place||'-'}, ${s.birth_date||'-'}</div>
                    </div>
                </div>
            </div>
            ${parentsHtml ? '<div style="padding:6px 16px 12px;font-size:.78rem;border-top:1px solid rgba(255,255,255,.1)">'+parentsHtml+'</div>' : ''}
            <div style="padding:8px 16px;background:rgba(0,0,0,.2);font-size:.65rem;opacity:.6;text-align:right">Dicetak: ${s.printed_at||'-'}</div>
        </div>`;

        const { isConfirmed } = await Swal.fire({
            title: 'Kartu Pelajar',
            html: '<div style="display:flex;justify-content:center">' + cardHtml + '</div>',
            showCancelButton: true,
            confirmButtonText: '<i class="bi bi-printer me-1"></i>Print',
            cancelButtonText: 'Tutup',
            width: 440,
        });

        if (isConfirmed) {
            const w = window.open('', '_blank', 'width=420,height=350');
            w.document.write(`<!DOCTYPE html><html><head><title>Kartu - ${s.name}</title>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css">
            <style>body{margin:20px;background:#f0f4f8}@media print{body{margin:0;background:#fff}}</style>
            </head><body>${cardHtml}<script>window.onload=function(){window.print();window.close()}<\/script></body></html>`);
            w.document.close();
        }
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
}