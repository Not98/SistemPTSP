/* Dashboard PTSP2026 – Rich Dark Futuristic UI
 * Charts: Chart.js 4.x
 * Data: PTSP.api() wrapper
 */

// ── Color Palette ──────────────────────────────────────────────────────────
const DC = {
    accent1:  '#00c8ff',
    accent2:  '#00e5a0',
    accent3:  '#ff6b6b',
    accent4:  '#ffc947',
    accent5:  '#a855f7',
    muted:    '#5a7a9a',
    cardBg:   '#0d1f35',
    border:   'rgba(0,200,255,0.12)',
};

const STATUS_COLORS = {
    approved:          DC.accent2,
    submitted:         DC.accent1,
    in_review:         DC.accent4,
    rejected:          DC.accent3,
    draft:             DC.muted,
    revision_required: DC.accent5,
};

Chart.defaults.color         = '#5a7a9a';
Chart.defaults.borderColor   = 'rgba(0,200,255,0.08)';
Chart.defaults.font.family   = "'Inter','Segoe UI',sans-serif";
Chart.defaults.font.size     = 11;

// ── Chart Instances ────────────────────────────────────────────────────────
let monthlyChart, dailyChart, donutChart;

// ── Helpers ────────────────────────────────────────────────────────────────
function escHtml(s) {
    const d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
}

function numFmt(n) {
    return Number(n || 0).toLocaleString('id-ID');
}

function timeDiff(ts) {
    if (!ts) return '';
    const d = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
    if (d < 60) return d + 'd lalu';
    if (d < 3600) return Math.floor(d/60) + 'm lalu';
    if (d < 86400) return Math.floor(d/3600) + 'j lalu';
    return Math.floor(d/86400) + ' hari lalu';
}

// ── Actor Tab ──────────────────────────────────────────────────────────────
window.setActor = function(el, actor) {
    document.querySelectorAll('.actor-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    // Future: filter chart data by actor
};

// ── Monthly Chart ──────────────────────────────────────────────────────────
function renderMonthlyChart(data) {
    const ctx = document.getElementById('monthlyChart');
    if (!ctx) return;
    if (monthlyChart) monthlyChart.destroy();

    const labels = (data || []).map(r => r.bulan);
    const values = (data || []).map(r => Number(r.total || 0));

    monthlyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Pengajuan',
                data: values,
                borderColor: DC.accent1,
                backgroundColor: 'rgba(0,200,255,0.08)',
                borderWidth: 2,
                pointBackgroundColor: DC.accent1,
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.4,
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
            scales: {
                x: { grid: { color: 'rgba(0,200,255,0.05)' } },
                y: { grid: { color: 'rgba(0,200,255,0.05)' }, beginAtZero: true, ticks: { stepSize: 1 } }
            }
        }
    });
}

// ── Daily Chart (7 days) ───────────────────────────────────────────────────
function renderDailyChart(data) {
    const ctx = document.getElementById('dailyChart');
    if (!ctx) return;
    if (dailyChart) dailyChart.destroy();

    const labels = (data || []).map(r => r.tanggal ? r.tanggal.slice(5) : '');
    const values = (data || []).map(r => Number(r.total || 0));

    dailyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Pengajuan',
                data: values,
                backgroundColor: values.map((_, i) =>
                    i === values.length - 1 ? DC.accent2 : 'rgba(0,200,255,0.25)'
                ),
                borderColor: DC.accent1,
                borderWidth: 1,
                borderRadius: 6,
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false } },
                y: { grid: { color: 'rgba(0,200,255,0.05)' }, beginAtZero: true, ticks: { stepSize: 1 } }
            }
        }
    });
}

// ── Status Donut ───────────────────────────────────────────────────────────
function renderDonutChart(data, completionRate) {
    const ctx = document.getElementById('statusDonut');
    if (!ctx) return;
    if (donutChart) donutChart.destroy();

    const filtered = (data || []).filter(r => Number(r.total) > 0);
    const labels = filtered.map(r => r.name);
    const values = filtered.map(r => Number(r.total));
    const colors = filtered.map(r => STATUS_COLORS[r.code] || DC.muted);

    donutChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: colors.map(c => c + '99'),
                borderColor: colors,
                borderWidth: 2,
                hoverOffset: 8,
            }]
        },
        options: {
            responsive: true,
            cutout: '68%',
            plugins: {
                legend: {
                    display: true,
                    position: 'right',
                    labels: { boxWidth: 10, padding: 8, font: { size: 10 } }
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) => ' ' + ctx.label + ': ' + ctx.formattedValue
                    }
                }
            }
        }
    });

    const center = document.getElementById('donutCenter');
    if (center) center.innerHTML = completionRate + '%<small>selesai</small>';
}

