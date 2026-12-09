const express = require('express');
const crypto = require('crypto');
const { lerBanco, salvarBanco } = require('../services/database');
const { autenticarUsuario, somenteAdminMidia } = require('../middlewares/auth');
const { buscarGridCompleto: buscarGridOpenF1 } = require('../services/f1/openf1');
const { buscarGridCompleto: buscarGridJolpica } = require('../services/f1/jolpica');

let cacheGridImprensa = { atualizadoEm: 0, drivers: [], fonte: 'Indisponível' };

async function obterGridImprensa() {
  if (cacheGridImprensa.atualizadoEm && Date.now() - cacheGridImprensa.atualizadoEm < 15 * 60 * 1000) {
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

function ordenarAgenda(lista) {
  return lista.slice().sort((a, b) =>
    (String(a.data || '') + String(a.horario || '')).localeCompare(String(b.data || '') + String(b.horario || ''))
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
  if (!req.session.usuario || !['imprensa', 'adm', 'admin_imprensa'].includes(req.session.usuario.tipo_perfil)) {
    req.session.erro = 'Área exclusiva para contas de imprensa.';
    return res.redirect('/');
  }
  next();
}

async function carregarDadosPortal(req, res) {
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
  const eventos = ordenarPorData(
    db.agenda_imprensa.filter(e => e.publicada !== false && (!circuitoAtual || String(e.circuito_id) === String(circuitoAtual.id))),
    'data'
  );
  const noticias = db.noticias
    .filter(n => n.publicada !== false && (!circuitoAtual || !n.circuito_id || String(n.circuito_id) === String(circuitoAtual.id)))
    .slice().sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || '')));
  return {
    usuarioLogado: req.session.usuario,
    circuitoAtual,
    eventos,
    noticias,
    pilotosOficiais: gridImprensa.drivers,
    fonteGrid: gridImprensa.fonte,
    pilotosCadastrados,
    jornalistas
  };
}

const secoesImprensa = {
  'visao-geral': { titulo: 'Visão geral', subtitulo: 'Resumo operacional do Grande Prêmio.' },
  agenda: { titulo: 'Agenda', subtitulo: 'Programação oficial e compromissos de imprensa.' },
  pilotos: { titulo: 'Pilotos', subtitulo: 'Grid completo e informações dos pilotos.' },
  jornalistas: { titulo: 'Jornalistas', subtitulo: 'Diretório de profissionais e veículos credenciados.' },
  noticias: { titulo: 'Notícias', subtitulo: 'Comunicados e publicações oficiais.' },
  circuito: { titulo: 'Circuito', subtitulo: 'Informações e orientações do local do Grande Prêmio.' }
};


function noticiaPublica(noticia) {
  return noticia && noticia.publicada !== false && ['publico_geral', 'todos'].includes(noticia.publico || 'imprensa');
}

function prepararFontes(noticia) {
  return String(noticia.fontes || '').split(/\r?\n/).map(linha => linha.trim()).filter(Boolean).map(linha => {
    const partes = linha.split('|');
    const url = (partes.length > 1 ? partes[partes.length - 1] : partes[0]).trim();
    const titulo = partes.length > 1 ? partes.slice(0, -1).join('|').trim() : url;
    return /^https:\/\/\S+$/i.test(url) ? { titulo, url } : null;
  }).filter(Boolean);
}

