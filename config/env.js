/*
 * Carregador simples de variáveis de ambiente.
 * Lê o arquivo .env da raiz do projeto (se existir) sem depender de pacotes externos.
 * Variáveis já definidas no ambiente têm prioridade sobre o .env.
 */
const fs = require('fs');
const path = require('path');

const ENV_PATH = path.join(__dirname, '..', '.env');

if (fs.existsSync(ENV_PATH)) {
    const conteudo = fs.readFileSync(ENV_PATH, 'utf8');

    for (const linha of conteudo.split(/\r?\n/)) {
        const limpa = linha.trim();
        if (!limpa || limpa.startsWith('#')) continue;

        const separador = limpa.indexOf('=');
        if (separador === -1) continue;

        const chave = limpa.slice(0, separador).trim();
        let valor = limpa.slice(separador + 1).trim();

        if (
            (valor.startsWith('"') && valor.endsWith('"')) ||
            (valor.startsWith("'") && valor.endsWith("'"))
        ) {
            valor = valor.slice(1, -1);
        }

        if (chave && !(chave in process.env)) {
            process.env[chave] = valor;
        }
    }
}

module.exports = {
    producao: process.env.NODE_ENV === 'production'
};
