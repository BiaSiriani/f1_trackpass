const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { lerBanco, salvarBanco } = require('../services/database');
const { gerarPayloadQr } = require('../services/qr');
const { autenticarUsuario, somenteAdmin, destinoPorPerfil } = require('../middlewares/auth');
const { obterPainelEquipe } = require('../services/f1');
const {
    SETORES_INGRESSO_VALIDOS,
    ZONAS_CREDENCIAL_VALIDAS,
    PERMISSOES_ZONA_POR_TIPO
} = require('../config/regras');

const router = express.Router();

const TODAS_ZONAS_VALIDAS = [...new Set([...ZONAS_CREDENCIAL_VALIDAS, ...SETORES_INGRESSO_VALIDOS])];

function registrarAuditoria(db, req, acao, detalhes) {
    db.auditoria = db.auditoria || [];
    db.auditoria.unshift({ id: crypto.randomUUID(), usuario_id: req.session.usuario.id, usuario: req.session.usuario.nome_exibicao || 'Administrador', acao, detalhes: String(detalhes || '').slice(0, 500), criado_em: new Date().toISOString() });
    db.auditoria = db.auditoria.slice(0, 500);
}

// Renderiza o formulário de credencial dentro do shell administrativo (Race Control).
function renderFormularioCredencial(res, { pagina, titulo, organizacoes, zonas, credenciado, formulario, erro, status }) {
    const dados = {
        pagina,
        titulo,
        organizacoes,
        zonas,
        credenciado: credenciado || null,
        formulario: formulario || credenciado || {},
        erro: erro || null
    };
    return status ? res.status(status).render('admin', dados) : res.render('admin', dados);
}

router.get('/painel', autenticarUsuario, async (req, res) => {
    try {
        const db = await lerBanco();
        const sessaoUser = req.session.usuario;

        const usuarioLogado = db.usuarios.find(u => String(u.id) === String(sessaoUser.id));
        if (!usuarioLogado) {
            return req.session.destroy(() => res.redirect('/login'));
        }

        const perfil = usuarioLogado.tipo_perfil;
        if (perfil === 'publico') return res.redirect('/minha-conta');
        if (perfil === 'imprensa') return res.redirect('/imprensa');
        if (perfil === 'admin_imprensa') return res.redirect('/admin/media');
        if (perfil === 'adm') return res.redirect('/admin/dashboard');
        const orgId = usuarioLogado.organizacao_id || null;
        const busca = (req.query.busca || '').trim();
        const buscaLower = busca.toLowerCase();
        const filtroOrg = (req.query.org || '').trim();
        const filtroZona = (req.query.zona || '').trim();

        let credenciados = db.credenciados.map(c => {
            const org = db.organizacoes.find(o => String(o.id) === String(c.organizacao_id));
            return {
                ...c,
                org_nome: org ? org.nome : 'Sem Equipe',
                org_tipo: org ? org.tipo : ''
            };
        });

        // Restrições obrigatórias por perfil
        if (perfil === 'equipe') {
            credenciados = orgId ? credenciados.filter(c => String(c.organizacao_id) === String(orgId)) : [];
        } else if (perfil === 'imprensa') {
            credenciados = credenciados.filter(
                c => c.org_tipo === 'Imprensa' || c.funcao.toLowerCase().includes('piloto')
            );
        } else if (perfil === 'publico') {
            credenciados = credenciados.filter(c => c.funcao.toLowerCase().includes('piloto'));
        }

        // Filtros opcionais da barra de ferramentas
        if (filtroOrg) {
            credenciados = credenciados.filter(c => String(c.organizacao_id) === filtroOrg);
        }

        if (filtroZona && perfil !== 'publico') {
            credenciados = credenciados.filter(c => c.zona === filtroZona);
        }

        if (buscaLower) {
            const podeBuscarDocumento = perfil === 'adm' || perfil === 'equipe';
            credenciados = credenciados.filter(c =>
                c.nome_completo.toLowerCase().includes(buscaLower) ||
                c.funcao.toLowerCase().includes(buscaLower) ||
                c.org_nome.toLowerCase().includes(buscaLower) ||
                (podeBuscarDocumento && c.documento.toLowerCase().includes(buscaLower))
            );
        }

        // Gera QR Code em Base64 se o usuário logado for um espectador com ingresso
        let qrCodeUrl = null;
        if (perfil === 'publico' && usuarioLogado.codigo_ingresso) {
            qrCodeUrl = await QRCode.toDataURL(gerarPayloadQr(usuarioLogado.codigo_ingresso) || usuarioLogado.codigo_ingresso, {
                width: 130,
                margin: 1,
                color: {
                    dark: '#15151e',
                    light: '#ffffff'
                }
            });
        }

        const organizacaoEquipe = perfil === 'equipe'
            ? db.organizacoes.find(o => String(o.id) === String(orgId)) || null
            : null;

        const dadosF1 = perfil === 'equipe' && organizacaoEquipe
            ? await obterPainelEquipe(organizacaoEquipe)
            : null;

        const solicitacoesAdmin = perfil === 'adm' ? (db.solicitacoes || []).slice().sort((a,b) => new Date(b.criado_em) - new Date(a.criado_em)) : [];
        const dadosTela = {
            solicitacoesAdmin,
            paginaAtiva: 'dashboard',
            credenciados,
            organizacaoEquipe,
            dadosF1,
            busca,
            filtroOrg,
            filtroZona,
            perfil,
            usuarioLogado,
            qrCodeUrl,
            organizacoes: db.organizacoes,
            zonas: TODAS_ZONAS_VALIDAS,
            coletivas: db.coletivas || []
        };

        // O portal da equipe tem shell próprio; o público usa a página do espectador.
        return res.render(perfil === 'equipe' ? 'equipe-dashboard' : 'publico', dadosTela);
    } catch (err) {
        console.error(err);
        res.status(500).send('Erro ao carregar o painel.');
    }
});

