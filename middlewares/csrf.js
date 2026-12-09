/*
 * Proteção CSRF (Cross-Site Request Forgery) com padrão de token
 * sincronizador: cada sessão recebe um token aleatório, exposto às views
 * via `csrfToken` e `csrfCampo` (campo oculto `_csrf`). Requisições de
 * escrita (POST/PUT/PATCH/DELETE) precisam repetir o token no corpo do
 * formulário ou no cabeçalho `X-CSRF-Token`.
 *
 * GETs não são alterados e, portanto, não são validados.
 */

const crypto = require('crypto');

const METODOS_PROTEGIDOS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function mesmoToken(a, b) {
    const esperado = Buffer.from(a, 'utf8');
    const recebido = Buffer.from(b, 'utf8');
    return esperado.length > 0
        && esperado.length === recebido.length
        && crypto.timingSafeEqual(esperado, recebido);
}

function origemInterna(req) {
    const referencia = req.get('Referer');
    if (!referencia) return null;
    try {
        const url = new URL(referencia);
        return url.host === req.headers.host ? referencia : null;
    } catch {
        return null;
    }
}

module.exports = function protegerCsrf(req, res, next) {
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(24).toString('hex');
    }

    const token = req.session.csrfToken;
    res.locals.csrfToken = token;
    res.locals.csrfCampo = `<input type="hidden" name="_csrf" value="${token}">`;

    if (!METODOS_PROTEGIDOS.has(req.method)) return next();

    const enviado = String((req.body && req.body._csrf) || req.get('X-CSRF-Token') || '');

    if (!mesmoToken(token, enviado)) {
        req.session.erro = 'Sessão expirada ou formulário inválido. Recarregue a página e tente novamente.';
        return res.redirect(origemInterna(req) || '/');
    }

    next();
};
