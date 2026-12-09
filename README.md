# F1 TrackPass

Sistema de gestão de acessos, credenciais e conteúdo do Media Center para um Grande Prêmio de Fórmula 1.

## Stack

- Node.js + Express 4
- EJS (templates server-side)
- `express-session` + `bcryptjs`
- Banco de dados SQLite (`data/f1-trackpass.sqlite`) com `better-sqlite3`
- Integração opcional com OpenF1 e Jolpica (gratuitas)

## Como rodar

```bash
npm install
cp .env.example .env   # preencha SESSION_SECRET e QR_SECRET
npm run seed           # cria o banco SQLite de demonstração (se estiver vazio)
npm start              # produção/local
npm run dev            # recarrega automaticamente ao salvar
npm run seed:media-2027 # adiciona calendário 2027, agenda histórica e coordenadas dos mapas
npm run seed:public-news # publica matérias completas para o público geral
npm test               # suíte de testes
npm run backup         # backup verificado em backups/
```

Acesse `http://localhost:3004`.

### Conteúdo do Media Center — temporada 2027

Depois de instalar as dependências e configurar o ambiente, execute:

```bash
npm run backup
npm run seed:media-2027
npm test
```

O comando cria automaticamente um backup SQLite verificado em `backups/` antes de gravar. É aditivo e idempotente: não executa `seed --force`, não apaga usuários,
credenciais, pedidos ou organizações e não duplica os registros que ele administra.
Ele cadastra os 24 fins de semana do calendário 2027 (reaproveitando Interlagos quando
já existe), atualiza o guia de boas-vindas, publica oito artigos editoriais e cria uma
agenda histórica demonstrativa com 16 compromissos para Abu Dhabi, de 4 a 6 de dezembro
de 2026. Os horários da agenda de Abu Dhabi estão marcados como **Demonstrativo** e
não devem ser tratados como horários oficiais de sessões da FIA. Dados técnicos dos
circuitos que não estejam confirmados permanecem em branco ou indicados como a definir.
A etapa da Turquia está sujeita à homologação do circuito pela FIA.

A migração do banco adiciona metadados de temporada e da agenda por meio de
`ALTER TABLE` idempotente; os registros existentes são mantidos.


### Notícias públicas e mapas de circuitos

A área pública fica disponível sem login em `/noticias` e `/circuitos`.
Cada matéria possui público-alvo, subtítulo, resumo, conteúdo completo, tags,
tempo estimado de leitura, destaque e fontes HTTPS. O padrão de notícias antigas
é **imprensa credenciada**, para evitar que conteúdo operacional seja exposto
automaticamente. Somente publicações marcadas como Público geral ou Público e
imprensa aparecem na newsroom pública.

As páginas de circuito em `/circuitos` mostram mapas de localização do
OpenStreetMap, com atribuição aos contribuidores, e os traçados SVG do projeto Jules Roy / F1 Circuits SVG, sob licença CC BY 4.0. Os desenhos são a versão mais recente disponível no dataset, não uma garantia de homologação para 2027. As coordenadas da temporada
2027 são referências geográficas do autódromo; elas não substituem plantas
operacionais de portões, arquibancadas ou serviços. Madrid aparece com marcador
aproximado até que a implantação e o traçado definitivo sejam confirmados.
Quando a administração cadastrar uma imagem licenciada do traçado, ela também
será exibida na página individual.

Para carregar o conteúdo editorial público, execute:

```bash
npm run backup
npm run seed:media-2027
npm run seed:public-news
npm test
```

Ambos os comandos de carga criam backup verificado antes de gravar e são
aditivos/idempotentes. Os artigos editoriais incluem links de fontes oficiais
da FIA, Formula 1 e OpenStreetMap. Revise atualizações dos organizadores antes
de tomar decisões de viagem, compra ou acesso ao evento.

### Testes

A suíte usa `node:test`, banco temporário por arquivo e não toca em `data/f1-trackpass.sqlite`.
Baseline: `docs/testing/baseline-2026-12-06.md`.

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `PORT` | não | Porta HTTP (padrão `3004`) |
| `NODE_ENV` | não | Use `production` para cookie seguro e exigir segredos |
| `SESSION_SECRET` | em produção | Segredo das sessões. Gere com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `QR_SECRET` | em produção | Segredo para assinatura dos ingressos |
| `SEED_DEFAULT_PASSWORD` | não | Senha dos usuários criados por `npm run seed` (padrão `f1trackpass`) |
| `PIX_KEY` | não | Chave Pix simulada usada no BR Code (padrão `pagamentos@f1trackpass.local`) |
| `PIX_NOME` | não | Nome do recebedor no payload Pix |
| `PIX_CIDADE` | não | Cidade do recebedor no payload Pix |
| `PIX_EXPIRACAO_MINUTOS` | não | Validade do Pix pendente (padrão `30`) |
| `SQLITE_PATH` | não | Caminho do banco SQLite (padrão `data/f1-trackpass.sqlite`) |
| `DB_PATH` | não | JSON legado importado automaticamente no primeiro start |

> O `.env`, o `database.json` e os arquivos `.sqlite` **não são versionados**.
> Em um clone novo, rode `npm run seed` para começar.

## Banco de dados

O projeto usa **SQLite com schema normalizado**. Na primeira execução, se o banco
SQLite estiver vazio e existir um `database.json`, os dados são importados
automaticamente. Depois disso, o JSON não é mais alterado e pode ser mantido apenas
como backup.

