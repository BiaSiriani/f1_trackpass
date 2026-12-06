require('./ambiente');

const app = require('../../app');

let servidorAtual = null;

function iniciarServidor() {
    if (servidorAtual) return Promise.resolve(servidorAtual);

    app.set('trust proxy', 1);

    return new Promise((resolve, reject) => {
        const server = app.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            servidorAtual = {
                baseUrl: `http://127.0.0.1:${port}`,
                server,
                encerrar: () => new Promise((ok, falha) => {
                    servidorAtual = null;
                    server.close(erro => (erro ? falha(erro) : ok()));
                })
            };
            resolve(servidorAtual);
        });

        server.on('error', reject);
    });
}

module.exports = { iniciarServidor };