function urlMapaOpenStreetMap(circuito) {
  if (circuito.mapa_lat === null || circuito.mapa_lat === undefined || circuito.mapa_lat === '' || circuito.mapa_lon === null || circuito.mapa_lon === undefined || circuito.mapa_lon === '') return null;
  const lat = Number(circuito.mapa_lat);
  const lon = Number(circuito.mapa_lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const deltaLat = 0.012;
  const deltaLon = 0.018;
  const bbox = [lon - deltaLon, lat - deltaLat, lon + deltaLon, lat + deltaLat].join('%2C');
  return 'https://www.openstreetmap.org/export/embed.html?bbox=' + bbox +
    '&layer=mapnik&marker=' + encodeURIComponent(lat + ',' + lon);
}

router.get('/noticias', async (req, res) => {
  try {
    const db = await lerBanco();
    const busca = String(req.query.busca || '').trim().toLowerCase();
    const categoria = String(req.query.categoria || '').trim();
    const gpId = String(req.query.gp || '').trim();
    const tag = String(req.query.tag || '').trim().toLowerCase();
    const noticias = (db.noticias || []).filter(n => noticiaPublica(n) &&
      (!categoria || n.categoria === categoria) &&
      (!gpId || String(n.circuito_id || '') === gpId) &&
      (!tag || String(n.tags || '').split(',').some(t => t.trim().toLowerCase() === tag)) &&
      (!busca || [n.titulo, n.subtitulo, n.resumo, n.conteudo, n.tags].some(v => String(v || '').toLowerCase().includes(busca))))
      .sort((a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)) ||
        String(b.publicada_em || b.criado_em || '').localeCompare(String(a.publicada_em || a.criado_em || '')));
    const categorias = [...new Set((db.noticias || []).filter(noticiaPublica).map(n => n.categoria).filter(Boolean))].sort();
    const circuitos = (db.circuitos || []).filter(c => Number(c.temporada) === 2027);
    const tagsDisponiveis = [...new Set((db.noticias || []).filter(noticiaPublica).flatMap(n => String(n.tags || '').split(',').map(t => t.trim()).filter(Boolean)))].sort();
    res.render('public-news', { noticia: undefined, noticias, categorias, circuitos, tagsDisponiveis, busca: req.query.busca || '', categoria, gpId, tag, usuarioSessao: req.session.usuario || null });
  } catch (err) {
    console.error('[Public News] Erro ao listar notícias:', err);
    res.status(500).send('Não foi possível carregar as notícias.');
  }
});

router.get('/noticias/:identificador', async (req, res) => {
  try {
    const db = await lerBanco();
    const noticia = (db.noticias || []).find(n => String(n.id) === String(req.params.identificador) && noticiaPublica(n));
    if (!noticia) return res.status(404).render('public-news', { noticia: null, noticias: [], categorias: [], circuitos: [], fontes: [], usuarioSessao: req.session.usuario || null });
    const circuito = (db.circuitos || []).find(c => String(c.id) === String(noticia.circuito_id)) || null;
    res.render('public-news', { noticia, circuito, fontes: prepararFontes(noticia), noticias: [], categorias: [], circuitos: [], usuarioSessao: req.session.usuario || null });
  } catch (err) {
    console.error('[Public News] Erro ao carregar notícia:', err);
    res.status(500).send('Não foi possível carregar esta notícia.');
  }
});

router.get('/circuitos', async (req, res) => {
  try {
    const db = await lerBanco();
    const circuitos = (db.circuitos || []).filter(c => Number(c.temporada) === 2027)
      .sort((a, b) => String(a.data_inicio || '').localeCompare(String(b.data_inicio || '')));
    res.render('public-circuits', { circuitos, circuito: null, mapaEmbed: null, usuarioSessao: req.session.usuario || null });
  } catch (err) {
    console.error('[Public Circuits] Erro ao listar circuitos:', err);
    res.status(500).send('Não foi possível carregar os circuitos.');
  }
});

router.get('/circuitos/:identificador', async (req, res) => {
  try {
    const db = await lerBanco();
    const circuito = (db.circuitos || []).find(c => String(c.id) === String(req.params.identificador) && Number(c.temporada) === 2027);
    if (!circuito) return res.status(404).render('public-circuits', { circuitos: [], circuito: null, mapaEmbed: null, usuarioSessao: req.session.usuario || null });
    res.render('public-circuits', { circuitos: [], circuito, mapaEmbed: urlMapaOpenStreetMap(circuito), usuarioSessao: req.session.usuario || null });
  } catch (err) {
    console.error('[Public Circuits] Erro ao carregar circuito:', err);
    res.status(500).send('Não foi possível carregar este circuito.');
  }
});

