/*
 * Leitor de QR Code do check-in (página /admin/checkin).
 *
 * Usa a câmera via getUserMedia e o jsQR para decodificar quadros do vídeo.
 * O payload decodificado é enviado ao servidor (POST /admin/checkin/validar),
 * que valida a assinatura HMAC-SHA256 e grava o check-in. Toda a decisão de
 * validade fica no servidor; o navegador apenas lê e exibe o resultado.
 */
(function () {
    const app = document.getElementById('checkin-app');
    if (!app || typeof jsQR !== 'function') return;

    const video = document.getElementById('checkin-camera');
    const statusEl = document.getElementById('checkin-camera-status');
    const erroEl = document.getElementById('checkin-camera-erro');
    const resultadoEl = document.getElementById('checkin-resultado');
    const formManual = document.getElementById('checkin-manual');
    const csrfToken = app.dataset.csrf || '';

    const COOLDOWN_MS = 3000;
    const INTERVALO_LEITURA_MS = 200;

    let ultimoCodigo = '';
    let ultimoProcessamento = 0;
    let ocupado = false;

    function escapeHtml(valor) {
        return String(valor).replace(/[&<>"']/g, caractere => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[caractere]));
    }

    const TITULOS = {
        valido: 'ACESSO LIBERADO',
        invalido: 'QR INVÁLIDO',
        ja_utilizado: 'JÁ UTILIZADO',
        nao_encontrado: 'NÃO ENCONTRADO'
    };

    const CLASSES = {
        valido: 'checkin-ok',
        invalido: 'checkin-erro',
        ja_utilizado: 'checkin-atencao',
        nao_encontrado: 'checkin-erro'
    };

    function mostrarResultado(dados) {
        resultadoEl.hidden = false;
        resultadoEl.className = 'checkin-resultado ' + (CLASSES[dados.status] || 'checkin-atencao');

        let html = '<strong>' + escapeHtml(TITULOS[dados.status] || dados.status) + '</strong>'
            + '<span>' + escapeHtml(dados.mensagem || '') + '</span>';

        if (dados.credenciado) {
            const credenciado = dados.credenciado;
            html += '<dl>'
                + '<dt>Portador</dt><dd>' + escapeHtml(credenciado.nome || '—') + '</dd>'
                + (credenciado.organizacao ? '<dt>Organização</dt><dd>' + escapeHtml(credenciado.organizacao) + '</dd>' : '')
                + '<dt>Zona / Setor</dt><dd>' + escapeHtml(credenciado.zona || '—') + '</dd>'
                + '</dl>';
        }

        if (dados.checkin_em) {
            html += '<small>Registrado em ' + new Date(dados.checkin_em).toLocaleString('pt-BR') + '</small>';
        }

        resultadoEl.innerHTML = html;
    }

    async function validar(codigo) {
        const agora = Date.now();
        if (codigo === ultimoCodigo && agora - ultimoProcessamento < COOLDOWN_MS) return;

        ultimoCodigo = codigo;
        ultimoProcessamento = agora;
        ocupado = true;

        try {
            const resposta = await fetch('/admin/checkin/validar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-Token': csrfToken
                },
                body: JSON.stringify({ codigo: codigo })
            });
            mostrarResultado(await resposta.json());
        } catch (erro) {
            mostrarResultado({ status: 'invalido', mensagem: 'Falha de comunicação com o servidor.' });
        } finally {
            setTimeout(() => { ocupado = false; }, 1200);
        }
    }

    formManual.addEventListener('submit', evento => {
        evento.preventDefault();
        const input = formManual.querySelector('input[name="codigo"]');
        const codigo = String(input.value || '').trim();
        if (!codigo) return;
        ultimoCodigo = ''; // entrada manual: processa mesmo dentro do cooldown
        validar(codigo);
        input.value = '';
    });

    const canvas = document.createElement('canvas');
    const contexto = canvas.getContext('2d', { willReadFrequently: true });

    function lerQuadros() {
        setInterval(() => {
            if (ocupado || video.readyState !== video.HAVE_ENOUGH_DATA) return;
            const largura = video.videoWidth;
            const altura = video.videoHeight;
            if (!largura || !altura) return;

            canvas.width = largura;
            canvas.height = altura;
            contexto.drawImage(video, 0, 0, largura, altura);

            const quadro = contexto.getImageData(0, 0, largura, altura);
            const encontrado = jsQR(quadro.data, quadro.width, quadro.height);
            if (encontrado && encontrado.data) validar(encontrado.data);
        }, INTERVALO_LEITURA_MS);
    }

    (async function iniciarCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            statusEl.textContent = 'câmera indisponível';
            erroEl.hidden = false;
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: false
            });
            video.srcObject = stream;
            await video.play();
            statusEl.textContent = 'lendo...';
            statusEl.className = 'admin-status aprovada';
            lerQuadros();
        } catch (erro) {
            statusEl.textContent = 'câmera bloqueada';
            erroEl.hidden = false;
        }
    })();
})();
