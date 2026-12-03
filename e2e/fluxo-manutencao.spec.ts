import { expect, test, type Page } from "@playwright/test";

/** Os dados vêm do seed de demonstração; cada execução cria a própria manutenção (descrição única). */
const T = { timeout: 30_000 };

async function entrarComo(page: Page, nome: string, perfil: string) {
  await page.goto("/entrar");
  await page.getByRole("button", { name: `Entrar como ${nome} (${perfil})` }).click();
  // Só vale como "entrou" quando o painel abre (o nome também aparece na própria tela /entrar).
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible(T);
  await expect(page.locator(".topo__usuario-nome")).toHaveText(nome);
}

function valorDaDescricao(page: Page, rotulo: string) {
  return page.locator("dt", { hasText: rotulo }).locator("xpath=following-sibling::dd");
}

async function adicionarItem(page: Page, n: number, item: string, quantidade: string, valor: string) {
  if (n > 1) await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByLabel(`Item ${n}`, { exact: true }).selectOption({ label: item });
  await page.getByLabel(`Quantidade (item ${n})`).fill(quantidade);
  // Sem valor informado, fica o pré-preenchido do catálogo.
  if (valor) await page.getByLabel(`Valor unitário em reais (item ${n})`).fill(valor);
}

test.describe("fluxo de manutenção de ponta a ponta", () => {
  test("motorista solicita → gestor abre → duas oficinas orçam → gestor aprova → oficina executa e conclui", async ({ page }) => {
    test.setTimeout(240_000);
    const descricao = `Vibração no volante acima de 80 km/h (e2e ${Date.now()})`;

    // 1. Motorista solicita.
    await entrarComo(page, "Eduardo Reis", "Motorista");
    await page.goto("/manutencoes");
    await page.getByRole("link", { name: "Nova solicitação" }).click();
    await page.getByLabel("Veículo").selectOption({ label: "FRT2B03 · Furgão 2.0 (Unidade Centro)" });
    await page.getByLabel("Descreva o problema").fill(descricao);
    await page.getByLabel("Prioridade").selectOption({ label: "Alta" });
    await page.getByRole("button", { name: "Enviar solicitação" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Manutenção · FRT2B03" })).toBeVisible(T);
    const endereco = page.url();
    await expect(page.getByText("Solicitada", { exact: true }).first()).toBeVisible();
    // O motorista só pode cancelar a própria solicitação e não vê orçamentos.
    await expect(page.getByRole("heading", { name: "Cancelar solicitação" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Orçamentos recebidos/ })).toHaveCount(0);

    // 2. Gestor da unidade abre para orçamento.
    await entrarComo(page, "Beatriz Lima", "Gestor de frota");
    await page.goto("/manutencoes");
    await expect(page.getByRole("row", { name: new RegExp(descricao.replace(/[()]/g, "\\$&")) })).toBeVisible(T);
    await page.goto(endereco);
    await page.getByRole("button", { name: "Abrir para orçamento" }).click();
    await expect(page.getByText("Em orçamento", { exact: true }).first()).toBeVisible(T);
    await expect(page.getByRole("heading", { name: /Orçamentos recebidos \(0\)/ })).toBeVisible();

    // 3. Primeira oficina (Engrenagem) orça: valor pré-preenchido do catálogo, editável; total prévio.
    await entrarComo(page, "Helena Costa", "Oficina");
    await page.goto(endereco);
    await expect(page.getByRole("heading", { name: "Enviar orçamento", level: 2 })).toBeVisible(T);
    await adicionarItem(page, 1, "SV-006 · Troca de suspensão", "1", "");
    await expect(page.getByLabel("Valor unitário em reais (item 1)")).toHaveValue("400,00");
    await adicionarItem(page, 2, "PC-008 · Amortecedor dianteiro", "2", "420,00");
    await expect(page.getByText(/Total \(prévia\):\s*R\$\s*1\.240,00/)).toBeVisible();
    await page.getByLabel("Prazo (dias)").fill("3");
    await page.getByRole("button", { name: "Enviar orçamento" }).click();
    await expect(page.getByRole("heading", { name: "Seu orçamento" })).toBeVisible(T);
    await expect(page.getByRole("heading", { name: "Enviar orçamento", level: 2 })).toHaveCount(0);

    // 4. Segunda oficina (Pistão) não vê o orçamento da concorrente e orça mais barato.
    await entrarComo(page, "Igor Pires", "Oficina");
    await page.goto(endereco);
    await expect(page.getByText("Sua oficina ainda não enviou orçamento.")).toBeVisible(T);
    await expect(page.getByText("Oficina Engrenagem")).toHaveCount(0);
    await expect(page.getByText("Helena Costa")).toHaveCount(0);
    await expect(page.getByText(/R\$\s*1\.240,00/)).toHaveCount(0);
    await adicionarItem(page, 1, "SV-006 · Troca de suspensão", "1", "350,00");
    await adicionarItem(page, 2, "PC-008 · Amortecedor dianteiro", "2", "400,00");
    await page.getByLabel("Prazo (dias)").fill("2");
    await page.getByRole("button", { name: "Enviar orçamento" }).click();
    await expect(page.getByRole("heading", { name: "Seu orçamento" })).toBeVisible(T);
    await expect(page.getByRole("article", { name: "Orçamento de Centro Automotivo Pistão" })).toContainText("R$");
    await expect(page.getByRole("article")).toHaveCount(1);

    // 5. Gestor vê os dois e aprova o do Pistão; o outro vira "Recusado".
    await entrarComo(page, "Beatriz Lima", "Gestor de frota");
    await page.goto(endereco);
    await expect(page.getByRole("heading", { name: /Orçamentos recebidos \(2\)/ })).toBeVisible(T);
    await page.getByRole("button", { name: "Aprovar orçamento de Centro Automotivo Pistão" }).click();
    await expect(valorDaDescricao(page, "Oficina responsável")).toHaveText("Centro Automotivo Pistão", T);
    await expect(page.getByRole("article", { name: "Orçamento de Oficina Engrenagem" }).getByText("Recusado", { exact: true })).toBeVisible();
    await expect(page.getByRole("article", { name: "Orçamento de Centro Automotivo Pistão" }).getByText("Aprovado", { exact: true })).toBeVisible();

    // 6. A oficina derrotada não executa; a aprovada inicia.
    await entrarComo(page, "Helena Costa", "Oficina");
    await page.goto(endereco);
    await expect(page.getByRole("heading", { name: "Seu orçamento" })).toBeVisible(T);
    await expect(page.getByRole("button", { name: "Iniciar execução" })).toHaveCount(0);
    await entrarComo(page, "Igor Pires", "Oficina");
    await page.goto(endereco);
    await page.getByRole("button", { name: "Iniciar execução" }).click();
    await expect(page.getByText("Em execução", { exact: true }).first()).toBeVisible(T);

    // 7. Conclusão com a quilometragem (≥ a atual).
    const textoKm = (await valorDaDescricao(page, "Quilometragem do veículo").innerText()).replace(/\D/g, "");
    await page.getByLabel(/Quilometragem atual do veículo/).fill(String(Number(textoKm) + 150));
    await page.getByRole("button", { name: "Concluir manutenção" }).click();
    await expect(page.getByText("Concluída", { exact: true }).first()).toBeVisible(T);

    // 8. Linha do tempo completa para o gestor.
    await entrarComo(page, "Beatriz Lima", "Gestor de frota");
    await page.goto(endereco);
    await expect(page.getByText("Concluída", { exact: true }).first()).toBeVisible(T);
    const linhaDoTempo = page.getByRole("heading", { name: "Linha do tempo" }).locator("xpath=following-sibling::ol[1]");
    await expect(linhaDoTempo.getByRole("listitem")).toHaveCount(7);
  });

  test("o servidor barra o que o perfil não vê: motorista alheio e oficina fora do escopo", async ({ page }) => {
    test.setTimeout(120_000);
    // Motorista do Centro abre a solicitação da Unidade Norte pelo endereço: não encontrada.
    await entrarComo(page, "Eduardo Reis", "Motorista");
    const resposta = await page.goto("/manutencoes/man-02");
    expect(resposta?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Manutenção não encontrada" })).toBeVisible(T);

    // Oficina vê as abertas a orçamento e as próprias; não vê solicitada nem a execução de outra oficina.
    await entrarComo(page, "Helena Costa", "Oficina");
    await page.goto("/manutencoes");
    await expect(page.getByText("Luz da bateria acesa no painel")).toBeVisible(T);
    await expect(page.getByText("Barulho ao frear em baixa velocidade.")).toHaveCount(0);
    await expect(page.getByText("Freio traseiro com folga")).toHaveCount(0);
    expect((await page.goto("/manutencoes/man-07"))?.status()).toBe(404);
    // A oficina vê o detalhe da concorrente aberta, mas só o próprio orçamento.
    await page.goto("/manutencoes/man-05");
    await expect(page.getByRole("article", { name: "Orçamento de Oficina Engrenagem" })).toBeVisible(T);
    await expect(page.getByRole("article", { name: /Pistão/ })).toHaveCount(0);

    // Filtros da lista: por estado e prioridade.
    await entrarComo(page, "Ana Ribeiro", "Administrador");
    await page.goto("/manutencoes?estado=CONCLUIDA&prioridade=ALTA");
    await expect(page.getByText("Amortecedores dianteiros vazando.")).toBeVisible(T);
    await expect(page.getByText("Alinhamento e balanceamento após troca de pneus.")).toHaveCount(0);
  });
});
