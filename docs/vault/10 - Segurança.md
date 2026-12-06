---
titulo: "Segurança"
atualizado: 2026-12-06
status: auditoria
tags: [seguranca, csrf, xss, autorizacao]
---

# Segurança

> Nota preliminar: o relatório dedicado de segurança ainda será consolidado.
> O que está aqui foi verificado diretamente no código.

## Controles implementados

| Controle | Evidência | Observação |
|---|---|---|
| Senhas com bcrypt | `routes/auth.js:279`, `admin.js:121` | Custo 12 em novos cadastros |
| Regeneração de sessão no login | `auth.js:121-129` | Mitiga session fixation |
| Sessão em SQLite | `services/sessoes.js` | Sobrevive a reinício |
| Cookie `httpOnly`, `sameSite=lax`, `secure` em produção | `server.js:69-74` | — |
| CSRF por token de sessão | `middlewares/csrf.js` | Valida POST/PUT/PATCH/DELETE |
| CSRF em AJAX | `public/js/checkin.js:79-86` | Header `X-CSRF-Token` |
| Helmet + CSP | `server.js:41-58` | Ainda com `'unsafe-inline'` |
| Rate limit de login | `auth.js:56-61` | 10/15 min por IP |
| Rate limit de compra | `auth.js:63-78` | 5/h por IP |
| QR assinado HMAC | `services/qr.js` | Segredo `QR_SECRET` |
| Consultas parametrizadas | `services/database.js` | `better-sqlite3` prepared statements |
| Escape de saída | EJS `<%= %>` | Conteúdo de notícia é texto puro |
| Isolamento por organização | `credenciais.js:372-382` | Revalida no backend |
| Auditoria de ações | admin/media/credenciais | Ainda limitada |
| Sem senha em texto puro na UI | `views/admin.ejs` | Hash não é impresso |

## Pontos fortes

- Autorização crítica é feita no servidor, não escondida no frontend.
- IDs de pedido são filtrados por `usuario_id`, evitando IDOR no pagamento.
- Aprovação de solicitação revalida a organização do alvo.
- Rotas `/admin` têm guarda global; `/admin/media` tem guarda adicional.
- Redirecionamento pós-login valida destino interno (`auth.js:23-27`).
- Upload de arquivo não existe, reduzindo superfície de ataque.

## Riscos e lacunas

| Severidade | Achado | Evidência/impacto |
|---|---|---|
| Alto | Sem handler global de erro/404; `async` sem `try/catch` no Express 4 | Requisição pode pendurar; stack trace em dev |
| Alto | `salvarBanco` apaga e reinsere tudo | Perda de dados em concorrência; colunas novas somem |
| Alto | `GET /pagamento/:codigo` grava fora da fila de escrita | Lost update com POST concorrente |
| Alto | `foreign_keys = OFF` e órfãos reais | `pedidos.usuario_id` sem usuário; integridade manual |
| Médio | `admin_imprensa` publica/edita/exclui notícias e agenda | Conflita com a regra “somente admin” |
| Médio | CSP com `'unsafe-inline'` em script/style | Reduz proteção contra XSS |
| Médio | Rate limit em memória, por IP | Reinício zera; NAT compartilha limite; sem lockout por conta |
| Médio | Sucesso de login/compra **zera** o contador do IP | `rateLimit.js:44` + `auth.js:119,335`; permite alternar tentativas |
| Médio | Redefinir senha não invalida sessões antigas | `admin.js:155-162`; sessão vale até 4 h |
| Médio | Sem TTL absoluto de sessão | `maxAge` deslizante; sessão ativa nunca expira |
| Médio | Sem permissões granulares | Qualquer `adm` pode tudo; sem separação de funções |
| Médio | PII e segredos legíveis no host | `.env` 664, `database.json` 664, SQLite 644; não versionados, mas legíveis por usuários locais |
| Médio | Senha padrão de demonstração | `seed` cria contas com a mesma senha; banco atual contém essas contas |
| Médio | Check-in com token determinístico | Screenshot pode ser usado antes do titular; sem rate limit no endpoint |
| Médio | Objeto de usuário com hash enviado à view | Risco se a view mudar/errar |
| Médio | Overfetch de PII no portal da imprensa | `media.js:97-109` espalha CPF/documento/check-in para a view, que não os exibe |
| Médio | `img-src https:` amplo | Conteúdo externo e rastreamento |
| Baixo | `Referer` usado para redirecionar após CSRF inválido | Se ausente, vai para `/` |
| Baixo | Respostas de erro detalhadas em `console.error` | Não vão ao cliente, mas podem conter PII no log |
| Baixo | Sem `Content-Security-Policy-Report-Only`/monitoramento | Falhas de CSP silenciosas |
| Baixo | Sem verificação de dependências (`npm audit`) | Dependências antigas |

## XSS — análise

- EJS escapa por padrão; não há `<%-` com dado de usuário.
- Notícias são texto puro; não há editor rich-text.
- URLs de imagem/mapa são inseridas em `src`; não executam JS em navegadores modernos, mas
  permitem conteúdo externo e quebra visual.
- Há handlers inline (`onerror`, `onclick`, `onsubmit`) — funcionam porque o CSP atual permite.
  Ao endurecer o CSP, eles quebram. Migrar para JS externo antes.
- `checkin.js` escapa manualmente o HTML que monta; correto, mas duplicado.

