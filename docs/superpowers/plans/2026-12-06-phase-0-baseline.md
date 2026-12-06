# Fase 0 — Baseline, Backup e Testes de Caracterização

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar uma rede de segurança antes de qualquer evolução: backup verificável, aplicação testável e testes automatizados dos fluxos que não podem quebrar.

> Este é o **plano 1 de 9** e cobre apenas a Fase 0. As fases seguintes têm planos próprios,
> listados ao final. A especificação completa permanece em `docs/vault/17 - Especificação alvo.md`.

**Architecture:** Extrair a construção do Express de `server.js` para `app.js` (exportando o app, sem `listen`), manter `server.js` apenas como bootstrap. Adicionar suíte com `node:test` nativo, banco SQLite temporário por arquivo de teste e fixtures mínimas. Nenhuma rota, view ou regra de negócio muda nesta fase.

**Tech Stack:** Node.js 18, Express 4, EJS, `better-sqlite3`, `node:test`, `fetch` nativo.

**Spec:** `docs/vault/17 - Especificação alvo.md` (aprovada em 2026-12-06; decisões em `docs/vault/13 - Decisões pendentes.md`).

## Global Constraints

- Não adicionar dependências de runtime nem de teste; usar `node:test` e `fetch` nativos.
- Não alterar o comportamento de rotas, views, checkout, Pix, QR, login ou banco.
- Não tocar em `routes/admin.js`, `routes/media.js` ou `views/media-admin.ejs` (WIP do usuário).
- Testes nunca usam `data/f1-trackpass.sqlite` nem `database.json`.
- `git add` sempre por caminho explícito; nunca `git add -A` ou `git add .`.
- Não executar `npm run seed -- --force`.
- Node 18.19+; comandos devem funcionar nessa versão.
- Toda escrita de teste usa banco temporário com `SQLITE_PATH` e `DB_PATH` apontando para arquivos temporários.
- Segredos de teste são valores fixos e óbvios (`test-session-secret`, `test-qr-secret`), nunca os do `.env`.

## Review Focus

1. **Isolamento do banco de testes:** uma configuração errada de `DB_PATH` pode importar `database.json` para o banco temporário ou, pior, apontar para o banco real. O teste que prova o isolamento deve falhar se o caminho não for temporário.
2. **Sessão e CSRF nos testes:** o cliente de teste precisa manter cookie e token corretamente; um teste que “passa” sem CSRF não prova nada. Deve existir um caso que falha sem token.
3. **Rate limit entre testes:** o limitador é por IP e em memória; testes no mesmo processo podem se bloquear. Cada caso deve usar IP distinto via `X-Forwarded-For` com `trust proxy` de teste, ou ficar abaixo do limite.
4. **Bootstrap:** a extração para `app.js` não pode fazer o app escutar ao ser importado, nem pular `migrarSenhasParaHash()` antes do `listen`.
5. **WIP intacto:** nenhum commit desta fase pode incluir os três arquivos não commitados do usuário.

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `app.js` (novo) | Construir e exportar o app Express; sem `listen` |
| `server.js` (modificar) | Bootstrap: migrar senhas e escutar |
| `scripts/backup.js` (novo) | Backup consistente do SQLite com `better-sqlite3` |
| `tests/helpers/ambiente.js` (novo) | Definir env de teste antes de qualquer `require` |
| `tests/helpers/banco.js` (novo) | Criar banco temporário, semear fixture, resetar |
| `tests/helpers/servidor.js` (novo) | Subir app em porta efêmera e encerrar |
| `tests/helpers/cliente.js` (novo) | Cookie jar, GET/POST e extração de CSRF |
| `tests/helpers.test.js` (novo) | Provar isolamento, fixture e CSRF |
| `tests/auth.test.js` (novo) | Login, logout, perfis e isolamento de organização |
| `tests/ingressos.test.js` (novo) | Compra, limite, Pix simulado, QR, histórico |
| `tests/csrf-sessao.test.js` (novo) | CSRF, sessão, rate limit e 404 |
| `tests/backup.test.js` (novo) | Backup íntegro e não destrutivo |
| `package.json` (modificar) | Scripts `test` e `backup` |

---

### Task 1: Backup verificável do SQLite

