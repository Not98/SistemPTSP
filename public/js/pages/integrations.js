    document.getElementById('loadHealthBtn').addEventListener('click', async () => {
        const out = document.getElementById('integrationHealth');
        out.textContent = 'Memuat...';
        try {
            const data = await PTSP.api('integrations/health');
            out.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
            out.textContent = error.message;
        }
    });

    document.getElementById('validateNisnBtn').addEventListener('click', async () => {
        const nisn = document.getElementById('nisnInput').value.trim();
        const out = document.getElementById('nisnResult');
        if (!nisn) {
            out.textContent = 'NISN wajib diisi';
            return;
        }
        out.textContent = 'Memuat...';
        try {
            const data = await PTSP.api('integrations/nisn/' + encodeURIComponent(nisn));
            out.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
            out.textContent = error.message;
        }
    });
    document.getElementById('emisSyncBtn').addEventListener('click', async function() {
        const tokenInput = document.getElementById('emisTokenInput').value.trim();
        // Jika auto-token dikonfigurasi, token manual opsional (backend auto-generate)
        if (!tokenInput) {
            try {
                var h = await PTSP.api('integrations/health');
                if (!h.emis_auto_token) {
                    Swal.fire({ title: 'Token EMIS Diperlukan', text: 'Masukkan Bearer Token EMIS atau set JWT Secret di .env', icon: 'warning', confirmButtonColor: '#1f6f65' });
                    return;
                }
            } catch(e) {
                Swal.fire({ title: 'Token EMIS Diperlukan', text: 'Masukkan Bearer Token EMIS terlebih dahulu', icon: 'warning', confirmButtonColor: '#1f6f65' });
                return;
            }
        }

        const syncStudents = document.getElementById('emisSyncStudents').checked;
        const syncPersonnel = document.getElementById('emisSyncPersonnel').checked;

        if (!syncStudents && !syncPersonnel) {
            Swal.fire({ title: 'Pilih Data', text: 'Centang minimal satu jenis data untuk disinkronkan', icon: 'warning', confirmButtonColor: '#1f6f65' });
            return;
        }

        // Open progress modal
        Swal.fire({
            title: 'Sinkronisasi EMIS',
            html: '<div id="emisProgressBody">' +
                  '<div class="mb-2 small text-secondary" id="emisStepLabel">Menghubungi API EMIS...</div>' +
                  '<div class="progress mb-2" style="height:20px"><div class="progress-bar progress-bar-striped progress-bar-animated bg-success" id="emisProgressBar" style="width:0%">0%</div></div>' +
                  '<div class="small text-secondary" id="emisProgressDetail"></div>' +
                  '<hr><div class="small" id="emisLog" style="max-height:200px;overflow-y:auto;text-align:left"></div>' +
                  '</div>',
            showConfirmButton: false,
            showCancelButton: false,
            allowOutsideClick: false,
            allowEscapeKey: false,
            width: 520
        });

        const setStep = (label) => { const el = document.getElementById('emisStepLabel'); if (el) el.textContent = label; };
        const setBar = (pct) => { const el = document.getElementById('emisProgressBar'); if (el) { el.style.width = pct + '%'; el.textContent = pct + '%'; } };
        const setDetail = (txt) => { const el = document.getElementById('emisProgressDetail'); if (el) el.textContent = txt; };
        const addLog = (txt, cls) => { const el = document.getElementById('emisLog'); if (el) el.innerHTML += '<div class="' + (cls||'') + '">' + PTSP.esc(txt) + '</div>'; el.scrollTop = el.scrollHeight; };

        const BATCH = 5; // proses 5 siswa per request
        let totalSynced = 0;

        try {
            // Step 1: Fetch list
            setStep('Mengambil daftar dari EMIS...');
            setBar(5);
            const listData = await PTSP.api('integrations/emis-sync/list', {
                method: 'POST',
                body: JSON.stringify({ emis_token: tokenInput })
            });

            const studentItems = syncStudents ? ((listData.students && listData.students.raw) || []) : [];
            const teacherItems = syncPersonnel ? ((listData.teachers && listData.teachers.raw) || []) : [];
            const staffItems   = syncPersonnel ? ((listData.staffs && listData.staffs.raw) || []) : [];
            const totalItems = studentItems.length + teacherItems.length + staffItems.length;

            var logParts = [];
            if (syncStudents) logParts.push(studentItems.length + ' siswa');
            if (syncPersonnel) logParts.push(teacherItems.length + ' guru, ' + staffItems.length + ' tendik');
            addLog('Ditemukan: ' + logParts.join(', ') + ((!syncStudents || !syncPersonnel) ? ' (filter aktif)' : ''));
            setBar(10);

            if (totalItems === 0) {
                setStep('Tidak ada data untuk disinkronkan');
                setBar(100);
                setTimeout(() => Swal.close(), 2000);
                return;
            }

            let processed = 0;

            // Step 2: Sync siswa per batch
            if (studentItems.length > 0) {
                setStep('Sinkronisasi siswa...');
                for (let i = 0; i < studentItems.length; i += BATCH) {
                    const batch = studentItems.slice(i, i + BATCH);
                    const names = batch.map(s => s.full_name || s.name || '?').join(', ');
                    setDetail('Siswa ' + (i+1) + '-' + Math.min(i+BATCH, studentItems.length) + ' / ' + studentItems.length);
                    addLog('Proses siswa: ' + names);
                    try {
                        const res = await PTSP.api('integrations/emis-sync/students', {
                            method: 'POST',
                            body: JSON.stringify({ emis_token: tokenInput, students: batch })
                        });
                        totalSynced += (res.synced || 0);
                        if (res.errors && res.errors.length) { res.errors.forEach(function(er) { addLog(er, 'text-warning small'); }); }
                    } catch(e) {
                        addLog('Error batch siswa: ' + e.message, 'text-danger');
                    }
                    processed += batch.length;
                    setBar(Math.round(10 + (processed / totalItems) * 80));
                }
            }

            // Step 3: Sync guru
            if (teacherItems.length > 0) {
                setStep('Sinkronisasi guru...');
                for (let i = 0; i < teacherItems.length; i += BATCH) {
                    const batch = teacherItems.slice(i, i + BATCH);
                    setDetail('Guru ' + (i+1) + '-' + Math.min(i+BATCH, teacherItems.length) + ' / ' + teacherItems.length);
                    addLog('Proses guru: ' + batch.map(t => t.full_name || '?').join(', '));
                    try {
                        const res = await PTSP.api('integrations/emis-sync/personnel', {
                            method: 'POST',
                            body: JSON.stringify({ emis_token: tokenInput, personnel: batch, type: 'teachers' })
                        });
                        totalSynced += (res.synced || 0);
                    } catch(e) { addLog('Error batch guru: ' + e.message, 'text-danger'); }
                    processed += batch.length;
                    setBar(Math.round(10 + (processed / totalItems) * 80));
                }
            }

            // Step 4: Sync tendik
            if (staffItems.length > 0) {
                setStep('Sinkronisasi tenaga kependidikan...');
                for (let i = 0; i < staffItems.length; i += BATCH) {
                    const batch = staffItems.slice(i, i + BATCH);
                    setDetail('Tendik ' + (i+1) + '-' + Math.min(i+BATCH, staffItems.length) + ' / ' + staffItems.length);
                    addLog('Proses tendik: ' + batch.map(t => t.full_name || '?').join(', '));
                    try {
                        const res = await PTSP.api('integrations/emis-sync/personnel', {
                            method: 'POST',
                            body: JSON.stringify({ emis_token: tokenInput, personnel: batch, type: 'staffs' })
                        });
                        totalSynced += (res.synced || 0);
                    } catch(e) { addLog('Error batch tendik: ' + e.message, 'text-danger'); }
                    processed += batch.length;
                    setBar(Math.round(10 + (processed / totalItems) * 80));
                }
            }

            // Done
            setBar(100);
            setStep('Sinkronisasi selesai!');
            setDetail('Total disinkronkan: ' + totalSynced + ' record');
            addLog('Selesai: ' + totalSynced + ' record berhasil disinkronkan', 'text-success fw-bold');

            // Tampilkan tombol tutup
            Swal.update({ showConfirmButton: true, confirmButtonText: 'Tutup', confirmButtonColor: '#1f6f65' });

        } catch (error) {
            setStep('Gagal!');
            setBar(0);
            addLog('Error: ' + error.message, 'text-danger fw-bold');
            Swal.update({ showConfirmButton: true, confirmButtonText: 'Tutup', confirmButtonColor: '#dc3545' });
        }
    });

    // Check if EMIS auto-token is configured
    (async function() {
        try {
            var health = await PTSP.api('integrations/health');
            if (health && health.emis_auto_token) {
                var badge = document.getElementById('emisAutoToken');
                if (badge) badge.style.display = '';
                var input = document.getElementById('emisTokenInput');
                if (input) input.placeholder = 'Opsional — token otomatis dari JWT Secret';
            }
        } catch(e) {}
    })();
