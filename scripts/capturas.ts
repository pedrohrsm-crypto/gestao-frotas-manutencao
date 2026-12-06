/**
 * `npm run capturas`: gera as imagens e o GIF do README em `docs/img/`.
 *
 * - Playwright (Chromium) navega o app com os usuários do seed, em pt-BR e fuso de São Paulo.
 * - O GIF do fluxo (solicitar → orçar → aprovar → concluir) nasce de quadros PNG montados com o
 *   `ffmpeg` do sistema (paleta própria, 1 passo de `palettegen`/`paletteuse`).
 *
 * Pré-requisitos: Node 22, `npm ci`, `.env`, `ffmpeg` no PATH e o banco recém-criado (`npm run db:setup`),
 * porque o fluxo do GIF grava uma manutenção nova. Se o app não estiver de pé em CAPTURAS_URL
 * (padrão http://localhost:3100), o script sobe `npm run dev` por conta própria e o encerra no fim.
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect, type Page } from "@playwright/test";

const PORTA = 3100;
const URL_BASE = process.env.CAPTURAS_URL ?? `http://localhost:${PORTA}`;
const SAIDA = path.resolve(process.cwd(), "docs/img");
const T = { timeout: 30_000 };
const LARGURA = 1280;
const ALTURA = 800;
/** Esconde o indicador do servidor de desenvolvimento do Next nas imagens. */
const ESCONDER_INDICADOR = "nextjs-portal { display: none !important; }";

async function appNoAr(): Promise<boolean> {
  try {
    const resposta = await fetch(`${URL_BASE}/entrar`);
    return resposta.ok;
  } catch (erro) {
    // Conexão recusada = app fora do ar: é a resposta esperada, não um erro a esconder.
    if (erro instanceof TypeError) return false;
    throw erro;
  }
}

async function subirAppSeNecessario(): Promise<ChildProcess | null> {
  if (await appNoAr()) return null;
  const filho = spawn("npm", ["run", "dev", "--", "-p", String(PORTA)], { stdio: "ignore", detached: true });
  const limite = Date.now() + 120_000;
  while (Date.now() < limite) {
    if (await appNoAr()) return filho;
    await new Promise((r) => setTimeout(r, 1000));
  }
  encerrar(filho);
  throw new Error(`o app não respondeu em ${URL_BASE} em 120 s`);
}

function encerrar(filho: ChildProcess | null) {
  if (filho?.pid) process.kill(-filho.pid);
}

