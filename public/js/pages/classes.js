let bsMajorModal, bsClassModal;
let _classPage = 1;
let _classPerPage = 20;
let _majorsCache = [];
let _teacherUsersCache = [];

document.addEventListener('DOMContentLoaded', function() {
    bsMajorModal = new bootstrap.Modal(document.getElementById('majorFormModal'));
    bsClassModal = new bootstrap.Modal(document.getElementById('classFormModal'));
    loadAll();
});

async function loadAll() {
    await Promise.all([loadMajors(), loadTeacherUsers()]);
    loadClasses();
}

// ═══════════════════════════════════════
//  MAJORS
// ═══════════════════════════════════════
async function loadMajors() {
    var target = document.getElementById('majorList');
    try {
        var rows = await PTSP.api('majors');
        _majorsCache = Array.isArray(rows) ? rows : [];
        if (!_majorsCache.length) {
            target.innerHTML = '<div class="text-secondary small">Belum ada jurusan.</div>';
            return;
        }
        target.innerHTML = _majorsCache.map(function(m) {
            var badge = Number(m.is_active) ? '<span class="badge text-bg-success">Aktif</span>' : '<span class="badge text-bg-secondary">Nonaktif</span>';
            return '<div class="border rounded-3 p-2 mb-2 d-flex justify-content-between align-items-center">' +
                '<div><div class="fw-semibold">' + PTSP.esc(m.name) + '</div><div class="small text-secondary">Kode: ' + PTSP.esc(m.code) + ' ' + badge + '</div></div>' +
                '<div class="btn-group btn-group-sm"><button class="btn btn-outline-warning" onclick="editMajor(' + m.id + ')"><i class="bi bi-pencil"></i></button>' +
                '<button class="btn btn-outline-danger" onclick="deleteMajor(' + m.id + ')"><i class="bi bi-trash"></i></button></div></div>';
        }).join('');
        populateClassMajorSelect();
    } catch(e) {
        target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(e.message) + '</div>';
    }
}

function populateClassMajorSelect() {
    var sel = document.getElementById('classFormMajorId');
    if (!sel) return;
    sel.innerHTML = '<option value="">- Umum -</option>' + _majorsCache.filter(function(m) { return Number(m.is_active); }).map(function(m) {
        return '<option value="' + m.id + '">' + PTSP.esc(m.name) + ' (' + PTSP.esc(m.code) + ')</option>';
    }).join('');
}

function openMajorForm(data) {
    document.getElementById('majorFormTitle').textContent = data ? 'Edit Jurusan' : 'Tambah Jurusan';
    document.getElementById('majorFormId').value = (data && data.id) || '';
    document.getElementById('majorFormCode').value = (data && data.code) || '';
    document.getElementById('majorFormName').value = (data && data.name) || '';
    bsMajorModal.show();
}

function editMajor(id) {
    var m = _majorsCache.find(function(x) { return x.id == id; });
    if (m) openMajorForm(m);
}

