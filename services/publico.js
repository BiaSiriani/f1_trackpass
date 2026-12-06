const { lerBanco } = require('./database');
const { SETORES, formatarPreco } = require('../config/ingressos');

function ordenarEventos(lista) {
    return lista.slice().sort((a, b) =>
        (String(a.data || '') + String(a.horario || '')).localeCompare(String(b.data || '') + String(b.horario || ''))
    );
}

function ordenarNoticias(lista) {
    return lista.slice().sort((a, b) =>
        String(b.publicada_em || b.criado_em || '').localeCompare(String(a.publicada_em || a.criado_em || ''))
    );
}

function hojeISO() {
    return new Date().toISOString().slice(0, 10);
}

async function carregarSitePublico() {
    const db = await lerBanco();
    const circuitos = db.circuitos || [];
    const gpAtivo = circuitos.find(c => c.ativo) || null;

    const agenda = ordenarEventos(
        (db.agenda_imprensa || []).filter(evento =>
            evento.publicada !== false &&
            (!gpAtivo || String(evento.circuito_id) === String(gpAtivo.id))
        )
    );

    const noticias = ordenarNoticias(
        (db.noticias || []).filter(noticia =>
            noticia.publicada !== false &&
            (!gpAtivo || !noticia.circuito_id || String(noticia.circuito_id) === String(gpAtivo.id))
        )
    );

    const hoje = hojeISO();
    const proximoEvento = agenda.find(evento => String(evento.data || '') >= hoje) || agenda[0] || null;

    return {
        gpAtivo,
        circuitos,
        agenda,
        noticias,
        proximoEvento,
        setores: SETORES.map(setor => ({
            ...setor,
            precoFormatado: formatarPreco(setor.precoCentavos)
        }))
    };
}

module.exports = { carregarSitePublico };
