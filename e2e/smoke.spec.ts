import { expect, test } from "@playwright/test";

test.describe("sessão simulada e navegação por perfil", () => {
  test("sem sessão, o painel redireciona para /entrar", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByRole("heading", { name: "Gestor de frota" })).toBeVisible();
  });

  test("entra como gestor e vê o painel com a navegação do perfil", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar como Beatriz Lima (Gestor de frota)" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();
    await expect(page.getByText("Beatriz Lima", { exact: true })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    for (const item of ["Painel", "Veículos", "Oficinas", "Peças", "Serviços", "Manutenções", "Relatórios"]) {
      await expect(nav.getByRole("link", { name: item, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Auditoria" })).toHaveCount(0);

    await nav.getByRole("link", { name: "Veículos" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Veículos" })).toBeVisible();
  });

  test("motorista não vê auditoria e é barrado no servidor ao abrir a rota direto", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar como Eduardo Reis (Motorista)" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(nav.getByRole("link")).toHaveText(["Painel", "Veículos", "Manutenções"]);

    await page.goto("/auditoria");
    await expect(page.getByRole("heading", { level: 1, name: "Acesso não permitido" })).toBeVisible();
  });

  test("cookie adulterado é recusado e volta para /entrar", async ({ page, context, baseURL }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar como Eduardo Reis (Motorista)" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();

    const cookie = (await context.cookies()).find((c) => c.name === "frota_sessao");
    expect(cookie).toBeDefined();
    const assinatura = cookie!.value.split(".").at(-1);
    await context.addCookies([{ ...cookie!, value: `usr-admin.${assinatura}` }]);

    await page.goto(`${baseURL}/auditoria`);
    await expect(page).toHaveURL(/\/entrar$/);
  });

  test("trocar de perfil e sair", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar como Ana Ribeiro (Administrador)" }).click();
    await expect(page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Auditoria" })).toBeVisible();

    await page.getByRole("link", { name: "Trocar de perfil" }).click();
    await page.getByRole("button", { name: "Entrar como Helena Costa (Oficina)" }).click();
    await expect(page.getByText("Helena Costa", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/entrar$/);
  });
});
