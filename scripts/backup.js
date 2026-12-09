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
 *
 * A gravação é atômica: o backup vai para um arquivo temporário no mesmo
 * diretório e só substitui o destino após concluir com sucesso. Assim, uma
 * falha não destrói o backup anterior nem o banco de origem.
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
            const valor = argv[indice + 1];
            if (!valor || valor.startsWith('--')) {
                throw new Error('A opção --out exige um caminho de arquivo.');
            }
            opcoes.out = valor;
            indice += 1;
        } else if (argumento.startsWith('--out=')) {
            const valor = argumento.slice('--out='.length);
            if (!valor) throw new Error('A opção --out exige um caminho de arquivo.');
            opcoes.out = valor;
        }
    }

    return opcoes;
}

function mesmoArquivo(origem, destino) {
    if (path.resolve(origem) === path.resolve(destino)) return true;

    try {
        return fs.realpathSync(origem) === fs.realpathSync(destino);
    } catch (_) {
        return false;
    }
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

    if (mesmoArquivo(origem, destino)) {
        throw new Error('O destino do backup não pode ser o mesmo arquivo da origem.');
    }

    fs.mkdirSync(path.dirname(destino), { recursive: true });

    if (fs.existsSync(destino) && !opcoes.force) {
        throw new Error(`O arquivo de destino já existe: ${destino}. Use --force para sobrescrever.`);
    }

    const temporario = path.join(
        path.dirname(destino),
        `.${path.basename(destino)}.tmp-${process.pid}-${Date.now()}`
    );

    const banco = new Database(origem, { readonly: true });

    try {
        await banco.backup(temporario);
    } finally {
        banco.close();
    }

    try {
        if (fs.existsSync(destino)) {
            // Em POSIX, rename substitui atomicamente. Em sistemas que recusam,
            // remove o destino apenas depois de o backup estar pronto.
            try {
                fs.renameSync(temporario, destino);
            } catch (erro) {
                if (!['EEXIST', 'EPERM', 'EACCES'].includes(erro.code)) throw erro;
                fs.rmSync(destino, { force: true });
                fs.renameSync(temporario, destino);
            }
        } else {
            fs.renameSync(temporario, destino);
        }
    } catch (erro) {
        fs.rmSync(temporario, { force: true });
        throw erro;
    }

    console.log(destino);
}

main().catch(erro => {
    console.error(`Falha ao gerar backup: ${erro.message}`);
    process.exitCode = 1;
});