**Files:**
- Create: `scripts/backup.js`
- Modify: `package.json`
- Modify: `.gitignore`
- Test: `tests/backup.test.js`

**Interfaces:**
- Consumes: `SQLITE_PATH` de `services/database.js` ou do ambiente.
- Produces: `node scripts/backup.js --out <arquivo>` gravando um SQLite íntegro; exit code 0 em sucesso, 1 em erro.

- [ ] **Step 1: Escrever o teste que falha**

`tests/backup.test.js` deve:
1. Criar um SQLite temporário com `better-sqlite3`, tabela `usuarios(id TEXT PRIMARY KEY, usuario TEXT)` e uma linha.
2. Rodar `node scripts/backup.js --out <temp>/backup.sqlite` com `SQLITE_PATH` apontando para o banco temporário, via `child_process.execFileSync`.
3. Abrir o backup em modo somente leitura e afirmar:
   - `PRAGMA integrity_check` retorna `ok`;
   - `SELECT usuario FROM usuarios` retorna a linha original;
   - o arquivo original continua existindo e inalterado.

Asserções mínimas:

```js
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
assert.equal(db.prepare('SELECT usuario FROM usuarios').get().usuario, 'teste-backup');
assert.ok(fs.existsSync(origem));
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/backup.test.js`
Expected: FAIL porque `scripts/backup.js` não existe.

- [ ] **Step 3: Implementar `scripts/backup.js`**

Comportamento:
- Ler argumentos `--out <caminho>` e `--force`.
- Se `--out` não vier, usar `backups/f1-trackpass-YYYYMMDD-HHmmss.sqlite`.
- Criar o diretório de destino.
- Abrir `SQLITE_PATH` em modo somente leitura.
- Usar `db.backup(destino)` (API do `better-sqlite3`) e aguardar a Promise.
- Recusar sobrescrever existente sem `--force`.
- Fechar o banco e imprimir o caminho absoluto.
- Em erro, imprimir mensagem e `process.exitCode = 1`.

Não copiar `-wal`/`-shm` manualmente; `db.backup` produz um arquivo consistente.

- [ ] **Step 4: Rodar e ver passar**

Run: `node --test tests/backup.test.js`
Expected: PASS.

- [ ] **Step 5: Adicionar scripts ao `package.json`**

Adicionar sem remover os existentes:

```json
"backup": "node scripts/backup.js",
"test": "node --test tests/*.test.js"
```

Adicionar `backups/` ao `.gitignore` para nunca versionar cópias com PII.

- [ ] **Step 6: Commit**

```bash
git add scripts/backup.js tests/backup.test.js package.json .gitignore
git commit -m "chore: add verified sqlite backup and test script"
```

---

### Task 2: Exportar o app sem escutar

**Files:**
- Create: `app.js`
- Modify: `server.js`
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: todas as rotas e middlewares atuais.
- Produces: `module.exports = app` (função Express); `server.js` continua sendo o único ponto que chama `listen`.

- [ ] **Step 1: Escrever o teste que falha**

`tests/app.test.js`:
- `require('./helpers/ambiente')` antes de qualquer outro require.
- `const app = require('../app');`
- Afirma `typeof app === 'function'`, `app.get('view engine') === 'ejs'` e que `app.get('views')` termina em `/views`.
- Afirma que importar o app não abre porta: não deve haver `server.listening`; para provar, importar e checar que o processo termina sozinho (o teste roda até o fim sem `unref`).

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/app.test.js`
Expected: FAIL porque `app.js` não existe.

- [ ] **Step 3: Extrair `app.js`**

Mover de `server.js` para `app.js`:
- `require('./config/env')` no topo;
- criação do `express()`;
- `app.disable`, view engine, trust proxy;
- helmet;
- body parsers e static;
- sessão;
- flash;
- CSRF;
- serialização;
- `app.use` dos routers;
- `module.exports = app`.

Não mover:
- `migrarSenhasParaHash()`;
- `app.listen`;
- tratamento de falha de inicialização.

- [ ] **Step 4: Enxugar `server.js`**

`server.js` deve ficar apenas com:

```js
const app = require('./app');
const { migrarSenhasParaHash } = require('./services/database');
const PORT = process.env.PORT || 3000;

