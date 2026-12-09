/*
 * Limitador de tentativas em memória, usado para conter brute force em login
 * e criação abusiva de contas/ingressos. Para múltiplas instâncias em produção,
 * substitua por um store compartilhado (Redis, por exemplo).
 */

const MAX_REGISTROS = 10000;

function criarLimitador({ janelaMs = 15 * 60 * 1000, max = 10, view, mensagem, aoLimitar }) {
    const registros = new Map();

    function limparAntigos(agora) {
        if (registros.size < MAX_REGISTROS) return;
        for (const [chave, registro] of registros) {
            if (agora >= registro.expiraEm) registros.delete(chave);
        }
    }

    return function limitador(req, res, next) {
        const agora = Date.now();
        const chave = req.ip || req.socket.remoteAddress || 'desconhecido';

        limparAntigos(agora);

        let registro = registros.get(chave);
        if (!registro || agora >= registro.expiraEm) {
            registro = { contagem: 0, expiraEm: agora + janelaMs };
            registros.set(chave, registro);
        }

        if (registro.contagem >= max) {
            const segundos = Math.max(1, Math.ceil((registro.expiraEm - agora) / 1000));
            res.set('Retry-After', String(segundos));
            const texto = `${mensagem} Tente novamente em ${segundos} segundo(s).`;

            if (typeof aoLimitar === 'function') {
                return aoLimitar(req, res, texto, segundos);
            }

            return res.status(429).render(view, { erro: texto });
        }

        registro.contagem += 1;
        req.registrarSucessoRateLimit = () => registros.delete(chave);
        next();
    };
}

module.exports = { criarLimitador };
