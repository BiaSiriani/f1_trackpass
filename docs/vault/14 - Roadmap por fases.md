---
titulo: "Roadmap por fases"
atualizado: 2026-12-06
status: em-andamento
tags: [roadmap, fases, implementacao]
---

# Roadmap por fases

Complexidade: **P** pequeno, **M** médio, **G** grande. Cada fase começa após a anterior ser aceita.

## Fase 0 — Preparação e segurança de mudança — CONCLUÍDA (2026-12-06)

- [x] Backup do SQLite (`npm run backup`) sem versionar segredos.
- [x] Banco atual conferido e contagens registradas.
- [x] Testes de caracterização dos fluxos que não podem quebrar.
- [x] WIP do usuário identificado e mantido intacto.
- [x] App extraído para `app.js`, permitindo testes sem `listen`.
- **Complexidade:** P–M.
- **Evidência:** `docs/testing/baseline-2026-12-06.md`; 30 testes verdes.
- **Aceite:** suíte mínima roda; backup restaurável; nenhum dado perdido.

## Fase 1 — Fundação técnica de dados

- Runner de migrações versionadas (`schema_version`).
- Conexão única, `foreign_keys=ON` após saneamento.
- Repositórios por agregado, começando por `usuarios`, `organizacoes`, `pedidos`.
- Remover escrita de GET; corrigir status `confirmado`.
- Auditoria append-only com entidade/antes/depois.
- **Complexidade:** G.
- **Aceite:** `integrity_check` ok; nenhuma escrita global; migrações idempotentes; testes de concorrência.

## Fase 2 — Fundação visual e componentes

- Layout base EJS, partials de sidebar/topbar/page-header.
- Tokens finais, tipografia, ícones SVG, componentes de tabela/formulário/alerta/dialog.
- CSS modular por contexto; manter aliases para não quebrar.
- Páginas 404/500.
- **Correções P0:** logout visível no mobile; foco real; `role="alert"`; labels nos filtros.
- **Complexidade:** G.
- **Aceite:** todas as telas atuais continuam funcionando; contraste AA; responsivo em 360/768/1024;
  logout acessível em todas as larguras; foco de teclado visível; nenhuma ação destrutiva sem confirmação.

## Fase 3 — Painel administrativo

- Dashboard com métricas reais (usuários por perfil, GPs, ingressos, pedidos, receita, pendências).
- Usuários: e-mail, status, último acesso, proteção do último admin.
- Organizações: identidade, status, vínculo F1.
- Solicitações: correção, histórico, filtros.
- Pedidos: lista/detalhe/cancelamento (concluir WIP).
- Configurações e auditoria com filtros.
- **Complexidade:** G.
- **Aceite:** cada número vem do banco; nenhuma métrica fictícia; permissões testadas.

## Fase 4 — Portal das escuderias

- Identidade por equipe (cores/logo/monograma).
- Página “Minha equipe” com país, histórico e temporada.
- Separação entre credenciais de evento e usuários da plataforma.
- Papéis e solicitações de usuário.
- Dados F1 com cache/fallback.
- **Complexidade:** G.
- **Aceite:** nenhuma consulta cruza organizações; contraste do tema validado; solicitações auditadas.

## Fase 5 — Portal da imprensa

- Página de escuderias.
- Calendário e classificação.
- Notícias com manchete/destaque, busca e filtros.
- Agenda por GP com melhor hierarquia.
- Pilotos com fallback visual e dados corretos.
- **Complexidade:** G.
- **Aceite:** regra de publicação definida em D1 respeitada; fontes exibidas; imagens sem quebra.

## Fase 6 — Integração F1 persistente

- Snapshot em SQLite, TTL por recurso, circuit breaker.
- Remover esperas artificiais; paralelizar.
- Página de calendário/classificação/escuderias.
- Fixtures para testes offline.
- **Complexidade:** M–G.
- **Aceite:** dashboard funciona com API fora do ar usando último snapshot; tempo de resposta aceitável.

## Fase 7 — Melhorias de ingressos

- Estoque/capacidade e lotes.
- Página de detalhe do pedido, recibo, perfil do comprador.
- Cancelamento pago (D7), idempotência, paginação.
- **Complexidade:** M–G.
- **Aceite:** não vende acima da capacidade; Pix e checkout preservados; testes de limite/expiração.

## Fase 8 — Testes, acessibilidade e refinamento

- Testes de autorização por perfil/organização.
- Testes de fluxo (compra, pagamento, check-in, solicitações).
- Auditoria de acessibilidade e responsividade.
- Revisão de segurança e dependências.
- **Complexidade:** M.
- **Aceite:** suíte verde; checklist manual por breakpoint; nenhuma regressão nos fluxos protegidos.

## Fase 9 — Documentação e entrega

- Atualizar README, este vault e diagramas.
- Registrar limitações e próximos passos.
- Roteiro de demonstração.
- **Complexidade:** P.

## Dependências entre fases

```
0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9
              ↘ 6 pode iniciar após 1
```

A Fase 2 pode começar em paralelo à 1 se os componentes não tocarem no schema.
A Fase 6 depende de 1 (persistência) e alimenta 4 e 5.

## Critérios globais de conclusão

- Nenhuma rota ou fluxo existente quebrado.
- Nenhum dado real substituído por fictício.
- Autorização validada no backend e testada.
- Nenhum segredo versionado.
- Migrações reversíveis ou backup obrigatório.
- Responsivo e acessível nas telas principais.
- Documentação atualizada.
