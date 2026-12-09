---
titulo: "Rotas e perfis"
atualizado: 2026-12-06
status: auditoria
tags: [rotas, autorizacao, perfis]
---

# Rotas e perfis

Ordem de montagem em `server.js:94-99`: site → auth → pagamento → admin → media → credenciais.
Rotas são todas montadas na raiz (`app.use('/', router)`), então o caminho completo é o declarado.

## Matriz de acesso

| Rota | Método | Quem acessa | Validação no backend |
|---|---|---|---|
| `/` | GET | Público | — |
| `/ingressos` | GET | Público | — |
| `/ingressos` | POST | Público | setor, CPF, quantidade, termos, limite por CPF |
| `/comprar-ingresso` | GET/POST | Público | redireciona / mesmo handler |
| `/login`, `/entrar` | GET/POST | Público | bcrypt + rate limit |
| `/logout` | POST | Logado | CSRF |
| `/minha-conta` | GET | `publico` | autentica; redireciona outros perfis |
| `/pagamento/:codigo` | GET | `publico` dono | filtra por `usuario_id` |
| `/pagamento/:codigo/pagar` | POST | `publico` dono | filtra por `usuario_id` |
| `/pagamento/:codigo/cancelar` | POST | `publico` dono | filtra por `usuario_id` |
| `/painel` | GET | Autenticado | redireciona por perfil; filtra por organização |
| `/equipe` | GET | `equipe` | `carregarContextoEquipe` |
| `/acessos` | GET | `equipe` | `carregarContextoEquipe` |
| `/solicitacoes` | GET/POST | `equipe` | `carregarContextoEquipe`; alvo precisa ser da equipe |
| `/solicitacoes/:id/aprovar` | POST | `adm` | revalida organização, zona, duplicidade |
| `/solicitacoes/:id/rejeitar` | POST | `adm` | status pendente |
| `/novo` | GET/POST | `adm` | valida zona x tipo de organização |
| `/editar/:id` | GET/POST | `adm` | — |
| `/excluir/:id` | POST | `adm` | — |
| `/imprensa` e seções | GET | `imprensa`, `adm`, `admin_imprensa` | `exigirImprensa` |
| `/imprensa/pilotos/:id` | GET | idem | busca por número/sigla/nome |
| `/imprensa/jornalistas/:id` | GET | idem | — |
| `/imprensa/noticias/:id` | GET | idem | — |
| `/admin/*` | GET/POST | `adm`; `admin_imprensa` só `/admin/media*` | `router.use('/admin', ...)` |
| `/admin/media*` | GET/POST | `adm`, `admin_imprensa` | `somenteAdminMidia` por rota |
| `/admin/checkin/validar` | POST | `adm` | QR HMAC + estado do check-in |

## Detalhes de autorização

- `autenticarUsuario` relê o usuário no banco a cada requisição e atualiza perfil/organização na sessão (`middlewares/auth.js:3-22`). Conta inativa derruba a sessão.
- `somenteAdmin` aceita apenas `adm`; `somenteAdminMidia` aceita `adm` e `admin_imprensa`.
- O portal da equipe **não** confia no `organizacao_id` da sessão para listar: `carregarContextoEquipe` recarrega o usuário e usa a organização real (`routes/credenciais.js:372-382`).
- O portal público filtra pedidos e ingressos por `usuario_id` (`routes/site.js:60-67`).
- O admin protege todo `/admin`, mas o Media Center usa um segundo guard por rota.
- Não há permissões granulares: tudo é comparação de string `tipo_perfil`.

## Rotas com problemas

| Rota | Problema |
|---|---|
| `GET /admin/pedidos` | Trabalho não commitado; sem branch em `views/admin.ejs` nem view própria → página vazia; busca pode quebrar com `comprador_email` nulo (`routes/admin.js:240-243`) |
| `POST /admin/media/demo/gerar` | Formulário existe em `views/media-admin.ejs:79`, rota não existe |
| `GET /imprensa/:secao` inválida | Retorna texto puro 404 em vez do shell estilizado (`routes/media.js:184`) |
| `GET /pagamento/:codigo` | Pode gravar (expirar) fora da serialização de escritas |
| `/novo`, `/editar/:id`, `/excluir/:id` | Ocupam namespace raiz; dificultam futuras rotas e não indicam o domínio |
| Qualquer rota inexistente | Sem 404 customizado; Express devolve HTML padrão |
| Handlers admin sem `try/catch` | Rejeição não tratada no Express 4 |

## Middlewares globais

| Middleware | Efeito |
|---|---|
| `helmet` | CSP com `'unsafe-inline'` em script/style; `img-src https:`; `frame-ancestors 'self'` |
| `express.urlencoded/json` | Limites de 100 kb / 50 kb |
| `session` | Cookie `httpOnly`, `lax`, `secure` em produção, 4 h |
| flash | `erro`, `sucesso`, `usuarioSessao` em `res.locals` |
| `csrf` | Token por sessão; valida escrita; redireciona ao Referer interno |
| `serializarEscritas` | Fila global para POST/PUT/PATCH/DELETE, exceto `/login`, `/entrar`, `/logout` |

## Convenções a preservar

- URLs atuais e redirects (`/entrar`, `/ingressos`, `/minha-conta`, `/painel`, `/imprensa`, `/admin/*`).
- Redirecionamento por perfil em `destinoPorPerfil`.
- Rotas administrativas sempre com `autenticarUsuario` + guarda de perfil.
- CSRF em todo formulário de escrita.
