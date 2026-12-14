# Gestão de Frotas e Manutenção

[![CI](https://github.com/pedrohrsm-crypto/gestao-frotas-manutencao/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pedrohrsm-crypto/gestao-frotas-manutencao/actions/workflows/ci.yml)

MVP de portfólio, em formato de estudo de caso: um sistema para controlar a manutenção de uma frota com várias
unidades, do pedido do motorista à conclusão na oficina, com aprovação do gestor, histórico por veículo,
relatórios com exportação CSV e log de auditoria. Todos os dados são fictícios (seed de demonstração).

![Fluxo: solicitar, orçar, aprovar e concluir](docs/img/fluxo.gif)

*Fluxo completo gravado do app: motorista solicita → gestor abre para orçamento → oficina orça → gestor aprova →
oficina executa e conclui.*

## O problema

Frotas de empresas com várias unidades costumam controlar a manutenção por planilha e mensagem. O resultado é
conhecido: o histórico do veículo se perde, o orçamento é aprovado sem comparar alternativas e ninguém sabe quem
mudou o quê. O MVP responde a essas três dores com um fluxo único e rastreável.

## O que o MVP faz

Quatro perfis, cada um vendo e fazendo só o que lhe cabe (a matriz mora em `src/lib/permissoes.ts`):

| Perfil | O que faz |
|---|---|
| **Administrador** | Tudo: cadastros, manutenções de todas as unidades, relatórios e auditoria. |
| **Gestor de frota** | Cadastros e manutenções da própria unidade; abre solicitações para orçamento, compara e aprova (ou reprova); relatórios e CSV da unidade. |
| **Oficina** | Vê as manutenções abertas a orçamento e as próprias; envia orçamento (só vê o seu); executa e conclui as que foram aprovadas para ela. |
| **Motorista** | Solicita manutenção dos veículos da própria unidade e acompanha as suas. |

O fluxo da manutenção é uma máquina de estados:

```mermaid
stateDiagram-v2
    [*] --> SOLICITADA
    SOLICITADA --> EM_ORCAMENTO: gestor abre para orçamento
    EM_ORCAMENTO --> AGUARDANDO_APROVACAO: oficina envia orçamento
    AGUARDANDO_APROVACAO --> APROVADA: gestor aprova um orçamento
    AGUARDANDO_APROVACAO --> REPROVADA: gestor recusa todos
    APROVADA --> EM_EXECUCAO: oficina inicia
    EM_EXECUCAO --> CONCLUIDA: oficina conclui
    SOLICITADA --> CANCELADA
    EM_ORCAMENTO --> CANCELADA
    AGUARDANDO_APROVACAO --> CANCELADA
```

Além do fluxo: cadastros de unidades, veículos, oficinas, peças e serviços (com filtro por unidade e estado),
histórico de manutenções por veículo, relatórios com CSV e auditoria com o antes e o depois de cada escrita.
O detalhe do domínio está em [`docs/DOMINIO.md`](docs/DOMINIO.md).

## Telas

| | |
|---|---|
| ![Painel](docs/img/painel.png) **Painel** do gestor, com as áreas do perfil. | ![Veículos com filtro](docs/img/veiculos-filtro.png) **Veículos** com busca e filtro por unidade e estado. |
| ![Detalhe da manutenção](docs/img/manutencao-detalhe.png) **Manutenção** concluída: orçamento aprovado e linha do tempo. | ![Orçamento](docs/img/orcamento.png) **Orçamento** da oficina, com itens do catálogo e total em tempo real. |
| ![Relatórios](docs/img/relatorios.png) **Relatórios** com exportação CSV. | ![Auditoria](docs/img/auditoria.png) **Auditoria** com filtros e acesso ao antes e depois. |

Tema escuro (o app segue a preferência do sistema e tem um botão para alternar):

| | | |
|---|---|---|
| ![Painel no tema escuro](docs/img/painel-escuro.png) **Painel** em escuro. | ![Manutenção no tema escuro](docs/img/manutencao-detalhe-escuro.png) **Manutenção** concluída em escuro. | ![Auditoria no tema escuro](docs/img/auditoria-escuro.png) **Auditoria** em escuro. |

As imagens e o GIF são gerados do app real por `npm run capturas` (ver [Capturas](#capturas)).

## Demonstração

**Acesse:** [gestao-frotas-manutencao.vercel.app](https://gestao-frotas-manutencao.vercel.app) <!-- link-demo -->

A demonstração publicada é **somente leitura**: abre com os dados fictícios do seed, deixa escolher o perfil em "entrar como" e navegar por todas as telas, mas recusa qualquer escrita no servidor com a mensagem "Esta é uma demonstração somente leitura." Nada é gravado, e o banco volta ao seed a cada instância. Para testar o fluxo completo (criar, orçar, aprovar), rode o projeto localmente (próxima seção).

O modo é ligado por `DEMO_SOMENTE_LEITURA=1`; o passo a passo de publicação está em [`docs/DEMO.md`](docs/DEMO.md).

## Como rodar

Pré-requisito: **Node 22** (`.nvmrc`). Não há banco online nem conta externa: o banco é um arquivo SQLite local.

```bash
npm ci
cp .env.example .env     # o segredo de exemplo serve para a sua máquina
npm run db:setup         # recria o banco local, aplica as migrations e roda o seed
npm run dev              # http://localhost:3000
```

Não existe login real: a tela inicial pede **"entrar como"** um dos usuários do seed (cookie assinado com o
segredo local do `.env`). Os e-mails são fictícios (`@frota.demo`).

| Perfil | Usuários de demonstração |
|---|---|
| Administrador | Ana Ribeiro |
| Gestor de frota | Beatriz Lima (Centro), Carlos Nunes (Norte), Daniela Prado (Sul) |
| Motorista | Eduardo Reis (Centro), Fernanda Alves (Norte), Gilberto Melo (Sul) |
| Oficina | Helena Costa (Oficina Engrenagem), Igor Pires (Centro Automotivo Pistão), Joana Teles (Oficina Diesel Rota) |

Roteiro de 5 minutos: entre como **Eduardo Reis** e solicite uma manutenção; como **Beatriz Lima**, abra para
orçamento; como **Helena Costa** e **Igor Pires**, envie orçamentos; volte como **Beatriz** e aprove um; como o
Igor, inicie e conclua; por fim, como **Ana Ribeiro**, veja a auditoria.

## Como rodar os testes

```bash
npm run lint        # exige saída vazia
npm run typecheck
npm test            # Vitest: unidade e integração com banco SQLite de teste
npm run build
npm run e2e         # Playwright: sobe o app com o banco de seed
```

Números medidos em 2026-12-06, na `main` no commit `cabba48` (`npm test` e `npx playwright test --list`), com Node 22.23.5:

- `npm test`: **265 testes aprovados em 20 arquivos**.
- `npx playwright test --list`: **21 testes em 6 arquivos**, incluindo `e2e/ponta-a-ponta.spec.ts`, que percorre o
  fluxo com os quatro perfis e confere o rastro no histórico do veículo, no CSV e na auditoria, e `e2e/demo.spec.ts`,
  que confere o modo demonstração.

O CI (GitHub Actions) roda lint, typecheck, testes, build e e2e em cada PR e na `main`.

## Capturas

```bash
npm run db:setup     # o fluxo do GIF grava uma manutenção nova: parta de um banco recém-criado
npm run capturas     # regenera docs/img/*.png (claro e escuro) e docs/img/fluxo.gif
```

O script (`scripts/capturas.ts`) usa o Playwright (Chromium, `locale: pt-BR`, fuso de São Paulo) para navegar o
app com os usuários do seed e salvar as imagens; sobe o `npm run dev` sozinho (porta 3100, ou a de `CAPTURAS_URL`) se ele não estiver no ar. O GIF é
montado a partir de quadros PNG pelo **ffmpeg** do sistema (paleta própria), que precisa estar no `PATH`.
As imagens de `docs/img/qa/` são as capturas de verificação visual de cada frente (360 px e escala de 140%).

## Arquitetura

```mermaid
flowchart LR
    U[Navegador] -->|"cookie assinado (sessão simulada)"| N["Next.js 16 · App Router"]
    N --> A["Ações de servidor"]
    A --> P["permissoes.ts<br/>(matriz de perfis)"]
    A --> E["manutencao/estados.ts<br/>(máquina de estados pura)"]
    A --> T["Transação Prisma"]
    T --> D[("SQLite local")]
    T --> AU["auditoria.ts<br/>(mesma transação)"]
    N --> R["Consultas e relatórios"] --> D
    R --> C["csv.ts<br/>(CSV pt-BR)"]
```

## Competências

**Principais:** Next.js · TypeScript · Prisma ORM · Controle de acesso baseado em papéis (RBAC) · Testes de integração

**Também usadas:** Máquinas de estado · Auditoria de dados · SQLite · Playwright · Design responsivo

## Decisões técnicas

- **Next.js 16 + Prisma + SQLite local.** O objetivo é que quem abre o repositório rode tudo com poucos comandos,
  sem conta nem banco online. O SQLite vive em `prisma/dev.db` (fora do git) e o esquema é versionado em
  migrations; o seed cria 3 unidades, 12 veículos, 11 manutenções em todos os estados e 8 orçamentos.
- **Sessão simulada.** O usuário escolhe "entrar como" alguém do seed; o cookie é assinado por HMAC com um segredo
  local. Sem login real, sem senha e sem dado pessoal; o servidor valida o cookie a cada requisição e recusa o
  adulterado.
- **Máquina de estados pura.** As transições da manutenção (quem pode, de qual estado para qual) moram em
  `src/lib/manutencao/estados.ts`, uma função pura e testada; telas e ações só a consultam.
- **Permissões em um lugar só.** A matriz de perfis está em `src/lib/permissoes.ts` e é conferida **no servidor**
  em toda ação, não apenas escondendo botão. O e2e prova que a oficina não vê o orçamento da concorrente e que o
  motorista recebe 404/403 fora do seu escopo.
- **Auditoria na mesma transação.** Toda escrita de domínio grava `Auditoria` (antes e depois) pelo helper
  `src/lib/auditoria.ts`, dentro da mesma transação: ou as duas coisas acontecem, ou nenhuma.
- **Dinheiro em centavos inteiros.** Nenhum cálculo com ponto flutuante; a formatação em reais acontece só na
  borda (`src/lib/formato.ts`) e o total do orçamento vem de um único cálculo (`src/lib/manutencao/totais.ts`).
- **CSV com proteção contra injeção de fórmula.** BOM UTF-8, separador `;` e células de texto iniciadas por `=`,
  `+`, `-` ou `@` recebem um apóstrofo, para que o Excel não as execute.
- **Erros tipados, sem silêncio.** Ações de servidor devolvem erro tipado para a tela; `catch` vazio é proibido
  por lint e toda escrita confere o registro afetado.
- **Tema escuro por tokens.** Toda cor vem de variáveis CSS em `src/app/globals.css`, com um par claro e escuro; o tema segue a preferência do sistema, pode ser alternado na interface e tem contraste AA conferido por teste automatizado.
- **Processo.** Cada frente de trabalho vai em branch própria, com PR, CI verde e revisão antes do **merge commit**
  na `main` (sem squash nem rebase), o que preserva o histórico de cada entrega.

## O que ficaria para a versão completa

- Login real e SSO.
- Postgres gerenciado em vez de SQLite local.
- Multi-inquilino (várias empresas no mesmo sistema).
- Anexos e fotos nas solicitações e nos orçamentos.
- Notificações (e-mail e push) a cada mudança de estado.
- Manutenção preventiva por quilometragem ou data.
- Estoque de peças.
- Integração com telemetria (quilometragem e alertas automáticos).
- App do motorista.
- Painel com gráficos.

## Gestão do projeto

Kanban, métricas e decisões em [`docs/GESTAO.md`](docs/GESTAO.md); quadro em
[`docs/gestao/BOARD.md`](docs/gestao/BOARD.md).
