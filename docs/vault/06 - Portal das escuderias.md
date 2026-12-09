---
titulo: "Portal das escuderias"
atualizado: 2026-12-06
status: auditoria
tags: [equipe, escuderia, permissoes]
---

# Portal das escuderias

## Acesso

- Perfil `equipe`, obrigatoriamente com `organizacao_id` de uma organização `Equipe`.
- `carregarContextoEquipe` recarrega o usuário do banco e retorna `null` se o vínculo não existir.
- Todas as consultas são filtradas por `organizacao_id`; não há consulta cruzada entre equipes.

## Páginas

| Rota | Conteúdo | Estado |
|---|---|---|
| `/painel` | Dashboard: identidade da equipe, pilotos, credenciais, zonas, última sessão F1, tabela de integrantes | Funcional |
| `/equipe` | Roster com busca/filtros e formulários de solicitação (novo, editar, remover) | Funcional |
| `/acessos` | Agrupamento por zona de acesso + solicitação de alteração | Funcional |
| `/solicitacoes` | Histórico de pedidos com status e justificativa | Funcional |

Shell visual: `views/partials/team-sidebar.ejs`, `team-topbar.ejs`, classes `team-*`/`dark-*`.
Não há adaptação de cores/logo por equipe; o nome aparece como texto.

## Fluxo de solicitações

1. Gestor envia `POST /solicitacoes` com tipo `novo_integrante`, `editar_integrante`, `remover_integrante` ou `alterar_acesso`.
2. O backend confirma que o `credenciado_id` pertence à organização do solicitante.
3. A solicitação nasce `pendente`, com `dados` em JSON.
4. Apenas `adm` aprova/rejeita em `/admin/solicitacoes`.
5. Na aprovação, o admin revalida organização, zona permitida e duplicidade; aplica a mudança e registra auditoria.
6. A equipe acompanha em `/solicitacoes`.

## O que está bem

- Isolamento por organização no backend, não só no menu.
- Revalidação de vínculo na aprovação.
- Zonas validadas contra o tipo de organização (`config/regras.js`).
- Auditoria das decisões.
- Histórico visível para a equipe.

## Lacunas frente à especificação

| Pedido | Situação |
|---|---|
| Dashboard com identidade, logo e cores | Só nome; sem logo/cores |
| Página profissional da equipe (país, histórico, estatísticas) | Inexistente; `/equipe` é roster |
| Integrantes | Existe como credenciais, não como pessoas/usuários |
| Informações da temporada, calendário, resultados | Apenas última sessão/último GP via F1 |
| Gestão de usuários da equipe | Inexistente |
| Página de acessos com usuários, cargos e permissões | Hoje lista zonas e credenciais, não contas da plataforma |
| Solicitar inclusão/alteração de usuários | Só credenciais de evento |
| Status de aprovação da organização | Inexistente |
| Identidade visual adaptável | Inexistente |
| Limites claros de autonomia | Parcial: backend já bloqueia alterações diretas |

## Distinção que precisa ser decidida

**Acesso ao evento** (credencial/zona) ≠ **acesso à plataforma** (conta/perfil/permissão).

Hoje `/acessos` mistura os dois conceitos. A spec pede usuários vinculados, cargos e permissões.
Recomendação: manter `/acessos` para credenciais de evento e criar `/equipe/usuarios` (ou
`/equipe/acessos`) para contas da plataforma, com papéis `proprietario`, `gestor`, `membro`.
Ver [[13 - Decisões pendentes]].

## Regras de segurança já respeitadas

- Gestor não acessa dados de outra equipe.
- Gestor não altera permissões globais.
- Gestor não cria acesso privilegiado direto: pede aprovação.
- Gestor não aprova a própria solicitação.
- Credenciais sensíveis não são exibidas.

## Recomendações

1. Adicionar `logo_url`, `cor_primaria`, `cor_secundaria` e contraste validado em `organizacoes`.
2. Criar entidade de membro/usuário da equipe com papel e status.
3. Criar página “Minha equipe” com país, sede, histórico e dados da temporada.
4. Exibir próximo GP, calendário e resultados com cache persistido.
5. Unificar solicitações de credencial e de usuário em um único fluxo com histórico.
6. Paginar roster e solicitações.
7. Exibir “última atualização” e origem dos dados F1.

## Arquivos-chave

- `routes/credenciais.js` (painel, equipe, acessos, solicitações)
- `services/f1/index.js` (`obterPainelEquipe`)
- `config/f1-teams.js`
- `views/equipe-dashboard.ejs`, `equipe.ejs`, `acessos.ejs`, `solicitacoes.ejs`
- `views/partials/team-sidebar.ejs`, `team-topbar.ejs`
