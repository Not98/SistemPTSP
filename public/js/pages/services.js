    let _servicesMeta = null;

    function _svcTargetLevels() {
        return (_servicesMeta && _servicesMeta.target_levels) || [];
    }

    function _svcDeliveryModes() {
        return (_servicesMeta && _servicesMeta.delivery_modes) || [];
    }

    let selectedServiceId = null;
    let serviceRowsCache = [];
    let editingServiceId = null;
    let workflowRowsCache = [];
    let editingRequirementId = null;
    let servicesPage = 1;
    let servicesLimit = 10;
    let sessionComponentModal;
    let componentClipboard = null;
    let draggedComponentRow = null;

    let sessionComponentPresets = [];

    async function loadComponentPresets() {
        const out = document.getElementById('serviceFormResult');

        try {
            const rows = await PTSP.api('services/component-presets');
            const allowedTypes = new Set(['text', 'textarea', 'number', 'date', 'select']);
            const levelKeys = _svcTargetLevels().map(function(t) { return t.key; });
            const allowedLevels = new Set(['all'].concat(levelKeys.length ? levelKeys : ['tamu', 'siswa', 'wali_murid', 'guru_gtk']));

            sessionComponentPresets = (Array.isArray(rows) ? rows : [])
                .map((row) => ({
                    key: String((row && row.key) || '').trim(),
                    label: String((row && row.label) || '').trim(),
                    type: String((row && row.type) || 'text').trim(),
                    required: Boolean(row && row.required),
                    level_group: String((row && row.level_group) || 'all').trim(),
                    preset_category: String((row && row.preset_category) || 'custom').trim(),
                }))
                .filter((row) => row.key && row.label && allowedTypes.has(row.type) && allowedLevels.has(row.level_group));
        } catch (error) {
            sessionComponentPresets = [];
            out.textContent = 'Gagal memuat preset komponen dari server. Silakan tambah komponen manual.';
        }
    }

    function filteredPresetOptions() {
        const selected = selectedServiceTargetLevels();
        if (!selected.length) {
            return sessionComponentPresets;
        }

        return sessionComponentPresets.filter((item) => {
            const group = String(item.level_group || 'all');
            return group === 'all' || selected.includes(group);
        });
    }

    function resolvePresetLevelForService(item) {
        const selected = selectedServiceTargetLevels();
        const defaultGroup = String((item && item.level_group) || 'all');

        if (!selected.length) {
            return defaultGroup;
        }

        if (defaultGroup !== 'all' && selected.includes(defaultGroup)) {
            return defaultGroup;
        }

        return selected[0];
    }

    function componentLevelGroups() {
        var levels = _svcTargetLevels();
        var groups = [{ key: 'all', label: 'Semua Level' }];
        if (levels.length) {
            levels.forEach(function(l) { groups.push({ key: l.key, label: l.label }); });
        } else {
            groups.push({ key: 'tamu', label: 'Tamu' });
            groups.push({ key: 'siswa', label: 'Siswa' });
            groups.push({ key: 'wali_murid', label: 'Wali Murid' });
            groups.push({ key: 'guru_gtk', label: 'Guru / GTK' });
        }
        return groups;
    }

    function componentRowHtml(index, value = {}) {
        return `
            <div class="border rounded-3 p-2 mb-2 component-row" data-index="${index}" draggable="true">
                <div class="row g-2">
                    <div class="col-12 col-md-4"><input class="form-control cmp-key" placeholder="key" value="${value.key || ''}"></div>
                    <div class="col-12 col-md-4"><input class="form-control cmp-label" placeholder="label" value="${value.label || ''}"></div>
                    <div class="col-12 col-md-3">
                        <select class="form-select cmp-type">
                            ${['text', 'textarea', 'number', 'date', 'select'].map((t) => '<option value="' + t + '" ' + ((value.type || 'text') === t ? 'selected' : '') + '>' + t + '</option>').join('')}
                        </select>
                    </div>
                    <div class="col-12 col-md-1 d-grid gap-1">
                        <button type="button" class="btn btn-outline-secondary copy-component" title="Copy komponen" aria-label="Copy komponen"><i class="bi bi-copy"></i></button>
                        <button type="button" class="btn btn-outline-primary paste-component" title="Paste komponen" aria-label="Paste komponen"><i class="bi bi-clipboard-plus"></i></button>
                        <button type="button" class="btn btn-outline-danger remove-component" title="Hapus komponen" aria-label="Hapus komponen"><i class="bi bi-x-lg"></i></button>
                    </div>
                    <div class="col-6 col-md-2">
                        <select class="form-select cmp-required">
                            <option value="1" ${(value.required ?? 1) == 1 ? 'selected' : ''}>Wajib</option>
                            <option value="0" ${(value.required ?? 1) == 0 ? 'selected' : ''}>Opsional</option>
                        </select>
                    </div>
                    <div class="col-12 col-md-5">
                        <select class="form-select cmp-level-group">
                            ${componentLevelGroups().map((g) => '<option value="' + g.key + '" ' + ((value.level_group || 'all') === g.key ? 'selected' : '') + '>' + g.label + '</option>').join('')}
                        </select>
                    </div>
                    <div class="col-12 col-md-5"><input class="form-control cmp-options" placeholder="opsi select (pisahkan koma)" value="${Array.isArray(value.options) ? value.options.join(',') : ''}"></div>
                </div>
            </div>
        `;
    }

    function componentFromRow(row) {
        const type = row.querySelector('.cmp-type').value;
        const optionsRaw = row.querySelector('.cmp-options').value.trim();
        const options = optionsRaw ? optionsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
        const item = {
            key: row.querySelector('.cmp-key').value.trim(),
            label: row.querySelector('.cmp-label').value.trim(),
            type,
            required: Number(row.querySelector('.cmp-required').value) === 1,
            level_group: String(row.querySelector('.cmp-level-group').value || 'all'),
        };
        if (type === 'select') {
            item.options = options;
        }
        return item;
    }

    function insertComponentAfterRow(row, value = {}) {
        const nextIndex = document.querySelectorAll('.component-row').length + 1;
        row.insertAdjacentHTML('afterend', componentRowHtml(nextIndex, value));
    }

    function addComponentRow(value = {}) {
        ensureComponentGroupLayout();
        const container = document.getElementById('componentsContainer');
        const index = container.querySelectorAll('.component-row').length + 1;

        const groupKey = String(value.level_group || 'all');
        const target = document.querySelector('.component-group-body[data-group="' + groupKey + '"]')
            || document.querySelector('.component-group-body[data-group="all"]')
            || container;

        target.insertAdjacentHTML('beforeend', componentRowHtml(index, Object.assign({ level_group: groupKey }, value)));
    }

    function ensureComponentGroupLayout() {
        const container = document.getElementById('componentsContainer');
        if (container.querySelector('.component-group-body')) {
            return;
        }

        container.innerHTML = componentLevelGroups().map((group) => {
            return ''
                + '<div class="border rounded-3 p-2 mb-2 bg-light-subtle component-group-box">'
                + '  <div class="d-flex justify-content-between align-items-center mb-2">'
                + '      <div class="fw-semibold small">Level: ' + group.label + '</div>'
                + '      <button type="button" class="btn btn-sm btn-outline-success add-component-by-group" data-group="' + group.key + '">Tambah</button>'
                + '  </div>'
                + '  <div class="component-group-body" data-group="' + group.key + '"></div>'
                + '</div>';
        }).join('');

        syncComponentGroupsToTargetLevels();
    }

    function selectedServiceTargetLevels() {
        return ($('#svcTargetLevels').val() || []).map((v) => String(v || '').trim()).filter(Boolean);
    }

    function syncComponentGroupsToTargetLevels() {
        const selected = selectedServiceTargetLevels();
        // 'all' selalu tampil — komponen berlaku untuk semua level
        const allLevelKeys = _svcTargetLevels().map(function(t) { return t.key; });
        const allowed = selected.length ? new Set(['all'].concat(selected)) : new Set(['all'].concat(allLevelKeys.length ? allLevelKeys : ['tamu', 'siswa', 'wali_murid', 'guru_gtk']));

        document.querySelectorAll('.component-group-body').forEach((body) => {
            const group = String(body.getAttribute('data-group') || 'all');
            const enabled = allowed.has(group);
            const box = body.closest('.component-group-box');
            if (box) {
                box.style.display = enabled ? '' : 'none';
            }

            const addBtn = box ? box.querySelector('.add-component-by-group') : null;
            if (addBtn) {
                addBtn.disabled = !enabled;
            }
        });

        document.querySelectorAll('.component-row').forEach((row) => {
            const select = row.querySelector('.cmp-level-group');
            if (!select) {
                return;
            }

            const current = String(select.value || 'all');
            Array.from(select.options).forEach((opt) => {
                const value = String(opt.value || '');
                opt.disabled = !allowed.has(value);
            });

            if (!allowed.has(current)) {
                const fallbackGroup = selected.length ? selected[0] : 'all';
                select.value = fallbackGroup;
                const fallback = document.querySelector('.component-group-body[data-group="' + fallbackGroup + '"]');
                if (fallback) {
                    fallback.appendChild(row);
                }
            }
        });
    }

    function collectComponents() {
        return Array.from(document.querySelectorAll('.component-row')).map((row) => componentFromRow(row)).filter((item) => item.key && item.label);
    }

    function openSessionComponentModal() {
        const modalEl = document.getElementById('sessionComponentModal');
        if (!modalEl) {
            document.getElementById('serviceFormResult').textContent = 'Modal komponen session tidak ditemukan.';
            return;
        }

        if (!sessionComponentPresets.length) {
            document.getElementById('serviceFormResult').textContent = 'Preset komponen belum tersedia. Coba refresh halaman atau tambah komponen manual.';
            return;
        }

        if (!sessionComponentModal && window.bootstrap && window.bootstrap.Modal) {
            sessionComponentModal = new bootstrap.Modal(modalEl);
        }

        const select = document.getElementById('sessionComponentSelect');
        const optionsHtml = filteredPresetOptions().map((item) => (
            '<option value="' + item.key + '">' + item.label + ' [' + item.key + ']</option>'
        )).join('');

        select.innerHTML = optionsHtml;

        if (window.jQuery && window.jQuery.fn && window.jQuery.fn.select2) {
            const $select = window.jQuery('#sessionComponentSelect');

            if ($select.hasClass('select2-hidden-accessible')) {
                $select.select2('destroy');
            }

            $select.select2({
                theme: 'bootstrap-5',
                width: '100%',
                placeholder: 'Pilih preset komponen session/relasi/tamu',
                dropdownParent: window.jQuery('#sessionComponentModal'),
            });
            $select.val([]).trigger('change');
        }

        if (sessionComponentModal) {
            sessionComponentModal.show();
            return;
        }

        modalEl.style.display = 'block';
        modalEl.classList.add('show');
        modalEl.removeAttribute('aria-hidden');
        document.body.classList.add('modal-open');
    }

    function applySessionComponents() {
        if (!sessionComponentPresets.length) {
            document.getElementById('serviceFormResult').textContent = 'Preset komponen belum tersedia.';
            return;
        }

        const selectedValues = window.jQuery
            ? (window.jQuery('#sessionComponentSelect').val() || [])
            : Array.from(document.getElementById('sessionComponentSelect').selectedOptions).map((opt) => opt.value);

        const selectedKeys = new Set((selectedValues || []).map((v) => String(v || '').trim()).filter(Boolean));
        if (!selectedKeys.size) {
            document.getElementById('serviceFormResult').textContent = 'Pilih minimal 1 komponen session.';
            return;
        }

        const existingKeys = new Set(Array.from(document.querySelectorAll('.component-row .cmp-key')).map((node) => String(node.value || '').trim()).filter(Boolean));
        let inserted = 0;

        sessionComponentPresets.forEach((item) => {
            if (!selectedKeys.has(item.key) || existingKeys.has(item.key)) {
                return;
            }

            const payload = Object.assign({}, item);
            payload.level_group = resolvePresetLevelForService(item);

            addComponentRow(payload);
            inserted += 1;
        });

        const out = document.getElementById('serviceFormResult');
        out.textContent = inserted > 0
            ? (inserted + ' komponen session user + relasi ditambahkan.')
            : 'Komponen yang dipilih sudah ada semua.';

        if (sessionComponentModal) {
            sessionComponentModal.hide();
        }
    }

    function filteredServiceRows() {
        const term = String(document.getElementById('serviceSearchInput').value || '').toLowerCase().trim();
        const statusFilter = String(document.getElementById('serviceStatusFilter').value || 'all');

        return serviceRowsCache.filter((row) => {
            const byTerm = !term
                || String(row.name || '').toLowerCase().includes(term)
                || String(row.code || '').toLowerCase().includes(term);

            const isActive = Number(row.is_active) === 1;
            const byStatus = statusFilter === 'all'
                || (statusFilter === 'active' && isActive)
                || (statusFilter === 'inactive' && !isActive);

            return byTerm && byStatus;
        });
    }

    function renderServicesTable() {
        const tbody = document.querySelector('#servicesTable tbody');
        const rows = filteredServiceRows();
        const summary = document.getElementById('serviceCatalogSummary');

        const activeCount = serviceRowsCache.filter((row) => Number(row.is_active) === 1).length;
        const inactiveCount = serviceRowsCache.length - activeCount;
        summary.textContent = 'Total: ' + serviceRowsCache.length + ' layanan | Aktif: ' + activeCount + ' | Nonaktif: ' + inactiveCount + ' | Tampil: ' + rows.length;

        const totalPages = Math.max(1, Math.ceil(rows.length / servicesLimit));
        if (servicesPage > totalPages) {
            servicesPage = totalPages;
        }
        const start = (servicesPage - 1) * servicesLimit;
        const pagedRows = rows.slice(start, start + servicesLimit);

        if (!pagedRows.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-secondary">Tidak ada layanan sesuai filter.</td></tr>';
            renderServicesPagination(rows.length);
            return;
        }

        tbody.innerHTML = pagedRows.map((row) => `
            <tr>
                <td class="fw-semibold">${row.name || '-'}</td>
                <td><span class="badge text-bg-light">${row.code || '-'}</span></td>
                <td>${Array.isArray(row.delivery_modes) && row.delivery_modes.length
                    ? row.delivery_modes.map((mode) => mode === 'hardcopy_pickup'
                        ? '<span class="badge text-bg-secondary me-1">Hard File</span>'
                        : '<span class="badge text-bg-success me-1">PDF</span>').join('')
                    : '<span class="text-secondary small">PDF + Hard File</span>'}
                </td>
                <td>${row.sla_hours || 0} jam</td>
                <td>${Number(row.is_active) === 1 ? '<span class="badge text-bg-success">Aktif</span>' : '<span class="badge text-bg-secondary">Nonaktif</span>'}</td>
                <td>
                    <div class="d-flex gap-1">
                        <button class="btn btn-sm btn-outline-primary" onclick="startEditService(${Number(row.id)})">Edit</button>
                        <button class="btn btn-sm btn-outline-${Number(row.is_active) === 1 ? 'warning' : 'success'}" onclick="toggleServiceStatus(${Number(row.id)}, ${Number(row.is_active) === 1 ? 0 : 1})">${Number(row.is_active) === 1 ? 'Nonaktifkan' : 'Aktifkan'}</button>
                    </div>
                </td>
            </tr>
        `).join('');

        renderServicesPagination(rows.length);
    }

    function renderServicesPagination(totalRows) {
        const totalPages = Math.max(1, Math.ceil(totalRows / servicesLimit));
        const info = document.getElementById('servicesPageInfo');
        const prev = document.getElementById('servicesPrevPage');
        const next = document.getElementById('servicesNextPage');

        info.textContent = 'Halaman ' + servicesPage + ' / ' + totalPages + ' • Total ' + totalRows + ' data';
        prev.disabled = servicesPage <= 1;
        next.disabled = servicesPage >= totalPages;
    }

    async function loadServices() {
        const tbody = document.querySelector('#servicesTable tbody');
        tbody.innerHTML = '<tr><td colspan="6" class="text-secondary">Memuat data...</td></tr>';
        try {
            const services = PTSP.extractData(await PTSP.api('services?include_inactive=1'));
            serviceRowsCache = services;
            if (!services.length) {
                tbody.innerHTML = '<tr><td colspan="6" class="text-secondary">Belum ada layanan.</td></tr>';
                document.getElementById('serviceCatalogSummary').textContent = 'Total: 0 layanan';
                selectedServiceId = null;
                await refreshServiceRequirementOptions();
                return;
            }

            renderServicesTable();
            await refreshServiceRequirementOptions();
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="6"><div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div></td></tr>';
        }
    }

    async function loadWorkflowOptions() {
        workflowRowsCache = await PTSP.api('services/workflows/options');
        const $workflow = $('#svcWorkflowId');
        $workflow.empty();
        $workflow.append(new Option('Pilih workflow', '', false, false));

        workflowRowsCache.forEach((wf) => {
            const state = Number(wf.is_active) === 1 ? 'aktif' : 'nonaktif';
            $workflow.append(new Option((wf.name || '-') + ' (' + (wf.code || '-') + ', ' + state + ')', wf.id, false, false));
        });

        PTSP.initSelect2('#svcWorkflowId');
    }

    function resetServiceForm() {
        editingServiceId = null;
        document.getElementById('svcName').value = '';
        document.getElementById('svcCode').value = '';
        document.getElementById('svcCode').readOnly = false;
        $('#svcWorkflowId').val('').trigger('change');
        $('#svcTargetLevels').val([]).trigger('change');
        $('#svcDeliveryModes').val(['digital_pdf', 'hardcopy_pickup']).trigger('change');
        document.getElementById('svcDescription').value = '';
        document.getElementById('svcSla').value = '72';
        document.getElementById('svcIsActive').checked = true;
        document.getElementById('componentsContainer').innerHTML = '';
        addComponentRow();
        syncComponentGroupsToTargetLevels();
        document.getElementById('saveServiceBtn').textContent = 'Simpan Layanan';
        document.getElementById('cancelEditServiceBtn').style.display = 'none';
    }

    function startEditService(id) {
        const row = serviceRowsCache.find((item) => Number(item.id) === Number(id));
        if (!row) {
            return;
        }

        editingServiceId = Number(id);
        document.getElementById('svcName').value = row.name || '';
        document.getElementById('svcCode').value = row.code || '';
        document.getElementById('svcCode').readOnly = true;
        $('#svcWorkflowId').val(String(row.workflow_id || '')).trigger('change');
        $('#svcTargetLevels').val(Array.isArray(row.target_levels) ? row.target_levels.map((v) => String(v || '')) : []).trigger('change');
        $('#svcDeliveryModes').val(Array.isArray(row.delivery_modes) && row.delivery_modes.length ? row.delivery_modes.map((v) => String(v || '')) : ['digital_pdf', 'hardcopy_pickup']).trigger('change');
        document.getElementById('svcDescription').value = row.description || '';
        document.getElementById('svcSla').value = String(row.sla_hours || 72);
        document.getElementById('svcIsActive').checked = Number(row.is_active) === 1;

        const components = Array.isArray(row.form_schema) ? row.form_schema : [];
        document.getElementById('componentsContainer').innerHTML = '';
        if (components.length) {
            components.forEach((comp) => addComponentRow(comp));
        } else {
            addComponentRow();
        }

        syncComponentGroupsToTargetLevels();

        document.getElementById('saveServiceBtn').textContent = 'Update Layanan';
        document.getElementById('cancelEditServiceBtn').style.display = '';
        document.getElementById('serviceFormResult').textContent = 'Mode edit layanan aktif.';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async function toggleServiceStatus(id, nextState) {
        const out = document.getElementById('serviceFormResult');
        out.textContent = 'Memperbarui status layanan...';

        try {
            await PTSP.api('services/' + id, {
                method: 'PUT',
                body: JSON.stringify({ is_active: Number(nextState) }),
            });
            out.textContent = 'Status layanan diperbarui.';
            await loadServices();
            await refreshServiceRequirementOptions();
            if (Number(editingServiceId) === Number(id)) {
                resetServiceForm();
            }
        } catch (error) {
            out.textContent = error.message;
        }
    }

    function initServiceRequirementSelect() {
        const $select = $('#requirementServiceSelect');
        $select.select2({
            theme: 'bootstrap-5',
            width: '100%',
            placeholder: 'Pilih layanan',
            ajax: {
                transport: async (params, success, failure) => {
                    try {
                        const rows = PTSP.extractData(await PTSP.api('services?include_inactive=1'));
                        const term = ((params.data && params.data.term) || '').toLowerCase();
                        const mapped = rows
                            .filter((r) => !term || String(r.name || '').toLowerCase().includes(term) || String(r.code || '').toLowerCase().includes(term))
                            .map((r) => ({ id: r.id, text: r.name + ' (' + r.code + ')' }));
                        success({ results: mapped });
                    } catch (error) {
                        failure(error);
                    }
                },
                processResults: (data) => data,
                delay: 200,
            }
        }).on('change', async () => {
            const pickedId = Number($select.val() || 0);
            selectedServiceId = pickedId > 0 ? pickedId : null;
            await loadRequirements();
        });
    }

    async function refreshServiceRequirementOptions() {
        const rows = PTSP.extractData(await PTSP.api('services?include_inactive=1'));
        const mapped = rows.map((r) => ({ id: r.id, text: r.name + ' (' + r.code + ')' }));

        const $select = $('#requirementServiceSelect');
        $select.empty();

        if (!mapped.length) {
            selectedServiceId = null;
            $select.trigger('change.select2');
            await loadRequirements();
            return;
        }

        const selectedExists = mapped.some((item) => Number(item.id) === Number(selectedServiceId));
        if (!selectedExists) {
            selectedServiceId = Number(mapped[0].id);
        }

        mapped.forEach((item) => {
            const option = new Option(item.text, item.id, false, Number(selectedServiceId) === Number(item.id));
            $select.append(option);
        });
        $select.trigger('change.select2');
        $select.val(String(selectedServiceId)).trigger('change');
        await loadRequirements();
    }

    function resetRequirementForm() {
        editingRequirementId = null;
        document.getElementById('reqName').value = '';
        document.getElementById('reqOrder').value = '0';
        document.getElementById('reqRequired').value = '1';
        document.getElementById('reqRules').value = '';
        document.getElementById('saveReqBtn').textContent = 'Tambah Lampiran';
        document.getElementById('cancelReqEditBtn').style.display = 'none';
        document.getElementById('requirementModeBadge').textContent = 'Mode tambah lampiran berkas';
    }

    async function loadRequirements() {
        const container = document.getElementById('requirementsList');
        const selectedFromInput = Number($('#requirementServiceSelect').val() || 0);
        if (selectedFromInput > 0 && Number(selectedServiceId || 0) !== selectedFromInput) {
            selectedServiceId = selectedFromInput;
        }

        if (!selectedServiceId) {
            container.innerHTML = 'Pilih service untuk melihat lampiran berkas.';
            return;
        }

        container.innerHTML = 'Memuat lampiran berkas...';
        try {
            const rows = await PTSP.api('services/' + selectedServiceId + '/requirements');
            if (!rows.length) {
                container.innerHTML = '<div class="text-secondary">Belum ada lampiran berkas untuk layanan ini.</div>';
                return;
            }

            container.innerHTML = rows.map((r) => `
                <div class="border rounded-3 p-2 mb-2">
                    <div class="d-flex justify-content-between align-items-center">
                        <div><span class="fw-semibold">${r.name || '-'}</span> <span class="badge text-bg-light">Urut ${r.sort_order || 0}</span> ${Number(r.is_required) === 1 ? '<span class="badge text-bg-success">Wajib</span>' : '<span class="badge text-bg-secondary">Opsional</span>'}</div>
                        <div class="d-flex gap-1">
                            <button class="btn btn-sm btn-outline-secondary" onclick="editRequirement(${r.id}, '${String(r.name || '').replace(/'/g, "\\'")}', ${Number(r.sort_order || 0)}, ${Number(r.is_required || 0)}, '${String(r.rules || '').replace(/'/g, "\\'")}')">Edit</button>
                            <button class="btn btn-sm btn-outline-danger" onclick="deleteRequirement(${r.id})">Hapus</button>
                        </div>
                    </div>
                    <div class="small text-secondary mt-1">Rules: ${r.rules || '-'}</div>
                </div>
            `).join('');
        } catch (error) {
            container.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }

        await loadServiceFlow();
    }

    async function loadServiceFlow() {
        const target = document.getElementById('serviceFlowBox');
        if (!selectedServiceId) {
            target.innerHTML = 'Pilih service untuk melihat alur.';
            return;
        }

        target.innerHTML = 'Memuat alur...';
        try {
            const data = await PTSP.api('services/' + selectedServiceId + '/flow');
            const steps = data.flow || [];
            if (!steps.length) {
                target.innerHTML = '<div class="text-secondary">Workflow belum dikonfigurasi.</div>';
                return;
            }

            target.innerHTML = `
                <div class="mb-2">SLA Layanan: <strong>${(data.service && data.service.sla_hours) || 0} jam</strong></div>
                ${steps.map((s) => `
                    <div class="border rounded-3 p-2 mb-2">
                        <div class="fw-semibold">Step ${s.step_order || '-'} - ${s.name || '-'}</div>
                        <div class="small text-secondary">Role: ${(s.role_name || s.role_code || 'tidak ditentukan')} • SLA step: ${s.sla_hours || 0} jam</div>
                    </div>
                `).join('')}
            `;
        } catch (error) {
            target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }
    }

    async function deleteRequirement(requirementId) {
        const out = document.getElementById('reqResult');
        if (!selectedServiceId) {
            out.textContent = 'Pilih service terlebih dahulu.';
            return;
        }

        try {
            await PTSP.api('services/' + selectedServiceId + '/requirements/' + requirementId, { method: 'DELETE' });
            out.textContent = 'Lampiran berkas dihapus.';
            if (Number(editingRequirementId) === Number(requirementId)) {
                resetRequirementForm();
            }
            await loadRequirements();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function editRequirement(requirementId, name, sortOrder, isRequired, rules) {
        const out = document.getElementById('reqResult');
        if (!selectedServiceId) {
            out.textContent = 'Pilih service terlebih dahulu.';
            return;
        }

        editingRequirementId = Number(requirementId);
        document.getElementById('reqName').value = name || '';
        document.getElementById('reqOrder').value = String(sortOrder || 0);
        document.getElementById('reqRequired').value = String(Number(isRequired || 0));
        document.getElementById('reqRules').value = rules || '';
        document.getElementById('saveReqBtn').textContent = 'Update Lampiran';
        document.getElementById('cancelReqEditBtn').style.display = '';
        document.getElementById('requirementModeBadge').textContent = 'Mode edit lampiran #' + requirementId;
    }

    async function saveService() {
        const out = document.getElementById('serviceFormResult');
        out.textContent = 'Menyimpan...';

        const payload = {
            name: document.getElementById('svcName').value.trim(),
            code: document.getElementById('svcCode').value.trim(),
            workflow_id: Number($('#svcWorkflowId').val() || 0) || null,
            target_levels: ($('#svcTargetLevels').val() || []).map((v) => String(v || '').trim()).filter(Boolean),
            delivery_modes: ($('#svcDeliveryModes').val() || []).map((v) => String(v || '').trim()).filter(Boolean),
            description: document.getElementById('svcDescription').value.trim(),
            sla_hours: Number(document.getElementById('svcSla').value || 72),
            is_active: document.getElementById('svcIsActive').checked ? 1 : 0,
            form_schema: collectComponents(),
            checklist_schema: collectComponents().map((item) => ({ key: item.key, label: item.label, required: item.required })),
        };

        if (!payload.name || !payload.code) {
            out.textContent = 'Nama dan kode layanan wajib diisi.';
            return;
        }
        if (!payload.form_schema.length) {
            out.textContent = 'Minimal 1 komponen input layanan wajib diisi.';
            return;
        }
        if (!payload.delivery_modes.length) {
            out.textContent = 'Pilih minimal 1 mode output hasil layanan.';
            return;
        }

        try {
            await PTSP.api(editingServiceId ? ('services/' + editingServiceId) : 'services', {
                method: editingServiceId ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
            });
            out.textContent = editingServiceId ? 'Layanan diperbarui.' : 'Layanan tersimpan.';
            resetServiceForm();
            await loadServices();
            await refreshServiceRequirementOptions();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function saveRequirement() {
        const out = document.getElementById('reqResult');
        out.textContent = editingRequirementId ? 'Memperbarui lampiran berkas...' : 'Menyimpan lampiran berkas...';

        if (!selectedServiceId) {
            out.textContent = 'Pilih service terlebih dahulu.';
            return;
        }

        const payload = {
            name: document.getElementById('reqName').value.trim(),
            sort_order: Number(document.getElementById('reqOrder').value || 0),
            is_required: Number(document.getElementById('reqRequired').value || 1),
            rules: document.getElementById('reqRules').value.trim(),
        };

        if (!payload.name) {
            out.textContent = 'Nama requirement wajib diisi.';
            return;
        }

        try {
            await PTSP.api(
                editingRequirementId
                    ? ('services/' + selectedServiceId + '/requirements/' + editingRequirementId)
                    : ('services/' + selectedServiceId + '/requirements'),
                {
                method: editingRequirementId ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
            });
            out.textContent = editingRequirementId ? 'Lampiran berkas diperbarui.' : 'Lampiran berkas ditambahkan.';
            resetRequirementForm();
            await loadRequirements();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    document.getElementById('addComponentBtn').addEventListener('click', () => addComponentRow());
    document.getElementById('addPresetBtn').addEventListener('click', openSessionComponentModal);
    document.getElementById('applySessionComponentsBtn').addEventListener('click', applySessionComponents);
    document.getElementById('componentsContainer').addEventListener('click', (event) => {
        if (event.target.classList.contains('remove-component')) {
            event.target.closest('.component-row')?.remove();
            return;
        }

        if (event.target.classList.contains('copy-component')) {
            const row = event.target.closest('.component-row');
            if (!row) {
                return;
            }

            componentClipboard = componentFromRow(row);
            document.getElementById('serviceFormResult').textContent = 'Komponen berhasil di-copy.';
            return;
        }

        if (event.target.classList.contains('paste-component')) {
            const row = event.target.closest('.component-row');
            if (!row) {
                return;
            }
            if (!componentClipboard) {
                document.getElementById('serviceFormResult').textContent = 'Belum ada komponen yang di-copy.';
                return;
            }

            const payload = Object.assign({}, componentClipboard, {
                level_group: String(row.querySelector('.cmp-level-group').value || componentClipboard.level_group || 'all'),
            });
            insertComponentAfterRow(row, payload);
            document.getElementById('serviceFormResult').textContent = 'Komponen berhasil di-paste.';
            return;
        }

        if (event.target.classList.contains('add-component-by-group')) {
            const group = String(event.target.getAttribute('data-group') || 'all');
            addComponentRow({ level_group: group });
        }
    });
    document.getElementById('componentsContainer').addEventListener('change', (event) => {
        if (!event.target.classList.contains('cmp-level-group')) {
            return;
        }

        const row = event.target.closest('.component-row');
        if (!row) {
            return;
        }

        const nextGroup = String(event.target.value || 'all');
        const target = document.querySelector('.component-group-body[data-group="' + nextGroup + '"]')
            || document.querySelector('.component-group-body[data-group="all"]');
        if (!target) {
            return;
        }

        target.appendChild(row);
    });
    document.getElementById('componentsContainer').addEventListener('dragstart', (event) => {
        const row = event.target.closest('.component-row');
        if (!row) {
            return;
        }

        draggedComponentRow = row;
        row.classList.add('opacity-50');
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', 'component-row');
        }
    });
    document.getElementById('componentsContainer').addEventListener('dragover', (event) => {
        if (!draggedComponentRow) {
            return;
        }

        const targetRow = event.target.closest('.component-row');
        let targetGroup = event.target.closest('.component-group-body');
        if (!targetGroup) {
            const groupBox = event.target.closest('.component-group-box');
            if (groupBox) {
                targetGroup = groupBox.querySelector('.component-group-body');
            }
        }
        if (!targetRow && !targetGroup) {
            return;
        }

        event.preventDefault();

        if (targetRow && targetRow !== draggedComponentRow) {
            const rect = targetRow.getBoundingClientRect();
            const after = event.clientY > rect.top + rect.height / 2;
            if (after) {
                targetRow.after(draggedComponentRow);
            } else {
                targetRow.before(draggedComponentRow);
            }
            return;
        }

        if (targetGroup && !targetRow) {
            targetGroup.appendChild(draggedComponentRow);
        }

        document.querySelectorAll('.component-group-body').forEach((node) => node.classList.remove('drop-active'));
        if (targetGroup) {
            targetGroup.classList.add('drop-active');
        }
    });
    document.getElementById('componentsContainer').addEventListener('dragend', () => {
        document.querySelectorAll('.component-group-body').forEach((node) => node.classList.remove('drop-active'));
        if (draggedComponentRow) {
            const levelSelect = draggedComponentRow.querySelector('.cmp-level-group');
            const parentGroup = draggedComponentRow.closest('.component-group-body');
            if (levelSelect && parentGroup) {
                levelSelect.value = String(parentGroup.getAttribute('data-group') || 'all');
            }
            draggedComponentRow.classList.remove('opacity-50');
            draggedComponentRow = null;
        }
    });
    document.getElementById('saveServiceBtn').addEventListener('click', saveService);
    document.getElementById('cancelEditServiceBtn').addEventListener('click', resetServiceForm);
    document.getElementById('saveReqBtn').addEventListener('click', saveRequirement);
    document.getElementById('cancelReqEditBtn').addEventListener('click', resetRequirementForm);
    document.getElementById('reloadServices').addEventListener('click', loadServices);
    document.getElementById('servicesLimit').addEventListener('change', (event) => {
        servicesLimit = Number(event.target.value || 10);
        servicesPage = 1;
        renderServicesTable();
    });
    document.getElementById('servicesPrevPage').addEventListener('click', () => {
        if (servicesPage > 1) {
            servicesPage -= 1;
            renderServicesTable();
        }
    });
    document.getElementById('servicesNextPage').addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(filteredServiceRows().length / servicesLimit));
        if (servicesPage < totalPages) {
            servicesPage += 1;
            renderServicesTable();
        }
    });
    document.getElementById('serviceSearchInput').addEventListener('input', renderServicesTable);
    document.getElementById('serviceStatusFilter').addEventListener('change', renderServicesTable);
    $('#svcTargetLevels').on('change', syncComponentGroupsToTargetLevels);
    document.getElementById('clearServiceFilterBtn').addEventListener('click', () => {
        document.getElementById('serviceSearchInput').value = '';
        $('#serviceStatusFilter').val('all').trigger('change');
        servicesPage = 1;
        renderServicesTable();
    });

    resetServiceForm();
    resetRequirementForm();
    PTSP.initSelect2('#serviceStatusFilter');
    loadWorkflowOptions();
    loadComponentPresets();
    initServiceRequirementSelect();

    PTSP.metadata().then(function(meta) {
        _servicesMeta = meta;

        var tlSelect = document.getElementById('svcTargetLevels');
        if (tlSelect) {
            tlSelect.innerHTML = _svcTargetLevels().map(function(t) {
                return '<option value="' + t.key + '">' + PTSP.esc(t.label) + '</option>';
            }).join('');
        }

        var dmSelect = document.getElementById('svcDeliveryModes');
        if (dmSelect) {
            dmSelect.innerHTML = _svcDeliveryModes().map(function(m) {
                return '<option value="' + m.key + '">' + PTSP.esc(m.label) + '</option>';
            }).join('');
        }

        PTSP.initSelect2('#svcTargetLevels');
        PTSP.initSelect2('#svcDeliveryModes');
    }).catch(function() {
        PTSP.initSelect2('#svcTargetLevels');
        PTSP.initSelect2('#svcDeliveryModes');
    }).then(function() {
        return requireAuth();
    }).then(function(me) {
        if (!me) return;
        loadServices();
    });

    window.deleteRequirement = deleteRequirement;
    window.editRequirement = editRequirement;
    window.startEditService = startEditService;
    window.toggleServiceStatus = toggleServiceStatus;
