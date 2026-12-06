---
titulo: "Modelo de dados"
atualizado: 2026-12-06
status: auditoria
tags: [banco, sqlite, schema]
---

# Modelo de dados

Fonte: `services/database.js` (schema) + `data/f1-trackpass.sqlite` (inspeção somente leitura).

## Tabelas atuais

| Tabela | Papel | Campos-chave |
|---|---|---|
| `meta` | metadados | `chave`, `valor` (`schema_version=1`) |
| `organizacoes` | equipes, imprensa, público | `id`, `nome`, `tipo` |
| `usuarios` | contas da plataforma | `id`, `usuario` (único, NOCASE), `senha` (bcrypt), `tipo_perfil`, `nome_exibicao`, `organizacao_id`, `ativo`, `codigo_ingresso`, `setor`, `setor_id`, `valor_centavos`, `cpf` |
| `credenciados` | credenciais, ingressos e roster | `id`, `nome_completo`, `documento` (único), `funcao`, `organizacao_id`, `zona`, `setor_id`, `valor_centavos`, `pedido_id`, `usuario_id`, `cpf`, `portador_nome`, `checkin_em`, `checkin_por` |
| `pedidos` | compras | `id`, `codigo` (único), `usuario_id`, `circuito_id`, `circuito_nome`, `setor_id`, `setor_nome`, `quantidade`, valores em centavos, `status`, comprador, `cpf`, datas, `pix_payload` |
| `solicitacoes` | pedidos de equipe | `id`, `organizacao_id`, `usuario_id`, `tipo`, `credenciado_id`, `dados` (JSON texto), `nome_referencia`, `status`, `justificativa`, `analisado_*` |
| `auditoria` | log de ações | `id`, `usuario_id`, `usuario`, `acao`, `detalhes`, `criado_em` |
| `circuitos` | circuito **e** Grande Prêmio | `id`, nome, cidade, país, comprimento, curvas, `mapa_url`, media center, paddock, pit lane, orientações, datas, `ativo` |
| `agenda_imprensa` | eventos editoriais | `id`, `circuito_id`, título, categoria, data, horário, participantes, local, status, `publicada`, autor, timestamps |
| `noticias` | comunicados | `id`, `circuito_id`, título, categoria, resumo, conteúdo, `imagem_url`, `publicada`, autor, timestamps |
| `coletivas` | legado | horário, local, participantes, tema — **sem uso nas rotas atuais** |
| `sessoes` | store de sessão | `sid`, `sessao` (JSON), `expira`; criada por `services/sessoes.js` |

## Relações (conceituais)

```
organizacoes 1─< usuarios
organizacoes 1─< credenciados
usuarios     1─< pedidos
pedidos      1─< credenciados        (via pedido_id)
usuarios     1─< credenciados        (via usuario_id)
circuitos    1─< agenda_imprensa
circuitos    1─< noticias
circuitos    1─< pedidos
usuarios     1─< solicitacoes
usuarios     1─< auditoria
```

Não há FKs declaradas; `foreign_keys = OFF`. A integridade é feita por código.

## Dados atuais (06/12/2026, somente leitura)

| Tabela | Registros |
|---|---|
| organizacoes | 8 (5 Equipe, 2 Imprensa, 1 Publico) |
| usuarios | 9 (1 adm, 5 equipe, 1 imprensa, 2 publico) |
| credenciados | 14 |
| solicitacoes | 1 |
| pedidos | 2 (1 `confirmado`, 1 `pago`) |
| circuitos | 0 |
| agenda_imprensa | 0 |
| noticias | 0 |
| auditoria | 10 |
| sessoes | 2 |

> Com `circuitos = 0`, a home, o checkout e o Media Center mostram estados vazios.
> O seed possui um GP de Interlagos, mas o banco atual não o contém.

### Órfãos e inconsistências observadas

- Existe um pedido `PED-F50920` com `status = 'confirmado'` cujo `usuario_id` **não existe**
  em `usuarios`. Ele tem 4 unidades e não gerou ingressos.
