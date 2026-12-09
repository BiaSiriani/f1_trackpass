const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Database = require('better-sqlite3');

/*
 * Camada de persistência SQLite.
 *
 * Durante esta etapa mantemos a API histórica `lerBanco()` / `salvarBanco(db)`
 * para não reescrever todas as rotas de uma vez. O schema já é normalizado e
 * toda gravação acontece em uma transação imediata. A serialização das rotas
 * de escrita é feita pelo middleware `serializarEscritas`.
 *
 * Próxima evolução: substituir os acessos por repositórios e consultas
 * específicas, eliminando o carregamento/gravação do banco inteiro.
 */

const SQLITE_PATH = process.env.SQLITE_PATH
    ? path.resolve(process.env.SQLITE_PATH)
    : process.env.DB_PATH
        ? path.resolve(process.env.DB_PATH.replace(/\.json$/i, '.sqlite'))
        : path.join(__dirname, '..', 'data', 'f1-trackpass.sqlite');

const JSON_MIGRATION_PATH = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(__dirname, '..', 'database.json');

fs.mkdirSync(path.dirname(SQLITE_PATH), { recursive: true });

const sqlite = new Database(SQLITE_PATH);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('synchronous = NORMAL');
sqlite.pragma('busy_timeout = 5000');
sqlite.pragma('foreign_keys = OFF');