router.get('/imprensa/pilotos/:identificador', autenticarUsuario, exigirImprensa, async (req, res) => {
  try {
    const dados = await carregarDadosPortal(req, res);
    const chave = String(req.params.identificador).toLowerCase();
    const pilotoOficial = dados.pilotosOficiais.find(p =>
      [p.number, p.driver_number, p.acronym, p.fullName, p.nome_completo]
        .filter(Boolean).some(v => String(v).toLowerCase() === chave)
    );
    const pilotoCadastrado = dados.pilotosCadastrados.find(p => String(p.id) === chave);
    const piloto = pilotoOficial || pilotoCadastrado;
    if (!piloto) return res.status(404).render('media-center', { ...dados, pagina: 'nao-encontrada', secaoAtiva: 'pilotos', itemDetalhe: null });
    res.render('media-center', { ...dados, pagina: 'piloto-detalhe', secaoAtiva: 'pilotos', itemDetalhe: piloto, pilotoOficial: Boolean(pilotoOficial) });
  } catch (err) {
    console.error('[Media Center] Erro ao carregar piloto:', err);
    res.status(500).send('Não foi possível carregar o perfil do piloto.');
  }
});

router.get('/imprensa/jornalistas/:identificador', autenticarUsuario, exigirImprensa, async (req, res) => {
  try {
    const dados = await carregarDadosPortal(req, res);
    const jornalista = dados.jornalistas.find(j => String(j.id) === String(req.params.identificador));
    if (!jornalista) return res.status(404).render('media-center', { ...dados, pagina: 'nao-encontrada', secaoAtiva: 'jornalistas', itemDetalhe: null });
    res.render('media-center', { ...dados, pagina: 'jornalista-detalhe', secaoAtiva: 'jornalistas', itemDetalhe: jornalista });
  } catch (err) {
    console.error('[Media Center] Erro ao carregar jornalista:', err);
    res.status(500).send('Não foi possível carregar o perfil do jornalista.');
  }
});

router.get('/imprensa/noticias/:identificador', autenticarUsuario, exigirImprensa, async (req, res) => {
  try {
    const dados = await carregarDadosPortal(req, res);
    const noticia = dados.noticias.find(n => String(n.id) === String(req.params.identificador));
    if (!noticia) return res.status(404).render('media-center', { ...dados, pagina: 'nao-encontrada', secaoAtiva: 'noticias', itemDetalhe: null });
    res.render('media-center', { ...dados, pagina: 'noticia-detalhe', secaoAtiva: 'noticias', itemDetalhe: noticia });
  } catch (err) {
    console.error('[Media Center] Erro ao carregar notícia:', err);
    res.status(500).send('Não foi possível carregar a notícia.');
  }
});

router.get('/imprensa/:secao?', autenticarUsuario, exigirImprensa, async (req, res) => {
  try {
    const secao = req.params.secao || 'visao-geral';
    if (!secoesImprensa[secao]) return res.status(404).send('Página do Portal da Imprensa não encontrada.');
    const dados = await carregarDadosPortal(req, res);
    res.render('media-center', {
      ...dados,
      pagina: secao,
      secaoAtiva: secao,
      metadadosPagina: secoesImprensa[secao]
    });
  } catch (err) {
    console.error('[Media Center] Erro ao carregar portal:', err);
    res.status(500).send('Não foi possível carregar o Portal da Imprensa.');
  }
});

/* ------------------------------------------------------------------ */
/* Administração do Media Center — shell editorial                     */
/* ------------------------------------------------------------------ */

const ABAS_MEDIA = ['visao-geral', 'circuitos', 'agenda', 'noticias'];
const DIALOGO_NOVO_POR_ABA = {
  circuitos: 'circuito-novo',
  agenda: 'agenda-novo',
  noticias: 'noticia-novo'
};

function hojeISO() {
  return new Date().toISOString().slice(0, 10);
}

function contemBusca(valores, busca) {
  if (!busca) return true;
  return valores.some(valor => String(valor || '').toLowerCase().includes(busca));
}