async function saveMajor() {
    var id = document.getElementById('majorFormId').value;
    var code = document.getElementById('majorFormCode').value.trim();
    var name = document.getElementById('majorFormName').value.trim();
    if (!code || !name) { Swal.fire('Warning', 'Kode dan nama wajib diisi', 'warning'); return; }
    try {
        await PTSP.api(id ? 'majors/' + id : 'majors', {
            method: id ? 'PUT' : 'POST',
            body: JSON.stringify({ code: code, name: name })
        });
        bsMajorModal.hide();
        Swal.fire('Berhasil', 'Data jurusan tersimpan', 'success');
        loadMajors();
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

async function deleteMajor(id) {
    var conf = await Swal.fire({ title: 'Hapus jurusan?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Hapus', cancelButtonText: 'Batal' });
    if (!conf.isConfirmed) return;
    try {
        await PTSP.api('majors/' + id, { method: 'DELETE' });
        Swal.fire('Berhasil', 'Jurusan dihapus', 'success');
        loadMajors();
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

// ═══════════════════════════════════════
//  TEACHER USERS (for homeroom select)
// ═══════════════════════════════════════
async function loadTeacherUsers() {
    try {
        _teacherUsersCache = await PTSP.api('teachers/available-users');
    } catch(e) { _teacherUsersCache = []; }
}

function populateTeacherSelect(selectedId) {
    var sel = document.getElementById('classFormTeacherId');
    if (!sel) return;
    sel.innerHTML = '<option value="">- Tidak ada -</option>' + (_teacherUsersCache || []).map(function(u) {
        return '<option value="' + u.id + '"' + (String(u.id) === String(selectedId) ? ' selected' : '') + '>' + PTSP.esc(u.name) + ' (' + PTSP.esc(u.email || '') + ')</option>';
    }).join('');
    PTSP.initSelect2('#classFormTeacherId');
}

// ═══════════════════════════════════════
//  CLASSES
// ═══════════════════════════════════════
async function loadClasses(page) {
    if (page) _classPage = page;
    var tbody = document.getElementById('classTableBody');
    try {
        var response = await PTSP.api('classes?page=' + _classPage + '&per_page=' + _classPerPage);
        var rows = Array.isArray(response.data) ? response.data : (Array.isArray(response) ? response : []);
        var pag = response.pagination || null;
        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-secondary">Belum ada kelas.</td></tr>';
            return;
        }
        tbody.innerHTML = rows.map(function(c) {
            var activeBadge = Number(c.is_active) ? '' : ' <span class="badge text-bg-secondary">Nonaktif</span>';
            return '<tr>' +
                '<td>' + c.id + '</td>' +
                '<td>' + PTSP.esc(c.label || '') + activeBadge + '</td>' +
                '<td>' + PTSP.esc(c.major_name || '-') + '</td>' +
                '<td>' + PTSP.esc(c.academic_year || '-') + '</td>' +
                '<td>' + PTSP.esc(c.homeroom_teacher_name || '-') + '</td>' +
                '<td>' + (c.student_count || 0) + '</td>' +
                '<td>' + (c.capacity || '-') + '</td>' +
                '<td><div class="d-flex gap-1">' +
                    '<button class="btn btn-sm btn-outline-warning" onclick="editClass(' + c.id + ')"><i class="bi bi-pencil"></i></button>' +
                    '<button class="btn btn-sm btn-outline-danger" onclick="deleteClass(' + c.id + ')"><i class="bi bi-trash"></i></button>' +
                '</div></td></tr>';
        }).join('');
            PTSP.renderPagination(pag, function(p) { _classPage = p; loadClasses(); }, 'classPaginationWrap', function(lim) { _classPerPage = lim; _classPage = 1; loadClasses(); });
    } catch(e) {
        tbody.innerHTML = '<tr><td colspan="8"><div class="alert alert-warning mb-0">' + PTSP.esc(e.message) + '</div></td></tr>';
    }
}

var _classesCache = [];

function openClassForm(data) {
    document.getElementById('classFormTitle').textContent = data ? 'Edit Kelas' : 'Tambah Kelas';
    document.getElementById('classFormId').value = (data && data.id) || '';
    document.getElementById('classFormLevel').value = (data && data.level) || '';
    document.getElementById('classFormGroupNumber').value = (data && data.group_number) || 1;
    document.getElementById('classFormAcademicYear').value = (data && data.academic_year) || '';
    document.getElementById('classFormCapacity').value = (data && data.capacity) || 36;
    populateClassMajorSelect();
    if (data && data.major_id) document.getElementById('classFormMajorId').value = data.major_id;
    populateTeacherSelect((data && data.homeroom_teacher_id) || '');
    bsClassModal.show();
}

async function editClass(id) {
    try {
        var rows = await PTSP.api('classes');
        var c = (Array.isArray(rows) ? rows : []).find(function(x) { return x.id == id; });
        if (c) openClassForm(c);
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
}

async function saveClass() {
    var id = document.getElementById('classFormId').value;
    var level = document.getElementById('classFormLevel').value.trim();
    var academicYear = document.getElementById('classFormAcademicYear').value.trim();
    if (!level || !academicYear) { Swal.fire('Warning', 'Level dan tahun ajaran wajib diisi', 'warning'); return; }

    var body = {
        level: level,
        major_id: parseInt(document.getElementById('classFormMajorId').value) || null,
        group_number: parseInt(document.getElementById('classFormGroupNumber').value) || 1,
        academic_year: academicYear,
        capacity: parseInt(document.getElementById('classFormCapacity').value) || 36,
        homeroom_teacher_id: parseInt(document.getElementById('classFormTeacherId').value) || null
    };

    try {
        await PTSP.api(id ? 'classes/' + id : 'classes', {
            method: id ? 'PUT' : 'POST',
            body: JSON.stringify(body)
        });
        bsClassModal.hide();
        Swal.fire('Berhasil', 'Data kelas tersimpan', 'success');
        loadClasses();
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

async function deleteClass(id) {
    var conf = await Swal.fire({ title: 'Hapus kelas?', text: 'Pastikan tidak ada siswa aktif di kelas ini.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Hapus', cancelButtonText: 'Batal' });
    if (!conf.isConfirmed) return;
    try {
        await PTSP.api('classes/' + id, { method: 'DELETE' });
        Swal.fire('Berhasil', 'Kelas dihapus', 'success');
        loadClasses();
    } catch(e) { Swal.fire('Gagal', e.message, 'error'); }
}

requireAuth('user.manage').then(function(me) { if (!me) return; });
