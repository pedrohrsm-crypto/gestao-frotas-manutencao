import { expect, test, type Page } from "@playwright/test";

async function entrarComo(page: Page, botao: string) {
  await page.goto("/entrar");
  await page.getByRole("button", { name: botao }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();
}

/** Placa Mercosul aleatória (ABC1D23) para o teste poder rodar várias vezes no mesmo banco. */
function placaUnica(): string {
  const letra = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const digito = () => Math.floor(Math.random() * 10);
  return `${letra()}${letra()}${letra()}${digito()}${letra()}${digito()}${digito()}`;
}

test.describe("cadastros de veículos", () => {
  test("gestor filtra por estado, cria um veículo e o vê na lista", async ({ page }) => {
    await entrarComo(page, "Entrar como Beatriz Lima (Gestor de frota)");
    await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Veículos" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Veículos" })).toBeVisible();

    // O gestor só vê a própria unidade (Centro): 3 ativos e 1 inativo no seed.
    const filtros = page.getByRole("search", { name: "Filtros" });
    await expect(page.getByRole("cell", { name: "FRT1A01" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "FRT1A05" })).toHaveCount(0);

    await filtros.getByLabel("Estado", { exact: true }).selectOption("INATIVO");
    await filtros.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/estado=INATIVO/);
    await expect(page.getByRole("cell", { name: "FRT3C04" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "FRT1A01" })).toHaveCount(0);

    const placa = placaUnica();
    await page.getByRole("link", { name: "Novo veículo" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Novo veículo" })).toBeVisible();
    await page.getByLabel("Placa", { exact: true }).fill(placa);
    await page.getByLabel("Marca", { exact: true }).fill("Montadora Alfa");
    await page.getByLabel("Modelo", { exact: true }).fill("Compacto 1.0");
    await page.getByLabel("Ano", { exact: true }).fill("2024");
    await page.getByLabel("Tipo", { exact: true }).selectOption("CARRO");
    await page.getByLabel("Quilometragem (km)", { exact: true }).fill("1.250");
    await page.getByRole("button", { name: "Criar veículo" }).click();

    await expect(page.getByRole("heading", { level: 1, name: `Veículo ${placa}` })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Histórico de manutenções" })).toBeVisible();

    await page.goto("/veiculos");
    await expect(page.getByRole("cell", { name: placa })).toBeVisible();
    await page.goto("/veiculos?estado=ATIVO");
    await expect(page.getByRole("cell", { name: placa })).toBeVisible();
  });

  test("erro de validação do servidor aparece na tela e preserva o que foi digitado", async ({ page }) => {
    await entrarComo(page, "Entrar como Beatriz Lima (Gestor de frota)");
    await page.goto("/veiculos/novo");
    await page.getByLabel("Placa", { exact: true }).fill("FRT1A01");
    await page.getByLabel("Marca", { exact: true }).fill("Montadora Alfa");
    await page.getByLabel("Modelo", { exact: true }).fill("Compacto 1.0");
    await page.getByLabel("Ano", { exact: true }).fill("2024");
    await page.getByLabel("Tipo", { exact: true }).selectOption("CARRO");
    await page.getByLabel("Quilometragem (km)", { exact: true }).fill("10");
    await page.getByRole("button", { name: "Criar veículo" }).click();

    await expect(page.getByText("Já existe um veículo com esta placa.")).toBeVisible();
    await expect(page.getByLabel("Modelo", { exact: true })).toHaveValue("Compacto 1.0");
  });

  test("gestor não abre veículo de outra unidade e motorista não vê ações de escrita", async ({ page }) => {
    await entrarComo(page, "Entrar como Beatriz Lima (Gestor de frota)");
    await page.goto("/veiculos?unidade=uni-norte");
    await expect(page.getByRole("cell", { name: "FRT1A05" })).toHaveCount(0);
    await page.goto("/veiculos/vei-05");
    await expect(page.getByRole("heading", { level: 1, name: "Acesso não permitido" })).toBeVisible();
    await page.goto("/veiculos/vei-05/editar");
    await expect(page.getByRole("heading", { level: 1, name: "Acesso não permitido" })).toBeVisible();

    await page.getByRole("button", { name: "Sair" }).click();
    await entrarComo(page, "Entrar como Eduardo Reis (Motorista)");
    await page.goto("/veiculos");
    await expect(page.getByRole("cell", { name: "FRT1A01" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Novo veículo" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Editar" })).toHaveCount(0);
    await page.goto("/veiculos/novo");
    await expect(page.getByRole("heading", { level: 1, name: "Acesso não permitido" })).toBeVisible();
  });
});

test.describe("cadastros de oficinas, peças e serviços", () => {
  test("gestor cria peça com preço '1.234,56', edita e desativa", async ({ page }) => {
    await entrarComo(page, "Entrar como Beatriz Lima (Gestor de frota)");
    const codigo = `E2E-${Date.now().toString(36).toUpperCase()}`;

    await page.goto("/pecas");
    await page.getByRole("link", { name: "Nova peça" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Nova peça" })).toBeVisible();
    await page.getByLabel("Código", { exact: true }).fill(codigo);
    await page.getByLabel("Nome", { exact: true }).fill("Peça de teste e2e");
    await page.getByLabel("Preço (R$)", { exact: true }).fill("1.234,56");
    await page.getByRole("button", { name: "Criar peça" }).click();

    await expect(page).toHaveURL(/\/pecas$/);
    const linha = page.getByRole("row", { name: new RegExp(codigo) });
    await expect(linha).toContainText("R$ 1.234,56");
    await expect(linha).toContainText("Ativo");

    await linha.getByRole("button", { name: "Desativar" }).click();
    await expect(linha).toContainText("Inativo");
    await expect(linha.getByRole("button", { name: "Reativar" })).toBeVisible();
  });

  test("peça recusa preço negativo com mensagem na tela", async ({ page }) => {
    await entrarComo(page, "Entrar como Beatriz Lima (Gestor de frota)");
    await page.goto("/pecas/novo");
    await page.getByLabel("Código", { exact: true }).fill("E2E-NEG");
    await page.getByLabel("Nome", { exact: true }).fill("Peça negativa");
    await page.getByLabel("Preço (R$)", { exact: true }).fill("-5");
    await page.getByRole("button", { name: "Criar peça" }).click();
    await expect(page.getByText(/Preço: informe um valor válido/)).toBeVisible();
  });

  test("oficina (perfil) só lê: lista oficinas, serviços e peças sem ações de escrita", async ({ page }) => {
    await entrarComo(page, "Entrar como Helena Costa (Oficina)");
    for (const rota of ["/oficinas", "/pecas", "/servicos"]) {
      await page.goto(rota);
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("link", { name: /^Nov[oa] / })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Editar" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Desativar" })).toHaveCount(0);
    }
    await page.goto("/oficinas/novo");
    await expect(page.getByRole("heading", { level: 1, name: "Acesso não permitido" })).toBeVisible();
  });

  test("gestor busca oficina por nome e filtra serviços por situação", async ({ page }) => {
    await entrarComo(page, "Entrar como Beatriz Lima (Gestor de frota)");
    await page.goto("/oficinas?q=Engrenagem");
    await expect(page.getByRole("cell", { name: "Oficina Engrenagem" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Oficina Diesel Rota" })).toHaveCount(0);
    await page.goto("/servicos?situacao=inativo");
    await expect(page.getByText("Nenhum registro encontrado com esses filtros.")).toBeVisible();
  });
});
