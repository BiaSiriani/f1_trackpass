const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '..', 'database.json');
let filaEscrita = Promise.resolve();

async function lerBanco() {
    try {
        const conteudo = await fs.readFile(DB_PATH, 'utf8');
        return JSON.parse(conteudo);
    } catch (err) {
        if (err.code === 'ENOENT') {
            const bancoInicial = { organizacoes: [], usuarios: [], coletivas: [], credenciados: [] };
            await salvarBanco(bancoInicial);
            return bancoInicial;
        }
        throw new Error('Falha ao ler o banco de dados: ' + err.message);
    }
}

function salvarBanco(dados) {
    filaEscrita = filaEscrita.then(() =>
        fs.writeFile(DB_PATH, JSON.stringify(dados, null, 2), 'utf8')
    );
    return filaEscrita;
}

async function migrarSenhasParaHash() {
    const db = await lerBanco();
    let alterado = false;

    for (const user of db.usuarios) {
        if (user.senha && !user.senha.startsWith('$2')) {
            user.senha = await bcrypt.hash(user.senha, 10);
            alterado = true;
        }
    }

    if (alterado) {
        await salvarBanco(db);
        console.log('Senhas antigas criptografadas com sucesso.');
    }
}

function gerarCodigoIngressoUnico(db) {
    let codigo;
    let duplicado = true;

    while (duplicado) {
        codigo = 'TKT-' + Math.floor(1000 + Math.random() * 9000);
        duplicado =
            db.usuarios.some(u => u.codigo_ingresso === codigo) ||
            db.credenciados.some(c => c.documento === codigo);
    }

    return codigo;
}

module.exports = {
    lerBanco,
    salvarBanco,
    migrarSenhasParaHash,
    gerarCodigoIngressoUnico
};