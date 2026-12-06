require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');

const { iniciarServidor } = require('./helpers/servidor');
const { criarCliente } = require('./helpers/cliente');
const { resetarBanco, consultarBanco } = require('./helpers/banco');
const { SETORES } = require('../config/ingressos');
const { gerarPayloadQr, verificarPayloadQr } = require('../services/qr');

const SENHA = 'senha-teste-123';
const CPF_A = '52998224725';
const CPF_B = '11144477735';
const SETOR = SETORES[0].nome;

let servidor;
let proximoIp = 1;

function novoCliente() {
    proximoIp += 1;
    return criarCliente(servidor.baseUrl, { ip: `10.2.0.${proximoIp}` });
}

async function comprar(cliente, dados = {}) {
    const token = await cliente.csrf('/ingressos');
    return cliente.postForm('/ingressos', {
        nome: 'Comprador Teste',
        email: `comprador-${proximoIp}@teste.local`,
        senha: SENHA,
        setor: SETOR,
        cpf: CPF_A,
        quantidade: '1',
        termos: 'on',
        _csrf: token,
        ...dados
    });
}

async function pagar(cliente, codigo) {
    const pagina = await cliente.get(`/pagamento/${codigo}`);
    assert.equal(pagina.status, 200);
    const token = pagina.text.match(/name="_csrf" value="([^"]+)"/)[1];
    return cliente.postForm(`/pagamento/${codigo}/pagar`, { _csrf: token });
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

test('GET /ingressos lista os setores e o GP ativo', async () => {
    const cliente = novoCliente();
    const resposta = await cliente.get('/ingressos');

    assert.equal(resposta.status, 200);
    assert.match(resposta.text, /Autódromo de Teste/);
    for (const setor of SETORES) {
        assert.match(resposta.text, new RegExp(setor.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
});

test('compra valida cria pedido pendente e redireciona para o pagamento', async () => {
    const cliente = novoCliente();
    const resposta = await comprar(cliente);

    assert.equal(resposta.status, 302);
    assert.match(resposta.location, /^\/pagamento\/PED-/);

    const pedido = consultarBanco().pedidos.find(p => `/pagamento/${p.codigo}` === resposta.location);
    assert.ok(pedido);
    assert.equal(pedido.status, 'pendente');
    assert.equal(pedido.quantidade, 1);
    assert.equal(pedido.valor_total_centavos, SETORES[0].precoCentavos);
});

test('CPF invalido e rejeitado', async () => {
    const cliente = novoCliente();
    const resposta = await comprar(cliente, { cpf: '123.456.789-00' });

    assert.equal(resposta.status, 400);
    assert.match(resposta.text, /CPF válido/);
});

test('setor invalido e rejeitado', async () => {
    const cliente = novoCliente();
    const resposta = await comprar(cliente, { setor: 'Setor Inexistente' });

    assert.equal(resposta.status, 400);
    assert.match(resposta.text, /setor de ingresso válido/);
});

test('quantidade acima de 4 e rejeitada', async () => {
    const cliente = novoCliente();
    const resposta = await comprar(cliente, { quantidade: '5' });

    assert.equal(resposta.status, 400);
    assert.match(resposta.text, /entre 1 e 4/);
});

test('termos nao aceitos sao rejeitados', async () => {
    const cliente = novoCliente();
    const resposta = await comprar(cliente, { termos: '' });

    assert.equal(resposta.status, 400);
    assert.match(resposta.text, /aceitar as condições/);
});

test('pagamento simulado confirma o pedido e emite QR verificavel', async () => {
    const cliente = novoCliente();
    const compra = await comprar(cliente, { cpf: CPF_B });
    const codigo = compra.location.split('/').pop();

    const resposta = await pagar(cliente, codigo);
    assert.equal(resposta.status, 302);
    assert.equal(resposta.location, '/minha-conta');

    const banco = consultarBanco();
    const pedido = banco.pedidos.find(p => p.codigo === codigo);
    assert.equal(pedido.status, 'pago');

    const ingressos = banco.credenciados.filter(c => c.pedido_id === pedido.id && c.funcao === 'Espectador');
    assert.equal(ingressos.length, 1);

    const documento = ingressos[0].documento;
    assert.equal(verificarPayloadQr(gerarPayloadQr(documento)), documento);

    const conta = await cliente.get('/minha-conta');
    assert.equal(conta.status, 200);
    assert.match(conta.text, new RegExp(documento));
});

test('pagamento repetido nao duplica ingressos', async () => {
    const cliente = novoCliente();
    const compra = await comprar(cliente);
    const codigo = compra.location.split('/').pop();

    await pagar(cliente, codigo);
    const segunda = await pagar(cliente, codigo);

    assert.equal(segunda.status, 302);
    assert.equal(segunda.location, '/minha-conta');

    const banco = consultarBanco();
    const pedido = banco.pedidos.find(p => p.codigo === codigo);
    const ingressos = banco.credenciados.filter(c => c.pedido_id === pedido.id && c.funcao === 'Espectador');
    assert.equal(ingressos.length, 1);
});
