---
titulo: "Visão geral do F1 TrackPass"
atualizado: 2026-12-06
status: auditoria
tags: [visao-geral, produto]
---

# Visão geral

## Propósito

Plataforma web escolar inspirada na Fórmula 1, com quatro ambientes:

1. **Plataforma pública de ingressos** — catálogo, checkout, Pix simulado e ingresso digital.
2. **Painel administrativo** — operação da prova, usuários, organizações, solicitações, auditoria e conteúdo.
3. **Portal das escuderias** — dados e acessos restritos à própria equipe.
4. **Portal da imprensa** — Media Center com agenda, notícias, circuito, pilotos e jornalistas.

Além disso, um módulo de acompanhamento da F1 usa apenas fontes gratuitas (OpenF1 e Jolpica).

## Stack real

| Camada | Tecnologia |
|---|---|
| Runtime | Node.js 18.19.1 |
| Servidor | Express 4.22 |
| Views | EJS 3.1 (server-side) |
| Banco | SQLite via `better-sqlite3` 11 |
| Sessão | `express-session` + store SQLite próprio |
| Senhas | `bcryptjs` (custo 12 em novos cadastros) |
| Segurança | `helmet`, CSRF próprio, rate limit em memória |
| QR | `qrcode` + HMAC-SHA256 próprio |
| Leitor QR | `jsqr` no navegador |
| F1 | `https` nativo + OpenF1/Jolpica |

Não há React, Vue, Next, ORM, TypeScript, bundler, framework CSS ou suíte de testes.

## Como rodar (resumo)

```bash
npm install
cp .env.example .env      # definir SESSION_SECRET e QR_SECRET
npm run seed              # somente se o banco estiver vazio
npm start                 # http://localhost:3000
npm run dev               # node --watch
```

Detalhes em [[15 - Runbook]].

## Perfis e destinos

| Perfil | Destino padrão | Escopo |
|---|---|---|
| `adm` | `/admin/dashboard` | Tudo |
| `admin_imprensa` | `/admin/media` | Gestão do Media Center + portal da imprensa |
| `equipe` | `/painel` | Somente a própria organização |
| `imprensa` | `/imprensa` | Consulta ao Media Center |
| `publico` | `/minha-conta` | Próprios ingressos e pedidos |

Definido em `middlewares/auth.js:41-48`.

## Estado atual por ambiente

| Ambiente | Estado |
|---|---|
| Home pública | Funcional; depende de um GP ativo e conteúdo publicado |
| Checkout | Funcional; setores fixos em `config/ingressos.js` |
| Pix simulado | Funcional; pedido pendente, expiração e confirmação manual |
| Ingresso digital | Funcional; QR assinado, download e impressão |
| Check-in | Funcional; câmera + validação HMAC no servidor |
| Admin — dashboard | Parcial; poucos indicadores e sem vendas |
| Admin — usuários/organizações | Funcional, porém sem status de aprovação nem identidade visual |
| Admin — solicitações | Funcional para credenciais; sem histórico nem “solicitar correção” |
| Admin — pedidos | **Incompleto** (trabalho não commitado, sem UI própria) |
| Portal da equipe | Funcional para leitura e solicitações; sem gestão de usuários da plataforma |
| Media Center | Funcional para leitura; sem escuderias, classificação e calendário completos |
| Gestão do Media Center | Funcional; `admin_imprensa` publica (conflita com a spec) |
| Integração F1 | Parcial; grid, sessão da equipe e resultados; sem persistência nem classificação |

## O que já funciona e deve ser preservado

- Login/logout, regeneração de sessão e redirecionamento por perfil.
- CSRF em formulários e proteção de rotas administrativas.
- Compra, pedido, Pix simulado, confirmação, histórico e QR.
- Isolamento do portal da equipe por `organizacao_id`.
- Media Center e edição de circuitos/agenda/notícias.
- Auditoria básica e check-in.

## O que não existe hoje

- Controle de estoque/capacidade por setor e GP.
- Gestão de permissões granulares (além do perfil fixo).
- Status de aprovação e identidade visual de organizações.
- Usuários vinculados à equipe com papéis (owner, gestor, membro).
- Página de escuderias e classificação no portal da imprensa.
- Cache persistente/fallback das APIs F1.
- Página 404/500 global e handler de erros assíncronos.
- Testes automatizados e paginação.
