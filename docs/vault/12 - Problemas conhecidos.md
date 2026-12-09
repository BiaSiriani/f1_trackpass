---
titulo: "Problemas conhecidos"
atualizado: 2026-12-06
status: auditoria
tags: [problemas, riscos, wip]
---

# Problemas conhecidos

Legenda: **P0** bloqueia confiança nos dados/segurança; **P1** importante para a evolução;
**P2** melhoria. Nada aqui foi corrigido ainda.

## Trabalho em andamento (não commitado)

| Item | Evidência | Estado |
|---|---|---|
| Página de pedidos | `routes/admin.js:229-294` | Sem branch em `views/admin.ejs`, sem link, sem view própria → página vazia |
| Gerador de demonstração | `views/media-admin.ejs:77-83` | Form aponta para `POST /admin/media/demo/gerar`, rota inexistente |
| Modelos de notícia | `routes/media.js:62-78` | Constante `MODELOS_NOTICIAS` sem uso |
| Helper de data | `routes/media.js:213-217` | `dataRelativa` sem uso |

> Essas alterações pertencem ao usuário. Não devem ser apagadas nem “consertadas” sem aprovação.

## Dados e persistência

| Prioridade | Problema | Evidência | Impacto |
|---|---|---|---|
| P0 | `salvarBanco` apaga e reinsere todas as tabelas | `services/database.js:333-349` | Lost updates, colunas novas apagadas, custo alto |
| P0 | `foreign_keys = OFF` | `database.js:35` | Órfãos; integridade manual |
| P0 | Pedido `confirmado` no banco | Inspeção 06/12: `PED-F50920`, usuário órfão | Não gera ingressos; receita ignora |
| P1 | IDs mistos (numérico e UUID) | `admin.js:79` vs `randomUUID()` | Joins frágeis via `String()`; risco de colisão |
| P1 | `coletivas` com `AUTOINCREMENT` e insert sem id | `database.js:65-71,269-271` | IDs mudam a cada gravação |
| P1 | Setores e zonas em código | `config/ingressos.js`, `config/regras.js` | Admin não gerencia preços/zonas |
| P1 | `credenciados` mistura ingresso, roster, imprensa | `pedidos.js:99`, `media.js:103` | Relatórios e regras frágeis |
| P1 | `usuarios.codigo_ingresso` duplica o primeiro ingresso | `pedidos.js:115-119` | Fonte de verdade duplicada |
| P1 | Um único GP ativo | `circuitos.ativo` | Catálogo e agenda limitados |
| P1 | Auditoria limitada a 500 e truncada | `admin.js:27` | Perda de evidência |
| P2 | Índices ausentes para consultas editoriais/auditoria | schema | Performance futura |

## Segurança e robustez

| Prioridade | Problema | Evidência | Impacto |
|---|---|---|---|
| P0 | Sem handler global 404/500 | `server.js` | Páginas feias; erros não tratados |
| P0 | `async` sem `try/catch` em rotas admin | `routes/admin.js:33-171` | Requisição pode pendurar no Express 4 |
| P1 | `GET /pagamento/:codigo` grava | `routes/pagamento.js:32-37` | Lost update fora da serialização |
| P1 | `admin_imprensa` publica/exclui | `routes/media.js` guards | Conflito com a spec |
| P1 | CSP com `'unsafe-inline'` | `server.js:45-46` | Proteção XSS reduzida |
| P1 | Rate limit por IP em memória | `middlewares/rateLimit.js` | Reinício zera; NAT compartilha |
| P1 | Sucesso de login/compra zera o contador | `rateLimit.js:44`, `auth.js:119,335` | Limite vira “tentativas falhas”, não tentativas |
| P1 | Redefinir senha não invalida sessões | `admin.js:155-162` | Sessão comprometida continua válida |
| P1 | Sem TTL absoluto de sessão | `server.js:73` | Sessão ativa nunca expira |
| P1 | PII/hashes passam para views | `admin.js:106`, `media.js:97-109` | Exposição futura por engano |
| P1 | Seed com senha padrão | `scripts/seed.js:28` | Takeover se usado fora de demo |
| P1 | Check-in determinístico | `services/qr.js` | Screenshot reutilizável antes do titular |
| P2 | CSRF AJAX redireciona HTML | `middlewares/csrf.js:47-50` | Leitor mostra “falha de comunicação” |
| P2 | `img-src https:` amplo | `server.js:48` | Conteúdo/rastreamento externo |

