    let dayChart = null;
    let moduleChart = null;

    function buildAuditParams() {
        const params = new URLSearchParams();
        const m = document.getElementById('auditFilterModule').value.trim();
        const a = document.getElementById('auditFilterAction').value.trim();
        const df = document.getElementById('auditFilterFrom').value;
        const dt = document.getElementById('auditFilterTo').value;
        if (m) params.set('module', m);
        if (a) params.set('action', a);
        if (df) params.set('date_from', df);
        if (dt) params.set('date_to', dt);
        return params.toString();
    }

    async function loadAuditStats() {
        try {
            const data = await PTSP.api('audit/stats');

            // Chart per hari
            const days    = (data.by_day || []).map(r => r.day);
            const dayCounts = (data.by_day || []).map(r => Number(r.total));
            if (dayChart) dayChart.destroy();
            dayChart = new Chart(document.getElementById('auditDayChart'), {
                type: 'bar',
                data: {
                    labels: days,
                    datasets: [{ label: 'Log per hari', data: dayCounts, backgroundColor: '#28a745', borderRadius: 4 }]
                },
                options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
            });

            // Chart per module
            const modules    = (data.by_module || []).map(r => r.module);
            const modCounts  = (data.by_module || []).map(r => Number(r.total));
            if (moduleChart) moduleChart.destroy();
            moduleChart = new Chart(document.getElementById('auditModuleChart'), {
                type: 'doughnut',
                data: {
                    labels: modules,
                    datasets: [{ data: modCounts, backgroundColor: ['#28a745','#007bff','#ffc107','#dc3545','#17a2b8','#6c757d','#343a40','#6f42c1','#e83e8c','#fd7e14'] }]
                },
                options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } } }
            });
        } catch(e) { console.error('audit stats error', e); }
    }

    async function loadRelationHealth() {
        const target = document.getElementById('relationHealthBody');
        target.innerHTML = '<div class="small text-secondary">Memuat status relasi...</div>';
        try {
            const data = await PTSP.api('system/relations-health');
            const checks = Object.entries(data.checks || {});
            const badge = data.is_healthy
                ? '<span class="badge text-bg-success">Healthy</span>'
                : '<span class="badge text-bg-danger">Butuh Perbaikan</span>';
            target.innerHTML = `
                <div class="mb-2">${badge} <span class="small text-secondary">Total orphan: ${data.total_orphans || 0}</span></div>
                ${checks.map(([name, val]) => `
                    <div class="d-flex justify-content-between border rounded-2 p-2 mb-1">
                        <span class="small">${PTSP.esc(name)}</span>
                        <span class="badge ${Number(val) === 0 ? 'text-bg-success' : 'text-bg-warning'}">${val}</span>
                    </div>`).join('')}`;
        } catch(error) { target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>'; }
    }

    async function loadAudit() {
        const target = document.getElementById('auditList');
        target.innerHTML = '<div class="small text-secondary">Memuat log audit...</div>';
        try {
            const qs   = buildAuditParams();
            const rows = PTSP.extractData(await PTSP.api('audit/logs' + (qs ? '?' + qs : '')));
            if (!Array.isArray(rows) || !rows.length) { target.innerHTML = '<div class="small text-secondary">Belum ada log audit.</div>'; return; }
            target.innerHTML = rows.map(l => `
                <div class="border rounded-3 p-2 mb-2">
                    <div class="fw-semibold">${PTSP.esc(l.module||'-')} <span class="text-muted">.</span> ${PTSP.esc(l.action||'-')}</div>
                    <div class="small text-secondary">${PTSP.esc(l.created_at||'-')} &bull; User ${PTSP.esc(String(l.user_id||'N/A'))}</div>
                    <div class="small">${PTSP.esc(l.description||'-')}</div>
                </div>`).join('');
        } catch(error) { target.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>'; }
    }

    document.getElementById('exportAuditCsvBtn').addEventListener('click', () => {
        const qs = buildAuditParams();
        const token = PTSP.getToken() || '';
        fetch(PTSP.API_BASE + '/audit/export-csv' + (qs ? '?' + qs : ''), { headers: { 'Authorization': 'Bearer ' + token } })
            .then(r => r.blob())
            .then(blob => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'audit_' + new Date().toISOString().slice(0,10) + '.csv';
                a.click();
                URL.revokeObjectURL(url);
            }).catch(e => Swal.fire('Error', e.message, 'error'));
    });

    document.getElementById('reloadAudit').addEventListener('click', loadAudit);
    document.getElementById('reloadAuditStats').addEventListener('click', loadAuditStats);
    document.getElementById('reloadRelationHealth').addEventListener('click', loadRelationHealth);
    document.getElementById('applyAuditFilter').addEventListener('click', loadAudit);

    loadRelationHealth();
    requireAuth('audit.view').then(me => { if (!me) return; loadAudit(); loadAuditStats(); loadRelationHealth(); });
    loadAuditStats();