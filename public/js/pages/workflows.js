    let workflowsCache = [];
    let rolesCache = [];
    let editingWorkflowId = 0;
    let workflowModal;
    let stepModal;
    const stepRowsByWorkflow = {};
    let dragStepId = 0;

    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    async function loadRoles() {
        rolesCache = await PTSP.api('workflows/roles');
        const roleSelect = document.getElementById('stepRoleId');
        roleSelect.innerHTML = '<option value="">Tanpa Role</option>' + rolesCache.map((row) => '<option value="' + Number(row.id) + '">' + escapeHtml((row.name || '-') + ' (' + (row.code || '-') + ')') + '</option>').join('');
        PTSP.initSelect2('#stepRoleId');
    }

    function hydrateWorkflowSelect() {
        const options = workflowsCache.map((row) => '<option value="' + Number(row.id) + '">' + escapeHtml((row.name || '-') + ' (' + (row.code || '-') + ')') + '</option>').join('');
        const wfSelect = document.getElementById('stepWorkflowId');
        wfSelect.innerHTML = options;
        PTSP.initSelect2('#stepWorkflowId');
    }

    async function loadSteps(workflowId) {
        const rows = await PTSP.api('workflows/' + workflowId + '/steps');
        return rows;
    }

    async function loadWorkflows() {
        const target = document.getElementById('workflowList');
        target.innerHTML = '<div class="small text-secondary">Memuat workflow...</div>';

        try {
            workflowsCache = PTSP.extractData(await PTSP.api('workflows'));
            hydrateWorkflowSelect();

            if (!workflowsCache.length) {
                target.innerHTML = '<div class="small text-secondary">Belum ada workflow.</div>';
                return;
            }

            const blocks = [];
            for (const wf of workflowsCache) {
                const steps = await loadSteps(Number(wf.id));
                stepRowsByWorkflow[Number(wf.id)] = Array.isArray(steps) ? steps.slice() : [];
                const stepsHtml = steps.length
                    ? steps.map((step) => `
                        <tr draggable="true" data-workflow-id="${Number(wf.id)}" data-step-id="${Number(step.id)}" class="wf-step-row">
                            <td><span class="text-secondary" style="cursor:grab;">&#9776;</span> ${Number(step.step_order || 0)}</td>
                            <td>${escapeHtml(step.name || '-')}</td>
                            <td>${escapeHtml(step.role_name || '-')}</td>
                            <td>${Number(step.sla_hours || 0)}</td>
                            <td><button class="btn btn-sm btn-outline-danger" onclick="deleteStep(${Number(step.id)})">Hapus</button></td>
                        </tr>
                    `).join('')
                    : '<tr><td colspan="5" class="text-secondary">Belum ada step.</td></tr>';

                blocks.push(`
                    <div class="border rounded-3 p-3 mb-3">
                        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                            <div>
                                <div class="fw-semibold">${escapeHtml(wf.name || '-')} <span class="badge text-bg-light border">${escapeHtml(wf.code || '-')}</span></div>
                                <div class="small text-secondary">${escapeHtml(wf.description || '-')} â€¢ ${Number(wf.steps_count || 0)} step â€¢ ${Number(wf.is_active) === 1 ? 'aktif' : 'nonaktif'}</div>
                            </div>
                            <div class="d-flex gap-2">
                                <button class="btn btn-sm btn-outline-secondary" onclick="saveStepOrder(${Number(wf.id)})">Simpan Urutan Step</button>
                                <button class="btn btn-sm btn-outline-success" onclick="editWorkflow(${Number(wf.id)})">Edit</button>
                            </div>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm align-middle mb-0">
                                <thead><tr><th>#</th><th>Step</th><th>Role</th><th>SLA</th><th>Aksi</th></tr></thead>
                                <tbody>${stepsHtml}</tbody>
                            </table>
                        </div>
                    </div>
                `);
            }

            target.innerHTML = blocks.join('');
            bindStepDragDrop();
        } catch (error) {
            target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }
    }

    function bindStepDragDrop() {
        document.querySelectorAll('.wf-step-row').forEach((row) => {
            row.addEventListener('dragstart', (event) => {
                dragStepId = Number(row.getAttribute('data-step-id') || 0);
                row.classList.add('opacity-50');
                event.dataTransfer.effectAllowed = 'move';
            });

            row.addEventListener('dragend', () => {
                dragStepId = 0;
                row.classList.remove('opacity-50');
            });

            row.addEventListener('dragover', (event) => {
                event.preventDefault();
            });

            row.addEventListener('drop', (event) => {
                event.preventDefault();
                const workflowId = Number(row.getAttribute('data-workflow-id') || 0);
                const targetStepId = Number(row.getAttribute('data-step-id') || 0);
                if (!workflowId || !dragStepId || dragStepId === targetStepId) {
                    return;
                }

                const rows = stepRowsByWorkflow[workflowId] || [];
                const from = rows.findIndex((item) => Number(item.id) === dragStepId);
                const to = rows.findIndex((item) => Number(item.id) === targetStepId);
                if (from < 0 || to < 0) {
                    return;
                }

                const moving = rows.splice(from, 1)[0];
                rows.splice(to, 0, moving);
                stepRowsByWorkflow[workflowId] = rows;

                const out = document.getElementById('wfResult');
                out.textContent = 'Urutan step workflow berubah. Klik Simpan Urutan Step pada workflow terkait.';

                const tbody = row.closest('tbody');
                if (tbody) {
                    const dragged = Array.from(tbody.querySelectorAll('.wf-step-row')).find((n) => Number(n.getAttribute('data-step-id') || 0) === dragStepId);
                    if (dragged) {
                        tbody.insertBefore(dragged, row);
                    }
                }
            });
        });
    }

    function editWorkflow(id) {
        const row = workflowsCache.find((item) => Number(item.id) === Number(id));
        if (!row) {
            return;
        }

        editingWorkflowId = Number(row.id);
        document.getElementById('wfName').value = row.name || '';
        document.getElementById('wfCode').value = row.code || '';
        document.getElementById('wfDescription').value = row.description || '';
        document.getElementById('wfIsActive').checked = Number(row.is_active) === 1;
        document.getElementById('workflowModalTitle').textContent = 'Edit Workflow';
        if (!workflowModal) {
            workflowModal = new bootstrap.Modal(document.getElementById('workflowModal'));
        }
        workflowModal.show();
    }

    window.editWorkflow = editWorkflow;

    async function saveWorkflow() {
        const payload = {
            name: document.getElementById('wfName').value.trim(),
            code: document.getElementById('wfCode').value.trim(),
            description: document.getElementById('wfDescription').value.trim(),
            is_active: document.getElementById('wfIsActive').checked ? 1 : 0,
        };

        const out = document.getElementById('wfResult');
        if (!payload.name || !payload.code) {
            out.textContent = 'Nama dan code workflow wajib diisi.';
            return;
        }

        out.textContent = 'Menyimpan workflow...';
        try {
            if (editingWorkflowId > 0) {
                await PTSP.api('workflows/' + editingWorkflowId, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                out.textContent = 'Workflow berhasil diperbarui.';
            } else {
                await PTSP.api('workflows', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                out.textContent = 'Workflow berhasil dibuat.';
            }

            editingWorkflowId = 0;
            document.getElementById('wfName').value = '';
            document.getElementById('wfCode').value = '';
            document.getElementById('wfDescription').value = '';
            document.getElementById('wfIsActive').checked = true;
            document.getElementById('workflowModalTitle').textContent = 'Tambah Workflow';
            if (workflowModal) {
                workflowModal.hide();
            }
            await loadWorkflows();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function addStep() {
        const workflowId = Number(document.getElementById('stepWorkflowId').value || 0);
        const payload = {
            name: document.getElementById('stepName').value.trim(),
            step_order: Number(document.getElementById('stepOrder').value || 0),
            role_id: Number(document.getElementById('stepRoleId').value || 0) || null,
            sla_hours: Number(document.getElementById('stepSlaHours').value || 24),
            is_parallel: document.getElementById('stepParallel').checked ? 1 : 0,
            parallel_group: Number(document.getElementById('stepParallelGroup').value || 0) || null,
        };

        const out = document.getElementById('stepResult');
        if (!workflowId || !payload.name || !payload.step_order) {
            out.textContent = 'Workflow, nama step, dan urutan wajib diisi.';
            return;
        }

        out.textContent = 'Menyimpan step...';
        try {
            await PTSP.api('workflows/' + workflowId + '/steps', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            out.textContent = 'Step workflow berhasil ditambahkan.';
            document.getElementById('stepName').value = '';
            document.getElementById('stepOrder').value = '1';
            document.getElementById('stepSlaHours').value = '24';
            document.getElementById('stepParallel').checked = false;
            document.getElementById('stepParallelGroup').value = '';
            if (window.jQuery) {
                jQuery('#stepRoleId').val('').trigger('change');
            }
            if (stepModal) {
                stepModal.hide();
            }
            await loadWorkflows();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function saveStepOrder(workflowId) {
        const rows = stepRowsByWorkflow[workflowId] || [];
        if (!rows.length) {
            return;
        }

        const stepIds = rows.map((item) => Number(item.id || 0)).filter((id) => id > 0);
        if (!stepIds.length) {
            return;
        }

        const out = document.getElementById('wfResult');
        out.textContent = 'Menyimpan urutan step workflow...';
        try {
            await PTSP.api('workflows/' + workflowId + '/steps/reorder', {
                method: 'PUT',
                body: JSON.stringify({ step_ids: stepIds })
            });
            out.textContent = 'Urutan step workflow berhasil disimpan.';
            await loadWorkflows();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    window.saveStepOrder = saveStepOrder;

    async function deleteStep(stepId) {
        const delResult = await Swal.fire({title:'Hapus Step?',text:'Step workflow ini akan dihapus permanen.',icon:'warning',showCancelButton:true,confirmButtonText:'Ya, Hapus',cancelButtonText:'Batal',confirmButtonColor:'#dc3545',cancelButtonColor:'#6c757d'}); if (!delResult.isConfirmed) {
            return;
        }

        try {
            await PTSP.api('workflow-steps/' + stepId, { method: 'DELETE' });
            await loadWorkflows();
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    }

    window.deleteStep = deleteStep;

    document.getElementById('openWorkflowModalBtn').addEventListener('click', () => {
        editingWorkflowId = 0;
        document.getElementById('wfName').value = '';
        document.getElementById('wfCode').value = '';
        document.getElementById('wfDescription').value = '';
        document.getElementById('wfIsActive').checked = true;
        document.getElementById('workflowModalTitle').textContent = 'Tambah Workflow';
        if (!workflowModal) {
            workflowModal = new bootstrap.Modal(document.getElementById('workflowModal'));
        }
        workflowModal.show();
    });

    document.getElementById('openStepModalBtn').addEventListener('click', () => {
        if (!stepModal) {
            stepModal = new bootstrap.Modal(document.getElementById('stepModal'));
        }
        stepModal.show();
    });

    document.getElementById('saveWorkflowBtn').addEventListener('click', saveWorkflow);
    document.getElementById('addStepBtn').addEventListener('click', addStep);
    document.getElementById('reloadWorkflows').addEventListener('click', loadWorkflows);

    async function initWorkflowPage() {
        try {
            await Promise.all([loadRoles(), loadWorkflows()]);
        } catch (error) {
            document.getElementById('wfResult').textContent = error.message;
        }
    }

    requireAuth('service.update').then(me => { if (!me) return; initWorkflowPage(); });