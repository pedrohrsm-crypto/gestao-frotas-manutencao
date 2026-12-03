# Planejamento com as áreas — gestao-frotas-manutencao

> Procedimento PFA-01, passo 1.0 (framework, capítulo 14), na versão curta de MVP de portfólio.
> **Framework:** v2.0 · **Data:** 2026-12-03 · **Escala:** S · **Aprovado pelo dono:** dispensado (D6: o brief do Maestro de 03-Dez-2026 é o aceite)

## 0. O projeto em uma página
- **Problema e para quem:** ver `docs/GESTAO.md` §1.
- **Tipo de produto** (capítulo 11, §5): ferramenta interna (SaaS web sem cobrança).
- **Porte** (capítulo 16): curto — `docs/CRONOGRAMA.md`.
- **Primeiro marco e data:** MVP pronto em 2026-12-15 (limite 2026-12-17).
- **Fora do escopo:** ver `docs/GESTAO.md` §1.

## 1. UX/UI
- **Exige:** telas de lista com filtro (unidade, estado), formulário, detalhe com linha do tempo; navegação por perfil; legível a 360 px e a 140%.
- **Arrisca:** telas inconsistentes entre frentes → componentes base (tabela, filtro, botão, campo, selo de estado) nascem na F1.
- **Mede:** e2e percorre o fluxo; capturas no README.
- **Portão:** captura visual 360 px nas telas tocadas (template de PR).

## 2. Segurança
- **Exige:** permissão conferida no servidor em toda ação (`src/lib/permissoes.ts`); cookie de sessão simulada assinado (HMAC) com segredo de `.env`; sem segredo no git.
- **Arrisca:** perfil forjado pelo cliente → teste de integração que chama a ação com perfil errado e espera recusa.
- **Portão:** testes de permissão por perfil na F2/F3.

## 3. DevOps
- **Exige:** CI no GitHub Actions com lint, typecheck, test, build e e2e; Node 22 fixo (`.nvmrc`).
- **Arrisca:** e2e instável no CI → Playwright só com Chromium, banco de seed recriado antes da suíte.
- **Portão:** CI obrigatório verde antes do merge.

## 4. Desempenho
- **Exige:** listas paginadas ou limitadas; consultas com `select` explícito.
- **Mede:** não medido no MVP (seed pequeno). Motivo: portfólio.

## 5. Marketing
- **Exige:** README como estudo de caso (problema, decisões, arquitetura, prints, GIF, como rodar, "O que ficaria para a versão completa").
- **Fontes lidas:** `framework-aprendido/project-manager/templates/estudo-de-caso.md`, decisão vigente 11.

## 6. Suporte
- Não se aplica: MVP de portfólio, sem canal de atendimento (decisão vigente 12).

## 7. Back-end e dados
- **Exige:** Prisma + SQLite; migrations versionadas; seed determinístico; valores em centavos; auditoria na mesma transação da escrita.
- **Arrisca:** SQLite não roda gravável na Vercel → demo pública, se houver, copia o banco para `/tmp` ou fica só leitura; registrado como risco.
- **Portão:** `prisma migrate reset --force` + seed no CI antes dos testes.

## 8. Pagamentos
- Não se aplica: sem cobrança.

## 9. Privacidade e LGPD
- **Exige:** nenhum dado pessoal real; nomes, placas e e-mails do seed são fictícios (domínio `exemplo.com.br` não é usado; usar `@frota.demo`).
- **Portão:** revisão do seed no PR da F1.

## 10. Conflitos entre áreas
Nenhum.

## 11. O que sai deste plano
- [x] Riscos abertos como issues `risco`
- [x] Critério de sucesso de valor no `GESTAO.md` §1