function criarSchema() {
    sqlite.exec(`
        CREATE TABLE IF NOT EXISTS meta (
            chave TEXT PRIMARY KEY,
            valor TEXT
        );

        CREATE TABLE IF NOT EXISTS organizacoes (
            id TEXT PRIMARY KEY,
            nome TEXT NOT NULL,
            tipo TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS usuarios (
            id TEXT PRIMARY KEY,
            usuario TEXT NOT NULL COLLATE NOCASE UNIQUE,
            senha TEXT NOT NULL,
            tipo_perfil TEXT NOT NULL,
            nome_exibicao TEXT NOT NULL,
            organizacao_id TEXT,
            ativo INTEGER NOT NULL DEFAULT 1,
            codigo_ingresso TEXT,
            setor TEXT,
            setor_id TEXT,
            valor_centavos INTEGER,
            cpf TEXT
        );

        CREATE TABLE IF NOT EXISTS coletivas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            horario TEXT,
            local TEXT,
            participantes TEXT,
            tema TEXT
        );

        CREATE TABLE IF NOT EXISTS credenciados (
            id TEXT PRIMARY KEY,
            nome_completo TEXT NOT NULL,
            documento TEXT NOT NULL UNIQUE,
            funcao TEXT,
            organizacao_id TEXT,
            zona TEXT,
            setor_id TEXT,
            valor_centavos INTEGER,
            pedido_id TEXT,
            usuario_id TEXT,
            cpf TEXT,
            portador_nome TEXT,
            checkin_em TEXT,
            checkin_por TEXT
        );

        CREATE TABLE IF NOT EXISTS solicitacoes (
            id TEXT PRIMARY KEY,
            organizacao_id TEXT,
            usuario_id TEXT,
            solicitante TEXT,
            tipo TEXT,
            credenciado_id TEXT,
            dados TEXT,
            nome_referencia TEXT,
            status TEXT,
            justificativa TEXT,
            criado_em TEXT,
            analisado_em TEXT,
            analisado_por TEXT
        );

        CREATE TABLE IF NOT EXISTS auditoria (
            id TEXT PRIMARY KEY,
            usuario_id TEXT,
            usuario TEXT,
            acao TEXT,
            detalhes TEXT,
            criado_em TEXT
        );

        CREATE TABLE IF NOT EXISTS circuitos (
            id TEXT PRIMARY KEY,
            nome TEXT NOT NULL,
            cidade TEXT,
            pais TEXT,
            comprimento TEXT,
            curvas TEXT,
            mapa_url TEXT,
            media_center TEXT,
            paddock TEXT,
            pit_lane TEXT,
            orientacoes TEXT,
            data_inicio TEXT,
            data_fim TEXT,
            temporada INTEGER,
            mapa_lat REAL,
            mapa_lon REAL,
            mapa_zoom INTEGER,
            mapa_layout_url TEXT,
            mapa_fonte TEXT,
            ativo INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS agenda_imprensa (
            id TEXT PRIMARY KEY,
            circuito_id TEXT,
            titulo TEXT,
            categoria TEXT,
            data TEXT,
            horario TEXT,
            horario_fim TEXT,
            descricao TEXT,
            tipo_horario TEXT,
            participantes TEXT,
            local TEXT,
            status TEXT,
            publicada INTEGER NOT NULL DEFAULT 1,
            criado_em TEXT,
            publicada_em TEXT,
            atualizado_em TEXT,
            autor_id TEXT,
            autor_nome TEXT
        );

        CREATE TABLE IF NOT EXISTS noticias (
            id TEXT PRIMARY KEY,
            circuito_id TEXT,
            titulo TEXT,
            categoria TEXT,
            resumo TEXT,
            conteudo TEXT,
            imagem_url TEXT,
            subtitulo TEXT,
            fontes TEXT,
            tags TEXT,
            publico TEXT NOT NULL DEFAULT 'imprensa',
            destaque INTEGER NOT NULL DEFAULT 0,
            tempo_leitura INTEGER,
            imagem_credito TEXT,
            publicada INTEGER NOT NULL DEFAULT 1,
            criado_em TEXT,
            publicada_em TEXT,
            atualizado_em TEXT,
            autor_id TEXT,
            autor_nome TEXT
        );

        CREATE TABLE IF NOT EXISTS pedidos (
            id TEXT PRIMARY KEY,
            codigo TEXT NOT NULL UNIQUE,
            usuario_id TEXT,
            circuito_id TEXT,
            circuito_nome TEXT,
            setor_id TEXT,
            setor_nome TEXT,
            quantidade INTEGER NOT NULL DEFAULT 1,
            valor_unitario_centavos INTEGER,
            valor_total_centavos INTEGER,
            status TEXT NOT NULL,
            comprador_nome TEXT,
            comprador_email TEXT,
            cpf TEXT,
            criado_em TEXT,
            expira_em TEXT,
            pago_em TEXT,
            pix_payload TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_usuarios_organizacao ON usuarios(organizacao_id);
        CREATE INDEX IF NOT EXISTS idx_usuarios_codigo ON usuarios(codigo_ingresso);
        CREATE INDEX IF NOT EXISTS idx_credenciados_usuario ON credenciados(usuario_id);
        CREATE INDEX IF NOT EXISTS idx_credenciados_pedido ON credenciados(pedido_id);
        CREATE INDEX IF NOT EXISTS idx_credenciados_cpf ON credenciados(cpf);
        CREATE INDEX IF NOT EXISTS idx_pedidos_usuario ON pedidos(usuario_id);
        CREATE INDEX IF NOT EXISTS idx_pedidos_cpf ON pedidos(cpf);
        CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status);
        CREATE INDEX IF NOT EXISTS idx_agenda_circuito ON agenda_imprensa(circuito_id);
        CREATE INDEX IF NOT EXISTS idx_noticias_circuito ON noticias(circuito_id);
        CREATE INDEX IF NOT EXISTS idx_solicitacoes_status ON solicitacoes(status);
    `);

    sqlite.prepare("INSERT OR IGNORE INTO meta (chave, valor) VALUES ('schema_version', '1')").run();
    sqlite.prepare("UPDATE meta SET valor = '2' WHERE chave = 'schema_version'").run();
}

criarSchema();

/*
 * Migração idempotente para bancos criados antes das colunas de check-in.
 * CREATE TABLE IF NOT EXISTS não adiciona colunas em tabelas existentes.
 */
function migrarColunasCheckin() {
    const colunas = sqlite.prepare('PRAGMA table_info(credenciados)').all().map(coluna => coluna.name);
    if (!colunas.includes('checkin_em')) {
        sqlite.exec('ALTER TABLE credenciados ADD COLUMN checkin_em TEXT');
    }
    if (!colunas.includes('checkin_por')) {
        sqlite.exec('ALTER TABLE credenciados ADD COLUMN checkin_por TEXT');
    }
}
migrarColunasCheckin();