async function entrarComo(page: Page, nome: string, perfil: string) {
  await page.goto("/entrar");
  await page.getByRole("button", { name: `Entrar como ${nome} (${perfil})` }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible(T);
  await expect(page.locator(".topo__usuario-nome")).toHaveText(nome);
}

async function foto(page: Page, arquivo: string) {
  await page.waitForLoadState("networkidle");
  // O topo e a navegação são sticky: sem voltar ao topo, o preenchimento de campos deixa a rolagem no meio da imagem.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(SAIDA, arquivo), fullPage: true, style: ESCONDER_INDICADOR });
  console.log(`  ${arquivo}`);
}

async function adicionarItem(page: Page, n: number, item: string, quantidade: string, valor: string) {
  if (n > 1) await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByLabel(`Item ${n}`, { exact: true }).selectOption({ label: item });
  await page.getByLabel(`Quantidade (item ${n})`).fill(quantidade);
  if (valor) await page.getByLabel(`Valor unitário em reais (item ${n})`).fill(valor);
}

/** Telas do README no tema escuro (o tema vem de `localStorage` e do `colorScheme` do contexto). */
async function imagensEscuras(page: Page) {
  console.log("Imagens no tema escuro");
  await entrarComo(page, "Carlos Nunes", "Gestor de frota");
  await page.mouse.move(0, 0);
  await foto(page, "painel-escuro.png");
  await page.goto("/manutencoes/man-09");
  await expect(page.getByRole("heading", { name: "Linha do tempo" })).toBeVisible(T);
  await foto(page, "manutencao-detalhe-escuro.png");
  await entrarComo(page, "Ana Ribeiro", "Administrador");
  await page.goto("/auditoria");
  await expect(page.getByRole("heading", { level: 1, name: "Auditoria" })).toBeVisible(T);
  await foto(page, "auditoria-escuro.png");
}

async function imagensEstaticas(page: Page) {
  console.log("Imagens estáticas");
  await entrarComo(page, "Beatriz Lima", "Gestor de frota");
  await page.mouse.move(0, 0); // sem hover nos cartões
  await foto(page, "painel.png");

  await page.goto("/veiculos?estado=ATIVO&q=Furg");
  await expect(page.getByRole("heading", { level: 1, name: "Veículos" })).toBeVisible(T);
  await foto(page, "veiculos-filtro.png");

  // Manutenção concluída do seed (man-09): linha do tempo completa e orçamento aprovado.
  await entrarComo(page, "Carlos Nunes", "Gestor de frota");
  await page.goto("/manutencoes/man-09");
  await expect(page.getByRole("heading", { name: "Linha do tempo" })).toBeVisible(T);
  await foto(page, "manutencao-detalhe.png");

  // Orçamento: a oficina abre uma manutenção aberta a orçamento e preenche itens do catálogo.
  await entrarComo(page, "Helena Costa", "Oficina");
  await page.goto("/manutencoes/man-03");
  await expect(page.getByRole("heading", { name: "Enviar orçamento", level: 2 })).toBeVisible(T);
  await adicionarItem(page, 1, "SV-006 · Troca de suspensão", "1", "");
  await adicionarItem(page, 2, "PC-008 · Amortecedor dianteiro", "2", "420,00");
  await page.getByLabel("Prazo (dias)").fill("3");
  await foto(page, "orcamento.png");

  await entrarComo(page, "Ana Ribeiro", "Administrador");
  await page.goto("/relatorios");
  await expect(page.getByRole("heading", { level: 1, name: "Relatórios" })).toBeVisible(T);
  await foto(page, "relatorios.png");
  await page.goto("/auditoria");
  await expect(page.getByRole("heading", { level: 1, name: "Auditoria" })).toBeVisible(T);
  await foto(page, "auditoria.png");
}

/** Fluxo completo com quadros para o GIF: solicitar → orçar → aprovar → concluir. */
async function quadrosDoFluxo(page: Page, pasta: string): Promise<number> {
  console.log("Quadros do GIF");
  let n = 0;
  const quadro = async () => {
    await page.waitForLoadState("networkidle");
    // Sem botão em "Enviando...": o quadro mostra o estado final da ação, não o pendente.
    await expect(page.getByRole("button", { name: /Enviando/ })).toHaveCount(0, T);
    await page.evaluate(() => window.scrollTo(0, 0));
    n += 1;
    await page.screenshot({ path: path.join(pasta, `q${String(n).padStart(2, "0")}.png`), style: ESCONDER_INDICADOR });
  };
  const descricao = `Vibração no volante acima de 80 km/h (captura de demonstração)`;

  await entrarComo(page, "Eduardo Reis", "Motorista");
  await page.goto("/manutencoes/nova");
  await page.getByLabel("Veículo").selectOption({ label: "FRT2B03 · Furgão 2.0 (Unidade Centro)" });
  await page.getByLabel("Descreva o problema").fill(descricao);
  await page.getByLabel("Prioridade").selectOption({ label: "Alta" });
  await quadro();
  await page.getByRole("button", { name: "Enviar solicitação" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Manutenção · FRT2B03" })).toBeVisible(T);
  const endereco = page.url();
  await quadro();

  await entrarComo(page, "Beatriz Lima", "Gestor de frota");
  await page.goto(endereco);
  await page.getByRole("button", { name: "Abrir para orçamento" }).click();
  await expect(page.getByText("Em orçamento", { exact: true }).first()).toBeVisible(T);
  await quadro();

  await entrarComo(page, "Igor Pires", "Oficina");
  await page.goto(endereco);
  await adicionarItem(page, 1, "SV-006 · Troca de suspensão", "1", "350,00");
  await adicionarItem(page, 2, "PC-008 · Amortecedor dianteiro", "2", "400,00");
  await page.getByLabel("Prazo (dias)").fill("2");
  await quadro();
  await page.getByRole("button", { name: "Enviar orçamento" }).click();
  await expect(page.getByRole("heading", { name: "Seu orçamento" })).toBeVisible(T);

  await entrarComo(page, "Beatriz Lima", "Gestor de frota");
  await page.goto(endereco);
  await expect(page.getByRole("heading", { name: /Orçamentos recebidos \(1\)/ })).toBeVisible(T);
  await quadro();
  await page.getByRole("button", { name: "Aprovar orçamento de Centro Automotivo Pistão" }).click();
  await expect(page.getByText("Aprovada", { exact: true }).first()).toBeVisible(T);
  await quadro();

  await entrarComo(page, "Igor Pires", "Oficina");
  await page.goto(endereco);
  await page.getByRole("button", { name: "Iniciar execução" }).click();
  await expect(page.getByText("Em execução", { exact: true }).first()).toBeVisible(T);
  await quadro();
  const dd = page.locator("dt", { hasText: "Quilometragem do veículo" }).locator("xpath=following-sibling::dd");
  const km = Number((await dd.innerText()).replace(/\D/g, ""));
  await page.getByLabel(/Quilometragem atual do veículo/).fill(String(km + 150));
  await page.getByRole("button", { name: "Concluir manutenção" }).click();
  await expect(page.getByText("Concluída", { exact: true }).first()).toBeVisible(T);
  await quadro();
  return n;
}

function montarGif(pasta: string, destino: string) {
  // 1,6 s por quadro; paleta própria para manter o arquivo pequeno e o texto legível.
  const comum = ["-y", "-loglevel", "error", "-framerate", "0.625", "-i", path.join(pasta, "q%02d.png")];
  const paleta = path.join(pasta, "paleta.png");
  const escala = "scale=960:-1:flags=lanczos";
  execFileSync("ffmpeg", [...comum, "-vf", `${escala},palettegen=stats_mode=diff`, paleta]);
  execFileSync("ffmpeg", [
    ...comum, "-i", paleta,
    "-lavfi", `${escala}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4`,
    "-loop", "0", destino,
  ]);
  console.log(`  ${path.basename(destino)}`);
}

async function main() {
  mkdirSync(SAIDA, { recursive: true });
  const servidor = await subirAppSeNecessario();
  const pastaQuadros = mkdtempSync(path.join(tmpdir(), "quadros-"));
  const navegador = await chromium.launch({
    // O campo de data do Chromium headless só sai dd/mm/aaaa com a língua do navegador e do ambiente em pt-BR.
    args: ["--lang=pt-BR"],
    env: { ...process.env, LANG: "pt_BR.UTF-8", LANGUAGE: "pt_BR" },
  });
  try {
    const contexto = await navegador.newContext({
      baseURL: URL_BASE,
      locale: "pt-BR",
      timezoneId: "America/Sao_Paulo",
      viewport: { width: LARGURA, height: ALTURA },
      deviceScaleFactor: 1,
      colorScheme: "light",
    });
    await contexto.addInitScript(() => localStorage.setItem("tema", "claro"));
    const page = await contexto.newPage();
    await imagensEstaticas(page);
    const quadros = await quadrosDoFluxo(page, pastaQuadros);
    if (quadros < 2) throw new Error("fluxo sem quadros suficientes para o GIF");
    montarGif(pastaQuadros, path.join(SAIDA, "fluxo.gif"));

    const escuro = await navegador.newContext({
      baseURL: URL_BASE,
      locale: "pt-BR",
      timezoneId: "America/Sao_Paulo",
      viewport: { width: LARGURA, height: ALTURA },
      deviceScaleFactor: 1,
      colorScheme: "dark",
    });
    await escuro.addInitScript(() => localStorage.setItem("tema", "escuro"));
    await imagensEscuras(await escuro.newPage());
    await escuro.close();
  } finally {
    await navegador.close();
    rmSync(pastaQuadros, { recursive: true, force: true });
    encerrar(servidor);
  }
}

main().catch((erro: unknown) => {
  console.error(erro);
  process.exit(1);
});
