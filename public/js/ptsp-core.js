/**
 * ptsp-core.js — Core utilities untuk SAS PTSP Admin Panel
 * Dipanggil oleh layout ptsp.php SETELAH window.PTSP_PAGE di-set.
 */

const PTSP = {
    API_BASE: '/api/v1',
    currentPage: window.PTSP_PAGE || '',

    esc(str) {
        if (str === null || str === undefined) return '';
        const d = document.createElement('div');
        d.textContent = String(str);
        return d.innerHTML;
    },

    escapeHtml(str) { return this.esc(str); },

    extractData(r, fallback) {
        if (r && Array.isArray(r.data)) return r.data;
        if (Array.isArray(r)) return r;
        return fallback || [];
    },

    debounce(func, wait) {
        let timeout;
        return function() {
            const context = this, args = arguments;
            clearTimeout(timeout);
            timeout = setTimeout(function() {
                func.apply(context, args);
            }, wait);
        };
    },

    renderPagination(p, fnOrCallback, containerId, onPerPageChange) {
        const wrap = containerId ? document.getElementById(containerId) : null;
        const perPageOptions = [10, 20, 50, 100];

        if (!p || !p.total_pages || p.total_pages <= 0) {
            if (wrap) {
                var infoOnly = '';
                if (p && p.total) {
                    infoOnly = '<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-4 pt-2 border-top border-secondary-subtle">';
                    infoOnly += '<div class="small text-secondary">Total ' + p.total + ' data</div>';
                    if (typeof onPerPageChange === 'function') {
                        infoOnly += '<select class="form-select form-select-sm ptsp-perpage-select" style="width:auto">';
                        perPageOptions.forEach(function(v) { infoOnly += '<option value="' + v + '"' + (v === (p.per_page || 20) ? ' selected' : '') + '>' + v + '/hal</option>'; });
                        infoOnly += '</select>';
                    }
                    infoOnly += '</div>';
                }
                wrap.innerHTML = infoOnly;
                if (typeof onPerPageChange === 'function') {
                    var sel = wrap.querySelector('.ptsp-perpage-select');
                    if (sel) sel.addEventListener('change', function() { onPerPageChange(Number(this.value)); });
                }
            }
            return '';
        }

        const page = p.page || 1;
        const totalPages = p.total_pages;
        const total = p.total || 0;
        const perPage = p.per_page || 20;
        const WINDOW = 2;

        // Build page numbers with ellipsis
        var pages = [];
        for (var i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= page - WINDOW && i <= page + WINDOW)) {
                pages.push(i);
            } else if (pages.length > 0 && pages[pages.length - 1] !== '...') {
                pages.push('...');
            }
        }

        var pageBtn = function(pg, label, disabled, active) {
            var cls = 'page-item' + (active ? ' active' : '') + (disabled ? ' disabled' : '');
            return '<li class="' + cls + '"><a class="page-link ptsp-page-link" href="#" data-page="' + pg + '">' + (label || pg) + '</a></li>';
        };

        var h = '<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-4 pt-2 border-top border-secondary-subtle">';

        // Left: info + per-page
        h += '<div class="d-flex align-items-center gap-2">';
        h += '<span class="small text-secondary">Halaman ' + page + '/' + totalPages + ' &bull; ' + total + ' data</span>';
        if (typeof onPerPageChange === 'function') {
            h += '<select class="form-select form-select-sm ptsp-perpage-select" style="width:auto;font-size:.75rem">';
            perPageOptions.forEach(function(v) { h += '<option value="' + v + '"' + (v === perPage ? ' selected' : '') + '>' + v + '/hal</option>'; });
            h += '</select>';
        }
        h += '</div>';

        // Center: pagination
        h += '<nav><ul class="pagination pagination-sm mb-0">';
        h += pageBtn(Math.max(1, page - 1), '&laquo;', page <= 1, false);
        for (var j = 0; j < pages.length; j++) {
            if (pages[j] === '...') {
                h += '<li class="page-item disabled"><span class="page-link">&hellip;</span></li>';
            } else {
                h += pageBtn(pages[j], null, false, pages[j] === page);
            }
        }
        h += pageBtn(Math.min(totalPages, page + 1), '&raquo;', page >= totalPages, false);
        h += '</ul></nav>';

        h += '</div>';

        if (wrap) {
            wrap.innerHTML = h;
            // Per-page change
            if (typeof onPerPageChange === 'function') {
                var ppSel = wrap.querySelector('.ptsp-perpage-select');
                if (ppSel) ppSel.addEventListener('change', function() { onPerPageChange(Number(this.value)); });
            }
            // Page click
            wrap.querySelectorAll('.ptsp-page-link').forEach(function(a) {
                a.addEventListener('click', function(e) {
                    e.preventDefault();
                    var pg = Number(this.getAttribute('data-page'));
                    if (pg < 1 || pg > totalPages || pg === page) return;
                    if (typeof fnOrCallback === 'function') {
                        fnOrCallback(pg);
                    } else if (typeof fnOrCallback === 'string') {
                        try { eval(fnOrCallback + '(' + pg + ')'); } catch(ex) {}
                    }
                });
            });
        }
        return h;
    },

    getToken() {
        return localStorage.getItem('ptsp_jwt') || '';
    },

    setToken(t) {
        localStorage.setItem('ptsp_jwt', t || '');
        this.paintToken();
    },

    paintToken() {
        const t = this.getToken();
        const pill  = document.getElementById('tokenPill');
        const group = document.getElementById('topbarTokenGroup');
        const inp   = document.getElementById('jwtInput');
        if (inp) inp.value = t;
        if (t && pill && group) {
            const short = t.length > 20 ? t.slice(0, 8) + '\u2026' + t.slice(-6) : t;
            const ts = document.getElementById('tokenShort');
            if (ts) ts.textContent = short;
            group.style.display = '';
        } else if (group) {
            group.style.display = 'none';
        }
    },

    async api(url, opts) {
        opts = opts || {};
        const h = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
        const t = this.getToken();
        if (t) h['Authorization'] = 'Bearer ' + t;
        const finalOpts = Object.assign({}, opts, { headers: h });
        if (finalOpts.body instanceof FormData) { delete finalOpts.headers['Content-Type']; }
        const r = await fetch(this.API_BASE + '/' + url, finalOpts);
        let d;
        try { d = await r.json(); } catch(e) { d = {}; }
        if (!r.ok) {
            // 401 → token expired / invalid → clear cache & redirect ke login
            if (r.status === 401 && !url.includes('auth/login')) {
                _cacheClear();
                localStorage.removeItem('ptsp_jwt');
                window.location.href = '/ptsp/login?expired=1';
                return {};
            }
            let msg = d.message || d.error || '';
            if (!msg && d.messages) {
                if (typeof d.messages === 'string') msg = d.messages;
                else msg = Object.values(d.messages).map(v => Array.isArray(v) ? v.join('; ') : String(v || '')).filter(Boolean).join(' | ');
            }
            if (!msg && d.errors) {
                msg = Object.values(d.errors).map(v => String(v || '')).filter(Boolean).join(' | ');
            }
            throw new Error(msg || 'HTTP ' + r.status);
        }
        return d;
    },

    initSelect2(selector, root) {
        selector = selector || '.use-select2';
        root = root || document;
        if (!window.jQuery || !jQuery.fn || !jQuery.fn.select2) return;
        const $root = root === document ? jQuery(document) : jQuery(root);
        $root.find(selector).each(function () {
            const $el = jQuery(this);
            if ($el.hasClass('select2-hidden-accessible')) return;
            $el.select2({
                theme: 'bootstrap-5',
                width: '100%',
                placeholder: $el.attr('data-placeholder') || 'Pilih...',
                allowClear: String($el.attr('data-allow-clear') || 'true') === 'true',
            });
        });
    },

    /**
     * Ambil data auth/me — dari cache sessionStorage jika masih fresh (<5 menit),
     * jika tidak ada cache maka fetch dan simpan ke cache.
     * Gunakan ini di semua page JS sebagai pengganti PTSP.api('auth/me').
     */
    async me() {
        const KEY = 'ptsp_menu_cache';
        const TTL = 5 * 60 * 1000;
        try {
            const raw = sessionStorage.getItem(KEY);
            if (raw) {
                const obj = JSON.parse(raw);
                // Validasi cache masih fresh DAN token cocok
                const currentToken = this.getToken().slice(-8);
                const cachedToken  = obj.tokenTail || '';
                if (Date.now() - (obj.ts || 0) < TTL && obj.data && currentToken === cachedToken) {
                    return obj.data;
                }
                // Token berbeda → buang cache
                sessionStorage.removeItem(KEY);
            }
        } catch(e) {}
        // Cache miss / expired → fetch
        const data = await this.api('auth/me');
        try {
            const tokenTail = this.getToken().slice(-8);
            sessionStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), data, tokenTail }));
        } catch(e) {}
        return data;
    },

    /**
     * Ambil metadata sistem (roles, statuses, target_levels, delivery_modes, submission_views, dll).
     * Di-cache di sessionStorage selama 10 menit.
     * Gunakan ini di semua page JS sebagai pengganti hardcode konfigurasi.
     */
    async metadata() {
        const KEY = 'ptsp_metadata_cache';
        const TTL = 10 * 60 * 1000;
        try {
            const raw = sessionStorage.getItem(KEY);
            if (raw) {
                const obj = JSON.parse(raw);
                if (Date.now() - (obj.ts || 0) < TTL && obj.data) {
                    return obj.data;
                }
                sessionStorage.removeItem(KEY);
            }
        } catch(e) {}
        const data = await this.api('system/metadata');
        try {
            sessionStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), data }));
        } catch(e) {}
        return data;
    }
};