router.get('/novo', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const db = await lerBanco();
        return renderFormularioCredencial(res, {
            pagina: 'credencial-novo',
            titulo: 'Nova credencial',
            organizacoes: db.organizacoes,
            zonas: ZONAS_CREDENCIAL_VALIDAS
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Erro ao carregar formulário.');
    }
});

router.post('/novo', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const nome_completo = (req.body.nome_completo || '').trim();
        const documento = (req.body.documento || '').trim().toUpperCase();
        const funcao = (req.body.funcao || '').trim();
        const organizacao_id = (req.body.organizacao_id || '').trim();
        const zona = (req.body.zona || '').trim();

        const db = await lerBanco();
        const formulario = { nome_completo, documento, funcao, organizacao_id, zona };
        const contextoFormulario = {
            pagina: 'credencial-novo',
            titulo: 'Nova credencial',
            organizacoes: db.organizacoes,
            zonas: ZONAS_CREDENCIAL_VALIDAS,
            formulario
        };

        if (!nome_completo || !documento || !funcao || !organizacao_id || !zona) {
            return renderFormularioCredencial(res, { ...contextoFormulario, status: 400, erro: 'Todos os campos são obrigatórios.' });
        }

        if (!ZONAS_CREDENCIAL_VALIDAS.includes(zona)) {
            return renderFormularioCredencial(res, { ...contextoFormulario, status: 400, erro: 'Zona de acesso inválida.' });
        }

        const org = db.organizacoes.find(o => String(o.id) === String(organizacao_id));
        if (!org) {
            return renderFormularioCredencial(res, { ...contextoFormulario, status: 400, erro: 'Organização selecionada não existe.' });
        }

        if (db.credenciados.some(c => c.documento.toUpperCase() === documento)) {
            return renderFormularioCredencial(res, { ...contextoFormulario, status: 409, erro: 'Já existe um credenciado com este número de documento!' });
        }

        const zonasPermitidas = PERMISSOES_ZONA_POR_TIPO[org.tipo] || [];
        if (!zonasPermitidas.includes(zona)) {
            return renderFormularioCredencial(res, {
                ...contextoFormulario,
                status: 403,
                erro: `Regra de Segurança: Organizações do tipo "${org.tipo}" não têm permissão para a zona "${zona}".`
            });
        }

        db.credenciados.push({
            id: crypto.randomUUID(),
            nome_completo,
            documento,
            funcao,
            organizacao_id: org.id,
            zona
        });

        registrarAuditoria(db, req, 'credencial criada', nome_completo + ' · ' + documento);
        await salvarBanco(db);

        req.session.sucesso = `Credencial de ${nome_completo} emitida com sucesso!`;
        res.redirect('/admin/credenciais');
    } catch (err) {
        console.error(err);
        res.status(500).send('Erro interno ao emitir credencial.');
    }
});