async function montarDadosMediaAdmin(req) {
  const db = await lerBanco();
  db.circuitos = db.circuitos || [];
  db.agenda_imprensa = db.agenda_imprensa || [];
  db.noticias = db.noticias || [];

  const orgs = Object.fromEntries(db.circuitos.map(c => [String(c.id), c.nome]));
  const gpAtivo = db.circuitos.find(c => c.ativo) || null;

  const buscaAgendaExibicao = String(req.query.buscaAgenda || '').trim();
  const buscaAgenda = buscaAgendaExibicao.toLowerCase();
  const statusAgenda = String(req.query.statusAgenda || '');
  const gpAgenda = String(req.query.gpAgenda || '');

  const buscaNoticiaExibicao = String(req.query.buscaNoticia || '').trim();
  const buscaNoticia = buscaNoticiaExibicao.toLowerCase();
  const statusNoticia = String(req.query.statusNoticia || '');
  const gpNoticia = String(req.query.gpNoticia || '');

  const agendaCompleta = ordenarAgenda(db.agenda_imprensa);
  const agenda = agendaCompleta.filter(evento => {
    if (!contemBusca([evento.titulo, evento.categoria, evento.local, evento.participantes], buscaAgenda)) return false;
    if (statusAgenda === 'publicado' && evento.publicada === false) return false;
    if (statusAgenda === 'rascunho' && evento.publicada !== false) return false;
    if (gpAgenda && String(evento.circuito_id) !== gpAgenda) return false;
    return true;
  });

  const noticiasCompletas = db.noticias.slice().sort((a, b) =>
    String(b.criado_em || '').localeCompare(String(a.criado_em || ''))
  );
  const noticias = noticiasCompletas.filter(noticia => {
    if (!contemBusca([noticia.titulo, noticia.resumo, noticia.categoria, noticia.autor_nome], buscaNoticia)) return false;
    if (statusNoticia === 'publicado' && noticia.publicada === false) return false;
    if (statusNoticia === 'rascunho' && noticia.publicada !== false) return false;
    if (gpNoticia && String(noticia.circuito_id) !== gpNoticia) return false;
    return true;
  });

  const agendaPorDia = [];
  for (const evento of agenda) {
    const chave = evento.data || 'Sem data definida';
    let grupo = agendaPorDia.find(g => g.data === chave);
    if (!grupo) {
      grupo = { data: chave, eventos: [] };
      agendaPorDia.push(grupo);
    }
    grupo.eventos.push(evento);
  }

  const eventosPublicados = agendaCompleta.filter(e => e.publicada !== false).length;
  const eventosRascunhos = agendaCompleta.filter(e => e.publicada === false).length;
  const noticiasPublicadas = noticiasCompletas.filter(n => n.publicada !== false).length;
  const noticiasRascunhos = noticiasCompletas.filter(n => n.publicada === false).length;
  const hoje = hojeISO();
  const proximoEvento = agendaCompleta.find(e =>
    e.publicada !== false && String(e.data || '') >= hoje
  ) || null;

  return {
    circuitos: db.circuitos,
    agenda,
    agendaPorDia,
    noticias,
    orgs,
    gpAtivo,
    proximoEvento,
    stats: {
      circuitos: db.circuitos.length,
      eventos: agendaCompleta.length,
      eventosPublicados,
      eventosRascunhos,
      noticias: noticiasCompletas.length,
      noticiasPublicadas,
      noticiasRascunhos,
      rascunhos: eventosRascunhos + noticiasRascunhos
    },
    filtros: {
      buscaAgenda: buscaAgendaExibicao, statusAgenda, gpAgenda,
      buscaNoticia: buscaNoticiaExibicao, statusNoticia, gpNoticia
    },
    usuario: req.session.usuario,
    adminImprensa: req.session.usuario.tipo_perfil === 'admin_imprensa'
  };
}

async function renderMediaAdmin(req, res, extra = {}) {
  const dados = await montarDadosMediaAdmin(req);
  const abaSolicitada = String(extra.aba || req.query.aba || 'visao-geral');
  const abaAtiva = ABAS_MEDIA.includes(abaSolicitada) ? abaSolicitada : 'visao-geral';
  const abrirDialog = extra.abrirDialog || (req.query.novo === '1' ? DIALOGO_NOVO_POR_ABA[abaAtiva] || '' : '');

  return res.status(extra.status || 200).render('media-admin', {
    ...dados,
    abaAtiva,
    abrirDialog,
    formData: extra.formData || null,
    erro: extra.erro || null
  });
}

function redirecionarMedia(res, aba) {
  return res.redirect('/admin/media?aba=' + aba);
}