// Migração aditiva e idempotente do Media Center (não recria nem apaga registros).
function migrarColunasMediaCenter() {
    const adicionar = (tabela, coluna, definicao) => {
        const existentes = sqlite.prepare('PRAGMA table_info(' + tabela + ')').all().map(item => item.name);
        if (!existentes.includes(coluna)) sqlite.exec('ALTER TABLE ' + tabela + ' ADD COLUMN ' + coluna + ' ' + definicao);
    };
    adicionar('circuitos', 'temporada', 'INTEGER');
    adicionar('circuitos', 'mapa_lat', 'REAL');
    adicionar('circuitos', 'mapa_lon', 'REAL');
    adicionar('circuitos', 'mapa_zoom', 'INTEGER');
    adicionar('circuitos', 'mapa_layout_url', 'TEXT');
    adicionar('circuitos', 'mapa_fonte', 'TEXT');
    adicionar('noticias', 'subtitulo', 'TEXT');
    adicionar('noticias', 'fontes', 'TEXT');
    adicionar('noticias', 'tags', 'TEXT');
    adicionar('noticias', 'publico', "TEXT NOT NULL DEFAULT 'imprensa'");
    adicionar('noticias', 'destaque', 'INTEGER NOT NULL DEFAULT 0');
    adicionar('noticias', 'tempo_leitura', 'INTEGER');
    adicionar('noticias', 'imagem_credito', 'TEXT');
    adicionar('agenda_imprensa', 'horario_fim', 'TEXT');
    adicionar('agenda_imprensa', 'descricao', 'TEXT');
    adicionar('agenda_imprensa', 'tipo_horario', 'TEXT');
}
migrarColunasMediaCenter();

function texto(valor) {
    return valor === undefined || valor === null ? null : String(valor);
}

function textoObrigatorio(valor, padrao = '') {
    return valor === undefined || valor === null ? padrao : String(valor);
}

function inteiro(valor) {
    if (valor === undefined || valor === null || valor === '') return null;
    const numero = Number(valor);
    return Number.isFinite(numero) ? Math.trunc(numero) : null;
}

function booleano(valor, padrao = false) {
    if (valor === undefined || valor === null) return padrao ? 1 : 0;
    return valor ? 1 : 0;
}

function jsonTexto(valor) {
    try {
        return JSON.stringify(valor && typeof valor === 'object' ? valor : {});
    } catch (_) {
        return '{}';
    }
}

function jsonValor(valor) {
    if (!valor) return {};
    try {
        const convertido = JSON.parse(valor);
        return convertido && typeof convertido === 'object' ? convertido : {};
    } catch (_) {
        return {};
    }
}

