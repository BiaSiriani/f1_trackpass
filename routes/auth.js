const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const {
    lerBanco,
    salvarBanco
} = require('../services/database');
const { SETORES, formatarPreco } = require('../config/ingressos');
const { carregarSitePublico } = require('../services/publico');
const { normalizarCpf, validarCpf } = require('../services/cpf');
const { criarPedido, LIMITE_POR_CPF } = require('../services/pedidos');
const { destinoPorPerfil } = require('../middlewares/auth');
const { criarLimitador } = require('../middlewares/rateLimit');

const router = express.Router();

function regenerarSessao(req) {
    return new Promise((resolve, reject) => {
        req.session.regenerate(err => (err ? reject(err) : resolve()));
    });
}

function destinoSeguro(destino) {
    const valor = String(destino || '').trim();
    if (!valor.startsWith('/') || valor.startsWith('//') || valor.includes('\\')) return null;
    return valor;
}

function renderLogin(res, { erro = null, destino = '', usuario = '', status } = {}) {
    const dados = { erro, destino, usuario };
    return status ? res.status(status).render('login', dados) : res.render('login', dados);
}

async function renderCompra(res, { erro = null, status = 200, form = {}, setorSelecionado = '' } = {}) {
    const dados = await carregarSitePublico();
    return res.status(status).render('comprar-ingresso', {
        ...dados,
        formatarPreco,
        erro,
        form,
        setorSelecionado
    });
}

function dadosFormulario(req) {
    return {
        nome: String(req.body.nome || ''),
        email: String(req.body.email || ''),
        setor: String(req.body.setor || ''),
        cpf: String(req.body.cpf || ''),
        quantidade: String(req.body.quantidade || '1'),
        termos: req.body.termos === 'on'
    };
}

const limitarLogin = criarLimitador({
    janelaMs: 15 * 60 * 1000,
    max: 10,
    view: 'login',
    mensagem: 'Muitas tentativas de login. Aguarde alguns minutos.'
});

const limitarCompra = criarLimitador({
    janelaMs: 60 * 60 * 1000,
    max: 5,
    mensagem: 'Muitas tentativas de cadastro a partir deste endereço.',
    aoLimitar: async (req, res, mensagem) => {
        const dados = await carregarSitePublico();
        const form = dadosFormulario(req);
        return res.status(429).render('comprar-ingresso', {
            ...dados,
            formatarPreco,
            erro: mensagem,
            form,
            setorSelecionado: form.setor
        });
    }
});

function paginaLogin(req, res) {
    const destino = destinoSeguro(req.query.returnTo || req.query.destino);
    if (req.session.usuario) {
        return res.redirect(destino || destinoPorPerfil(req.session.usuario));
    }
    return renderLogin(res, { destino: destino || '' });
}

router.get('/login', paginaLogin);
router.get('/entrar', paginaLogin);

async function processarLogin(req, res) {
    const destino = destinoSeguro(req.body.destino);

    try {
        const usuario = (req.body.usuario || '').trim();
        const senha = req.body.senha || '';

        if (!usuario || !senha) {
            return renderLogin(res, {
                status: 400,
                erro: 'Preencha usuário/e-mail e senha.',
                destino: destino || '',
                usuario
            });
        }

        const db = await lerBanco();
        const user = db.usuarios.find(u => u.usuario.toLowerCase() === usuario.toLowerCase());

        if (!user || user.ativo === false || !(await bcrypt.compare(senha, user.senha))) {
            return renderLogin(res, {
                status: 401,
                erro: 'Usuário/E-mail ou senha incorretos!',
                destino: destino || '',
                usuario
            });
        }

        if (req.registrarSucessoRateLimit) req.registrarSucessoRateLimit();

        // Regenera a sessão após autenticar para evitar session fixation.
        await regenerarSessao(req);

        req.session.usuario = {
            id: user.id,
            tipo_perfil: user.tipo_perfil,
            organizacao_id: user.organizacao_id || null,
            nome_exibicao: user.nome_exibicao
        };

        return res.redirect(destino || destinoPorPerfil(user));
    } catch (err) {
        console.error(err);
        return renderLogin(res, {
            status: 500,
            erro: 'Erro interno ao processar login.',
            destino: destino || ''
        });
    }
}

router.post('/login', limitarLogin, processarLogin);
router.post('/entrar', limitarLogin, processarLogin);

router.post('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/');
    });
});

