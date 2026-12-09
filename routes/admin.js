const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { lerBanco, salvarBanco } = require('../services/database');
const { verificarPayloadQr } = require('../services/qr');
const { autenticarUsuario, somenteAdmin } = require('../middlewares/auth');

const router = express.Router();
router.use('/admin', autenticarUsuario, (req, res, next) => {
  const perfil = req.session.usuario && req.session.usuario.tipo_perfil;
  const caminho = String(req.originalUrl || '').split('?')[0];
  const rotaMedia = caminho === '/admin/media' || caminho.startsWith('/admin/media/');
  if (perfil === 'adm' || (perfil === 'admin_imprensa' && rotaMedia)) return next();
  req.session.erro = 'Acesso negado: esta área é restrita à direção de prova (FIA).';
  return res.redirect(perfil === 'admin_imprensa' ? '/admin/media' : '/');
});

function registrarAuditoria(db, req, acao, detalhes) {
  db.auditoria = db.auditoria || [];
  db.auditoria.unshift({
    id: crypto.randomUUID(),
    usuario_id: req.session.usuario.id,
    usuario: req.session.usuario.nome_exibicao || 'Administrador',
    acao, detalhes: String(detalhes || '').slice(0, 500),
    criado_em: new Date().toISOString()
  });
  db.auditoria = db.auditoria.slice(0, 500);
}
function render(res, pagina, titulo, dados = {}) {
  return res.render('admin', { pagina, titulo, ...dados });
}

router.get('/admin/dashboard', async (req, res) => {
  const db = await lerBanco();
  const solicitacoes = db.solicitacoes || [];
  const auditoria = db.auditoria || [];
  return render(res, 'dashboard', 'Dashboard', {
    totalCredenciais: db.credenciados.length,
    totalOrganizacoes: db.organizacoes.length,
    totalUsuarios: db.usuarios.length,
    pendentes: solicitacoes.filter(s => s.status === 'pendente').length,
    recentes: auditoria.slice(0, 8),
    solicitacoesRecentes: solicitacoes.slice().sort((a,b) => new Date(b.criado_em)-new Date(a.criado_em)).slice(0,5)
  });
});

router.get('/admin/solicitacoes', async (req,res) => {
  const db = await lerBanco();
  const orgs = Object.fromEntries(db.organizacoes.map(o => [String(o.id), o.nome]));
  const lista = (db.solicitacoes || []).slice().sort((a,b) => new Date(b.criado_em)-new Date(a.criado_em));
  const status = String(req.query.status || '');
  const filtradas = status ? lista.filter(s => s.status === status) : lista;
  return render(res,'solicitacoes','Solicitações',{ solicitacoes:filtradas, orgs, filtroStatus:status });
});

router.get('/admin/credenciais', async (req,res) => {
  const db = await lerBanco();
  const orgs = Object.fromEntries(db.organizacoes.map(o => [String(o.id),o.nome]));
  const busca = String(req.query.busca || '').trim().toLowerCase();
  const credenciais = db.credenciados.filter(c => !busca || [c.nome_completo,c.documento,c.funcao,orgs[String(c.organizacao_id)]].some(v => String(v || '').toLowerCase().includes(busca)));
  return render(res,'credenciais','Credenciais',{ credenciais, orgs, busca });
});

router.get('/admin/organizacoes', async (req,res) => {
  const db = await lerBanco();
  const organizacoes = db.organizacoes.map(o => ({
    ...o,
    totalCredenciais: db.credenciados.filter(c => String(c.organizacao_id) === String(o.id)).length,
    totalUsuarios: db.usuarios.filter(u => String(u.organizacao_id) === String(o.id)).length
  }));
  return render(res,'organizacoes','Organizações',{ organizacoes });
});
router.post('/admin/organizacoes', async (req,res) => {
  const db = await lerBanco();
  const nome = String(req.body.nome || '').trim();
  const tipo = String(req.body.tipo || '');
  if (!nome || !['Equipe','Imprensa','Publico'].includes(tipo)) { req.session.erro='Informe um nome e uma categoria válida.'; return res.redirect('/admin/organizacoes'); }
  if (db.organizacoes.some(o => o.nome.toLowerCase() === nome.toLowerCase())) { req.session.erro='Já existe uma organização com esse nome.'; return res.redirect('/admin/organizacoes'); }
  const id = Math.max(0,...db.organizacoes.map(o => Number(o.id)||0))+1;
  db.organizacoes.push({id,nome,tipo});
  registrarAuditoria(db,req,'organização criada',nome);
  await salvarBanco(db); req.session.sucesso='Organização cadastrada.'; res.redirect('/admin/organizacoes');
});
router.post('/admin/organizacoes/:id/editar', async (req,res) => {
  const db=await lerBanco(); const org=db.organizacoes.find(o=>String(o.id)===String(req.params.id));
  const nome=String(req.body.nome||'').trim(); const tipo=String(req.body.tipo||'');
  if(!org||!nome||!['Equipe','Imprensa','Publico'].includes(tipo)){req.session.erro='Dados inválidos.';return res.redirect('/admin/organizacoes');}
  if(db.organizacoes.some(o=>o.id!==org.id&&o.nome.toLowerCase()===nome.toLowerCase())){req.session.erro='Nome já utilizado.';return res.redirect('/admin/organizacoes');}
  const antes=org.nome; org.nome=nome; org.tipo=tipo;
  registrarAuditoria(db,req,'organização editada',antes+' → '+nome);
  await salvarBanco(db); req.session.sucesso='Organização atualizada.'; res.redirect('/admin/organizacoes');
});
router.post('/admin/organizacoes/:id/excluir', async (req,res) => {
  const db=await lerBanco(); const org=db.organizacoes.find(o=>String(o.id)===String(req.params.id));
  if(!org){req.session.erro='Organização não encontrada.';return res.redirect('/admin/organizacoes');}
  const vinculada=db.credenciados.some(c=>String(c.organizacao_id)===String(org.id))||db.usuarios.some(u=>String(u.organizacao_id)===String(org.id));
  if(vinculada){req.session.erro='Não é possível excluir: existem credenciais ou usuários vinculados.';return res.redirect('/admin/organizacoes');}
  db.organizacoes=db.organizacoes.filter(o=>String(o.id)!==String(org.id));
  registrarAuditoria(db,req,'organização excluída',org.nome);
  await salvarBanco(db); req.session.sucesso='Organização removida.'; res.redirect('/admin/organizacoes');
});

