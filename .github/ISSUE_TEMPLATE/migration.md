---
name: Migration (Prisma)
about: Mudança de schema, com o checklist do framework (05 §3) adaptado a Prisma + SQLite
title: "migration: <o que muda>"
labels: migration
---

**Arquivo:** `prisma/migrations/<timestamp>_<nome>/migration.sql`

## O que muda no schema

## Checklist (05 do framework, seção 3, adaptado)
- [ ] Gerada por `prisma migrate dev --name <nome>`, nunca editada à mão depois de integrada
- [ ] `prisma migrate reset --force` + seed rodam do zero sem erro
- [ ] Seed atualizado no mesmo PR
- [ ] Código tolera o schema anterior durante a transição (ou a frente explica por que não precisa)
- [ ] Regra de permissão por perfil conferida no servidor para a entidade nova
