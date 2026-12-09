---
titulo: "Runbook"
atualizado: 2026-12-06
status: operacional
tags: [runbook, operacao, sqlite]
---

# Runbook

## Requisitos

- Node.js 18+ (ambiente auditado: 18.19.1)
- npm 9+
- Sem serviços externos obrigatórios

## Instalação

```bash
npm install
cp .env.example .env
```

Preencher no `.env`:

- `SESSION_SECRET` — obrigatório em produção.
- `QR_SECRET` — obrigatório em produção; sem ele, QRs emitidos em dev são invalidados ao reiniciar.
- `SEED_DEFAULT_PASSWORD` — senha dos usuários de demonstração.
- `PIX_*` — dados do Pix simulado.
- `SQLITE_PATH` — opcional.

Gerar segredo:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Banco

```bash
npm run seed            # cria somente se não houver usuários
npm run seed -- --force # APAGA e recria tudo — nunca em dados reais
```

Caminho padrão: `data/f1-trackpass.sqlite` (WAL: `-wal` e `-shm`).
O `database.json` é legado e só é importado se `usuarios` estiver vazio.

## Rodar

```bash
npm start   # produção/local
npm run dev # recarrega ao salvar
```

Acesse `http://localhost:3000`.

## Usuários de demonstração (seed)

| Login | Perfil |
|---|---|
| `admin` | adm |
| `ferrari`, `redbull`, `mercedes`, `mclaren`, `astonmartin` | equipe |
| `imprensa` | imprensa |
| `admin.imprensa` | admin_imprensa |
| `fa@f1.com` | publico |

Senha: valor de `SEED_DEFAULT_PASSWORD` (padrão `f1trackpass`).

## Inspeção somente leitura

```bash
node -e "
const Database=require('better-sqlite3');
const db=new Database('data/f1-trackpass.sqlite',{readonly:true});
console.log(db.prepare('select count(*) n from usuarios').get());
console.log(db.prepare('pragma integrity_check').all());
"
```

## Backup

Use o script verificado. Ele usa a API de backup do SQLite, funciona com WAL e grava de forma atômica:

```bash
npm run backup                                  # backups/f1-trackpass-AAAAMMDD-HHMMSS.sqlite
npm run backup -- --out backups/meu-backup.sqlite
npm run backup -- --out backups/meu-backup.sqlite --force
```

Não copie `-wal`/`-shm` manualmente. O script recusa sobrescrever sem `--force` e recusa destino
igual à origem. `backups/` está no `.gitignore`.

## Testes

```bash
npm test          # suíte de caracterização (36 testes na Fase 0)
npm run backup    # backup timestamped em backups/
```

A suíte usa banco temporário por arquivo de teste e não toca em `data/f1-trackpass.sqlite`.
Baseline em `docs/testing/baseline-2026-12-06.md`.

## Restauração

1. Parar o servidor.
2. Guardar o banco atual.
3. Substituir o arquivo pelo backup.
4. Iniciar e conferir contagens e `integrity_check`.

## Problemas comuns

| Sintoma | Causa provável | Ação |
|---|---|---|
| Home sem GP | `circuitos` vazio | Criar/ativar um GP em `/admin/media` |
| Media Center vazio | sem agenda/notícias publicadas | Publicar conteúdo |
| Login falha após seed | senha diferente de `SEED_DEFAULT_PASSWORD` | Redefinir em `/admin/usuarios` |
| QR inválido após reinício | `QR_SECRET` ausente | Definir no `.env` |
| Sessões somem | `SESSION_SECRET` ausente | Definir no `.env` |
| Câmera do check-in não abre | contexto não seguro | Usar HTTPS ou localhost |
| API F1 indisponível | rede/limite | UI deve mostrar indisponível; não inventar dados |
| Porta ocupada | outro processo | `PORT=3001 npm start` |

## Checklist antes de qualquer alteração

- [ ] Backup do banco.
- [ ] `git status` limpo ou WIP identificado.
- [ ] Fluxos críticos listados.
- [ ] Aprovação registrada em [[13 - Decisões pendentes]].
- [ ] Rollback definido.

## O que nunca fazer

- Rodar `seed --force` em dados reais.
- Usar as contas de demonstração em produção.
- Editar o SQLite manualmente sem backup.
- Commitar `.env`, `database.json` ou `data/*.sqlite`.
- Apagar o trabalho não commitado do usuário.
- Substituir dados reais por fictícios para “preencher” dashboard.

## Permissões de arquivo

```bash
chmod 600 .env database.json data/f1-trackpass.sqlite
```

Estado auditado: `.env` 664, `database.json` 664, SQLite 644. Nenhum está versionado.