router.get('/admin/usuarios', async (req,res) => {
  const db=await lerBanco();
  const orgs=Object.fromEntries(db.organizacoes.map(o=>[String(o.id),o.nome]));
  return render(res,'usuarios','Usuários',{ usuarios:db.usuarios, organizacoes:db.organizacoes, orgs, adminId:String(req.session.usuario.id) });
});
router.post('/admin/usuarios', async (req,res) => {
  const db=await lerBanco();
  const usuario=String(req.body.usuario||'').trim().toLowerCase();
  const nome=String(req.body.nome_exibicao||'').trim();
  const senha=String(req.body.senha||'');
  const perfil=String(req.body.tipo_perfil||'');
  const orgId=String(req.body.organizacao_id||'');
  const perfis=['adm','admin_imprensa','equipe','imprensa','publico'];
  if(!usuario||!nome||senha.length<8||!perfis.includes(perfil)){req.session.erro='Preencha os campos; a senha deve ter pelo menos 8 caracteres.';return res.redirect('/admin/usuarios');}
  if(db.usuarios.some(u=>u.usuario.toLowerCase()===usuario)){req.session.erro='Este login já está cadastrado.';return res.redirect('/admin/usuarios');}
  const org=orgId?db.organizacoes.find(o=>String(o.id)===orgId):null;
  if((perfil==='equipe'&&!org)||(orgId&&!org)){req.session.erro='Selecione uma organização válida para este perfil.';return res.redirect('/admin/usuarios');}
  if(perfil==='equipe'&&org.tipo!=='Equipe'){req.session.erro='Gestores devem ser vinculados a uma escuderia.';return res.redirect('/admin/usuarios');}
  db.usuarios.push({id:crypto.randomUUID(),usuario,senha:await bcrypt.hash(senha,12),tipo_perfil:perfil,nome_exibicao:nome,organizacao_id:org?org.id:null,ativo:true});
  registrarAuditoria(db,req,'usuário criado',usuario+' ('+perfil+')');
  await salvarBanco(db);req.session.sucesso='Usuário criado com segurança.';res.redirect('/admin/usuarios');
});
router.post('/admin/usuarios/:id/editar', async (req,res) => {
  const db=await lerBanco();
  const alvo=db.usuarios.find(u=>String(u.id)===String(req.params.id));
  const usuario=String(req.body.usuario||'').trim().toLowerCase();
  const nome=String(req.body.nome_exibicao||'').trim();
  const perfil=String(req.body.tipo_perfil||'');
  const orgId=String(req.body.organizacao_id||'');
  const org=orgId?db.organizacoes.find(o=>String(o.id)===orgId):null;
  if(!alvo||!usuario||!nome||!['adm','admin_imprensa','equipe','imprensa','publico'].includes(perfil)||(orgId&&!org)||(perfil==='equipe'&&(!org||org.tipo!=='Equipe'))){
    req.session.erro='Dados inválidos. Verifique o perfil e a organização vinculada.';return res.redirect('/admin/usuarios');
  }
  if(db.usuarios.some(u=>String(u.id)!==String(alvo.id)&&u.usuario.toLowerCase()===usuario)){
    req.session.erro='Este login já está sendo utilizado.';return res.redirect('/admin/usuarios');
  }
  if(String(alvo.id)===String(req.session.usuario.id)&&perfil!=='adm'){
    req.session.erro='Não é permitido remover seu próprio perfil administrativo.';return res.redirect('/admin/usuarios');
  }
  const anterior=alvo.usuario;
  alvo.usuario=usuario;alvo.nome_exibicao=nome;alvo.tipo_perfil=perfil;alvo.organizacao_id=org?org.id:null;
  registrarAuditoria(db,req,'usuário editado',anterior+' → '+usuario);
  await salvarBanco(db);req.session.sucesso='Dados da conta atualizados.';res.redirect('/admin/usuarios');
});
router.post('/admin/usuarios/:id/status', async (req,res) => {
  const db=await lerBanco(); const alvo=db.usuarios.find(u=>String(u.id)===String(req.params.id));
  if(!alvo){req.session.erro='Usuário não encontrado.';return res.redirect('/admin/usuarios');}
  if(String(alvo.id)===String(req.session.usuario.id)){req.session.erro='Você não pode bloquear a própria conta.';return res.redirect('/admin/usuarios');}
  alvo.ativo=alvo.ativo===false;
  registrarAuditoria(db,req,alvo.ativo?'usuário reativado':'usuário bloqueado',alvo.usuario);
  await salvarBanco(db);req.session.sucesso=alvo.ativo?'Conta reativada.':'Conta bloqueada.';res.redirect('/admin/usuarios');
});
router.post('/admin/usuarios/:id/senha', async (req,res) => {
  const db=await lerBanco(); const alvo=db.usuarios.find(u=>String(u.id)===String(req.params.id));
  const senha=String(req.body.senha||'');
  if(!alvo||senha.length<8){req.session.erro='Conta inválida ou senha menor que 8 caracteres.';return res.redirect('/admin/usuarios');}
  alvo.senha=await bcrypt.hash(senha,12);
  registrarAuditoria(db,req,'senha redefinida',alvo.usuario);
  await salvarBanco(db);req.session.sucesso='Senha redefinida. Informe a nova senha ao usuário por canal seguro.';res.redirect('/admin/usuarios');
});

