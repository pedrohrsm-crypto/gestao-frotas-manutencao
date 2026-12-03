import { describe, expect, it } from "vitest";
import { centavosParaCampo, inteiroDoCampo, reaisParaCentavos } from "@/lib/manutencao/entrada";

describe("reaisParaCentavos", () => {
  it.each([
    ["47,90", 4_790],
    ["1.234,56", 123_456],
    ["50", 5_000],
    ["50,5", 5_050],
    ["47.90", 4_790],
    ["1.234", 123_400],
    ["0,05", 5],
    [" 12,00 ", 1_200],
    ["0", 0],
  ])("%s → %i centavos", (texto, centavos) => {
    expect(reaisParaCentavos(texto)).toBe(centavos);
  });

  it.each(["", "abc", "12,345", "1,2,3", "-5", "12,", ",50", "1.23.456,7", "R$ 10"])("recusa %j", (texto) => {
    expect(reaisParaCentavos(texto)).toBeNull();
  });

  it("não perde centavo por ponto flutuante (19,99 e 0,29)", () => {
    expect(reaisParaCentavos("19,99")).toBe(1_999);
    expect(reaisParaCentavos("0,29")).toBe(29);
  });

  it("recusa valor fora do inteiro seguro", () => {
    expect(reaisParaCentavos("99999999999999999999")).toBeNull();
  });
});

describe("centavosParaCampo", () => {
  it("ida e volta com reaisParaCentavos", () => {
    for (const c of [0, 5, 99, 100, 4_790, 123_456]) {
      expect(reaisParaCentavos(centavosParaCampo(c))).toBe(c);
    }
    expect(centavosParaCampo(4_790)).toBe("47,90");
    expect(centavosParaCampo(5)).toBe("0,05");
  });

  it("recusa centavos inválidos", () => {
    expect(() => centavosParaCampo(1.5)).toThrow(RangeError);
    expect(() => centavosParaCampo(-1)).toThrow(RangeError);
  });
});

describe("inteiroDoCampo", () => {
  it("lê só inteiros simples", () => {
    expect(inteiroDoCampo(" 12 ")).toBe(12);
    expect(inteiroDoCampo("1,5")).toBeNull();
    expect(inteiroDoCampo("-3")).toBeNull();
    expect(inteiroDoCampo("")).toBeNull();
  });
});