migrarSenhasParaHash()
    .then(() => app.listen(PORT, () => console.log(`Servidor F1 TrackPass rodando em http://localhost:${PORT}`)))
    .catch(err => { console.error('Erro ao inicializar o servidor:', err); process.exit(1); });
```

- [ ] **Step 5: Rodar e ver passar**

Run: `node --test tests/app.test.js`
Expected: PASS.

Run:
```bash
SQLITE_PATH=/tmp/f1-smoke-$$.sqlite DB_PATH=/tmp/f1-smoke-legacy-$$.json SESSION_SECRET=test-session-secret timeout 5s npm start
```
Expected: imprime “Servidor F1 TrackPass rodando” e o `timeout` encerra com código 124. Nenhum erro de migração e o banco real não é tocado.

- [ ] **Step 6: Commit**

```bash
git add app.js server.js tests/app.test.js
git commit -m "refactor: extract express app from server bootstrap"
```

---

### Task 3: Infraestrutura de testes isolada

**Files:**
- Create: `tests/helpers/ambiente.js`
- Create: `tests/helpers/banco.js`
- Create: `tests/helpers/servidor.js`
- Create: `tests/helpers/cliente.js`
- Test: `tests/helpers.test.js`

**Interfaces:**
- `ambiente.js` exporta `configurarAmbiente()` e `limparAmbiente()`.
- `banco.js` exporta `semearBanco()`, `resetarBanco()` e `consultarBanco()`.
- `servidor.js` exporta `iniciarServidor()` → `{ baseUrl, encerrar }`.
- `cliente.js` exporta `criarCliente(baseUrl)` → `{ get, postForm, csrf, cookies }`.

- [ ] **Step 1: Escrever o teste que falha**

`tests/helpers.test.js` deve:
1. Chamar `configurarAmbiente()` antes de qualquer require do app.
2. Afirmar que `process.env.SQLITE_PATH` e `process.env.DB_PATH` estão sob `os.tmpdir()` e **não** contêm `data/f1-trackpass.sqlite`.
3. Semear a fixture, consultar via `consultarBanco()` e afirmar:
   - 4 organizações;
   - 5 usuários (adm, ferrari, redbull, imprensa, publico);
   - 1 circuito ativo;
   - 1 notícia publicada e 1 evento publicado.
4. Subir o servidor, criar cliente, GET `/entrar`, extrair `_csrf` e afirmar que o token tem 48 caracteres hexadecimais.
5. Fazer GET `/` e afirmar status 200 e que o corpo contém o nome do GP da fixture.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/helpers.test.js`
Expected: FAIL porque os helpers não existem.

- [ ] **Step 3: Implementar `ambiente.js`**

`ambiente.js` deve configurar o ambiente **no momento do require** (idempotente) e exportar os caminhos.
Qualquer helper que dependa do app deve começar com `require('./ambiente')`.

Antes de qualquer require de `app`, definir:
- `NODE_ENV=test`
- `SESSION_SECRET=test-session-secret-...` (>= 32 chars)
- `QR_SECRET=test-qr-secret`
- `PIX_KEY=pix@teste.local`
- `PIX_EXPIRACAO_MINUTOS=30`
- `SQLITE_PATH=<tmp>/f1-trackpass-<uuid>.sqlite`
- `DB_PATH=<tmp>/legacy-<uuid>.json` (**arquivo inexistente**, para impedir importação de `database.json`)

Exportar os caminhos e uma função que remove os arquivos ao final. Não usar `delete require.cache` para o app; cada arquivo de teste é um processo separado.

- [ ] **Step 4: Implementar `banco.js`**

Começar com `require('./ambiente')`. `semearBanco()` deve:
- `require('../services/database')` após o ambiente configurado;
- montar um snapshot com `salvarBanco`:
  - organizações: **Equipe Alfa** (Equipe), **Equipe Beta** (Equipe), **Veículo Gama** (Imprensa), **Publico** (Publico);
  - usuários: `admin` (adm), `alfa` (equipe/Equipe Alfa), `beta` (equipe/Equipe Beta), `imprensa` (imprensa/Veículo Gama), `publico` (publico);
  - senha de todos: hash bcrypt de `senha-teste-123` com custo 4;
  - credenciados: “Piloto Alfa”, “Piloto Beta”, “Jornalista Gama”;
  - um circuito ativo “Autódromo de Teste” com datas futuras;
  - uma notícia publicada e um evento publicado vinculados ao circuito;
  - `pedidos: []`, `solicitacoes: []`, `auditoria: []`, `coletivas: []`.