const inserirOrganizacao = sqlite.prepare(
    'INSERT INTO organizacoes (id, nome, tipo) VALUES (@id, @nome, @tipo)'
);
const inserirUsuario = sqlite.prepare(`
    INSERT INTO usuarios (
        id, usuario, senha, tipo_perfil, nome_exibicao, organizacao_id, ativo,
        codigo_ingresso, setor, setor_id, valor_centavos, cpf
    ) VALUES (
        @id, @usuario, @senha, @tipo_perfil, @nome_exibicao, @organizacao_id, @ativo,
        @codigo_ingresso, @setor, @setor_id, @valor_centavos, @cpf
    )
`);
const inserirColetiva = sqlite.prepare(
    'INSERT INTO coletivas (horario, local, participantes, tema) VALUES (@horario, @local, @participantes, @tema)'
);
const inserirCredenciado = sqlite.prepare(`
    INSERT INTO credenciados (
        id, nome_completo, documento, funcao, organizacao_id, zona, setor_id,
        valor_centavos, pedido_id, usuario_id, cpf, portador_nome, checkin_em, checkin_por
    ) VALUES (
        @id, @nome_completo, @documento, @funcao, @organizacao_id, @zona, @setor_id,
        @valor_centavos, @pedido_id, @usuario_id, @cpf, @portador_nome, @checkin_em, @checkin_por
    )
`);
const inserirSolicitacao = sqlite.prepare(`
    INSERT INTO solicitacoes (
        id, organizacao_id, usuario_id, solicitante, tipo, credenciado_id, dados,
        nome_referencia, status, justificativa, criado_em, analisado_em, analisado_por
    ) VALUES (
        @id, @organizacao_id, @usuario_id, @solicitante, @tipo, @credenciado_id, @dados,
        @nome_referencia, @status, @justificativa, @criado_em, @analisado_em, @analisado_por
    )
`);
const inserirAuditoria = sqlite.prepare(`
    INSERT INTO auditoria (id, usuario_id, usuario, acao, detalhes, criado_em)
    VALUES (@id, @usuario_id, @usuario, @acao, @detalhes, @criado_em)
`);
const inserirCircuito = sqlite.prepare(`
    INSERT INTO circuitos (
        id, nome, cidade, pais, comprimento, curvas, mapa_url, media_center,
        paddock, pit_lane, orientacoes, data_inicio, data_fim, temporada, mapa_lat, mapa_lon, mapa_zoom, mapa_layout_url, mapa_fonte, ativo
    ) VALUES (
        @id, @nome, @cidade, @pais, @comprimento, @curvas, @mapa_url, @media_center,
        @paddock, @pit_lane, @orientacoes, @data_inicio, @data_fim, @temporada, @mapa_lat, @mapa_lon, @mapa_zoom, @mapa_layout_url, @mapa_fonte, @ativo
    )
`);
const inserirAgenda = sqlite.prepare(`
    INSERT INTO agenda_imprensa (
        id, circuito_id, titulo, categoria, data, horario, horario_fim, descricao, tipo_horario, participantes, local,
        status, publicada, criado_em, publicada_em, atualizado_em, autor_id, autor_nome
    ) VALUES (
        @id, @circuito_id, @titulo, @categoria, @data, @horario, @horario_fim, @descricao, @tipo_horario, @participantes, @local,
        @status, @publicada, @criado_em, @publicada_em, @atualizado_em, @autor_id, @autor_nome
    )
`);
const inserirNoticia = sqlite.prepare(`
    INSERT INTO noticias (
        id, circuito_id, titulo, categoria, resumo, conteudo, imagem_url, subtitulo, fontes, tags, publico, destaque, tempo_leitura, imagem_credito,
        publicada, criado_em, publicada_em, atualizado_em, autor_id, autor_nome
    ) VALUES (
        @id, @circuito_id, @titulo, @categoria, @resumo, @conteudo, @imagem_url, @subtitulo, @fontes, @tags, @publico, @destaque, @tempo_leitura, @imagem_credito,
        @publicada, @criado_em, @publicada_em, @atualizado_em, @autor_id, @autor_nome
    )
`);
const inserirPedido = sqlite.prepare(`
    INSERT INTO pedidos (
        id, codigo, usuario_id, circuito_id, circuito_nome, setor_id, setor_nome,
        quantidade, valor_unitario_centavos, valor_total_centavos, status,
        comprador_nome, comprador_email, cpf, criado_em, expira_em, pago_em, pix_payload
    ) VALUES (
        @id, @codigo, @usuario_id, @circuito_id, @circuito_nome, @setor_id, @setor_nome,
        @quantidade, @valor_unitario_centavos, @valor_total_centavos, @status,
        @comprador_nome, @comprador_email, @cpf, @criado_em, @expira_em, @pago_em, @pix_payload
    )
`);

const TABELAS_LIMPEZA = [
    'auditoria',
    'solicitacoes',
    'credenciados',
    'pedidos',
    'agenda_imprensa',
    'noticias',
    'circuitos',
    'coletivas',
    'usuarios',
    'organizacoes'
];

