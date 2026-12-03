# Quadro — gestao-frotas-manutencao

> Atualizado em 2026-12-03 (21:45 UTC) pelo PM. Fonte: issues com label `frente` e PRs. WIP de execução: 2 (D5).

| Coluna | Itens |
|---|---|
| Opções | — |
| Pronta para começar | #4 historico-relatorios (espera #2 e #3) · #5 readme-vitrine (espera #4) |
| Execução (WIP 2) | #2 cadastros · #3 fluxo-manutencao |
| Integração (WIP 2) | — |
| Concluída | #1 fundacao (PR #10, merge da59964) |

## Dependências
```
#1 fundacao ──┬─> #2 cadastros ────────┐
              └─> #3 fluxo-manutencao ─┴─> #4 historico-relatorios ──> #5 readme-vitrine
```

## Sessões de frente
| Frente | Issue | Sessão | Modelo | Estado |
|---|---|---|---|---|
| fundacao | #1 | session_016M95sdj8JJWjjziDf87QaD | Opus | integrada e arquivada |
| cadastros | #2 | session_016M95sbh8SRrjULG5nSqkiK | Sonnet | em execução |
| fluxo-manutencao | #3 | session_016M95sfjShbWofXuRUrk5ji | Sonnet | em execução |

## Riscos e decisões
- Riscos: #6 cota compartilhada · #7 API nova Next 16/Prisma 7 · #8 SQLite na Vercel · #11 vulnerabilidades no lockfile (devDependency)
- Decisões: #9 stack (fechada)