router.get('/ingressos', async (req, res) => {
    try {
        return await renderCompra(res, {
            setorSelecionado: String(req.query.setor || '')
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Não foi possível carregar a página de ingressos.');
    }
});

router.get('/comprar-ingresso', (req, res) => {
    const setor = String(req.query.setor || '');
    return res.redirect('/ingressos' + (setor ? '?setor=' + encodeURIComponent(setor) : ''));
});

async function processarCompra(req, res) {
    const nome = (req.body.nome || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const senha = req.body.senha || '';
    const setorNome = (req.body.setor || '').trim();
    const cpf = normalizarCpf(req.body.cpf);
    const quantidade = Number.parseInt(req.body.quantidade, 10);
    const form = {
        nome,
        email,
        setor: setorNome,
        cpf: req.body.cpf || '',
        quantidade: String(req.body.quantidade || '1'),
        termos: req.body.termos === 'on'
    };

    try {
        const setor = SETORES.find(item => item.nome === setorNome);
        if (!setor) {
            return await renderCompra(res, {
                status: 400,
                erro: 'Selecione um setor de ingresso válido.',
                form,
                setorSelecionado: setorNome
            });
        }

        if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > LIMITE_POR_CPF) {
            return await renderCompra(res, {
                status: 400,
                erro: `Escolha entre 1 e ${LIMITE_POR_CPF} ingressos por compra.`,
                form,
                setorSelecionado: setorNome
            });
        }

        if (!validarCpf(cpf)) {
            return await renderCompra(res, {
                status: 400,
                erro: 'Informe um CPF válido.',
                form,
                setorSelecionado: setorNome
            });
        }

        if (req.body.termos !== 'on') {
            return await renderCompra(res, {
                status: 400,
                erro: 'É necessário aceitar as condições da compra para continuar.',
                form,
                setorSelecionado: setorNome
            });
        }

        const db = await lerBanco();
        db.pedidos = db.pedidos || [];

        const sessao = req.session.usuario;

        if (sessao && sessao.tipo_perfil !== 'publico') {
            return await renderCompra(res, {
                status: 403,
                erro: 'Saia da conta administrativa para comprar como espectador.',
                form,
                setorSelecionado: setorNome
            });
        }

        const compradorLogado = sessao && sessao.tipo_perfil === 'publico'
            ? db.usuarios.find(u => String(u.id) === String(sessao.id))
            : null;

        if (sessao && sessao.tipo_perfil === 'publico' && !compradorLogado) {
            return req.session.destroy(() => res.redirect('/entrar'));
        }

        let comprador = compradorLogado;
        let novoUsuario = null;

        if (!comprador) {
            const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

            if (!nome || !emailValido) {
                return await renderCompra(res, {
                    status: 400,
                    erro: 'Informe um nome válido e um e-mail correto.',
                    form,
                    setorSelecionado: setorNome
                });
            }

            if (senha.length < 8) {
                return await renderCompra(res, {
                    status: 400,
                    erro: 'A senha deve ter no mínimo 8 caracteres.',
                    form,
                    setorSelecionado: setorNome
                });
            }

            if (db.usuarios.some(u => u.usuario.toLowerCase() === email)) {
                return await renderCompra(res, {
                    status: 409,
                    erro: 'Este e-mail já possui cadastro. Entre na sua conta para comprar outro ingresso.',
                    form,
                    setorSelecionado: setorNome
                });
            }

            novoUsuario = {
                id: crypto.randomUUID(),
                usuario: email,
                senha: await bcrypt.hash(senha, 12),
                tipo_perfil: 'publico',
                nome_exibicao: nome,
                cpf,
                ativo: true
            };
            db.usuarios.push(novoUsuario);
            comprador = novoUsuario;
        }

        comprador.cpf = comprador.cpf || cpf;

        const agora = Date.now();
        const ingressosDoCpf = db.credenciados.filter(c =>
            c.funcao === 'Espectador' && normalizarCpf(c.cpf) === cpf
        ).length;

        const pendentesDoCpf = (db.pedidos || [])
            .filter(pedido =>
                pedido.status === 'pendente' &&
                (!pedido.expira_em || Date.parse(pedido.expira_em) > agora) &&
                normalizarCpf(pedido.cpf) === cpf
            )
            .reduce((total, pedido) => total + (Number(pedido.quantidade) || 0), 0);

        if (ingressosDoCpf + pendentesDoCpf + quantidade > LIMITE_POR_CPF) {
            return await renderCompra(res, {
                status: 409,
                erro: `Este CPF já possui ${ingressosDoCpf + pendentesDoCpf} ingresso(s) emitido(s) ou reservado(s). O limite é de ${LIMITE_POR_CPF} por CPF.`,
                form,
                setorSelecionado: setorNome
            });
        }

        const organizacaoPublico = db.organizacoes.find(o => o.tipo === 'Publico');
        if (!organizacaoPublico) {
            console.error('Organização do tipo "Publico" não encontrada no banco de dados.');
            return await renderCompra(res, {
                status: 500,
                erro: 'Cadastro de ingressos indisponível no momento.',
                form,
                setorSelecionado: setorNome
            });
        }

        const gpAtivo = (db.circuitos || []).find(c => c.ativo) || null;
        const pedido = criarPedido(db, {
            usuario: comprador,
            setor,
            quantidade,
            cpf,
            gpAtivo
        });

        await salvarBanco(db);

        if (req.registrarSucessoRateLimit) req.registrarSucessoRateLimit();

        if (novoUsuario) {
            await regenerarSessao(req);
            req.session.usuario = {
                id: novoUsuario.id,
                tipo_perfil: 'publico',
                organizacao_id: null,
                nome_exibicao: novoUsuario.nome_exibicao
            };
        }

        req.session.sucesso = `Pedido ${pedido.codigo} criado! Pague com Pix para liberar seus ingressos.`;
        return res.redirect('/pagamento/' + pedido.codigo);
    } catch (err) {
        console.error(err);
        return await renderCompra(res, {
            status: 500,
            erro: 'Erro interno ao processar a compra.',
            form,
            setorSelecionado: setorNome
        });
    }
}

router.post('/ingressos', limitarCompra, processarCompra);
router.post('/comprar-ingresso', limitarCompra, processarCompra);

module.exports = router;
