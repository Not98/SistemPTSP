    let delegationUserOptions = [];
    let delegationDocumentOptions = [];
    let currentTab = 'active';

    function showTab(tab) {
        currentTab = tab;
        document.getElementById('delegationListTitle').textContent = tab === 'active' ? 'Daftar Delegasi Aktif' : 'Semua Delegasi (History)';
        document.querySelectorAll('#delegationTabs .nav-link').forEach((a, i) => {
            a.classList.toggle('active', (i === 0 && tab === 'active') || (i === 1 && tab === 'history'));
        });
        loadDelegations();
    }

    async function loadDelegationUsers() {
        delegationUserOptions = await PTSP.api('delegations/users');
        const from = document.getElementById('delFrom');
        const to   = document.getElementById('delTo');
        const html = ['<option value=""></option>'].concat(delegationUserOptions.map(u => '<option value="'+Number(u.id)+'">'+PTSP.esc(u.text||'-')+'</option>')).join('');
        from.innerHTML = html;
        to.innerHTML   = html;
        PTSP.initSelect2('#delFrom');
        PTSP.initSelect2('#delTo');
    }

    async function loadDelegationDocuments() {
        delegationDocumentOptions = await PTSP.api('delegations/documents');
        const doc  = document.getElementById('delDocument');
        doc.innerHTML = ['<option value=""></option>'].concat(delegationDocumentOptions.map(d => '<option value="'+Number(d.id)+'">'+PTSP.esc(d.text||'-')+'</option>')).join('');
        PTSP.initSelect2('#delDocument');
    }

    async function loadDelegations() {
        const target = document.getElementById('delegationList');
        target.innerHTML = '<div class="small text-secondary">Memuat...</div>';
        try {
            const endpoint = currentTab === 'history' ? 'delegations/history' : 'delegations';
            const rows = PTSP.extractData(await PTSP.api(endpoint));
            if (!rows.length) { target.innerHTML = '<div class="small text-secondary">Belum ada delegasi.</div>'; return; }
            target.innerHTML = rows.map(d => `
                <div class="border rounded-3 p-2 mb-2">
                    <div class="d-flex justify-content-between align-items-start">
                        <div>
                            <div class="fw-semibold">${PTSP.esc(d.from_user_name||'User #'+d.from_user_id)} &rarr; ${PTSP.esc(d.to_user_name||'User #'+d.to_user_id)}</div>
                            <div class="small text-secondary">Referensi: ${PTSP.esc((d.reference_type||'-').replace('_',' '))} | ${PTSP.esc(d.document_no||'-')} | ${PTSP.esc(d.document_title||'-')}</div>
                            <div class="small text-secondary">${PTSP.esc(d.start_at||'-')} s/d ${PTSP.esc(d.end_at||'-')}</div>
                            <div class="small">${PTSP.esc(d.reason||'-')}</div>
                        </div>
                        <div>
                            ${d.is_active ? `<span class="badge text-bg-success me-1">Aktif</span>` : `<span class="badge text-bg-secondary me-1">Tidak Aktif</span>`}
                            ${d.is_active ? `<button class="btn btn-sm btn-outline-danger" onclick="revokeDelegation(${d.id})">Revoke</button>` : ''}
                        </div>
                    </div>
                </div>`).join('');
        } catch(error) { target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>'; }
    }

    async function revokeDelegation(id) {
        const conf = await Swal.fire({ title: 'Revoke delegasi ini?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Revoke', cancelButtonText: 'Batal' });
        if (!conf.isConfirmed) return;
        try {
            await PTSP.api('delegations/' + id + '/revoke', { method: 'POST' });
            Swal.fire('Berhasil', 'Delegasi berhasil direvoke.', 'success');
            await loadDelegations();
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    }

    document.getElementById('saveDelegationBtn').addEventListener('click', async () => {
        const out = document.getElementById('delegationResult');
        const payload = {
            from_user_id: Number(document.getElementById('delFrom').value || 0),
            to_user_id: Number(document.getElementById('delTo').value || 0),
            reference_type: String(document.getElementById('delReferenceType').value || ''),
            document_id: Number(document.getElementById('delDocument').value || 0),
            start_at: document.getElementById('delStart').value,
            end_at: document.getElementById('delEnd').value,
            reason: document.getElementById('delReason').value.trim()
        };
        if (!payload.from_user_id || !payload.to_user_id || !payload.reference_type || !payload.document_id || !payload.start_at || !payload.end_at) {
            out.textContent = 'Field wajib belum lengkap.';
            return;
        }
        try {
            await PTSP.api('delegations', { method: 'POST', body: JSON.stringify(payload) });
            out.textContent = 'Delegasi tersimpan.';
            if (window.jQuery) {
                jQuery('#delFrom').val('').trigger('change');
                jQuery('#delTo').val('').trigger('change');
                jQuery('#delDocument').val('').trigger('change');
            }
            await loadDelegations();
        } catch(error) { out.textContent = error.message; }
    });

    document.getElementById('reloadDelegations').addEventListener('click', loadDelegations);

    async function initDelegationsPage() {
        try {
            // Options bisa paralel, lalu load data setelah keduanya siap
            await Promise.all([loadDelegationUsers(), loadDelegationDocuments()]);
            await loadDelegations();
        } catch(error) { document.getElementById('delegationResult').textContent = error.message; }
    }

    requireAuth('delegation.manage').then(me => { if (!me) return; initDelegationsPage(); });