/* ───── Cache helpers ───── */
const _CACHE_MENU_KEY    = 'ptsp_menu_cache';
const _CACHE_BRAND_KEY   = 'ptsp_brand_cache';
const _CACHE_META_KEY    = 'ptsp_metadata_cache';
const _CACHE_TTL_MS      = 5 * 60 * 1000;  // 5 menit

function _cacheGet(key) {
    try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        if (Date.now() - (obj.ts || 0) > _CACHE_TTL_MS) { sessionStorage.removeItem(key); return null; }
        return obj.data;
    } catch(e) { return null; }
}

function _cacheSet(key, data) {
    try { sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data })); } catch(e) {}
}

function _cacheClear() {
    sessionStorage.removeItem(_CACHE_MENU_KEY);
    sessionStorage.removeItem(_CACHE_BRAND_KEY);
    sessionStorage.removeItem(_CACHE_META_KEY);
}

/* ───── Sidebar & Branding ───── */

function renderMenuSections(sections) {
    const c = document.getElementById('roleMenuContainer');
    if (!c) return;
    c.innerHTML = '';
    let g = {};
    if (Array.isArray(sections)) {
        sections.forEach(i => {
            if (!i || i.enabled === false) return;
            const s = i.section || 'Menu';
            if (!g[s]) g[s] = [];
            g[s].push(i);
        });
    } else {
        g = sections || {};
    }
    const entries = Object.entries(g);
    if (!entries.length) {
        c.innerHTML = '<div class="text-white-50 small px-2 py-3">Tidak ada menu untuk role ini.</div>';
        return;
    }
    entries.forEach(([name, items]) => {
        const t = document.createElement('div');
        t.className = 'menu-title';
        t.textContent = name;
        c.appendChild(t);
        (items || []).forEach(i => {
            const a = document.createElement('a');
            a.href = i.url || '#';
            a.className = 'nav-link nav-pills';
            if (i.key === PTSP.currentPage) a.classList.add('active');
            a.innerHTML = '<i class="bi ' + (i.icon || 'bi-dot') + '"></i> <span>' + (i.label || i.key || 'Menu') + '</span>';
            c.appendChild(a);
        });
    });
}

