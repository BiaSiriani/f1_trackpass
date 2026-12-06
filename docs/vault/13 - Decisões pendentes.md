---
titulo: "Decisões pendentes"
atualizado: 2026-12-06
status: aprovado
tags: [decisoes, aprovacao]
---

# Decisões aprovadas

**Aprovação:** 2026-12-06 — “aprovado com os padrões”.

Todos os padrões recomendados abaixo foram aceitos. A implementação segue por fases, começando
pela Fase 0 (baseline, backup e testes de caracterização), sem tocar no WIP do usuário.

| # | Decisão aprovada |
|---|---|
| D1 | `admin_imprensa` cria/edita rascunhos; `adm` publica, despublica e exclui |
| D2 | Estoque/capacidade por GP/setor com bloqueio transacional |
| D3/D4 | Separar credencial de evento e usuário da plataforma; gestor solicita, admin aprova |
| D5 | Cores no banco + monograma; logo oficial só se fornecido |
| D6 | Migração incremental com repositórios |
| D7 | Cancelamento pago até X dias antes + admin com justificativa |
| D8 | Fonte display self-hosted gratuita + Inter var; ícones SVG próprios |
| D9 | Gráficos SVG server-side, sem dependência |
| D10 | Temporada 2026 com 11 equipes |
| D11 | Fundação → admin → equipe → imprensa → F1 → ingressos |
| D12 | `node:test` nativo |
| D13 | Demo apenas em desenvolvimento, com confirmação |
| D14 | Páginas 404/500 estilizadas por contexto |
| D15 | URL validada agora; upload local depois, se necessário |
| D16 | Bloquear Pix simulado quando `NODE_ENV=production` |
| D17 | Contas demo somente em desenvolvimento |
| D18 | Invalidar sessões ao trocar senha + TTL absoluto |

## Histórico

As opções originais e os trade-offs ficam registrados abaixo para consulta.

## D1 — Papel de `admin_imprensa`

**Contexto:** a spec diz que só o administrador publica notícias e agenda; o sistema atual permite
que `admin_imprensa` faça tudo no Media Center.

**Opções:**
- A) Manter `admin_imprensa` como editor delegado (comportamento atual).
- B) `admin_imprensa` cria/edita rascunhos; `adm` publica, despublica e exclui.
- C) `admin_imprensa` vira somente leitura; todo o editorial fica com `adm`.

**Recomendação:** B — preserva o papel existente, mas garante o controle final do administrador.

## D2 — Estoque de ingressos

**Contexto:** não há capacidade por setor/GP; o dashboard não consegue mostrar “disponíveis”.

**Opções:**
- A) Adicionar capacidade e estoque por GP/setor (recomendado).
- B) Manter venda ilimitada e remover a métrica de disponibilidade.

**Recomendação:** A, com bloqueio transacional e devolução em cancelamento.

## D3 — Significado de “acessos” no portal da equipe

**Contexto:** `/acessos` hoje lista zonas de credenciais, mas a spec pede usuários, cargos e permissões.

**Opções:**
- A) Separar “Acessos ao evento” (credenciais) e “Usuários da equipe” (contas/papéis) — recomendado.
- B) Manter apenas credenciais e renomear a página para evitar confusão.

## D4 — Gestão de usuários pela escuderia

**Opções:**
- A) Gestor pode criar/editar usuários da própria equipe, com papéis limitados (owner/gestor/membro).
- B) Gestor só solicita; admin cria e aprova (mais conservador).
- C) Sem gestão de usuários; apenas credenciais.

**Recomendação:** B no início, evoluindo para A com permissões explícitas.

## D5 — Identidade visual por equipe

**Opções:**
- A) Cores e logo no banco, aplicados via CSS variables, com validação de contraste (recomendado).
- B) Cores derivadas de um mapa fixo em código.
- C) Sem identidade por equipe.

**Decisão adicional:** usar logos oficiais (risco de marca em projeto escolar) ou monograma/nome estilizado?
Recomendação: monograma + cores; logo apenas se o usuário fornecer os arquivos.

## D6 — Estratégia de dados

