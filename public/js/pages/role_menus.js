    let rolesCache = [];
    let menuActiveItems = [];
    let menuInactiveItems = [];
    let masterMenusCache = [];
    let selectedRole = '';
    let dragKey = '';
    let roleFormModal;
    let masterMenuModal;
    let masterMenuFormModal;

    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    function renderMenuList() {
        const list = document.getElementById('roleMenuSortableList');
        const activeCount = document.getElementById('activeMenuCount');
        if (activeCount) activeCount.textContent = (menuActiveItems || []).length;
        
        if (!menuActiveItems || !menuActiveItems.length) {
            list.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-inboxes"></i>
                    <p class="mb-0">Tidak ada menu untuk role ini.</p>
                </div>`;
        } else {
            list.innerHTML = menuActiveItems.map((item, index) => `
                <div class="menu-item p-3 d-flex align-items-center justify-content-between gap-3" draggable="true" data-key="${escapeHtml(item.key)}" data-index="${index}">
                    <div class="d-flex align-items-center gap-3 overflow-hidden">
                        <i class="bi bi-grip-vertical drag-handle fs-5"></i>
                        <div class="d-flex align-items-center justify-content-center bg-light rounded p-2 text-primary flex-shrink-0" style="width: 40px; height: 40px;">
                            <i class="${escapeHtml(item.icon || 'bi-circle')}"></i>
                        </div>
                        <div class="text-truncate">
                            <div class="fw-bold text-dark text-truncate">${escapeHtml(item.label || item.key)}</div>
                            <div class="small text-muted text-truncate"><span class="badge bg-light text-dark border me-1">${escapeHtml(item.section || 'Lainnya')}</span> ${escapeHtml(item.url || '#')}</div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-3">
                        <span class="badge bg-light text-secondary border d-none d-sm-inline-block px-2 py-1">${escapeHtml(item.key)}</span>
                        <button class="btn btn-sm btn-light text-danger border-0 role-menu-disable rounded-circle shadow-sm flex-shrink-0" style="width: 32px; height: 32px; display:flex; align-items:center; justify-content:center;" type="button" data-key="${escapeHtml(item.key)}" title="Hapus dari role ini">
                            <i class="bi bi-dash-lg"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        }

        const inactiveList = document.getElementById('roleMenuInactiveList');
        const inactiveCount = document.getElementById('inactiveMenuCount');
        if (inactiveCount) inactiveCount.textContent = (menuInactiveItems || []).length;

        if (!menuInactiveItems || !menuInactiveItems.length) {
            inactiveList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-check2-circle text-success" style="font-size: 2rem;"></i>
                    <p class="mb-0 text-success fw-medium">Semua menu sudah aktif.</p>
                </div>`;
        } else {
            inactiveList.innerHTML = menuInactiveItems.map((item) => `
                <div class="menu-item p-3 d-flex align-items-center justify-content-between gap-2" data-key="${escapeHtml(item.key)}">
                    <div class="d-flex align-items-center gap-3 overflow-hidden">
                        <div class="d-flex align-items-center justify-content-center bg-light rounded p-2 text-secondary flex-shrink-0" style="width: 36px; height: 36px;">
                            <i class="${escapeHtml(item.icon || 'bi-circle')}"></i>
                        </div>
                        <div class="text-truncate">
                            <div class="fw-bold text-dark text-truncate" style="font-size: 0.9rem;">${escapeHtml(item.label || item.key)}</div>
                            <div class="small text-muted text-truncate" style="font-size: 0.8rem;">${escapeHtml(item.section || 'Lainnya')}</div>
                        </div>
                    </div>
                    <button class="btn btn-sm btn-light text-success border-0 role-menu-enable rounded-circle shadow-sm flex-shrink-0" style="width: 32px; height: 32px; display:flex; align-items:center; justify-content:center;" type="button" data-key="${escapeHtml(item.key)}" title="Tambahkan ke role ini">
                        <i class="bi bi-plus-lg"></i>
                    </button>
                </div>
            `).join('');
        }

        bindDragEvents();
        bindEnableDisableEvents();
    }

    function bindDragEvents() {
        const nodes = Array.from(document.querySelectorAll('#roleMenuSortableList .menu-item[draggable="true"]'));
        const listArea = document.getElementById('roleMenuSortableList');
        
        nodes.forEach((node) => {
            node.addEventListener('dragstart', (event) => {
                dragKey = String(node.getAttribute('data-key') || '');
                node.classList.add('opacity-50');
                event.dataTransfer.effectAllowed = 'move';
            });

            node.addEventListener('dragend', () => {
                node.classList.remove('opacity-50');
                listArea.classList.remove('drag-over');
                dragKey = '';
            });

            node.addEventListener('dragover', (event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                listArea.classList.add('drag-over');
            });

            node.addEventListener('dragleave', (event) => {
                listArea.classList.remove('drag-over');
            });

            node.addEventListener('drop', (event) => {
                event.preventDefault();
                listArea.classList.remove('drag-over');
                const targetKey = String(node.getAttribute('data-key') || '');
                if (!dragKey || !targetKey || dragKey === targetKey) {
                    return;
                }

                const from = menuActiveItems.findIndex((item) => String(item.key) === dragKey);
                const to = menuActiveItems.findIndex((item) => String(item.key) === targetKey);
                if (from < 0 || to < 0) {
                    return;
                }

                const moving = menuActiveItems.splice(from, 1)[0];
                menuActiveItems.splice(to, 0, moving);
                renderMenuList();
                document.getElementById('roleMenuResult').innerHTML = '<i class="bi bi-info-circle text-info me-1"></i>Urutan berubah. Klik Simpan Urutan untuk menerapkan.';
            });
        });
    }

    function bindEnableDisableEvents() {
        document.querySelectorAll('.role-menu-enable').forEach((node) => {
            node.addEventListener('click', () => {
                const key = String(node.getAttribute('data-key') || '');
                const idx = menuInactiveItems.findIndex((item) => String(item.key) === key);
                if (idx < 0) {
                    return;
                }

                const moved = menuInactiveItems.splice(idx, 1)[0];
                menuActiveItems.push(moved);
                renderMenuList();
                document.getElementById('roleMenuResult').innerHTML = '<i class="bi bi-info-circle text-info me-1"></i>Menu ditambahkan. Klik Simpan Urutan.';
            });
        });

        document.querySelectorAll('.role-menu-disable').forEach((node) => {
            node.addEventListener('click', () => {
                const key = String(node.getAttribute('data-key') || '');
                const idx = menuActiveItems.findIndex((item) => String(item.key) === key);
                if (idx < 0) {
                    return;
                }

                const moved = menuActiveItems.splice(idx, 1)[0];
                menuInactiveItems.push(moved);
                renderMenuList();
                document.getElementById('roleMenuResult').innerHTML = '<i class="bi bi-info-circle text-info me-1"></i>Menu dikurangi. Klik Simpan Urutan.';
            });
        });
    }

    async function loadRoles(selectCode = null) {
        let res = await PTSP.api('role-menus/roles');
        rolesCache = Array.isArray(res) ? res : (res?.data || []);
        
        const select = document.getElementById('roleMenuRoleSelect');
        select.innerHTML = rolesCache.map((role) => '<option value="' + escapeHtml(role.code || '') + '">' + escapeHtml((role.name || '-') + ' (' + (role.code || '-') + ')') + '</option>').join('');
        
        if (!rolesCache.length) {
            select.innerHTML = '<option value="">(Belum ada role)</option>';
        }

        if (selectCode) {
            selectedRole = selectCode;
        } else if (!selectedRole && rolesCache.length) {
            selectedRole = String(rolesCache[0].code || '');
        } else if (selectedRole && !rolesCache.find((r) => r.code === selectedRole) && rolesCache.length) {
            selectedRole = String(rolesCache[0].code || '');
        }

        select.value = selectedRole;

        PTSP.initSelect2('#roleMenuRoleSelect');
        if (window.jQuery) {
            jQuery('#roleMenuRoleSelect').val(selectedRole).trigger('change.select2');
        }
        
        loadRoleMenus();
    }

    async function loadRoleMenus() {
        const result = document.getElementById('roleMenuResult');
        const list = document.getElementById('roleMenuSortableList');

        if (!selectedRole) {
            list.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-inboxes"></i>
                    <p class="mb-0">Pilih role terlebih dahulu.</p>
                </div>`;
            return;
        }

        list.innerHTML = `
            <div class="empty-state">
                <div class="spinner-border text-primary mb-3" role="status"></div>
                <p class="mb-0">Memuat menu role...</p>
            </div>`;
        result.innerHTML = '<i class="bi bi-hourglass-split me-1 text-primary"></i>Memuat menu...';

        try {
            const response = await PTSP.api('role-menus/' + encodeURIComponent(selectedRole));
            const allMenus = Array.isArray(response.menus) ? response.menus : [];
            menuActiveItems = allMenus.filter((item) => Boolean(item.enabled));
            menuInactiveItems = allMenus.filter((item) => !Boolean(item.enabled));
            renderMenuList();
            result.innerHTML = '<i class="bi bi-check-circle-fill me-1 text-success"></i>Menu role dimuat. Drag item untuk mengubah urutan.';
        } catch (error) {
            list.innerHTML = `
                <div class="empty-state text-danger">
                    <i class="bi bi-exclamation-triangle text-danger"></i>
                    <p class="mb-0">${escapeHtml(error.message)}</p>
                </div>`;
            result.innerHTML = '<i class="bi bi-exclamation-circle-fill me-1 text-danger"></i>' + PTSP.esc(error.message);
        }
    }

    async function saveRoleMenuOrder() {
        const result = document.getElementById('roleMenuResult');
        if (!selectedRole) {
            result.innerHTML = '<i class="bi bi-exclamation-circle-fill me-1 text-danger"></i>Pilih role terlebih dahulu.';
            return;
        }

        const keys = menuActiveItems.map((item) => String(item.key || '')).filter(Boolean);

        result.innerHTML = '<i class="bi bi-hourglass-split me-1 text-primary"></i>Menyimpan urutan menu...';
        try {
            await PTSP.api('role-menus/' + encodeURIComponent(selectedRole) + '/reorder', {
                method: 'PUT',
                body: JSON.stringify({ menu_keys: keys }),
            });
            result.innerHTML = '<i class="bi bi-check-circle-fill me-1 text-success"></i>Urutan menu role berhasil disimpan.';
        } catch (error) {
            result.innerHTML = '<i class="bi bi-exclamation-circle-fill me-1 text-danger"></i>' + PTSP.esc(error.message);
        }
    }

    function openAddRoleModal() {
        document.getElementById('roleFormId').value = '';
        document.getElementById('roleFormName').value = '';
        document.getElementById('roleFormCode').value = '';
        document.getElementById('roleFormError').textContent = '';
        document.getElementById('roleFormModalTitle').innerHTML = '<i class="bi bi-person-badge text-primary me-2"></i>Tambah Role';
        
        if (!roleFormModal) {
            roleFormModal = new bootstrap.Modal(document.getElementById('roleFormModal'));
        }
        roleFormModal.show();
    }

    function openEditRoleModal() {
        if (!selectedRole) return;
        const role = rolesCache.find((r) => r.code === selectedRole);
        if (!role) return;

        document.getElementById('roleFormId').value = role.id;
        document.getElementById('roleFormName').value = role.name || '';
        document.getElementById('roleFormCode').value = role.code || '';
        document.getElementById('roleFormError').textContent = '';
        document.getElementById('roleFormModalTitle').innerHTML = '<i class="bi bi-person-badge text-primary me-2"></i>Edit Role';
        
        if (!roleFormModal) {
            roleFormModal = new bootstrap.Modal(document.getElementById('roleFormModal'));
        }
        roleFormModal.show();
    }

    async function saveRole() {
        const id = document.getElementById('roleFormId').value;
        const name = document.getElementById('roleFormName').value.trim();
        const code = document.getElementById('roleFormCode').value.trim();
        const errorNode = document.getElementById('roleFormError');

        if (!name || !code) {
            errorNode.innerHTML = '<i class="bi bi-exclamation-circle-fill me-1"></i>Nama dan Kode Role wajib diisi.';
            return;
        }

        const payload = { name, code };

        try {
            document.getElementById('saveRoleBtn').disabled = true;
            errorNode.innerHTML = '<div class="spinner-border spinner-border-sm me-1" role="status"></div>Menyimpan...';
            
            let url = 'role-menus/roles';
            let method = 'POST';
            if (id) {
                url = 'role-menus/roles/' + id;
                method = 'PUT';
            }

            await PTSP.api(url, {
                method: method,
                body: JSON.stringify(payload),
            });

            roleFormModal.hide();
            await loadRoles(code.toLowerCase());
        } catch (error) {
            errorNode.innerHTML = '<i class="bi bi-exclamation-circle-fill me-1"></i>' + PTSP.esc(error.message);
        } finally {
            document.getElementById('saveRoleBtn').disabled = false;
        }
    }

    async function deleteRole() {
        if (!selectedRole) return;
        const role = rolesCache.find((r) => r.code === selectedRole);
        if (!role) return;

        if (!confirm('Apakah Anda yakin ingin menghapus role ini?')) return;
        
        try {
            await PTSP.api('role-menus/roles/' + role.id, {
                method: 'DELETE'
            });
            selectedRole = '';
            await loadRoles();
        } catch (error) {
            Swal.fire({ title: 'Error', text: error.message, icon: 'error', confirmButtonColor: '#1f6f65' });
        }
    }

    const roleSelectNode = document.getElementById('roleMenuRoleSelect');
    roleSelectNode.addEventListener('change', (event) => {
        selectedRole = String(event.target.value || '');
        loadRoleMenus();
    });
    if (window.jQuery) {
        jQuery(roleSelectNode).on('change', function () {
            selectedRole = String(this.value || '');
            loadRoleMenus();
        });
    }
    document.getElementById('reloadRoleMenuBtn').addEventListener('click', loadRoleMenus);
    document.getElementById('saveRoleMenuOrderBtn').addEventListener('click', saveRoleMenuOrder);
    
    document.getElementById('openAddRoleBtn').addEventListener('click', openAddRoleModal);
    document.getElementById('openEditRoleBtn').addEventListener('click', openEditRoleModal);
    document.getElementById('deleteRoleBtn').addEventListener('click', deleteRole);
    document.getElementById('saveRoleBtn').addEventListener('click', saveRole);

    // Master Menu Logic
    async function loadMasterMenus() {
        try {
            let res = await PTSP.api('role-menus/master');
            masterMenusCache = Array.isArray(res) ? res : (res?.data || []);
            const tbody = document.querySelector('#masterMenuTable tbody');
            if (!masterMenusCache.length) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">Tidak ada data master menu.</td></tr>';
                return;
            }
            tbody.innerHTML = masterMenusCache.map(m => `
                <tr>
                    <td>
                        <div class="d-flex align-items-center gap-3">
                            <div class="bg-light rounded p-2 text-primary d-flex align-items-center justify-content-center flex-shrink-0" style="width: 40px; height: 40px;">
                                <i class="${escapeHtml(m.icon)} fs-5"></i>
                            </div>
                            <div>
                                <div class="fw-bold text-dark">${escapeHtml(m.label)}</div>
                                <div class="small text-muted"><code class="text-secondary bg-light px-1 rounded">${escapeHtml(m.menu_key)}</code> ${m.is_public == 1 ? '<span class="badge bg-info ms-1">Publik</span>' : ''}</div>
                            </div>
                        </div>
                    </td>
                    <td><span class="text-secondary">${escapeHtml(m.url)}</span></td>
                    <td><span class="badge bg-light text-dark border">${escapeHtml(m.section || 'Uncategorized')}</span></td>
                    <td class="text-center">
                        <div class="btn-group shadow-sm">
                            <button class="btn btn-sm btn-light border edit-mm-btn text-primary" data-id="${m.id}" title="Edit"><i class="bi bi-pencil"></i></button>
                            <button class="btn btn-sm btn-light border delete-mm-btn text-danger" data-id="${m.id}" title="Hapus"><i class="bi bi-trash"></i></button>
                        </div>
                    </td>
                </tr>
            `).join('');
            
            document.querySelectorAll('.edit-mm-btn').forEach(btn => btn.addEventListener('click', () => openEditMasterMenuModal(btn.getAttribute('data-id'))));
            document.querySelectorAll('.delete-mm-btn').forEach(btn => btn.addEventListener('click', () => deleteMasterMenu(btn.getAttribute('data-id'))));
        } catch (error) {
            document.querySelector('#masterMenuTable tbody').innerHTML = '<tr><td colspan="4" class="text-danger py-4 text-center"><i class="bi bi-exclamation-triangle me-2"></i>Gagal memuat: ' + escapeHtml(error.message) + '</td></tr>';
        }
    }

    document.getElementById('manageMasterMenuBtn').addEventListener('click', () => {
        if (!masterMenuModal) masterMenuModal = new bootstrap.Modal(document.getElementById('masterMenuModal'));
        loadMasterMenus();
        masterMenuModal.show();
    });

    document.getElementById('openAddMasterMenuBtn').addEventListener('click', () => {
        document.getElementById('mmFormId').value = '';
        document.getElementById('masterMenuForm').reset();
        document.getElementById('masterMenuFormError').textContent = '';
        document.getElementById('masterMenuFormTitle').innerHTML = '<i class="bi bi-menu-button-wide text-primary me-2"></i>Tambah Master Menu';
        if (!masterMenuFormModal) masterMenuFormModal = new bootstrap.Modal(document.getElementById('masterMenuFormModal'));
        masterMenuFormModal.show();
    });

    function openEditMasterMenuModal(id) {
        const m = masterMenusCache.find(x => x.id == id);
        if (!m) return;
        document.getElementById('mmFormId').value = m.id;
        document.getElementById('mmFormKey').value = m.menu_key || '';
        document.getElementById('mmFormLabel').value = m.label || '';
        document.getElementById('mmFormUrl').value = m.url || '';
        document.getElementById('mmFormIcon').value = m.icon || '';
        document.getElementById('mmFormSection').value = m.section || '';
        document.getElementById('mmFormPublic').checked = m.is_public == 1;
        document.getElementById('masterMenuFormError').textContent = '';
        document.getElementById('masterMenuFormTitle').innerHTML = '<i class="bi bi-menu-button-wide text-primary me-2"></i>Edit Master Menu';
        if (!masterMenuFormModal) masterMenuFormModal = new bootstrap.Modal(document.getElementById('masterMenuFormModal'));
        masterMenuFormModal.show();
    }

    document.getElementById('saveMasterMenuBtn').addEventListener('click', async () => {
        const id = document.getElementById('mmFormId').value;
        const payload = {
            menu_key: document.getElementById('mmFormKey').value.trim(),
            label: document.getElementById('mmFormLabel').value.trim(),
            url: document.getElementById('mmFormUrl').value.trim(),
            icon: document.getElementById('mmFormIcon').value.trim(),
            section: document.getElementById('mmFormSection').value.trim(),
            is_public: document.getElementById('mmFormPublic').checked ? 1 : 0
        };

        if (!payload.menu_key || !payload.label || !payload.url || !payload.icon) {
            document.getElementById('masterMenuFormError').innerHTML = '<i class="bi bi-exclamation-circle-fill me-1"></i>Semua field dengan tanda * wajib diisi.';
            return;
        }

        try {
            document.getElementById('saveMasterMenuBtn').disabled = true;
            document.getElementById('masterMenuFormError').innerHTML = '<div class="spinner-border spinner-border-sm me-1" role="status"></div>Menyimpan...';
            
            let url = 'role-menus/master';
            let method = 'POST';
            if (id) {
                url = 'role-menus/master/' + id;
                method = 'PUT';
            }

            await PTSP.api(url, {
                method: method,
                body: JSON.stringify(payload),
            });

            masterMenuFormModal.hide();
            await loadMasterMenus();
            if (selectedRole) loadRoleMenus();
        } catch (error) {
            document.getElementById('masterMenuFormError').innerHTML = '<i class="bi bi-exclamation-circle-fill me-1"></i>' + PTSP.esc(error.message);
        } finally {
            document.getElementById('saveMasterMenuBtn').disabled = false;
        }
    });

    async function deleteMasterMenu(id) {
        if (!confirm('Hapus master menu ini? Perhatian: Menu akan hilang dari semua role yang menggunakannya.')) return;
        try {
            await PTSP.api('role-menus/master/' + id, { method: 'DELETE' });
            await loadMasterMenus();
            if (selectedRole) loadRoleMenus();
        } catch (error) {
            Swal.fire({ title: 'Error', text: error.message, icon: 'error', confirmButtonColor: '#1f6f65' });
        }
    }

    async function initRoleMenuEditor() {
        try {
            await loadRoles();
        } catch (error) {
            document.getElementById('roleMenuResult').innerHTML = '<i class="bi bi-exclamation-circle-fill me-1 text-danger"></i>' + PTSP.esc(error.message);
        }
    }

    requireAuth('role_menu.manage').then(me => { if (!me) return; initRoleMenuEditor(); });