function renderRoleInfo(roles) {
    const ri = document.getElementById('roleInfo');
    if (!ri) return;
    const rl = Array.isArray(roles) ? roles : [];
    if (!rl.length) { ri.innerHTML = 'Role: <span class="role-chip">guest</span>'; return; }
    ri.innerHTML = 'Role: ' + rl.map(r => '<span class="role-chip">' + PTSP.escapeHtml(r) + '</span>').join(' ');
}

function applyMenuData(p) {
    const gm = {
        'Akses': [{ key: 'login', label: 'Login', url: '/ptsp/login', icon: 'bi-box-arrow-in-right' }],
        'Core':  [{ key: 'public_portal', label: 'Portal Publik', url: '/ptsp/public-portal', icon: 'bi-globe' }]
    };
    renderRoleInfo(p ? (p.roles || []) : []);
    renderMenuSections(p ? (p.menus || gm) : gm);
    const authEl = document.getElementById('authLinks');
    if (authEl) authEl.style.display = p ? 'block' : 'none';
}

async function loadRoleMenus() {
    const token = PTSP.getToken();
    if (!token) {
        // Tidak ada token → redirect ke login jika bukan di halaman public
        applyMenuData(null);
        const publicPages = ['login', 'public_portal', ''];
        const currentPage = String(window.PTSP_PAGE || '');
        if (!publicPages.includes(currentPage)) {
            window.location.href = '/ptsp/login?next=' + encodeURIComponent(window.location.pathname);
        }
        return;
    }

    // 1. Render dari cache SEKARANG (tanpa delay)
    const cached = _cacheGet(_CACHE_MENU_KEY);
    if (cached) applyMenuData(cached);

    // 2. Revalidate di background (tidak block render)
    const doFetch = async () => {
        try {
            const p = await PTSP.api('auth/me');
            _cacheSet(_CACHE_MENU_KEY, p);
            applyMenuData(p);
        } catch (e) {
            if (!cached) applyMenuData(null);  // fallback jika tidak ada cache
            // 401 sudah ditangani di PTSP.api() → redirect otomatis
        }
    };

    if (cached) {
        // Ada cache → revalidate tanpa block
        doFetch();
    } else {
        // Belum ada cache → fetch blocking (first load)
        await doFetch();
    }
}

