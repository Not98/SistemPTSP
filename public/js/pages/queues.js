    let _queueMeta = null;

    function _queueStatusLabel(code) {
        if (_queueMeta && _queueMeta.queue_statuses) {
            var found = _queueMeta.queue_statuses.find(function(s) { return s.key === code; });
            if (found) return found.label;
        }
        var fallback = { waiting: 'Menunggu', called: 'Dipanggil', served: 'Selesai', cancelled: 'Dibatalkan' };
        return fallback[code] || code;
    }

    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    // ===== Priority badge =====
    function priorityBadge(p) {
        const map = {
            vip:      ['text-bg-purple',  'â­ VIP'],
            priority: ['text-bg-warning', 'âš¡ Prioritas'],
            normal:   ['text-bg-success', 'Normal'],
        };
        const [cls, lbl] = map[p] || map['normal'];
        return `<span class="badge ${cls}" style="font-size:.7rem">${lbl}</span>`;
    }

    // ===== SSE Connection =====
    let evtSrc = null;

    function connectSse() {
        if (evtSrc) { evtSrc.close(); evtSrc = null; }
        const badge = document.getElementById('sseBadge');
        if (badge) { badge.textContent = 'âŸ³ Menghubungkan...'; badge.className = 'badge text-bg-secondary'; }

        evtSrc = new EventSource('/api/v1/queues/sse');

        evtSrc.addEventListener('queue_update', (e) => {
            try {
                const data = JSON.parse(e.data);
                updateStats(data.stats || {});
                if (badge) { badge.textContent = 'âš¡ LIVE'; badge.className = 'badge text-bg-success'; }
            } catch(err) { console.error(err); }
        });

        evtSrc.addEventListener('stream_end', () => {
            evtSrc.close();
            setTimeout(connectSse, 1000);
        });

        evtSrc.onerror = () => {
            if (badge) { badge.textContent = 'âŸ³ Reconnecting...'; badge.className = 'badge text-bg-warning'; }
            evtSrc.close();
            setTimeout(connectSse, 3000);
        };
    }

    function updateStats(stats) {
        const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v ?? '-'; };
        s('statWaiting', stats.waiting_count);
        s('statCalled',  stats.called_count);
        s('statServed',  stats.served_count);
        s('statTotal',   stats.total_today);
    }

    // ===== Service options =====
    async function loadQueueServices() {
        const select = document.getElementById('queueServiceId');
        const rows = await PTSP.api('queues/services');
        select.innerHTML = ['<option value=""></option>'].concat(
            rows.map((row) => '<option value="' + Number(row.id) + '">' + escapeHtml(row.text || '-') + '</option>')
        ).join('');
        PTSP.initSelect2('#queueServiceId');
    }

    // ===== Monitor =====
    async function loadQueues() {
        const target = document.getElementById('queueList');
        target.innerHTML = '<div class="small text-secondary">Memuat antrian...</div>';
        try {
            const rows = PTSP.extractData(await PTSP.api('queues/monitor'));
            if (!rows.length) {
                target.innerHTML = '<div class="small text-secondary">Belum ada antrian.</div>';
                return;
            }

            target.innerHTML = rows.map((q) => {
                const statusBadge = {
                    waiting:   '<span class="badge text-bg-warning">' + _queueStatusLabel('waiting') + '</span>',
                    called:    '<span class="badge text-bg-primary">' + _queueStatusLabel('called') + '</span>',
                    served:    '<span class="badge text-bg-success">' + _queueStatusLabel('served') + '</span>',
                    cancelled: '<span class="badge text-bg-secondary">' + _queueStatusLabel('cancelled') + '</span>',
                }[q.status] || `<span class="badge text-bg-light">${q.status}</span>`;

                return `
                <div class="border rounded-3 p-2 mb-2 d-flex justify-content-between align-items-center">
                    <div>
                        <div class="fw-semibold">${escapeHtml(q.queue_no || '-')} ${priorityBadge(q.priority)}</div>
                        <div class="small text-secondary">
                            ${escapeHtml(q.service_name || '')} Â· ${escapeHtml(q.service_code || '')}
                            ${q.counter_label ? 'Â· Loket: <b>' + escapeHtml(q.counter_label) + '</b>' : ''}
                        </div>
                        <div class="mt-1">${statusBadge}</div>
                    </div>
                    <div class="btn-group btn-group-sm flex-column gap-1" style="min-width:90px">
                        ${q.status === 'waiting' ? `<button class="btn btn-outline-primary" onclick="callQueue(${q.id})"><i class="bi bi-megaphone"></i> Call</button>` : ''}
                        ${q.status === 'called'  ? `<button class="btn btn-outline-success" onclick="serveQueue(${q.id})"><i class="bi bi-check2"></i> Serve</button>` : ''}
                        ${['waiting','called'].includes(q.status) ? `<button class="btn btn-outline-danger btn-sm" onclick="cancelQueue(${q.id})"><i class="bi bi-x"></i> Batal</button>` : ''}
                        ${['waiting','called'].includes(q.status) ? `<button class="btn btn-outline-secondary btn-sm" onclick="changePriority(${q.id}, '${q.priority}')"><i class="bi bi-flag"></i></button>` : ''}
                    </div>
                </div>
                `;
            }).join('');
        } catch (error) {
            target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }
    }

    async function callQueue(id) {
        await PTSP.api('queues/' + id + '/call', { method: 'POST' });
        await loadQueues();
    }

    async function serveQueue(id) {
        await PTSP.api('queues/' + id + '/serve', { method: 'POST' });
        await loadQueues();
    }

    async function cancelQueue(id) {
        const r = await Swal.fire({ title: 'Batalkan antrian ini?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Ya' });
        if (!r.isConfirmed) return;
        await PTSP.api('queues/' + id + '/cancel', { method: 'POST' });
        await loadQueues();
    }

    async function changePriority(id, current) {
        const opts = { normal: 'Normal', priority: 'Prioritas', vip: 'VIP' };
        const { isConfirmed, value: newPriority } = await Swal.fire({
            title: 'Ubah Prioritas',
            input: 'select',
            inputOptions: opts,
            inputValue: current,
            showCancelButton: true,
            confirmButtonText: 'Simpan',
        });
        if (!isConfirmed || newPriority === current) return;
        await PTSP.api('queues/' + id + '/priority', { method: 'POST', body: JSON.stringify({ priority: newPriority }) });
        await loadQueues();
    }

    // ===== Take Number =====
    document.getElementById('takeNumberBtn').addEventListener('click', async () => {
        const serviceId  = Number(document.getElementById('queueServiceId').value || 0);
        const scheduled  = document.getElementById('queueSchedule').value;
        const priority   = document.getElementById('queuePriority').value;
        const counter    = document.getElementById('queueCounter').value.trim();
        const out        = document.getElementById('queueCreateResult');

        if (!serviceId) { out.textContent = 'Layanan wajib dipilih.'; return; }

        try {
            const body = { service_id: serviceId, scheduled_for: scheduled || null, priority };
            if (counter) body.counter_label = counter;
            const row = await PTSP.api('queues/take-number', { method: 'POST', body: JSON.stringify(body) });
            out.innerHTML = `<span class="fw-bold">Nomor: ${escapeHtml(row.queue_no || '-')}</span> Â· ${priorityBadge(row.priority)}`;
            await loadQueues();
        } catch (error) {
            out.textContent = error.message;
        }
    });

    document.getElementById('reloadQueue').addEventListener('click', loadQueues);

    async function initQueuePage() {
        try {
            await loadQueueServices();
            await loadQueues();
            connectSse();
        } catch (error) {
            document.getElementById('queueCreateResult').textContent = error.message;
        }
    }

    PTSP.metadata().then(function(meta) { _queueMeta = meta; }).catch(function() {}).then(function() {
        return requireAuth('queue.manage');
    }).then(function(me) { if (!me) return; initQueuePage(); });
