const app = require('./app');
const { migrarSenhasParaHash } = require('./services/database');

// Porta fixa solicitada para execução local do F1 TrackPass.
const PORT = 3004;

migrarSenhasParaHash()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor F1 TrackPass rodando em http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('Erro ao inicializar o servidor:', err);
        process.exit(1);
    });
