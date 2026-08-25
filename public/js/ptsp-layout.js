    const PTSP = {
        currentPage: window.PTSP_PAGE || '',
        getToken() {
            return localStorage.getItem('ptsp_jwt') || '';
        },
        setToken(token) {
            localStorage.setItem('ptsp_jwt', token || '');
            this.paintToken();
        },
        paintToken() {
            const token = this.getToken();
            const badge = document.getElementById('tokenBadge');
            badge.textContent = token ? ('JWT: ' + token.substring(0, 20) + '...') : 'JWT belum di-set';
            badge.className = token ? 'badge rounded-pill text-bg-success token-pill' : 'badge rounded-pill text-bg-secondary token-pill';
        },
        async api(path, options = {}) {
            const headers = Object.assign({ 'Accept': 'application/json' }, options.headers || {});
            const token = this.getToken();
            if (token) {
                headers.Authorization = 'Bearer ' + token;
            }

            const response = await fetch('/api/v1/' + path, Object.assign({}, options, { headers }));
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                let message = data.message || '';

                if (!message && data.messages) {
                    if (typeof data.messages === 'string') {
                        message = data.messages;
                    } else if (typeof data.messages === 'object') {
                        message = Object.values(data.messages)
                            .map((value) => {
                                if (Array.isArray(value)) {
                                    return value.join('; ');
                                }
                                return String(value || '');
                            })
                            .filter(Boolean)
                            .join(' | ');
                    }
                }

                if (!message && data.errors && typeof data.errors === 'object') {
                    message = Object.values(data.errors).map((value) => String(value || '')).filter(Boolean).join(' | ');
                }

                throw new Error(message || ('HTTP ' + response.status));
            }
            return data;
        },
        initSelect2(selector = 'select.use-select2', root = document) {
            if (!window.jQuery || !jQuery.fn || !jQuery.fn.select2) {
                return;
            }

            const $root = root === document ? jQuery(document) : jQuery(root);
            $root.find(selector).each(function () {
                const $el = jQuery(this);
                if ($el.hasClass('select2-hidden-accessible')) {
                    return;
                }

                $el.select2({
                    theme: 'bootstrap-5',
                    width: '100%',
                    placeholder: $el.attr('data-placeholder') || 'Pilih data',
                    allowClear: String($el.attr('data-allow-clear') || 'false') === 'true',
                });
            });
        },
        initEasyUI(root = document) {
            if (!window.jQuery || !jQuery.parser) {
                return;
            }

            jQuery.parser.parse(root);
        }
    };

    async function loadBranding() {
        try {
            const response = await fetch('/api/v1/public/site-branding', {
                headers: { 'Accept': 'application/json' }
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                return;
            }

            const title = String(data.site_name || '').trim();
            const tagline = String(data.site_tagline || '').trim();
            const logoPath = String(data.site_logo_path || '').trim();

            if (title) {
                document.getElementById('brandTitle').textContent = title;
            }
            if (tagline) {
                document.getElementById('brandTagline').textContent = tagline;
            }

            if (logoPath) {
                const logo = document.getElementById('brandLogo');
                const icon = document.getElementById('brandIcon');
                logo.src = '/api/v1/public/site-logo?t=' + Date.now();
                logo.classList.remove('d-none');
                icon.classList.add('d-none');
            }
        } catch (error) {
        }
    }

    function renderMenuSections(sections) {
        const container = document.getElementById('roleMenuContainer');
        container.innerHTML = '';

        const entries = Object.entries(sections || {});
        if (!entries.length) {
            container.innerHTML = '<div class="text-white-50 small px-2">Tidak ada menu untuk role ini.</div>';
            return;
        }

        entries.forEach(([sectionName, items]) => {
            const title = document.createElement('div');
            title.className = 'menu-title';
            title.textContent = sectionName;
            container.appendChild(title);

            (items || []).forEach((item) => {
                const link = document.createElement('a');
                link.href = item.url || '#';
                link.className = 'nav-link';

                if (item.key === PTSP.currentPage) {
                    link.classList.add('active');
                }

                const icon = item.icon || 'bi-dot';
                link.innerHTML = '<i class="bi ' + icon + '"></i> ' + (item.label || item.key || 'Menu');
                container.appendChild(link);
            });
        });
    }

    function renderRoleInfo(roles) {
        const roleInfo = document.getElementById('roleInfo');
        const roleList = Array.isArray(roles) ? roles : [];

        if (!roleList.length) {
            roleInfo.innerHTML = 'Role: <span class="role-chip">guest</span>';
            return;
        }

        roleInfo.innerHTML = 'Role: ' + roleList.map((r) => '<span class="role-chip">' + r + '</span>').join('');
    }

    async function loadRoleMenus() {
        const guestMenus = {
            'Akses': [
                { key: 'login', label: 'Login', url: '/ptsp/login', icon: 'bi-box-arrow-in-right' },
            ],
            'Core': [
                { key: 'public_portal', label: 'Portal Publik', url: '/ptsp/public-portal', icon: 'bi-globe' },
            ],
        };

        const token = PTSP.getToken();
        if (!token) {
            renderRoleInfo([]);
            renderMenuSections(guestMenus);
            return;
        }

        try {
            const profile = await PTSP.api('auth/me');
            renderRoleInfo(profile.roles || []);
            renderMenuSections(profile.menus || guestMenus);
        } catch (error) {
            renderRoleInfo([]);
            renderMenuSections(guestMenus);
        }
    }

    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const toggleBtn = document.getElementById('sidebarToggle');

    function closeSidebar() {
        sidebar.classList.remove('show');
        backdrop.classList.remove('show');
        document.body.classList.remove('sidebar-open');
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const willShow = !sidebar.classList.contains('show');
            sidebar.classList.toggle('show', willShow);
            backdrop.classList.toggle('show', willShow);
            document.body.classList.toggle('sidebar-open', willShow);
        });
    }

    document.getElementById('roleMenuContainer').addEventListener('click', () => {
        if (window.innerWidth < 992) {
            closeSidebar();
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth >= 992) {
            closeSidebar();
        }
    });

    backdrop.addEventListener('click', closeSidebar);
    document.getElementById('saveTokenBtn').addEventListener('click', () => {
        PTSP.setToken(document.getElementById('jwtInput').value.trim());
        loadRoleMenus();
        loadBranding();
    });

    PTSP.paintToken();
    document.getElementById('jwtInput').value = PTSP.getToken();
    loadRoleMenus();
    loadBranding();
    PTSP.initSelect2();
    PTSP.initEasyUI();
