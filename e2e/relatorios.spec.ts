import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** Os dados vêm do seed de demonstração (somente leitura aqui). */
const T = { timeout: 30_000 };

async function entrarComo(page: Page, nome: string, perfil: string) {
  await page.goto("/entrar");
  await page.getByRole("button", { name: `Entrar como ${nome} (${perfil})` }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible(T);
}

test.describe("histórico, relatórios e auditoria", () => {
  test("gestor baixa o CSV de custo por veículo da própria unidade", async ({ page }) => {
    test.setTimeout(120_000);
    await entrarComo(page, "Carlos Nunes", "Gestor de frota");
    await page.goto("/relatorios");
    await expect(page.getByRole("heading", { level: 1, name: "Relatórios" })).toBeVisible(T);
    await expect(page.getByRole("heading", { level: 2, name: "Custo por veículo" })).toBeVisible();
    // Na tela: só a unidade Norte (dois veículos com custo aprovado).
    const tabela = page.getByRole("table", { name: "Custo por veículo" });
    await expect(tabela.getByRole("cell", { name: "FRT4D07" })).toBeVisible();
    await expect(tabela.getByRole("cell", { name: "FRT4D10" })).toHaveCount(0);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Exportar CSV: Custo por veículo" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("custo-por-veiculo.csv");
    const caminho = await download.path();
    const bytes = await readFile(caminho);
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const linhas = bytes.toString("utf8").replace(/^﻿/, "").trimEnd().split("\r\n");
    expect(linhas[0]).toBe("Placa;Modelo;Unidade;Manutenções;Total aprovado (R$)");
    expect(linhas).toContain("FRT4D07;Caminhão Leve 3/4;Unidade Norte;1;1240,00");
    expect(linhas.join("\n")).not.toContain("FRT4D10");
  });

  test("motorista e oficina não acessam relatórios nem o CSV", async ({ page }) => {
    test.setTimeout(120_000);
    await entrarComo(page, "Eduardo Reis", "Motorista");
    await page.goto("/relatorios");
    await expect(page.getByRole("heading", { name: "Acesso não permitido" })).toBeVisible(T);
    const csvMotorista = await page.request.get("/relatorios/custo-por-veiculo/csv");
    expect(csvMotorista.status()).toBe(403);

    await entrarComo(page, "Helena Costa", "Oficina");
    const csvOficina = await page.request.get("/relatorios/custo-por-veiculo/csv");
    expect(csvOficina.status()).toBe(403);
    await page.goto("/auditoria");
    await expect(page.getByRole("heading", { name: "Acesso não permitido" })).toBeVisible(T);
  });

  test("administrador abre a auditoria, filtra e vê o antes e o depois de uma transição do seed", async ({ page }) => {
    test.setTimeout(120_000);
    await entrarComo(page, "Ana Ribeiro", "Administrador");
    await page.goto("/auditoria");
    await expect(page.getByRole("heading", { level: 1, name: "Auditoria" })).toBeVisible(T);

    const filtros = page.getByRole("search", { name: "Filtros da auditoria" });
    await filtros.getByLabel("Ação").selectOption("TRANSICAO");
    await filtros.getByLabel("Usuário").selectOption({ label: "Daniela Prado" });
    await filtros.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/acao=TRANSICAO/);
    const linhas = page.getByRole("row").filter({ hasText: "Transição de estado" });
    await expect(linhas.first()).toBeVisible(T);
    await expect(linhas.first()).toContainText("Daniela Prado");
    await expect(linhas.first()).toContainText("Manutencao");

    await linhas.first().getByRole("link", { name: "Ver antes e depois" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Registro de auditoria" })).toBeVisible(T);
    await expect(page.getByRole("heading", { level: 2, name: "Antes" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Depois" })).toBeVisible();
    await expect(page.locator("pre").first()).toContainText('"estado"');
    await expect(page.locator("pre").nth(1)).toContainText('"estado"');
  });

  test("histórico do veículo lista as manutenções com link para o detalhe", async ({ page }) => {
    test.setTimeout(120_000);
    await entrarComo(page, "Beatriz Lima", "Gestor de frota");
    await page.goto("/veiculos");
    await page.getByRole("link", { name: /FRT1A01/ }).click();
    const historico = page.getByRole("region", { name: "Histórico de manutenções" });
    await expect(historico).toBeVisible(T);
    await expect(historico.getByRole("listitem")).toHaveCount(2);
    await expect(historico.getByTestId("total-gasto")).toContainText("120,00");
    await historico.getByRole("link", { name: "Ver manutenção" }).first().click();
    await expect(page).toHaveURL(/\/manutencoes\/man-/);
  });
});