router.get('/editar/:id', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const id = String(req.params.id);
        const db = await lerBanco();
        const credenciado = db.credenciados.find(c => String(c.id) === id);

        if (!credenciado) {
            req.session.erro = 'Credencial não encontrada.';
            return res.redirect('/admin/credenciais');
        }

        return renderFormularioCredencial(res, {
            pagina: 'credencial-editar',
            titulo: 'Editar credencial',
            organizacoes: db.organizacoes,
            zonas: TODAS_ZONAS_VALIDAS,
            credenciado
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Erro ao carregar edição.');
    }
});

router.post('/editar/:id', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const id = String(req.params.id);
        const nome_completo = (req.body.nome_completo || '').trim();
        const documento = (req.body.documento || '').trim().toUpperCase();
        const funcao = (req.body.funcao || '').trim();
        const organizacao_id = (req.body.organizacao_id || '').trim();
        const zona = (req.body.zona || '').trim();

        const db = await lerBanco();
        const credenciado = db.credenciados.find(c => String(c.id) === id);

        if (!credenciado) {
            req.session.erro = 'Credencial não encontrada.';
            return res.redirect('/admin/credenciais');
        }

        const dadosFormulario = {
            id: credenciado.id,
            nome_completo,
            documento,
            funcao,
            organizacao_id,
            zona
        };

        const contextoEdicao = {
            pagina: 'credencial-editar',
            titulo: 'Editar credencial',
            organizacoes: db.organizacoes,
            zonas: TODAS_ZONAS_VALIDAS,
            credenciado: dadosFormulario
        };

        if (!nome_completo || !documento || !funcao || !organizacao_id || !zona) {
            return renderFormularioCredencial(res, { ...contextoEdicao, status: 400, erro: 'Todos os campos são obrigatórios.' });
        }

        if (!TODAS_ZONAS_VALIDAS.includes(zona)) {
            return renderFormularioCredencial(res, { ...contextoEdicao, status: 400, erro: 'Zona de acesso inválida.' });
        }

        const org = db.organizacoes.find(o => String(o.id) === String(organizacao_id));
        if (!org) {
            return renderFormularioCredencial(res, { ...contextoEdicao, status: 400, erro: 'Organização selecionada não existe.' });
        }

        const documentoDuplicado = db.credenciados.some(
            c => c.documento.toUpperCase() === documento && String(c.id) !== id
        );
        if (documentoDuplicado) {
            return renderFormularioCredencial(res, { ...contextoEdicao, status: 409, erro: 'Já existe outro credenciado utilizando este documento!' });
        }

        const zonasPermitidas = org.tipo === 'Publico'
            ? [...new Set([...(PERMISSOES_ZONA_POR_TIPO.Publico || []), ...SETORES_INGRESSO_VALIDOS])]
            : (PERMISSOES_ZONA_POR_TIPO[org.tipo] || []);

        if (!zonasPermitidas.includes(zona)) {
            return renderFormularioCredencial(res, {
                ...contextoEdicao,
                status: 403,
                erro: `Regra de Segurança: Organizações do tipo "${org.tipo}" não têm permissão para a zona "${zona}".`
            });
        }

        const documentoAnterior = credenciado.documento;
        credenciado.nome_completo = nome_completo;
        credenciado.documento = documento;
        credenciado.funcao = funcao;
        credenciado.organizacao_id = org.id;
        credenciado.zona = zona;

        if (documentoAnterior && documentoAnterior.startsWith('TKT-')) {
            const usuarioVinculado = db.usuarios.find(u => u.codigo_ingresso === documentoAnterior);
            if (usuarioVinculado) {
                usuarioVinculado.nome_exibicao = nome_completo;
                usuarioVinculado.setor = zona;
                usuarioVinculado.codigo_ingresso = documento;
            }
        }

        registrarAuditoria(db, req, 'credencial editada', nome_completo + ' · ' + documento);
        await salvarBanco(db);

        req.session.sucesso = `Credencial de ${nome_completo} atualizada com sucesso!`;
        res.redirect('/admin/credenciais');
    } catch (err) {
        console.error(err);
        res.status(500).send('Erro interno ao editar credencial.');
    }
});