- IDs em string (`org-alfa`, `user-admin` etc.) para não depender de numeração.

> Usar nomes **não mapeados** em `config/f1-teams.js` é obrigatório: assim `/painel` não dispara
> OpenF1/Jolpica e a suíte permanece offline e determinística.

`resetarBanco()` chama `semearBanco()` novamente. `consultarBanco()` chama `lerBanco()`.

- [ ] **Step 5: Implementar `servidor.js`**

Começar com `require('./ambiente')`.
- `const app = require('../../app')` após o ambiente configurado.
- `const server = app.listen(0)`; aguardar `listening`.
- `baseUrl = http://127.0.0.1:${server.address().port}`.
- `encerrar()` fecha o servidor e remove o banco.
- Em `NODE_ENV=test`, habilitar `app.set('trust proxy', 1)` para permitir IP distinto via `X-Forwarded-For`.

- [ ] **Step 6: Implementar `cliente.js`**

- Cookie jar simples em `Map`.
- `get(path, { headers })`: usa `fetch(..., { redirect: 'manual' })`, envia `Cookie`, armazena `set-cookie` (regex `connect.sid=...`).
- `postForm(path, dados, { headers })`: `URLSearchParams`, `Content-Type: application/x-www-form-urlencoded`, `redirect: 'manual'`, inclui `_csrf` se ainda não estiver em `dados`.
- `csrf(path)`: GET, regex `name="_csrf" value="([^"]+)"`.
- `ip`: helper que define `X-Forwarded-For` único por cliente.

`criarCliente(baseUrl, { ip })` deve aceitar um IP explícito. **Cada caso de login/compra usa um IP único**
para não herdar o contador do rate limit de outro caso. O teste de rate limit usa um IP dedicado.

- [ ] **Step 7: Rodar e ver passar**

Run: `node --test tests/helpers.test.js`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add tests/helpers tests/helpers.test.js
git commit -m "test: add isolated app, database and http test helpers"
```

---

### Task 4: Caracterizar autenticação e autorização

**Files:**
- Test: `tests/auth.test.js`

**Interfaces:**
- Consumes: helpers da Task 3.
- Produces: cobertura de login/logout, destinos por perfil e isolamento entre organizações.

- [ ] **Step 1: Escrever os testes**

Casos e asserções:

```js
test('login inválido retorna 401 e não cria sessão', ...);
test('login do admin redireciona para /admin/dashboard', ...);
test('anônimo em /admin/dashboard é redirecionado para /login', ...);
test('equipe não acessa /admin/dashboard', ...);
test('público não acessa /painel', ...);
test('equipe vê apenas credenciais da própria organização', ...);
test('logout invalida a sessão', ...);
test('usuário inativo não autentica', ...);
```

Cada teste de login usa `criarCliente(baseUrl, { ip: '10.0.0.X' })` com X único; não compartilhar IP
entre casos que fazem login.

Para o isolamento:
- Login como `alfa`.
- GET `/painel` deve conter “Piloto Alfa” e **não** conter “Piloto Beta”.
- Login como `beta` em outro cliente; GET `/painel` deve conter “Piloto Beta” e não “Piloto Alfa”.
- GET `/equipe` como alfa não deve listar o piloto da Beta.
- GET `/imprensa` como alfa deve redirecionar para `/`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/auth.test.js`
Expected: FAIL em pelo menos um caso antes dos ajustes de fixture/helper (ex.: seletor de corpo ou cookie).

- [ ] **Step 3: Ajustar apenas testes/helpers**

Não alterar rotas nesta task. Se um caso falhar por comportamento real inesperado, registrar no plano/vault e **não** “corrigir” a rota nesta fase; o objetivo é caracterizar o comportamento atual.

- [ ] **Step 4: Rodar e ver passar**

Run: `node --test tests/auth.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/auth.test.js
git commit -m "test: characterize authentication and organization isolation"
```

---

