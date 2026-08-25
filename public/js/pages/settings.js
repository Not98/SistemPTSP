    let settingsCache = null;

    async function loadSettings() {
        settingsCache = await PTSP.api('settings/site');

        document.getElementById('siteName').value = settingsCache.site_name || '';
        document.getElementById('siteTagline').value = settingsCache.site_tagline || '';
        document.getElementById('easyuiTheme').value = settingsCache.easyui_theme || 'default';
        document.getElementById('mailEnabled').checked = Number(settingsCache.mail_enabled || 0) === 1;
        document.getElementById('mailProtocol').value = settingsCache.mail_protocol || 'smtp';
        document.getElementById('mailFromEmail').value = settingsCache.mail_from_email || '';
        document.getElementById('mailFromName').value = settingsCache.mail_from_name || '';
        document.getElementById('mailHost').value = settingsCache.mail_smtp_host || '';
        document.getElementById('mailPort').value = settingsCache.mail_smtp_port || 587;
        document.getElementById('mailUser').value = settingsCache.mail_smtp_user || '';
        document.getElementById('mailPass').value = '';
        document.getElementById('mailCrypto').value = settingsCache.mail_smtp_crypto || 'tls';

        document.getElementById('telegramEnabled').checked = Number(settingsCache.telegram_enabled || 0) === 1;
        document.getElementById('telegramToken').value = '';
        document.getElementById('telegramDefaultChatId').value = settingsCache.telegram_default_chat_id || '';

        // Registrasi publik
        const regMode = document.getElementById('registrationMode');
        if (regMode) regMode.value = settingsCache.registration_mode || 'open';

        const logoInfo = document.getElementById('logoInfo');
        if (settingsCache.site_logo_path) {
            logoInfo.innerHTML = 'Logo saat ini: <a href="/api/v1/public/site-logo" target="_blank">Lihat logo</a>';
        } else {
            logoInfo.textContent = 'Belum ada logo.';
        }
    }

    async function saveSettings() {
        const out = document.getElementById('settingsResult');
        const payload = {
            site_name: document.getElementById('siteName').value.trim(),
            site_tagline: document.getElementById('siteTagline').value.trim(),
            easyui_theme: document.getElementById('easyuiTheme').value,
            mail_enabled: document.getElementById('mailEnabled').checked ? 1 : 0,
            mail_protocol: document.getElementById('mailProtocol').value,
            mail_from_email: document.getElementById('mailFromEmail').value.trim(),
            mail_from_name: document.getElementById('mailFromName').value.trim(),
            mail_smtp_host: document.getElementById('mailHost').value.trim(),
            mail_smtp_port: document.getElementById('mailPort').value.trim(),
            mail_smtp_user: document.getElementById('mailUser').value.trim(),
            mail_smtp_pass: document.getElementById('mailPass').value,
            mail_smtp_crypto: document.getElementById('mailCrypto').value,
            telegram_enabled: document.getElementById('telegramEnabled').checked ? 1 : 0,
            telegram_bot_token: document.getElementById('telegramToken').value.trim(),
            telegram_default_chat_id: document.getElementById('telegramDefaultChatId').value.trim(),
            registration_mode: (document.getElementById('registrationMode') || { value: 'open' }).value,
        };

        out.textContent = 'Menyimpan pengaturan...';
        try {
            const res = await PTSP.api('settings/site', {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            out.textContent = res.message || 'Pengaturan disimpan.';
            applyEasyuiTheme(payload.easyui_theme);
            await loadSettings();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function uploadLogo() {
        const out = document.getElementById('settingsResult');
        const file = (document.getElementById('siteLogoInput').files || [])[0];
        if (!file) {
            out.textContent = 'Pilih file logo terlebih dahulu.';
            return;
        }

        const formData = new FormData();
        formData.append('logo', file);

        out.textContent = 'Mengunggah logo...';
        try {
            const res = await PTSP.api('settings/site/logo', {
                method: 'POST',
                body: formData,
            });
            out.textContent = res.message || 'Logo diunggah.';
            document.getElementById('siteLogoInput').value = '';
            await loadSettings();
        } catch (error) {
            out.textContent = error.message;
        }
    }

    document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
    document.getElementById('uploadLogoBtn').addEventListener('click', uploadLogo);
    document.getElementById('easyuiTheme').addEventListener('change', (event) => {
        applyEasyuiTheme(event.target.value || 'default');
    });

    function applyEasyuiTheme(theme) {
        const allowed = ['default', 'gray', 'black', 'bootstrap', 'metro', 'material'];
        const nextTheme = allowed.includes(theme) ? theme : 'default';
        const stylesheet = document.getElementById('easyuiThemeStylesheet');
        if (stylesheet) {
            stylesheet.href = '/vendor/easyui/themes/' + nextTheme + '/easyui.css';
        }
    }

    document.getElementById('testSmtpBtn').addEventListener('click', async () => {
        const out = document.getElementById('smtpTestResult');
        out.textContent = 'Mengirim email test...';
        try {
            const res = await PTSP.api('settings/site/test-smtp', { method: 'POST' });
            out.textContent = '✅ ' + (res.message || 'Email terkirim.');
        } catch(e) { out.textContent = '❌ ' + e.message; }
    });

    document.getElementById('testTelegramBtn').addEventListener('click', async () => {
        const out = document.getElementById('telegramTestResult');
        out.textContent = 'Mengirim pesan test...';
        try {
            const res = await PTSP.api('settings/site/test-telegram', { method: 'POST' });
            out.textContent = '✅ ' + (res.message || 'Pesan terkirim.');
        } catch(e) { out.textContent = '❌ ' + e.message; }
    });

    requireAuth('settings.manage').then(me => {
        if (!me) return;
        loadSettings().catch((error) => {
            document.getElementById('settingsResult').textContent = error.message;
        });
    });