router.post('/excluir/:id', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const id = String(req.params.id);
        const db = await lerBanco();
        const credenciado = db.credenciados.find(c => String(c.id) === id);

        if (!credenciado) {
            req.session.erro = 'Credencial não encontrada.';
            return res.redirect('/admin/credenciais');
        }

        db.credenciados = db.credenciados.filter(c => String(c.id) !== id);

        if (credenciado.documento && credenciado.documento.startsWith('TKT-')) {
            db.usuarios = db.usuarios.filter(u => u.codigo_ingresso !== credenciado.documento);
        }

        registrarAuditoria(db, req, 'credencial revogada', credenciado.nome_completo + ' · ' + credenciado.documento);
        await salvarBanco(db);

        req.session.sucesso = `Credencial de ${credenciado.nome_completo} revogada com sucesso.`;
        res.redirect('/admin/credenciais');
    } catch (err) {
        console.error(err);
        req.session.erro = 'Erro interno ao revogar credencial.';
        res.redirect('/admin/credenciais');
    }
});


/* Área da escuderia: páginas de consulta e fluxo de solicitações */
async function carregarContextoEquipe(req) {
    const db = await lerBanco();
    const sessao = req.session.usuario;
    const usuario = db.usuarios.find(u => String(u.id) === String(sessao.id));
    if (!usuario || usuario.tipo_perfil !== 'equipe' || !usuario.organizacao_id) return null;
    const organizacao = db.organizacoes.find(o => String(o.id) === String(usuario.organizacao_id));
    if (!organizacao) return null;
    const credenciados = db.credenciados.filter(c => String(c.organizacao_id) === String(usuario.organizacao_id));
    const solicitacoes = (db.solicitacoes || []).filter(s => String(s.organizacao_id) === String(usuario.organizacao_id));
    return { db, usuario, organizacao, credenciados, solicitacoes };
}

router.get('/equipe', autenticarUsuario, async (req, res) => {
    try {
        const ctx = await carregarContextoEquipe(req);
        if (!ctx) return res.redirect(destinoPorPerfil(req.session.usuario));
        res.render('equipe', { ...ctx, paginaAtiva: 'equipe', tituloPagina: 'Equipe', zonas: TODAS_ZONAS_VALIDAS, busca: (req.query.busca || '').trim(), filtroFuncao: req.query.funcao || '', filtroZona: req.query.zona || '' });
    } catch (err) { console.error(err); res.status(500).send('Erro ao carregar a equipe.'); }
});

router.get('/acessos', autenticarUsuario, async (req, res) => {
    try {
        const ctx = await carregarContextoEquipe(req);
        if (!ctx) return res.redirect(destinoPorPerfil(req.session.usuario));
        const zonas = [...new Set(ctx.credenciados.map(c => c.zona))].sort();
        res.render('acessos', { ...ctx, paginaAtiva: 'acessos', tituloPagina: 'Acessos', zonas, zonasDisponiveis: TODAS_ZONAS_VALIDAS });
    } catch (err) { console.error(err); res.status(500).send('Erro ao carregar os acessos.'); }
});

