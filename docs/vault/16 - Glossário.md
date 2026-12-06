---
titulo: "Glossário"
atualizado: 2026-12-06
status: auditoria
tags: [glossario, dominio]
---

# Glossário

## Domínio

| Termo | Significado no projeto |
|---|---|
| **GP / Grande Prêmio** | Evento vendido e exibido; hoje é a mesma linha de `circuitos` |
| **Circuito** | Autódromo; no código, misturado com o GP |
| **Setor** | Categoria de ingresso (Arquibancada, Paddock Club etc.) |
| **Zona** | Área de acesso de uma credencial (Pit Lane, Sala de Imprensa...) |
| **Credencial** | Registro em `credenciados` que autoriza acesso ao evento |
| **Ingresso** | Também um `credenciado` com `funcao='Espectador'` e `pedido_id` |
| **Pedido** | Compra com 1–4 ingressos, status e payload Pix |
| **Pix simulado** | BR Code estático gerado localmente; confirmação manual |
| **Check-in** | Marcação de entrada de uma credencial/ingresso via QR |
| **Escuderia** | Organização do tipo `Equipe` |
| **Imprensa** | Organização do tipo `Imprensa` ou usuário com perfil `imprensa` |
| **Media Center** | Portal e área administrativa de conteúdo editorial |
| **Solicitação** | Pedido de uma equipe para criar/editar/remover credencial ou acesso |
| **Auditoria** | Registro de ações administrativas |
| **GP ativo** | Linha de `circuitos` com `ativo=1`; define home, agenda e notícias |

## Código

| Termo | Onde | Significado |
|---|---|---|
| `lerBanco()` | `services/database.js` | Carrega todas as tabelas em arrays |
| `salvarBanco(db)` | idem | Apaga tudo e reinsere o snapshot |
| `serializarEscritas` | middleware | Fila global para métodos de escrita |
| `autenticarUsuario` | middleware | Valida sessão e recarrega usuário |
| `destinoPorPerfil` | middleware | Redireciona pelo tipo de perfil |
| `somenteAdmin` | middleware | Apenas `adm` |
| `somenteAdminMidia` | middleware | `adm` ou `admin_imprensa` |
| `exigirImprensa` | `routes/media.js` | `imprensa`, `adm`, `admin_imprensa` |
| `csrfCampo` | `res.locals` | HTML do input oculto `_csrf` |
| `csrfToken` | `res.locals` | Token para AJAX |
| `usuarioSessao` | `res.locals` | Dados resumidos do usuário logado |
| `TKT-*` | documentos | Código de ingresso |
| `PED-*` | pedidos | Código público do pedido |
| `TP1.*` | QR | Payload assinado do ingresso |
| `PED-...` | Pix | `txid` do BR Code |
| `curto-circuito` | F1 | Fallback OpenF1 → Jolpica |
| `snapshot` | F1 (proposto) | Último payload válido salvo no banco |

## Status

| Status | Contexto | Significado |
|---|---|---|
| `pendente` | pedido | Aguardando Pix |
| `pago` | pedido | Confirmado; ingressos emitidos |
| `expirado` | pedido | Prazo vencido |
| `cancelado` | pedido | Cancelado |
| `confirmado` | pedido | Legado; tratar como pago |
| `pendente` | solicitação | Aguardando admin |
| `aprovada` | solicitação | Aplicada |
| `rejeitada` | solicitação | Recusada |
| `Agendado`, `Em andamento`, `Concluído`, `Cancelado` | agenda | Estado do evento |

## Perfis

| Perfil | Papel |
|---|---|
| `adm` | Direção de prova / administrador global |
| `admin_imprensa` | Administrador do Media Center |
| `equipe` | Gestor de escuderia |
| `imprensa` | Profissional de imprensa |
| `publico` | Comprador/espectador |

## Siglas

- **FIA** — federação citada na UI.
- **GP** — Grande Prêmio.
- **QR** — Quick Response code.
- **HMAC** — Hash-based Message Authentication Code.
- **WAL** — Write-Ahead Logging do SQLite.
- **CSRF** — Cross-Site Request Forgery.
- **XSS** — Cross-Site Scripting.
- **IDOR** — Insecure Direct Object Reference.
- **TTL** — Time To Live (cache).
- **DAL** — Data Access Layer.
