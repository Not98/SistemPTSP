    document.getElementById('runOcrBtn').addEventListener('click', async () => {
        const out = document.getElementById('ocrResult');
        out.textContent = 'Memproses...';
        try {
            const data = await PTSP.api('ai/ocr-extract', {
                method: 'POST',
                body: JSON.stringify({ raw_text: document.getElementById('ocrRawText').value })
            });
            out.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
            out.textContent = error.message;
        }
    });

    document.getElementById('runValidationBtn').addEventListener('click', async () => {
        const out = document.getElementById('svResult');
        out.textContent = 'Memproses...';
        try {
            const data = await PTSP.api('ai/smart-validation', {
                method: 'POST',
                body: JSON.stringify({
                    service_id: Number(document.getElementById('svServiceId').value || 0),
                    form_data: { nisn: document.getElementById('svNisn').value.trim() }
                })
            });
            out.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
            out.textContent = error.message;
        }
    });

    document.getElementById('runForecastBtn').addEventListener('click', async () => {
        const out = document.getElementById('forecastResult');
        out.textContent = 'Memproses...';
        try {
            const data = await PTSP.api('ai/predictive-load');
            out.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
            out.textContent = error.message;
        }
    });