const express = require('express');
const crypto = require('crypto');
const { lerBanco, salvarBanco } = require('../services/database');
const { autenticarUsuario, somenteAdmin } = require('../middlewares/auth');
const { buscarGridCompleto: buscarGridOpenF1 } = require('../services/f1/openf1');
const { buscarGridCompleto: buscarGridJolpica } = require('../services/f1/jolpica');

let cacheGridImprensa = { atualizadoEm: 0, drivers: [], fonte: 'Indisponível' };

async function obterGridImprensa() {
  if (cacheGridImprensa.drivers.length && Date.now() - cacheGridImprensa.atualizadoEm < 15 * 60 * 1000) {
    return cacheGridImprensa;
  }
  const ano = new Date().getUTCFullYear();
  try {
    const dados = await buscarGridOpenF1(ano);
    if (dados.drivers && dados.drivers.length) {
      cacheGridImprensa = { atualizadoEm: Date.now(), drivers: dados.drivers, fonte: 'OpenF1 · grid da última sessão concluída' };
      return cacheGridImprensa;
    }
  } catch (erro) {
    console.warn('[Media Center] OpenF1 indisponível para o grid completo:', erro.message);
  }
  try {
    const drivers = await buscarGridJolpica();
    cacheGridImprensa = { atualizadoEm: Date.now(), drivers, fonte: 'Jolpica · cadastro de pilotos' };
    return cacheGridImprensa;
  } catch (erro) {
    console.warn('[Media Center] Jolpica indisponível para o grid completo:', erro.message);
    return { atualizadoEm: Date.now(), drivers: [], fonte: 'Fontes gratuitas indisponíveis' };
  }
}

const router = express.Router();

function ordenarPorData(lista, campoData) {
  return lista.slice().sort((a, b) =>
    String(a[campoData] || '').localeCompare(String(b[campoData] || ''))
  );
}

function registrarAuditoria(db, req, acao, detalhes) {
  db.auditoria = db.auditoria || [];
  db.auditoria.unshift({
    id: crypto.randomUUID(),
    usuario_id: req.session.usuario.id,
    usuario: req.session.usuario.nome_exibicao || 'Administrador',
    acao,
    detalhes: String(detalhes || '').slice(0, 500),
    criado_em: new Date().toISOString()
  });
  db.auditoria = db.auditoria.slice(0, 500);
}

function exigirImprensa(req, res, next) {
  if (!req.session.usuario || !['imprensa', 'adm'].includes(req.session.usuario.tipo_perfil)) {
    req.session.erro = 'Área exclusiva para contas de imprensa.';
    return res.status(403).redirect('/');
  }
  next();
}

router.get('/imprensa', autenticarUsuario, exigirImprensa, async (req, res) => {
  try {
    const db = await lerBanco();
    db.circuitos = db.circuitos || [];
    db.agenda_imprensa = db.agenda_imprensa || [];
    db.noticias = db.noticias || [];

    const circuitoAtual = db.circuitos.find(c => c.ativo) ||
      db.circuitos.slice().sort((a, b) => String(b.data_inicio || '').localeCompare(String(a.data_inicio || '')))[0] || null;

    const organizacoes = db.organizacoes || [];
    const pilotosCadastrados = (db.credenciados || []).filter(c =>
      String(c.funcao || '').toLowerCase().includes('piloto')
    ).map(c => {
      const org = organizacoes.find(o => String(o.id) === String(c.organizacao_id));
      return { ...c, equipe: org ? org.nome : 'Equipe não informada' };
    });
    const jornalistas = (db.credenciados || []).filter(c => {
      const org = organizacoes.find(o => String(o.id) === String(c.organizacao_id));
      return org && org.tipo === 'Imprensa';
    }).map(c => {
      const org = organizacoes.find(o => String(o.id) === String(c.organizacao_id));
      return { ...c, veiculo: org ? org.nome : 'Veículo não informado' };
    });

    const gridImprensa = await obterGridImprensa();
    const pilotosOficiais = gridImprensa.drivers;

    const eventos = ordenarPorData(
      db.agenda_imprensa.filter(e => !circuitoAtual || String(e.circuito_id) === String(circuitoAtual.id)),
      'data'
    );
    const noticias = db.noticias
      .filter(n => n.publicada !== false && (!circuitoAtual || !n.circuito_id || String(n.circuito_id) === String(circuitoAtual.id)))
      .slice().sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || '')));

    res.render('media-center', {
      usuarioLogado: req.session.usuario,
      circuitoAtual,
      eventos,
      noticias,
      pilotosOficiais,
      fonteGrid: gridImprensa.fonte,
      pilotosCadastrados,
      jornalistas
    });
  } catch (err) {
    console.error('[Media Center] Erro ao carregar portal:', err);
    res.status(500).send('Não foi possível carregar o Portal da Imprensa.');
  }
});

