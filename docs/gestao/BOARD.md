# Quadro — gestao-frotas-manutencao

> Atualizado em 2026-12-05 pelo PM. Fonte: issues com label `frente` e PRs. WIP de execução: 1 (D5, desde 04-Dez-2026).

| Coluna | Itens |
|---|---|
| Opções | #18 faxina técnica pós-revisão (opcional) |
| Pronta para começar | — |
| Execução (WIP 1) | — |
| Integração (WIP 2) | — |
| Concluída | #1 fundacao (PR #10, da59964) · #2 cadastros (PR #12, 84bd9dc) · #3 fluxo-manutencao (PR #16, 3115b9a) · #4 historico-relatorios (PR #19, abd48db) · #5 readme-vitrine (PR #21, 1c46a7e) · #23 demo-vercel (PR #24, 78712db) |

## Dependências
```
#1 fundacao ──┬─> #2 cadastros ────────┐
              └─> #3 fluxo-manutencao ─┴─> #4 historico-relatorios ──> #5 readme-vitrine ──> #23 demo-vercel
```

## Sessões de frente (todas integradas e arquivadas)
| Frente | Issue | Sessão |
|---|---|---|
| fundacao | #1 | session_016M95sdj8JJWjjziDf87QaD |
| cadastros | #2 | session_016M95sbh8SRrjULG5nSqkiK |
| fluxo-manutencao | #3 | session_016M95sfjShbWofXuRUrk5ji |
| historico-relatorios | #4 | session_016M95sbnRBAK9FyL59ieFC1 |
| readme-vitrine | #5 | session_016M95sb4yK4V4rDHvmWBw3A |
| demo-vercel | #23 | session_016M95scbKDvn72CnjZykTsJ |

## Demonstração
https://gestao-frotas-manutencao.vercel.app (Vercel gratuita, somente leitura; deploy de produção pela integração Git a cada merge na `main`).

## Riscos e decisões
- Riscos abertos: #6 cota compartilhada · #7 API nova Next 16/Prisma 7 · #11 vulnerabilidades no lockfile (devDependency). #8 (SQLite na Vercel) mitigado pela #23 e fechado.
- Decisões: #9 stack · #17 orçamento em AGUARDANDO_APROVACAO · #20 post do LinkedIn pelo PM · #22 demo pública somente leitura (todas fechadas).
- Pendente do Pedro: PR #14 (regra de permissão das sessões).
