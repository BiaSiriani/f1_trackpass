---
titulo: "Arquitetura"
atualizado: 2026-12-06
status: auditoria
tags: [arquitetura, express, camadas]
---

# Arquitetura

## Estrutura de pastas

```
server.js                 bootstrap: helmet, body parsers, sessão, CSRF, rotas
config/                   env, ingressos, regras de zona, Pix, mapa de equipes F1
middlewares/              auth, CSRF, rate limit, serialização de escritas
routes/                   site, auth, pagamento, admin, media, credenciais
services/                 database, sessões, pedidos, público, Pix, QR, CPF, F1
views/                    EJS: shells admin/equipe/media/público + parciais
public/css/               tokens.css + style.css (monolito histórico)
public/js/                checkin.js + vendor/jsqr.js
scripts/seed.js           banco de demonstração
data/                     SQLite (não versionado)
```

## Ciclo de uma requisição

1. `server.js` carrega `.env` via `config/env.js`.
2. `helmet` aplica CSP e headers.
3. `express.urlencoded/json` limita o corpo (100 kb / 50 kb).
4. `express.static` serve `public/`.
5. Sessão SQLite (`services/sessoes.js`) com cookie `httpOnly`, `sameSite=lax`, `secure` em produção, 4 h.
6. Middleware global injeta `erro`, `sucesso`, `usuarioSessao` e apaga o flash.
7. CSRF valida POST/PUT/PATCH/DELETE e expõe `csrfToken`/`csrfCampo`.
8. `serializarEscritas` coloca escritas em fila global.
9. Rotas são montadas na ordem: site, auth, pagamento, admin, media, credenciais.
10. `migrarSenhasParaHash()` roda no boot e só então o servidor escuta.

## Padrões usados

### Rotas + serviços

- Rotas cuidam de HTTP, validação superficial e render.
- `services/` concentra Pix, QR, pedidos, CPF, F1 e acesso ao banco.
- `config/` guarda regras e catálogo de setores.

### Banco “documento” sobre SQLite

`lerBanco()` devolve **todas** as tabelas como arrays. As rotas alteram arrays e chamam
`salvarBanco(db)`, que **apaga todas as tabelas e reinsere tudo** em uma transação imediata
(`services/database.js:333-516`).

Consequências:

- Simples de migrar do JSON legado.
- Custo O(banco inteiro) por escrita.
- Qualquer coluna nova precisa ser adicionada ao `INSERT`; se não for, é apagada na próxima gravação.
- Leituras e escritas não são atômicas entre si; o middleware de serialização reduz o risco apenas em POSTs.
- `GET /pagamento/:codigo` pode escrever (expirar pedido) e **não** passa pela serialização.
- `foreign_keys = OFF` (`services/database.js:35`), então a integridade é manual.
- A fila em memória não protege `npm run seed`, scripts nem múltiplas instâncias do processo.
- Há um pedido com `usuario_id` órfão no banco atual; ver [[03 - Modelo de dados]].

### Sessão

Store próprio em SQLite (`sessoes`), conexão separada em WAL, limpeza a cada 15 min.
Sobrevive a reinício; não há store compartilhado para múltiplas instâncias.

### Erros

- Muitas rotas têm `try/catch` e `res.status(500).send(...)`.
- Várias rotas de admin (`GET /admin/dashboard`, `/admin/usuarios` etc.) **não** têm `try/catch`.
- Express 4 não captura rejeições de handlers `async`; sem handler global, a requisição pode ficar pendurada.
- Não existe middleware 404 nem 500 (`server.js` termina após as rotas).

## Acoplamentos importantes

- **Ingressos, credenciais e pessoas** compartilham a tabela `credenciados`.
  `funcao = 'Espectador'` é ingresso; `funcao` com “piloto” é roster; organização de imprensa é jornalista.
- **Circuito e Grande Prêmio** são a mesma linha em `circuitos`; só um pode estar `ativo`.
- **Mídia** (agenda/notícias) é filtrada pelo GP ativo.
- **F1** é consultada em tempo de render, com cache em memória, sem snapshot no banco.
- **Identidade da equipe** não está no banco; é derivada do nome da organização e do mapa `config/f1-teams.js`.

## Pontos de extensão naturais

| Necessidade | Ponto |
|---|---|
| Novas páginas admin | `routes/admin.js` + shell `views/admin.ejs` |
| Novos módulos | um router por domínio em `routes/` |
| Dados normalizados | novo repositório em `services/` com queries específicas |
| Permissões | middleware de autorização por permissão, não por string de perfil |
| Identidade por equipe | colunas em `organizacoes` + CSS variables no shell |
| Cache F1 | tabela de snapshot + service com TTL e fallback |
| Componentes EJS | `views/partials/` + layout base |
| Tokens/estilos | `public/css/tokens.css` + CSS por domínio |

## Diagnóstico arquitetural

**Forças:** separação razoável de rotas/serviços, segurança acima da média para projeto escolar,
fluxo de compra coeso, QR assinado, auditoria, isolamento por organização no portal da equipe.

**Fraquezas:** camada de dados inadequada para crescer, views monolíticas, ausência de layout base,
autorização baseada em strings, mistura semântica em `credenciados`, falta de erros globais/testes.

A evolução recomendada é incremental: **não reescrever** o que funciona; introduzir migrações,
repositórios por agregado e componentes visuais, migrando rota por rota. Ver [[14 - Roadmap por fases]].
