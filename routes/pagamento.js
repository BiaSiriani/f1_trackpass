const express = require('express');
const QRCode = require('qrcode');

const { lerBanco, salvarBanco } = require('../services/database');
const { confirmarPagamento, cancelarPedido, pedidoExpirado } = require('../services/pedidos');
const { formatarPreco } = require('../config/ingressos');
const { autenticarUsuario, destinoPorPerfil } = require('../middlewares/auth');

const router = express.Router();

async function carregarPedidoDoUsuario(req) {
    const db = await lerBanco();
    const pedido = (db.pedidos || []).find(item =>
        String(item.usuario_id) === String(req.session.usuario.id) &&
        String(item.codigo) === String(req.params.codigo)
    );
    return { db, pedido };
}

router.get('/pagamento/:codigo', autenticarUsuario, async (req, res) => {
    try {
        if (req.session.usuario.tipo_perfil !== 'publico') {
            return res.redirect(destinoPorPerfil(req.session.usuario));
        }

        const { db, pedido } = await carregarPedidoDoUsuario(req);
        if (!pedido) {
            req.session.erro = 'Pedido não encontrado.';
            return res.redirect('/minha-conta');
        }

        let alterou = false;
        if (pedidoExpirado(pedido)) {
            pedido.status = 'expirado';
            alterou = true;
        }
        if (alterou) await salvarBanco(db);

        let qrCodeUrl = null;
        if (pedido.status === 'pendente' && pedido.pix_payload) {
            qrCodeUrl = await QRCode.toDataURL(pedido.pix_payload, {
                width: 280,
                margin: 1,
                color: { dark: '#15151e', light: '#ffffff' }
            });
        }

        res.render('pagamento', {
            usuarioSessao: req.session.usuario,
            pedido,
            qrCodeUrl,
            valorTotalFormatado: formatarPreco(pedido.valor_total_centavos || 0),
            valorUnitarioFormatado: formatarPreco(pedido.valor_unitario_centavos || 0)
        });
    } catch (err) {
        console.error('[Pagamento] Erro ao carregar pedido:', err);
        res.status(500).send('Não foi possível carregar o pagamento.');
    }
});

router.post('/pagamento/:codigo/pagar', autenticarUsuario, async (req, res) => {
    try {
        if (req.session.usuario.tipo_perfil !== 'publico') {
            return res.redirect(destinoPorPerfil(req.session.usuario));
        }

        const { db, pedido } = await carregarPedidoDoUsuario(req);
        if (!pedido) {
            req.session.erro = 'Pedido não encontrado.';
            return res.redirect('/minha-conta');
        }

        if (pedido.status === 'pago') {
            req.session.sucesso = 'Este pedido já foi pago. Seus ingressos estão disponíveis.';
            return res.redirect('/minha-conta');
        }

        const resultado = confirmarPagamento(db, pedido);
        await salvarBanco(db);

        if (!resultado.ok) {
            req.session.erro = resultado.motivo;
            return res.redirect('/pagamento/' + pedido.codigo);
        }

        req.session.sucesso = `Pagamento confirmado! Pedido ${pedido.codigo} liberado com ${pedido.quantidade} ingresso(s).`;
        return res.redirect('/minha-conta');
    } catch (err) {
        console.error('[Pagamento] Erro ao confirmar pagamento:', err);
        res.status(500).send('Não foi possível confirmar o pagamento.');
    }
});

router.post('/pagamento/:codigo/cancelar', autenticarUsuario, async (req, res) => {
    try {
        if (req.session.usuario.tipo_perfil !== 'publico') {
            return res.redirect(destinoPorPerfil(req.session.usuario));
        }

        const { db, pedido } = await carregarPedidoDoUsuario(req);
        if (!pedido) {
            req.session.erro = 'Pedido não encontrado.';
            return res.redirect('/minha-conta');
        }

        if (cancelarPedido(pedido)) {
            await salvarBanco(db);
            req.session.sucesso = 'Pedido cancelado.';
        } else {
            req.session.erro = 'Este pedido não pode mais ser cancelado.';
        }

        return res.redirect('/minha-conta');
    } catch (err) {
        console.error('[Pagamento] Erro ao cancelar pedido:', err);
        res.status(500).send('Não foi possível cancelar o pedido.');
    }
});

module.exports = router;
