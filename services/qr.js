/*
 * Assinatura de QR Codes de ingresso.
 *
 * O payload codificado no QR tem o formato:
 *
 *     TP1.<documento>.<assinatura HMAC-SHA256 em base64url>
 *
 * A assinatura vincula o documento ao QR_SECRET: sem o segredo não é
 * possível gerar um QR válido para um documento arbitrário. O payload é
 * determinístico (mesmo documento -> mesmo QR), o que permite regenerar a
 * imagem a qualquer momento e comparar.
 *
 * Documentos podem conter pontos; a verificação usa o primeiro e o último
 * ponto como delimitadores, então o documento é tudo que estiver entre eles.
 */

const crypto = require('crypto');

const PREFIXO = 'TP1';

let segredo = process.env.QR_SECRET || null;
let avisoEmitido = false;

function obterSegredo() {
    if (segredo) return segredo;

    if (!avisoEmitido) {
        avisoEmitido = true;
        if (process.env.NODE_ENV === 'production') {
            console.error('QR_SECRET é obrigatório quando NODE_ENV=production. Defina-o no arquivo .env.');
            process.exit(1);
        }
        console.warn('[aviso] QR_SECRET não definido. Usando um segredo temporário (os QRs emitidos serão invalidados ao reiniciar).');
    }

    segredo = crypto.randomBytes(32).toString('hex');
    return segredo;
}

function assinar(documento) {
    return crypto
        .createHmac('sha256', obterSegredo())
        .update(documento)
        .digest('base64url');
}

function gerarPayloadQr(documento) {
    const texto = String(documento === undefined || documento === null ? '' : documento).trim();
    if (!texto) return null;
    return `${PREFIXO}.${texto}.${assinar(texto)}`;
}

/*
 * Retorna o documento quando o payload é autêntico, ou null quando a
 * assinatura não confere, o formato é desconhecido ou o conteúdo está vazio.
 */
function verificarPayloadQr(payload) {
    const texto = String(payload === undefined || payload === null ? '' : payload).trim();

    const primeiroPonto = texto.indexOf('.');
    const ultimoPonto = texto.lastIndexOf('.');
    if (primeiroPonto <= 0 || ultimoPonto <= primeiroPonto) return null;

    const prefixo = texto.slice(0, primeiroPonto);
    const documento = texto.slice(primeiroPonto + 1, ultimoPonto);
    const assinatura = texto.slice(ultimoPonto + 1);

    if (prefixo !== PREFIXO || !documento || !assinatura) return null;

    const esperado = Buffer.from(assinar(documento), 'utf8');
    const recebido = Buffer.from(assinatura, 'utf8');
    if (esperado.length !== recebido.length || !crypto.timingSafeEqual(esperado, recebido)) {
        return null;
    }

    return documento;
}

module.exports = { gerarPayloadQr, verificarPayloadQr };