const executarGravacao = sqlite.transaction(dados => {
    for (const tabela of TABELAS_LIMPEZA) {
        sqlite.exec('DELETE FROM ' + tabela);
    }

    for (const organizacao of dados.organizacoes || []) {
        inserirOrganizacao.run({
            id: textoObrigatorio(organizacao.id),
            nome: textoObrigatorio(organizacao.nome),
            tipo: textoObrigatorio(organizacao.tipo)
        });
    }

    for (const usuario of dados.usuarios || []) {
        inserirUsuario.run({
            id: textoObrigatorio(usuario.id),
            usuario: textoObrigatorio(usuario.usuario),
            senha: textoObrigatorio(usuario.senha),
            tipo_perfil: textoObrigatorio(usuario.tipo_perfil),
            nome_exibicao: textoObrigatorio(usuario.nome_exibicao),
            organizacao_id: texto(usuario.organizacao_id),
            ativo: booleano(usuario.ativo, true),
            codigo_ingresso: texto(usuario.codigo_ingresso),
            setor: texto(usuario.setor),
            setor_id: texto(usuario.setor_id),
            valor_centavos: inteiro(usuario.valor_centavos),
            cpf: texto(usuario.cpf)
        });
    }

    for (const circuito of dados.circuitos || []) {
        inserirCircuito.run({
            id: textoObrigatorio(circuito.id),
            nome: textoObrigatorio(circuito.nome),
            cidade: texto(circuito.cidade),
            pais: texto(circuito.pais),
            comprimento: texto(circuito.comprimento),
            curvas: texto(circuito.curvas),
            mapa_url: texto(circuito.mapa_url),
            media_center: texto(circuito.media_center),
            paddock: texto(circuito.paddock),
            pit_lane: texto(circuito.pit_lane),
            orientacoes: texto(circuito.orientacoes),
            data_inicio: texto(circuito.data_inicio),
            data_fim: texto(circuito.data_fim),
            temporada: inteiro(circuito.temporada),
            mapa_lat: circuito.mapa_lat === null || circuito.mapa_lat === undefined || circuito.mapa_lat === '' ? null : Number.isFinite(Number(circuito.mapa_lat)) ? Number(circuito.mapa_lat) : null,
            mapa_lon: circuito.mapa_lon === null || circuito.mapa_lon === undefined || circuito.mapa_lon === '' ? null : Number.isFinite(Number(circuito.mapa_lon)) ? Number(circuito.mapa_lon) : null,
            mapa_zoom: inteiro(circuito.mapa_zoom),
            mapa_layout_url: texto(circuito.mapa_layout_url),
            mapa_fonte: texto(circuito.mapa_fonte),
            ativo: booleano(circuito.ativo, false)
        });
    }

    for (const coletiva of dados.coletivas || []) {
        inserirColetiva.run({
            horario: texto(coletiva.horario),
            local: texto(coletiva.local),
            participantes: texto(coletiva.participantes),
            tema: texto(coletiva.tema)
        });
    }

    for (const credenciado of dados.credenciados || []) {
        inserirCredenciado.run({
            id: textoObrigatorio(credenciado.id),
            nome_completo: textoObrigatorio(credenciado.nome_completo),
            documento: textoObrigatorio(credenciado.documento),
            funcao: texto(credenciado.funcao),
            organizacao_id: texto(credenciado.organizacao_id),
            zona: texto(credenciado.zona),
            setor_id: texto(credenciado.setor_id),
            valor_centavos: inteiro(credenciado.valor_centavos),
            pedido_id: texto(credenciado.pedido_id),
            usuario_id: texto(credenciado.usuario_id),
            cpf: texto(credenciado.cpf),
            portador_nome: texto(credenciado.portador_nome),
            checkin_em: texto(credenciado.checkin_em),
            checkin_por: texto(credenciado.checkin_por)
        });
    }

    for (const solicitacao of dados.solicitacoes || []) {
        inserirSolicitacao.run({
            id: textoObrigatorio(solicitacao.id),
            organizacao_id: texto(solicitacao.organizacao_id),
            usuario_id: texto(solicitacao.usuario_id),
            solicitante: texto(solicitacao.solicitante),
            tipo: texto(solicitacao.tipo),
            credenciado_id: texto(solicitacao.credenciado_id),
            dados: jsonTexto(solicitacao.dados),
            nome_referencia: texto(solicitacao.nome_referencia),
            status: texto(solicitacao.status),
            justificativa: texto(solicitacao.justificativa),
            criado_em: texto(solicitacao.criado_em),
            analisado_em: texto(solicitacao.analisado_em),
            analisado_por: texto(solicitacao.analisado_por)
        });
    }

    for (const evento of dados.agenda_imprensa || []) {
        inserirAgenda.run({
            id: textoObrigatorio(evento.id),
            circuito_id: texto(evento.circuito_id),
            titulo: texto(evento.titulo),
            categoria: texto(evento.categoria),
            data: texto(evento.data),
            horario: texto(evento.horario),
            horario_fim: texto(evento.horario_fim),
            descricao: texto(evento.descricao),
            tipo_horario: texto(evento.tipo_horario),
            participantes: texto(evento.participantes),
            local: texto(evento.local),
            status: texto(evento.status),
            publicada: booleano(evento.publicada, true),
            criado_em: texto(evento.criado_em),
            publicada_em: texto(evento.publicada_em),
            atualizado_em: texto(evento.atualizado_em),
            autor_id: texto(evento.autor_id),
            autor_nome: texto(evento.autor_nome)
        });
    }

    for (const noticia of dados.noticias || []) {
        inserirNoticia.run({
            id: textoObrigatorio(noticia.id),
            circuito_id: texto(noticia.circuito_id),
            titulo: texto(noticia.titulo),
            categoria: texto(noticia.categoria),
            resumo: texto(noticia.resumo),
            conteudo: texto(noticia.conteudo),
            imagem_url: texto(noticia.imagem_url),
            subtitulo: texto(noticia.subtitulo),
            fontes: texto(noticia.fontes),
            tags: texto(noticia.tags),
            publico: textoObrigatorio(noticia.publico, 'imprensa'),
            destaque: booleano(noticia.destaque, false),
            tempo_leitura: inteiro(noticia.tempo_leitura),
            imagem_credito: texto(noticia.imagem_credito),
            publicada: booleano(noticia.publicada, true),
            criado_em: texto(noticia.criado_em),
            publicada_em: texto(noticia.publicada_em),
            atualizado_em: texto(noticia.atualizado_em),
            autor_id: texto(noticia.autor_id),
            autor_nome: texto(noticia.autor_nome)
        });
    }

    for (const pedido of dados.pedidos || []) {
        inserirPedido.run({
            id: textoObrigatorio(pedido.id),
            codigo: textoObrigatorio(pedido.codigo),
            usuario_id: texto(pedido.usuario_id),
            circuito_id: texto(pedido.circuito_id),
            circuito_nome: texto(pedido.circuito_nome),
            setor_id: texto(pedido.setor_id),
            setor_nome: texto(pedido.setor_nome),
            quantidade: inteiro(pedido.quantidade) || 0,
            valor_unitario_centavos: inteiro(pedido.valor_unitario_centavos),
            valor_total_centavos: inteiro(pedido.valor_total_centavos),
            status: textoObrigatorio(pedido.status),
            comprador_nome: texto(pedido.comprador_nome),
            comprador_email: texto(pedido.comprador_email),
            cpf: texto(pedido.cpf),
            criado_em: texto(pedido.criado_em),
            expira_em: texto(pedido.expira_em),
            pago_em: texto(pedido.pago_em),
            pix_payload: texto(pedido.pix_payload)
        });
    }

    for (const registro of dados.auditoria || []) {
        inserirAuditoria.run({
            id: textoObrigatorio(registro.id),
            usuario_id: texto(registro.usuario_id),
            usuario: texto(registro.usuario),
            acao: texto(registro.acao),
            detalhes: texto(registro.detalhes),
            criado_em: texto(registro.criado_em)
        });
    }
});

