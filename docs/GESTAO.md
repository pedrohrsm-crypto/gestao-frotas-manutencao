# Gestão — gestao-frotas-manutencao

> Kanban e PMBOK 8 adaptados (framework, seção 09). **Escala:** S
> **Atualizado em:** 2026-12-03 · **Dono:** Pedro · **PM:** sessão "PM · gestao-frotas-manutencao" (aberta pelo Maestro em 03-Dez-2026)
>
> Este é o **único** documento de gestão mantido à mão. Riscos e decisões são **issues**
> (`risco`, `decisao`); o quadro é `docs/gestao/BOARD.md` (o GitHub Projects exige GraphQL, indisponível
> nas sessões); as métricas saem das datas do GitHub. O relatório semanal fica em `docs/gestao/sprints/`.

## 1. Tese do produto (Governança)
- **Problema e para quem:** frotas de empresas com várias unidades controlam manutenção por planilha e mensagem; perdem o histórico do veículo, aprovam orçamento sem comparar e não sabem quem mudou o quê. O MVP mostra o fluxo inteiro — da solicitação do motorista à conclusão na oficina, com aprovação do gestor — com histórico, relatórios e auditoria.
- **Objetivo do próximo marco:** MVP de portfólio publicado no GitHub, com o essencial de ponta a ponta, testes, CI verde e README com prints e GIF.
- **Critério de sucesso (valor, não esforço):** quem abre o repositório roda o projeto com 3 comandos (`npm ci`, `npm run db:setup`, `npm run dev`) e percorre o fluxo completo com os 4 perfis em menos de 5 minutos; CI verde na `main`.
- **Limites:** até 2 semanas (referência D7) · orçamento R$ 0 (plano gratuito; sem banco online, D4) · cota de IA compartilhada com os 7 PMs (máx. 1 frente por vez, D5; ver §2).
- **Fora do escopo:** login real, multi-inquilino, notificações por e-mail, integração com telemetria/GPS, controle de estoque de peças, app mobile, upload de arquivos.

## 2. Definição de Fluxo (Kanban)
| Coluna | Entra quando | Limite de WIP |
|---|---|---|
| Opções | Ideia registrada | — |
| Pronta para começar | Cumpre a Definição de Pronto (brief em issue `frente`) | 5 |
| *— ponto de compromisso —* | | |
| Execução | Sessão de frente criada | **1** (D5; era 2 até 04-Dez-2026) |
| Integração | PR com portões verdes, em revisão do `pm-revisor` | 2 |
| Concluída | Integrada na `main` por merge commit | — |

A coluna "Validação com cliente" não se aplica: MVP de portfólio, sem cliente; o Pedro valida só o trabalho final (D6).

**Definição de Pronto para começar:** brief com fronteira · critério de aceite verificável · classe de serviço · dependências integradas.
**Definição de Concluído:** DoD do template de PR + veredito `aprovar` do `pm-revisor` + CI verde + merge commit na `main`.
**Bloqueio:** label `bloqueado`; continua contando no WIP.

## 3. Classes de serviço
| Classe | Label | Política |
|---|---|---|
| Urgente | `urgente` | Fura o WIP; no máximo 1 |
| Padrão | — | Ordem pela dependência entre frentes |
| Estrutural | `estrutural` | Fundação, CI, documentação |

## 4. Cadências
| Cadência | Quando | Pauta |
|---|---|---|
| Revisão do quadro | Início de cada turno do PM | Frentes envelhecendo, PRs abertos, cota (`rate_limit_info`) |
| Sprint (semana ISO) | Fecha na segunda | `gerencia sprint fechar` → relatório em `docs/gestao/sprints/`; sem apresentação ao Pedro (D6) |
| Fechamento | MVP pronto | Aviso "MVP PRONTO" ao Maestro |

## 5. Marcos e go/no-go
| Marco | Data-alvo | Critério de go/no-go |
|---|---|---|
| M1 Fundação integrada | 2026-12-04 | App sobe com seed, sessão simulada por perfil, CI verde |
| M2 Cadastros e fluxo integrados | 2026-12-09 | Fluxo solicitação → conclusão de ponta a ponta no e2e |
| M3 MVP pronto | 2026-12-15 | D7 cumprida: histórico, CSV, auditoria, README com prints e GIF, CI verde na `main` |

## 6. Orçamento mensal
| Item | Previsto | Limite ou cota | Alerta |
|---|---|---|---|
| IA | fatia compartilhada pelos 7 PMs | máx. 1 frente por vez (D5; ver §2) | `rate_limit_info` em `allowed_warning` → segurar frentes novas |
| Hospedagem | R$ 0 | Vercel gratuita, só se já conectada | — |

## 7. Partes interessadas
| Quem | Interesse | Como é ouvido |
|---|---|---|
| Pedro (dono) | MVP para o LinkedIn como currículo | Só o trabalho final (D6) |
| Maestro | Padrão e cota entre os 7 MVPs | Bloqueio real e aviso de MVP pronto, por mensagem agendada |

## 8. Recursos e capacidade
- **Capacidade:** 1 sessão de frente por vez (desde 04-Dez-2026) · PM revisa e integra.
- **Latência de decisão do dono:** não se aplica (D6: o brief do Maestro é o aceite).

## 9. Linha de base das métricas de fluxo
| Data | WIP | Vazão/semana | Idade máxima | Tempo de ciclo mediano / p85 |
|---|---|---|---|---|
| 2026-12-03 | 0 | — (projeto novo) | — | — |
