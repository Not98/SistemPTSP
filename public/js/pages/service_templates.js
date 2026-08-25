    let servicesTemplateCache = [];

    // ── Copy helpers untuk Placeholder Otomatis ──────────────────────────────
    window.copyAutoPlaceholder = async function(text) {
        const feedback = document.getElementById('autoCopyFeedback');
        try {
            await navigator.clipboard.writeText(text);
            if (feedback) {
                feedback.textContent = '✓ Disalin: ' + text;
                setTimeout(() => { if (feedback) feedback.textContent = ''; }, 2000);
            }
        } catch {
            // Fallback: textarea + execCommand
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            if (feedback) {
                feedback.textContent = '✓ Disalin: ' + text;
                setTimeout(() => { if (feedback) feedback.textContent = ''; }, 2000);
            }
        }
    };

    window.copyAutoGroup = async function(keys) {
        const tokens = keys.map(k => '{{' + k + '}}').join(' ');
        await window.copyAutoPlaceholder(tokens);
        const feedback = document.getElementById('autoCopyFeedback');
        if (feedback) {
            feedback.textContent = '✓ ' + keys.length + ' placeholder disalin ke clipboard';
            setTimeout(() => { if (feedback) feedback.textContent = ''; }, 2500);
        }
    };
    // ─────────────────────────────────────────────────────────────────────────


    function getSelectedServiceId() {
        return Number($('#templateServiceSelect').val() || 0);
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    async function copyText(text, successMessage) {
        const out = document.getElementById('placeholderCopyResult');
        const value = String(text || '').trim();
        if (!value) {
            out.textContent = 'Tidak ada placeholder untuk disalin.';
            return;
        }

        try {
            await navigator.clipboard.writeText(value);
            out.textContent = successMessage;
        } catch (error) {
            out.textContent = 'Gagal menyalin. Silakan copy manual dari kotak teks.';
        }
    }

    function bindPlaceholderCopyActions() {
        document.querySelectorAll('[data-copy-placeholder]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const value = btn.getAttribute('data-copy-placeholder') || '';
                await copyText(value, 'Placeholder ' + value + ' berhasil disalin.');
            });
        });

        const copyAllBtn = document.getElementById('copyAllPlaceholdersBtn');
        if (copyAllBtn) {
            copyAllBtn.addEventListener('click', async () => {
                const textarea = document.getElementById('allPlaceholdersTextarea');
                const value = textarea ? textarea.value : '';
                await copyText(value, 'Semua placeholder berhasil disalin.');
            });
        }
    }

    function renderPlaceholders(item) {
        const target = document.getElementById('placeholderList');
        const copyOut = document.getElementById('placeholderCopyResult');
        const placeholders = Array.isArray(item && item.placeholders) ? item.placeholders : [];

        if (!placeholders.length) {
            target.innerHTML = '<div class="small text-secondary">Belum ada key pada form schema layanan.</div>';
            copyOut.textContent = '';
            return;
        }

        const tokens = placeholders
            .map((key) => String(key || '').trim())
            .filter((key) => key !== '')
            .map((key) => '{{' + key + '}}');

        target.innerHTML = '';

        const topRow = document.createElement('div');
        topRow.className = 'd-flex justify-content-between align-items-center mb-2';

        const hint = document.createElement('div');
        hint.className = 'small text-secondary';
        hint.textContent = 'Klik Copy untuk menyalin placeholder.';

        const copyAllBtn = document.createElement('button');
        copyAllBtn.type = 'button';
        copyAllBtn.className = 'btn btn-sm btn-outline-success';
        copyAllBtn.id = 'copyAllPlaceholdersBtn';
        copyAllBtn.textContent = 'Copy Semua';

        topRow.appendChild(hint);
        topRow.appendChild(copyAllBtn);
        target.appendChild(topRow);

        const textarea = document.createElement('textarea');
        textarea.className = 'form-control form-control-sm mb-3';
        textarea.id = 'allPlaceholdersTextarea';
        textarea.rows = 4;
        textarea.readOnly = true;
        textarea.value = tokens.join('\n');
        target.appendChild(textarea);

        const chipWrap = document.createElement('div');
        chipWrap.className = 'd-flex flex-wrap gap-2';

        tokens.forEach((token) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-sm btn-light border';
            btn.setAttribute('data-copy-placeholder', token);
            btn.textContent = token + ' ';

            const icon = document.createElement('i');
            icon.className = 'bi bi-clipboard';
            btn.appendChild(icon);

            chipWrap.appendChild(btn);
        });

        target.appendChild(chipWrap);

        copyOut.textContent = '';
        bindPlaceholderCopyActions();
    }

    /**
     * Render panel "Placeholder Otomatis" berdasarkan target_levels layanan.
     * Hanya tampilkan placeholder yang relevan dengan level target.
     */
    function renderAutoPlaceholders(item) {
        const collapse = document.getElementById('autoPlaceholderCollapse');
        if (!collapse) return;

        const levels = Array.isArray(item && item.target_levels) ? item.target_levels : [];
        const targetsAll = !levels.length || levels.includes('all');
        const studentLevels = ['siswa', 'wali_murid'];
        const teacherLevels = ['guru_gtk'];
        const needStudent = targetsAll || levels.some(function(l) { return studentLevels.includes(l); });
        const needTeacher = targetsAll || levels.some(function(l) { return teacherLevels.includes(l); });

        // Tampil/sembunyikan section siswa dan guru berdasarkan target level
        const siswaHead  = document.getElementById('autoHead-siswa');
        const siswaTable = document.getElementById('autoTable-siswa');
        const guruHead   = document.getElementById('autoHead-guru');
        const guruTable  = document.getElementById('autoTable-guru');

        if (siswaHead)  siswaHead.style.display  = needStudent ? '' : 'none';
        if (siswaTable) siswaTable.style.display  = needStudent ? '' : 'none';
        if (guruHead)   guruHead.style.display    = needTeacher ? '' : 'none';
        if (guruTable)  guruTable.style.display   = needTeacher ? '' : 'none';

        // Buka collapse otomatis saat layanan dipilih
        if (item && !collapse.classList.contains('show')) {
            collapse.classList.add('show');
        }

        // Badge level di header
        const levelBadgeId = 'autoPlaceholderLevelBadge';
        let badge = document.getElementById(levelBadgeId);
        if (!badge) {
            const header = collapse.closest('.card').querySelector('.card-header h6');
            if (header) {
                badge = document.createElement('span');
                badge.id = levelBadgeId;
                badge.className = 'badge text-bg-secondary ms-2';
                badge.style.fontSize = '.65rem';
                header.appendChild(badge);
            }
        }
        if (badge) {
            if (!levels.length || targetsAll) {
                badge.textContent = 'semua level';
                badge.className = 'badge text-bg-secondary ms-2';
            } else {
                badge.textContent = levels.join(', ');
                badge.className = 'badge text-bg-primary ms-2';
            }
        }
    }


    function updateServiceMeta() {
        const serviceId = getSelectedServiceId();
        const item = servicesTemplateCache.find((row) => Number(row.service_id) === serviceId);
        const info = document.getElementById('templatePathInfo');

        // Force Select2 to update display text
        const $el = $('#templateServiceSelect');
        if ($el.data('select2') && item) {
            $el.data('select2').$container.find('.select2-selection__rendered').text(item.service_name + ' (' + item.service_code + ')');
        }

        if (!item) {
            info.textContent = 'Template belum dipilih.';
            renderPlaceholders(null);
            renderAutoPlaceholders(null);
            return;
        }

        info.textContent = item.docx_template_path
            ? ('Template aktif: ' + item.docx_template_path)
            : 'Belum ada template DOCX untuk layanan ini.';

        renderPlaceholders(item);
        renderAutoPlaceholders(item);
    }

    function initServiceSelect(rows) {
        const $el = $('#templateServiceSelect');
        if ($el.hasClass('select2-hidden-accessible')) {
            $el.select2('destroy');
        }

        $el.empty();
        $el.append('<option value="">Pilih layanan</option>');
        rows.forEach((row) => {
            $el.append('<option value="' + row.service_id + '">' + escapeHtml(row.service_name) + ' (' + escapeHtml(row.service_code) + ')</option>');
        });

        $el.select2({
            theme: 'bootstrap-5',
            width: '100%',
            placeholder: 'Pilih layanan',
            allowClear: false,
        });

        $el.off('change').on('change', updateServiceMeta);

        if (rows.length) {
            // Set value and force Select2 to refresh display
            const firstId = String(rows[0].service_id);
            $el.val(firstId);
            $el.trigger('change');
            // Force Select2 to re-render the display
            if ($el.data('select2')) {
                $el.data('select2').$container.find('.select2-selection__rendered').text(rows[0].service_name + ' (' + rows[0].service_code + ')');
            }
        } else {
            updateServiceMeta();
        }
    }

    async function loadServicesTemplates() {
        try {
            servicesTemplateCache = PTSP.extractData(await PTSP.api('service-templates'));
            initServiceSelect(servicesTemplateCache);
        } catch (error) {
            document.getElementById('uploadTemplateResult').textContent = error.message;
        }
    }

    async function uploadTemplate() {
        const out = document.getElementById('uploadTemplateResult');
        const serviceId = getSelectedServiceId();
        const fileInput = document.getElementById('templateDocxFile');
        const file = fileInput.files && fileInput.files[0];

        if (!serviceId) {
            out.textContent = 'Pilih layanan terlebih dahulu.';
            return;
        }
        if (!file) {
            out.textContent = 'Pilih file DOCX terlebih dahulu.';
            return;
        }

        const formData = new FormData();
        formData.append('template_docx', file);

        out.textContent = 'Mengunggah template...';
        try {
            const token = PTSP.getToken();
            const response = await fetch(PTSP.API_BASE + '/service-templates/' + serviceId + '/upload', {
                method: 'POST',
                headers: token ? { Authorization: 'Bearer ' + token } : {},
                body: formData,
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || 'Upload gagal');
            }

            out.textContent = data.message || 'Upload berhasil.';
            fileInput.value = '';
            await loadServicesTemplates();
            const $el = $('#templateServiceSelect');
            $el.val(String(serviceId)).trigger('change');
        } catch (error) {
            out.textContent = error.message;
        }
    }

    async function previewTemplate() {
        const serviceId = getSelectedServiceId();
        const result = document.getElementById('templatePreviewResult');
        const body = document.getElementById('templatePreviewBody');
        const submissionId = Number(document.getElementById('templatePreviewSubmissionId').value || 0);

        if (!serviceId) {
            result.textContent = 'Pilih layanan terlebih dahulu.';
            return;
        }

        result.textContent = 'Memuat preview...';
        body.innerHTML = '<div class="small text-secondary">Memproses template...</div>';

        try {
            const token = PTSP.getToken();
            const response = await fetch(PTSP.API_BASE + '/service-templates/' + serviceId + '/preview-pdf', {
                method: 'POST',
                headers: Object.assign(
                    { 'Content-Type': 'application/json', 'Accept': 'application/pdf' },
                    token ? { Authorization: 'Bearer ' + token } : {}
                ),
                body: JSON.stringify({ submission_id: submissionId || null }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'Preview PDF gagal');
            }

            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);

            result.textContent = 'Preview PDF berhasil dimuat.';
            body.innerHTML = '<iframe title="Preview PDF Template" src="' + blobUrl + '" style="width:100%;height:720px;border:0;"></iframe>';
        } catch (error) {
            result.textContent = error.message;
            body.innerHTML = '<div class="alert alert-warning mb-0">' + PTSP.esc(error.message) + '</div>';
        }
    }

    async function deleteTemplate() {
        const serviceId = getSelectedServiceId();
        const out = document.getElementById('uploadTemplateResult');
        if (!serviceId) {
            out.textContent = 'Pilih layanan terlebih dahulu.';
            return;
        }

        const item = servicesTemplateCache.find((row) => Number(row.service_id) === serviceId);
        if (!item || !item.docx_template_path) {
            out.textContent = 'Belum ada template yang bisa dihapus.';
            return;
        }

        const delResult = await Swal.fire({title:'Hapus Template?',text:'Template untuk layanan ini akan dihapus permanen.',icon:'warning',showCancelButton:true,confirmButtonText:'Ya, Hapus',cancelButtonText:'Batal',confirmButtonColor:'#dc3545',cancelButtonColor:'#6c757d'}); if (!delResult.isConfirmed) {
            return;
        }

        out.textContent = 'Menghapus template...';
        try {
            const data = await PTSP.api('service-templates/' + serviceId, { method: 'DELETE' });
            out.textContent = data.message || 'Template berhasil dihapus.';
            document.getElementById('templatePreviewResult').textContent = '';
            document.getElementById('templatePreviewBody').innerHTML = '<div class="small text-secondary">Template sudah dihapus.</div>';

            await loadServicesTemplates();
            const $el = $('#templateServiceSelect');
            $el.val(String(serviceId)).trigger('change');
        } catch (error) {
            out.textContent = error.message;
        }
    }

    document.getElementById('reloadTemplateServices').addEventListener('click', loadServicesTemplates);
    document.getElementById('uploadTemplateBtn').addEventListener('click', uploadTemplate);
    document.getElementById('deleteTemplateBtn').addEventListener('click', deleteTemplate);
    document.getElementById('previewTemplateBtn').addEventListener('click', previewTemplate);

    loadServicesTemplates();