function gravarBanco(dados) {
    executarGravacao.immediate(dados);
}

function importarJsonSeNecessario() {
    const total = sqlite.prepare('SELECT COUNT(*) AS total FROM usuarios').get();
    if (total.total > 0) return false;
    if (!fs.existsSync(JSON_MIGRATION_PATH)) return false;

    try {
        const conteudo = fs.readFileSync(JSON_MIGRATION_PATH, 'utf8');
        const dados = JSON.parse(conteudo);
        gravarBanco(dados);

        sqlite.prepare("INSERT OR REPLACE INTO meta (chave, valor) VALUES ('json_imported_from', ?)")
            .run(JSON_MIGRATION_PATH);

        console.log(`[SQLite] Dados importados de ${JSON_MIGRATION_PATH}`);
        return true;
    } catch (err) {
        console.error('[SQLite] Falha ao importar o JSON legado:', err.message);
        return false;
    }
}

importarJsonSeNecessario();

function mapearUsuario(linha) {
    return {
        ...linha,
        ativo: Boolean(linha.ativo)
    };
}

function mapearCircuito(linha) {
    return {
        ...linha,
        ativo: Boolean(linha.ativo)
    };
}

function mapearAgenda(linha) {
    return {
        ...linha,
        publicada: Boolean(linha.publicada)
    };
}