router.get('/admin/media', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  try {
    return await renderMediaAdmin(req, res);
  } catch (err) {
    console.error('[Media Center] Erro ao carregar administração:', err);
    res.status(500).send('Não foi possível carregar o gerenciamento de mídia.');
  }
});

router.post('/admin/media/circuitos', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  try {
    const db = await lerBanco();
    db.circuitos = db.circuitos || [];
    const id = String(req.body.id || '');
    const dados = {
      nome: String(req.body.nome || '').trim(),
      cidade: String(req.body.cidade || '').trim(),
      pais: String(req.body.pais || '').trim(),
      comprimento: String(req.body.comprimento || '').trim(),
      curvas: String(req.body.curvas || '').trim(),
      mapa_layout_url: String(req.body.mapa_layout_url || req.body.mapa_url || '').trim(),
      mapa_url: String(req.body.mapa_layout_url || req.body.mapa_url || '').trim(),
      media_center: String(req.body.media_center || '').trim(),
      paddock: String(req.body.paddock || '').trim(),
      pit_lane: String(req.body.pit_lane || '').trim(),
      orientacoes: String(req.body.orientacoes || '').trim(),
      data_inicio: String(req.body.data_inicio || '').trim(),
      data_fim: String(req.body.data_fim || '').trim(),
      temporada: req.body.temporada ? Number(req.body.temporada) : null,
      mapa_lat: req.body.mapa_lat === '' ? null : Number(req.body.mapa_lat),
      mapa_lon: req.body.mapa_lon === '' ? null : Number(req.body.mapa_lon),
      mapa_zoom: req.body.mapa_zoom ? Number(req.body.mapa_zoom) : 16,
      voltas: req.body.voltas === '' ? null : Number(req.body.voltas),
      mapa_fonte: String(req.body.mapa_fonte || '').trim()
    };

    if ((dados.mapa_lat === null) !== (dados.mapa_lon === null) ||
        (dados.mapa_lat !== null && (!Number.isFinite(dados.mapa_lat) || dados.mapa_lat < -90 || dados.mapa_lat > 90)) ||
        (dados.mapa_lon !== null && (!Number.isFinite(dados.mapa_lon) || dados.mapa_lon < -180 || dados.mapa_lon > 180))) {
      return renderMediaAdmin(req, res, {
        status: 400, aba: 'circuitos', formData: { id, ...dados, ativo: req.body.ativo === 'on' },
        abrirDialog: id ? 'circuito-editar-' + id : 'circuito-novo',
        erro: 'Informe latitude e longitude válidas para posicionar o mapa.'
      });
    }
    if (dados.mapa_layout_url && !/^https:\/\//i.test(dados.mapa_layout_url)) {
      return renderMediaAdmin(req, res, {
        status: 400, aba: 'circuitos', formData: { id, ...dados, ativo: req.body.ativo === 'on' },
        abrirDialog: id ? 'circuito-editar-' + id : 'circuito-novo',
        erro: 'O mapa do traçado deve usar um endereço HTTPS.'
      });
    }
    if (!Number.isInteger(dados.mapa_zoom) || dados.mapa_zoom < 10 || dados.mapa_zoom > 19) dados.mapa_zoom = 16;
    if (!dados.nome || !dados.cidade || !dados.pais) {
      return renderMediaAdmin(req, res, {
        status: 400,
        aba: 'circuitos',
        formData: { id, ...dados, ativo: req.body.ativo === 'on' },
        abrirDialog: id ? 'circuito-editar-' + id : 'circuito-novo',
        erro: 'Preencha o nome do circuito, cidade e país.'
      });
    }

    const existente = id ? db.circuitos.find(c => String(c.id) === id) : null;
    if (id && !existente) {
      return renderMediaAdmin(req, res, {
        status: 404,
        aba: 'circuitos',
        formData: { id, ...dados, ativo: req.body.ativo === 'on' },
        abrirDialog: 'circuito-editar-' + id,
        erro: 'O circuito que você tentou editar não existe mais.'
      });
    }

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
    return redirecionarMedia(res, 'circuitos');
  } catch (err) {
    console.error('[Media Center] Erro ao salvar circuito:', err);
    return renderMediaAdmin(req, res, {
      status: 500,
      aba: 'circuitos',
      erro: 'Não foi possível salvar o circuito.'
    });
  }
});

