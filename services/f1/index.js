const { buscarUltimaSessaoDaEquipe } = require('./openf1');
const { buscarDadosDaEquipe } = require('./jolpica');
const equipes = require('../../config/f1-teams');

const cache = new Map();
const consultasEmAndamento = new Map();

function normalizarNome(valor) {
    return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function consultarComCache(chave, duracao, consulta) {
    const existente = cache.get(chave);
    if (existente && Date.now() - existente.timestamp < duracao) {
        return Promise.resolve(existente.valor);
    }

    if (consultasEmAndamento.has(chave)) return consultasEmAndamento.get(chave);

    const promessa = consulta()
        .then(valor => {
            cache.set(chave, { valor, timestamp: Date.now() });
            return valor;
        })
        .finally(() => consultasEmAndamento.delete(chave));

    consultasEmAndamento.set(chave, promessa);
    return promessa;
}

function dataFormatada(valor) {
    if (!valor) return 'Data não informada';
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return 'Data não informada';
    return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
}

async function obterPainelEquipe(organizacao) {
    const equipe = equipes.find(item =>
        item.organizationNames.some(nome => normalizarNome(nome) === normalizarNome(organizacao && organizacao.nome))
    );

    if (!equipe) {
        console.warn('[F1 TrackPass] Organização sem mapeamento F1: ' + String(organizacao && organizacao.nome || 'nome não informado'));
        return {
            available: false,
            status: 'unavailable',
            statusLabel: 'EQUIPE NÃO CONFIGURADA',
            drivers: [],
            message: 'A integração desta escuderia será habilitada em uma próxima etapa.'
        };
    }

    console.log('[F1 TrackPass] Carregando painel da organização "' + organizacao.nome + '" (equipe: ' + equipe.id + ').');

    const ano = new Date().getUTCFullYear();
    const resultados = await Promise.allSettled([
        consultarComCache('openf1-' + equipe.id + '-' + ano, 15 * 60 * 1000,
            () => buscarUltimaSessaoDaEquipe(equipe.openF1TeamNames || [equipe.openF1TeamName], ano)),
        consultarComCache('jolpica-' + equipe.id + '-' + ano, 60 * 60 * 1000,
            () => buscarDadosDaEquipe(equipe.jolpicaConstructorId))
    ]);

    const openF1 = resultados[0].status === 'fulfilled' ? resultados[0].value : null;
    const jolpica = resultados[1].status === 'fulfilled' ? resultados[1].value : null;

    if (resultados[0].status === 'rejected') {
        console.error('[F1 TrackPass] Consulta principal OpenF1 falhou para ' + equipe.id + ': ' + resultados[0].reason.message);
    }
    if (resultados[1].status === 'rejected') {
        console.error('[F1 TrackPass] Consulta Jolpica falhou para ' + equipe.id + ': ' + resultados[1].reason.message);
    }
    const drivers = openF1 && openF1.drivers.length
        ? openF1.drivers
        : (jolpica ? jolpica.drivers : []);

    if (openF1 && openF1.session && openF1.drivers.length) {
        return {
            available: true,
            status: 'historical',
            statusLabel: 'DADOS HISTÓRICOS',
            sourceLabel: 'OpenF1 · sessão histórica',
            season: ano,
            session: openF1.session,
            drivers,
            latestRace: jolpica ? jolpica.latestRace : null,
            lastUpdated: dataFormatada(openF1.fetchedAt),
            message: 'Dados da última sessão concluída disponível. Esta integração não fornece cronometragem ao vivo.'
        };
    }

    if (jolpica && (jolpica.drivers.length || jolpica.latestRace)) {
        return {
            available: true,
            status: 'results',
            statusLabel: 'RESULTADOS DISPONÍVEIS',
            sourceLabel: 'Jolpica · resultados',
            season: ano,
            session: null,
            drivers,
            latestRace: jolpica.latestRace,
            lastUpdated: dataFormatada(jolpica.fetchedAt),
            message: 'A cronometragem detalhada da OpenF1 não está disponível. Exibindo os dados de resultados encontrados na Jolpica.'
        };
    }

    return {
        available: false,
        status: 'unavailable',
        statusLabel: 'DADOS INDISPONÍVEIS',
        sourceLabel: 'Fontes gratuitas',
        season: ano,
        session: null,
        drivers: [],
        latestRace: null,
        lastUpdated: null,
        message: 'Não foi possível consultar as fontes gratuitas agora. Tente novamente mais tarde.'
    };
}

module.exports = { obterPainelEquipe };
