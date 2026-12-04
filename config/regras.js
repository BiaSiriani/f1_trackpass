const SETORES_INGRESSO_VALIDOS = [
    'Arquibancada Geral - Setor G',
    'Arquibancada Principal - Setor A',
    'Arquibancada Coberta - Setor M',
    'Paddock Club VIP'
];

const ZONAS_CREDENCIAL_VALIDAS = [
    'Pit Lane / Paddock',
    'Sala de Imprensa',
    'Paddock Club VIP',
    'Arquibancada Geral'
];

const PERMISSOES_ZONA_POR_TIPO = {
    Equipe: ['Pit Lane / Paddock', 'Sala de Imprensa', 'Paddock Club VIP', 'Arquibancada Geral'],
    Imprensa: ['Sala de Imprensa', 'Paddock Club VIP', 'Arquibancada Geral'],
    Publico: ['Paddock Club VIP', 'Arquibancada Geral']
};

module.exports = {
    SETORES_INGRESSO_VALIDOS,
    ZONAS_CREDENCIAL_VALIDAS,
    PERMISSOES_ZONA_POR_TIPO
};