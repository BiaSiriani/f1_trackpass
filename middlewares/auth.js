function autenticarUsuario(req, res, next) {
    if (!req.session.usuario) {
        return res.redirect('/login');
    }
    next();
}

function somenteAdmin(req, res, next) {
    if (!req.session.usuario || req.session.usuario.tipo_perfil !== 'adm') {
        req.session.erro = 'Acesso negado: área restrita à direção de prova (FIA).';
        return res.status(403).redirect('/');
    }
    next();
}

module.exports = {
    autenticarUsuario,
    somenteAdmin
};