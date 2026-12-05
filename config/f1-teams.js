/*
 * Mapeamento das escuderias da temporada 2026 para as fontes gratuitas.
 * organizationNames aceita os nomes usados no cadastro local do F1 TrackPass.
 * openF1TeamName identifica a equipe no endpoint de pilotos da OpenF1.
 * jolpicaConstructorId identifica o construtor na API compatível com Ergast.
 */
module.exports = [
    {
        id: 'mclaren',
        organizationNames: ['McLaren F1 Team', 'McLaren', 'McLaren Mastercard F1 Team'],
        openF1TeamName: 'McLaren',
        jolpicaConstructorId: 'mclaren'
    },
    {
        id: 'ferrari',
        organizationNames: ['Scuderia Ferrari', 'Ferrari', 'Scuderia Ferrari HP'],
        openF1TeamName: 'Ferrari',
        jolpicaConstructorId: 'ferrari'
    },
    {
        id: 'red_bull',
        organizationNames: ['Red Bull Racing', 'Oracle Red Bull Racing', 'Red Bull'],
        openF1TeamName: 'Red Bull Racing',
        jolpicaConstructorId: 'red_bull'
    },
    {
        id: 'mercedes',
        organizationNames: [
            'Mercedes-AMG Petronas',
            'Mercedes',
            'Mercedes-AMG PETRONAS Formula One Team'
        ],
        openF1TeamName: 'Mercedes',
        jolpicaConstructorId: 'mercedes'
    },
    {
        id: 'aston_martin',
        organizationNames: [
            'Aston Martin F1',
            'Aston Martin',
            'Aston Martin Aramco Formula One Team'
        ],
        openF1TeamName: 'Aston Martin',
        jolpicaConstructorId: 'aston_martin'
    },
    {
        id: 'alpine',
        organizationNames: [
            'BWT Alpine Formula One Team',
            'Alpine',
            'BWT Alpine F1 Team'
        ],
        openF1TeamName: 'Alpine',
        jolpicaConstructorId: 'alpine'
    },
    {
        id: 'williams',
        organizationNames: [
            'Atlassian Williams F1 Team',
            'Williams',
            'Atlassian Williams'
        ],
        openF1TeamName: 'Williams',
        jolpicaConstructorId: 'williams'
    },
    {
        id: 'haas',
        organizationNames: [
            'TGR Haas F1 Team',
            'Haas',
            'Haas F1 Team'
        ],
        openF1TeamName: 'Haas',
        jolpicaConstructorId: 'haas'
    },
    {
        id: 'racing_bulls',
        organizationNames: [
            'Visa Cash App Racing Bulls Formula One Team',
            'Visa Cash App Racing Bulls F1 Team',
            'Racing Bulls'
        ],
        openF1TeamName: 'Racing Bulls',
        jolpicaConstructorId: 'rb'
    },
    {
        id: 'audi',
        organizationNames: [
            'Audi Revolut F1 Team',
            'Audi Revolut Formula One Team',
            'Audi'
        ],
        openF1TeamName: 'Audi',
        jolpicaConstructorId: 'audi'
    },
    {
        id: 'cadillac',
        organizationNames: [
            'Cadillac Formula 1 Team',
            'Cadillac F1 Team',
            'Cadillac'
        ],
        openF1TeamName: 'Cadillac',
        jolpicaConstructorId: 'cadillac'
    }
];
