/*
 * Configuração única dos setores de ingresso.
 * Preços em centavos para evitar problemas de ponto flutuante.
 */
const SETORES = [
    {
        id: 'geral-g',
        nome: 'Arquibancada Geral - Setor G',
        precoCentavos: 85000,
        descricao: 'Vista rápida e ambiente de arquibancada. A entrada mais acessível do evento.',
        cor: '#6b9ce8',
        icone: '▤'
    },
    {
        id: 'principal-a',
        nome: 'Arquibancada Principal - Setor A',
        precoCentavos: 180000,
        descricao: 'Visão frontal da reta principal, com cobertura parcial e telão.',
        cor: '#35b879',
        icone: '▦'
    },
    {
        id: 'coberta-m',
        nome: 'Arquibancada Coberta - Setor M',
        precoCentavos: 240000,
        descricao: 'Lugar coberto, próximo às curvas e com melhor proteção do sol e da chuva.',
        cor: '#e2b84f',
        icone: '⌂'
    },
    {
        id: 'paddock-vip',
        nome: 'Paddock Club VIP',
        precoCentavos: 1200000,
        descricao: 'Experiência premium com acesso ao Paddock Club, buffet e vista privilegiada.',
        cor: '#e10600',
        icone: '★'
    }
];

function formatarPreco(centavos) {
    return (Number(centavos) / 100).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

module.exports = { SETORES, formatarPreco };
