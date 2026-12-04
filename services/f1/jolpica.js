const { getJson } = require('./http');

const BASE_URL = 'https://api.jolpi.ca/ergast/f1';

async function buscarDadosDaEquipe(constructorId) {
    const base = BASE_URL + '/current/constructors/' + encodeURIComponent(constructorId);
    const respostas = await Promise.all([
        getJson(base + '/drivers.json?limit=100'),
        getJson(base + '/results.json?limit=100')
    ]);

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

module.exports = { buscarDadosDaEquipe };
