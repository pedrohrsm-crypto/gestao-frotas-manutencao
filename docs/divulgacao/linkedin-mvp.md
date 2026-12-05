# Post no LinkedIn — gestao-frotas-manutencao — MVP — 2026-12-05

> Autor do rascunho: PM do projeto · Onde fica: `docs/divulgacao/linkedin-mvp.md`
> Projeto: pessoal (portfólio) · Repositório: público · Pode publicar? sim

## Conferência antes de entregar
- [x] Todo número do texto tem fonte (tabela "Fontes" abaixo).
- [x] Nada de dado pessoal, de usuário ou de cliente, nem segredo ou URL interna; o seed é fictício (`@frota.demo`).
- [x] Projeto pessoal: não precisa de autorização de cliente.
- [x] Repositório público: o link do código pode ir no post.
- [x] Sem exagero: está escrito "MVP", e a demo é "somente leitura".
- [x] Corpo com menos de 1.300 caracteres; o gancho cabe antes do "ver mais".

## Texto (português)
Manutenção de frota por planilha e mensagens soltas: o histórico do veículo some, o orçamento é aprovado sem comparar e ninguém sabe quem mudou o quê.

Construí um MVP de gestão de frotas e manutenção para atacar essas três dores.

• 4 perfis (administrador, gestor, oficina e motorista), cada um vendo só o que lhe cabe, com a permissão conferida no servidor
• Fluxo completo: solicitação → orçamentos de várias oficinas → aprovação do gestor → execução e conclusão
• Histórico por veículo, relatórios com exportação CSV e log de auditoria com o antes e o depois
• 239 testes automatizados e 21 testes de ponta a ponta, rodando no CI a cada mudança

Stack: Next.js, TypeScript, Prisma e SQLite. O trabalho foi organizado em frentes, cada uma entregue por PR com revisão e CI verde antes do merge.

Próximo passo: login real, Postgres gerenciado e manutenção preventiva por quilometragem.

Código: https://github.com/pedrohrsm-crypto/gestao-frotas-manutencao
Demonstração (somente leitura): https://gestao-frotas-manutencao.vercel.app

#nextjs #typescript #portfolio #gestaodefrotas #desenvolvimentoweb

## Imagem sugerida
`docs/img/fluxo.gif` (o fluxo completo) ou `docs/img/manutencao-detalhe.png`. Ambos saem do app com o seed fictício, sem dado real.

## Fontes dos números
| Número no texto | Fonte | Data |
|---|---|---|
| 4 perfis | `docs/DOMINIO.md` §Permissões; `src/lib/permissoes.ts` | 2026-12-04 |
| 239 testes automatizados | `npm test` na `main` 78712db (17 arquivos), medido pelo PM; também no README, "Como rodar os testes" | 2026-12-05 |
| 21 testes de ponta a ponta | `npx playwright test --list` na `main` 78712db (6 arquivos), medido pelo PM; também no README | 2026-12-05 |
| Demonstração no ar | deploy de produção na Vercel do commit 78712db; `/entrar` 200, telas de leitura 200, escrita recusada (conferido pelo PM com Playwright) | 2026-12-05 |
| CI a cada mudança | `.github/workflows/ci.yml` (pull_request e push na main) | 2026-12-04 |
