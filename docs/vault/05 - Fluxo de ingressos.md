---
titulo: "Fluxo de ingressos"
atualizado: 2026-12-06
status: auditoria
tags: [ingressos, pix, qr, checkout]
---

# Fluxo de ingressos

## Jornada atual

1. **Vitrine** — `/` mostra o GP ativo, setores, agenda, notícias e circuito.
2. **Checkout** — `/ingressos` exibe setores de `config/ingressos.js`; o resumo é atualizado por JS inline.
3. **Envio** — `POST /ingressos` valida setor, CPF, quantidade (1–4), termos e limite por CPF.
4. **Conta** — se não estiver logado, cria usuário `publico` com senha bcrypt; se já estiver, usa a conta.
5. **Pedido** — `criarPedido` grava `pedidos` com status `pendente`, validade de 30 min e payload Pix estático.
6. **Pagamento** — redireciona para `/pagamento/:codigo`; a tela mostra QR Pix, copia-e-cola, contador e botão “Simular pagamento”.
7. **Confirmação** — `POST /pagamento/:codigo/pagar` chama `confirmarPagamento`, gera N credenciais `Espectador` com códigos `TKT-*`, marca o pedido como `pago` e audita.
8. **Ingresso digital** — `/minha-conta` lista ingressos pagos com QR assinado, download e impressão; lista também o histórico de pedidos.
9. **Check-in** — `/admin/checkin` lê o QR, valida HMAC no servidor e grava `checkin_em`/`checkin_por`.

## Regras de negócio

| Regra | Onde |
|---|---|
| Setores e preços fixos | `config/ingressos.js` |
| Limite de 4 ingressos por CPF | `services/pedidos.js:7` |
| Limite conta ingressos pagos + pedidos pendentes válidos | `routes/auth.js:292-311` |
| Expiração do Pix | `config/pix.js` (30 min) |
| Um pedido por compra, N ingressos | `services/pedidos.js:15-63` |
| Pix estático (BR Code) | `services/pix.js` |
| QR assinado `TP1.documento.HMAC` | `services/qr.js` |
| Check-in único por documento | `routes/admin.js:207-227` |
| Rate limit de compra: 5/h por IP | `routes/auth.js:63-78` — **contornável**: sucesso zera o contador (`:335`) |
| Pix simulado | Confirmação sem verificação externa; bloquear em produção |

## Status de pedido

| Status | Significado | Observação |
|---|---|---|
| `pendente` | Aguardando Pix | Expira em 30 min |
| `pago` | Confirmado | Gera ingressos |
| `expirado` | Prazo vencido | Definido ao abrir a tela ou tentar pagar |
| `cancelado` | Cancelado pelo usuário/admin | Só a partir de `pendente` |
| `confirmado` | **Legado** | Existe no banco; não é gerado pelo código atual |

> **Inconsistência real:** há 1 pedido `confirmado` no banco, sem usuário correspondente e sem ingressos emitidos.
> O site o exibe como “pago”, mas o admin e o faturamento só somam `pago`.

## O que está bom e deve ser preservado

- Validação de CPF com dígitos verificadores (`services/cpf.js`).
- Valores em centavos; nenhum float monetário.
- Preço e setor validados no servidor, nunca no cliente.
- Pedido e ingressos separados; QR só é emitido após pagamento.
- QR assinado impede forjar um código de acesso.
- Histórico e reimpressão do ingresso.
- Cancelamento de pedido pendente com auditoria.

## Lacunas e riscos

| Lacuna | Impacto |
|---|---|
| Sem estoque/capacidade por setor | Não há “ingressos disponíveis”; risco de vender além da capacidade |
| Sem catálogo multi-GP | Só o GP `ativo` é vendido |
| Setores em código, não no banco | Admin não gerencia preços/lotes |
| Sem meia-entrada, taxa, cupom ou reembolso | Fora do escopo atual, mas limita evolução |
| Cancelamento só de pendente | Ingresso pago não pode ser cancelado |
| Sem e-mail/telefone no cadastro | Comunicação e recuperação de conta limitadas |
| `usuarios.codigo_ingresso` guarda só o primeiro código | Duplicação de estado; o correto é consultar ingressos |
| Consulta de ingressos usa `usuario_id` **ou** `codigo_ingresso` | Ingressos antigos podem aparecer por caminho legado; o vínculo confiável é `usuario_id` |
| Histórico sem paginação | Cresce sem limite |
| Sem comprovante/recibo | Apenas a tela do pedido |
| Sem validação de disponibilidade concorrente | Duas compras simultâneas podem passar no limite |
| Sem “perfil do comprador” editável | Só visualização |
| Revogar credencial `TKT-*` apaga o usuário | `routes/credenciais.js:352-356`; destrutivo e pode deixar pedidos órfãos |

## Melhorias recomendadas (sem reconstruir)

1. Adicionar `capacidade` e `vendidos` por GP/setor; bloquear venda acima do estoque.
2. Introduzir lotes e preços no banco, mantendo os atuais como seed inicial.
3. Criar página de detalhe do pedido com timeline de status.
4. Padronizar status (`pendente`, `pago`, `expirado`, `cancelado`) e migrar `confirmado`.
5. Permitir cancelamento de pedido pago por regra (ex.: até X dias antes) com auditoria e devolução de estoque.
6. Perfil do comprador (nome, e-mail, telefone, CPF mascarado).
7. Paginação e busca no histórico.
8. Recibo imprimível por pedido.
9. Idempotência no “simular pagamento” (evitar duplo clique).
10. Testes de limite por CPF, expiração e concorrência.

## Arquivos-chave

- `config/ingressos.js`, `config/pix.js`
- `routes/auth.js` (compra), `routes/pagamento.js`, `routes/site.js` (minha conta)
- `services/pedidos.js`, `services/pix.js`, `services/qr.js`, `services/cpf.js`
- `views/comprar-ingresso.ejs`, `views/pagamento.ejs`, `views/publico.ejs`
