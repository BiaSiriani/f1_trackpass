const { getJson } = require('./http');

const BASE_URL = 'https://api.openf1.org/v1';

function montarUrl(endpoint, parametros) {
    const query = Object.keys(parametros)
        .filter(key => parametros[key] !== undefined && parametros[key] !== null && parametros[key] !== '')
        .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(parametros[key]))
        .join('&');

    return BASE_URL + '/' + endpoint + (query ? '?' + query : '');
}

function numeroValido(value) {
    return typeof value === 'number' && Number.isFinite(value);
}

function formatarTempo(segundos) {
    if (!numeroValido(segundos) || segundos <= 0) return '—';
    const minutos = Math.floor(segundos / 60);
    const restante = (segundos % 60).toFixed(3).padStart(6, '0');
    return minutos > 0 ? minutos + ':' + restante : restante;
}

function esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function maisRecente(lista, campo) {
    return (lista || []).slice().sort((a, b) => {
        const valorA = campo === 'stint_number' ? Number(a[campo] || 0) : Date.parse(a[campo] || '') || 0;
        const valorB = campo === 'stint_number' ? Number(b[campo] || 0) : Date.parse(b[campo] || '') || 0;
        return valorB - valorA;
    })[0] || null;
}

async function buscarUltimaSessaoDaEquipe(nomeEquipe, ano) {
    const sessoes = await getJson(montarUrl('sessions', { year: ano }));
    const agora = Date.now();

    const sessao = (Array.isArray(sessoes) ? sessoes : [])
        .filter(item => item.date_end && Date.parse(item.date_end) <= agora)
        .sort((a, b) => Date.parse(b.date_end) - Date.parse(a.date_end))[0];

    if (!sessao) return null;

    const chave = sessao.session_key;
    const pilotos = await getJson(montarUrl('drivers', { session_key: chave }));
    await esperar(400);

    const respostas = await Promise.all([
        getJson(montarUrl('laps', { session_key: chave })),
        getJson(montarUrl('position', { session_key: chave })),
        getJson(montarUrl('stints', { session_key: chave }))
    ]);

    await esperar(400);
    const paradas = await getJson(montarUrl('pit', { session_key: chave }));

    const pilotosEquipe = (Array.isArray(pilotos) ? pilotos : []).filter(piloto =>
        String(piloto.team_name || '').toLowerCase().includes(String(nomeEquipe).toLowerCase())
    );

    const voltas = Array.isArray(respostas[0]) ? respostas[0] : [];
    const posicoes = Array.isArray(respostas[1]) ? respostas[1] : [];
    const stints = Array.isArray(respostas[2]) ? respostas[2] : [];
    const pitStops = Array.isArray(paradas) ? paradas : [];

    const dadosPilotos = pilotosEquipe.map(piloto => {
        const numero = Number(piloto.driver_number);
        const voltasPiloto = voltas.filter(item => Number(item.driver_number) === numero);
        const voltasValidas = voltasPiloto.filter(item =>
            numeroValido(item.lap_duration) && item.lap_duration > 0 && !item.is_pit_out_lap
        );
        const melhorVolta = voltasValidas.sort((a, b) => a.lap_duration - b.lap_duration)[0] || null;
        const ultimaVolta = voltasPiloto.reduce((maior, item) =>
            Number(item.lap_number || 0) > Number(maior ? maior.lap_number : 0) ? item : maior, null
        );
        const ultimaPosicao = maisRecente(posicoes.filter(item => Number(item.driver_number) === numero), 'date');
        const stintAtual = maisRecente(stints.filter(item => Number(item.driver_number) === numero), 'stint_number');
        const ultimaParada = maisRecente(pitStops.filter(item => Number(item.driver_number) === numero), 'date');

        return {
            number: numero,
            fullName: piloto.full_name || [piloto.first_name, piloto.last_name].filter(Boolean).join(' ') || 'Piloto ' + numero,
            acronym: piloto.name_acronym || '',
            teamName: piloto.team_name || nomeEquipe,
            position: ultimaPosicao ? ultimaPosicao.position : null,
            bestLap: melhorVolta ? formatarTempo(melhorVolta.lap_duration) : '—',
            bestLapSeconds: melhorVolta ? melhorVolta.lap_duration : null,
            sectors: melhorVolta ? {
                one: formatarTempo(melhorVolta.duration_sector_1),
                two: formatarTempo(melhorVolta.duration_sector_2),
                three: formatarTempo(melhorVolta.duration_sector_3)
            } : { one: '—', two: '—', three: '—' },
            lastLap: ultimaVolta ? ultimaVolta.lap_number : null,
            compound: stintAtual ? stintAtual.compound : null,
            stintNumber: stintAtual ? stintAtual.stint_number : null,
            tyreAge: stintAtual ? stintAtual.tyre_age_at_start : null,
            lastPitStop: ultimaParada ? {
                lap: ultimaParada.lap_number,
                duration: numeroValido(ultimaParada.stop_duration) ? ultimaParada.stop_duration.toFixed(2) + ' s' : 'Registrada'
            } : null
        };
    });

    return {
        session: {
            key: chave,
            name: sessao.session_name || 'Sessão',
            circuit: sessao.circuit_short_name || 'Circuito não informado',
            country: sessao.country_name || '',
            dateStart: sessao.date_start || null,
            dateEnd: sessao.date_end || null
        },
        drivers: dadosPilotos,
        fetchedAt: new Date().toISOString()
    };
}

module.exports = { buscarUltimaSessaoDaEquipe };
