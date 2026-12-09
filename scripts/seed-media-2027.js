/*
 * Popula o Media Center com a temporada 2027 e a agenda histórica de Abu Dhabi 2026.
 * Idempotente: não apaga registros; atualiza somente itens gerenciados por IDs estáveis.
 * Uso: npm run seed:media-2027
 */
require('../config/env');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { lerBanco, salvarBanco } = require('../services/database');
const circuitos = [
['bahrain','Bahrain Grand Prix','Sakhir','Bahrein','2027-03-12','2027-03-14','26.0325','50.5106','bahrain-1'],
['saudi-arabia','Saudi Arabian Grand Prix','Jeddah','Arábia Saudita','2027-03-19','2027-03-21','21.6319','39.1044','jeddah-1'],
['australia','Australian Grand Prix','Melbourne','Austrália','2027-04-02','2027-04-04','-37.8497','144.968','melbourne-2'],
['japan','Japanese Grand Prix','Suzuka','Japão','2027-04-09','2027-04-11','34.8431','136.541','suzuka-2'],
['china','Chinese Grand Prix','Shanghai','China','2027-04-16','2027-04-18','31.3389','121.22','shanghai-1'],
['miami','Miami Grand Prix','Miami','Estados Unidos','2027-04-30','2027-05-02','25.9581','-80.2389','miami-1'],
['canada','Canadian Grand Prix','Montreal','Canadá','2027-05-21','2027-05-23','45.5','-73.5228','montreal-6'],
['monaco','Monaco Grand Prix','Monte Carlo','Mônaco','2027-06-04','2027-06-06','43.7347','7.4206','monaco-6'],
['portugal','Portuguese Grand Prix','Portimão','Portugal','2027-06-18','2027-06-20','37.227','-8.6267','portimao-1'],
['great-britain','British Grand Prix','Silverstone','Reino Unido','2027-07-02','2027-07-04','52.0786','-1.0169','silverstone-8'],
['austria','Austrian Grand Prix','Spielberg','Áustria','2027-07-09','2027-07-11','47.2197','14.7647','spielberg-3'],
['belgium','Belgian Grand Prix','Stavelot','Bélgica','2027-07-23','2027-07-25','50.4372','5.9714','spa-francorchamps-4'],
['hungary','Hungarian Grand Prix','Budapeste','Hungria','2027-07-30','2027-08-01','47.5789','19.2486','hungaroring-3'],
['italy','Italian Grand Prix','Monza','Itália','2027-09-03','2027-09-05','45.6156','9.2811','monza-7'],
['spain-madrid','Spanish Grand Prix','Madrid','Espanha','2027-09-10','2027-09-12','40.463','-3.616','madring-1'],
['azerbaijan','Azerbaijan Grand Prix','Baku','Azerbaijão','2027-09-24','2027-09-26','40.3725','49.8533','baku-1'],
['turkiye','Turkish Grand Prix','Istambul','Turquia','2027-10-01','2027-10-03','40.9517','29.405','istanbul-1'],
['singapore','Singapore Grand Prix','Singapore','Singapura','2027-10-08','2027-10-10','1.2914','103.864','marina-bay-4'],
['united-states','United States Grand Prix','Austin','Estados Unidos','2027-10-22','2027-10-24','30.1328','-97.6411','austin-1'],
['mexico','Mexico City Grand Prix','Cidade do México','México','2027-10-29','2027-10-31','19.4042','-99.0907','mexico-city-3'],
['sao-paulo','São Paulo Grand Prix','São Paulo','Brasil','2027-11-05','2027-11-07','-23.7036','-46.6997','interlagos-2'],
['las-vegas','Las Vegas Grand Prix','Las Vegas','Estados Unidos','2027-11-18','2027-11-20','36.1147','-115.173','las-vegas-1'],
['qatar','Qatar Grand Prix','Lusail','Catar','2027-12-03','2027-12-05','25.49','51.454','lusail-1'],
['abu-dhabi','Abu Dhabi Grand Prix','Abu Dhabi','Emirados Árabes Unidos','2027-12-10','2027-12-12','24.4672','54.6031','yas-marina-2']
];
const dadosTecnicosCircuitos = {
 'bahrain': ['5,412 km',15,57],
 'saudi-arabia': ['6,174 km',27,50],
 'australia': ['5,278 km',14,58],
 'japan': ['5,807 km',18,53],
 'china': ['5,451 km',16,56],
 'miami': ['5,412 km',19,57],
 'canada': ['4,361 km',14,70],
 'monaco': ['3,337 km',19,78],
 'portugal': ['4,653 km',15,66],
 'great-britain': ['5,891 km',18,52],
 'austria': ['4,318 km',10,71],
 'belgium': ['7,004 km',19,44],
 'hungary': ['4,381 km',14,70],
 'italy': ['5,793 km',11,53],
 'spain-madrid': ['5,414 km',22,57],
 'azerbaijan': ['6,003 km',20,51],
 'turkiye': ['5,338 km',14,58],
 'singapore': ['4,940 km',19,62],
 'united-states': ['5,513 km',20,56],
 'mexico': ['4,304 km',17,71],
 'sao-paulo': ['4,309 km',15,71],
 'las-vegas': ['6,201 km',17,50],
 'qatar': ['5,419 km',16,57],
 'abu-dhabi': ['5,281 km',16,58]
};
const noticias = [
['media-welcome-guide','Boas-vindas ao Media Center: credenciamento, acesso e serviços','Credenciamento','Confira como retirar sua credencial, acessar as áreas de imprensa e encontrar os principais serviços do Media Center.',
'Bem-vindo ao Media Center do F1 TrackPass.\n\nCREDENCIAMENTO\nTenha em mãos um documento oficial com foto e a confirmação de credenciamento. A retirada deve ser feita no balcão indicado pela organização do Grande Prêmio. A credencial é pessoal e intransferível e deve permanecer visível nas áreas restritas.\n\nACESSO ÀS ÁREAS\nRespeite as zonas autorizadas impressas na credencial. O acesso ao paddock, pit lane, grid e áreas técnicas depende de autorização específica e pode exigir acompanhamento.\n\nSERVIÇOS DE IMPRENSA\nConsulte a agenda publicada neste portal para coletivas, briefings e entrevistas. Alterações operacionais serão comunicadas pela administração do Media Center.\n\nORIENTAÇÕES\nChegue com antecedência, siga as instruções de segurança e não compartilhe sua credencial. Em caso de dúvida, procure o balcão de atendimento.\n\nEste guia é operacional e não substitui as instruções específicas da organização local.'],
['media-news-2027-regulations','Temporada 2027: o que a imprensa precisa acompanhar na nova era técnica','Atualização','Um panorama editorial dos temas técnicos e operacionais que devem orientar a cobertura de 2027.',
'A cobertura de 2027 deve separar informações confirmadas pela FIA e pela Formula 1 de análises, projeções e declarações das equipes. Organize a pauta em desempenho, eficiência energética, adaptação técnica e decisões estratégicas.\n\nAo publicar dados técnicos, confirme a versão mais recente dos regulamentos e dos comunicados oficiais. Este texto é informativo e não substitui documentos regulamentares.'],
['media-news-portugal-turkiye','Portugal e Turquia regressam ao calendário da Fórmula 1 em 2027','Calendário','Portimão e Istambul estão entre os destinos do calendário de 24 etapas de 2027.',
'O calendário de 2027 inclui o Grande Prêmio de Portugal, em Portimão, de 18 a 20 de junho, e o Grande Prêmio da Turquia, em Istambul, de 1 a 3 de outubro. A realização da etapa turca está sujeita à homologação do circuito pela FIA.\n\nAcompanhe os comunicados oficiais sobre credenciamento, logística e horários. Datas de fim de semana não equivalem a horários de sessões.'],
['media-news-24-venues','Calendário 2027: conheça os 24 destinos da temporada','Calendário','A temporada reúne 24 Grandes Prêmios em 22 países, distribuídos ao longo do ano.',
'O calendário prevê 24 etapas: Bahrein, Arábia Saudita, Austrália, Japão, China, Miami, Canadá, Mônaco, Portugal, Grã-Bretanha, Áustria, Bélgica, Hungria, Itália, Espanha (Madrid), Azerbaijão, Turquia, Singapura, Estados Unidos (Austin), Cidade do México, São Paulo, Las Vegas, Catar e Abu Dhabi.\n\nAs datas cadastradas representam os períodos dos fins de semana. Extensão, número de curvas, mapas e horários de sessões devem ser confirmados na documentação oficial de cada circuito.'],
['media-news-sprint-2027','Formato Sprint: dez etapas previstas para 2027','Formato esportivo','Dez finais de semana terão formato Sprint, segundo o calendário divulgado.',
'As etapas Sprint previstas para 2027 são Bahrein, Austrália, Japão, Mônaco, Canadá, Grã-Bretanha, Itália, São Paulo, Catar e Abu Dhabi.\n\nConsulte os horários oficiais publicados pela Formula 1 antes de planejar deslocamentos. O formato Sprint altera a distribuição das sessões ao longo do fim de semana.'],
['media-news-press-coverage','Boas práticas para a cobertura jornalística de um Grande Prêmio','Imprensa','Orientações para planejar pautas, entrevistas, deslocamentos e publicação durante o evento.',
'Planeje a cobertura a partir da agenda oficial e mantenha margem para mudanças operacionais. Confirme local e horário de entrevistas e respeite as áreas de circulação indicadas pela organização.\n\nIdentifique declarações, dados oficiais e análises. Verifique nomes, cargos, equipes e horários. Imagens e gravações devem respeitar regras de direitos e instruções locais.'],
['media-news-press-conferences','Coletivas e entrevistas: como consultar a programação','Imprensa','Saiba onde encontrar compromissos de imprensa e como acompanhar atualizações da agenda.',
'A agenda reúne coletivas, entrevistas, briefings e outras atividades. Cada registro apresenta Grande Prêmio, data, horário, categoria, local, participantes e situação da publicação.\n\nConsulte a agenda antes de cada sessão. A presença de participantes pode mudar; confirme a composição final no comunicado correspondente.'],
['media-news-fia-notices','Comunicados oficiais: como identificar atualizações da FIA','Comunicados','Como acompanhar comunicados, decisões e documentos sem confundir informação confirmada com conteúdo editorial.',
'Consulte documentos oficiais diretamente nas plataformas da FIA e da Formula 1. Em matérias do F1 TrackPass, informe a origem, a data e o contexto do documento.\n\nNão trate agenda preliminar ou publicação demonstrativa como decisão oficial. Quando uma informação estiver pendente, sinalize isso explicitamente.'],
['media-news-photo-guide','Fotografia e audiovisual: orientações para equipes de mídia','Audiovisual','Recomendações sobre circulação, identificação de arquivos e respeito às áreas autorizadas.',
'Antes da cobertura audiovisual, verifique as permissões da credencial e as regras específicas do evento. Nem toda área de imprensa permite tripés, iluminação, gravação ou permanência prolongada.\n\nOrganize arquivos com data, sessão e local. Preserve metadados quando necessário e confira os termos de uso antes de distribuir imagens. As regras oficiais prevalecem sobre este guia geral.']
];
const agenda = [
['2026-12-04','08:00','08:30','Abertura do Media Center e atendimento de credenciamento','Operação','Media Center — balcão de credenciamento','Profissionais de imprensa credenciados'],
['2026-12-04','09:00','09:30','Briefing operacional para imprensa','Briefing','Media Center — sala de briefing','Equipe de comunicação e imprensa'],
['2026-12-04','11:30','12:30','Treino livre 1 — cobertura e zona de imprensa','Sessão de pista','Yas Marina — áreas autorizadas','Equipes de reportagem e fotógrafos'],
['2026-12-04','12:45','13:15','Janela de entrevistas após o Treino Livre 1','Entrevista','Media Pen','Pilotos e representantes, conforme disponibilidade'],
['2026-12-04','15:00','16:00','Treino livre 2 — cobertura e observação técnica','Sessão de pista','Yas Marina — áreas autorizadas','Equipes de reportagem e fotógrafos'],
['2026-12-04','16:15','17:00','Fechamento editorial do primeiro dia','Briefing','Media Center — sala de imprensa','Chefes de reportagem e editores'],
['2026-12-05','09:00','09:30','Briefing de pauta e atualização de acessos','Briefing','Media Center — sala de briefing','Profissionais de imprensa'],
['2026-12-05','12:30','13:30','Treino livre 3 — cobertura e observação técnica','Sessão de pista','Yas Marina — áreas autorizadas','Equipes de reportagem e fotógrafos'],
['2026-12-05','13:45','14:30','Janela de entrevistas pré-classificação','Entrevista','Media Pen','Pilotos e representantes, conforme disponibilidade'],
['2026-12-05','16:00','17:00','Classificação — cobertura e zona de imprensa','Sessão de pista','Yas Marina — áreas autorizadas','Equipes de reportagem e fotógrafos'],
['2026-12-05','17:15','18:00','Coletiva pós-classificação e fechamento do dia','Coletiva','Media Center — sala de coletiva','Pilotos convidados e representantes oficiais'],
['2026-12-06','09:00','09:30','Briefing final e confirmação de procedimentos','Briefing','Media Center — sala de briefing','Profissionais de imprensa credenciados'],
['2026-12-06','11:30','12:30','Preparação editorial e posicionamento para a corrida','Operação','Media Center e áreas autorizadas','Equipes de reportagem e fotógrafos'],
['2026-12-06','13:00','15:00','Grande Prêmio de Abu Dhabi — cobertura da corrida','Corrida','Yas Marina — áreas autorizadas','Equipes de reportagem e fotógrafos'],
['2026-12-06','15:15','16:00','Coletiva pós-corrida e entrevistas finais','Coletiva','Media Center — sala de coletiva','Pilotos e representantes, conforme convocação'],
['2026-12-06','16:00','17:00','Publicação de resultados e encerramento do Media Center','Operação','Media Center','Equipe de imprensa']
];
async function main() {
 if (process.env.MEDIA_SEED_SKIP_BACKUP !== '1') {
   execFileSync(process.execPath, [path.join(__dirname, 'backup.js')], { cwd: path.join(__dirname, '..'), env: process.env, stdio: 'inherit' });
 }
 const db=await lerBanco(); db.circuitos=db.circuitos||[]; db.noticias=db.noticias||[]; db.agenda_imprensa=db.agenda_imprensa||[];
 const agora=new Date().toISOString(); let circuitosCriados=0, circuitosAtualizados=0, noticiasCriadas=0, agendaCriada=0;
 for (const [slug,nome,cidade,pais,inicio,fim,lat,lon,layoutId] of circuitos) {
   const [comprimento, curvas, voltas] = dadosTecnicosCircuitos[slug] || ['', null, null];
   let c=db.circuitos.find(x=>x.id==='gp-2027-'+slug);
   if (!c && slug==='sao-paulo') c=db.circuitos.find(x=>/interlagos|jose carlos pace/i.test(x.nome||'') && /são paulo|sao paulo/i.test(x.cidade||''));
   if (c) { c.nome=/interlagos|jose carlos pace/i.test(c.nome||'') && slug==='sao-paulo' ? c.nome : nome; c.comprimento=comprimento; c.curvas=String(curvas); c.voltas=voltas; c.cidade=cidade; c.pais=pais; c.data_inicio=inicio; c.data_fim=fim; c.temporada=2027; c.mapa_lat=Number(lat); c.mapa_lon=Number(lon); c.mapa_zoom=slug==='spain-madrid'?14:16; c.mapa_layout_url='https://raw.githubusercontent.com/f1db/f1-circuits-svg/main/circuits/minimal/black-outline/'+layoutId+'.svg'; c.mapa_url=c.mapa_layout_url; c.mapa_fonte='Jules Roy — F1 Circuits SVG (CC BY 4.0); OpenStreetMap contributors'+(slug==='spain-madrid'?' · localização aproximada do projeto':''); if (!String(c.orientacoes||'').includes('Temporada 2027')) c.orientacoes=[c.orientacoes,'Temporada 2027 — confirme dados operacionais e técnicos com a organização local.'].filter(Boolean).join('\n\n'); circuitosAtualizados++; }
   else { db.circuitos.push({id:'gp-2027-'+slug,nome,cidade,pais,temporada:2027,comprimento,curvas:String(curvas),voltas,mapa_url:'',media_center:'A definir pela organização local',paddock:'A definir pela organização local',pit_lane:'A definir pela organização local',orientacoes:'Temporada 2027 — confirme dados operacionais e técnicos com a organização local.',data_inicio:inicio,data_fim:fim,mapa_lat:Number(lat),mapa_lon:Number(lon),mapa_zoom:slug==='spain-madrid'?14:16,mapa_layout_url:'https://raw.githubusercontent.com/f1db/f1-circuits-svg/main/circuits/minimal/black-outline/'+layoutId+'.svg',mapa_url:'https://raw.githubusercontent.com/f1db/f1-circuits-svg/main/circuits/minimal/black-outline/'+layoutId+'.svg',mapa_fonte:'Jules Roy — F1 Circuits SVG (CC BY 4.0); OpenStreetMap contributors'+(slug==='spain-madrid'?' · localização aproximada do projeto':''),ativo:false}); circuitosCriados++; }
 }
 let abu=db.circuitos.find(c=>c.id==='gp-2026-abu-dhabi-media') || db.circuitos.find(c=>/abu dhabi/i.test(c.nome||'') && String(c.data_inicio||'').startsWith('2026'));
 if (!abu) { abu={id:'gp-2026-abu-dhabi-media',nome:'Abu Dhabi Grand Prix 2026 — Yas Marina',cidade:'Abu Dhabi',pais:'Emirados Árabes Unidos',comprimento:'5,281 km',curvas:'16',voltas:58,mapa_url:'',media_center:'Media Center — Yas Marina Circuit',paddock:'Conforme credencial e orientação local',pit_lane:'Acesso restrito',orientacoes:'Registro histórico de 4 a 6 de dezembro de 2026. Os horários da agenda são demonstrativos e não representam a tabela oficial da FIA.',data_inicio:'2026-12-04',data_fim:'2026-12-06',ativo:false}; db.circuitos.push(abu); circuitosCriados++; }
 const mapaYasMarina='https://raw.githubusercontent.com/f1db/f1-circuits-svg/main/circuits/minimal/black-outline/yas-marina-2.svg';
 abu.mapa_layout_url=mapaYasMarina; abu.mapa_url=mapaYasMarina; abu.comprimento='5,281 km'; abu.curvas='16'; abu.voltas=58; abu.cidade='Abu Dhabi'; abu.pais='Emirados Árabes Unidos'; abu.mapa_lat=24.4672; abu.mapa_lon=54.6031; abu.mapa_zoom=16; abu.mapa_fonte='Jules Roy — F1 Circuits SVG (CC BY 4.0); OpenStreetMap contributors';
 const welcome=db.noticias.find(n=>n.id==='media-welcome-guide'||n.titulo==='Boas-vindas ao Media Center');
 const w=noticias[0];
 if (welcome) Object.assign(welcome,{id:'media-welcome-guide',titulo:w[1],categoria:w[2],resumo:w[3],conteudo:w[4],publicada:true,publicada_em:welcome.publicada_em||agora,atualizado_em:agora});
 else {db.noticias.push({id:w[0],circuito_id:null,titulo:w[1],categoria:w[2],resumo:w[3],conteudo:w[4],imagem_url:'',publicada:true,criado_em:agora,publicada_em:agora,atualizado_em:agora,autor_id:'system-media-center',autor_nome:'Administração do Media Center'}); noticiasCriadas++;}
 for (const n of noticias.slice(1)) { if(db.noticias.some(x=>x.id===n[0])) continue; db.noticias.push({id:n[0],circuito_id:null,titulo:n[1],categoria:n[2],resumo:n[3],conteudo:n[4],imagem_url:'',publicada:true,criado_em:agora,publicada_em:agora,atualizado_em:agora,autor_id:'system-media-center',autor_nome:'Administração do Media Center'}); noticiasCriadas++; }
 const gpAtivoAtual=db.circuitos.find(c=>c.ativo);
 if(!gpAtivoAtual || String(gpAtivoAtual.data_inicio||'')<'2026-12-04') db.circuitos.forEach(c=>{c.ativo=String(c.id)===String(abu.id);});
 for(let i=0;i<agenda.length;i++){const [data,horario,horario_fim,titulo,categoria,local,participantes]=agenda[i];const id='abu-dhabi-2026-media-'+String(i+1).padStart(2,'0');if(db.agenda_imprensa.some(e=>e.id===id))continue;db.agenda_imprensa.push({id,circuito_id:abu.id,titulo,categoria,data,horario,participantes:participantes+' · Agenda demonstrativa; confirme a programação oficial.',local,status:'Agendado',horario_fim,descricao:'Janela de referência para organização da cobertura, deslocamentos e atendimento de imprensa. Confirme os horários oficiais e eventuais alterações com a organização.',tipo_horario:'Demonstrativo',publicada:true,criado_em:agora,publicada_em:agora,autor_id:'system-media-center',autor_nome:'Administração do Media Center'});agendaCriada++;}
 await salvarBanco(db);
 console.log(JSON.stringify({circuitosTemporada2027:circuitos.length,circuitosCriados,circuitosAtualizados,noticiasCriadas,agendaCriada,totalCircuitos:db.circuitos.length,totalNoticias:db.noticias.length,totalAgenda:db.agenda_imprensa.length},null,2));
}
main().catch(err=>{console.error('Falha ao preparar o Media Center:',err);process.exit(1);});
