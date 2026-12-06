/*
 * Backup consistente do banco SQLite do F1 TrackPass.
 *
 * Uso:
 *   node scripts/backup.js --out backups/meu-backup.sqlite
 *   node scripts/backup.js --out backups/meu-backup.sqlite --force
 *
 * Sem --out, grava em backups/f1-trackpass-AAAAMMDD-HHMMSS.sqlite.
 * Usa a API de backup do better-sqlite3, que produz um arquivo íntegro
 * mesmo com o banco em WAL, sem copiar -wal/-shm manualmente.
 */
require('../config/env');

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function caminhoBanco() {
    if (process.env.SQLITE_PATH) return path.resolve(process.env.SQLITE_PATH);
    if (process.env.DB_PATH) return path.resolve(process.env.DB_PATH.replace(/\.json$/i, '.sqlite'));
    return path.join(__dirname, '..', 'data', 'f1-trackpass.sqlite');
}

function carimboData() {
    const agora = new Date();
    const pad = valor => String(valor).padStart(2, '0');
    return `${agora.getFullYear()}${pad(agora.getMonth() + 1)}${pad(agora.getDate())}-${pad(agora.getHours())}${pad(agora.getMinutes())}${pad(agora.getSeconds())}`;
}

function lerArgumentos(argv) {
    const opcoes = { out: null, force: false };

    for (let indice = 0; indice < argv.length; indice += 1) {
        const argumento = argv[indice];
        if (argumento === '--force') {
            opcoes.force = true;
        } else if (argumento === '--out') {
            opcoes.out = argv[indice + 1] || null;
            indice += 1;
        } else if (argumento.startsWith('--out=')) {
            opcoes.out = argumento.slice('--out='.length) || null;
        }
    }

    return opcoes;
}

async function main() {
    const opcoes = lerArgumentos(process.argv.slice(2));
    const origem = caminhoBanco();

    if (!fs.existsSync(origem)) {
        throw new Error(`Banco de origem não encontrado: ${origem}`);
    }

    const destino = path.resolve(
        opcoes.out || path.join('backups', `f1-trackpass-${carimboData()}.sqlite`)
    );

    fs.mkdirSync(path.dirname(destino), { recursive: true });

    if (fs.existsSync(destino)) {
        if (!opcoes.force) {
            throw new Error(`O arquivo de destino já existe: ${destino}. Use --force para sobrescrever.`);
        }
        fs.rmSync(destino, { force: true });
    }

    const banco = new Database(origem, { readonly: true });

    try {
        await banco.backup(destino);
    } finally {
        banco.close();
    }

    console.log(destino);
}

main().catch(erro => {
    console.error(`Falha ao gerar backup: ${erro.message}`);
    process.exitCode = 1;
});
