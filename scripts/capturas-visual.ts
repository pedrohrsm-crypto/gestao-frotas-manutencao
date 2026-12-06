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
] as const;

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
        for (const tela of TELAS) {
          await page.goto("/entrar");
          if (tela.usuario) {
            await page.getByRole("button", { name: `Entrar como ${tela.usuario}` }).click();
            await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible({ timeout: 30_000 });
          }
          await page.goto(tela.caminho);
          await page.addStyleTag({
            content: `${ESCONDER_INDICADOR}${ESCALA_FONTE ? " html { font-size: 140% !important; }" : ""}`,
          });
          await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
          const cabe = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
          if (!cabe) throw new Error(`${tela.nome} ${tema} ${largura}px: rolagem horizontal`);
          const sufixo = ESCALA_FONTE ? "-140" : "";
          await page.screenshot({ path: path.join(SAIDA, `${tela.nome}-${tema}-${largura}${sufixo}.png`), fullPage: false });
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
