---
titulo: "Sumário executivo da auditoria"
atualizado: 2026-12-06
status: auditoria
tags: [sumario, decisao, prioridades]
---

# Sumário executivo

## Veredito

O F1 TrackPass **não é um projeto vazio**: a venda de ingressos, o Pix simulado, o QR assinado,
o check-in, o portal da equipe e o Media Center já funcionam. O problema não é falta de telas;
é **fundação**: camada de dados, permissões, consistência editorial, identidade visual e testes.

A evolução deve ser **incremental**, preservando o fluxo de compra e as rotas existentes.

## Estado em uma tabela

| Área | Maturidade | Risco principal |
|---|---|---|
| Ingressos/Pix/QR | Boa | Sem estoque; limite contornável; status legado |
| Admin | Média | Dashboard incompleto; pedidos WIP; permissões fixas |
| Portal da equipe | Média | Sem identidade própria; confunde credencial com usuário |
| Portal da imprensa | Média | Sem escuderias/calendário/classificação; só GP ativo |
| F1 | Média | Cache em memória; sem fallback persistido |
| Dados | Fraca | `salvarBanco` apaga tudo; FKs off; órfãos |
| Segurança | Boa base | Erros async, rate limit, sessão, CSP inline |
| UI/UX | Fraca/Média | CSS monolito, sem layout base, ícones glifos |
| Testes | Inexistente | Nenhuma suíte |

## Top 10 prioridades

1. **Não perder dados:** migrar de `lerBanco/salvarBanco` para repositórios transacionais.
2. **Erros globais:** 404/500 + wrapper `async` (hoje pode derrubar o processo e travar POSTs).
3. **Estoque/capacidade** para o dashboard e para não vender além do limite.
4. **Fechar o WIP de pedidos** e remover/implementar o gerador demo.
5. **Definir `admin_imprensa`** (editor delegado ou só rascunhos).
6. **Fundação visual:** layout base, componentes, contraste, ícones.
7. **Correções P0 de UX:** logout no mobile, foco visível, confirmação destrutiva.
8. **Identidade por equipe** com cores/logo e contraste validado.
9. **Portal da imprensa completo:** escuderias, calendário, classificação.
10. **Cache F1 persistido** com fallback e testes de autorização/fluxos.

## Decisões que travam o desenho

- D1 papel de `admin_imprensa`.
- D2 estoque de ingressos.
- D3/D4 acesso ao evento vs usuário da plataforma.
- D5 identidade por equipe (logo oficial ou monograma).
- D6 estratégia de dados (incremental recomendado).
- D7 cancelamento de ingresso pago.
- D8 fontes/ícones.
- D9 gráficos.
- D10 10 ou 11 equipes em 2026.
- D14 404/500.
- D16 Pix simulado em produção.
- D17 contas de demonstração.
- D18 sessão administrativa.

Lista completa em [[13 - Decisões pendentes]].

## O que não fazer

- Reescrever o checkout.
- Migrar para React/Next.
- Integrar pagamento real.
- Criar dados fictícios para o dashboard.
- Rodar `seed --force` em dados reais.
- Apagar o WIP do usuário.
- Refatorar CSS inteiro de uma vez.

## Critério de sucesso

O sistema deve continuar vendendo ingressos exatamente como hoje, enquanto ganha:
dashboard confiável, portais isolados por organização, conteúdo editorial consistente,
integração F1 resiliente, visual próprio e testes que impedem regressão.

## Como usar este vault

1. Leia [[01 - Visão geral]] e [[02 - Arquitetura]].
2. Antes de decidir, leia [[13 - Decisões pendentes]].
3. Antes de codar, leia [[12 - Problemas conhecidos]] e [[14 - Roadmap por fases]].
4. Antes de operar, leia [[15 - Runbook]].
