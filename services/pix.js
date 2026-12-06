/*
 * Geração de payload Pix estático (BR Code / EMV-QRCPS).
 * Usado apenas para simulação no projeto educacional.
 */

function removerAcentos(valor) {
    return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizarTexto(valor, limite) {
    return removerAcentos(valor)
        .replace(/[^A-Za-z0-9 ]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase()
        .slice(0, limite);
}

function campo(id, valor) {
    const conteudo = String(valor);
    return id + String(conteudo.length).padStart(2, '0') + conteudo;
}

function crc16(payload) {
    let crc = 0xFFFF;

    for (let indice = 0; indice < payload.length; indice += 1) {
        crc ^= payload.charCodeAt(indice) << 8;
        for (let bit = 0; bit < 8; bit += 1) {
            crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
            crc &= 0xFFFF;
        }
    }

    return crc.toString(16).toUpperCase().padStart(4, '0');
}

function gerarPayloadPix({ chave, nome, cidade, valorCentavos, txid }) {
    const chaveNormalizada = String(chave || '').trim();
    const nomeNormalizado = normalizarTexto(nome, 25) || 'F1 TRACKPASS';
    const cidadeNormalizada = normalizarTexto(cidade, 15) || 'SAO PAULO';
    const identificador = String(txid || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 25) || 'F1TRACKPASS';
    const valor = (Number(valorCentavos) / 100).toFixed(2);

    const contaComerciante = campo('00', 'br.gov.bcb.pix') + campo('01', chaveNormalizada);
    const dadosAdicionais = campo('05', identificador);

    const semCrc = [
        campo('00', '01'),
        campo('26', contaComerciante),
        campo('52', '0000'),
        campo('53', '986'),
        campo('54', valor),
        campo('58', 'BR'),
        campo('59', nomeNormalizado),
        campo('60', cidadeNormalizada),
        campo('62', dadosAdicionais),
        '6304'
    ].join('');

    return semCrc + crc16(semCrc);
}

module.exports = { gerarPayloadPix, crc16 };