### Task 5: Caracterizar compra, Pix e QR

**Files:**
- Test: `tests/ingressos.test.js`

**Interfaces:**
- Consumes: helpers, `SETORES` de `config/ingressos.js`, `verificarPayloadQr` de `services/qr.js`, `lerBanco` de `services/database.js`.
- Produces: cobertura do fluxo que não pode quebrar.

- [ ] **Step 1: Escrever os testes**

Casos:

```js
test('GET /ingressos lista os setores e o GP ativo', ...);
test('compra válida cria pedido pendente e redireciona para o pagamento', ...);
test('CPF inválido é rejeitado', ...);
test('setor inválido é rejeitado', ...);
test('quantidade acima de 4 é rejeitada', ...);
test('termos não aceitos são rejeitados', ...);
test('pagamento simulado confirma o pedido e emite QR verificável', ...);
test('pedido pago aparece em /minha-conta', ...);
test('segundo pagamento do mesmo pedido não duplica ingressos', ...);
```

Asserções do fluxo feliz:
- POST `/ingressos` → status 302, `Location` começa com `/pagamento/PED-`.
- `lerBanco().pedidos` contém o pedido com `status === 'pendente'`.
- GET da página de pagamento → 200 e contém “Simular pagamento”.
- POST `/pagamento/:codigo/pagar` com CSRF → 302 `/minha-conta`.
- Pedido agora `status === 'pago'`.
- Existe exatamente 1 `credenciado` com `funcao === 'Espectador'` e `pedido_id === pedido.id`.
- `verificarPayloadQr(gerarPayloadQr(documento)) === documento`.
- GET `/minha-conta` contém o código do ingresso.

Usar CPFs válidos conhecidos e distintos por caso:
- `52998224725`
- `11144477735`

Cada caso de compra deve usar `X-Forwarded-For` distinto para não colidir com o rate limit.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/ingressos.test.js`
Expected: FAIL antes dos ajustes de helper (cookie/CSRF/redirect).

- [ ] **Step 3: Ajustar apenas testes/helpers**

Não alterar `routes/auth.js`, `routes/pagamento.js`, `services/pedidos.js` ou `services/pix.js`. Se houver divergência real, registrar; correção é de outra fase.

- [ ] **Step 4: Rodar e ver passar**

Run: `node --test tests/ingressos.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/ingressos.test.js
git commit -m "test: characterize ticket purchase, pix simulation and qr issuance"
```

---

### Task 6: Caracterizar CSRF, sessão, rate limit e 404

**Files:**
- Test: `tests/csrf-sessao.test.js`

**Interfaces:**
- Consumes: helpers.
- Produces: provas de que as defesas atuais funcionam e de que a ausência de 404 customizado não altera o status.

- [ ] **Step 1: Escrever os testes**

Casos:

```js
test('POST sem token CSRF não autentica', ...);
test('POST com token inválido não autentica', ...);
test('login bem-sucedido regenera o cookie de sessão', ...);
test('logout remove a validade da sessão', ...);
test('11ª tentativa de login falha retorna 429', ...);
test('rota inexistente retorna 404', ...);
```

Detalhes:
- Sem token: POST `/entrar` com credenciais válidas → 302; depois GET `/admin/dashboard` → 302 `/login`.
- Token inválido: obter token com GET, trocar por `'0'.repeat(48)` no POST → 302 e sem sessão.
- Regeneração: comparar `connect.sid` antes e depois do login; devem ser diferentes.
- Rate limit: 10 POSTs com senha errada e token válido; o 11º deve ter status 429. Não usar login bem-sucedido no meio.
- 404: GET `/rota-que-nao-existe` → status 404. Não afirmar corpo, pois a página customizada virá na Fase 2.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/csrf-sessao.test.js`
Expected: FAIL antes dos ajustes de helper.

- [ ] **Step 3: Ajustar apenas testes/helpers**

Não alterar `middlewares/csrf.js`, `middlewares/rateLimit.js` ou `routes/auth.js`.

- [ ] **Step 4: Rodar e ver passar**

Run: `node --test tests/csrf-sessao.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/csrf-sessao.test.js
git commit -m "test: characterize csrf, session, rate limit and 404 status"
```

---

### Task 7: Rodar a suíte completa e registrar o baseline