router.post('/admin/media/circuitos/:id/ativar', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  const db = await lerBanco();
  db.circuitos = db.circuitos || [];
  const alvo = db.circuitos.find(c => String(c.id) === String(req.params.id));
  if (!alvo) { req.session.erro = 'Circuito não encontrado.'; return redirecionarMedia(res, 'circuitos'); }
  db.circuitos.forEach(c => { c.ativo = String(c.id) === String(alvo.id); });
  registrarAuditoria(db, req, 'Grande Prêmio selecionado', alvo.nome);
  await salvarBanco(db);
  req.session.sucesso = 'Grande Prêmio ativo atualizado.';
  return redirecionarMedia(res, 'circuitos');
});

router.post('/admin/media/circuitos/:id/excluir', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  const db = await lerBanco();
  db.circuitos = db.circuitos || [];
  const alvo = db.circuitos.find(c => String(c.id) === String(req.params.id));
  if (!alvo) { req.session.erro = 'Circuito não encontrado.'; return redirecionarMedia(res, 'circuitos'); }
  if ((db.agenda_imprensa || []).some(e => String(e.circuito_id) === String(alvo.id)) ||
      (db.noticias || []).some(n => String(n.circuito_id) === String(alvo.id))) {
    req.session.erro = 'Este circuito possui agenda ou notícias vinculadas. Remova esses registros antes de excluir.';
    return redirecionarMedia(res, 'circuitos');
  }
  db.circuitos = db.circuitos.filter(c => String(c.id) !== String(alvo.id));
  registrarAuditoria(db, req, 'circuito excluído', alvo.nome);
  await salvarBanco(db);
  req.session.sucesso = 'Circuito removido.';
  return redirecionarMedia(res, 'circuitos');
});

router.post('/admin/media/agenda', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  try {
    const db = await lerBanco();
    db.agenda_imprensa = db.agenda_imprensa || [];
    const id = String(req.body.id || '');
    const dados = {
      circuito_id: String(req.body.circuito_id || ''),
      titulo: String(req.body.titulo || '').trim(),
      categoria: String(req.body.categoria || 'Coletiva').trim(),
      data: String(req.body.data || '').trim(),
      horario: String(req.body.horario || '').trim(),
      horario_fim: String(req.body.horario_fim || '').trim(),
      descricao: String(req.body.descricao || '').trim(),
      tipo_horario: String(req.body.tipo_horario || 'Oficial').trim(),
      participantes: String(req.body.participantes || '').trim(),
      local: String(req.body.local || '').trim(),
      status: String(req.body.status || 'Agendado'),
      publicada: req.body.publicada === 'on'
    };

    const circuito = (db.circuitos || []).find(c => String(c.id) === dados.circuito_id);
    if (!circuito || !dados.titulo || !dados.data || !dados.horario || !dados.local) {
      return renderMediaAdmin(req, res, {
        status: 400,
        aba: 'agenda',
        formData: { id, ...dados },
        abrirDialog: id ? 'agenda-editar-' + id : 'agenda-novo',
        erro: 'Selecione um GP e preencha título, data, horário e local do evento.'
      });
    }
    if (!['Agendado', 'Em andamento', 'Concluído', 'Cancelado'].includes(dados.status)) dados.status = 'Agendado';
    if (!['Oficial', 'Demonstrativo', 'A confirmar'].includes(dados.tipo_horario)) dados.tipo_horario = 'A confirmar';
    if (dados.horario_fim && dados.horario_fim < dados.horario) {
      return renderMediaAdmin(req, res, { status: 400, aba: 'agenda', formData: { id, ...dados }, abrirDialog: id ? 'agenda-editar-' + id : 'agenda-novo', erro: 'O horário final não pode ser anterior ao horário inicial.' });
    }

    const existente = id ? db.agenda_imprensa.find(e => String(e.id) === id) : null;
    if (id && !existente) {
      return renderMediaAdmin(req, res, {
        status: 404,
        aba: 'agenda',
        formData: { id, ...dados },
        abrirDialog: 'agenda-editar-' + id,
        erro: 'O evento que você tentou editar não existe mais.'
      });
    }

    const agora = new Date().toISOString();
    if (existente) {
      Object.assign(existente, dados, {
        publicada_em: dados.publicada ? (existente.publicada_em || agora) : null,
        atualizado_em: agora
      });
      registrarAuditoria(db, req, dados.publicada ? 'evento de imprensa publicado/atualizado' : 'rascunho de agenda atualizado', dados.titulo);
    } else {
      db.agenda_imprensa.push({
        id: crypto.randomUUID(),
        ...dados,
        criado_em: agora,
        publicada_em: dados.publicada ? agora : null,
        autor_id: req.session.usuario.id,
        autor_nome: req.session.usuario.nome_exibicao || 'Equipe de Imprensa'
      });
      registrarAuditoria(db, req, dados.publicada ? 'evento de imprensa publicado' : 'rascunho de agenda criado', dados.titulo);
    }

    await salvarBanco(db);
    req.session.sucesso = 'Evento da agenda salvo.';
    return redirecionarMedia(res, 'agenda');
  } catch (err) {
    console.error('[Media Center] Erro ao salvar evento:', err);
    return renderMediaAdmin(req, res, {
      status: 500,
      aba: 'agenda',
      erro: 'Não foi possível salvar o evento.'
    });
  }
});

