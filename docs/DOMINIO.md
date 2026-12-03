# Domínio — gestao-frotas-manutencao

> Fonte única do modelo para as frentes. Mudança aqui passa pelo PM.

## Entidades (Prisma, SQLite)
| Entidade | Campos principais |
|---|---|
| `Unidade` | id, nome, cidade, ativo |
| `Usuario` | id, nome, email (fictício `@frota.demo`), perfil (`ADMIN`\|`GESTOR`\|`OFICINA`\|`MOTORISTA`), unidadeId?, oficinaId? (perfil OFICINA), ativo |
| `Veiculo` | id, placa (única), modelo, marca, ano, tipo (`CARRO`\|`UTILITARIO`\|`CAMINHAO`\|`MOTO`), quilometragem, unidadeId, estado (`ATIVO`\|`EM_MANUTENCAO`\|`INATIVO`) |
| `Oficina` | id, nome, cnpj fictício, cidade, telefone fictício, ativo |
| `Peca` | id, codigo (único), nome, precoCentavos, ativo |
| `Servico` | id, codigo (único), nome, precoCentavos (mão de obra de referência), ativo |
| `Manutencao` | id, veiculoId, solicitanteId, descricao, prioridade (`BAIXA`\|`MEDIA`\|`ALTA`), estado, oficinaId? (do orçamento aprovado), orcamentoAprovadoId?, quilometragem, criadaEm, concluidaEm? |
| `Orcamento` | id, manutencaoId, oficinaId, totalCentavos, prazoDias, observacao, estado (`ENVIADO`\|`APROVADO`\|`RECUSADO`), criadoEm |
| `ItemOrcamento` | id, orcamentoId, tipo (`PECA`\|`SERVICO`), pecaId?, servicoId?, quantidade, valorUnitarioCentavos |
| `EventoManutencao` | id, manutencaoId, usuarioId, de, para, comentario, criadoEm (linha do tempo / histórico) |
| `Auditoria` | id, usuarioId, acao (`CRIAR`\|`ATUALIZAR`\|`DESATIVAR`\|`TRANSICAO`), entidade, entidadeId, antes (JSON texto), depois (JSON texto), criadoEm |

## Estados da manutenção (`src/lib/manutencao/estados.ts`)
| De | Para | Quem |
|---|---|---|
| — | `SOLICITADA` | MOTORISTA (veículo da própria unidade), GESTOR, ADMIN |
| `SOLICITADA` | `EM_ORCAMENTO` | GESTOR (abre para orçamento) |
| `EM_ORCAMENTO` | `AGUARDANDO_APROVACAO` | automático quando há ≥ 1 orçamento `ENVIADO` (OFICINA envia) |
| `AGUARDANDO_APROVACAO` | `APROVADA` | GESTOR (aprova um orçamento; os demais viram `RECUSADO`) |
| `AGUARDANDO_APROVACAO` | `REPROVADA` | GESTOR (recusa todos, com comentário obrigatório) |
| `APROVADA` | `EM_EXECUCAO` | OFICINA do orçamento aprovado (veículo passa a `EM_MANUTENCAO`) |
| `EM_EXECUCAO` | `CONCLUIDA` | OFICINA do orçamento aprovado (veículo volta a `ATIVO`, quilometragem atualizada) |
| `SOLICITADA`, `EM_ORCAMENTO`, `AGUARDANDO_APROVACAO` | `CANCELADA` | GESTOR, ADMIN, ou o solicitante enquanto `SOLICITADA` |

Toda transição grava `EventoManutencao` e `Auditoria` na mesma transação.

## Permissões (`src/lib/permissoes.ts`)
| Recurso | ADMIN | GESTOR | OFICINA | MOTORISTA |
|---|---|---|---|---|
| Unidades, usuários | CRUD | ler | — | — |
| Veículos | CRUD | CRUD na própria unidade | ler os que tem manutenção com ela | ler os da própria unidade |
| Oficinas, peças, serviços | CRUD | CRUD | ler | — |
| Manutenção | tudo | tudo na própria unidade | ver as `EM_ORCAMENTO` e as próprias; orçar; executar e concluir as aprovadas para ela | solicitar e ver as próprias |
| Relatórios e CSV | sim | sim (própria unidade) | — | — |
| Auditoria | sim | — | — | — |

## Seed de demonstração
3 unidades (fictícias), ~12 veículos, 3 oficinas, ~10 peças, ~8 serviços, 1 usuário por perfil por unidade quando couber (ADMIN único; OFICINA ligado a uma oficina), ~10 manutenções espalhadas por todos os estados, com orçamentos e eventos coerentes. Nada de nome de empresa real.
