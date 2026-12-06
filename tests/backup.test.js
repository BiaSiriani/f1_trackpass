const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const Database = require('better-sqlite3');

function hashArquivo(caminho) {
    return crypto.createHash('sha256').update(fs.readFileSync(caminho)).digest('hex');
}

test('backup gera copia integra sem alterar o banco original', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'f1-backup-'));
    const origem = path.join(pasta, 'origem.sqlite');
    const destino = path.join(pasta, 'backup.sqlite');
    const legacy = path.join(pasta, 'legacy-inexistente.json');

    try {
        const banco = new Database(origem);
        banco.exec('CREATE TABLE usuarios (id TEXT PRIMARY KEY, usuario TEXT NOT NULL)');
        banco.prepare('INSERT INTO usuarios (id, usuario) VALUES (?, ?)').run('1', 'teste-backup');
        banco.close();

        const hashAntes = hashArquivo(origem);

        const saida = execFileSync(process.execPath, [
            path.join(__dirname, '..', 'scripts', 'backup.js'),
            '--out', destino
        ], {
            env: { ...process.env, SQLITE_PATH: origem, DB_PATH: legacy },
            encoding: 'utf8'
        });

        assert.ok(saida.includes(destino), 'o script deve informar o caminho do backup');
        assert.ok(fs.existsSync(destino), 'o arquivo de backup deve existir');

        const copia = new Database(destino, { readonly: true });
        assert.equal(copia.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
        assert.equal(copia.prepare('SELECT usuario FROM usuarios').get().usuario, 'teste-backup');
        copia.close();

        assert.ok(fs.existsSync(origem), 'o banco original deve continuar existindo');
        assert.equal(hashArquivo(origem), hashAntes, 'o banco original nao pode ser alterado');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