function applyBranding(b) {
    if (!b) return;
    if (b.site_name) { const el = document.getElementById('brandName'); if (el) el.textContent = b.site_name; }
    if (b.site_logo_path) { const img = document.getElementById('brandLogo'); if (img) { img.src = '/api/v1/public/site-logo'; img.style.display = ''; } }
}

async function loadBranding() {
    // 1. Render dari cache SEKARANG
    const cached = _cacheGet(_CACHE_BRAND_KEY);
    if (cached) applyBranding(cached);

    // 2. Revalidate di background
    const doFetch = async () => {
        try {
            const r = await fetch('/api/v1/public/site-branding');
            if (!r.ok) return;
            const b = await r.json();
            _cacheSet(_CACHE_BRAND_KEY, b);
            applyBranding(b);
        } catch (e) { /* silent */ }
    };

    if (cached) {
        doFetch();  // non-blocking
    } else {
        await doFetch();  // blocking jika belum ada cache
    }
}

/* ───── Sidebar Toggle ───── */
(function () {
    const sidebar   = document.getElementById('sidebar');
    const backdrop  = document.getElementById('sidebarBackdrop');
    const toggleBtn = document.getElementById('sidebarToggle');

    function closeSidebar() {
        if (sidebar)  sidebar.classList.remove('show');
        if (backdrop) backdrop.classList.remove('show');
        document.body.classList.remove('sidebar-open');
    }
    function openSidebar() {
        if (sidebar)  sidebar.classList.add('show');
        if (backdrop) backdrop.classList.add('show');
        document.body.classList.add('sidebar-open');
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            sidebar && sidebar.classList.contains('show') ? closeSidebar() : openSidebar();
        });
    }
    if (backdrop) backdrop.addEventListener('click', closeSidebar);
    window.addEventListener('resize', () => { if (window.innerWidth >= 992) closeSidebar(); });
})();