router.get('/admin/media', autenticarUsuario, somenteAdmin, async (req, res) => {
  try {
    const db = await lerBanco();
    db.circuitos = db.circuitos || [];
    db.agenda_imprensa = db.agenda_imprensa || [];
    db.noticias = db.noticias || [];
    const orgs = Object.fromEntries((db.circuitos || []).map(c => [String(c.id), c.nome]));
    res.render('media-admin', {
      circuitos: db.circuitos,
      agenda: ordenarPorData(db.agenda_imprensa, 'data'),
      noticias: db.noticias.slice().sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || ''))),
      orgs
    });
  } catch (err) {
    console.error('[Media Center] Erro ao carregar administração:', err);
    res.status(500).send('Não foi possível carregar o gerenciamento de mídia.');
  }
});

router.post('/admin/media/circuitos', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.circuitos = db.circuitos || [];
  const id = String(req.body.id || '');
  const dados = {
    nome: String(req.body.nome || '').trim(),
    cidade: String(req.body.cidade || '').trim(),
    pais: String(req.body.pais || '').trim(),
    comprimento: String(req.body.comprimento || '').trim(),
    curvas: String(req.body.curvas || '').trim(),
    mapa_url: String(req.body.mapa_url || '').trim(),
    media_center: String(req.body.media_center || '').trim(),
    paddock: String(req.body.paddock || '').trim(),
    pit_lane: String(req.body.pit_lane || '').trim(),
    orientacoes: String(req.body.orientacoes || '').trim(),
    data_inicio: String(req.body.data_inicio || '').trim(),
    data_fim: String(req.body.data_fim || '').trim()
  };
  if (!dados.nome || !dados.cidade || !dados.pais) {
    req.session.erro = 'Preencha o nome do circuito, cidade e país.';
    return res.redirect('/admin/media');
  }
  const existente = id ? db.circuitos.find(c => String(c.id) === id) : null;
  if (existente) {
    Object.assign(existente, dados);
    if (req.body.ativo === 'on') {
      db.circuitos.forEach(c => { c.ativo = String(c.id) === id; });
    }
    registrarAuditoria(db, req, 'circuito atualizado', dados.nome);
  } else {
    const novo = { id: crypto.randomUUID(), ...dados, ativo: db.circuitos.length === 0 || req.body.ativo === 'on' };
    if (novo.ativo) db.circuitos.forEach(c => { c.ativo = false; });
    db.circuitos.push(novo);
    registrarAuditoria(db, req, 'circuito cadastrado', dados.nome);
  }
  await salvarBanco(db);
  req.session.sucesso = 'Informações do circuito salvas.';
  res.redirect('/admin/media');
});

router.post('/admin/media/circuitos/:id/ativar', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.circuitos = db.circuitos || [];
  const alvo = db.circuitos.find(c => String(c.id) === String(req.params.id));
  if (!alvo) { req.session.erro = 'Circuito não encontrado.'; return res.redirect('/admin/media'); }
  db.circuitos.forEach(c => { c.ativo = String(c.id) === String(alvo.id); });
  registrarAuditoria(db, req, 'Grande Prêmio selecionado', alvo.nome);
  await salvarBanco(db);
  req.session.sucesso = 'Grande Prêmio ativo atualizado.';
  res.redirect('/admin/media');
});

router.post('/admin/media/circuitos/:id/excluir', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.circuitos = db.circuitos || [];
  const alvo = db.circuitos.find(c => String(c.id) === String(req.params.id));
  if (!alvo) { req.session.erro = 'Circuito não encontrado.'; return res.redirect('/admin/media'); }
  if ((db.agenda_imprensa || []).some(e => String(e.circuito_id) === String(alvo.id)) ||
      (db.noticias || []).some(n => String(n.circuito_id) === String(alvo.id))) {
    req.session.erro = 'Este circuito possui agenda ou notícias vinculadas. Remova esses registros antes de excluir.';
    return res.redirect('/admin/media');
  }
  db.circuitos = db.circuitos.filter(c => String(c.id) !== String(alvo.id));
  registrarAuditoria(db, req, 'circuito excluído', alvo.nome);
  await salvarBanco(db);
  req.session.sucesso = 'Circuito removido.';
  res.redirect('/admin/media');
});

