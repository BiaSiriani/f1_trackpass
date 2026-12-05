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
        openF1TeamNames: ['McLaren'],
        jolpicaConstructorId: 'mclaren'
    },
    {
        id: 'ferrari',
        organizationNames: ['Scuderia Ferrari', 'Ferrari', 'Scuderia Ferrari HP'],
        openF1TeamName: 'Ferrari',
        openF1TeamNames: ['Ferrari', 'Scuderia Ferrari'],
        jolpicaConstructorId: 'ferrari'
    },
    {
        id: 'red_bull',
        organizationNames: ['Red Bull Racing', 'Oracle Red Bull Racing', 'Red Bull'],
        openF1TeamName: 'Red Bull Racing',
        openF1TeamNames: ['Red Bull Racing', 'Oracle Red Bull Racing'],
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
        openF1TeamNames: ['Mercedes', 'Mercedes-AMG Petronas'],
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
        openF1TeamNames: ['Aston Martin', 'Aston Martin Aramco'],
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
        openF1TeamNames: ['Alpine', 'BWT Alpine'],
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
        openF1TeamNames: ['Williams', 'Atlassian Williams'],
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
        openF1TeamNames: ['Haas', 'TGR Haas'],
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
        openF1TeamNames: ['Racing Bulls', 'Visa Cash App Racing Bulls'],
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
        openF1TeamNames: ['Audi', 'Audi Revolut'],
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
        openF1TeamNames: ['Cadillac'],
        jolpicaConstructorId: 'cadillac'
    }
];
