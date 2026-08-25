// ===== ESCAPE HTML =====
function escapeHtml(val) {
    if (val == null) return '';
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ===== STATUS TONE =====
let _portalStatuses = null;

function normalizeStatusTone(status) {
    const s = String(status).toLowerCase();
    if (_portalStatuses && Array.isArray(_portalStatuses)) {
        var match = _portalStatuses.find(function(st) {
            return st.code === s || (st.name && st.name.toLowerCase() === s);
        });
        if (match) {
            if (match.code === 'approved') return 'done';
            if (match.code === 'rejected') return 'rejected';
            if (Number(match.is_terminal) === 1) return match.code === 'rejected' ? 'rejected' : 'done';
            return 'pending';
        }
    }
    if (s.includes('approved') || s.includes('selesai') || s.includes('done')) return 'done';
    if (s.includes('rejected') || s.includes('ditolak') || s.includes('tolak')) return 'rejected';
    return 'pending';
}

// ===== LOAD SERVICES =====
let allServices = [];

async function loadPublicServices() {
    const target = document.getElementById('publicServiceList');
    target.innerHTML = '<div class="empty-state"><span class="loading-spinner"></span><p class="mt-2 mb-0 small">Memuat layanan...</p></div>';

    try {
        const response = await fetch(PTSP.API_BASE + '/public/services');
        const rows = await response.json().catch(() => []);
        if (!response.ok) throw new Error('Gagal memuat layanan.');

        if (!Array.isArray(rows) || !rows.length) {
            target.innerHTML = '<div class="empty-state"><i class="bi bi-inbox"></i><p>Belum ada layanan aktif.</p></div>';
            document.getElementById('statServices').textContent = '0';
            return;
        }

        allServices = rows;
        document.getElementById('statServices').textContent = String(rows.length);
        renderServices(rows, target);
    } catch (error) {
        target.innerHTML = '<div class="alert alert-warning mb-0"><i class="bi bi-exclamation-triangle me-1"></i>' + escapeHtml(error.message) + '</div>';
    }
}

function renderServices(rows, target) {
    if (!rows.length) {
        target.innerHTML = '<div class="empty-state"><i class="bi bi-search"></i><p>Tidak ada layanan cocok.</p></div>';
        return;
    }
    // Simpan data service di Map agar showServiceDetail bisa ambil by index tanpa DOM scraping
    target.innerHTML = rows.map((item, idx) => `
        <div class="service-item"
             onclick="showServiceDetail(${escapeHtml(String(item.id || 0))})"
             data-svc-idx="${idx}">
            <div class="d-flex justify-content-between align-items-start gap-2">
                <div class="min-w-0">
                    <div class="fw-semibold">${escapeHtml(item.name || '-')}</div>
                    <div class="small text-secondary mb-1">${escapeHtml(item.description || 'Layanan PTSP')}</div>
                    <span class="service-sla"><i class="bi bi-hourglass-split"></i> SLA ${Number(item.sla_hours || 0)} jam</span>
                </div>
                <i class="bi bi-chevron-right text-muted mt-1"></i>
            </div>
        </div>
    `).join('');
}

// ===== SEARCH SERVICES =====
document.getElementById('searchService').addEventListener('input', function() {
    const q = this.value.trim().toLowerCase();
    const filtered = allServices.filter(s =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.code || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
    );
    renderServices(filtered, document.getElementById('publicServiceList'));
});

// ===== SERVICE DETAIL (MODAL) =====
// Data diambil dari allServices array, bukan dari DOM (aman dari XSS/injection)
function showServiceDetail(serviceId) {
    const item = allServices.find(s => s.id === serviceId);
    if (!item) return;

    const slaText = 'SLA ' + Number(item.sla_hours || 0) + ' jam';

    Swal.fire({
        title: escapeHtml(item.name || '-'),
        html: '<p style="color:#6d7682;font-size:.9rem;">' + escapeHtml(item.description || 'Layanan PTSP') + '</p>' +
              '<p style="font-size:.85rem;color:#1f6f65;font-weight:600;"><i class="bi bi-hourglass-split me-1"></i>' + escapeHtml(slaText) + '</p>' +
              '<hr><p style="font-size:.85rem;"><i class="bi bi-info-circle me-1"></i>Silakan daftar layanan ini secara online atau datang ke loket PTSP.</p>',
        icon: 'info',
        showCancelButton: true,
        confirmButtonText: '<i class="bi bi-clipboard-plus me-1"></i> Daftar Sekarang',
        cancelButtonText: 'Tutup',
        confirmButtonColor: '#1f6f65',
        cancelButtonColor: '#6c757d',
        customClass: { popup: 'swal2-border-radius' }
    }).then((result) => {
        if (result.isConfirmed) {
            openWizardWithService(item.id, item.name, item.code);
        }
    });
}

// ===== TRACK TICKET =====
async function trackTicket() {
    const ticket = document.getElementById('ticketInput').value.trim();
    const result = document.getElementById('trackResult');
    const docs = document.getElementById('documentList');
    const btn = document.getElementById('trackBtn');

    if (!ticket) {
        result.innerHTML = '<span class="text-danger"><i class="bi bi-exclamation-circle me-1"></i>Nomor ticket wajib diisi.</span>';
        docs.innerHTML = '';
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="loading-spinner" style="width:14px;height:14px;border-width:2px;"></span>';
    result.innerHTML = '<span class="text-secondary"><span class="loading-spinner" style="width:14px;height:14px;border-width:2px;"></span> Mencari ticket...</span>';
    docs.innerHTML = '';

    try {
        const response = await fetch(PTSP.API_BASE + '/public/track/' + encodeURIComponent(ticket));
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Ticket tidak ditemukan');

        const statusTone = normalizeStatusTone(data.status || '');
        const submitted = data.submitted_at
            ? new Date(data.submitted_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : '-';
        const completed = data.completed_at
            ? new Date(data.completed_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : 'Belum selesai';

        result.innerHTML = `
            <div class="track-result-card">
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                    <strong><i class="bi bi-ticket-detailed me-1"></i>${escapeHtml(data.ticket_no || '-')}</strong>
                    <span class="track-status-pill ${statusTone}">${escapeHtml(data.status || '-')}</span>
                </div>
                <div class="small mb-1"><strong>Layanan:</strong> ${escapeHtml(data.service_name || '-')}</div>
                <div class="small mb-1"><strong>Diajukan:</strong> ${escapeHtml(submitted)}</div>
                <div class="small mb-1"><strong>Selesai:</strong> ${escapeHtml(completed)}</div>
                ${data.delivery_method ? '<div class="small"><strong>Pengiriman:</strong> ' + escapeHtml(data.delivery_method === 'digital_pdf' ? 'PDF Digital' : 'Ambil di Loket') + '</div>' : ''}
            </div>
        `;

        const documents = Array.isArray(data.documents) ? data.documents : [];
        if (!documents.length) {
            docs.innerHTML = '<div class="small text-secondary mt-2"><i class="bi bi-file-earmark me-1"></i>Belum ada dokumen hasil.</div>';
        } else {
            // WAJIB: download via fetch+Blob, bukan direct <a href> (sesuai requirement)
            docs.innerHTML = '<div class="fw-semibold small mb-1"><i class="bi bi-file-earmark-text me-1"></i>Dokumen Hasil</div>' +
                documents.map(doc => `
                    <div class="doc-card" style="cursor:pointer;" onclick="downloadDocBlob(${Number(doc.id)}, ${JSON.stringify(escapeHtml(doc.title || 'dokumen'))})">
                        <span>
                            <strong>${escapeHtml(doc.title || 'Dokumen')}</strong><br>
                            <small class="text-secondary">${escapeHtml(doc.document_no || '-')} &bull; ${escapeHtml(doc.signed_at || '-')}</small>
                        </span>
                        <i class="bi bi-download"></i>
                    </div>
                `).join('');
        }
    } catch (error) {
        result.innerHTML = '<div class="alert alert-warning mb-0"><i class="bi bi-exclamation-triangle me-1"></i>' + escapeHtml(error.message) + '</div>';
        docs.innerHTML = '';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-search"></i> Cek';
    }
}

// ===== DOWNLOAD DOC via Blob (bukan direct href) =====
async function downloadDocBlob(docId, docTitle) {
    try {
        const res = await fetch(PTSP.API_BASE + '/public/documents/' + docId + '/download');
        if (!res.ok) {
            Swal.fire({ title: 'Gagal', text: 'Dokumen tidak tersedia.', icon: 'error', confirmButtonColor: '#1f6f65' });
            return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = docTitle + '.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (err) {
        Swal.fire({ title: 'Gagal Unduh', text: err.message, icon: 'error', confirmButtonColor: '#1f6f65' });
    }
}

document.getElementById('trackBtn').addEventListener('click', trackTicket);
document.getElementById('ticketInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); trackTicket(); } });
document.getElementById('reloadPublicServices').addEventListener('click', loadPublicServices);

// Portal publik: langsung load services tanpa metadata (tidak login, API metadata butuh auth)
loadPublicServices();


// ===== WIZARD =====
var wizardCurrentStep = 1;
var wizardSelectedService = null;  // { id, name, code }
var wizardFiles = {};

function openWizard() {
    wizardCurrentStep = 1;
    wizardSelectedService = null;
    wizardFiles = {};
    updateWizardUI();
    loadWizardServices();
    const modal = new bootstrap.Modal(document.getElementById('wizardModal'));
    modal.show();
}

// Terima data service dari allServices array — tidak ada string injection
function openWizardWithService(serviceId, serviceName, serviceCode) {
    wizardCurrentStep = 2;
    wizardSelectedService = { id: serviceId, name: serviceName, code: serviceCode || '' };
    wizardFiles = {};

    document.querySelectorAll('.wizard-page').forEach(el => el.classList.remove('active'));
    const p2 = document.querySelector('.wizard-page[data-page="2"]');
    if (p2) p2.classList.add('active');

    document.querySelectorAll('.wizard-step-indicator').forEach(el => {
        const s = parseInt(el.dataset.step);
        el.classList.remove('active', 'done');
        if (s === 1) el.classList.add('done');
        if (s === 2) el.classList.add('active');
    });

    document.getElementById('wizardProgressBar').style.width = '25%';
    document.getElementById('wizardPrev').style.display = '';
    document.getElementById('wizardNext').disabled = false;
    document.getElementById('wizardFooter').style.display = '';

    loadWizardFormSchema(serviceId);

    const modal = new bootstrap.Modal(document.getElementById('wizardModal'));
    modal.show();
}

function loadWizardServices() {
    const target = document.getElementById('wizardServiceList');
    target.innerHTML = '<div class="text-center py-3"><span class="loading-spinner"></span></div>';

    // Gunakan allServices yang sudah ada, atau fetch ulang
    const services = allServices.length ? Promise.resolve(allServices) : fetch(PTSP.API_BASE + '/public/services').then(r => r.json());

    services.then(rows => {
        if (!Array.isArray(rows) || !rows.length) {
            target.innerHTML = '<div class="text-center text-muted py-3">Belum ada layanan.</div>';
            return;
        }
        if (!allServices.length) allServices = rows;

        target.innerHTML = rows.map(s => `
            <div class="wizard-service-option" onclick="selectWizardService(this, ${Number(s.id)}, ${JSON.stringify(s.name)}, ${JSON.stringify(s.code || '')})" data-id="${Number(s.id)}">
                <div class="d-flex justify-content-between align-items-center">
                    <div>
                        <div class="fw-semibold">${escapeHtml(s.name)}</div>
                        <div class="small text-muted">${escapeHtml(s.description || '')}</div>
                    </div>
                    <span class="service-sla"><i class="bi bi-hourglass-split"></i> SLA ${Number(s.sla_hours || 0)}j</span>
                </div>
            </div>
        `).join('');
    }).catch(() => {
        target.innerHTML = '<div class="text-center text-danger py-3">Gagal memuat layanan.</div>';
    });
}

// name dan code datang dari JSON.stringify — aman dari XSS injection
function selectWizardService(el, id, name, code) {
    document.querySelectorAll('.wizard-service-option').forEach(e => e.classList.remove('selected'));
    el.classList.add('selected');
    wizardSelectedService = { id, name, code };
    document.getElementById('wizardNext').disabled = false;
    loadWizardFormSchema(id);
}

function loadWizardFormSchema(serviceId) {
    const svc = allServices.find(s => s.id === serviceId) || wizardSelectedService;
    const code = (svc && svc.code) ? svc.code : '';

    if (!code) {
        document.getElementById('wizardDynamicFields').innerHTML = '<div class="col-12 text-muted small">Formulir akan dimuat...</div>';
        document.getElementById('wizardRequirements').innerHTML = '<div class="col-12 text-muted small">Persyaratan akan dimuat...</div>';
        return;
    }

    fetch(PTSP.API_BASE + '/public/services/' + encodeURIComponent(code) + '/requirements')
        .then(r => r.json())
        .then(data => {
            const schema = data.service?.form_schema || [];
            const reqs = data.requirements || [];

            // Form fields
            const fieldsDiv = document.getElementById('wizardDynamicFields');
            document.getElementById('wizFormSubtitle').textContent = 'Formulir untuk: ' + (data.service?.name || '-');

            if (!schema.length) {
                fieldsDiv.innerHTML = '<div class="col-12 text-muted small">Tidak ada form khusus untuk layanan ini.</div>';
            } else {
                fieldsDiv.innerHTML = schema.map(f => {
                    const required = f.required ? 'required' : '';
                    const reqMark = f.required ? '<span class="text-danger">*</span>' : '';
                    const safeKey = escapeHtml(f.key || '');
                    const safeLabel = escapeHtml(f.label || '');
                    const safePlaceholder = 'Masukkan ' + safeLabel.toLowerCase() + '...';

                    if (f.type === 'textarea') {
                        return `<div class="col-12"><label class="form-label small fw-bold">${safeLabel} ${reqMark}</label><textarea class="form-control" name="${safeKey}" rows="2" ${required} placeholder="${safePlaceholder}"></textarea></div>`;
                    }
                    if (f.type === 'select' && f.options) {
                        const opts = (Array.isArray(f.options) ? f.options : []).map(o => `<option value="${escapeHtml(String(o))}">${escapeHtml(String(o))}</option>`).join('');
                        return `<div class="col-md-6"><label class="form-label small fw-bold">${safeLabel} ${reqMark}</label><select class="form-select" name="${safeKey}" ${required}><option value="">Pilih...</option>${opts}</select></div>`;
                    }
                    const inputType = f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text';
                    return `<div class="col-md-6"><label class="form-label small fw-bold">${safeLabel} ${reqMark}</label><input type="${inputType}" class="form-control" name="${safeKey}" ${required} placeholder="${safePlaceholder}"></div>`;
                }).join('');
            }

            // Requirements
            const reqsDiv = document.getElementById('wizardRequirements');
            if (!reqs.length) {
                reqsDiv.innerHTML = '<div class="col-12 text-muted small">Tidak ada persyaratan berkas untuk layanan ini.</div>';
            } else {
                reqsDiv.innerHTML = reqs.map(r => {
                    const reqId = Number(r.id);
                    return `
                        <div class="col-md-6">
                            <label class="form-label small fw-bold">${escapeHtml(r.name)} ${r.is_required ? '<span class="text-danger">*</span>' : ''}</label>
                            <div class="wizard-file-input" onclick="this.querySelector('input').click()">
                                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onchange="handleWizardFile(this, ${reqId})">
                                <i class="bi bi-cloud-arrow-up" style="font-size:1.2rem;color:#6d7682;"></i>
                                <div class="small text-muted">Klik untuk unggah</div>
                                <div class="file-name" id="wizFileName_${reqId}"></div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        })
        .catch(() => {});
}

function handleWizardFile(input, reqId) {
    if (input.files.length > 0) {
        wizardFiles[reqId] = input.files[0];
        const el = document.getElementById('wizFileName_' + reqId);
        if (el) el.textContent = input.files[0].name;
    }
}

function updateWizardUI() {
    document.querySelectorAll('.wizard-step-indicator').forEach(el => {
        const step = parseInt(el.dataset.step);
        el.classList.remove('active', 'done');
        if (step === wizardCurrentStep) el.classList.add('active');
        else if (step < wizardCurrentStep) el.classList.add('done');
    });

    document.querySelectorAll('.wizard-page').forEach(el => {
        el.classList.toggle('active', parseInt(el.dataset.page) === wizardCurrentStep);
    });

    const pct = ((wizardCurrentStep - 1) / 4) * 100;
    document.getElementById('wizardProgressBar').style.width = pct + '%';

    document.getElementById('wizardPrev').style.display = wizardCurrentStep > 1 && wizardCurrentStep < 5 ? '' : 'none';
    const nextBtn = document.getElementById('wizardNext');
    const footer = document.getElementById('wizardFooter');

    if (wizardCurrentStep === 5) {
        footer.style.display = 'none';
    } else if (wizardCurrentStep === 4) {
        nextBtn.innerHTML = '<i class="bi bi-send me-1"></i> Kirim Pengajuan';
        nextBtn.disabled = false;
        footer.style.display = '';
    } else {
        nextBtn.innerHTML = 'Lanjut <i class="bi bi-arrow-right ms-1"></i>';
        nextBtn.disabled = wizardCurrentStep === 1 && !wizardSelectedService;
        footer.style.display = '';
    }
}

async function wizardNext() {
    if (wizardCurrentStep === 1 && !wizardSelectedService) {
        Swal.fire({ title: 'Pilih Layanan', text: 'Silakan pilih salah satu layanan terlebih dahulu.', icon: 'warning', confirmButtonText: 'OK', confirmButtonColor: '#1f6f65' });
        return;
    }

    if (wizardCurrentStep === 2) {
        const name = document.getElementById('wizName').value.trim();
        const nik = document.getElementById('wizNik').value.trim();
        const phone = document.getElementById('wizPhone').value.trim();
        const ket = document.getElementById('wizKeterangan').value.trim();
        if (!name || !nik || !phone || !ket) {
            Swal.fire({ title: 'Data Belum Lengkap', text: 'Mohon lengkapi semua field yang wajib diisi.', icon: 'warning', confirmButtonText: 'OK', confirmButtonColor: '#1f6f65' });
            return;
        }
    }

    if (wizardCurrentStep === 4) {
        const result = await Swal.fire({
            title: 'Kirim Pengajuan?',
            html: '<p class="small text-muted">Pastikan semua data sudah benar sebelum mengirim.</p>',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="bi bi-send me-1"></i> Ya, Kirim',
            cancelButtonText: 'Cek Lagi',
            confirmButtonColor: '#1f6f65',
            cancelButtonColor: '#6c757d'
        });
        if (!result.isConfirmed) return;
        await submitWizard();
        return;
    }

    wizardCurrentStep++;
    updateWizardUI();
}

function wizardPrev() {
    if (wizardCurrentStep > 1) {
        wizardCurrentStep--;
        updateWizardUI();
    }
}

async function submitWizard() {
    const token = localStorage.getItem('ptsp_jwt') || localStorage.getItem('ptsp_token') || localStorage.getItem('token') || sessionStorage.getItem('token');
    if (!token) {
        const result = await Swal.fire({
            title: 'Login Diperlukan',
            html: '<p class="small text-muted">Anda harus login terlebih dahulu untuk mengirim pengajuan.</p>',
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Login Sekarang',
            cancelButtonText: 'Nanti Saja',
            confirmButtonColor: '#1f6f65',
            cancelButtonColor: '#6c757d'
        });
        if (result.isConfirmed) {
            window.location.href = '/ptsp/login';
        }
        return;
    }

    const nextBtn = document.getElementById('wizardNext');
    nextBtn.disabled = true;
    nextBtn.innerHTML = '<span class="loading-spinner" style="width:14px;height:14px;border-width:2px;"></span> Mengirim...';

    const payload = {};
    document.querySelectorAll('#wizardDynamicForm .form-control, #wizardDynamicForm .form-select').forEach(el => {
        if (el.name && el.value) payload[el.name] = el.value;
    });
    payload.nama_pemohon = document.getElementById('wizName').value.trim();
    payload.nik_nisn = document.getElementById('wizNik').value.trim();
    payload.kontak_pemohon = document.getElementById('wizPhone').value.trim();
    payload.keterangan = document.getElementById('wizKeterangan').value.trim();

    const body = {
        service_id: wizardSelectedService.id,
        payload: payload,
        checklist: {},
        delivery_method: 'digital_pdf'
    };

    try {
        const res = await fetch(PTSP.API_BASE + '/submissions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Gagal mengirim pengajuan');

        document.getElementById('wizardTicketNo').textContent = data.ticket_no || ('#' + (data.id || '-'));
        wizardCurrentStep = 5;
        updateWizardUI();

        Swal.fire({
            title: 'Berhasil!',
            text: 'Pengajuan Anda telah diterima.',
            icon: 'success',
            confirmButtonText: 'OK',
            confirmButtonColor: '#1f6f65'
        });
    } catch (err) {
        Swal.fire({ title: 'Gagal Mengirim', text: err.message, icon: 'error', confirmButtonText: 'OK', confirmButtonColor: '#dc3545' });
    } finally {
        nextBtn.disabled = false;
        nextBtn.innerHTML = '<i class="bi bi-send me-1"></i> Kirim Pengajuan';
    }
}

function copyTicket() {
    const ticket = document.getElementById('wizardTicketNo').textContent;
    navigator.clipboard.writeText(ticket).then(() => {
        Swal.fire({ title: 'Tersalin!', text: 'Nomor ticket sudah disalin ke clipboard.', icon: 'success', timer: 1500, showConfirmButton: false });
    });
}

document.getElementById('wizardPrev').addEventListener('click', wizardPrev);
document.getElementById('wizardNext').addEventListener('click', wizardNext);