router.post('/admin/media/agenda', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.agenda_imprensa = db.agenda_imprensa || [];
  const id = String(req.body.id || '');
  const dados = {
    circuito_id: String(req.body.circuito_id || ''),
    titulo: String(req.body.titulo || '').trim(),
    categoria: String(req.body.categoria || 'Coletiva').trim(),
    data: String(req.body.data || '').trim(),
    horario: String(req.body.horario || '').trim(),
    participantes: String(req.body.participantes || '').trim(),
    local: String(req.body.local || '').trim(),
    status: String(req.body.status || 'Agendado')
  };
  const circuito = (db.circuitos || []).find(c => String(c.id) === dados.circuito_id);
  if (!circuito || !dados.titulo || !dados.data || !dados.horario || !dados.local) {
    req.session.erro = 'Selecione um GP e preencha título, data, horário e local do evento.';
    return res.redirect('/admin/media');
  }
  if (!['Agendado', 'Em andamento', 'Concluído', 'Cancelado'].includes(dados.status)) dados.status = 'Agendado';
  const existente = id ? db.agenda_imprensa.find(e => String(e.id) === id) : null;
  if (existente) {
    Object.assign(existente, dados);
    registrarAuditoria(db, req, 'evento de imprensa atualizado', dados.titulo);
  } else {
    db.agenda_imprensa.push({ id: crypto.randomUUID(), ...dados, criado_em: new Date().toISOString() });
    registrarAuditoria(db, req, 'evento de imprensa criado', dados.titulo);
  }
  await salvarBanco(db);
  req.session.sucesso = 'Evento da agenda salvo.';
  res.redirect('/admin/media');
});

router.post('/admin/media/agenda/:id/excluir', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.agenda_imprensa = (db.agenda_imprensa || []).filter(e => String(e.id) !== String(req.params.id));
  registrarAuditoria(db, req, 'evento de imprensa excluído', req.params.id);
  await salvarBanco(db);
  req.session.sucesso = 'Evento removido da agenda.';
  res.redirect('/admin/media');
});

router.post('/admin/media/noticias', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.noticias = db.noticias || [];
  const id = String(req.body.id || '');
  const dados = {
    circuito_id: String(req.body.circuito_id || ''),
    titulo: String(req.body.titulo || '').trim(),
    categoria: String(req.body.categoria || 'Comunicado').trim(),
    resumo: String(req.body.resumo || '').trim(),
    conteudo: String(req.body.conteudo || '').trim(),
    imagem_url: String(req.body.imagem_url || '').trim(),
    publicada: req.body.publicada === 'on'
  };
  if (!dados.titulo || !dados.resumo || !dados.conteudo) {
    req.session.erro = 'Preencha título, resumo e conteúdo da notícia.';
    return res.redirect('/admin/media');
  }
  if (dados.circuito_id && !(db.circuitos || []).some(c => String(c.id) === dados.circuito_id)) {
    req.session.erro = 'O Grande Prêmio selecionado não existe.';
    return res.redirect('/admin/media');
  }
  const existente = id ? db.noticias.find(n => String(n.id) === id) : null;
  if (existente) {
    Object.assign(existente, dados, { atualizado_em: new Date().toISOString() });
    registrarAuditoria(db, req, 'notícia atualizada', dados.titulo);
  } else {
    db.noticias.unshift({ id: crypto.randomUUID(), ...dados, criado_em: new Date().toISOString() });
    registrarAuditoria(db, req, 'notícia publicada/cadastrada', dados.titulo);
  }
  await salvarBanco(db);
  req.session.sucesso = dados.publicada ? 'Notícia salva e publicada.' : 'Notícia salva como rascunho.';
  res.redirect('/admin/media');
});

router.post('/admin/media/noticias/:id/excluir', autenticarUsuario, somenteAdmin, async (req, res) => {
  const db = await lerBanco();
  db.noticias = (db.noticias || []).filter(n => String(n.id) !== String(req.params.id));
  registrarAuditoria(db, req, 'notícia excluída', req.params.id);
  await salvarBanco(db);
  req.session.sucesso = 'Notícia removida.';
  res.redirect('/admin/media');
});

module.exports = router;
