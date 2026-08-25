    let servicesCache = [];
    let submissionsCache = [];
    let submissionFilteredRows = [];
    let selectedServiceSchema = [];
    let profile = { userId: 0, roles: [], permissions: [] };
    let submissionDetailModal;
    let uploadPanelAllowedByRole = false;
    let submissionPage = 1;
    let submissionLimit = 10;
    let uploadSelectedFile = null;
    const serviceLampiranAvailability = {};
    let currentUploadServiceId = 0;  // track serviceId dari submission yang dipilih di upload panel

    const forcedSubmissionView = window.PTSP_SUBMISSION_VIEW || '';

    let _submissionMeta = null;

    function _metaSubmissionViews() {
        return (_submissionMeta && _submissionMeta.submission_views) || [];
    }

    function _metaAdminRoles() {
        return (_submissionMeta && _submissionMeta.admin_roles) || [];
    }

    function _metaTargetLevelKeys() {
        return ((_submissionMeta && _submissionMeta.target_levels) || []).map(function(t) { return t.key; });
    }

    function _metaDeliveryModes() {
        return (_submissionMeta && _submissionMeta.delivery_modes) || [];
    }

    function _isAdminRole() {
        return _metaAdminRoles().some(function(r) { return hasRole(r); });
    }

    function viewAllowedForRole(view) {
        if (_isAdminRole()) {
            return _metaSubmissionViews().some(function(v) { return v.key === view; });
        }

        const viewObj = _metaSubmissionViews().find(function(v) { return v.key === view; });
        if (!viewObj || !viewObj.roles || !viewObj.roles.length) return false;
        return viewObj.roles.some(function(role) { return hasRole(role); });
    }

    function defaultViewFromRole() {
        if (_isAdminRole()) return 'manage';

        var views = _metaSubmissionViews();
        for (var i = views.length - 1; i >= 0; i--) {
            var v = views[i];
            if (v.key === 'my') continue;
            if (v.roles && v.roles.some(function(r) { return hasRole(r); })) {
                return v.key;
            }
        }
        return 'my';
    }

    function currentViewMode() {
        if (forcedSubmissionView && viewAllowedForRole(forcedSubmissionView)) {
            return forcedSubmissionView;
        }

        return defaultViewFromRole();
    }

    function hasRole(role) {
        return (profile.roles || []).includes(role);
    }

    function hasPermission(permission) {
        return (profile.permissions || []).includes(permission);
    }

    function isRequesterView() {
        var myView = _metaSubmissionViews().find(function(v) { return v.key === 'my'; });
        if (!myView || !myView.roles) return false;
        return myView.roles.some(function(r) { return hasRole(r); });
    }

    function currentRequesterLevels() {
        const levels = _metaTargetLevelKeys();
        return levels.filter((level) => hasRole(level));
    }

    function serviceAllowedForCurrentUser(serviceRow) {
        const targetLevels = Array.isArray(serviceRow && serviceRow.target_levels) ? serviceRow.target_levels : [];
        if (!targetLevels.length) {
            return true;
        }

        const userLevels = currentRequesterLevels();
        if (!userLevels.length) {
            return true;
        }

        return targetLevels.some((level) => userLevels.includes(String(level || '')));
    }

    function serviceDeliveryModes(serviceRow) {
        const allowedKeys = _metaDeliveryModes().map(function(m) { return m.key; });
        const allowed = new Set(allowedKeys.length ? allowedKeys : ['digital_pdf', 'hardcopy_pickup']);
        const modes = Array.isArray(serviceRow && serviceRow.delivery_modes)
            ? serviceRow.delivery_modes.map((v) => String(v || '').trim()).filter((v) => allowed.has(v))
            : [];

        return modes.length ? Array.from(new Set(modes)) : Array.from(allowed);
    }

    function applyDeliveryModesForService(serviceRow) {
        const labelsMap = {};
        _metaDeliveryModes().forEach(function(m) { labelsMap[m.key] = m.label; });

        const select = document.getElementById('deliveryMethodInput');
        const current = String(select.value || '');
        const modes = serviceDeliveryModes(serviceRow);

        if (window.jQuery && window.jQuery.fn && window.jQuery.fn.select2) {
            const $select = window.jQuery('#deliveryMethodInput');
            if ($select.hasClass('select2-hidden-accessible')) {
                $select.select2('destroy');
            }
        }

        select.innerHTML = modes.map((mode) => {
            return '<option value="' + mode + '">' + (labelsMap[mode] || mode) + '</option>';
        }).join('');

        select.value = modes.includes(current) ? current : modes[0];
        PTSP.initSelect2('#deliveryMethodInput');
        if (window.jQuery) {
            window.jQuery('#deliveryMethodInput').val(select.value).trigger('change');
        }
        togglePickupFields();
    }

    function visibleSchemaForCurrentUser(schema) {
        const userLevels = currentRequesterLevels();
        if (!userLevels.length) {
            return Array.isArray(schema) ? schema : [];
        }

        return (schema || []).filter((field) => {
            const levelGroup = String((field && field.level_group) || 'all');
            if (levelGroup === 'all' || levelGroup === '') {
                return true;
            }
            return userLevels.includes(levelGroup);
        });
    }

    function setupRoleBasedLayout() {
        const roleBadge = document.getElementById('submissionRoleBadge');
        const title = document.getElementById('submissionListTitle');
        const createCard = document.getElementById('createCardWrap');
        const uploadCard = document.getElementById('uploadCard');
        const pickupCard = document.getElementById('pickupCard');
        const mode = currentViewMode();

        const canCreate = hasPermission('submission.create') && (mode === 'my' || mode === 'manage');
        const canSubmit = hasPermission('submission.submit') && (mode === 'my' || mode === 'manage' || mode === 'finalize');
        const canAct = hasPermission('approval.act') && (mode === 'verify' || mode === 'approve' || mode === 'manage' || mode === 'finalize');
        uploadPanelAllowedByRole = canSubmit;

        createCard.style.display = canCreate ? '' : 'none';
        uploadCard.style.display = canSubmit ? '' : 'none';
        pickupCard.style.display = canAct ? '' : 'none';

        if (mode === 'manage') {
            roleBadge.textContent = 'Mode Admin';
            title.textContent = 'Daftar Pengajuan (Semua)';
        } else if (mode === 'verify') {
            roleBadge.textContent = 'Mode Verifikasi';
            title.textContent = 'Antrian Verifikasi Petugas PTSP';
        } else if (mode === 'approve') {
            roleBadge.textContent = 'Mode Approval';
            title.textContent = 'Antrian Approval Kepala Sekolah';
        } else if (mode === 'finalize') {
            roleBadge.textContent = 'Mode Finalisasi';
            title.textContent = 'Antrian Finalisasi Operator';
        } else {
            roleBadge.textContent = 'Mode Proses';
            title.textContent = 'Pengajuan Saya';
        }
    }

    function buildTableHeader() {
        const head = document.getElementById('submissionTableHead');
        const mode = currentViewMode();
        if (mode === 'my') {
            head.innerHTML = '<tr><th>Ticket</th><th>Layanan</th><th>Status</th><th>Delivery</th><th>Dibuat</th><th>Aksi</th></tr>';
            return 6;
        }

        head.innerHTML = '<tr><th>Ticket</th><th>Pemohon</th><th>Layanan</th><th>Status</th><th>Step Aktif</th><th>Delivery</th><th>Dibuat</th><th>Aksi</th></tr>';
        return 8;
    }

    function deliveryBadge(row) {
        const method = row.delivery_method === 'hardcopy_pickup' ? 'Hardcopy PTSP' : 'PDF Digital';
        const status = row.delivery_status || 'pending';
        return '<div><span class="badge text-bg-light">' + method + '</span><div class="small text-secondary mt-1">' + status + '</div></div>';
    }

    function actionButtons(row) {
        const mode = currentViewMode();
        const canAct = hasPermission('approval.act');
        const canSubmit = hasPermission('submission.submit');
        const canPickup = hasPermission('approval.act') && row.delivery_method === 'hardcopy_pickup' && row.delivery_status === 'ready_for_pickup';
        const canDownload = row.delivery_method === 'digital_pdf' && row.delivery_status === 'ready_to_download';
        const roleStep = row.current_step_role_code || '';
        const roleMatch = (profile.roles || []).includes(roleStep);
        const manageOverride = mode === 'manage';
        const ownSubmission = Number(row.requester_id || 0) === Number(profile.userId || 0);

        let html = '<div class="mb-1"><button class="btn btn-sm btn-outline-primary" onclick="viewSubmission(' + row.id + ')">Detail</button></div>';

        if (canSubmit && (row.status_code === 'draft' || row.status_code === 'revision_required') && (ownSubmission || manageOverride)) {
            html += '<div class="mb-1"><button class="btn btn-sm btn-outline-success" onclick="submitDraft(' + row.id + ')">Submit Draft</button></div>';
        }

        if (canAct && (manageOverride || roleMatch) && (row.status_code === 'submitted' || row.status_code === 'in_review')) {
            html += '<div class="btn-group btn-group-sm mb-1">'
                + '<button class="btn btn-outline-success" onclick="actSubmission(' + row.id + ',\'approve\')">Approve</button>'
                + '<button class="btn btn-outline-warning" onclick="actSubmission(' + row.id + ',\'revisi\')">Revisi</button>'
                + '<button class="btn btn-outline-danger" onclick="actSubmission(' + row.id + ',\'reject\')">Reject</button>'
                + '</div>';
        }

        if (canPickup) {
            html += '<div><button class="btn btn-sm btn-outline-secondary" onclick="quickPickup(' + row.id + ')">Konfirmasi Pickup</button></div>';
        }

        if (canDownload) {
            html += '<div><button class="btn btn-sm btn-outline-success" onclick="downloadSubmissionDocument(' + row.id + ')"><i class="bi bi-file-earmark-pdf"></i> Download PDF</button></div>';
        }

        return html || '<span class="text-secondary small">-</span>';
    }

    function parseSchema(raw) {
        if (Array.isArray(raw)) {
            return raw;
        }
        if (typeof raw === 'string' && raw) {
            try {
                const obj = JSON.parse(raw);
                return Array.isArray(obj) ? obj : [];
            } catch (e) {
                return [];
            }
        }
        return [];
    }

    function sessionFieldValueByKey(key) {
        const user = profile.user || {};
        const student = user.student_profile || {};
        const teacher = user.teacher_profile || {};
        const children = Array.isArray(user.children_students) ? user.children_students : [];

        const childNames = children
            .map((child) => String((child && child.name) || '').trim())
            .filter(Boolean)
            .join(', ');

        const childNisn = children
            .map((child) => String((child && child.nisn) || '').trim())
            .filter(Boolean)
            .join(', ');

        const map = {
            session_user_name: String(user.name || ''),
            session_user_email: String(user.email || ''),
            session_user_phone: String(user.phone || ''),
            session_user_nisn: String(user.nisn || ''),
            session_user_nip: String(user.nip || ''),

            session_student_class_name: String(student.class_name || ''),
            session_student_major: String(student.major || ''),
            session_student_academic_year: String(student.academic_year || ''),
            session_student_guardian_name: String(student.guardian_name || ''),
            session_student_guardian_phone: String(student.guardian_phone || ''),
            session_student_address: String(student.address || ''),

            session_teacher_position: String(teacher.position || ''),
            session_teacher_subject: String(teacher.subject || ''),
            session_teacher_employment_status: String(teacher.employment_status || ''),
            session_teacher_education: String(teacher.education || ''),
            session_teacher_address: String(teacher.address || ''),

            session_parent_children_count: String(children.length),
            session_parent_children_names: childNames,
            session_parent_children_nisn: childNisn,
        };

        return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
    }

    function isSessionBoundKey(key) {
        const probe = String(key || '');
        return sessionFieldValueByKey(probe) !== null;
    }

    function renderDynamicFields(schema) {
        const box = document.getElementById('dynamicFields');
        if (!schema.length) {
            box.innerHTML = '<div class="small text-secondary">Layanan ini belum memiliki komponen form_schema. Hubungi admin layanan.</div>';
            return;
        }

        const visibleSchema = visibleSchemaForCurrentUser(schema);

        const autoKeys = visibleSchema
            .map((field) => String(field.key || ''))
            .filter((key) => isSessionBoundKey(key));

        const manualFields = visibleSchema.filter((field) => !isSessionBoundKey(String(field.key || '')));

        if (!manualFields.length) {
            box.innerHTML = '<div class="small text-secondary">Input user diisi otomatis dari session akun. Tidak ada input manual untuk layanan ini.</div>';
            return;
        }

        box.innerHTML = manualFields.map((field) => {
            const key = field.key || '';
            const label = field.label || key;
            const required = field.required ? ' <span class="text-danger">*</span>' : '';
            const type = field.type || 'text';

            if (type === 'textarea') {
                return '<div class="mb-2"><label class="form-label">' + label + required + '</label><textarea class="form-control dynamic-input" data-key="' + key + '" rows="3"></textarea></div>';
            }

            if (type === 'select') {
                const options = Array.isArray(field.options) ? field.options : [];
                const opts = ['<option value="">Pilih...</option>']
                    .concat(options.map((o) => '<option value="' + String(o).replace(/"/g, '&quot;') + '">' + o + '</option>'))
                    .join('');
                return '<div class="mb-2"><label class="form-label">' + label + required + '</label><select class="form-select dynamic-input" data-key="' + key + '">' + opts + '</select></div>';
            }

            const inputType = type === 'number' ? 'number' : (type === 'date' ? 'date' : 'text');
            return '<div class="mb-2"><label class="form-label">' + label + required + '</label><input type="' + inputType + '" class="form-control dynamic-input" data-key="' + key + '"></div>';
        }).join('');

        if (autoKeys.length) {
            box.insertAdjacentHTML('beforeend', '<div class="small text-secondary mt-1">Field session user diisi otomatis: ' + autoKeys.join(', ') + '</div>');
        }
    }

    async function loadServicesForSelect() {
        const allServices = PTSP.extractData(await PTSP.api('services'));
        servicesCache = (allServices || []).filter((svc) => serviceAllowedForCurrentUser(svc));
        $('#serviceIdInput').select2({
            theme: 'bootstrap-5',
            width: '100%',
            placeholder: 'Pilih layanan',
            data: servicesCache.map((s) => ({ id: s.id, text: s.name + ' (' + s.code + ')' }))
        }).on('select2:select', async (event) => {
            const id = Number(event.params.data.id || 0);
            const svc = servicesCache.find((s) => Number(s.id) === id);
            selectedServiceSchema = parseSchema(svc ? svc.form_schema : []);
            renderDynamicFields(selectedServiceSchema);
            applyDeliveryModesForService(svc || null);
            await paintServiceLampiranBadge(id);
        });

        if (servicesCache.length) {
            const firstService = servicesCache[0];
            $('#serviceIdInput').val(String(firstService.id)).trigger('change');
            selectedServiceSchema = parseSchema(firstService.form_schema || []);
            renderDynamicFields(selectedServiceSchema);
            applyDeliveryModesForService(firstService);
            await paintServiceLampiranBadge(Number(firstService.id || 0));
            return;
        }

        applyDeliveryModesForService(null);

        paintServiceLampiranBadge(0);
    }

    async function paintServiceLampiranBadge(serviceId) {
        const badge = document.getElementById('serviceLampiranBadge');
        if (!serviceId) {
            badge.className = 'small mb-2 text-secondary';
            badge.textContent = 'Pilih layanan untuk melihat status lampiran berkas.';
            return;
        }

        if (!Object.prototype.hasOwnProperty.call(serviceLampiranAvailability, serviceId)) {
            try {
                const reqRows = await PTSP.api('services/' + serviceId + '/requirements');
                serviceLampiranAvailability[serviceId] = Array.isArray(reqRows) && reqRows.length > 0;
            } catch (error) {
                serviceLampiranAvailability[serviceId] = false;
            }
        }

        if (serviceLampiranAvailability[serviceId]) {
            badge.className = 'small mb-2 text-success';
            badge.textContent = 'Layanan ini memiliki lampiran berkas.';
            return;
        }

        badge.className = 'small mb-2 text-warning';
        badge.textContent = 'Layanan ini belum memiliki lampiran berkas.';
    }

    async function loadSubmissions() {
        const columnCount = buildTableHeader();
        const tbody = document.querySelector('#submissionTable tbody');
        tbody.innerHTML = '<tr><td colspan="' + columnCount + '" class="text-secondary">Memuat data...</td></tr>';

        Object.keys(serviceLampiranAvailability).forEach(k => delete serviceLampiranAvailability[k]);

        try {
            const mode = currentViewMode();
            const searchEl = document.getElementById('searchInput');
            const q = searchEl ? searchEl.value.trim() : '';
            const endpoint = 'submissions?view=' + encodeURIComponent(mode)
                + '&page=' + submissionPage + '&per_page=' + submissionLimit
                + (q ? '&q=' + encodeURIComponent(q) : '');

            const response = await PTSP.api(endpoint);
            const rows = Array.isArray(response.data) ? response.data : PTSP.extractData(response);
            const pag = response.pagination || null;
            submissionsCache = rows;

            if (!rows.length) {
                const message = (mode === 'verify' || mode === 'approve' || mode === 'finalize')
                    ? 'Belum ada pengajuan di antrian aksi.'
                    : (q ? 'Tidak ada pengajuan yang cocok.' : 'Belum ada pengajuan.');
                tbody.innerHTML = '<tr><td colspan="' + columnCount + '" class="text-secondary">' + message + '</td></tr>';
                PTSP.renderPagination(pag, function(p) { submissionPage = p; loadSubmissions(); }, 'submissionPaginationWrap', function(lim) { submissionLimit = lim; submissionPage = 1; loadSubmissions(); });
                applyUploadPanelVisibility([]);
                initSubmissionUploadSelect([]);
                return;
            }

            if (mode === 'my') {
                tbody.innerHTML = rows.map(function(row) {
                    return '<tr>'
                        + '<td class="fw-semibold">' + (row.ticket_no || '-') + '</td>'
                        + '<td>' + (row.service_name || row.service_id || '-') + '</td>'
                        + '<td>' + (row.status_name || row.status_id || '-') + '</td>'
                        + '<td>' + deliveryBadge(row) + '</td>'
                        + '<td>' + (row.created_at || '-') + '</td>'
                        + '<td>' + actionButtons(row) + '</td>'
                        + '</tr>';
                }).join('');
            } else {
                tbody.innerHTML = rows.map(function(row) {
                    return '<tr>'
                        + '<td class="fw-semibold">' + (row.ticket_no || '-') + '</td>'
                        + '<td>' + (row.requester_name || row.requester_id || '-') + '</td>'
                        + '<td>' + (row.service_name || row.service_id || '-') + '</td>'
                        + '<td>' + (row.status_name || row.status_id || '-') + '</td>'
                        + '<td>' + (row.current_step_name || '-') + '</td>'
                        + '<td>' + deliveryBadge(row) + '</td>'
                        + '<td>' + (row.created_at || '-') + '</td>'
                        + '<td>' + actionButtons(row) + '</td>'
                        + '</tr>';
                }).join('');
            }

            PTSP.renderPagination(pag, function(p) { submissionPage = p; loadSubmissions(); }, 'submissionPaginationWrap', function(lim) { submissionLimit = lim; submissionPage = 1; loadSubmissions(); });

            const uploadEligibleRows = await filterRowsWithLampiran(rows);
            applyUploadPanelVisibility(uploadEligibleRows);
            initSubmissionUploadSelect(uploadEligibleRows);
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="' + columnCount + '"><div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div></td></tr>';
        }
    }

        async function filterRowsWithLampiran(rows) {
        const serviceIds = Array.from(new Set((rows || []).map((row) => Number(row.service_id || 0)).filter((id) => id > 0)));

        for (const serviceId of serviceIds) {
            if (Object.prototype.hasOwnProperty.call(serviceLampiranAvailability, serviceId)) {
                continue;
            }

            try {
                const reqRows = await PTSP.api('services/' + serviceId + '/requirements');
                serviceLampiranAvailability[serviceId] = Array.isArray(reqRows) && reqRows.length > 0;
            } catch (error) {
                serviceLampiranAvailability[serviceId] = false;
            }
        }

        return (rows || []).filter((row) => serviceLampiranAvailability[Number(row.service_id || 0)] === true);
    }

    function applyUploadPanelVisibility(uploadRows) {
        const uploadCard = document.getElementById('uploadCard');
        const out = document.getElementById('uploadResult');

        if (!uploadPanelAllowedByRole) {
            uploadCard.style.display = 'none';
            return;
        }

        if (!uploadRows.length) {
            uploadCard.style.display = 'none';
            out.textContent = 'Panel upload tampil jika layanan pada submission memiliki lampiran berkas.';
            return;
        }

        uploadCard.style.display = '';
        if (String(out.textContent || '').includes('Panel upload tampil')) {
            out.textContent = '';
        }
    }

    function readableFileSize(bytes) {
        const value = Number(bytes || 0);
        if (!value || value < 1024) {
            return value + ' B';
        }

        const units = ['KB', 'MB', 'GB'];
        let size = value / 1024;
        let index = 0;
        while (size >= 1024 && index < units.length - 1) {
            size /= 1024;
            index += 1;
        }

        return size.toFixed(size >= 10 ? 0 : 1) + ' ' + units[index];
    }

    function isAcceptedUploadFile(file) {
        const name = String((file && file.name) || '').toLowerCase();
        const parts = name.split('.');
        const ext = parts.length > 1 ? parts.pop() : '';
        return ['pdf', 'jpg', 'jpeg', 'png', 'docx'].includes(String(ext || ''));
    }

    function clearSelectedUploadFile() {
        const fileInput = document.getElementById('uploadFileInput');
        const fileName = document.getElementById('uploadFileName');

        uploadSelectedFile = null;
        if (fileInput) {
            fileInput.value = '';
        }
        if (fileName) {
            fileName.textContent = 'Belum ada file dipilih.';
        }
    }

    function applySelectedUploadFile(file) {
        const out = document.getElementById('uploadResult');
        const fileName = document.getElementById('uploadFileName');
        const fileInput = document.getElementById('uploadFileInput');

        if (!file) {
            clearSelectedUploadFile();
            return;
        }

        if (!isAcceptedUploadFile(file)) {
            out.textContent = 'Format file tidak didukung. Gunakan PDF, JPG, JPEG, PNG, atau DOCX.';
            clearSelectedUploadFile();
            return;
        }

        uploadSelectedFile = file;
        fileName.textContent = 'File: ' + file.name + ' (' + readableFileSize(file.size) + ')';
        out.textContent = '';

        if (fileInput && typeof DataTransfer !== 'undefined') {
            const dt = new DataTransfer();
            dt.items.add(file);
            fileInput.files = dt.files;
        }
    }

    function initUploadDropzone() {
        const dropzone = document.getElementById('uploadDropzone');
        const fileInput = document.getElementById('uploadFileInput');

        if (!dropzone || !fileInput) {
            return;
        }

        const openFilePicker = () => fileInput.click();

        dropzone.addEventListener('click', openFilePicker);
        dropzone.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openFilePicker();
            }
        });

        ['dragenter', 'dragover'].forEach((eventName) => {
            dropzone.addEventListener(eventName, (event) => {
                event.preventDefault();
                event.stopPropagation();
                dropzone.classList.add('is-dragover');
            });
        });

        ['dragleave', 'drop'].forEach((eventName) => {
            dropzone.addEventListener(eventName, (event) => {
                event.preventDefault();
                event.stopPropagation();
                dropzone.classList.remove('is-dragover');
            });
        });

        dropzone.addEventListener('drop', (event) => {
            const files = event.dataTransfer && event.dataTransfer.files;
            if (!files || !files.length) {
                return;
            }

            applySelectedUploadFile(files[0]);
        });

        fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files.length ? fileInput.files[0] : null;
            applySelectedUploadFile(file);
        });
    }



    async function actSubmission(id, decision) {
        try {
            await PTSP.api('submissions/' + id + '/act', {
                method: 'POST',
                body: JSON.stringify({ decision, notes: 'Aksi cepat dari daftar pengajuan' })
            });
            await loadSubmissions();
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    }

    async function submitDraft(id) {
        try {
            await PTSP.api('submissions/' + id + '/submit', { method: 'POST' });
            await loadSubmissions();
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    }

    async function downloadSubmissionDocument(id) {
        const token = PTSP.getToken();
        const overlayId = 'dlOverlay_' + id + '_' + Date.now();
        const overlayHtml = `
            <div id="${overlayId}" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.6); z-index: 9999; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(3px);">
                <div style="background: #fff; padding: 24px; border-radius: 16px; text-align: center; max-width: 320px; box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
                    <div class="spinner-border text-success mb-3" role="status" style="width: 3rem; height: 3rem;"></div>
                    <h6 class="mb-2">Menyiapkan Dokumen...</h6>
                    <div class="small text-secondary lh-sm">Mohon tunggu sebentar, sistem sedang memproses file PDF Anda.</div>
                    <div class="mt-3">
                        <button class="btn btn-sm btn-outline-secondary px-4" onclick="document.getElementById('${overlayId}').remove()">Tutup Popup</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', overlayHtml);
        try {
            const res = await fetch(PTSP.API_BASE + '/submissions/' + id + '/download', {
                headers: token ? { 'Authorization': 'Bearer ' + token } : {}
            });
            if (!res.ok) throw new Error('Download gagal: ' + res.status);
            const blob = await res.blob();
            const disposition = res.headers.get('Content-Disposition') || '';
            const match = disposition.match(/filename[^;=\n]*=(['"]?)([^'"\n;]+)\1/);
            const fileName = match ? match[2] : 'dokumen.pdf';
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
        } catch (e) {
            Swal.fire('Error', e.message, 'error');
        } finally {
            const el = document.getElementById(overlayId);
            if (el) el.remove();
        }
    }
    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    async function viewSubmission(id) {
        const body = document.getElementById('submissionDetailBody');
        const title = document.getElementById('submissionDetailTitle');

        if (!submissionDetailModal) {
            submissionDetailModal = new bootstrap.Modal(document.getElementById('submissionDetailModal'));
        }

        body.innerHTML = '<div class="text-secondary small">Memuat detail...</div>';
        submissionDetailModal.show();

        try {
            const row = await PTSP.api('submissions/' + id);
            title.textContent = 'Detail Pengajuan - ' + (row.ticket_no || ('#' + id));

            let payloadData = {};
            try {
                payloadData = row.payload ? JSON.parse(row.payload) : {};
            } catch (error) {
                payloadData = {};
            }
            const payloadHidden = Number(row.payload_hidden || 0) === 1;

            const serviceRow = (servicesCache || []).find((item) => Number(item.id) === Number(row.service_id));
            const schemaRows = parseSchema(serviceRow ? serviceRow.form_schema : []);
            const schemaLabelMap = {};
            schemaRows.forEach((field) => {
                const key = String((field && field.key) || '').trim();
                if (!key) {
                    return;
                }

                schemaLabelMap[key] = String((field && field.label) || key);
            });

            const payloadEntries = Object.entries(payloadData || {});
            let payloadHtml = '<div class="small text-secondary">Tidak ada payload input.</div>';
            if (payloadHidden) {
                payloadHtml = '<div class="small text-secondary">Data input disembunyikan untuk menjaga privasi pemohon.</div>';
            } else if (payloadEntries.length) {
                payloadHtml = '<div class="table-responsive">'
                    + '<table class="table table-sm align-middle mb-0">'
                    + '<thead><tr><th style="width:35%;">Field</th><th>Nilai</th></tr></thead>'
                    + '<tbody>'
                    + payloadEntries.map(([key, value]) => {
                        const label = schemaLabelMap[key] || key;
                        const renderedValue = (value !== null && typeof value === 'object')
                            ? JSON.stringify(value)
                            : String(value ?? '');

                        return '<tr><td>' + escapeHtml(label) + '</td><td>' + escapeHtml(renderedValue) + '</td></tr>';
                    }).join('')
                    + '</tbody></table></div>';
            }

            const approvals = Array.isArray(row.approvals) ? row.approvals : [];
            const files = Array.isArray(row.files) ? row.files : [];
            const documents = Array.isArray(row.documents) ? row.documents : [];
            let requirements = [];

            try {
                const reqRows = await PTSP.api('services/' + Number(row.service_id || 0) + '/requirements');
                requirements = Array.isArray(reqRows) ? reqRows : [];
            } catch (error) {
                requirements = [];
            }

            let documentInfoHtml = '<div class="small text-secondary">Belum ada dokumen hasil.</div>';
            if (documents.length) {
                documentInfoHtml = '<ul class="small mb-0">'
                    + documents.map((d) => '<li>' + escapeHtml(d.title || '-') + ' - ' + escapeHtml(d.document_no || '-') + ' <button type="button" class="btn btn-link btn-sm p-0 align-baseline" onclick="downloadSubmissionDocument(' + Number(row.id || 0) + ')">Download PDF</button></li>').join('')
                    + '</ul>';
            }

            let fileInfoHtml = '';
            if (files.length) {
                fileInfoHtml = '<ul class="small mb-0">'
                    + files.map((f) => '<li>' + escapeHtml(f.requirement_name || '-') + ' - ' + escapeHtml(f.file_name || '-') + '</li>').join('')
                    + '</ul>';
            } else if (!requirements.length) {
                fileInfoHtml = '<div class="small text-secondary">Layanan ini tidak mewajibkan lampiran berkas.</div>';
            } else {
                const reqLabels = requirements.map((r) => String(r.name || '-')).join(', ');
                fileInfoHtml = '<div class="small text-secondary">Belum ada file. Lampiran layanan: ' + escapeHtml(reqLabels) + '</div>';
            }

            body.innerHTML = ''
                + '<div class="mb-2"><span class="fw-semibold">Layanan:</span> ' + escapeHtml(row.service_name || '-') + '</div>'
                + '<div class="mb-2"><span class="fw-semibold">Pemohon:</span> ' + escapeHtml(row.requester_name || '-') + '</div>'
                + '<div class="mb-2"><span class="fw-semibold">Status:</span> ' + escapeHtml(row.status_name || '-') + '</div>'
                + '<div class="mb-3"><span class="fw-semibold">Step Aktif:</span> ' + escapeHtml(row.current_step_name || '-') + '</div>'
                + '<div class="mb-1 fw-semibold">Data Input</div>'
                + payloadHtml
                + '<div class="mt-3 mb-1 fw-semibold">File Lampiran Berkas</div>'
                + fileInfoHtml
                + '<div class="mt-3 mb-1 fw-semibold">Dokumen Hasil</div>'
                + documentInfoHtml
                + '<div class="mt-3 mb-1 fw-semibold">Riwayat Approval</div>'
                + (approvals.length
                    ? '<ul class="small mb-0">' + approvals.map((a) => '<li>' + escapeHtml(a.step_name || '-') + ': ' + escapeHtml(a.decision || '-') + ' (' + escapeHtml(a.approver_name || '-') + ')</li>').join('') + '</ul>'
                    : '<div class="small text-secondary">Belum ada action approval.</div>');
        } catch (error) {
            body.innerHTML = '<div class="alert alert-warning mb-0">' + escapeHtml(error.message) + '</div>';
        }
    }

    async function quickPickup(id) {
        const { value: recipient } = await Swal.fire({title:'Nama Penerima',input:'text',inputPlaceholder:'Masukkan nama penerima...',showCancelButton:true,confirmButtonText:'OK',cancelButtonText:'Batal',confirmButtonColor:'#1f6f65',inputValidator:(v)=>!v&&'Nama wajib diisi'});
        if (!recipient) {
            return;
        }

        try {
            await PTSP.api('submissions/' + id + '/pickup', {
                method: 'POST',
                body: JSON.stringify({ recipient_name: recipient })
            });
            await loadSubmissions();
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    }

    function initSubmissionUploadSelect(uploadRows = []) {
        const uploadData = (uploadRows || []).map((s) => ({
            id: s.id,
            text: (s.ticket_no || ('#' + s.id)) + ' - ' + (s.service_name || ('Service ' + s.service_id)),
            serviceId: s.service_id,
        }));

        const pickupData = (submissionsCache || []).map((s) => ({
            id: s.id,
            text: (s.ticket_no || ('#' + s.id)) + ' - ' + (s.service_name || ('Service ' + s.service_id)),
            serviceId: s.service_id,
        }));

        const $el = $('#uploadSubmissionSelect');
        $el.off('select2:select');
        $el.empty();
        $el.select2({
            theme: 'bootstrap-5',
            width: '100%',
            placeholder: 'Pilih submission',
            data: uploadData,
        }).on('select2:select', async (event) => {
            const item = event.params.data || {};
            currentUploadServiceId = Number(item.serviceId || 0);
            await loadRequirementsForUpload(currentUploadServiceId);
        });

        if (uploadData.length > 0) {
            const first = uploadData[0];
            currentUploadServiceId = Number(first.serviceId || 0);
            $el.val(String(first.id)).trigger('change');
            loadRequirementsForUpload(currentUploadServiceId);
        } else {
            loadRequirementsForUpload(0);
        }

        const $pickup = $('#pickupSubmissionSelect');
        $pickup.empty();
        $pickup.select2({
            theme: 'bootstrap-5',
            width: '100%',
            placeholder: 'Pilih submission hardcopy',
            data: pickupData,
        });
    }

    // Cache requirements per serviceId untuk lookup saat onChange
    const requirementsCache = {};

    async function loadRequirementsForUpload(serviceId) {
        const $req = $('#uploadRequirementSelect');
        const fileInput = document.getElementById('uploadFileInput');
        const hintEl = document.getElementById('uploadRequirementHint');

        $req.empty();
        if (hintEl) hintEl.textContent = '';
        if (fileInput) fileInput.accept = '.pdf,.jpg,.jpeg,.png,.docx';

        if (!serviceId) {
            $req.select2({ theme: 'bootstrap-5', width: '100%', placeholder: 'Pilih lampiran berkas' });
            return;
        }

        try {
            const rows = await PTSP.api('services/' + serviceId + '/requirements');
            requirementsCache[serviceId] = Array.isArray(rows) ? rows : [];

            $req.select2({
                theme: 'bootstrap-5',
                width: '100%',
                placeholder: 'Pilih lampiran berkas',
                data: rows.map((r) => {
                    const parsed   = r.rules_parsed || {};
                    const exts     = Array.isArray(parsed.ext_in) && parsed.ext_in.length
                        ? parsed.ext_in.join(', ').toUpperCase()
                        : 'PDF/JPG/PNG/DOCX';
                    const maxLabel = parsed.max_size_kb > 0
                        ? (parsed.max_size_kb >= 1024
                            ? (parsed.max_size_kb / 1024).toFixed(1) + ' MB'
                            : parsed.max_size_kb + ' KB')
                        : '10 MB';
                    const badge = Number(r.is_required) ? '🔴 Wajib' : '⚪ Opsional';
                    return {
                        id: r.id,
                        text: r.name + ' — ' + badge + ' | ' + exts + ' | maks ' + maxLabel,
                    };
                }),
            }).off('select2:select').on('select2:select', (ev) => {
                const reqId = Number((ev.params.data || {}).id || 0);
                const reqs  = requirementsCache[serviceId] || [];
                const req   = reqs.find((r) => Number(r.id) === reqId);
                if (!req) return;

                const parsed = req.rules_parsed || {};
                // Update accept attribute
                if (fileInput) {
                    fileInput.accept = parsed.accept || '.pdf,.jpg,.jpeg,.png,.docx';
                }
                // Update hint text
                if (hintEl) {
                    const exts   = Array.isArray(parsed.ext_in) && parsed.ext_in.length
                        ? 'Format: ' + parsed.ext_in.join(', ').toUpperCase()
                        : '';
                    const maxStr = parsed.max_size_kb > 0
                        ? 'Maks: ' + (parsed.max_size_kb >= 1024
                            ? (parsed.max_size_kb / 1024).toFixed(1) + ' MB'
                            : parsed.max_size_kb + ' KB')
                        : '';
                    hintEl.textContent = [exts, maxStr].filter(Boolean).join(' · ');
                }
            });

            // Trigger hint untuk item pertama
            if (rows.length > 0) {
                const first  = rows[0];
                const parsed = first.rules_parsed || {};
                $req.val(String(first.id)).trigger('change');
                if (fileInput) fileInput.accept = parsed.accept || '.pdf,.jpg,.jpeg,.png,.docx';
                if (hintEl) {
                    const exts   = Array.isArray(parsed.ext_in) && parsed.ext_in.length
                        ? 'Format: ' + parsed.ext_in.join(', ').toUpperCase()
                        : '';
                    const maxStr = parsed.max_size_kb > 0
                        ? 'Maks: ' + (parsed.max_size_kb >= 1024
                            ? (parsed.max_size_kb / 1024).toFixed(1) + ' MB'
                            : parsed.max_size_kb + ' KB')
                        : '';
                    hintEl.textContent = [exts, maxStr].filter(Boolean).join(' · ');
                }
            }
        } catch (error) {
            document.getElementById('uploadResult').textContent = error.message;
        }
    }

    async function uploadRequirementFile() {
        const out = document.getElementById('uploadResult');
        const submissionId = Number($('#uploadSubmissionSelect').val() || 0);
        const requirementId = Number($('#uploadRequirementSelect').val() || 0);
        const fileInput = document.getElementById('uploadFileInput');
        const selectedFile = uploadSelectedFile || (fileInput.files && fileInput.files.length ? fileInput.files[0] : null);

        if (!submissionId) {
            out.textContent = 'Submission wajib dipilih.';
            return;
        }
        if (!requirementId) {
            out.textContent = 'Lampiran berkas wajib dipilih.';
            return;
        }
        if (!selectedFile) {
            out.textContent = 'File wajib dipilih.';
            return;
        }

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('service_requirement_id', String(requirementId));

        out.textContent = 'Mengunggah...';
        try {
            const token = PTSP.getToken();
            // Route backend: POST /submissions/{id}/upload (bukan /files)
            const response = await fetch(PTSP.API_BASE + '/submissions/' + submissionId + '/upload', {
                method: 'POST',
                headers: token ? { Authorization: 'Bearer ' + token } : {},
                body: formData,
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || ('HTTP ' + response.status));
            }

            out.textContent = data.message || 'Upload berhasil.';
            clearSelectedUploadFile();

            // Refresh tampilan requirements setelah upload agar status terkini
            if (currentUploadServiceId) {
                await loadRequirementsForUpload(currentUploadServiceId);
            }
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function createSubmission() {
        const serviceId = Number($('#serviceIdInput').val() || 0);
        const result = document.getElementById('createResult');
        const deliveryMethod = document.getElementById('deliveryMethodInput').value;
        const pickupLocation = document.getElementById('pickupLocationInput').value.trim();
        const recipientName = document.getElementById('recipientNameInput').value.trim();
        const recipientContact = document.getElementById('recipientContactInput').value.trim();

        if (!serviceId) {
            result.textContent = 'Layanan wajib dipilih.';
            return;
        }

        const svc = servicesCache.find((item) => Number(item.id) === serviceId) || null;
        const allowedDeliveryModes = serviceDeliveryModes(svc);
        if (!allowedDeliveryModes.includes(String(deliveryMethod || ''))) {
            result.textContent = 'Metode penyelesaian tidak diizinkan untuk layanan ini.';
            return;
        }

        const payloadData = {};
        document.querySelectorAll('.dynamic-input').forEach((el) => {
            const key = el.getAttribute('data-key');
            if (!key) {
                return;
            }
            payloadData[key] = el.value;
        });

        visibleSchemaForCurrentUser(selectedServiceSchema || []).forEach((field) => {
            const key = String((field && field.key) || '');
            if (!isSessionBoundKey(key)) {
                return;
            }
            payloadData[key] = sessionFieldValueByKey(key) || '';
        });

        try {
            const data = await PTSP.api('submissions', {
                method: 'POST',
                body: JSON.stringify({
                    service_id: serviceId,
                    payload: payloadData,
                    delivery_method: deliveryMethod,
                    pickup_location: pickupLocation,
                    recipient_name: recipientName || null,
                    recipient_contact: recipientContact || null,
                })
            });
            result.textContent = 'Draft berhasil dibuat: ' + (data.ticket_no || 'ok');
            await loadSubmissions();
        } catch (error) {
            result.textContent = error.message;
        }
    }

    async function markHardcopyPickedUp() {
        const out = document.getElementById('pickupResult');
        const submissionId = Number($('#pickupSubmissionSelect').val() || 0);
        const recipientName = document.getElementById('pickupRecipientName').value.trim();
        const recipientContact = document.getElementById('pickupRecipientContact').value.trim();

        if (!submissionId) {
            out.textContent = 'Submission wajib dipilih.';
            return;
        }
        if (!recipientName) {
            out.textContent = 'Nama penerima wajib diisi.';
            return;
        }

        out.textContent = 'Memproses...';
        try {
            await PTSP.api('submissions/' + submissionId + '/pickup', {
                method: 'POST',
                body: JSON.stringify({
                    recipient_name: recipientName,
                    recipient_contact: recipientContact || null,
                })
            });

            out.textContent = 'Pengambilan hard file berhasil dikonfirmasi.';
        } catch (error) {
            out.textContent = error.message;
        }
    }

    function togglePickupFields() {
        const method = document.getElementById('deliveryMethodInput').value;
        const show = method === 'hardcopy_pickup';
        document.getElementById('pickupLocationWrap').style.display = show ? '' : 'none';
        document.getElementById('recipientWrap').style.display = show ? '' : 'none';
        document.getElementById('recipientContactWrap').style.display = show ? '' : 'none';
    }

    document.getElementById('reloadSubmissions').addEventListener('click', loadSubmissions);
    
    // Setup search debounce
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', PTSP.debounce(function() {
            submissionPage = 1;
            loadSubmissions();
        }, 500));
    }
    document.getElementById('createSubmissionBtn').addEventListener('click', createSubmission);
    document.getElementById('uploadRequirementFileBtn').addEventListener('click', uploadRequirementFile);
    document.getElementById('markPickupBtn').addEventListener('click', markHardcopyPickedUp);
    document.getElementById('deliveryMethodInput').addEventListener('change', togglePickupFields);
    initUploadDropzone();
    PTSP.initSelect2('#deliveryMethodInput');

    PTSP.metadata().then(function(meta) { _submissionMeta = meta; }).catch(function() {}).then(function() {
        return requireAuth();
    }).then((me) => {
        if (!me) return;
            profile = {
                userId: Number((me.user && me.user.id) || 0),
                user: me.user || {},
                roles: me.roles || [],
                permissions: me.permissions || [],
            };

            setupRoleBasedLayout();
            loadSubmissions();
            if (hasPermission('submission.create')) {
                loadServicesForSelect();
            }
        })
        .catch(() => {
            profile = { userId: 0, user: {}, roles: [], permissions: [] };
            setupRoleBasedLayout();
            loadSubmissions();
        });

    togglePickupFields();

    window.actSubmission = actSubmission;
    window.quickPickup = quickPickup;
    window.downloadSubmissionDocument = downloadSubmissionDocument;
    window.submitDraft = submitDraft;
    window.viewSubmission = viewSubmission;

    // SLA Warning Badge
    async function loadSlaWarnings() {
        try {
            const rows = await PTSP.api('submissions/sla-warnings?hours=24');
            const badge = document.getElementById('slaBadge');
            if (Array.isArray(rows) && rows.length > 0) {
                badge.textContent = '\u26A0 SLA Kritis: ' + rows.length;
                badge.classList.remove('d-none');
            } else {
                badge.classList.add('d-none');
            }
        } catch(e) { /* silent */ }
    }

    // Bulk Approve — hanya di mode manage
    const bulkBtn = document.getElementById('bulkApproveBtn');
    if (bulkBtn) {
        bulkBtn.addEventListener('click', async () => {
            // Kumpulkan semua checkbox yang dicentang di tabel
            const checked = Array.from(document.querySelectorAll('#submissionTable tbody input[type=checkbox]:checked'));
            const ids = checked.map(cb => parseInt(cb.dataset.id || cb.value, 10)).filter(Boolean);
            if (!ids.length) { Swal.fire('Info', 'Pilih setidaknya satu pengajuan.', 'info'); return; }
            const conf = await Swal.fire({ title: 'Approve ' + ids.length + ' pengajuan?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Approve', cancelButtonText: 'Batal' });
            if (!conf.isConfirmed) return;
            try {
                const res = await PTSP.api('submissions/bulk-approve', { method: 'POST', body: JSON.stringify({ ids }) });
                Swal.fire('Berhasil', res.message || 'Bulk approve selesai.', 'success');
                await loadSubmissions(currentMode);
            } catch(e) { Swal.fire('Error', e.message, 'error'); }
        });
    }

    loadSlaWarnings();