// ── Top Services Progress Bars ─────────────────────────────────────────────
function renderTopServices(data) {
    const el = document.getElementById('topServicesList');
    if (!el || !data) return;

    const maxVal = Math.max(...(data || []).map(r => Number(r.total || 0)), 1);
    const colors = [DC.accent1, DC.accent2, DC.accent4, DC.accent5, DC.accent3];

    el.innerHTML = (data || []).map((r, i) => {
        const pct = Math.round((Number(r.total || 0) / maxVal) * 100);
        return `
        <div class="dash-progress-row">
            <span class="label" title="${escHtml(r.service_name)}">${escHtml((r.service_name || '').slice(0,18))}</span>
            <div class="bar-wrap">
                <div class="bar-fill" style="width:0%;background:${colors[i % colors.length]}"
                     data-pct="${pct}"></div>
            </div>
            <span class="pct">${numFmt(r.total)}</span>
        </div>`;
    }).join('');

    // Animate bars
    requestAnimationFrame(() => {
        el.querySelectorAll('.bar-fill').forEach(b => {
            b.style.width = b.dataset.pct + '%';
        });
    });
}

// ── Activity List ──────────────────────────────────────────────────────────
function renderActivities(data) {
    const el = document.getElementById('activityList');
    if (!el) return;

    if (!data || !data.length) {
        el.innerHTML = '<div class="text-secondary small py-2">Belum ada aktivitas.</div>';
        return;
    }

    const dotColors = { submission: DC.accent1, document: DC.accent2, approval: DC.accent4, auth: DC.muted };
    el.innerHTML = data.map(act => {
        const col = dotColors[act.module] || DC.accent5;
        return `
        <div class="activity-item">
            <div class="activity-dot" style="background:${col};box-shadow:0 0 6px ${col}"></div>
            <div>
                <div class="activity-text">${escHtml(act.description || act.module + '.' + act.action)}</div>
                <div class="activity-time">${timeDiff(act.created_at)}</div>
            </div>
        </div>`;
    }).join('');
}

// ── Latest Submissions ─────────────────────────────────────────────────────
function renderLatestSubmissions(data) {
    const el = document.getElementById('latestSubmissions');
    if (!el) return;

    if (!data || !data.length) {
        el.innerHTML = '<div class="text-secondary small py-2">Belum ada pengajuan.</div>';
        return;
    }

    el.innerHTML = data.map(s => `
    <div class="sub-row">
        <div>
            <span class="sub-ticket">${escHtml(s.ticket_no || '-')}</span>
            <div style="font-size:.68rem;color:var(--dash-muted);margin-top:1px">${escHtml(s.service_name || '-')}</div>
        </div>
        <div style="text-align:right">
            <span class="sub-status ${escHtml(s.status_code || '')}">${escHtml(s.status || '-')}</span>
            <div class="activity-time" style="margin-top:2px">${timeDiff(s.created_at)}</div>
        </div>
    </div>`).join('');
}

// ── Queue Today ────────────────────────────────────────────────────────────
function renderQueueToday(data) {
    const el = document.getElementById('queueTodayList');
    if (!el) return;

    const count = document.getElementById('queueTodayCount');
    if (count) count.textContent = (data || []).length + ' antrian';

    if (!data || !data.length) {
        el.innerHTML = '<span class="text-secondary small">Belum ada antrian hari ini.</span>';
        return;
    }

    const statusColor = { waiting: DC.accent4, called: DC.accent1, served: DC.accent2, cancelled: DC.accent3 };
    el.innerHTML = data.map(q => `
    <span class="queue-badge">
        <span class="qno">#${escHtml(q.queue_no)}</span>
        <span style="color:${statusColor[q.status] || DC.muted};font-size:.65rem">${escHtml(q.status || '')}</span>
        <span style="color:var(--dash-muted);font-size:.65rem">${escHtml((q.service_name||'').slice(0,12))}</span>
    </span>`).join('');
}

