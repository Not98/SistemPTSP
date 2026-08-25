    let notifModal;

    async function loadNotifications() {
        const container = document.getElementById('notifList');
        container.innerHTML = '<div class="text-secondary small">Memuat notifikasi...</div>';
        try {
            const rows = PTSP.extractData(await PTSP.api('notifications'));
            if (!rows.length) {
                container.innerHTML = '<div class="text-secondary small">Belum ada notifikasi.</div>';
                return;
            }

            container.innerHTML = rows.map((n) => `
                <div class="border rounded-3 p-3 mb-2 d-flex justify-content-between align-items-start" style="cursor:pointer" onclick="viewNotification(${n.id})" title="Klik untuk lihat detail notifikasi">
                    <div>
                        <div class="fw-semibold">${n.title || '-'}</div>
                        <div class="small text-secondary">${n.channel || '-'} • ${n.created_at || ''}</div>
                        <div>${n.message || '-'}</div>
                    </div>
                    ${Number(n.is_read) === 1 ? '<span class="badge text-bg-secondary">Read</span>' : `<button class="btn btn-sm btn-outline-success" onclick="markRead(event, ${n.id})">Mark Read</button>`}
                </div>
            `).join('');
        } catch (error) {
            container.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }
    }

    function safeText(value) {
        const div = document.createElement('div');
        div.textContent = value === null || value === undefined ? '' : String(value);
        return div.innerHTML;
    }

    async function viewNotification(id) {
        try {
            const n = await PTSP.api('notifications/' + id);
            document.getElementById('notifDetailTitle').textContent = n.title || 'Detail Notifikasi';
            document.getElementById('notifDetailMeta').textContent = (n.channel || '-') + ' • ' + (n.created_at || '-');

            let content = '<div>' + safeText(n.message || '-') + '</div>';
            if (n.meta) {
                let prettyMeta = String(n.meta);
                try {
                    prettyMeta = JSON.stringify(JSON.parse(n.meta), null, 2);
                } catch (error) {
                }
                content += '<hr><div class="small text-secondary mb-1">Metadata</div><pre class="bg-light border rounded p-2 mb-0 small">' + safeText(prettyMeta) + '</pre>';
            }

            document.getElementById('notifDetailMessage').innerHTML = content;

            if (!notifModal) {
                notifModal = new bootstrap.Modal(document.getElementById('notifDetailModal'));
            }
            notifModal.show();

            if (Number(n.is_read) !== 1) {
                await PTSP.api('notifications/' + id + '/read', { method: 'POST' });
                await loadNotifications();
            }
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    }

    async function markRead(event, id) {
        if (event) {
            event.stopPropagation();
        }

        try {
            await PTSP.api('notifications/' + id + '/read', { method: 'POST' });
            await loadNotifications();
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    }

    document.getElementById('sendTestNotif').addEventListener('click', async () => {
        try {
            await PTSP.api('notifications/test', { method: 'POST' });
            await loadNotifications();
        } catch (error) {
            Swal.fire({title:'Error',text:error.message,icon:'error',confirmButtonText:'OK',confirmButtonColor:'#dc3545'});
        }
    });

    document.getElementById('reloadNotif').addEventListener('click', loadNotifications);
    requireAuth().then(me => { if (!me) return; loadNotifications(); });