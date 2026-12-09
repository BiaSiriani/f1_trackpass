---
titulo: "Design system e identidade visual"
atualizado: 2026-12-06
status: auditoria
tags: [design, css, ux, acessibilidade]
---

# Design system e identidade visual

## Tokens atuais (`public/css/tokens.css`)

| Token | Valor | Observação |
|---|---|---|
| `--f1-red` | `#e10600` | Correto |
| `--bg` | `#090a0d` | Próximo de `#080808` |
| `--surface` | `#101115` | Próximo de `#121212` |
| `--surface-2` | `#17191f` | Não é `#1E1E1E` |
| `--border` | `#24252b` | Não é `#343434` |
| `--text` | `#f4f5f7` | Próximo do branco |
| `--text-secondary` | `#c1c5ce` | OK |
| `--text-muted` | `#9aa0ab` | Contraste a validar |
| `--text-dim` | `#777b85` | Risco de baixo contraste |
| `--success` | `#35b879` | — |
| `--warning` | `#e2b84f` | — |
| `--danger` | `#d9534f` | — |
| `--info` | `#6b9ce8` | — |

A paleta pedida (`#080808`, `#121212`, `#1E1E1E`, `#343434`, `#FFFFFF`, `#F4F4F5`, `#E10600`)
é próxima, mas não idêntica. A migração deve ser feita por tokens, sem reescrever tudo.

### Contraste medido (WCAG)

| Par | Ratio | Leitura |
|---|---|---|
| `#f4f5f7` sobre `#090a0d` | 18.15:1 | Excelente |
| `#c1c5ce` sobre `#101115` | 10.91:1 | Excelente |
| `#9aa0ab` sobre `#101115` | 7.18:1 | AAA |
| `#777b85` sobre `#101115` | 4.45:1 | **Abaixo de 4.5:1** para texto normal |
| `#e10600` sobre `#090a0d` | 3.99:1 | Só para texto grande/UI, não corpo |
| `#ffffff` sobre `#e10600` | 4.97:1 | OK para botão |
| `#ffffff` sobre `#d9534f` (`--danger`) | **3.9:1** | **Reprovado** para texto normal |
| `#35b879` sobre `#101115` | 7.44:1 | OK |
| `#e2b84f` sobre `#101115` | 10.07:1 | OK |

Ações: clarear `--text-dim` e não usar vermelho puro como cor de texto pequeno.

## Tipografia

- `--font-sans` e `--font-display` declaram `'Inter'`, mas **Inter não é carregada** (nenhum
  `@font-face`, nenhum link externo). O navegador cai no fallback do sistema.
- Tamanhos base entre 11 e 20 px; muitos textos em 11–12 px.
- Números de largura variável; dados de corrida pedem `font-variant-numeric: tabular-nums`.
- Não há fonte condensada/display, o que enfraquece a identidade de automobilismo.

## CSS atual

- `style.css` tem **2.429 linhas**, organizado por comentários de “fases” históricas.
- Há seções sobrepostas (temas, admin, equipe, media, público, checkout, impressão).
- Muitas regras de correção e `!important` pontuais.
- Breakpoints espalhados: 1050, 1000, 900, 760, 720, 700, 650, 600, 420, 400 px.
- Um único arquivo para cinco shells aumenta o risco de regressão.
- Existem classes específicas para um piloto e para um estado de foto.

## Shells existentes

| Contexto | Shell | Característica |
|---|---|---|
| Site público | `views/site/home.ejs` + `public-header/footer` | Hero, setores, agenda, notícias |
| Checkout/pagamento | `comprar-ingresso.ejs`, `pagamento.ejs` | Grid de checkout + resumo |
| Minha conta | `publico.ejs` | Cards de ingresso, tabelas |
| Admin | `admin.ejs` | Sidebar escura, topbar, painéis |
| Media Center | `media-center.ejs` | Sidebar editorial, hero, cards |
| Media Admin | `media-admin.ejs` | Abas, diálogos `<dialog>`, toasts |
| Equipe | `equipe-dashboard.ejs`, `equipe.ejs`, `acessos.ejs`, `solicitacoes.ejs` | Sidebar, cards escuros |
| Auth | `login.ejs` | Card central |

Não há **layout base** EJS: cada view repete `<html>`, `<head>`, sidebar, topbar e footer.
Partials existem, mas cobrem pouco (head, flash, header/footer público, sidebar da equipe, formulários de mídia).

## Componentes

- Cards, tabelas, badges e botões são classes CSS reutilizadas, mas o HTML é repetido.
- Ícones são glifos de texto (`▦`, `♙`, `⚑`, `⌖`, `◷`, `▧`, `⛨`), com renderização inconsistente
  entre sistemas e sem significado garantido para leitores de tela.
- Modais: `<dialog>` no Media Admin; `<details>` em formulários de solicitação; `confirm()` nativo
  em ações destrutivas.
- Estados vazios existem em várias telas; loading quase inexistente; toasts existem no Media Admin.
- Gráficos: nenhum.
- Paginação: nenhuma.
- Breadcrumbs: texto simples no topbar do Media Center.

## Responsividade

