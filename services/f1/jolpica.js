const { getJson } = require('./http');

const BASE_URL = 'https://api.jolpi.ca/ergast/f1';

async function buscarDadosDaEquipe(constructorId) {
    const base = BASE_URL + '/current/constructors/' + encodeURIComponent(constructorId);
    const consultas = await Promise.allSettled([
        getJson(base + '/drivers.json?limit=100'),
        getJson(base + '/results.json?limit=100')
    ]);

    const respostas = consultas.map((resultado, indice) => {
        if (resultado.status === 'fulfilled') return resultado.value;
        const endpoint = indice === 0 ? 'drivers' : 'results';
        console.warn('[F1 TrackPass][Jolpica] Falha no endpoint ' + endpoint + ' para o construtor ' + constructorId + ': ' + resultado.reason.message);
        return null;
    });

    const dadosPilotos = respostas[0] && respostas[0].MRData
        ? respostas[0].MRData.DriverTable
        : {};
    const dadosCorridas = respostas[1] && respostas[1].MRData
        ? respostas[1].MRData.RaceTable
        : {};

    const pilotos = (dadosPilotos.Drivers || []).map(piloto => ({
        number: piloto.permanentNumber || piloto.code || '—',
        fullName: [piloto.givenName, piloto.familyName].filter(Boolean).join(' '),
        acronym: piloto.code || '',
        teamName: constructorId
    }));

    const corridas = (dadosCorridas.Races || []).slice().sort((a, b) =>
        (String(b.date || '') + String(b.round || '')).localeCompare(String(a.date || '') + String(a.round || ''))
    );
    const ultimaCorrida = corridas[0] || null;

    console.log('[F1 TrackPass][Jolpica] Construtor ' + constructorId + ': ' + pilotos.length + ' pilotos e ' + corridas.length + ' corridas retornados.');

    return {
        drivers: pilotos,
        fetchedAt: new Date().toISOString(),
        latestRace: ultimaCorrida ? {
            name: ultimaCorrida.raceName || 'Último Grande Prêmio',
            circuit: ultimaCorrida.Circuit ? ultimaCorrida.Circuit.circuitName : 'Circuito não informado',
            date: ultimaCorrida.date || null,
            results: (ultimaCorrida.Results || []).map(result => ({
                position: result.position || '—',
                driver: [result.Driver && result.Driver.givenName, result.Driver && result.Driver.familyName].filter(Boolean).join(' '),
                points: result.points || '0',
                time: result.Time ? result.Time.time : (result.status || '—')
            }))
        } : null
    };
}


async function buscarGridCompleto() {
    const resposta = await getJson(BASE_URL + '/current/drivers.json?limit=100');
    const tabela = resposta && resposta.MRData ? resposta.MRData.DriverTable : {};
    return (tabela.Drivers || []).map(piloto => ({
        number: piloto.permanentNumber || piloto.code || '—',
        fullName: [piloto.givenName, piloto.familyName].filter(Boolean).join(' '),
        acronym: piloto.code || '',
        teamName: 'F1'
    }));
}

module.exports = { buscarDadosDaEquipe, buscarGridCompleto };
