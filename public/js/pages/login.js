    document.getElementById('loginBtn').addEventListener('click', async () => {
        const email = document.getElementById('emailInput').value.trim();
        const password = document.getElementById('passwordInput').value;
        const result = document.getElementById('loginResult');

        result.textContent = 'Memproses...';
        try {
            PTSP.setToken('');

            const response = await fetch(PTSP.API_BASE + '/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Login gagal');
            }

            PTSP.setToken(data.jwt || data.token || '');

            const me = await PTSP.api('auth/me');
            try {
                sessionStorage.setItem('ptsp_menu_cache', JSON.stringify({ ts: Date.now(), data: me }));
            } catch(e) {}

            const roles = me.roles || [];
            const target = resolveLoginTarget(roles);

            result.innerHTML = '<span class="text-success">Login berhasil. Mengalihkan ke menu role...</span>';
            window.location.href = target;
        } catch (error) {
            result.innerHTML = '<span class="text-danger">' + PTSP.esc(error.message) + '</span>';
        }
    });

    document.querySelectorAll('.quick-role').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.getElementById('emailInput').value = btn.dataset.email || '';
            document.getElementById('passwordInput').value = '';
            document.getElementById('passwordInput').focus();
        });
    });

    let _loginMeta = null;

    async function loadLoginMetadata() {
        try {
            _loginMeta = await PTSP.metadata();
        } catch(e) {
            _loginMeta = null;
        }
    }

    function resolveLoginTarget(roles) {
        const views = (_loginMeta && _loginMeta.submission_views) || [];
        const adminRoles = (_loginMeta && _loginMeta.admin_roles) || ['super_admin', 'admin_sekolah'];

        if (adminRoles.some(function(r) { return roles.includes(r); })) {
            var manageView = views.find(function(v) { return v.key === 'manage'; });
            if (manageView) return '/ptsp/submissions?view=manage';
        }

        for (var i = 0; i < views.length; i++) {
            var view = views[i];
            if (view.key === 'my') continue;
            if (view.roles && view.roles.some(function(r) { return roles.includes(r); })) {
                return '/ptsp/submissions?view=' + view.key;
            }
        }

        return '/ptsp/submissions?view=my';
    }

    loadLoginMetadata();