A camada `services/database.js` mantém temporariamente a API `lerBanco()` /
`salvarBanco()` para compatibilidade com as rotas atuais. Toda gravação é feita em
uma transação SQLite imediata, e o middleware `serializarEscritas` serializa POSTs
para evitar perda de dados em ciclos ler → alterar → salvar. A próxima evolução é
substituir essa compatibilidade por repositórios e consultas específicas.

## Perfis de acesso

| Perfil | Login de demonstração | Acesso |
|---|---|---|
| Administrador (FIA) | `admin` | Race Control completo |
| Gestor de escuderia | `ferrari`, `redbull`, `mercedes`, `mclaren`, `astonmartin` | Portal da equipe em `/painel` |
| Imprensa | `imprensa` | Media Center e diretório |
| Administrador da Imprensa | `admin.imprensa` | Media Center + gerenciamento de conteúdo |
| Público | `fa@f1.com` | Ingresso digital em `/minha-conta` |

A senha dos usuários de demonstração é definida por `SEED_DEFAULT_PASSWORD`.

> ⚠️ Bancos antigos podem manter senhas fracas (`123`). Redefina-as em **Admin → Usuários** após o primeiro login.

## Estrutura

```
server.js              bootstrap do Express, sessão e middlewares globais
config/                regras, setores/preços de ingresso e leitura do .env
middlewares/           autenticação, autorização, CSRF, rate limit e serialização de escritas
routes/                rotas de site público, auth, credenciais, admin e media
services/              SQLite, sessões, QR assinado, dados públicos, pedidos, Pix e integrações F1
views/                 templates EJS (site, admin, equipe, media center, público)
views/site/            home pública do evento
views/partials/        head, flash, header/footer público, shells e formulários
public/css/tokens.css  design tokens (cores, tipografia, espaçamento)
public/css/style.css   estilos globais
public/js/checkin.js   leitor de QR do check-in (câmera + jsqr)
data/                  banco SQLite local (não versionado)
scripts/seed.js        geração do banco de demonstração
```

## Site público

| Rota | Acesso | Conteúdo |
|---|---|---|
| `/` | Público | Home do evento, setores, programação, notícias e circuito |
| `/ingressos` | Público | Checkout com setores, resumo e criação de conta |
| `/entrar` | Público | Login (redireciona pelo perfil) |
| `/minha-conta` | Público logado | Ingresso digital, QR, download e impressão |
| `/painel` | Equipe | Dashboard da escuderia |
| `/imprensa` | Imprensa | Media Center |
| `/admin/*` | Admin | Race Control |

Os setores, descrições e preços ficam em `config/ingressos.js`. A compra valida o
setor no servidor, grava o valor em centavos e gera um pedido (`PED-...`) com 1 a 4
ingressos. O CPF é validado e limitado a 4 ingressos; usuários já logados podem
comprar mais sem criar outra conta.

O pagamento é um **Pix simulado**: o pedido nasce como `pendente`, exibe um BR Code
com QR e prazo de expiração, e os ingressos/QR Codes só são gerados após a
confirmação do pagamento em `/pagamento/:codigo`. Nenhuma cobrança real é feita.


## Gerenciamento do Media Center

A rota `/admin/media` usa o shell escuro do Race Control com sidebar e quatro áreas:
`Visão geral`, `Circuitos`, `Agenda` e `Notícias`. A edição acontece em painéis
laterais, os filtros preservam a aba na URL e os erros reabrem o formulário com os
dados preenchidos.

## Check-in de ingressos (QR assinado)

Cada ingresso emitsso carrega um QR Code com payload assinado no formato
`TP1.<documento>.<HMAC-SHA256>` (serviço `services/qr.js`), codificando o
segredo `QR_SECRET`. Sem o segredo não é possível forjar um QR válido.

A página `/admin/checkin` (restrita à direção de prova) usa a câmera do
dispositivo (`getUserMedia` + `jsqr`) para ler o QR em tempo real e chama
`POST /admin/checkin/validar`, que valida a assinatura e grava o check-in
(`credenciados.checkin_em` / `checkin_por` + auditoria). Resultados possíveis:
`válido` (liberado), `inválido` (assinatura incorreta), `já utilizado` e
`não encontrado`. Há também entrada manual do código como alternativa.

> A câmera exige `https` ou `localhost`. Em produção, sirva o site por HTTPS
> para o leitor funcionar nos portões.

## Segurança implementada nesta fase

- Senha mínima de 8 caracteres para novos cadastros.
- Regeneração de sessão após login (proteção contra session fixation).
- Rate limit em login (10 tentativas/15 min) e compra de ingresso (5/hora por IP).
- Cookie `httpOnly`, `sameSite=lax` e `secure` em produção.
- **Proteção CSRF** em toda requisição de escrita (token por sessão validado no
  middleware `middlewares/csrf.js`; formulários enviam o campo oculto `_csrf`).
- **Cabeçalhos de segurança via `helmet`**, incluindo `Content-Security-Policy`,
  `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e
  `Strict-Transport-Security`.
- **Sessões persistidas no SQLite** (`services/sessoes.js`), que sobrevivem ao
  reinício do servidor em vez do `MemoryStore` padrão.
- **QR Codes de ingresso assinados (HMAC-SHA256)** e verificados no check-in.
- Segredos fora do versionamento (`.env`).
- Escritas do banco em transação SQLite imediata.
- Serialização de requisições de escrita para evitar lost updates.

## Próximos passos sugeridos

- Substituir a compatibilidade `lerBanco/salvarBanco` por repositórios e consultas.
- Adicionar paginação, índices de busca e testes de concorrência.
- Ampliar a suíte (`npm test`) e adicionar compressão HTTP.
- Evoluir o `style.css` para componentes separados (admin, media, portal).
