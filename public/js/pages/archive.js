    function buildArchiveParams() {
        const params = new URLSearchParams();
        const q = document.getElementById('archiveQuery').value.trim();
        if (q) params.set('q', q);
        const df = document.getElementById('archiveDateFrom').value;
        if (df) params.set('date_from', df);
        const dt = document.getElementById('archiveDateTo').value;
        if (dt) params.set('date_to', dt);
        const dt2 = document.getElementById('archiveDocType').value;
        if (dt2) params.set('doc_type', dt2);
        return params.toString();
    }

    async function searchArchive() {
        const qs    = buildArchiveParams();
        const target = document.getElementById('archiveResult');
        target.innerHTML = 'Memuat...';
        try {
            const rows = PTSP.extractData(await PTSP.api('archive/search?' + qs));
            if (!rows.length) { target.innerHTML = '<div class="text-secondary">Data arsip tidak ditemukan.</div>'; return; }
            target.innerHTML = rows.map(row => `
                <div class="border rounded-3 p-2 mb-2 d-flex justify-content-between align-items-start">
                    <div>
                        <div class="fw-semibold">${PTSP.esc(row.title||'-')}</div>
                        <div class="small text-secondary">${PTSP.esc(row.document_no||'-')} &bull; ${PTSP.esc(row.document_type||'-')} &bull; ${PTSP.esc(row.service_name||'-')}</div>
                        <div class="small text-secondary">${PTSP.esc(row.created_at||'-')}</div>
                    </div>
                    <div class="d-flex flex-column gap-1">
                        <button class="btn btn-sm btn-outline-success" onclick="downloadDoc(${row.id})">Download</button>
                        <button class="btn btn-sm btn-outline-secondary" onclick="applyWatermark(${row.id})">Watermark</button>
                    </div>
                </div>`).join('');
        } catch(error) { target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>'; }
    }

    async function downloadDoc(id) {
        try {
            const token = PTSP.getToken() || '';
            const res = await fetch(PTSP.API_BASE + '/public/documents/' + id + '/download', {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) { Swal.fire('Error', 'Gagal download', 'error'); return; }
            const blob = await res.blob();
            const url  = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'dokumen-' + id + '.pdf';
            a.click();
            URL.revokeObjectURL(url);
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    }

    async function applyWatermark(id) {
        const { value: text } = await Swal.fire({
            title: 'Pilih watermark',
            input: 'select',
            inputOptions: { SALINAN: 'SALINAN', ARSIP: 'ARSIP', RAHASIA: 'RAHASIA', DRAFT: 'DRAFT', DIBATALKAN: 'DIBATALKAN' },
            showCancelButton: true,
        });
        if (!text) return;
        try {
            const res = await PTSP.api('documents/' + id + '/watermark', { method: 'POST', body: JSON.stringify({ watermark_text: text }) });
            Swal.fire('Berhasil', res.message || 'Watermark diterapkan.', 'success');
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    }

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
        const qs = buildArchiveParams();
        const token = PTSP.getToken() || '';
        // Redirect dengan token di header tidak bisa via link biasa — gunakan fetch+blob
        fetch(PTSP.API_BASE + '/archive/export-csv?' + qs, { headers: { 'Authorization': 'Bearer ' + token } })
            .then(r => r.blob())
            .then(blob => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'arsip_' + new Date().toISOString().slice(0,10) + '.csv';
                a.click();
                URL.revokeObjectURL(url);
            }).catch(e => Swal.fire('Error', e.message, 'error'));
    });

    document.getElementById('autoArchiveBtn').addEventListener('click', async () => {
        const conf = await Swal.fire({ title: 'Auto-Archive?', text: 'Pengajuan selesai >30 hari akan diarsipkan.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Lakukan', cancelButtonText: 'Batal' });
        if (!conf.isConfirmed) return;
        try {
            const res = await PTSP.api('archive/auto', { method: 'POST' });
            Swal.fire('Berhasil', res.message || 'Auto-archive selesai.', 'success');
        } catch(e) { Swal.fire('Error', e.message, 'error'); }
    });

    document.getElementById('searchArchiveBtn').addEventListener('click', searchArchive);
    document.getElementById('archiveQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchArchive(); });
    // Auth guard
    requireAuth('archive.view').then(me => { if (!me) return; });