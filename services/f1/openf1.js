const { getJson } = require('./http');

const BASE_URL = 'https://api.openf1.org/v1';

function montarUrl(endpoint, parametros) {
    const query = Object.keys(parametros)
        .filter(key => parametros[key] !== undefined && parametros[key] !== null && parametros[key] !== '')
        .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(parametros[key]))
        .join('&');

    return BASE_URL + '/' + endpoint + (query ? '?' + query : '');
}

function normalizarNomeEquipe(valor) {
    return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function equipeCorresponde(nomeApi, nomesConfigurados) {
    const nomeNormalizado = normalizarNomeEquipe(nomeApi);
    return Boolean(nomeNormalizado) && nomesConfigurados.some(nome => {
        const alias = normalizarNomeEquipe(nome);
        return alias && (nomeNormalizado === alias || nomeNormalizado.includes(alias) || alias.includes(nomeNormalizado));
    });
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

// Cada conjunto de dados é consultado separadamente: uma falha não elimina os demais.
async function consultarOpcional(endpoint, sessionKey) {
    try {
        const dados = await getJson(montarUrl(endpoint, { session_key: sessionKey }));
        return Array.isArray(dados) ? dados : [];
    } catch (erro) {
        console.warn('[F1 TrackPass][OpenF1] Falha no endpoint "' + endpoint + '" da sessão ' + sessionKey + ': ' + erro.message);
        return [];
    }
}

async function buscarUltimaSessaoDaEquipe(nomesEquipe, ano) {
    const aliasesEquipe = (Array.isArray(nomesEquipe) ? nomesEquipe : [nomesEquipe]).filter(Boolean);
    const nomeExibicaoEquipe = aliasesEquipe[0] || 'equipe não identificada';
    const sessoes = await getJson(montarUrl('sessions', { year: ano }));
    const agora = Date.now();

    const sessao = (Array.isArray(sessoes) ? sessoes : [])
        .filter(item => item.date_end && Date.parse(item.date_end) <= agora)
        .sort((a, b) => Date.parse(b.date_end) - Date.parse(a.date_end))[0];

    if (!sessao) return null;

    const chave = sessao.session_key;
    let pilotos;
    try {
        pilotos = await getJson(montarUrl('drivers', { session_key: chave }));
    } catch (erro) {
        console.error('[F1 TrackPass][OpenF1] Falha ao consultar pilotos da sessão ' + chave + ': ' + erro.message);
        throw erro;
    }

    const listaPilotos = Array.isArray(pilotos) ? pilotos : [];
    const nomesRetornados = [...new Set(listaPilotos.map(piloto => piloto.team_name).filter(Boolean))];
    const pilotosEquipe = listaPilotos.filter(piloto => equipeCorresponde(piloto.team_name, aliasesEquipe));

    if (!pilotosEquipe.length) {
        console.warn('[F1 TrackPass][OpenF1] Nenhum piloto corresponde à equipe ' + nomeExibicaoEquipe + ' na sessão ' + chave + '. Aliases testados: ' + aliasesEquipe.join(' | ') + '. Equipes retornadas pela API: ' + (nomesRetornados.join(' | ') || 'nenhuma') + '.');
        return null;
    }

    await esperar(350);
    const voltas = await consultarOpcional('laps', chave);
    await esperar(350);
    const posicoes = await consultarOpcional('position', chave);
    await esperar(350);
    const stints = await consultarOpcional('stints', chave);
    await esperar(350);
    const pitStops = await consultarOpcional('pit', chave);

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
            headshotUrl: piloto.headshot_url || null,
            teamName: piloto.team_name || nomeExibicaoEquipe,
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

    const totalRegistros = { laps: voltas.length, positions: posicoes.length, stints: stints.length, pitStops: pitStops.length };
    console.log('[F1 TrackPass][OpenF1] Sessão ' + chave + ' carregada para ' + nomeExibicaoEquipe + '. Registros: ' + JSON.stringify(totalRegistros));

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
        dataCounts: totalRegistros,
        fetchedAt: new Date().toISOString()
    };
}


const NACIONALIDADES_F1 = {
    RUS: 'Britânica', ANT: 'Italiana', LEC: 'Monegasca', HAM: 'Britânica',
    NOR: 'Britânica', PIA: 'Australiana', VER: 'Neerlandesa', HAD: 'Francesa',
    LAW: 'Neozelandesa', LIN: 'Britânica', GAS: 'Francesa', COL: 'Argentina',
    CAM: 'Brasileira', BEA: 'Britânica', HUL: 'Alemã', BOR: 'Brasileira',
    PER: 'Mexicana', BOT: 'Finlandesa', ALB: 'Tailandesa', SAI: 'Espanhola',
    STR: 'Canadense', ALO: 'Espanhola'
};

const FOTOS_OFICIAIS_F1 = {
    CAM: 'https://cdn-6.motorsport.com/images/amp/6lmdkBj0/s1000/rafael-camara-pilota-fda.webp',
    // Retrato oficial do perfil de Arvid Lindblad na Formula1.com.
    LIN: 'https://media.formula1.com/image/upload/c_fill%2Cw_720/q_auto/v1740000001/common/f1/2026/racingbulls/arvlin01/2026racingbullsarvlin01right.webp'
};

function obterFotoPiloto(piloto) {
    const codigo = String(piloto.name_acronym || '').toUpperCase();
    const fotoApi = piloto.headshot_url || null;

    // Mantém a foto personalizada de Câmara. Para os demais pilotos, usa
    // diretamente o retrato fornecido pela OpenF1, inclusive URLs de fallback,
    // evitando transformar a fotografia em null e fazê-la desaparecer do grid.
    return FOTOS_OFICIAIS_F1[codigo] || fotoApi;
}

function obterNacionalidadePiloto(piloto) {
    const codigo = String(piloto.name_acronym || '').toUpperCase();
    return NACIONALIDADES_F1[codigo] || null;
}

async function buscarGridCompleto(ano) {
    const sessoes = await getJson(montarUrl('sessions', { year: ano }));
    const agora = Date.now();
    const sessao = (Array.isArray(sessoes) ? sessoes : [])
        .filter(item => item.date_end && Date.parse(item.date_end) <= agora)
        .sort((a, b) => Date.parse(b.date_end) - Date.parse(a.date_end))[0];
    if (!sessao) return { session: null, drivers: [] };

    const resposta = await getJson(montarUrl('drivers', { session_key: sessao.session_key }));
    const drivers = (Array.isArray(resposta) ? resposta : []).map(piloto => ({
        number: Number(piloto.driver_number) || piloto.driver_number || '—',
        fullName: piloto.full_name || [piloto.first_name, piloto.last_name].filter(Boolean).join(' ') || 'Piloto',
        acronym: piloto.name_acronym || '',
        teamName: piloto.team_name || 'Equipe não informada',
        headshotUrl: obterFotoPiloto(piloto),
        country_code: piloto.country_code || null,
        nationality: obterNacionalidadePiloto(piloto)
    }));
    return {
        session: {
            key: sessao.session_key,
            name: sessao.session_name || 'Sessão',
            circuit: sessao.circuit_short_name || 'Circuito não informado',
            country: sessao.country_name || ''
        },
        drivers
    };
}

module.exports = { buscarUltimaSessaoDaEquipe, buscarGridCompleto };
