---
titulo: "Painel administrativo"
atualizado: 2026-12-06
status: auditoria
tags: [admin, dashboard, usuarios, auditoria]
---

# Painel administrativo

Shell: `views/admin.ejs` (`pagina` define o bloco). Guarda: `router.use('/admin', autenticarUsuario, ...)`
em `routes/admin.js:9-16`.

## Páginas

| Rota | Conteúdo | Estado |
|---|---|---|
| `/admin/dashboard` | Credenciais, organizações, contas, solicitações pendentes, atividade | Parcial |
| `/admin/solicitacoes` | Fila com aprovar/rejeitar | Funcional |
| `/admin/credenciais` | Lista e busca; emitir/editar/revogar | Funcional |
| `/admin/checkin` | Leitor de QR + histórico | Funcional |
| `/admin/organizacoes` | Criar, editar, excluir | Funcional |
| `/admin/usuarios` | Criar, editar, bloquear, redefinir senha | Funcional |
| `/admin/configuracoes` | Zonas/setores somente leitura + auditoria resumida | Parcial |
| `/admin/auditoria` | Últimos 250 registros | Funcional, sem filtros |
| `/admin/media` | Gestão editorial | Funcional |
| `/admin/pedidos` | Pedidos e faturamento | **Incompleto (WIP)** |

## Dashboard atual

Métricas reais, porém limitadas:

- `db.credenciados.length` (inclui ingressos e jornalistas, não só credenciais).
- `db.organizacoes.length`.
- `db.usuarios.length`.
- Solicitações `pendente`.
- Últimas 8 ações de auditoria.
- Últimas 5 solicitações.

**Não há:** compradores, escuderias, jornalistas, GPs, ingressos disponíveis/vendidos, pedidos,
receita, vendas por período, alertas. Também não há gráficos.

## Usuários

- Cria conta com perfil, organização e senha (mín. 8, bcrypt 12).
- Edita login, nome, perfil e organização.
- Bloqueia/reativa (não a própria conta).
- Redefine senha.
- Não exibe hash na tela, mas passa o objeto completo (com `senha`) para a view.
- Pode rebaixar o último `adm`; não há proteção de “último administrador”.
- Não há histórico de login, e-mail separado, telefone ou status de aprovação.
- Perfil `admin_imprensa` pode ser criado mesmo sem organização.

## Organizações

- Tipos fixos: `Equipe`, `Imprensa`, `Publico`.
- Cria com ID numérico sequencial; outras entidades usam UUID.
- Bloqueia exclusão se houver usuário ou credencial vinculada.
- Não tem logo, cores, país, site, status ou identidade.
- Não há fluxo de aprovação de organização; a criação é direta pelo admin.

## Solicitações

- Fila com status `pendente`, `aprovada`, `rejeitada`.
- Aprovação aplica a mudança e audita.
- Rejeição exige justificativa.
- Não há “solicitar correção”, histórico de idas e voltas, anexos ou diffs antes/depois.
- Os dados aparecem em `<pre>` JSON, pouco amigável.
- Não há paginação nem busca por solicitante/organização.

## Auditoria

- 3 implementações duplicadas: `admin.js`, `credenciais.js`, `media.js`.
- Grava `usuario_id`, nome, ação, detalhes e data.
- Trunca detalhes em 500 caracteres e mantém apenas 500 registros.
- Sem entidade afetada, antes/depois, IP, organização ou request-id.
- Não é append-only: `salvarBanco` reescreve a tabela inteira.
- Não há filtros por período, usuário ou ação.

## Pedidos (WIP não commitado)

`routes/admin.js:229-294` adiciona:

- `GET /admin/pedidos` com filtro de status e busca por e-mail/código.
- `POST /admin/pedidos/:id/cancelar` apenas para `pendente`.
- Cálculo de receita somando `status === 'pago'`.

Problemas:

- `views/admin.ejs` não tem branch `admin_pedidos`; não há link no menu.
- `comprador_email.toLowerCase()` pode estourar se o campo for nulo.
- Ignora `confirmado` (legado) na receita.
- Não há paginação.
- Cancelamento não devolve estoque (não existe estoque).

## Configurações

- Apenas leitura de zonas/setores.
- Sem tabela de configurações, feature flags ou parâmetros do evento.
- Sem gestão de permissões.

## Lacunas frente à especificação

| Pedido | Situação |
|---|---|
| Dashboard completo com dados reais | Parcial |
| Gestão de usuários e permissões | Parcial (sem permissões) |
| Gestão de organizações com identidade e status | Parcial |
| Solicitações com correção e histórico | Parcial |
| Configurações e auditoria completas | Parcial |
| Gestão de GPs | Existe no Media Center, não no admin central |
| Gestão de pedidos | WIP |
| Alertas administrativos | Inexistente |

## Recomendações

1. Uma única função `registrarAuditoria` em serviço, com entidade/ID/antes/depois/IP.
2. Dashboard com métricas reais por perfil, ingressos, pedidos e receita.
3. Proteção do último administrador e revisão de autoedição.
4. Página de pedidos completa, com detalhe e cancelamento auditado.
5. Configurações em tabela, com validação e histórico.
6. Permissões como dados (papéis × permissões), mantendo os perfis atuais como atalhos.
7. Paginação, busca e filtros em todas as listas.
8. Exportação CSV (sem dependência) para auditoria e pedidos, se aprovado.

## Arquivos-chave

- `routes/admin.js`, `routes/credenciais.js`, `routes/media.js`
- `views/admin.ejs`, `views/media-admin.ejs`
- `services/database.js`
