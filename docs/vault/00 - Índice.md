---
titulo: "F1 TrackPass — Índice do Vault"
atualizado: 2026-12-06
status: em-implementacao
tags: [f1-trackpass, indice, arquitetura]
---

# F1 TrackPass — Vault de Conhecimento

Este vault registra a auditoria do projeto e o andamento da evolução.
Ele é a memória persistente do trabalho: arquitetura, dados, rotas, regras, riscos e decisões.

> **Regra vigente:** planejamento aprovado em 2026-12-06; implementação por fases.
> O WIP do usuário (`routes/admin.js`, `routes/media.js`, `views/media-admin.ejs`) permanece intocável
> até a fase que o concluir. Nenhuma fase começa sem critério de aceite.

**Fase 0 concluída em 2026-12-06** — ver `docs/testing/baseline-2026-12-06.md`.

## Comece por aqui

| Nota | Conteúdo |
|---|---|
| [[01 - Visão geral]] | O que é o sistema, stack, perfis e estado atual |
| [[02 - Arquitetura]] | Camadas, ciclo de requisição e pontos de extensão |
| [[03 - Modelo de dados]] | Tabelas, relações e lacunas do schema |
| [[04 - Rotas e perfis]] | Mapa completo de rotas e autorização |
| [[05 - Fluxo de ingressos]] | Compra, Pix simulado, QR e check-in |
| [[06 - Portal das escuderias]] | Painel, equipe, acessos e solicitações |
| [[07 - Portal da imprensa]] | Media Center, agenda, notícias e circuito |
| [[08 - Painel administrativo]] | Dashboard, usuários, organizações e auditoria |
| [[09 - Integrações F1]] | OpenF1, Jolpica, cache e limitações |
| [[10 - Segurança]] | Controles existentes e riscos |
| [[11 - Design system]] | Identidade visual, CSS e componentes |
| [[12 - Problemas conhecidos]] | Achados priorizados com evidências |
| [[13 - Decisões pendentes]] | 18 decisões que dependem de você |
| [[14 - Roadmap por fases]] | Plano de implementação e critérios |
| [[15 - Runbook]] | Rodar, semear, inspecionar e recuperar |
| [[16 - Glossário]] | Termos do domínio e do código |
| [[17 - Especificação alvo]] | Regras funcionais desejadas por ambiente |
| [[18 - Sumário executivo]] | Veredito, top 10 prioridades e critérios |

## Fatos rápidos

- **Stack:** Node.js 18 · Express 4 · EJS · SQLite (`better-sqlite3`) · `express-session` · `bcryptjs` · `helmet`.
- **Banco real:** `data/f1-trackpass.sqlite` (WAL). O `database.json` é legado, importado apenas se o banco estiver vazio.
- **Entrada:** `server.js`; views em `views/`; rotas em `routes/`; regras em `services/` e `config/`.
- **Perfis:** `adm`, `admin_imprensa`, `equipe`, `imprensa`, `publico`.
- **Estado:** venda de ingressos, Pix simulado, QR assinado, check-in, portal de equipe, Media Center e parte do admin já funcionam.
- **Testes:** 36 testes de caracterização com `npm test`; baseline em `docs/testing/baseline-2026-12-06.md`.
- **Trabalho não commitado:** `routes/admin.js`, `routes/media.js` e `views/media-admin.ejs` (tela de pedidos e gerador de demonstração incompletos). Ver [[12 - Problemas conhecidos]].

## Como manter este vault

1. Toda descoberta nova deve citar **arquivo:linha** ou tabela/coluna.
2. Decisões aprovadas saem de [[13 - Decisões pendentes]] e viram registro em [[14 - Roadmap por fases]].
3. Não registrar segredos, senhas, hashes ou conteúdo de `.env`.
4. Ao final de cada fase, atualizar `status` e a data no frontmatter.

## Fonte de verdade

O código é a fonte de verdade. Este vault explica o código e registra intenções; se houver divergência,
vale o código e o vault deve ser corrigido.