router.post('/admin/media/agenda/:id/publicacao', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  const db = await lerBanco();
  db.agenda_imprensa = db.agenda_imprensa || [];
  const evento = db.agenda_imprensa.find(e => String(e.id) === String(req.params.id));
  if (!evento) { req.session.erro = 'Evento não encontrado.'; return redirecionarMedia(res, 'agenda'); }

  evento.publicada = evento.publicada === false;
  evento.publicada_em = evento.publicada ? (evento.publicada_em || new Date().toISOString()) : null;
  evento.atualizado_em = new Date().toISOString();
  registrarAuditoria(db, req, evento.publicada ? 'evento de imprensa publicado' : 'evento de imprensa despublicado', evento.titulo);
  await salvarBanco(db);
  req.session.sucesso = evento.publicada ? 'Evento publicado.' : 'Evento despublicado.';
  return redirecionarMedia(res, 'agenda');
});

router.post('/admin/media/agenda/:id/excluir', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  const db = await lerBanco();
  db.agenda_imprensa = (db.agenda_imprensa || []).filter(e => String(e.id) !== String(req.params.id));
  registrarAuditoria(db, req, 'evento de imprensa excluído', req.params.id);
  await salvarBanco(db);
  req.session.sucesso = 'Evento removido da agenda.';
  return redirecionarMedia(res, 'agenda');
});

