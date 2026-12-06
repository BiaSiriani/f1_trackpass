require('./ambiente');

const bcrypt = require('bcryptjs');
const { lerBanco, salvarBanco } = require('../../services/database');

const SENHA_TESTE = 'senha-teste-123';
const HASH_TESTE = bcrypt.hashSync(SENHA_TESTE, 4);

function dataFutura(dias) {
    return new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function criarSnapshot() {
    const agora = new Date().toISOString();
    const circuitoId = 'gp-teste';

    const usuarios = [
        ['user-admin', 'admin', 'adm', 'Admin Teste', null],
        ['user-alfa', 'alfa', 'equipe', 'Gestor Alfa', 'org-alfa'],
        ['user-beta', 'beta', 'equipe', 'Gestor Beta', 'org-beta'],
        ['user-imprensa', 'imprensa', 'imprensa', 'Jornalista Gama', 'org-gama'],
        ['user-publico', 'publico', 'publico', 'Comprador Teste', null]
    ].map(([id, usuario, tipo_perfil, nome_exibicao, organizacao_id]) => ({
        id,
        usuario,
        senha: HASH_TESTE,
        tipo_perfil,
        nome_exibicao,
        organizacao_id,
        ativo: true
    }));

    return {
        organizacoes: [
            { id: 'org-alfa', nome: 'Equipe Alfa', tipo: 'Equipe' },
            { id: 'org-beta', nome: 'Equipe Beta', tipo: 'Equipe' },
            { id: 'org-gama', nome: 'Veículo Gama', tipo: 'Imprensa' },
            { id: 'org-publico', nome: 'Publico', tipo: 'Publico' }
        ],
        usuarios,
        credenciados: [
            {
                id: 'cred-alfa',
                nome_completo: 'Piloto Alfa',
                documento: 'PASS-ALFA',
                funcao: 'Piloto Oficial',
                organizacao_id: 'org-alfa',
                zona: 'Pit Lane / Paddock'
            },
            {
                id: 'cred-beta',
                nome_completo: 'Piloto Beta',
                documento: 'PASS-BETA',
                funcao: 'Piloto Oficial',
                organizacao_id: 'org-beta',
                zona: 'Pit Lane / Paddock'
            },
            {
                id: 'cred-gama',
                nome_completo: 'Jornalista Gama',
                documento: 'PASS-GAMA',
                funcao: 'Jornalista / Repórter',
                organizacao_id: 'org-gama',
                zona: 'Sala de Imprensa'
            }
        ],
        circuitos: [
            {
                id: circuitoId,
                nome: 'Autódromo de Teste',
                cidade: 'São Paulo',
                pais: 'Brasil',
                comprimento: '4,000 km',
                curvas: '12',
                mapa_url: '',
                media_center: 'Media Center de Teste',
                paddock: 'Paddock de Teste',
                pit_lane: 'Pit Lane de Teste',
                orientacoes: 'Apresente documento e credencial.',
                data_inicio: dataFutura(7),
                data_fim: dataFutura(9),
                ativo: true
            }
        ],
        agenda_imprensa: [
            {
                id: 'agenda-1',
                circuito_id: circuitoId,
                titulo: 'Coletiva de Teste',
                categoria: 'Coletiva',
                data: dataFutura(7),
                horario: '10:00',
                participantes: 'Pilotos das equipes',
                local: 'Media Center de Teste',
                status: 'Agendado',
                publicada: true,
                criado_em: agora,
                publicada_em: agora,
                autor_id: 'user-imprensa',
                autor_nome: 'Jornalista Gama'
            }
        ],
        noticias: [
            {
                id: 'noticia-1',
                circuito_id: circuitoId,
                titulo: 'Notícia de Teste',
                categoria: 'Comunicado',
                resumo: 'Resumo da notícia de teste.',
                conteudo: 'Conteúdo da notícia de teste.',
                imagem_url: '',
                publicada: true,
                criado_em: agora,
                publicada_em: agora,
                autor_id: 'user-admin',
                autor_nome: 'Admin Teste'
            }
        ],
        pedidos: [],
        solicitacoes: [],
        auditoria: [],
        coletivas: []
    };
}

function semearBanco() {
    salvarBanco(criarSnapshot());
}

function resetarBanco() {
    semearBanco();
}

function consultarBanco() {
    return lerBanco();
}

module.exports = {
    SENHA_TESTE,
    semearBanco,
    resetarBanco,
    consultarBanco
};
