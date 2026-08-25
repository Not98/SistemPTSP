    let usersCache = [];
    let rolesCache = [];
    let selectedUserId = null;
    let selectedUsers = new Set();
    let userFormModal;
    let importModal;
    let notifyModal;
    let failedImportPath = '';
    let roleModal;
    let usersPage = 1;
    let usersLimit = 10;
    let usersKeyword = '';

    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    async function loadRoles() {
        rolesCache = await PTSP.api('roles');
        const roleInfo = document.getElementById('importRoleCodesInfo');
        const roleCodes = rolesCache.map((role) => String(role.code || '').trim()).filter(Boolean);
        roleInfo.textContent = roleCodes.length
            ? ('Role level tersedia: ' + roleCodes.join(', '))
            : 'Role level tersedia: -';
    }

    function renderImportReportRows(rows) {
        const tbody = document.querySelector('#importResultTable tbody');
        if (!Array.isArray(rows) || !rows.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-secondary">Tidak ada baris yang diproses.</td></tr>';
            return;
        }

        tbody.innerHTML = rows.map((item) => {
            const status = String(item.status || '').toLowerCase();
            const statusBadge = status === 'success'
                ? '<span class="badge text-bg-success">Berhasil</span>'
                : '<span class="badge text-bg-danger">Gagal</span>';

            return '<tr>'
                + '<td>' + escapeHtml(item.row_no || '-') + '</td>'
                + '<td>' + escapeHtml(item.name || '-') + '</td>'
                + '<td>' + escapeHtml(item.email || '-') + '</td>'
                + '<td>' + escapeHtml(item.role_codes || '-') + '</td>'
                + '<td>' + statusBadge + '</td>'
                + '<td>' + escapeHtml(item.message || '-') + '</td>'
                + '</tr>';
        }).join('');
    }

    async function loadUsers() {
        const tbody = document.querySelector('#usersTable tbody');
        tbody.innerHTML = '<tr><td colspan="7" class="text-secondary">Memuat data user...</td></tr>';

        try {
            const query = usersKeyword ? ('&q=' + encodeURIComponent(usersKeyword)) : '';
            const response = await PTSP.api('users?page=' + usersPage + '&per_page=' + usersLimit + query);
            usersCache = Array.isArray(response.data) ? response.data : (Array.isArray(response) ? response : []);
            const pag = response.pagination || null;
            
            if (!usersCache.length) {
                tbody.innerHTML = '<tr><td colspan="7" class="text-secondary">Belum ada user.</td></tr>';
                PTSP.renderPagination(pag, function(p) { usersPage = p; loadUsers(); }, 'usersPagination', function(lim) { usersLimit = lim; usersPage = 1; loadUsers(); });
                updateSelectedUsersInfo();
                return;
            }

            tbody.innerHTML = usersCache.map((user) => {
                const roleBadges = (user.roles || []).map((r) => '<span class="badge text-bg-light border me-1 mb-1">' + escapeHtml(r.code || '-') + '</span>').join('');
                const uid = Number(user.id);
                const checked = selectedUsers.has(uid) ? 'checked' : '';
                return `
                    <tr>
                        <td><input type="checkbox" class="form-check-input user-check" data-user-id="${uid}" ${checked}></td>
                        <td>${escapeHtml(user.name || '-')}</td>
                        <td>${escapeHtml(user.email || '-')}</td>
                        <td>${escapeHtml(user.telegram_chat_id || '-')}</td>
                        <td>${roleBadges || '<span class="text-secondary small">Tanpa role</span>'}</td>
                        <td>${Number(user.is_active) === 1 ? '<span class="badge text-bg-success">Aktif</span>' : '<span class="badge text-bg-secondary">Nonaktif</span>'}</td>
                        <td>
                            <div class="d-flex gap-1 flex-wrap">
                                <button class="btn btn-sm btn-outline-primary" onclick="openEditUserModal(${uid})">Edit</button>
                                <button class="btn btn-sm btn-outline-success" onclick="openRoleModal(${uid})">Role</button>
                                <button class="btn btn-sm btn-outline-warning" onclick="resetUserPassword(${uid})">Reset PW</button>
                                <button class="btn btn-sm btn-outline-danger" onclick="deleteUser(${uid})">Hapus</button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
            bindUserSelectionEvents();
            PTSP.renderPagination(pag, function(p) { usersPage = p; loadUsers(); }, 'usersPagination', function(lim) { usersLimit = lim; usersPage = 1; loadUsers(); });
            updateSelectedUsersInfo();
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="7"><div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div></td></tr>';
        }
    }

    function bindUserSelectionEvents() {
        document.querySelectorAll('.user-check').forEach((node) => {
            node.addEventListener('change', (event) => {
                const uid = Number(event.target.getAttribute('data-user-id'));
                if (!uid) {
                    return;
                }

                if (event.target.checked) {
                    selectedUsers.add(uid);
                } else {
                    selectedUsers.delete(uid);
                }
                syncCheckAllState();
                updateSelectedUsersInfo();
            });
        });

        syncCheckAllState();
    }

    function syncCheckAllState() {
        const visibleChecks = Array.from(document.querySelectorAll('.user-check'));
        const allChecked = visibleChecks.length > 0 && visibleChecks.every((el) => el.checked);
        document.getElementById('usersCheckAll').checked = allChecked;
    }

    function updateSelectedUsersInfo() {
        const count = selectedUsers.size;
        document.getElementById('selectedUsersInfo').textContent = count + ' user dipilih';
        document.getElementById('notifyTargetInfo').textContent = count + ' user dipilih';
        // Tampilkan bulk role button jika ada user terpilih
        const bulkBtn = document.getElementById('bulkRoleBtn');
        if (bulkBtn) bulkBtn.classList.toggle('d-none', count === 0);
    }

    async function downloadApiFile(path, downloadName) {
        const token = PTSP.getToken();
        const url = PTSP.API_BASE + '/' + path;
        try {
            const res = await fetch(url, {
                headers: token ? { 'Authorization': 'Bearer ' + token } : {}
            });
            if (!res.ok) throw new Error('Download gagal: ' + res.status);
            const blob = await res.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = downloadName || 'download';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
        } catch (e) {
            Swal.fire('Error', e.message, 'error');
        }
    }



    function openRoleModal(userId) {
        selectedUserId = userId;
        const user = usersCache.find((item) => Number(item.id) === Number(userId));
        if (!user) {
            return;
        }

        document.getElementById('roleModalUser').textContent = (user.name || '-') + ' - ' + (user.email || '-');
        const selectedRoleCodes = new Set((user.roles || []).map((r) => String(r.code || '')));

        const select = document.getElementById('roleSelect');
        select.innerHTML = rolesCache.map((role) => {
            const code = String(role.code || '');
            const checked = selectedRoleCodes.has(code) ? 'checked' : '';
            return '<option value="' + escapeHtml(code) + '" ' + checked + '>' + escapeHtml(role.name || code) + ' (' + escapeHtml(code) + ')</option>';
        }).join('');

        PTSP.initSelect2('#roleSelect', document.getElementById('roleModal'));

        document.getElementById('roleUpdateResult').textContent = '';

        if (!roleModal) {
            roleModal = new bootstrap.Modal(document.getElementById('roleModal'));
        }
        roleModal.show();
    }

    function openAddUserModal() {
        document.getElementById('userFormId').value = '';
        document.getElementById('userFormName').value = '';
        document.getElementById('userFormEmail').value = '';
        document.getElementById('userFormPassword').value = '';
        document.getElementById('userFormPhone').value = '';
        document.getElementById('userFormTelegram').value = '';
        document.getElementById('userFormIsActive').value = '1';
        document.getElementById('userFormError').textContent = '';
        document.getElementById('userFormModalTitle').textContent = 'Tambah User';
        document.getElementById('userFormPasswordAst').style.display = 'inline';
        document.getElementById('userFormPasswordHelp').textContent = 'Minimal 6 karakter.';

        const select = document.getElementById('userFormRoleSelect');
        select.innerHTML = rolesCache.map((role) => {
            const code = String(role.code || '');
            return '<option value="' + escapeHtml(code) + '">' + escapeHtml(role.name || code) + ' (' + escapeHtml(code) + ')</option>';
        }).join('');
        PTSP.initSelect2('#userFormRoleSelect', document.getElementById('userFormModal'));
        $('#userFormRoleSelect').val([]).trigger('change');

        if (!userFormModal) {
            userFormModal = new bootstrap.Modal(document.getElementById('userFormModal'));
        }
        userFormModal.show();
    }

    function openEditUserModal(userId) {
        const user = usersCache.find((item) => Number(item.id) === Number(userId));
        if (!user) return;

        document.getElementById('userFormId').value = user.id;
        document.getElementById('userFormName').value = user.name || '';
        document.getElementById('userFormEmail').value = user.email || '';
        document.getElementById('userFormPassword').value = '';
        document.getElementById('userFormPhone').value = user.phone || '';
        document.getElementById('userFormTelegram').value = user.telegram_chat_id || '';
        document.getElementById('userFormIsActive').value = user.is_active || '0';
        document.getElementById('userFormError').textContent = '';
        document.getElementById('userFormModalTitle').textContent = 'Edit User';
        document.getElementById('userFormPasswordAst').style.display = 'none';
        document.getElementById('userFormPasswordHelp').textContent = 'Kosongkan jika tidak ingin mengubah password.';

        const selectedRoleCodes = new Set((user.roles || []).map((r) => String(r.code || '')));
        const select = document.getElementById('userFormRoleSelect');
        select.innerHTML = rolesCache.map((role) => {
            const code = String(role.code || '');
            const selected = selectedRoleCodes.has(code) ? 'selected' : '';
            return '<option value="' + escapeHtml(code) + '" ' + selected + '>' + escapeHtml(role.name || code) + ' (' + escapeHtml(code) + ')</option>';
        }).join('');
        PTSP.initSelect2('#userFormRoleSelect', document.getElementById('userFormModal'));

        if (!userFormModal) {
            userFormModal = new bootstrap.Modal(document.getElementById('userFormModal'));
        }
        userFormModal.show();
    }

    async function saveUser() {
        const id = document.getElementById('userFormId').value;
        const name = document.getElementById('userFormName').value.trim();
        const email = document.getElementById('userFormEmail').value.trim();
        const password = document.getElementById('userFormPassword').value;
        const phone = document.getElementById('userFormPhone').value.trim();
        const telegram = document.getElementById('userFormTelegram').value.trim();
        const isActive = document.getElementById('userFormIsActive').value;
        const roles = $('#userFormRoleSelect').val() || [];
        const errorNode = document.getElementById('userFormError');

        if (!name || !email) {
            errorNode.textContent = 'Nama dan Email wajib diisi.';
            return;
        }

        if (!id && password.length < 6) {
            errorNode.textContent = 'Password baru minimal 6 karakter.';
            return;
        }

        const payload = {
            name: name,
            email: email,
            phone: phone,
            telegram_chat_id: telegram,
            is_active: isActive,
            role_codes: roles
        };
        if (password) {
            payload.password = password;
        }

        try {
            document.getElementById('saveUserBtn').disabled = true;
            errorNode.textContent = 'Menyimpan...';
            
            let url = 'users';
            let method = 'POST';
            if (id) {
                url = 'users/' + id;
                method = 'PUT';
            }

            await PTSP.api(url, {
                method: method,
                body: JSON.stringify(payload),
            });

            userFormModal.hide();
            await loadUsers();
        } catch (error) {
            errorNode.textContent = error.message;
        } finally {
            document.getElementById('saveUserBtn').disabled = false;
        }
    }

    async function deleteUser(userId) {
        if (!confirm('Apakah Anda yakin ingin menghapus user ini?')) return;
        
        try {
            await PTSP.api('users/' + userId, {
                method: 'DELETE'
            });
            await loadUsers();
        } catch (error) {
            Swal.fire({ title: 'Error', text: error.message, icon: 'error', confirmButtonColor: '#1f6f65' });
        }
    }

    async function saveRoles() {
        if (!selectedUserId) {
            return;
        }

        const selectedCodes = ($('#roleSelect').val() || []).map((code) => String(code || '').trim()).filter(Boolean);
        const resultNode = document.getElementById('roleUpdateResult');
        resultNode.textContent = 'Menyimpan role...';

        try {
            await PTSP.api('users/' + selectedUserId + '/roles', {
                method: 'PUT',
                body: JSON.stringify({ role_codes: selectedCodes }),
            });

            resultNode.textContent = 'Role berhasil diperbarui.';
            await loadUsers();
        } catch (error) {
            resultNode.textContent = error.message;
        }
    }

    async function runImportUsers() {
        const input = document.getElementById('usersImportFile');
        const summary = document.getElementById('importSummaryText');
        const file = (input.files || [])[0];
        if (!file) {
            summary.textContent = 'Silakan pilih file .xlsx terlebih dahulu.';
            return;
        }

        summary.textContent = 'Import berjalan...';
        document.getElementById('importFailedDownloadWrap').classList.add('d-none');
        failedImportPath = '';
        renderImportReportRows([]);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const result = await PTSP.api('users/import-xlsx', {
                method: 'POST',
                body: formData,
            });

            const success = Number(result.success || 0);
            const failed = Number(result.failed || 0);
            const processed = Number(result.processed || 0);
            summary.innerHTML = 'Diproses: ' + processed + ' â€¢ <span class="text-success">Berhasil: ' + success + '</span> â€¢ <span class="text-danger">Gagal: ' + failed + '</span>';
            renderImportReportRows(result.report_rows || []);

            failedImportPath = String(result.failed_download_path || '');
            if (failed > 0 && failedImportPath) {
                document.getElementById('importFailedDownloadWrap').classList.remove('d-none');
            }

            await loadUsers();
        } catch (error) {
            summary.textContent = error.message;
        }
    }

    async function sendBulkNotification() {
        const userIds = Array.from(selectedUsers.values());
        const title = document.getElementById('notifyTitle').value.trim();
        const message = document.getElementById('notifyMessage').value.trim();
        const channels = ['channelInApp', 'channelEmail', 'channelTelegram']
            .map((id) => document.getElementById(id))
            .filter((node) => node && node.checked)
            .map((node) => node.value);

        const resultNode = document.getElementById('notifyResultText');
        if (!userIds.length) {
            resultNode.textContent = 'Pilih user terlebih dahulu.';
            return;
        }

        if (!channels.length) {
            resultNode.textContent = 'Pilih minimal satu channel.';
            return;
        }

        if (!message) {
            resultNode.textContent = 'Pesan wajib diisi.';
            return;
        }

        resultNode.textContent = 'Mengirim notifikasi...';

        try {
            const res = await PTSP.api('users/notify', {
                method: 'POST',
                body: JSON.stringify({
                    user_ids: userIds,
                    channels,
                    title,
                    message,
                }),
            });
            resultNode.textContent = (res.message || 'Selesai') + ' (' + Number(res.sent_users || 0) + ' user).';
        } catch (error) {
            resultNode.textContent = error.message;
        }
    }

    document.getElementById('saveRolesBtn').addEventListener('click', saveRoles);
    document.getElementById('saveUserBtn').addEventListener('click', saveUser);
    document.getElementById('openAddUserBtn').addEventListener('click', openAddUserModal);
    document.getElementById('reloadUsers').addEventListener('click', loadUsers);
    document.getElementById('usersSearchBtn').addEventListener('click', () => {
        usersKeyword = document.getElementById('usersSearch').value.trim();
        usersPage = 1;
        loadUsers();
    });
    document.getElementById('usersSearchReset').addEventListener('click', () => {
        usersKeyword = '';
        document.getElementById('usersSearch').value = '';
        usersPage = 1;
        loadUsers();
    });
    document.getElementById('usersSearch').addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            usersKeyword = document.getElementById('usersSearch').value.trim();
            usersPage = 1;
            loadUsers();
        }
    });

    document.getElementById('usersCheckAll').addEventListener('change', (event) => {
        const checked = event.target.checked;
        document.querySelectorAll('.user-check').forEach((node) => {
            const uid = Number(node.getAttribute('data-user-id'));
            node.checked = checked;
            if (checked) {
                selectedUsers.add(uid);
            } else {
                selectedUsers.delete(uid);
            }
        });
        updateSelectedUsersInfo();
    });

    document.getElementById('openImportBtn').addEventListener('click', () => {
        if (!importModal) {
            importModal = new bootstrap.Modal(document.getElementById('importModal'));
        }
        document.getElementById('importSummaryText').textContent = 'Belum ada proses import.';
        document.getElementById('importFailedDownloadWrap').classList.add('d-none');
        failedImportPath = '';
        renderImportReportRows([]);
        importModal.show();
    });

    document.getElementById('runImportBtn').addEventListener('click', runImportUsers);
    document.getElementById('downloadImportTemplateBtn').addEventListener('click', async () => {
        try {
            await downloadApiFile('users/import-template', 'user-import-template.xlsx');
        } catch (error) {
            document.getElementById('importSummaryText').textContent = error.message;
        }
    });
    document.getElementById('downloadFailedImportBtn').addEventListener('click', async () => {
        if (!failedImportPath) {
            return;
        }
        try {
            await downloadApiFile(failedImportPath, 'user-import-failed.xlsx');
        } catch (error) {
            document.getElementById('importSummaryText').textContent = error.message;
        }
    });

    document.getElementById('openNotifyBtn').addEventListener('click', () => {
        if (!notifyModal) {
            notifyModal = new bootstrap.Modal(document.getElementById('notifyModal'));
        }
        document.getElementById('notifyResultText').textContent = '';
        updateSelectedUsersInfo();
        notifyModal.show();
    });

    document.getElementById('sendNotifyBtn').addEventListener('click', sendBulkNotification);

    // usersLimit select is gone from PTSP.renderPagination, replaced by standard pagination UI

    async function initUserManagement() {
        try {
            await Promise.all([loadRoles(), loadUsers()]);
            updateSelectedUsersInfo();
        } catch (error) {
            document.querySelector('#usersTable tbody').innerHTML = '<tr><td colspan="7"><div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div></td></tr>';
        }
    }

    requireAuth('user.manage').then(me => { if (!me) return; initUserManagement(); });

    // Reset Password
    window.resetUserPassword = async function(userId) {
        const user = usersCache.find(u => Number(u.id) === userId);
        const name = user ? (user.name || 'User #' + userId) : 'User #' + userId;
        const conf = await Swal.fire({
            title: 'Reset password ' + name + '?',
            text: 'Password baru akan digenerate otomatis dan dikirim notifikasi ke user.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Reset',
            cancelButtonText: 'Batal'
        });
        if (!conf.isConfirmed) return;
        try {
            const res = await PTSP.api('users/' + userId + '/reset-password', { method: 'POST' });
            Swal.fire({
                title: 'Password Direset',
                html: 'Password baru: <code class="user-select-all">' + PTSP.esc(res.new_password) + '</code><br><small class="text-secondary">Beritahukan ke user secara langsung.</small>',
                icon: 'success'
            });
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    };

    // Bulk Assign Role untuk user-user yang dicentang
    document.getElementById('bulkRoleBtn').addEventListener('click', async () => {
        if (!selectedUsers.size) { Swal.fire('Info', 'Pilih minimal satu user terlebih dahulu.', 'info'); return; }
        const rolesAvail = rolesCache || [];
        if (!rolesAvail.length) { Swal.fire('Error', 'Daftar role belum dimuat.', 'error'); return; }
        const opts = Object.fromEntries(rolesAvail.map(r => [r.code, r.code + (r.name ? ' (' + r.name + ')' : '')]));
        const { value: selectedCodes } = await Swal.fire({
            title: 'Bulk Assign Role ke ' + selectedUsers.size + ' user',
            html: '<select id="bulkRoleSelect" class="form-select" multiple>' + Object.entries(opts).map(([k, v]) => '<option value="' + PTSP.esc(k) + '">' + PTSP.esc(v) + '</option>').join('') + '</select>',
            showCancelButton: true,
            confirmButtonText: 'Assign',
            cancelButtonText: 'Batal',
            preConfirm: () => Array.from(document.getElementById('bulkRoleSelect').selectedOptions).map(o => o.value)
        });
        if (!selectedCodes || !selectedCodes.length) { Swal.fire('Info', 'Pilih minimal satu role.', 'info'); return; }
        try {
            const res = await PTSP.api('users/bulk-roles', {
                method: 'POST',
                body: JSON.stringify({ user_ids: Array.from(selectedUsers), role_codes: selectedCodes })
            });
            Swal.fire('Berhasil', res.message || 'Role diperbarui.', 'success');
            selectedUsers.clear();
            await loadUsers();
            updateSelectedUsersInfo();
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    });



    // Export Email JSON
    document.getElementById('exportEmailBtn').addEventListener('click', async () => {
        const { value: formValues } = await Swal.fire({
            title: 'Export Email (emailimport.json)',
            html: '<div class="text-start">'
                + '<div class="mb-2"><label class="form-label small">Domain Email</label><input class="form-control form-control-sm" id="swalEmailDomain" value="man2brebes.sch.id"></div>'
                + '<div class="mb-2"><label class="form-label small">Default Password</label><input class="form-control form-control-sm" id="swalEmailPass" value="Password123!"></div>'
                + '<div class="mb-2"><label class="form-label small">Filter Role (kosong = semua)</label><select class="form-select form-select-sm" id="swalEmailRole"><option value="">Semua User</option></select></div>'
                + '</div>',
            confirmButtonText: '<i class="bi bi-download me-1"></i> Export',
            confirmButtonColor: '#1f6f65',
            showCancelButton: true,
            cancelButtonText: 'Batal',
            didOpen: function() {
                var sel = document.getElementById('swalEmailRole');
                if (rolesCache && rolesCache.length) {
                    rolesCache.forEach(function(r) {
                        var opt = document.createElement('option');
                        opt.value = r.code;
                        opt.textContent = r.code + ' (' + (r.name || '') + ')';
                        sel.appendChild(opt);
                    });
                }
            },
            preConfirm: function() {
                return {
                    domain: document.getElementById('swalEmailDomain').value,
                    password: document.getElementById('swalEmailPass').value,
                    role: document.getElementById('swalEmailRole').value,
                };
            }
        });

        if (!formValues) return;

        try {
            var qs = 'domain=' + encodeURIComponent(formValues.domain)
                   + '&password=' + encodeURIComponent(formValues.password)
                   + (formValues.role ? '&role=' + encodeURIComponent(formValues.role) : '');

            var token = PTSP.getToken();
            var res = await fetch(PTSP.API_BASE + '/users/export-email?' + qs, {
                headers: token ? { 'Authorization': 'Bearer ' + token } : {}
            });

            if (!res.ok) throw new Error('Export gagal: HTTP ' + res.status);

            var blob = await res.blob();
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'emailimport.json';
            document.body.appendChild(a);
            a.click();
            setTimeout(function() { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
        } catch(e) {
            Swal.fire('Error', e.message, 'error');
        }
    });
