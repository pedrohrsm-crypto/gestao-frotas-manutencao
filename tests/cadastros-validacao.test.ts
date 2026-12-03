import { describe, expect, it } from "vitest";
import { centavosParaCampo, parsePrecoCentavos, validarItemCatalogo, validarOficina, validarVeiculo } from "@/lib/cadastros/validacao";
import { VEICULO_VALIDO } from "./ajuda-cadastros";

describe("parsePrecoCentavos", () => {
  it.each([
    ["1.234,56", 123456],
    ["1234,56", 123456],
    ["1234.56", 123456],
    ["R$ 1.234,56", 123456],
    ["0", 0],
    ["0,5", 50],
    ["12", 1200],
    ["1.234", 123400],
    ["38,90", 3890],
  ])("%s → %i centavos", (texto, esperado) => {
    expect(parsePrecoCentavos(texto)).toBe(esperado);
  });

  it.each(["", "abc", "-1,00", "-5", "1,234", "1,2,3", "12,345", "1.23.4", "R$", "1e3"])("recusa %j", (texto) => {
    expect(parsePrecoCentavos(texto)).toBeNull();
  });

  it("ida e volta com o campo da tela", () => {
    expect(centavosParaCampo(123456)).toBe("1.234,56");
    expect(parsePrecoCentavos(centavosParaCampo(3890))).toBe(3890);
    expect(parsePrecoCentavos(centavosParaCampo(0))).toBe(0);
  });
});

describe("validarVeiculo", () => {
  it("aceita placa antiga e Mercosul, normaliza e converte números", () => {
    const antiga = validarVeiculo({ ...VEICULO_VALIDO, placa: "abc-1234" });
    expect(antiga.ok && antiga.valores.placa).toBe("ABC1234");
    const ok = validarVeiculo(VEICULO_VALIDO);
    expect(ok.ok && ok.valores).toMatchObject({ placa: "CAD1A23", ano: 2022, quilometragem: 1500, tipo: "CARRO" });
  });

  it("devolve erro por campo", () => {
    const r = validarVeiculo({ placa: "123", modelo: "", marca: "x", ano: "1900", tipo: "BARCO", quilometragem: "-3", unidadeId: "" }, 2026);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.campos).sort()).toEqual(["ano", "marca", "modelo", "placa", "quilometragem", "tipo", "unidadeId"]);
  });

  it("ano máximo é o ano seguinte ao atual", () => {
    expect(validarVeiculo({ ...VEICULO_VALIDO, ano: "2027" }, 2026).ok).toBe(true);
    expect(validarVeiculo({ ...VEICULO_VALIDO, ano: "2028" }, 2026).ok).toBe(false);
  });
});

describe("validarOficina e validarItemCatalogo", () => {
  it("oficina exige CNPJ e telefone no formato", () => {
    expect(validarOficina({ nome: "Oficina X", cnpj: "00.000.001/0001-01", cidade: "Vila", telefone: "(00) 4000-0001" }).ok).toBe(true);
    const r = validarOficina({ nome: "Oficina X", cnpj: "123", cidade: "Vila", telefone: "abc" });
    expect(!r.ok && Object.keys(r.campos).sort()).toEqual(["cnpj", "telefone"]);
  });

  it("item de catálogo: código em maiúsculas, preço em centavos, preço ≥ 0", () => {
    const ok = validarItemCatalogo({ codigo: "pc-100", nome: "Filtro", preco: "38,90" });
    expect(ok.ok && ok.valores).toEqual({ codigo: "PC-100", nome: "Filtro", precoCentavos: 3890 });
    expect(validarItemCatalogo({ codigo: "pc-100", nome: "Filtro", preco: "0" }).ok).toBe(true);
    const ruim = validarItemCatalogo({ codigo: "!", nome: "F", preco: "-1" });
    expect(!ruim.ok && Object.keys(ruim.campos).sort()).toEqual(["codigo", "nome", "preco"]);
  });
});