router.get('/solicitacoes', autenticarUsuario, async (req, res) => {
    try {
        const ctx = await carregarContextoEquipe(req);
        if (!ctx) return res.redirect(destinoPorPerfil(req.session.usuario));
        res.render('solicitacoes', { ...ctx, paginaAtiva: 'solicitacoes', tituloPagina: 'Minhas solicitações' });
    } catch (err) { console.error(err); res.status(500).send('Erro ao carregar solicitações.'); }
});

router.post('/solicitacoes', autenticarUsuario, async (req, res) => {
    try {
        const ctx = await carregarContextoEquipe(req);
        if (!ctx) return res.redirect(destinoPorPerfil(req.session.usuario));
        const tipo = String(req.body.tipo || '');
        const permitido = ['novo_integrante', 'editar_integrante', 'remover_integrante', 'alterar_acesso'];
        const credenciadoId = String(req.body.credenciado_id || '');
        const alvo = ctx.credenciados.find(c => String(c.id) === credenciadoId);
        const dados = {
            nome_completo: String(req.body.nome_completo || '').trim(),
            documento: String(req.body.documento || '').trim().toUpperCase(),
            funcao: String(req.body.funcao || '').trim(),
            zona: String(req.body.zona || '').trim()
        };
        if (!permitido.includes(tipo) || (tipo !== 'novo_integrante' && !alvo)) {
            req.session.erro = 'Solicitação inválida. Confira o integrante e o tipo de pedido.';
            return res.redirect('/solicitacoes');
        }
        if (tipo === 'novo_integrante' && (!dados.nome_completo || !dados.documento || !dados.funcao || !dados.zona)) {
            req.session.erro = 'Preencha todos os campos do novo integrante.';
            return res.redirect('/equipe');
        }
        if (tipo === 'editar_integrante' && (!dados.nome_completo || !dados.documento || !dados.funcao)) {
            req.session.erro = 'Informe o nome e a função desejados.';
            return res.redirect('/equipe');
        }
        if (tipo === 'alterar_acesso' && !TODAS_ZONAS_VALIDAS.includes(dados.zona)) {
            req.session.erro = 'Selecione uma zona válida.';
            return res.redirect('/acessos');
        }
        ctx.db.solicitacoes = ctx.db.solicitacoes || [];
        ctx.db.solicitacoes.push({
            id: crypto.randomUUID(), organizacao_id: ctx.usuario.organizacao_id,
            usuario_id: ctx.usuario.id, solicitante: ctx.usuario.nome_exibicao,
            tipo, credenciado_id: alvo ? alvo.id : null,
            dados: tipo === 'remover_integrante' ? {} : dados,
            nome_referencia: alvo ? alvo.nome_completo : dados.nome_completo,
            status: 'pendente', justificativa: '', criado_em: new Date().toISOString(),
            analisado_em: null
        });
        await salvarBanco(ctx.db);
        req.session.sucesso = 'Solicitação enviada à administração para análise.';
        res.redirect('/solicitacoes');
    } catch (err) { console.error(err); res.status(500).send('Erro ao registrar solicitação.'); }
});

