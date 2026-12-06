const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const ambiente = require('./helpers/ambiente');
const { semearBanco, consultarBanco } = require('./helpers/banco');
const { iniciarServidor } = require('./helpers/servidor');
const { criarCliente } = require('./helpers/cliente');
const { SQLITE_PATH } = require('../services/database');

let servidor;

test.before(async () => {
    semearBanco();
    servidor = await iniciarServidor();
});

test.after(async () => {
    if (servidor) await servidor.encerrar();
    ambiente.limparArquivos();
});

test('ambiente de teste aponta para arquivos temporarios', () => {
    assert.ok(ambiente.sqlitePath.startsWith(os.tmpdir()));
    assert.ok(ambiente.legacyPath.startsWith(os.tmpdir()));
    assert.ok(!ambiente.sqlitePath.includes('data/f1-trackpass.sqlite'));

    // Prova que a camada de banco abriu exatamente o arquivo temporário,
    // e não o banco real por engano.
    assert.equal(path.resolve(SQLITE_PATH), path.resolve(ambiente.sqlitePath));
    assert.notEqual(path.resolve(SQLITE_PATH), path.resolve('data/f1-trackpass.sqlite'));
});

test('fixture cria organizacoes, usuarios, circuito e conteudo publicado', () => {
    const banco = consultarBanco();

    assert.equal(banco.organizacoes.length, 4);
    assert.equal(banco.usuarios.length, 5);
    assert.equal(banco.circuitos.filter(circuito => circuito.ativo).length, 1);
    assert.equal(banco.noticias.filter(noticia => noticia.publicada).length, 1);
    assert.equal(banco.agenda_imprensa.filter(evento => evento.publicada).length, 1);
    assert.ok(banco.credenciados.some(c => c.nome_completo === 'Piloto Alfa'));
    assert.ok(banco.credenciados.some(c => c.nome_completo === 'Piloto Beta'));
});

test('cliente extrai CSRF e acessa a home com o GP da fixture', async () => {
    const cliente = criarCliente(servidor.baseUrl, { ip: '10.0.0.10' });
    const token = await cliente.csrf('/entrar');

    assert.match(token, /^[a-f0-9]{48}$/);

    const home = await cliente.get('/');
    assert.equal(home.status, 200);
    assert.match(home.text, /Autódromo de Teste/);
});
