const crypto = require('crypto');
const { gerarCodigoIngressoUnico, gerarCodigoPedidoUnico } = require('./database');
const { gerarPayloadPix } = require('./pix');
const { normalizarCpf } = require('./cpf');
const PIX = require('../config/pix');

const LIMITE_POR_CPF = 4;

function pedidoExpirado(pedido) {
    if (!pedido || pedido.status !== 'pendente' || !pedido.expira_em) return false;
    const expira = Date.parse(pedido.expira_em);
    return Number.isFinite(expira) && expira < Date.now();
}

function criarPedido(db, { usuario, setor, quantidade, cpf, gpAtivo }) {
    db.pedidos = db.pedidos || [];
    db.auditoria = db.auditoria || [];

    const agora = new Date();
    const expiraEm = new Date(agora.getTime() + PIX.expiracaoMinutos * 60 * 1000);

    const pedido = {
        id: crypto.randomUUID(),
        codigo: gerarCodigoPedidoUnico(db),
        usuario_id: usuario.id,
        circuito_id: gpAtivo ? gpAtivo.id : null,
        circuito_nome: gpAtivo ? gpAtivo.nome : 'Grande Prêmio F1',
        setor_id: setor.id,
        setor_nome: setor.nome,
        quantidade,
        valor_unitario_centavos: setor.precoCentavos,
        valor_total_centavos: setor.precoCentavos * quantidade,
        status: 'pendente',
        comprador_nome: usuario.nome_exibicao,
        comprador_email: usuario.usuario,
        cpf,
        criado_em: agora.toISOString(),
        expira_em: expiraEm.toISOString(),
        pago_em: null
    };

    pedido.pix_payload = gerarPayloadPix({
        chave: PIX.chave,
        nome: PIX.nome,
        cidade: PIX.cidade,
        valorCentavos: pedido.valor_total_centavos,
        txid: pedido.codigo
    });

    db.pedidos.push(pedido);

    db.auditoria.unshift({
        id: crypto.randomUUID(),
        usuario_id: usuario.id,
        usuario: usuario.nome_exibicao,
        acao: 'pedido criado',
        detalhes: `${quantidade}x ${setor.nome} · ${pedido.codigo}`,
        criado_em: agora.toISOString()
    });
    db.auditoria = db.auditoria.slice(0, 500);

    return pedido;
}

function confirmarPagamento(db, pedido) {
    if (!pedido || pedido.status !== 'pendente') {
        return { ok: false, motivo: 'Este pedido não está aguardando pagamento.' };
    }

    if (pedidoExpirado(pedido)) {
        pedido.status = 'expirado';
        return { ok: false, motivo: 'O prazo do Pix expirou. Faça uma nova compra.', expirado: true };
    }

    const usuario = (db.usuarios || []).find(u => String(u.id) === String(pedido.usuario_id));
    if (!usuario) {
        return { ok: false, motivo: 'Comprador não encontrado.' };
    }

    const organizacaoPublico = (db.organizacoes || []).find(o => o.tipo === 'Publico');
    if (!organizacaoPublico) {
        return { ok: false, motivo: 'Organização pública não configurada.' };
    }

    const cpf = normalizarCpf(pedido.cpf);
    const ingressosDoCpf = (db.credenciados || []).filter(credencial =>
        credencial.funcao === 'Espectador' && normalizarCpf(credencial.cpf) === cpf
    ).length;

    if (ingressosDoCpf + Number(pedido.quantidade) > LIMITE_POR_CPF) {
        return { ok: false, motivo: `O limite de ${LIMITE_POR_CPF} ingressos por CPF foi excedido por outros pedidos.` };
    }

    const codigos = [];
    for (let indice = 0; indice < Number(pedido.quantidade); indice += 1) {
        const codigo = gerarCodigoIngressoUnico(db);
        codigos.push(codigo);

        (db.credenciados = db.credenciados || []).push({
            id: crypto.randomUUID(),
            nome_completo: usuario.nome_exibicao,
            documento: codigo,
            funcao: 'Espectador',
            organizacao_id: organizacaoPublico.id,
            zona: pedido.setor_nome,
            setor_id: pedido.setor_id,
            valor_centavos: pedido.valor_unitario_centavos,
            pedido_id: pedido.id,
            usuario_id: usuario.id,
            cpf,
            portador_nome: usuario.nome_exibicao
        });
    }

    usuario.cpf = usuario.cpf || cpf;
    usuario.codigo_ingresso = usuario.codigo_ingresso || codigos[0];
    usuario.setor = usuario.setor || pedido.setor_nome;
    usuario.setor_id = usuario.setor_id || pedido.setor_id;
    usuario.valor_centavos = usuario.valor_centavos || pedido.valor_unitario_centavos;

    pedido.status = 'pago';
    pedido.pago_em = new Date().toISOString();

    db.auditoria = db.auditoria || [];
    db.auditoria.unshift({
        id: crypto.randomUUID(),
        usuario_id: usuario.id,
        usuario: usuario.nome_exibicao,
        acao: 'pagamento confirmado',
        detalhes: `${pedido.quantidade}x ${pedido.setor_nome} · ${pedido.codigo}`,
        criado_em: pedido.pago_em
    });
    db.auditoria = db.auditoria.slice(0, 500);

    return { ok: true, pedido, codigos };
}

function cancelarPedido(pedido) {
    if (!pedido || pedido.status !== 'pendente') return false;
    pedido.status = 'cancelado';
    return true;
}

module.exports = {
    LIMITE_POR_CPF,
    criarPedido,
    confirmarPagamento,
    cancelarPedido,
    pedidoExpirado
};