// ── Load Summary ───────────────────────────────────────────────────────────
async function loadSummary() {
    try {
        const data = await PTSP.api('dashboard/summary');

        document.getElementById('totalSubmissions').textContent     = numFmt(data.total_submissions);
        document.getElementById('openSubmissions').textContent      = numFmt(data.open_submissions);
        document.getElementById('approvedSubmissions').textContent  = numFmt(data.approved_submissions);
        document.getElementById('slaLate').textContent              = numFmt(data.sla_late);
        document.getElementById('totalUsers').textContent           = numFmt(data.total_users);
        document.getElementById('totalDocuments').textContent       = numFmt(data.total_documents);
        document.getElementById('totalQueueToday').textContent      = numFmt(data.total_queues_today);
        document.getElementById('rejectedCount').textContent        = numFmt(data.rejected);

        const cr = data.completion_rate || 0;
        document.getElementById('completionRateText').textContent   = cr + '% selesai';
        document.getElementById('completionRateBig').textContent    = cr + '%';
        const bar = document.getElementById('completionBar');
        if (bar) setTimeout(() => bar.style.width = cr + '%', 300);

        renderMonthlyChart(data.monthly_chart);
        renderDailyChart(data.daily_stats);
        renderDonutChart(data.status_breakdown, cr);
        renderTopServices(data.top_services);
    } catch (e) {
        console.warn('Dashboard summary error:', e.message);
    }
}

// ── Load Realtime ──────────────────────────────────────────────────────────
async function loadRealtime() {
    try {
        const data = await PTSP.api('dashboard/realtime');

        const badge = document.getElementById('unreadBadge');
        if (badge) badge.textContent = (data.unread_notifications || 0) + ' unread';

        renderActivities(data.recent_activities);
        renderLatestSubmissions(data.latest_submissions);
        renderQueueToday(data.queue_today);
    } catch (e) {
        console.warn('Dashboard realtime error:', e.message);
    }
}

// ── Init ───────────────────────────────────────────────────────────────────
async function initDashboard() {
    await Promise.all([loadSummary(), loadRealtime()]);
    setInterval(loadRealtime, 10000);
    checkForUpdate(); // Poll realtime every 10s
}

initDashboard();

// ── Auto Update Check ────────────────────────────────────────────────
async function checkForUpdate() {
    try {
        const me = await PTSP.me();
        const roles = me.roles || [];
        if (!roles.includes('super_admin') && !roles.includes('admin_sekolah')) return;

        const data = await PTSP.api('system/check-update');
        if (!data.available) return;

        // Show update banner
        const banner = document.createElement('div');
        banner.className = 'alert alert-info border-0 d-flex align-items-center justify-content-between mb-3';
        banner.style.cssText = 'background:linear-gradient(135deg,rgba(0,200,255,.08),rgba(0,200,255,.03));border:1px solid rgba(0,200,255,.2)!important;border-radius:12px;';
        banner.innerHTML = '<div>'
            + '<i class="bi bi-cloud-arrow-down me-2" style="font-size:1.2rem;color:#00c8ff"></i>'
            + '<strong>Update Tersedia!</strong> Versi <strong>v' + PTSP.esc(data.latest) + '</strong> sudah rilis.'
            + (data.current ? ' (saat ini: v' + PTSP.esc(data.current) + ')' : '')
            + (data.notes ? '<br><small class="text-secondary">' + PTSP.esc(data.notes.substring(0, 120)) + '</small>' : '')
            + '</div>'
            + '<button class="btn btn-sm btn-outline-info" onclick="applySystemUpdate()">Update Sekarang</button>';

        const content = document.querySelector('.content-area');
        if (content) content.prepend(banner);
    } catch(e) { /* silent */ }
}

async function applySystemUpdate() {
    const conf = await Swal.fire({
        title: 'Update Sistem?',
        html: '<p>Sistem akan diupdate ke versi terbaru dari GitHub.</p><p class="small text-danger">Backup otomatis dibuat sebelum update.</p>',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: '<i class="bi bi-cloud-arrow-down me-1"></i> Update',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#1f6f65'
    });
    if (!conf.isConfirmed) return;

    Swal.fire({
        title: 'Mengupdate Sistem...',
        html: '<div class="spinner-border text-info mb-2"></div><p class="small text-secondary">Mengunduh dan menginstall update...</p>',
        showConfirmButton: false,
        allowOutsideClick: false
    });

    try {
        const result = await PTSP.api('system/apply-update', { method: 'POST' });
        if (result.ok) {
            Swal.fire({
                title: 'Update Berhasil!',
                html: '<p>' + PTSP.esc(result.message) + '</p><p class="small text-secondary">Halaman akan di-refresh.</p>',
                icon: 'success',
                confirmButtonText: 'OK',
                confirmButtonColor: '#1f6f65'
            }).then(function() { location.reload(); });
        } else {
            Swal.fire('Update Gagal', result.message || 'Unknown error', 'error');
        }
    } catch(e) {
        Swal.fire('Update Gagal', e.message, 'error');
    }
}