- Há 5 unidades entre pedidos `pago`/`confirmado`, mas apenas 2 credenciais de espectador.
- IDs misturam numérico e UUID: organizações 8/8 numéricos; usuários 8 numéricos + 1 UUID;
  credenciados 13 numéricos + 1 UUID; pedidos/solicitações/auditoria em UUID.
- `coletivas` usa `INTEGER PRIMARY KEY AUTOINCREMENT`, mas o `INSERT` não informa o id
  (`services/database.js:269-271`); como `salvarBanco` apaga e reinsere, os ids mudam a cada gravação.

Esses pontos precisam de saneamento antes de ativar `foreign_keys=ON`.

### Verificação de integridade (06/12/2026)

- `PRAGMA integrity_check` = `ok`.
- `PRAGMA foreign_key_check` = vazio (não há FKs declaradas).
- O único órfão encontrado é o pedido `PED-F50920` (`confirmado`), acima.
- O pedido pago existente tem 1 ingresso emitido para 1 unidade.

## Semântica misturada em `credenciados`

| Uso | Como é identificado |
|---|---|
| Ingresso de espectador | `funcao = 'Espectador'`, `pedido_id`, `usuario_id`, `cpf` |
| Piloto / roster | `funcao` contém “piloto” |
| Jornalista | organização com `tipo = 'Imprensa'` |
| Credencial de acesso | qualquer registro com `zona` e `documento` |

Isso força filtros frágeis por texto e impede integridade. A separação futura recomendada:
`pessoas`/`credenciais`, `ingressos` e `equipe_membros` (ou ao menos `tipo_credencial`).

## Lacunas para os módulos pedidos

| Necessidade | Falta |
|---|---|
| Dashboard real | estoque/capacidade por setor, receita agregada, vendas por período, contas por perfil |
| Organizações | `slug`, `logo_url`, `cor_primaria`, `cor_secundaria`, `pais`, `site`, `status` (pendente/aprovada), `criado_em` |
| Usuários | e-mail separado do login, telefone, `criado_em`, `ultimo_acesso_em`, vínculo com papel na organização |
| Permissões | tabela de papéis/permissões por organização e por módulo |
| Solicitações | histórico de decisões, status `correcao_solicitada`, anexos, diferença antes/depois, vínculo com usuário |
| Notícias | `slug`, destaque, autor estruturado, imagem gerenciada, agendamento |
| Agenda | tipo de sessão, descrição, duração, vínculo forte com GP |
| F1 | snapshots de calendário, classificação, resultados e grid para fallback |
| Auditoria | entidade afetada, `antes`/`depois`, IP, organização, retenção |
| Configurações | tabela `configuracoes` (chave/valor) em vez de constantes |
| Ingressos | capacidade, estoque reservado/vendido, lote, meia-entrada, taxa |

## Migrações

- `criarSchema()` usa `CREATE TABLE IF NOT EXISTS`; não evolui colunas.
- `migrarColunasCheckin()` é o único `ALTER TABLE`, idempotente.
- `meta.schema_version` existe, mas não há runner de migrações.
- `importarJsonSeNecessario()` importa `database.json` só se `usuarios` estiver vazio.
- `salvarBanco()` reinsere apenas as colunas mapeadas; colunas novas são perdidas se o mapper não for atualizado.

## Recomendação de evolução

1. Criar runner de migrações versionadas (`meta.schema_version`) com transações.
2. Adicionar tabelas novas sem alterar as existentes.
3. Introduzir repositórios por agregado (`usuarios`, `organizacoes`, `pedidos`, `credenciais`, `conteudo`) com queries específicas.
4. Migrar rotas uma a uma para os repositórios; manter `lerBanco/salvarBanco` só nas rotas ainda não migradas.
5. Só remover a API antiga quando nenhuma rota a usar.
6. Nunca rodar `seed --force` em dados reais.

Detalhes de prioridade em [[12 - Problemas conhecidos]] e [[14 - Roadmap por fases]].