**Files:**
- Modify: `docs/vault/15 - Runbook.md` (seção de testes)
- Create: `docs/testing/baseline-2026-12-06.md`

**Interfaces:**
- Consumes: Tasks 1–6.
- Produces: comando único `npm test` e registro do resultado.

- [ ] **Step 1: Rodar a suíte completa**

Run: `npm test`
Expected: todos os arquivos passam; nenhum teste toca `data/f1-trackpass.sqlite`.

- [ ] **Step 2: Verificar o banco real**

Run:
```bash
node -e "const D=require('better-sqlite3');const d=new D('data/f1-trackpass.sqlite',{readonly:true});console.log(d.prepare('select count(*) n from usuarios').get())"
```
Expected: a contagem é a mesma de antes da suíte (9 usuários no estado auditado). Anotar o valor no baseline.

- [ ] **Step 3: Verificar o WIP**

Run: `git status --short`
Expected: `routes/admin.js`, `routes/media.js` e `views/media-admin.ejs` continuam `M`; nenhum deles foi incluído nos commits desta fase.

- [ ] **Step 4: Documentar o baseline**

Criar `docs/testing/baseline-2026-12-06.md` com:
- data, Node e npm;
- comandos executados;
- quantidade de testes e resultado;
- contagem de usuários/pedidos do banco real antes e depois;
- riscos conhecidos que os testes **não** cobrem (WIP de pedidos, demo, F1, UI);
- próximo passo (Fase 1).

Adicionar ao Runbook:

```bash
npm test          # suíte de caracterização
npm run backup    # backup verificado do SQLite
```

- [ ] **Step 5: Commit**

```bash
git add docs/testing/baseline-2026-12-06.md docs/vault/15\ -\ Runbook.md
git commit -m "docs: record phase 0 baseline and test commands"
```

---

### Task 8: Fechamento da Fase 0

**Files:**
- Modify: `docs/vault/14 - Roadmap por fases.md` (marcar Fase 0)
- Modify: `docs/vault/00 - Índice.md` (status)

**Interfaces:**
- Consumes: suíte verde e baseline documentado.
- Produces: Fase 0 aceita, com evidência.

- [ ] **Step 1: Atualizar o roadmap**

Marcar Fase 0 como concluída, com data e link para o baseline.

- [ ] **Step 2: Verificação final**

Run:
```bash
npm test
npm run backup -- --out backups/fase-0.sqlite
```

Expected: suíte verde; backup criado; `PRAGMA integrity_check` do backup = `ok`.

- [ ] **Step 3: Commit**

```bash
git add docs/vault/14\ -\ Roadmap\ por\ fases.md docs/vault/00\ -\ Índice.md
git commit -m "docs: mark phase 0 complete"
```

---

## Critérios de conclusão da Fase 0

- [ ] `npm test` verde, sem tocar no banco real.
- [ ] `npm run backup` produz arquivo íntegro e restaurável.
- [ ] `app.js` exporta o app sem escutar; `server.js` continua iniciando normalmente.
- [ ] Login, logout, compra, Pix, QR, autorização e CSRF cobertos por testes.
- [ ] WIP do usuário intacto e fora dos commits.
- [ ] Baseline documentado com contagens reais.
- [ ] Nenhuma rota, view ou regra de negócio alterada.

## Fora do escopo desta fase

- Corrigir `GET /admin/pedidos` ou o botão de demonstração.
- Criar 404/500 estilizados (Fase 2).
- Migrar a camada de dados (Fase 1).
- Alterar CSS, views ou permissões.
- Testar F1, UI ou responsividade.
- Commitar o WIP do usuário.

## Próximos planos (uma fase por plano)

1. **Fase 1 —** migrações, repositórios, integridade e status canônico.
2. **Fase 2 —** layout base, tokens, componentes, 404/500 e correções P0 de UX.
3. **Fase 3 —** painel administrativo completo.
4. **Fase 4 —** portal das escuderias.
5. **Fase 5 —** portal da imprensa.
6. **Fase 6 —** cache F1 persistido.
7. **Fase 7 —** melhorias de ingressos.
8. **Fase 8 —** testes, acessibilidade e segurança.
9. **Fase 9 —** documentação e entrega.