router.post('/solicitacoes/:id/aprovar', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const db = await lerBanco();
        const pedido = (db.solicitacoes || []).find(s => String(s.id) === String(req.params.id));
        if (!pedido || pedido.status !== 'pendente') { req.session.erro = 'Solicitação não encontrada ou já analisada.'; return res.redirect('/admin/solicitacoes'); }
        const alvo = db.credenciados.find(c => String(c.id) === String(pedido.credenciado_id));
        const dados = pedido.dados || {};
        const org = db.organizacoes.find(o => String(o.id) === String(pedido.organizacao_id) && o.tipo === 'Equipe');
        if (!org) { req.session.erro = 'Escuderia da solicitação não encontrada.'; return res.redirect('/admin/solicitacoes'); }
        if (pedido.tipo === 'novo_integrante') {
            if (!dados.nome_completo || !dados.documento || !dados.funcao || !TODAS_ZONAS_VALIDAS.includes(dados.zona) ||
                db.credenciados.some(c => String(c.documento).toUpperCase() === String(dados.documento).toUpperCase())) {
                req.session.erro = 'Não foi possível aprovar: dados incompletos, zona inválida ou documento duplicado.';
                return res.redirect('/admin/solicitacoes');
            }
            const permitidas = PERMISSOES_ZONA_POR_TIPO[org.tipo] || [];
            if (!permitidas.includes(dados.zona)) { req.session.erro = 'A zona solicitada não é permitida para esta escuderia.'; return res.redirect('/admin/solicitacoes'); }
            db.credenciados.push({ id: crypto.randomUUID(), nome_completo: dados.nome_completo, documento: dados.documento, funcao: dados.funcao, organizacao_id: org.id, zona: dados.zona });
        } else {
            if (!alvo || String(alvo.organizacao_id) !== String(org.id)) { req.session.erro = 'O integrante não pertence à escuderia solicitante.'; return res.redirect('/admin/solicitacoes'); }
            if (pedido.tipo === 'editar_integrante') {
                if (!dados.nome_completo || !dados.documento || !dados.funcao || db.credenciados.some(c => String(c.documento).toUpperCase() === String(dados.documento).toUpperCase() && String(c.id) !== String(alvo.id))) { req.session.erro = 'Dados de edição incompletos ou documento já utilizado.'; return res.redirect('/admin/solicitacoes'); }
                alvo.nome_completo = dados.nome_completo; alvo.documento = dados.documento; alvo.funcao = dados.funcao;
            } else if (pedido.tipo === 'remover_integrante') {
                db.credenciados = db.credenciados.filter(c => String(c.id) !== String(alvo.id));
            } else if (pedido.tipo === 'alterar_acesso') {
                const permitidas = PERMISSOES_ZONA_POR_TIPO[org.tipo] || [];
                if (!permitidas.includes(dados.zona)) { req.session.erro = 'A zona solicitada não é permitida para esta escuderia.'; return res.redirect('/admin/solicitacoes'); }
                alvo.zona = dados.zona;
            }
        }
        pedido.status = 'aprovada'; pedido.analisado_em = new Date().toISOString();
        pedido.justificativa = String(req.body.justificativa || '').trim();
        pedido.analisado_por = req.session.usuario.id;
        await salvarBanco(db);
        db.auditoria = db.auditoria || [];
        db.auditoria.unshift({ id: crypto.randomUUID(), usuario_id: req.session.usuario.id, usuario: req.session.usuario.nome_exibicao || 'Administrador', acao: 'solicitação aprovada', detalhes: pedido.tipo + ' · ' + pedido.nome_referencia, criado_em: new Date().toISOString() });
        await salvarBanco(db);
        req.session.sucesso = 'Solicitação aprovada e alteração aplicada.';
        res.redirect('/admin/solicitacoes');
    } catch (err) { console.error(err); res.status(500).send('Erro ao aprovar solicitação.'); }
});

router.post('/solicitacoes/:id/rejeitar', autenticarUsuario, somenteAdmin, async (req, res) => {
    try {
        const db = await lerBanco();
        const pedido = (db.solicitacoes || []).find(s => String(s.id) === String(req.params.id));
        if (!pedido || pedido.status !== 'pendente') { req.session.erro = 'Solicitação não encontrada ou já analisada.'; return res.redirect('/admin/solicitacoes'); }
        pedido.status = 'rejeitada';
        pedido.justificativa = String(req.body.justificativa || '').trim().slice(0, 500) || 'Solicitação não aprovada pela administração.';
        pedido.analisado_em = new Date().toISOString();
        pedido.analisado_por = req.session.usuario.id;
        db.auditoria = db.auditoria || [];
        db.auditoria.unshift({ id: crypto.randomUUID(), usuario_id: req.session.usuario.id, usuario: req.session.usuario.nome_exibicao || 'Administrador', acao: 'solicitação rejeitada', detalhes: pedido.tipo + ' · ' + pedido.nome_referencia, criado_em: new Date().toISOString() });
        await salvarBanco(db);
        req.session.sucesso = 'Solicitação rejeitada.';
        res.redirect('/admin/solicitacoes');
    } catch (err) { console.error(err); res.status(500).send('Erro ao rejeitar solicitação.'); }
});

module.exports = router;