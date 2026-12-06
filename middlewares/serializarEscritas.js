/*
 * Serializa requisições de escrita para proteger o ciclo
 * ler -> alterar -> salvar do banco enquanto as rotas ainda usam a API
 * histórica `lerBanco()` / `salvarBanco()`.
 *
 * Em uma etapa futura, com repositórios e transações por operação, este
 * middleware pode ser removido.
 */

const METODOS_ESCRITA = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ROTAS_SEM_BANCO = new Set(['/login', '/entrar', '/logout']);

let fila = Promise.resolve();

module.exports = function serializarEscritas(req, res, next) {
    if (!METODOS_ESCRITA.has(req.method)) return next();
    if (ROTAS_SEM_BANCO.has(req.path)) return next();

    let liberarVez;
    const minhaVez = new Promise(resolve => {
        liberarVez = resolve;
    });

    const anterior = fila;
    fila = anterior.then(() => minhaVez);

    anterior.then(() => {
        let liberado = false;

        const liberar = () => {
            if (liberado) return;
            liberado = true;
            liberarVez();
        };

        res.on('finish', liberar);
        res.on('close', liberar);
        next();
    }).catch(() => {
        // Se a fila anterior falhar, não trava as próximas requisições.
        liberarVez();
    });
};