/* ───── JWT Token Panel ───── */
(function () {
    const showBtn  = document.getElementById('showTokenBtn');
    const hideBtn  = document.getElementById('hideTokenBtn');
    const panel    = document.getElementById('jwtPanel');
    const saveBtn  = document.getElementById('saveTokenBtn');

    if (showBtn) showBtn.addEventListener('click', () => { if (panel) panel.style.display = panel.style.display === 'none' ? '' : 'none'; });
    if (hideBtn) hideBtn.addEventListener('click', () => { if (panel) panel.style.display = 'none'; });
    if (saveBtn) saveBtn.addEventListener('click', () => {
        const inp = document.getElementById('jwtInput');
        if (inp) PTSP.setToken(inp.value.trim());
        if (panel) panel.style.display = 'none';
        _cacheClear();
        loadRoleMenus();
        loadBranding();
    });
})();

/* ───── Logout ───── */
window.doLogout = async function () {
    try { await PTSP.api('auth/logout', { method: 'POST' }); } catch (e) { /* silent */ }
    localStorage.removeItem('ptsp_jwt');
    _cacheClear();
    window.location.href = '/ptsp/login';
};

/* ───── requireAuth() — guard untuk page yang butuh login ───── */
/**
 * Panggil di awal setiap page JS yang butuh autentikasi.
 * Return: data profile (user, roles, permissions) atau redirect ke login.
 *
 * Contoh penggunaan:
 *   const profile = await requireAuth();
 *   if (!profile) return;  // sudah redirect ke login
 *
 * Dengan permission guard:
 *   const profile = await requireAuth('user.manage');
 */
window.requireAuth = async function(requiredPermission) {
    const token = PTSP.getToken();
    if (!token) {
        window.location.href = '/ptsp/login?next=' + encodeURIComponent(window.location.pathname);
        return null;
    }
    try {
        const me = await PTSP.me();
        if (!me || !me.user) {
            _cacheClear();
            localStorage.removeItem('ptsp_jwt');
            window.location.href = '/ptsp/login?expired=1';
            return null;
        }
        // Cek permission jika diminta
        if (requiredPermission) {
            const perms = me.permissions || [];
            const roles = me.roles || [];
            let adminRolesList = ['super_admin', 'admin_sekolah'];
            try {
                const meta = await PTSP.metadata();
                if (meta && meta.admin_roles) adminRolesList = meta.admin_roles;
            } catch(e) {}
            const isSuperAdmin = adminRolesList.some(function(r) { return roles.includes(r); });
            if (!isSuperAdmin && !perms.includes(requiredPermission)) {
                // Redirect ke dashboard dengan notif forbidden
                window.location.href = '/ptsp/dashboard?forbidden=' + encodeURIComponent(requiredPermission);
                return null;
            }
        }
        return me;
    } catch(e) {
        // api() sudah handle 401 → redirect otomatis
        return null;
    }
};

/* ───── Bottom Nav Active ───── */
(function() {
    var nav = document.getElementById('bottomNav');
    if (!nav) return;
    var currentPage = window.PTSP_PAGE || '';
    var items = nav.querySelectorAll('.bottom-nav-item[data-page]');
    items.forEach(function(item) {
        var pages = (item.getAttribute('data-page') || '').split(',');
        if (pages.some(function(p) { return currentPage.indexOf(p.trim()) === 0; })) {
            item.classList.add('active');
        }
    });
})();

/* ───── Init ───── */
PTSP.paintToken();
loadRoleMenus();
loadBranding();
PTSP.initSelect2();
