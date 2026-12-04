# Gestão de Frotas e Manutenção — instruções para sessões de IA

Framework: v2.0 (https://github.com/pedrohrsm-crypto/framework-aprendido)

MVP de portfólio, genérico. Nunca use nome, marca, logo ou textos de cliente real, nem cite plataformas de freelance.
Nenhuma página imita marca real. Os dados do seed são fictícios.

## Idioma
- Português do Brasil em código de domínio, commits, documentos e interface. Nunca variantes europeias ("registrado", não "registado"; "arquivo", não "ficheiro").
- Tratar o dono do produto por: Pedro.

## Stack e versões
- Framework: Next.js 16 (App Router) com TypeScript estrito — **leia a doc instalada** (`node_modules/next/dist/docs` ou o `README` do pacote) antes de usar API nova. A memória e o brief não são fonte.
- Node: 22 — a mesma versão na bancada e no CI (`.nvmrc`).
- Banco: **SQLite local** por Prisma (`prisma/schema.prisma`, arquivo `prisma/dev.db`, fora do git), com seed de demonstração (`npm run db:seed`). Sem banco online (decisão D4 do Pedro).
- Auth: **sessão simulada** — o usuário escolhe "entrar como" um dos usuários do seed (cookie assinado com segredo local de `.env`). Sem login real e sem dado pessoal.
- Testes: Vitest (unidade e integração com banco SQLite de teste) e Playwright (e2e).
- Hospedagem: nenhuma obrigatória. Deploy de demonstração só na Vercel gratuita, se a conta do Pedro já estiver conectada (D4).
- Adaptador externo, se houver, tem modo simulado que roda sem chave. Segredos só em `.env` (fora do git); `.env.example` documenta.

## Domínio (resumo; detalhe em `docs/DOMINIO.md`)
- **Perfis:** `ADMIN`, `GESTOR`, `OFICINA`, `MOTORISTA`. A matriz de permissões mora em um lugar só: `src/lib/permissoes.ts`.
- **Cadastros:** unidades, veículos, oficinas, peças e serviços, com filtro por unidade e estado (ativo/inativo).
- **Fluxo de manutenção** (máquina de estados em `src/lib/manutencao/estados.ts`, função pura e testada):
  `SOLICITADA → EM_ORCAMENTO → AGUARDANDO_APROVACAO → APROVADA → EM_EXECUCAO → CONCLUIDA`, com `REPROVADA` e `CANCELADA`.
- **Histórico por veículo**, **relatórios com exportação CSV** e **log de auditoria** (toda escrita grava `Auditoria` pelo helper `src/lib/auditoria.ts`; nunca escrever auditoria à mão em outro lugar).

## Papéis de trabalho (seção 18 do framework; hierarquia de contexto: Maestro → PM → agentes e analistas → subagentes)
- **PM** (uma sessão por projeto): lidera a equipe do projeto. Abre e fecha a sprint semanal; delega frentes com brief; revisa as entregas pelo `pm-revisor`, que só revisa e devolve; **integra**: merge em `main` por **merge commit** (nunca squash, rebase nem `--force`), depois do CI verde e do veredito `aprovar`. Só o PM toca `main`.
- **Agentes de área** (sessões de frente): cada um só na própria branch `front/NOME-DA-FRENTE`; entrega PR com os portões rodados. Nunca faz merge nem deploy. Acompanha o próprio PR até o verde.
- **Subagentes**: recebem uma tarefa fechada, trabalham somente em leitura salvo ordem escrita e devolvem no formato pedido.
- **Maestro** (fora do projeto): recebe só bloqueio real e o aviso de MVP pronto.
- O Pedro valida só o trabalho final (D6): ninguém pede aprovação intermediária a ele. Um escritor por branch.

## Portões (rodar separados, nunca com `| tail`)
1. `npm run lint` → exit 0 **e** saída vazia
2. `npm run typecheck` → 0
3. `npm test` → verde; teste novo precisa ter sido visto falhar
4. `npm run e2e` → suíte inteira (Playwright, sobe o app com banco de seed)
5. `npm run build` → 0
6. Visual: tema claro × escala de 140% × 360 px nas telas tocadas

## Regras inegociáveis
- Nunca descartar erro: `catch` vazio é proibido; ação de servidor devolve erro tipado para a tela.
- Toda escrita confere o resultado (registro afetado existe; `update` em id inexistente vira erro, não silêncio).
- Toda ação de servidor confere o perfil por `src/lib/permissoes.ts` **no servidor**, não só escondendo botão.
- Toda escrita de domínio grava auditoria pelo helper, na mesma transação.
- Uma regra de negócio mora em um lugar só (estados da manutenção, permissões, cálculo de totais).
- Valores em dinheiro em **centavos inteiros**; formatação só na borda (`src/lib/formato.ts`).
- Toda cor vem de token (variáveis CSS em `src/app/globals.css`); tamanhos em `rem`.
- Mudança de schema: migration Prisma versionada (`prisma/migrations/`) e seed atualizado no mesmo PR.
- Na **segunda** ocorrência de um bug, criar primitivo, guarda ou lint (procedimento PFA-01, 2.3).
- Todo número citado vem de um comando rodado, com data e SHA.
- `npm ci`, nunca `npm install` (exceto para adicionar dependência, com o lockfile no PR).
- Commit no formato `tipo(frente): texto (#issue)`. Commit só por caminho: nunca `git add -A`, `git add .` nem `git commit -a`.
- Nada entra na `main` sem PR, sem os checks verdes e sem o veredito `aprovar` do `pm-revisor`.
- Nunca pôr identificador de modelo, dado pessoal ou segredo em arquivo, commit, PR ou README. **Exceção:** as linhas de atribuição que o sistema indica nos commits (`Co-Authored-By: …` e `Claude-Session: …`) e no corpo do PR são permitidas (decisão do Maestro dos MVPs, 03-Dez-2026, conforme o brief do programa). Continua proibido o identificador de modelo em código, README, docs, título de PR e texto livre. Não se reescreve histórico por causa desses rodapés.

## Método (seção 18 §8 do framework)
- Toda saída termina com "Não medido" e "Para o framework", cada lição com a prova (até 5 lições na sessão de frente).
- Subagentes pré-carregam o cartão `metodo-cartao` (`.claude/skills/metodo-cartao/`).

## Gestão (Kanban — seção 09 do framework; detalhe em `docs/GESTAO.md`)
- Quadro: `docs/gestao/BOARD.md` (o GitHub Projects exige GraphQL, indisponível nas sessões) + issues com labels.
- WIP de execução deste MVP: **1 frente por vez** (D5 aplicada pelo Maestro em 04-Dez-2026, depois de os 7 MVPs estourarem o limite de 5 h; antes eram 2).
- Riscos e decisões são issues (`risco`, `decisao`).
- Relatórios de sprint em `docs/gestao/sprints/AAAA-Sss.md`.

## Fim de trabalho
Toda sessão termina com o bloco `=== FIM DE TRABALHO ===` e a linha `Sessão:` (do `get_session`, quando disponível).

## Desvios deste framework (motivo obrigatório)
- Quem integra é o PM, por merge commit (D3 do Pedro, 03-Dez-2026), e não o Pedro.
- Aceites intermediários do Pedro dispensados: o brief do Maestro de 03-Dez-2026 vale como aceite (D6).
- Board e relatórios ficam no próprio repositório, não no `framework-aprendido` (o PM deste MVP não escreve no framework).
- Sem Notion, sem RLS/Supabase: o checklist de migration do 05 §3 vale adaptado para Prisma + SQLite.
- Sem rodada de analistas (MVP de portfólio de até 2 semanas; a skill `analise` não foi instalada).
