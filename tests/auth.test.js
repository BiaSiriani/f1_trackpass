require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');

const { iniciarServidor } = require('./helpers/servidor');
const { criarCliente } = require('./helpers/cliente');
const { resetarBanco, consultarBanco } = require('./helpers/banco');
const { salvarBanco } = require('../services/database');

const SENHA = 'senha-teste-123';
let servidor;
let proximoIp = 1;

function novoCliente() {
    proximoIp += 1;
    return criarCliente(servidor.baseUrl, { ip: `10.1.0.${proximoIp}` });
}

async function entrar(cliente, usuario, senha = SENHA) {
    const token = await cliente.csrf('/entrar');
    return cliente.postForm('/entrar', { usuario, senha, _csrf: token });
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

test('login invalido retorna 401 e nao cria sessao', async () => {
    const cliente = novoCliente();
    const resposta = await entrar(cliente, 'admin', 'senha-errada');

    assert.equal(resposta.status, 401);

    const painel = await cliente.get('/admin/dashboard');
    assert.equal(painel.status, 302);
    assert.equal(painel.location, '/login');
});

test('login do admin redireciona para /admin/dashboard', async () => {
    const cliente = novoCliente();
    const resposta = await entrar(cliente, 'admin');

    assert.equal(resposta.status, 302);
    assert.equal(resposta.location, '/admin/dashboard');

    const painel = await cliente.get('/admin/dashboard');
    assert.equal(painel.status, 200);
    assert.match(painel.text, /Dashboard/);
});

test('anonimo em /admin/dashboard e redirecionado para /login', async () => {
    const cliente = novoCliente();
    const resposta = await cliente.get('/admin/dashboard');

    assert.equal(resposta.status, 302);
    assert.equal(resposta.location, '/login');
});

test('equipe nao acessa /admin/dashboard', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'alfa');

    const resposta = await cliente.get('/admin/dashboard');
    assert.equal(resposta.status, 302);
    assert.equal(resposta.location, '/');
});

test('publico nao acessa /painel', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'publico');

    const resposta = await cliente.get('/painel');
    assert.equal(resposta.status, 302);
    assert.equal(resposta.location, '/minha-conta');
});

test('equipe alfa ve apenas credenciais da propria organizacao', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'alfa');

    const painel = await cliente.get('/painel');
    assert.equal(painel.status, 200);
    assert.match(painel.text, /Piloto Alfa/);
    assert.doesNotMatch(painel.text, /Piloto Beta/);

    const equipe = await cliente.get('/equipe');
    assert.equal(equipe.status, 200);
    assert.match(equipe.text, /Piloto Alfa/);
    assert.doesNotMatch(equipe.text, /Piloto Beta/);
});

test('equipe beta ve apenas credenciais da propria organizacao', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'beta');

    const painel = await cliente.get('/painel');
    assert.equal(painel.status, 200);
    assert.match(painel.text, /Piloto Beta/);
    assert.doesNotMatch(painel.text, /Piloto Alfa/);
});

test('equipe nao acessa o portal da imprensa', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'alfa');

    const resposta = await cliente.get('/imprensa');
    assert.equal(resposta.status, 302);
    assert.equal(resposta.location, '/');
});

test('logout invalida a sessao', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'admin');

    const painel = await cliente.get('/admin/dashboard');
    assert.equal(painel.status, 200);

    const token = painel.text.match(/name="_csrf" value="([^"]+)"/)[1];
    const saida = await cliente.postForm('/logout', { _csrf: token });
    assert.equal(saida.status, 302);

    const depois = await cliente.get('/admin/dashboard');
    assert.equal(depois.status, 302);
    assert.equal(depois.location, '/login');
});

test('usuario inativo nao autentica', async () => {
    const banco = consultarBanco();
    const alfa = banco.usuarios.find(usuario => usuario.usuario === 'alfa');
    alfa.ativo = false;
    salvarBanco(banco);

    const cliente = novoCliente();
    const resposta = await entrar(cliente, 'alfa');

    assert.equal(resposta.status, 401);
});
