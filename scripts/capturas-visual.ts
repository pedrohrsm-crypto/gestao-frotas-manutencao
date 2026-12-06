/**
 * `npm run capturas:visual`: capturas de QA do sistema visual em `docs/img/qa/`.
 * Telas × tema (claro, escuro) × largura (360, 1280 px). Com o app em CAPTURAS_URL (padrão http://localhost:3100)
 * e o banco de seed (`npm run db:setup`). Não grava nada no banco: só navega e fotografa.
 * Uso: `npm run capturas:visual` (todas) ou `npm run capturas:visual -- 140` para a escala de fonte de 140%.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, expect } from "@playwright/test";

const URL_BASE = process.env.CAPTURAS_URL ?? "http://localhost:3100";
const SAIDA = path.resolve(process.cwd(), "docs/img/qa");
const LARGURAS = [360, 1280] as const;
const TEMAS = ["claro", "escuro"] as const;
const ESCONDER_INDICADOR = "nextjs-portal { display: none !important; }";
const ESCALA_FONTE = process.argv[2] === "140" ? "140" : "";

const TELAS = [
  { nome: "entrar", caminho: "/entrar", usuario: null },
  { nome: "painel", caminho: "/", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "veiculos", caminho: "/veiculos", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "veiculo-novo", caminho: "/veiculos/novo", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "veiculo-detalhe", caminho: "/veiculos", abrir: "FRT1A01", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "veiculo-editar", caminho: "/veiculos", abrir: "FRT1A01", sufixoDeCaminho: "/editar", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "oficinas", caminho: "/oficinas", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "oficina-novo", caminho: "/oficinas/novo", usuario: "Ana Ribeiro (Administrador)" },
  { nome: "pecas", caminho: "/pecas", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "servicos", caminho: "/servicos", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "manutencoes", caminho: "/manutencoes", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "manutencao-nova", caminho: "/manutencoes/nova", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "manutencao-ficha-comparacao", caminho: "/manutencoes/man-05", usuario: "Beatriz Lima (Gestor de frota)", completa: true },
  { nome: "manutencao-ficha-escolhido", caminho: "/manutencoes/man-07", usuario: "Daniela Prado (Gestor de frota)", completa: true },
  { nome: "relatorios", caminho: "/relatorios", usuario: "Beatriz Lima (Gestor de frota)" },
  { nome: "auditoria", caminho: "/auditoria", usuario: "Ana Ribeiro (Administrador)" },
  { nome: "auditoria-detalhe", caminho: "/auditoria", clicar: "Ver antes e depois", usuario: "Ana Ribeiro (Administrador)", completa: true },
] as const;

type Tela = {
  nome: string;
  caminho: string;
  usuario: string | null;
  abrir?: string;
  sufixoDeCaminho?: string;
  /** Link a clicar na tela aberta (abre o detalhe). */
  clicar?: string;
  /** Captura a página inteira, não só a primeira dobra. */
  completa?: boolean;
};

async function main() {
  mkdirSync(SAIDA, { recursive: true });
  const navegador = await chromium.launch();
  try {
    for (const tema of TEMAS) {
      for (const largura of LARGURAS) {
        const contexto = await navegador.newContext({
          baseURL: URL_BASE,
          viewport: { width: largura, height: 800 },
          deviceScaleFactor: 1,
          locale: "pt-BR",
          timezoneId: "America/Sao_Paulo",
          colorScheme: tema === "escuro" ? "dark" : "light",
        });
        await contexto.addInitScript((t) => localStorage.setItem("tema", t), tema);
        const page = await contexto.newPage();
        for (const tela of TELAS as readonly Tela[]) {
          await page.goto("/entrar");
          if (tela.usuario) {
            await page.getByRole("button", { name: `Entrar como ${tela.usuario}` }).click();
            await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible({ timeout: 30_000 });
          }
          await page.goto(tela.caminho);
          if (tela.abrir) {
            await page.getByRole("link", { name: tela.abrir }).first().click();
            await page.waitForURL(/\/veiculos\/[^/]+$/);
            if (tela.sufixoDeCaminho) await page.goto(`${new URL(page.url()).pathname}${tela.sufixoDeCaminho}`);
          }
          if (tela.clicar) {
            await page.getByRole("link", { name: tela.clicar }).first().click();
            await page.waitForURL(/\/auditoria\/[^/]+$/);
          }
          await page.addStyleTag({
            content: `${ESCONDER_INDICADOR}${ESCALA_FONTE ? " html { font-size: 140% !important; }" : ""}`,
          });
          await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
          const cabe = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
          if (!cabe) throw new Error(`${tela.nome} ${tema} ${largura}px: rolagem horizontal`);
          const sufixo = ESCALA_FONTE ? "-140" : "";
          await page.screenshot({ path: path.join(SAIDA, `${tela.nome}-${tema}-${largura}${sufixo}.png`), fullPage: tela.completa === true });
          if (tela.usuario) await page.context().clearCookies();
        }
        await contexto.close();
      }
    }
  } finally {
    await navegador.close();
  }
}

main().catch((erro: unknown) => {
  console.error(erro);
  process.exit(1);
});
