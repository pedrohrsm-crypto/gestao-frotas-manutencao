import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/**
 * Prova do README: os quatro perfis percorrem o fluxo inteiro e o rastro aparece nas três
 * telas de leitura (histórico do veículo, relatório com CSV e auditoria).
 * Os dados vêm do seed; a manutenção nasce com descrição única a cada execução.
 */
const T = { timeout: 30_000 };

async function entrarComo(page: Page, nome: string, perfil: string) {
  await page.goto("/entrar");
  await page.getByRole("button", { name: `Entrar como ${nome} (${perfil})` }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible(T);
  await expect(page.locator(".topo__usuario-nome")).toHaveText(nome);
}

test("ponta a ponta: motorista, gestor, oficina e administrador deixam rastro em histórico, relatório e auditoria", async ({ page }) => {
  test.setTimeout(240_000);
  const descricao = `Ruído na caixa de direção ao estacionar (ponta a ponta ${Date.now()})`;

  // MOTORISTA solicita.
  await entrarComo(page, "Eduardo Reis", "Motorista");
  await page.goto("/manutencoes/nova");
  await page.getByLabel("Veículo").selectOption({ label: "FRT2B03 · Furgão 2.0 (Unidade Centro)" });
  await page.getByLabel("Descreva o problema").fill(descricao);
  await page.getByLabel("Prioridade").selectOption({ label: "Média" });
  await page.getByRole("button", { name: "Enviar solicitação" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Manutenção · FRT2B03" })).toBeVisible(T);
  const endereco = page.url();

  // GESTOR abre para orçamento.
  await entrarComo(page, "Beatriz Lima", "Gestor de frota");
  await page.goto(endereco);
  await page.getByRole("button", { name: "Abrir para orçamento" }).click();
  await expect(page.getByText("Em orçamento", { exact: true }).first()).toBeVisible(T);

  // OFICINA orça (valor do catálogo para o serviço, valor próprio para a peça).
  await entrarComo(page, "Igor Pires", "Oficina");
  await page.goto(endereco);
  await page.getByLabel("Item 1", { exact: true }).selectOption({ label: "SV-006 · Troca de suspensão" });
  await page.getByLabel("Quantidade (item 1)").fill("1");
  await page.getByLabel("Valor unitário em reais (item 1)").fill("350,00");
  await page.getByLabel("Prazo (dias)").fill("2");
  await page.getByRole("button", { name: "Enviar orçamento" }).click();
  await expect(page.getByRole("heading", { name: "Seu orçamento" })).toBeVisible(T);

  // GESTOR aprova.
  await entrarComo(page, "Beatriz Lima", "Gestor de frota");
  await page.goto(endereco);
  await page.getByRole("button", { name: "Aprovar orçamento de Centro Automotivo Pistão" }).click();
  await expect(page.getByText("Aprovada", { exact: true }).first()).toBeVisible(T);

  // OFICINA executa e conclui.
  await entrarComo(page, "Igor Pires", "Oficina");
  await page.goto(endereco);
  await page.getByRole("button", { name: "Iniciar execução" }).click();
  await expect(page.getByText("Em execução", { exact: true }).first()).toBeVisible(T);
  const km = Number(
    (await page.locator("dt", { hasText: "Quilometragem do veículo" }).locator("xpath=following-sibling::dd").innerText()).replace(/\D/g, ""),
  );
  await page.getByLabel(/Quilometragem atual do veículo/).fill(String(km + 100));
  await page.getByRole("button", { name: "Concluir manutenção" }).click();
  await expect(page.getByText("Concluída", { exact: true }).first()).toBeVisible(T);

  // GESTOR: o histórico do veículo mostra a manutenção concluída.
  await entrarComo(page, "Beatriz Lima", "Gestor de frota");
  await page.goto("/veiculos");
  await page.getByRole("link", { name: /FRT2B03/ }).click();
  const historico = page.getByRole("region", { name: "Histórico de manutenções" });
  await expect(historico.getByText(descricao)).toBeVisible(T);

  // GESTOR: o CSV de custo por veículo já traz a placa com o total aprovado (centavos formatados só na borda).
  await page.goto("/relatorios");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Exportar CSV: Custo por veículo" }).click(),
  ]);
  const texto = (await readFile(await download.path())).toString("utf8");
  expect(texto).toMatch(/^FRT2B03;Furgão 2\.0;Unidade Centro;\d+;\d+,\d{2}$/m);

  // ADMINISTRADOR: a auditoria registra a última transição, feita pela oficina, com antes e depois.
  await entrarComo(page, "Ana Ribeiro", "Administrador");
  await page.goto("/auditoria");
  const filtros = page.getByRole("search", { name: "Filtros da auditoria" });
  await filtros.getByLabel("Ação").selectOption("TRANSICAO");
  await filtros.getByRole("button", { name: "Filtrar" }).click();
  const primeira = page.getByRole("row").filter({ hasText: "Transição de estado" }).first();
  await expect(primeira).toContainText("Igor Pires", T);
  await expect(primeira).toContainText("Manutencao");
  await primeira.getByRole("link", { name: "Ver antes e depois" }).click();
  await expect(page.locator("pre").first()).toContainText("EM_EXECUCAO");
  await expect(page.locator("pre").nth(1)).toContainText("CONCLUIDA");
});