## CSRF — análise

- Formulários POST incluem `csrfCampo`; o formulário manual de check-in é AJAX e envia header.
- Formulários GET (filtros) não precisam.
- Falha de CSRF em AJAX redireciona para HTML, não devolve JSON; o leitor mostra “falha de comunicação”.
- Token é por sessão e não rotaciona no login (a sessão é regenerada, então o token muda).
- `sameSite=lax` já reduz CSRF em navegadores modernos; o token é defesa em profundidade.

## Autorização — análise

- Perfis são strings fixas; não há tabela de permissões.
- `admin_imprensa` tem o mesmo poder editorial de `adm` no Media Center.
- `imprensa` e `adm` podem ver o portal da imprensa.
- `equipe` só vê a própria organização; validado no backend.
- `publico` só vê os próprios pedidos/ingressos.
- Não há IDOR conhecido nas rotas atuais; toda busca por ID é combinada com o dono/organização.
- Falta teste automatizado de autorização para impedir regressão.

## Recomendações prioritárias

1. Handler global 404/500 + `asyncHandler` ou wrapper para rotas. Sem isso, uma rejeição `async`
   pode encerrar o processo (Node 18) e, se ocorrer após a fila de escrita, **bloquear todos os POSTs**.
2. Remover escrita de GET; expirar pedidos em job/serviço ou aceitar leitura calculada.
3. Migrar para repositórios transacionais; nunca `DELETE FROM` global.
4. Ativar `foreign_keys=ON` após saneamento e backup.
5. Externalizar scripts/handlers e remover `'unsafe-inline'` do CSP.
6. Criar testes de autorização por perfil e por organização.
7. Rate limit por conta + IP; **não** zerar o contador no sucesso; store compartilhado e teto.
8. Invalidar todas as sessões ao trocar senha e definir TTL absoluto.
9. Não passar hash de senha para views; selecionar campos seguros.
10. Auditoria append-only com entidade, antes/depois e IP.
11. Validar `Origin` em escritas quando presente; validar protocolo/host de URLs de imagem.
12. Limitar comprimento de campos; `chmod 600` em `.env` e no banco; nunca usar seed em produção.
13. Revisar o papel `admin_imprensa` com o usuário.

## Achados por categoria (evidências)

### Sessão

- **Fixation:** não encontrado; regeneração no login e na compra.
- **Open redirect:** não encontrado; `destinoSeguro` rejeita `//` e `\` (`auth.js:23-27`).
- **Logout:** invalida o SID no store, mas não limpa o cookie no navegador (`auth.js:145-149`);
  prática recomendada é `clearCookie` com as mesmas opções.
- **Sessões em claro:** o store guarda apenas id/perfil na sessão; não há segredo nela.

### Autorização

- Sem IDOR relevante: pedidos por dono; credenciais/solicitações por organização; rascunhos filtrados.
- `admin_imprensa` tem poder editorial total no Media Center (conflito com a spec).
- Admin pode rebaixar outro admin; só a autodemissão é impedida (`admin.js:139-141`).

### CSRF

- Cobertura completa de POSTs; `timingSafeEqual`; header para AJAX.
- Sem validação de `Origin`/`Referer` como defesa adicional.
- Falha em AJAX redireciona HTML; o leitor mostra “falha de comunicação”.

### XSS

- Nenhum XSS explorável encontrado: `<%= %>` em todo dado armazenado; `checkin.js` escapa manualmente.
- CSP com `'unsafe-inline'` reduz a defesa em profundidade; handlers inline impedem endurecer agora.
- URLs de imagem/mapa não são validadas no servidor; `img-src https: data:` permite tracking.

### Injeção e integridade

- SQL injection não encontrada; consultas preparadas e lista constante de tabelas.
- Mass assignment não encontrado; campos montados explicitamente.
- Sem upload; body limits de 100 kb/50 kb.
- Sem limites de comprimento por campo.
- `salvarBanco` + `foreign_keys=OFF` é o maior risco de integridade.

### Lógica de negócio

- **Pix simulado**: a confirmação não verifica pagamento real. Aceitável no escopo escolar;
  bloquear em produção (`PIX_SIMULADO=false`) e exigir webhook assinado se um dia houver PSP.
- **Limite por CPF**: correto na criação e no pagamento, mas CPF é autodeclarado; há risco de
  consumir a cota de terceiros com pedidos pendentes (griefing). Mitigar com expiração curta e
  limite por conta + CPF.
- **Check-in**: HMAC impede forja, mas o token é determinístico e não vinculado ao portador;
  screenshot compartilhado pode ser usado antes. Sem rate limit no endpoint.
- **Escalada em solicitações**: não encontrada.

### Operação

- **Seed**: contas de demonstração com senha única; nunca rodar em produção.
- **Permissões de arquivo**: `.env` e `database.json` em 664; SQLite em 644. Não versionados,
  mas legíveis localmente. Aplicar 600 e usuário dedicado.
- **`trust proxy`** só em produção; se mal configurado, `X-Forwarded-For` forjado contorna limites.
- **Sem MFA** e sem limite de sessões para contas administrativas.
- **Sem 404/500** estilizados; o handler padrão pode expor stack em desenvolvimento.

Ver também [[12 - Problemas conhecidos]] e [[13 - Decisões pendentes]].
