---
titulo: "Portal da imprensa"
atualizado: 2026-12-06
status: auditoria
tags: [imprensa, media-center, editorial]
---

# Portal da imprensa

## Acesso

- Perfis: `imprensa`, `adm`, `admin_imprensa` (`routes/media.js:80-86`).
- `admin_imprensa` também acessa `/admin/media` para editar conteúdo.
- O portal é somente leitura para `imprensa`.

## Seções atuais

| Rota | Conteúdo | Fonte |
|---|---|---|
| `/imprensa` | Visão geral, próximo evento, agenda resumida, notícias, circuito | Banco + F1 |
| `/imprensa/agenda` | Agenda do GP ativo | `agenda_imprensa` |
| `/imprensa/pilotos` | Grid completo | OpenF1 → fallback Jolpica |
| `/imprensa/pilotos/:id` | Perfil do piloto | Grid/cadastro local |
| `/imprensa/jornalistas` | Diretório | `credenciados` de organizações `Imprensa` |
| `/imprensa/jornalistas/:id` | Perfil | idem |
| `/imprensa/noticias` | Comunicados | `noticias` |
| `/imprensa/noticias/:id` | Notícia completa | idem |
| `/imprensa/circuito` | Dados do GP ativo | `circuitos` |

Tudo renderizado pelo shell `views/media-center.ejs`.

## Regras editoriais atuais

- Agenda e notícias são filtradas pelo **GP ativo**; notícias sem `circuito_id` aparecem em qualquer GP.
- Ao trocar o GP ativo, o conteúdo do GP anterior deixa de aparecer publicamente (não é apagado).
- Não há arquivo navegável por temporada/GP.
- Só itens `publicada !== false` aparecem.
- Quem publica: `adm` e `admin_imprensa`.
- Conteúdo da notícia é texto puro, escapado por EJS; não há Markdown/HTML.
- Imagem é uma URL externa; não há upload.
- Circuito e GP são a mesma entidade; apenas um GP pode estar ativo.

## Conflito com a especificação

A especificação diz:

> “Somente o administrador pode criar, editar, publicar ou remover notícias.”
> “A agenda deve ser gerenciada exclusivamente pelo administrador.”

Hoje `admin_imprensa` faz tudo isso. Isso precisa de decisão explícita:
manter o papel como editor delegado (comportamento atual) ou restringi-lo a rascunhos/leitura,
deixando publicação e exclusão apenas para `adm`. Ver [[13 - Decisões pendentes]].

## Lacunas frente à especificação

| Pedido | Situação |
|---|---|
| Dashboard editorial com manchetes e hierarquia | Parcial; layout de cards, sem manchete principal |
| Agenda por GP | Sim, mas só o GP ativo |
| Notícias com categoria, autor, imagem, status | Sim, básico |
| Página de circuito com traçado | Sim, se `mapa_url` existir |
| Configuração específica por GP | Sim, mas um GP ativo por vez |
| Página de pilotos com país/bandeira/estatísticas | Parcial; país vem de mapa hardcoded |
| Página das escuderias | **Inexistente** |
| Calendário e classificação | **Inexistentes** |
| Resultados e voltas | Só última sessão/último GP no painel da equipe |
| Busca/filtros no portal | Inexistentes |
| Paginação | Inexistente |
| Notícia com slug/destaque/relacionados | Inexistente |

## Problemas de imagem

- Retratos vêm da OpenF1; há mapa manual de fotos/nacionalidades em `services/f1/openf1.js:157-180`.
- Fallback visual é um número grande; em cards pequenos, a foto pode ser cortada.
- Há regra CSS específica para um piloto (`media-lindblad-photo`), o que é frágil.
- CSP permite `img-src https:`, então URLs externas funcionam, mas podem quebrar sem aviso.
- Não há validação de URL nem de dimensão mínima.

## Recomendações

1. Criar página de escuderias com identidade, pilotos e dados da temporada.
2. Adicionar calendário e classificação via Jolpica, com cache persistido.
3. Separar “notícia” de “comunicado” e adicionar destaque/manchete.
4. Adicionar busca, filtro por categoria/GP e paginação.
5. Criar fallback visual consistente (bloco com iniciais/número), sem depender de foto.
6. Permitir upload local de imagem com validação (se aprovado), em vez de URL arbitrária.
7. Exibir fonte e horário de atualização dos dados F1.
8. Decidir o papel de `admin_imprensa`.

## Arquivos-chave

- `routes/media.js`
- `views/media-center.ejs`, `views/media-admin.ejs`
- `views/partials/media-*.ejs`
- `services/f1/openf1.js`, `jolpica.js`, `index.js`
