---
titulo: "Integrações F1"
atualizado: 2026-12-06
status: auditoria
tags: [f1, openf1, jolpica, cache]
---

# Integrações F1

## Fontes gratuitas usadas

| Fonte | Base | Uso atual |
|---|---|---|
| OpenF1 | `https://api.openf1.org/v1` | Sessões, pilotos, voltas, posições, stints e pits |
| Jolpica | `https://api.jolpi.ca/ergast/f1` | Pilotos e resultados por construtor; grid |

Cliente HTTP próprio em `services/f1/http.js`: `https` nativo, timeout de 10 s, limite de 8 MB,
User-Agent identificando o projeto.

## O que é consultado

### Painel da equipe (`services/f1/index.js`)

- `buscarUltimaSessaoDaEquipe` (OpenF1): sessões do ano, última concluída, pilotos da sessão,
  depois `laps`, `position`, `stints` e `pit` para os pilotos da equipe.
- `buscarDadosDaEquipe` (Jolpica): pilotos e resultados do construtor.
- Execução em paralelo com `Promise.allSettled`; falha de uma fonte não derruba a outra.
- Cache em memória: OpenF1 15 min; Jolpica 60 min; deduplicação de consultas em andamento.

### Grid da imprensa (`routes/media.js:8-32`)

- OpenF1 (última sessão concluída) → fallback Jolpica.
- Cache em memória de 15 min.
- Retorna `drivers` com número, nome, sigla, equipe, foto, país e nacionalidade.

## O que a interface exibe

- Última sessão: nome, circuito, país, pilotos, melhor volta, última volta, pneus, stint,
  setores e pit stop.
- Se não houver sessão: último GP e resultados (Jolpica).
- Se tudo falhar: mensagem de indisponibilidade.
- Grid de pilotos no Media Center e no perfil do piloto.
- Rodapé com fonte e horário da consulta.

## Limitações reais

- **Não há cronometragem ao vivo.** A própria UI diz “dados históricos”.
- O endpoint `grid` da OpenF1 **não** é consultado; não há posição de largada.
- OpenF1 depende de sessões já concluídas; pode não ter a temporada corrente no início.
- Não há classificação de pilotos/construtores, calendário completo, resultados por corrida
  ou comparação histórica implementados.
- Cache é **em memória**: reinício perde tudo; múltiplas instâncias não compartilham.
- Sem snapshot no banco: se a API cair e o cache expirar, a tela fica vazia.
- Sem circuit breaker nem backoff; cada render pode tentar novamente.
- Consultas sequenciais com `await esperar(350)` entre endpoints da OpenF1 tornam o painel lento
  (quatro esperas de 350 ms + rede).
- Timeout de 10 s por requisição; uma página pode acumular dezenas de segundos.
- `Promise.allSettled` evita queda, mas erros são apenas logados.

## Dados frágeis/hardcoded

`services/f1/openf1.js:157-180` contém:

- `NACIONALIDADES_F1` por sigla.
- `FOTOS_OFICIAIS_F1` para dois pilotos.
- Regra CSS específica para um piloto.

Os valores conferem com os pilotos mapeados, mas são **manutenção manual**: envelhecem, podem associar
nacionalidade/foto errada em mudanças de grid e não devem ser tratados como dado oficial.
A regra do projeto é **não inventar informações biográficas**.

## Mapa de equipes

`config/f1-teams.js` mapeia 11 equipes (temporada 2026, incluindo Cadillac):

- `organizationNames` — nomes aceitos no cadastro local.
- `openF1TeamName(s)` — aliases na OpenF1.
- `jolpicaConstructorId` — ID no Jolpica.

O vínculo é por nome normalizado, não por ID estável. Renomear a organização quebra a integração.

## Lacunas frente à especificação

| Pedido | Situação |
|---|---|
| Calendário | Não implementado como página |
| Grandes Prêmios | Apenas o GP ativo local |
| Pilotos | Grid via API |
| Escuderias | Não há página de equipes |
| Classificações | Não implementado |
| Resultados | Parcial (último GP no painel da equipe) |
| Sessões/voltas/posições/pneus/pits | Parcial, só painel da equipe |
| Histórico | Não implementado |
| Cache e falha isolada | Parcial (memória, sem snapshot) |
| Sem dependência paga | Respeitado |

## Recomendações

1. Criar `services/f1/cache` com snapshot em SQLite (`fonte`, `payload`, `buscado_em`, `expira_em`).
2. Definir TTLs por recurso: calendário 6 h, classificação 15 min, grid 15 min, sessão 5 min.
3. Renderizar com último snapshot válido quando a API falhar, exibindo “dados de HH:MM”.
4. Criar página de calendário, classificação e escuderias com Jolpica.
5. Reduzir esperas artificiais e paralelizar endpoints independentes.
6. Remover mapas hardcoded ou movê-los para configuração revisável.
7. Exibir fonte, horário e aviso de dados não ao vivo em todas as telas.
8. Testar com respostas simuladas (fixtures), sem depender da rede.

## Arquivos-chave

- `services/f1/http.js`, `openf1.js`, `jolpica.js`, `index.js`
- `config/f1-teams.js`
- `routes/media.js` (grid)
- `views/equipe-dashboard.ejs`, `views/media-center.ejs`
