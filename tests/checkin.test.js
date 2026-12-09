require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');

const { iniciarServidor } = require('./helpers/servidor');
const { criarCliente } = require('./helpers/cliente');
const { resetarBanco, consultarBanco } = require('./helpers/banco');
const { salvarBanco } = require('../services/database');
const { gerarPayloadQr } = require('../services/qr');

const SENHA = 'senha-teste-123';

let servidor;
let proximoIp = 20;

function novoCliente() {
    proximoIp += 1;
    return criarCliente(servidor.baseUrl, { ip: `10.3.0.${proximoIp}` });
}

async function autenticarAdmin(cliente) {
    const tokenLogin = await cliente.csrf('/login');
    const login = await cliente.postForm('/login', {
        usuario: 'admin',
        senha: SENHA,
        _csrf: tokenLogin
    });
    assert.equal(login.status, 302);

    const pagina = await cliente.get('/admin/checkin');
    assert.equal(pagina.status, 200);
    const token = pagina.text.match(/data-csrf="([^"]+)"/);
    assert.ok(token, 'A página de check-in deve disponibilizar o token CSRF.');
    return token[1];
}

async function validar(cliente, token, codigo) {
    const resposta = await cliente.postForm('/admin/checkin/validar', {
        codigo,
        _csrf: token
    });
    assert.equal(resposta.status, 200);
    return JSON.parse(resposta.text);
}

function adicionarIngresso(documento, extras = {}) {
    const db = consultarBanco();
    db.credenciados.push({
        id: `cred-${documento}`,
        nome_completo: 'Espectador Teste',
        documento,
        funcao: 'Espectador',
        organizacao_id: 'org-publico',
        zona: 'Arquibancada',
        ...extras
    });
    salvarBanco(db);
}

test.before(async () => {
    servidor = await iniciarServidor();
});

test.after(async () => {
    if (servidor) await servidor.encerrar();
});

test.beforeEach(() => {
    resetarBanco();
});

test('check-in aceita o código de acesso TKT digitado manualmente', async () => {
    adicionarIngresso('TKT-1234');
    const cliente = novoCliente();
    const token = await autenticarAdmin(cliente);

    const resultado = await validar(cliente, token, 'TKT-1234');

    assert.equal(resultado.status, 'valido');
    assert.equal(resultado.credenciado.documento, 'TKT-1234');
    assert.ok(resultado.checkin_em);
    assert.equal(consultarBanco().credenciados.find(c => c.documento === 'TKT-1234').checkin_por, 'Admin Teste');
});

test('check-in aceita código TKT digitado sem diferenciar maiúsculas e minúsculas', async () => {
    adicionarIngresso('TKT-1234');
    const cliente = novoCliente();
    const token = await autenticarAdmin(cliente);

    const resultado = await validar(cliente, token, 'tkt-1234');

    assert.equal(resultado.status, 'valido');
});

test('check-in informa quando um código TKT não existe', async () => {
    const cliente = novoCliente();
    const token = await autenticarAdmin(cliente);

    const resultado = await validar(cliente, token, 'TKT-9999');

    assert.equal(resultado.status, 'nao_encontrado');
    assert.match(resultado.mensagem, /não localizado/);
});

test('check-in impede reutilizar um ingresso já validado', async () => {
    adicionarIngresso('TKT-1234', { checkin_em: '2026-12-01T10:00:00.000Z' });
    const cliente = novoCliente();
    const token = await autenticarAdmin(cliente);

    const resultado = await validar(cliente, token, 'TKT-1234');

    assert.equal(resultado.status, 'ja_utilizado');
    assert.equal(resultado.checkin_em, '2026-12-01T10:00:00.000Z');
});

test('check-in continua aceitando QR Code completo e assinado', async () => {
    const cliente = novoCliente();
    const token = await autenticarAdmin(cliente);

    const resultado = await validar(cliente, token, gerarPayloadQr('PASS-ALFA'));

    assert.equal(resultado.status, 'valido');
    assert.equal(resultado.credenciado.documento, 'PASS-ALFA');
});

test('check-in rejeita QR Code com assinatura inválida', async () => {
    const cliente = novoCliente();
    const token = await autenticarAdmin(cliente);

    const resultado = await validar(cliente, token, 'TP1.PASS-ALFA.assinatura-invalida');

    assert.equal(resultado.status, 'invalido');
});