- Sidebars viram menus horizontais com `overflow-x` em telas pequenas; a hierarquia se perde.
- Tabelas usam `overflow` em alguns lugares; outras podem estourar.
- Formulários de solicitação e admin ficam apertados em 360 px.
- Cards de piloto usam foto 42×42; em telas pequenas o enquadramento pode cortar o rosto.
- Modais `<dialog>` precisam de largura máxima e scroll interno.
- Não há testes visuais ou em dispositivos reais.

## Acessibilidade

- `:focus-visible` global existe (bom), mas `input:focus { outline: none }` em dois blocos
  (CSS 129–133 e 502) remove o foco real; sobra apenas a borda.
- Falta `aria-current` em alguns menus (existe em parte).
- Glifos sem `aria-hidden` em vários pontos (ex.: `media-center.ejs:8-13`).
- Imagens decorativas usam `alt=""` (correto); fotos de pilotos têm alt.
- Formulários usam labels em parte; muitos inputs dependem de placeholder
  (`admin.ejs:30,33`; `request-form` da equipe).
- Contraste de `--text-dim` sobre `--surface` fica em 4,45:1, e aparece em textos de 8–9px.
- Erros de formulário são globais, não associados ao campo (`aria-invalid`/`aria-describedby` ausentes).
- `confirm()` nativo não é estilizável nem acessível de forma consistente.
- Falta skip link.
- Falta `<main>`/landmarks em algumas telas (existe em parte).
- Falta suporte a movimento reduzido (`prefers-reduced-motion`).
- Alertas de admin/media não têm `role="alert"`; os da equipe/login têm.
- Ações destrutivas sem confirmação: redefinir senha e bloquear usuário (`admin.ejs:52`).

## Achados confirmados pela auditoria de UI

- **Logout some no mobile** nas três shells: `.admin-logout/.admin-user` (CSS 637),
  `.sidebar-logout` (532) e `.media-sidebar-bottom` (796) usam `display:none`; não há logout
  alternativo → armadilha em dispositivo compartilhado. **Correção P0.**
- **CSS morto:** o bloco `.media-admin-page` (CSS 784–1034, ~250 linhas) não tem referências nas views.
- **Colisão de temas:** o patch `!important` de CSS 641–692 força escuro em `tema-painel` e
  bloqueia módulos novos que reutilizem a classe.
- **Duplicação de sistemas:** 4 tabelas (`table`, `.admin-table`, `.dark-table`, `.mm-table`),
  5 stat-cards, 7 botões, 3 sidebars copiadas.
- **Tipografia:** 66 declarações entre 8 e 9px; `body { font-size: 15px }` contraria `--fs-base: 13px`.
- **Login legado:** usa `#15151e/#1f1f2b`, fora da paleta atual.
- **Modais:** três mecanismos (`<dialog>`, `<details>`, `confirm()`); unificar no `data-confirm` já existente.
- **Sem 404/500 global**; o único “não encontrada” é interno ao Media Center.
- **Estados vazios:** cinco estilos diferentes.
- **Loading:** só “Salvando…” e “lendo…” do check-in; submits em geral não desabilitam.
- **Alvos de toque:** vários abaixo de 36–40px.

## Direção visual proposta

**Conceito:** “Race Control” — precisão técnica, densidade controlada, vermelho como sinal e não como
fundo. Tipografia condensada para títulos/números; sans legível para corpo; grid de 8 px; bordas finas;
superfícies em camadas; microinterações de 120–180 ms.

**Por contexto:**

- **Admin:** neutro, alto contraste, denso, sidebar fixa, indicadores e tabelas.
- **Escuderia:** mesma base, com `--team-primary`/`--team-secondary` e logo; validar contraste e
  garantir fallback quando a cor da equipe for escura.
- **Imprensa:** editorial, mais respiro, manchete grande, serifada ou condensada, imagens 16:9,
  hierarquia de notícias, sem parecer admin.
- **Público:** cinematográfico, hero com imagem do GP, contagem regressiva, cards de setor.

**Componentes base a criar:** `layout`, `sidebar`, `topbar`, `page-header`, `card`, `stat`,
`table`, `badge`, `button`, `form-field`, `alert`, `toast`, `dialog`, `empty-state`, `skeleton`,
`tabs`, `pagination`, `avatar`, `entity-card`.

## Estratégia de migração de CSS

1. Congelar `style.css` e criar `public/css/base.css`, `components.css`, `admin.css`,
   `equipe.css`, `imprensa.css`, `publico.css`.
2. Carregar por contexto no layout, não tudo em todas as páginas.
3. Migrar um shell por vez, mantendo classes antigas como aliases.
4. Remover regras mortas só após inventário de uso.
5. Adicionar testes visuais manuais por breakpoint (360, 768, 1024, 1440).

## Prioridades

| Prioridade | Item |
|---|---|
| P0 | Restaurar logout no mobile nos três shells |
| P0 | Foco visível real (remover `outline:none`) e `role="alert"` |
| P0 | Layout base, componentes de formulário/tabela, contraste e foco |
| P0 | Corrigir cópia enganosa e estados vazios |
| P1 | Confirmação destrutiva unificada (`data-confirm`) |
| P1 | Eliminar textos de 8–9px; fonte self-hosted |
| P1 | Identidade por equipe com contraste validado |
| P1 | Editorial da imprensa com manchete e imagens |
| P1 | Ícones SVG consistentes |
| P2 | Gráficos server-side em SVG |
| P2 | Motion e microinterações |
