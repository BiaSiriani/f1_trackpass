/*
 * Ambiente de teste: define variáveis antes de qualquer require do app.
 * Cada arquivo de teste roda em um processo próprio, então um banco
 * temporário por processo é suficiente.
 */
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const raizTemporaria = os.tmpdir();
const id = crypto.randomUUID();

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret-f1-trackpass';
process.env.QR_SECRET = process.env.QR_SECRET || 'test-qr-secret-f1-trackpass';
process.env.PIX_KEY = process.env.PIX_KEY || 'pix@teste.local';
process.env.PIX_EXPIRACAO_MINUTOS = process.env.PIX_EXPIRACAO_MINUTOS || '30';
process.env.SQLITE_PATH = path.join(raizTemporaria, `f1-trackpass-${id}.sqlite`);
process.env.DB_PATH = path.join(raizTemporaria, `legacy-${id}.json`);

function limparArquivos() {
    for (const arquivo of [
        process.env.SQLITE_PATH,
        `${process.env.SQLITE_PATH}-wal`,
        `${process.env.SQLITE_PATH}-shm`,
        process.env.DB_PATH
    ]) {
        if (arquivo) fs.rmSync(arquivo, { force: true });
    }
}

module.exports = {
    raizTemporaria,
    sqlitePath: process.env.SQLITE_PATH,
    legacyPath: process.env.DB_PATH,
    limparArquivos
};
