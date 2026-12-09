const express = require('express');
const QRCode = require('qrcode');

const { lerBanco } = require('../services/database');
const { gerarPayloadQr } = require('../services/qr');
const { carregarSitePublico } = require('../services/publico');
const { formatarPreco } = require('../config/ingressos');
const { autenticarUsuario, destinoPorPerfil } = require('../middlewares/auth');

const router = express.Router();

router.get('/', async (req, res) => {
    try {
        const dados = await carregarSitePublico();
        res.render('site/home', {
            ...dados,
            usuarioSessao: req.session.usuario || null
        });
    } catch (err) {
        console.error('[Site] Erro ao carregar a página inicial:', err);
        res.status(500).send('Não foi possível carregar a página inicial.');
    }
});

router.get('/minha-conta', autenticarUsuario, async (req, res) => {
    try {
        if (req.session.usuario.tipo_perfil !== 'publico') {
            return res.redirect(destinoPorPerfil(req.session.usuario));
        }

        const db = await lerBanco();
        const usuarioLogado = db.usuarios.find(u => String(u.id) === String(req.session.usuario.id));
        if (!usuarioLogado) {
            return req.session.destroy(() => res.redirect('/entrar'));
        }

        const organizacoes = db.organizacoes || [];
        const busca = String(req.query.busca || '').trim();
        const filtroOrg = String(req.query.org || '').trim();

        let credenciados = (db.credenciados || [])
            .filter(c => String(c.funcao || '').toLowerCase().includes('piloto'))
            .map(c => {
                const org = organizacoes.find(o => String(o.id) === String(c.organizacao_id));
                return { ...c, org_nome: org ? org.nome : 'Sem equipe', org_tipo: org ? org.tipo : '' };
            });

        if (filtroOrg) {
            credenciados = credenciados.filter(c => String(c.organizacao_id) === filtroOrg);
        }
        if (busca) {
            const termo = busca.toLowerCase();
            credenciados = credenciados.filter(c =>
                String(c.nome_completo || '').toLowerCase().includes(termo) ||
                String(c.funcao || '').toLowerCase().includes(termo) ||
                String(c.org_nome || '').toLowerCase().includes(termo)
            );
        }

        const usuarioId = String(usuarioLogado.id);
        const pedidos = (db.pedidos || []).filter(pedido => String(pedido.usuario_id) === usuarioId);
        const pedidosPorId = Object.fromEntries(pedidos.map(pedido => [String(pedido.id), pedido]));

        let tickets = (db.credenciados || []).filter(ticket =>
            String(ticket.usuario_id) === usuarioId ||
            (usuarioLogado.codigo_ingresso && ticket.documento === usuarioLogado.codigo_ingresso)
        );

        tickets = tickets.slice().sort((a, b) => {
            const pedidoA = pedidosPorId[String(a.pedido_id)];
            const pedidoB = pedidosPorId[String(b.pedido_id)];
            const dataA = pedidoA ? pedidoA.criado_em : '';
            const dataB = pedidoB ? pedidoB.criado_em : '';
            return String(dataB).localeCompare(String(dataA)) || String(a.documento).localeCompare(String(b.documento));
        });

        const ingressos = await Promise.all(tickets.map(async ticket => {
            const pedido = pedidosPorId[String(ticket.pedido_id)] || null;
            const valorCentavos = ticket.valor_centavos || (pedido ? pedido.valor_unitario_centavos : null);
            const qrCodeUrl = await QRCode.toDataURL(gerarPayloadQr(ticket.documento) || ticket.documento, {
                width: 180,
                margin: 1,
                color: { dark: '#15151e', light: '#ffffff' }
            });

            return {
                ...ticket,
                qrCodeUrl,
                setor_nome: ticket.zona,
                portador_nome: ticket.portador_nome || ticket.nome_completo,
                pedido_codigo: pedido ? pedido.codigo : null,
                pedido_criado_em: pedido ? pedido.criado_em : null,
                valor_formatado: valorCentavos ? formatarPreco(valorCentavos) : null
            };
        }));

        const pedidosFormatados = pedidos
            .slice()
            .sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || '')))
            .map(pedido => {
                const expirado = pedido.status === 'pendente' && pedido.expira_em && Date.parse(pedido.expira_em) < Date.now();
                const statusExibicao = expirado ? 'expirado' : (pedido.status === 'confirmado' ? 'pago' : pedido.status);
                const statusClasse = statusExibicao === 'pago' ? 'aprovada' : statusExibicao === 'pendente' ? 'pendente' : 'rejeitada';
                const statusLabel = statusExibicao === 'pago'
                    ? 'PAGO'
                    : statusExibicao === 'pendente'
                        ? 'AGUARDANDO PIX'
                        : statusExibicao === 'expirado'
                            ? 'EXPIRADO'
                            : 'CANCELADO';

                return {
                    ...pedido,
                    statusExibicao,
                    statusClasse,
                    statusLabel,
                    podePagar: statusExibicao === 'pendente',
                    valor_total_formatado: formatarPreco(pedido.valor_total_centavos || 0)
                };
            });

        res.render('publico', {
            usuarioSessao: req.session.usuario,
            usuarioLogado,
            credenciados,
            organizacoes,
            busca,
            filtroOrg,
            perfil: 'publico',
            ingressos,
            pedidos: pedidosFormatados
        });
    } catch (err) {
        console.error('[Site] Erro ao carregar a minha conta:', err);
        res.status(500).send('Não foi possível carregar a sua conta.');
    }
});

module.exports = router;
