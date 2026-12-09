const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const Database = require('better-sqlite3');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'backup.js');

function hashArquivo(caminho) {
    return crypto.createHash('sha256').update(fs.readFileSync(caminho)).digest('hex');
}

function criarPasta() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'f1-backup-'));
}

function criarBanco(caminho, { wal = false } = {}) {
    const banco = new Database(caminho);
    if (wal) banco.pragma('journal_mode = WAL');
    banco.exec('CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, usuario TEXT NOT NULL)');
    banco.prepare('INSERT OR REPLACE INTO usuarios (id, usuario) VALUES (?, ?)').run('1', 'teste-backup');
    return banco;
}

function executar(args, { sqlite, cwd, legacy } = {}) {
    return execFileSync(process.execPath, [SCRIPT, ...args], {
        cwd,
        env: {
            ...process.env,
            SQLITE_PATH: sqlite,
            DB_PATH: legacy || path.join(path.dirname(sqlite), 'legacy-inexistente.json')
        },
        encoding: 'utf8'
    });
}

function abrirBackup(caminho) {
    const copia = new Database(caminho, { readonly: true });
    const integridade = copia.prepare('PRAGMA integrity_check').get().integrity_check;
    const linha = copia.prepare('SELECT usuario FROM usuarios').get();
    copia.close();
    return { integridade, linha };
}

test('backup gera copia integra sem alterar o banco original', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'origem.sqlite');
    const destino = path.join(pasta, 'backup.sqlite');

    try {
        const banco = criarBanco(origem);
        banco.close();

        const hashAntes = hashArquivo(origem);
        const saida = executar(['--out', destino], { sqlite: origem });

        assert.ok(saida.includes(destino));
        assert.ok(fs.existsSync(destino));

        const { integridade, linha } = abrirBackup(destino);
        assert.equal(integridade, 'ok');
        assert.equal(linha.usuario, 'teste-backup');

        assert.ok(fs.existsSync(origem));
        assert.equal(hashArquivo(origem), hashAntes);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('backup le WAL com escrita ainda aberta', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'origem-wal.sqlite');
    const destino = path.join(pasta, 'backup-wal.sqlite');

    try {
        const banco = criarBanco(origem, { wal: true });
        banco.prepare('INSERT INTO usuarios (id, usuario) VALUES (?, ?)').run('2', 'linha-wal');

        // A conexão permanece aberta: o backup precisa enxergar o WAL.
        executar(['--out', destino], { sqlite: origem });

        const { integridade, linha } = abrirBackup(destino);
        assert.equal(integridade, 'ok');
        assert.equal(linha.usuario, 'teste-backup');

        const copia = new Database(destino, { readonly: true });
        const linhas = copia.prepare('SELECT usuario FROM usuarios ORDER BY id').all();
        copia.close();
        assert.deepEqual(linhas.map(item => item.usuario), ['teste-backup', 'linha-wal']);

        banco.close();
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('recusa sobrescrever backup existente sem --force', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'origem.sqlite');
    const destino = path.join(pasta, 'backup.sqlite');

    try {
        const banco = criarBanco(origem);
        banco.close();
        fs.writeFileSync(destino, 'conteudo antigo');

        assert.throws(() => executar(['--out', destino], { sqlite: origem }), /já existe/);
        assert.equal(fs.readFileSync(destino, 'utf8'), 'conteudo antigo');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('--force sobrescreve backup existente de forma integra', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'origem.sqlite');
    const destino = path.join(pasta, 'backup.sqlite');

    try {
        const banco = criarBanco(origem);
        banco.close();
        fs.writeFileSync(destino, 'conteudo antigo');

        executar(['--out', destino, '--force'], { sqlite: origem });

        const { integridade, linha } = abrirBackup(destino);
        assert.equal(integridade, 'ok');
        assert.equal(linha.usuario, 'teste-backup');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('--force com destino igual a origem nao apaga o banco', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'origem.sqlite');

    try {
        const banco = criarBanco(origem);
        banco.close();
        const antes = hashArquivo(origem);

        assert.throws(() => executar(['--out', origem, '--force'], { sqlite: origem }), /mesmo arquivo|origem/i);

        assert.ok(fs.existsSync(origem), 'o banco de origem deve sobreviver');
        assert.equal(hashArquivo(origem), antes);
        assert.equal(abrirBackup(origem).integridade, 'ok');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('origem inexistente falha sem criar destino', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'nao-existe.sqlite');
    const destino = path.join(pasta, 'backup.sqlite');

    try {
        assert.throws(() => executar(['--out', destino], { sqlite: origem }), /não encontrado/);
        assert.ok(!fs.existsSync(destino));
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('--out sem valor falha em vez de escolher outro caminho', () => {
    const pasta = criarPasta();
    const origem = path.join(pasta, 'origem.sqlite');

    try {
        const banco = criarBanco(origem);
        banco.close();

        assert.throws(() => executar(['--out'], { sqlite: origem, cwd: pasta }), /--out/);
        assert.deepEqual(fs.readdirSync(pasta).sort(), ['origem.sqlite']);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
