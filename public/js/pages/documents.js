    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    async function loadSubmissionOptions() {
        const select = document.getElementById('genSubmissionId');
        const rows = await PTSP.api('documents/submissions');

        select.innerHTML = ['<option value=""></option>'].concat(
            rows.map((row) => '<option value="' + Number(row.id) + '">' + escapeHtml(row.text || '-') + '</option>')
        ).join('');

        PTSP.initSelect2('#genSubmissionId');
    }

    async function loadDocuments() {
        const target = document.getElementById('docList');
        target.innerHTML = '<div class="text-secondary small">Memuat dokumen...</div>';
        try {
            const docs = PTSP.extractData(await PTSP.api('documents'));
            if (!docs.length) {
                target.innerHTML = '<div class="text-secondary small">Belum ada dokumen.</div>';
                return;
            }
            target.innerHTML = docs.map((d) => `
                <div class="border rounded-3 p-2 mb-2">
                    <div class="fw-semibold">${d.title || '-'}</div>
                    <div class="small text-secondary">No: ${d.document_no || '-'} â€¢ ${d.document_type || '-'}</div>
                    <a class="btn btn-sm btn-outline-success mt-2" href="/api/v1/public/documents/${d.id}/download" target="_blank">Download</a>
                </div>
            `).join('');
        } catch (error) {
            target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }
    }

    document.getElementById('reloadDocs').addEventListener('click', loadDocuments);

    document.getElementById('generateBtn').addEventListener('click', async () => {
        const submissionId = Number(document.getElementById('genSubmissionId').value || 0);
        const docType = document.getElementById('genDocType').value.trim();
        const title = document.getElementById('genTitle').value.trim();
        const out = document.getElementById('genResult');
        if (!submissionId) {
            out.textContent = 'Submission ID wajib diisi.';
            return;
        }

        try {
            const res = await PTSP.api('documents/generate/' + submissionId, {
                method: 'POST',
                body: JSON.stringify({ document_type: docType, title: title })
            });
            out.textContent = 'Dokumen berhasil dibuat: ' + (res.document_no || res.id);
            await loadDocuments();
        } catch (error) {
            out.textContent = error.message;
        }
    });

    document.getElementById('signBtn').addEventListener('click', async () => {
        const docId = Number(document.getElementById('signDocId').value || 0);
        const out = document.getElementById('signResult');
        if (!docId) {
            out.textContent = 'Document ID wajib diisi.';
            return;
        }

        try {
            const res = await PTSP.api('documents/' + docId + '/sign', { method: 'POST' });
            out.textContent = 'Dokumen signed: ' + (res.signed_at || 'ok');
            await loadDocuments();
        } catch (error) {
            out.textContent = error.message;
        }
    });

    async function initDocumentsPage() {
        try {
            await Promise.all([loadSubmissionOptions(), loadDocuments()]);
        } catch (error) {
            document.getElementById('genResult').textContent = error.message;
        }
    }

    requireAuth('document.export').then(me => { if (!me) return; initDocumentsPage(); });