router.get('/admin/configuracoes', async (req,res) => {
  const db=await lerBanco();
  return render(res,'configuracoes','Configurações',{ zonas:require('../config/regras').ZONAS_CREDENCIAL_VALIDAS, setores:require('../config/regras').SETORES_INGRESSO_VALIDOS, auditoria:(db.auditoria||[]).slice(0,100) });
});
router.get('/admin/auditoria', async (req,res) => {
  const db=await lerBanco();
  return render(res,'auditoria','Auditoria',{ auditoria:(db.auditoria||[]).slice(0,250) });
});

function infoCredenciadoCheckin(db, credenciado) {
  const org = db.organizacoes.find(o => String(o.id) === String(credenciado.organizacao_id));
  return {
    nome: credenciado.nome_completo,
    zona: credenciado.zona || null,
    documento: credenciado.documento,
    organizacao: org ? org.nome : null
  };
}

router.get('/admin/checkin', async (req,res) => {
  const db = await lerBanco();
  const checkinsRecentes = db.credenciados
    .filter(c => c.checkin_em)
    .slice()
    .sort((a, b) => String(b.checkin_em).localeCompare(String(a.checkin_em)))
    .slice(0, 30);
  return render(res, 'checkin', 'Check-in', { checkinsRecentes });
});

router.post('/admin/checkin/validar', async (req,res) => {
  const codigo = String((req.body && req.body.codigo) || '').trim();
  const db = await lerBanco();

  // O código TKT exibido em "Minha conta" é uma identificação curta do ingresso.
  // O QR da câmera continua exigindo o payload completo com assinatura HMAC.
  const codigoIngresso = codigo.toUpperCase();
  const documento = /^TKT-\\d{4}$/.test(codigoIngresso)
    ? codigoIngresso
    : verificarPayloadQr(codigo);

  if (!documento) {
    return res.json({ status: 'invalido', mensagem: 'Código ou QR Code inválido. Confira o código e tente novamente.' });
  }

  const credenciado = db.credenciados.find(c => c.documento === documento);
  if (!credenciado) {
    return res.json({ status: 'nao_encontrado', mensagem: 'Ingresso não localizado no sistema.' });
  }

  if (credenciado.checkin_em) {
    return res.json({
      status: 'ja_utilizado',
      mensagem: 'Check-in já realizado anteriormente.',
      checkin_em: credenciado.checkin_em,
      credenciado: infoCredenciadoCheckin(db, credenciado)
    });
  }

  credenciado.checkin_em = new Date().toISOString();
  credenciado.checkin_por = (req.session.usuario && req.session.usuario.nome_exibicao) || 'Administrador';
  registrarAuditoria(db, req, 'checkin registrado', `Check-in de ${credenciado.nome_completo} (${credenciado.documento})`);
  await salvarBanco(db);

  return res.json({
    status: 'valido',
    mensagem: 'Acesso liberado.',
    checkin_em: credenciado.checkin_em,
    credenciado: infoCredenciadoCheckin(db, credenciado)
  });
});

module.exports=router;
