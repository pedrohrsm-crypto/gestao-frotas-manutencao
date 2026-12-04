import { expect, test } from "@playwright/test";

// Servidor em modo demonstração (DEMO_SOMENTE_LEITURA=1), configurado em playwright.config.ts.
test.describe("modo demonstração (somente leitura)", () => {
  test("gestor vê a faixa e as listas, mas não consegue criar nada", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar como Beatriz Lima (Gestor de frota)" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Demonstração — somente leitura" })).toBeVisible();

    await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Veículos" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Veículos" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "FRT1A01" })).toBeVisible();

    await page.getByRole("link", { name: "Novo veículo" }).click();
    await page.getByLabel("Placa", { exact: true }).fill("DEM1A23");
    await page.getByLabel("Marca", { exact: true }).fill("Montadora Alfa");
    await page.getByLabel("Modelo", { exact: true }).fill("Compacto 1.0");
    await page.getByLabel("Ano", { exact: true }).fill("2024");
    await page.getByLabel("Tipo", { exact: true }).selectOption("CARRO");
    await page.getByLabel("Quilometragem (km)", { exact: true }).fill("100");
    await page.getByRole("button", { name: "Criar veículo" }).click();

    await expect(page.getByText("Esta é uma demonstração somente leitura.")).toBeVisible();
    await expect(page).toHaveURL(/\/veiculos\/novo/);

    await page.goto("/veiculos");
    await expect(page.getByRole("cell", { name: "DEM1A23" })).toHaveCount(0);
  });

  test("a faixa cabe em 360 px sem rolagem horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar como Beatriz Lima (Gestor de frota)" }).click();
    const faixa = page.locator(".faixa-demo");
    await expect(faixa).toBeVisible();
    const cabe = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    expect(cabe).toBe(true);
  });
});
