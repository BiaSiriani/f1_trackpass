const { lerBanco } = require('../services/database');

async function autenticarUsuario(req, res, next) {
    if (!req.session.usuario) return res.redirect('/login');
    try {
        const db = await lerBanco();
        const usuario = db.usuarios.find(u => String(u.id) === String(req.session.usuario.id));
        if (!usuario || usuario.ativo === false) {
            return req.session.destroy(() => res.redirect('/login'));
        }
        // Revalida perfil e vínculo em toda requisição protegida.
        req.session.usuario = {
            id: usuario.id,
            tipo_perfil: usuario.tipo_perfil,
            organizacao_id: usuario.organizacao_id || null,
            nome_exibicao: usuario.nome_exibicao
        };
        next();
    } catch (err) {
        next(err);
    }
}

function somenteAdmin(req, res, next) {
    if (!req.session.usuario || req.session.usuario.tipo_perfil !== 'adm') {
        req.session.erro = 'Acesso negado: área restrita à direção de prova (FIA).';
        return res.redirect('/');
    }
    next();
}

function somenteAdminMidia(req, res, next) {
    const perfil = req.session.usuario && req.session.usuario.tipo_perfil;
    if (!['adm', 'admin_imprensa'].includes(perfil)) {
        req.session.erro = 'Acesso negado: área restrita à administração do Media Center.';
        return res.redirect('/');
    }
    next();
}

function destinoPorPerfil(usuario) {
    const perfil = usuario && usuario.tipo_perfil;
    if (perfil === 'adm') return '/admin/dashboard';
    if (perfil === 'admin_imprensa') return '/admin/media';
    if (perfil === 'imprensa') return '/imprensa';
    if (perfil === 'equipe') return '/painel';
    return '/minha-conta';
}

module.exports = { autenticarUsuario, somenteAdmin, somenteAdminMidia, destinoPorPerfil };