**Opções:**
- A) Migração incremental com repositórios e compatibilidade `lerBanco/salvarBanco` (recomendado).
- B) Reescrever toda a camada de dados de uma vez.
- C) Manter o padrão atual e apenas adicionar campos.

**Recomendação:** A. B tem risco alto sem testes; C não sustenta os módulos pedidos.

## D7 — Cancelamento de ingresso pago

**Opções:**
- A) Só pedido pendente pode ser cancelado (atual).
- B) Pedido pago pode ser cancelado até X dias antes, com auditoria e devolução de estoque.
- C) Admin pode cancelar pago manualmente, com justificativa.

**Recomendação:** B + C, com regra configurável.

## D8 — Fontes e ícones

**Opções:**
- A) Fonte display gratuita self-hosted (ex.: Barlow Condensed, SIL OFL) + ícones SVG próprios.
- B) Apenas fontes do sistema + ícones SVG próprios.
- C) CDN externa (não recomendado: CSP, offline, privacidade).

**Recomendação:** A, com fallback para B. Sem dependência npm.

## D9 — Gráficos do dashboard

**Opções:**
- A) SVG server-side + JS mínimo, sem dependência (recomendado).
- B) Chart.js local (nova dependência).
- C) Sem gráficos; apenas números e barras CSS.

## D10 — Temporada e número de equipes

**Contexto:** a spec fala em “dez escuderias”; `config/f1-teams.js` modela 11 (2026, com Cadillac).

**Opções:**
- A) Modelar a temporada 2026 com 11 equipes (recomendado).
- B) Fixar as dez equipes tradicionais e ignorar a 11ª.

## D11 — Escopo da primeira entrega

**Opções:**
- A) Fundação + admin + equipe + imprensa + F1, deixando ingressos por último (recomendado).
- B) Começar pelos ingressos e depois os portais.
- C) Tudo em paralelo (não recomendado).

## D12 — Testes

**Opções:**
- A) `node:test` nativo + `fetch`, sem dependências, com app exportado (recomendado).
- B) Adicionar `supertest`/`jest` (nova dependência).
- C) Sem testes automatizados.

## D13 — Dados de demonstração

**Contexto:** há um botão WIP para gerar 24 circuitos/agenda/notícias.

**Opções:**
- A) Implementar o gerador apenas em desenvolvimento, com confirmação e backup.
- B) Remover o botão e manter `npm run seed`.
- C) Manter em produção (não recomendado: destrutivo).

**Recomendação:** A ou B; nunca C.

## D14 — Página 404/500

Confirmar a criação de páginas estilizadas com link de retorno por contexto (público/admin/equipe/imprensa).
Recomendação: sim, com handler global e log.

## D15 — Upload de imagens editoriais

**Opções:**
- A) Continuar com URL externa.
- B) Upload local com validação de tipo/tamanho e pasta `public/uploads` (requer decisão de armazenamento).
- C) URL + validação de domínio permitido.

**Recomendação:** B para o projeto escolar, com limites e remoção de metadados; se não houver necessidade, C.

## D16 — Postura de produção do Pix simulado

**Contexto:** a rota de confirmação libera ingressos sem verificar pagamento real.

**Opções:**
- A) Manter apenas como demonstração local; bloquear a rota quando `NODE_ENV=production`
  ou `PIX_SIMULADO=false` (recomendado).
- B) Manter disponível em produção, assumindo o risco.
- C) Integrar um PSP real (fora do escopo, exige custo/credenciais).

## D17 — Contas de demonstração

**Opções:**
- A) Manter o seed apenas para desenvolvimento e documentar que nunca vai a produção (recomendado).
- B) Forçar troca de senha no primeiro login.
- C) Remover o seed e criar contas manualmente.

## D18 — Sessão administrativa

**Opções:**
- A) Invalidar sessões ao trocar senha + TTL absoluto (recomendado).
- B) Adicionar MFA (TOTP) para `adm` e `admin_imprensa` (mais complexo).
- C) Manter como está.

**Recomendação:** A agora; B se o escopo permitir.