function mapearNoticia(linha) {
    return {
        ...linha,
        publicada: Boolean(linha.publicada),
        destaque: Boolean(linha.destaque),
        publico: linha.publico || 'imprensa'
    };
}

function mapearSolicitacao(linha) {
    return {
        ...linha,
        dados: jsonValor(linha.dados)
    };
}

function lerBanco() {
    return {
        organizacoes: sqlite.prepare('SELECT * FROM organizacoes ORDER BY nome COLLATE NOCASE').all(),
        usuarios: sqlite.prepare('SELECT * FROM usuarios ORDER BY nome_exibicao COLLATE NOCASE').all().map(mapearUsuario),
        coletivas: sqlite.prepare('SELECT * FROM coletivas ORDER BY id').all(),
        credenciados: sqlite.prepare('SELECT * FROM credenciados ORDER BY nome_completo COLLATE NOCASE').all(),
        solicitacoes: sqlite.prepare('SELECT * FROM solicitacoes ORDER BY criado_em DESC').all().map(mapearSolicitacao),
        auditoria: sqlite.prepare('SELECT * FROM auditoria ORDER BY criado_em DESC').all(),
        circuitos: sqlite.prepare('SELECT * FROM circuitos ORDER BY nome COLLATE NOCASE').all().map(mapearCircuito),
        agenda_imprensa: sqlite.prepare('SELECT * FROM agenda_imprensa ORDER BY data ASC, horario ASC').all().map(mapearAgenda),
        noticias: sqlite.prepare('SELECT * FROM noticias ORDER BY criado_em DESC').all().map(mapearNoticia),
        pedidos: sqlite.prepare('SELECT * FROM pedidos ORDER BY criado_em DESC').all()
    };
}

function salvarBanco(dados) {
    gravarBanco(dados);
}

async function migrarSenhasParaHash() {
    const db = lerBanco();
    let alterado = false;

    if (!db.usuarios.length) {
        console.warn('[aviso] Banco de dados sem usuários. Execute "npm run seed" para criar os dados iniciais.');
    }

    for (const user of db.usuarios) {
        if (user.senha && !user.senha.startsWith('$2')) {
            user.senha = await bcrypt.hash(user.senha, 10);
            alterado = true;
        }
    }

    if (alterado) {
        salvarBanco(db);
        console.log('Senhas antigas criptografadas com sucesso.');
    }
}

function gerarCodigoIngressoUnico(db) {
    let codigo;
    let duplicado = true;

    while (duplicado) {
        codigo = 'TKT-' + Math.floor(1000 + Math.random() * 9000);
        duplicado =
            db.usuarios.some(u => u.codigo_ingresso === codigo) ||
            db.credenciados.some(c => c.documento === codigo);
    }

    return codigo;
}

function gerarCodigoPedidoUnico(db) {
    const pedidos = db.pedidos || [];
    let codigo;

    do {
        codigo = 'PED-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    } while (pedidos.some(pedido => pedido.codigo === codigo));

    return codigo;
}

module.exports = {
    SQLITE_PATH,
    lerBanco,
    salvarBanco,
    migrarSenhasParaHash,
    gerarCodigoIngressoUnico,
    gerarCodigoPedidoUnico
};
