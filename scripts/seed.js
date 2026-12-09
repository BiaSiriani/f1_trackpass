/*
 * Gera um banco de dados inicial de demonstração no SQLite.
 *
 * Uso:
 *   npm run seed            # cria os dados apenas se o banco estiver vazio
 *   npm run seed -- --force # sobrescreve o banco atual
 *
 * A senha de todos os usuários de demonstração vem de SEED_DEFAULT_PASSWORD
 * (padrão: f1trackpass).
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

require('../config/env');

const { lerBanco, salvarBanco, SQLITE_PATH } = require('../services/database');
const FORCAR = process.argv.includes('--force');

async function main() {
    if (!FORCAR) {
        const atual = await lerBanco();
        if (atual.usuarios.length) {
            console.log('O banco SQLite já possui usuários. Use "npm run seed -- --force" para recriá-lo.');
            return;
        }
    }

    const senha = process.env.SEED_DEFAULT_PASSWORD || 'f1trackpass';
    if (senha.length < 8) {
        console.error('SEED_DEFAULT_PASSWORD deve ter no mínimo 8 caracteres.');
        process.exit(1);
    }

    const hash = await bcrypt.hash(senha, 12);
    const agora = new Date().toISOString();

    const organizacoes = [
        { id: 1, nome: 'Scuderia Ferrari', tipo: 'Equipe' },
        { id: 2, nome: 'Red Bull Racing', tipo: 'Equipe' },
        { id: 3, nome: 'Mercedes-AMG Petronas', tipo: 'Equipe' },
        { id: 4, nome: 'McLaren F1 Team', tipo: 'Equipe' },
        { id: 5, nome: 'Aston Martin F1', tipo: 'Equipe' },
        { id: 6, nome: 'Sky Sports F1', tipo: 'Imprensa' },
        { id: 7, nome: 'BandSports Brasil', tipo: 'Imprensa' },
        { id: 8, nome: 'Espectador Oficial (Ingresso)', tipo: 'Publico' }
    ];

    const usuarios = [
        { id: 1, usuario: 'admin', senha: hash, tipo_perfil: 'adm', nome_exibicao: 'Diretor de Prova (FIA)', ativo: true },
        { id: 2, usuario: 'ferrari', senha: hash, tipo_perfil: 'equipe', organizacao_id: 1, nome_exibicao: 'Gestor Scuderia Ferrari', ativo: true },
        { id: 3, usuario: 'redbull', senha: hash, tipo_perfil: 'equipe', organizacao_id: 2, nome_exibicao: 'Gestor Red Bull Racing', ativo: true },
        { id: 4, usuario: 'mercedes', senha: hash, tipo_perfil: 'equipe', organizacao_id: 3, nome_exibicao: 'Gestor Mercedes', ativo: true },
        { id: 5, usuario: 'mclaren', senha: hash, tipo_perfil: 'equipe', organizacao_id: 4, nome_exibicao: 'Gestor McLaren', ativo: true },
        { id: 6, usuario: 'astonmartin', senha: hash, tipo_perfil: 'equipe', organizacao_id: 5, nome_exibicao: 'Gestor Aston Martin', ativo: true },
        { id: 7, usuario: 'imprensa', senha: hash, tipo_perfil: 'imprensa', nome_exibicao: 'Central de Mídia Oficial', ativo: true },
        { id: 8, usuario: 'admin.imprensa', senha: hash, tipo_perfil: 'admin_imprensa', nome_exibicao: 'Administrador da Imprensa', ativo: true },
        {
            id: 9,
            usuario: 'fa@f1.com',
            senha: hash,
            tipo_perfil: 'publico',
            nome_exibicao: 'Torcedor Demo',
            setor: 'Arquibancada Principal - Setor A',
            codigo_ingresso: 'TKT-9001',
            cpf: '52998224725',
            ativo: true
        }
    ];

    const credenciados = [
        { id: 1, nome_completo: 'Charles Leclerc', documento: 'F1-PASS-016', funcao: 'Piloto Oficial', organizacao_id: 1, zona: 'Pit Lane / Paddock' },
        { id: 2, nome_completo: 'Lewis Hamilton', documento: 'F1-PASS-044', funcao: 'Piloto Oficial', organizacao_id: 1, zona: 'Pit Lane / Paddock' },
        { id: 3, nome_completo: 'Max Verstappen', documento: 'F1-PASS-001', funcao: 'Piloto Oficial', organizacao_id: 2, zona: 'Pit Lane / Paddock' },
        { id: 4, nome_completo: 'Liam Lawson', documento: 'F1-PASS-030', funcao: 'Piloto Oficial', organizacao_id: 2, zona: 'Pit Lane / Paddock' },
        { id: 5, nome_completo: 'George Russell', documento: 'F1-PASS-063', funcao: 'Piloto Oficial', organizacao_id: 3, zona: 'Pit Lane / Paddock' },
        { id: 6, nome_completo: 'Kimi Antonelli', documento: 'F1-PASS-012', funcao: 'Piloto Oficial', organizacao_id: 3, zona: 'Pit Lane / Paddock' },
        { id: 7, nome_completo: 'Lando Norris', documento: 'F1-PASS-004', funcao: 'Piloto Oficial', organizacao_id: 4, zona: 'Pit Lane / Paddock' },
        { id: 8, nome_completo: 'Oscar Piastri', documento: 'F1-PASS-081', funcao: 'Piloto Oficial', organizacao_id: 4, zona: 'Pit Lane / Paddock' },
        { id: 9, nome_completo: 'Fernando Alonso', documento: 'F1-PASS-014', funcao: 'Piloto Oficial', organizacao_id: 5, zona: 'Pit Lane / Paddock' },
        { id: 10, nome_completo: 'Lance Stroll', documento: 'F1-PASS-018', funcao: 'Piloto Oficial', organizacao_id: 5, zona: 'Pit Lane / Paddock' },
        { id: 11, nome_completo: 'Martin Brundle', documento: 'F1-PRESS-101', funcao: 'Jornalista / Repórter', organizacao_id: 6, zona: 'Sala de Imprensa' },
        { id: 12, nome_completo: 'Mariana Becker', documento: 'F1-PRESS-102', funcao: 'Repórter de Pista', organizacao_id: 7, zona: 'Sala de Imprensa' },
        { id: 13, nome_completo: 'Torcedor Demo', documento: 'TKT-9001', funcao: 'Espectador', organizacao_id: 8, zona: 'Arquibancada Principal - Setor A', setor_id: 'principal-a', valor_centavos: 180000, pedido_id: 'pedido-demo', usuario_id: 9, cpf: '52998224725', portador_nome: 'Torcedor Demo' }
    ];

    const circuitoId = crypto.randomUUID();

    const banco = {
        organizacoes,
        usuarios,
        coletivas: [
            { horario: '14:00', local: 'Media Center - Sala 1', participantes: 'Charles Leclerc, Max Verstappen, Lando Norris', tema: 'Pré-Classificação' },
            { horario: '16:30', local: 'Paddock Media Pen', participantes: 'Chefes de Equipe', tema: 'Atualizações Técnicas e Estratégias' }
        ],
        credenciados,
        solicitacoes: [],
        pedidos: [
            {
                id: 'pedido-demo',
                codigo: 'PED-DEMO01',
                usuario_id: 9,
                circuito_id: circuitoId,
                circuito_nome: 'Autódromo José Carlos Pace (Interlagos)',
                setor_id: 'principal-a',
                setor_nome: 'Arquibancada Principal - Setor A',
                quantidade: 1,
                valor_unitario_centavos: 180000,
                valor_total_centavos: 180000,
                status: 'pago',
                comprador_nome: 'Torcedor Demo',
                comprador_email: 'fa@f1.com',
                cpf: '52998224725',
                criado_em: agora,
                expira_em: null,
                pago_em: agora
            }
        ],
        auditoria: [
            {
                id: crypto.randomUUID(),
                usuario_id: 1,
                usuario: 'Diretor de Prova (FIA)',
                acao: 'banco de demonstração criado',
                detalhes: 'Dados iniciais gerados por npm run seed',
                criado_em: agora
            }
        ],
        circuitos: [
            {
                id: circuitoId,
                nome: 'Autódromo José Carlos Pace (Interlagos)',
                cidade: 'São Paulo',
                pais: 'Brasil',
                comprimento: '4,309 km',
                curvas: '15',
                mapa_url: '',
                media_center: 'Media Center - Prédio principal',
                paddock: 'Paddock - Acesso pelo portão 2',
                pit_lane: 'Pit Lane - Nível do box',
                orientacoes: 'Credenciamento na entrada principal. Apresente documento e credencial.',
                data_inicio: '2026-11-06',
                data_fim: '2026-11-08',
                ativo: true
            }
        ],
        agenda_imprensa: [
            {
                id: crypto.randomUUID(),
                circuito_id: circuitoId,
                titulo: 'Coletiva de pilotos',
                categoria: 'Coletiva',
                data: '2026-11-06',
                horario: '14:00',
                participantes: 'Pilotos das equipes',
                local: 'Media Center - Sala 1',
                status: 'Agendado',
                publicada: true,
                criado_em: agora,
                publicada_em: agora,
                autor_id: 8,
                autor_nome: 'Administrador da Imprensa'
            }
        ],
        noticias: [
            {
                id: crypto.randomUUID(),
                circuito_id: circuitoId,
                titulo: 'Boas-vindas ao Media Center',
                categoria: 'Comunicado',
                resumo: 'Informações oficiais de credenciamento e acesso para a imprensa.',
                conteudo: 'Todo profissional de imprensa deve retirar a credencial no balcão oficial e apresentar documento com foto.',
                imagem_url: '',
                publicada: true,
                criado_em: agora,
                publicada_em: agora,
                autor_id: 8,
                autor_nome: 'Administrador da Imprensa'
            }
        ]
    };

    await salvarBanco(banco);

    console.log('Banco de demonstração criado em ' + SQLITE_PATH);
    console.log('Usuários: admin, ferrari, redbull, mercedes, mclaren, astonmartin, imprensa, admin.imprensa, fa@f1.com');
    console.log('Senha padrão: ' + senha);
}

main().catch(err => {
    console.error('Falha ao gerar o banco:', err);
    process.exit(1);
});