## Produto e UX

| Prioridade | Problema | Evidência | Impacto |
|---|---|---|---|
| P0 | Sem estoque/capacidade | schema | Não há “ingressos disponíveis” |
| P0 | Logout oculto no mobile | CSS 532, 637, 796 | Usuário não consegue sair em dispositivo compartilhado |
| P1 | Foco removido com `outline:none` | CSS 129–133, 502 | Navegação por teclado prejudicada |
| P1 | 66 declarações de 8–9px | `style.css` | Legibilidade e zoom |
| P1 | Ações destrutivas sem confirmação | `admin.ejs:52` | Bloqueio/reset acidental |
| P1 | CSS morto e `!important` | CSS 641–692, 784–1034 | Manutenção e regressão |
| P1 | Três sidebars e 7 sistemas de botão | views/CSS | Inconsistência e custo |
| P1 | Sem 404/500 estilizados | `server.js` | Experiência ruim |
| P1 | Rotas globais `/novo`, `/editar/:id`, `/excluir/:id` | `routes/credenciais.js:145-368` | Namespace raiz; risco de colisão e confusão |
| P1 | Sem arquivo editorial por GP | `routes/media.js:112-117` | Trocar o GP ativo esconde conteúdo anterior |
| P0 | Dashboard admin sem vendas/pedidos/receita | `admin.js:33-45` | Não é centro de comando |
| P1 | Sem página de escuderias na imprensa | `routes/media.js` | Lacuna da spec |
| P1 | Sem calendário/classificação | `services/f1` | Lacuna da spec |
| P1 | Identidade por equipe ausente | `organizacoes` | Lacuna visual |
| P1 | Portal da equipe não gerencia usuários | `credenciais.js` | Confunde acesso ao evento com plataforma |
| P1 | Sem 404 estilizado | `server.js` | Experiência ruim |
| P1 | Tabelas/listas sem paginação | views | Escala ruim |
| P2 | Textos desatualizados | `views/site/home.ejs:170` diz “cada conta gera um ingresso”, mas o limite é 4 | Informação incorreta |
| P2 | Checkout diz “disponíveis imediatamente”, mas só após Pix | `comprar-ingresso.ejs:72` | Expectativa errada |
| P2 | Sem loading/skeleton | views | Percepção de lentidão |
| P2 | Ícones glifos | views | Inconsistência e acessibilidade |

## Integrações F1

| Prioridade | Problema | Evidência | Impacto |
|---|---|---|---|
| P1 | Cache só em memória | `services/f1/index.js:5` | Reinício perde dados; sem fallback |
| P1 | Sem snapshot no banco | schema | Tela vazia se a API cair |
| P1 | Esperas de 350 ms entre endpoints | `openf1.js:90-97` | Painel lento |
| P1 | Dados hardcoded de nacionalidade/foto | `openf1.js:157-180` | Informação pode envelhecer/errar |
| P2 | Sem circuit breaker/backoff | `services/f1` | Repetição de falhas |
| P2 | Cache do grid sem deduplicação de requests em voo | `routes/media.js:8-11` | Rajadas simultâneas podem duplicar chamadas |
| P2 | Sem classificação/calendário | `services/f1` | Lacuna funcional |

## Bugs prováveis (verificar na implementação)

1. `GET /admin/pedidos` com `comprador_email` nulo → `toLowerCase()` lança erro (`admin.js:241`).
2. Pedido `confirmado` não é aceito por `confirmarPagamento` nem somado no faturamento.
3. `GET /pagamento/:codigo` pode expirar e salvar concorrendo com um POST.
4. `POST /admin/checkin/validar` responde JSON, mas falha de CSRF responde redirect.
5. `admin/credenciais` revoga ingresso e apaga usuário (`credenciais.js:352-356`), podendo deixar
   pedidos órfãos.
6. `admin/dashboard` conta ingressos e jornalistas como “credenciais emitidas”.
7. `home.ejs` e o checkout têm textos contraditórios com as regras atuais.
8. `seed --force` apaga tudo via `salvarBanco`; não deve ser usado em dados reais.

## O que NÃO é problema (e deve ser preservado)

- Fluxo de compra e Pix simulado.
- QR assinado e check-in.
- Login/logout e redirecionamento por perfil.
- Isolamento por organização no portal da equipe.
- Media Center e edição de conteúdo.
- CSRF e helmet.
- Página de ingressos e histórico do espectador.
