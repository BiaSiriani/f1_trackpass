const expiracao = Number(process.env.PIX_EXPIRACAO_MINUTOS || 30);

module.exports = {
    chave: process.env.PIX_KEY || 'pagamentos@f1trackpass.local',
    nome: process.env.PIX_NOME || 'F1 TRACKPASS',
    cidade: process.env.PIX_CIDADE || 'SAO PAULO',
    expiracaoMinutos: Number.isFinite(expiracao) && expiracao > 0 ? expiracao : 30
};
