require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');

const { iniciarServidor } = require('./helpers/servidor');
const { criarCliente } = require('./helpers/cliente');
const { resetarBanco } = require('./helpers/banco');

const SENHA = 'senha-teste-123';
let servidor;
let proximoIp = 1;

function novoCliente(ip) {
    proximoIp += 1;
    return criarCliente(servidor.baseUrl, { ip: ip || `10.3.0.${proximoIp}` });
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

test('POST sem token CSRF nao autentica', async () => {
    const cliente = novoCliente();
    const resposta = await cliente.postForm('/entrar', { usuario: 'admin', senha: SENHA });

    assert.equal(resposta.status, 302);

    const painel = await cliente.get('/admin/dashboard');
    assert.equal(painel.status, 302);
    assert.equal(painel.location, '/login');
});

test('POST com token CSRF invalido nao autentica', async () => {
    const cliente = novoCliente();
    await cliente.csrf('/entrar');
    const resposta = await cliente.postForm('/entrar', {
        usuario: 'admin',
        senha: SENHA,
        _csrf: '0'.repeat(48)
    });

    assert.equal(resposta.status, 302);

    const painel = await cliente.get('/admin/dashboard');
    assert.equal(painel.status, 302);
    assert.equal(painel.location, '/login');
});

test('login bem-sucedido regenera o cookie de sessao', async () => {
    const cliente = novoCliente();
    await cliente.csrf('/entrar');
    const cookieAntes = cliente.cookies.get('connect.sid');

    const resposta = await entrar(cliente, 'admin');
    assert.equal(resposta.status, 302);

    const cookieDepois = cliente.cookies.get('connect.sid');
    assert.ok(cookieAntes);
    assert.ok(cookieDepois);
    assert.notEqual(cookieDepois, cookieAntes);
});

test('logout invalida a sessao no servidor', async () => {
    const cliente = novoCliente();
    await entrar(cliente, 'admin');

    const painel = await cliente.get('/admin/dashboard');
    const token = painel.text.match(/name="_csrf" value="([^"]+)"/)[1];
    const saida = await cliente.postForm('/logout', { _csrf: token });
    assert.equal(saida.status, 302);

    const depois = await cliente.get('/admin/dashboard');
    assert.equal(depois.status, 302);
    assert.equal(depois.location, '/login');
});

test('11a tentativa de login com falha retorna 429', async () => {
    const cliente = novoCliente('10.3.0.250');
    const token = await cliente.csrf('/entrar');

    for (let tentativa = 1; tentativa <= 10; tentativa += 1) {
        const resposta = await cliente.postForm('/entrar', {
            usuario: 'admin',
            senha: 'senha-errada',
            _csrf: token
        });
        assert.equal(resposta.status, 401, `tentativa ${tentativa} deveria ser 401`);
    }

    const bloqueada = await cliente.postForm('/entrar', {
        usuario: 'admin',
        senha: 'senha-errada',
        _csrf: token
    });

    assert.equal(bloqueada.status, 429);
});

test('rota inexistente retorna 404', async () => {
    const cliente = novoCliente();
    const resposta = await cliente.get('/rota-que-nao-existe');

    assert.equal(resposta.status, 404);
});