router.post('/admin/media/noticias', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  try {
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
      subtitulo: String(req.body.subtitulo || '').trim(),
      fontes: String(req.body.fontes || '').trim(),
      tags: String(req.body.tags || '').trim(),
      publico: String(req.body.publico || 'publico_geral').trim(),
      destaque: req.body.destaque === 'on',
      tempo_leitura: req.body.tempo_leitura ? Number(req.body.tempo_leitura) : null,
      imagem_credito: String(req.body.imagem_credito || '').trim(),
      publicada: req.body.publicada === 'on'
    };

    if (!dados.titulo || !dados.resumo || !dados.conteudo) {
      return renderMediaAdmin(req, res, {
        status: 400,
        aba: 'noticias',
        formData: { id, ...dados },
        abrirDialog: id ? 'noticia-editar-' + id : 'noticia-novo',
        erro: 'Preencha título, resumo e conteúdo da notícia.'
      });
    }
    if (!['publico_geral', 'imprensa', 'todos'].includes(dados.publico)) dados.publico = 'imprensa';
    if (dados.fontes.split(/\r?\n/).filter(Boolean).some(linha => !/^(.+\|\s*)?https:\/\/\S+$/i.test(linha.trim()))) {
      return renderMediaAdmin(req, res, { status: 400, aba: 'noticias', formData: { id, ...dados }, abrirDialog: id ? 'noticia-editar-' + id : 'noticia-novo', erro: 'Cada fonte deve conter um endereço HTTPS, opcionalmente precedido por um título e |.' });
    }
    if (dados.imagem_url && !/^https:\/\//i.test(dados.imagem_url)) {
      return renderMediaAdmin(req, res, { status: 400, aba: 'noticias', formData: { id, ...dados }, abrirDialog: id ? 'noticia-editar-' + id : 'noticia-novo', erro: 'A imagem deve usar um endereço HTTPS.' });
    }
    if (dados.circuito_id && !(db.circuitos || []).some(c => String(c.id) === dados.circuito_id)) {
      return renderMediaAdmin(req, res, {
        status: 400,
        aba: 'noticias',
        formData: { id, ...dados },
        abrirDialog: id ? 'noticia-editar-' + id : 'noticia-novo',
        erro: 'O Grande Prêmio selecionado não existe.'
      });
    }

    const existente = id ? db.noticias.find(n => String(n.id) === id) : null;
    if (id && !existente) {
      return renderMediaAdmin(req, res, {
        status: 404,
        aba: 'noticias',
        formData: { id, ...dados },
        abrirDialog: 'noticia-editar-' + id,
        erro: 'A notícia que você tentou editar não existe mais.'
      });
    }

    const agora = new Date().toISOString();
    const autorAtual = req.session.usuario.nome_exibicao || 'Equipe de Imprensa';
    if (existente) {
      const estavaPublicada = existente.publicada !== false;
      Object.assign(existente, dados, { atualizado_em: agora });
      if (dados.publicada) {
        if (!estavaPublicada || !existente.publicada_em) existente.publicada_em = agora;
        if (!existente.autor_nome) { existente.autor_id = req.session.usuario.id; existente.autor_nome = autorAtual; }
      } else {
        existente.publicada_em = null;
      }
      registrarAuditoria(db, req, dados.publicada ? 'notícia publicada/atualizada' : 'rascunho de notícia atualizado', dados.titulo);
    } else {
      db.noticias.unshift({
        id: crypto.randomUUID(),
        ...dados,
        criado_em: agora,
        publicada_em: dados.publicada ? agora : null,
        autor_id: req.session.usuario.id,
        autor_nome: autorAtual
      });
      registrarAuditoria(db, req, dados.publicada ? 'notícia publicada' : 'rascunho de notícia criado', dados.titulo);
    }

    await salvarBanco(db);
    req.session.sucesso = dados.publicada ? 'Notícia salva e publicada.' : 'Notícia salva como rascunho.';
    return redirecionarMedia(res, 'noticias');
  } catch (err) {
    console.error('[Media Center] Erro ao salvar notícia:', err);
    return renderMediaAdmin(req, res, {
      status: 500,
      aba: 'noticias',
      erro: 'Não foi possível salvar a notícia.'
    });
  }
});

router.post('/admin/media/noticias/:id/publicacao', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  const db = await lerBanco();
  db.noticias = db.noticias || [];
  const noticia = db.noticias.find(n => String(n.id) === String(req.params.id));
  if (!noticia) { req.session.erro = 'Notícia não encontrada.'; return redirecionarMedia(res, 'noticias'); }

  noticia.publicada = noticia.publicada === false;
  noticia.publicada_em = noticia.publicada ? (noticia.publicada_em || new Date().toISOString()) : null;
  noticia.atualizado_em = new Date().toISOString();
  registrarAuditoria(db, req, noticia.publicada ? 'notícia publicada' : 'notícia despublicada', noticia.titulo);
  await salvarBanco(db);
  req.session.sucesso = noticia.publicada ? 'Notícia publicada.' : 'Notícia despublicada.';
  return redirecionarMedia(res, 'noticias');
});

router.post('/admin/media/noticias/:id/excluir', autenticarUsuario, somenteAdminMidia, async (req, res) => {
  const db = await lerBanco();
  db.noticias = (db.noticias || []).filter(n => String(n.id) !== String(req.params.id));
  registrarAuditoria(db, req, 'notícia excluída', req.params.id);
  await salvarBanco(db);
  req.session.sucesso = 'Notícia removida.';
  return redirecionarMedia(res, 'noticias');
});

module.exports = router;
