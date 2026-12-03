import { describe, expect, it } from "vitest";
import { data, dataHora, moeda, normalizarPlaca, placa, placaValida, quilometragem } from "@/lib/formato";

const NBSP = " ";

describe("moeda", () => {
  it("formata centavos em reais no padrão pt-BR", () => {
    expect(moeda(123_456)).toBe(`R$${NBSP}1.234,56`);
    expect(moeda(5)).toBe(`R$${NBSP}0,05`);
    expect(moeda(0)).toBe(`R$${NBSP}0,00`);
    expect(moeda(100_000_000)).toBe(`R$${NBSP}1.000.000,00`);
  });

  it("recusa valor que não é centavo inteiro", () => {
    expect(() => moeda(12.5)).toThrow(TypeError);
    expect(() => moeda(Number.NaN)).toThrow(TypeError);
  });
});

describe("data", () => {
  it("usa o fuso de Brasília", () => {
    // 02:30 UTC do dia 4 ainda é dia 3 em Brasília (UTC-3).
    expect(data(new Date("2026-12-04T02:30:00Z"))).toBe("03/12/2026");
    expect(dataHora(new Date("2026-12-03T17:05:00Z"))).toBe("03/12/2026, 14:05");
  });

  it("recusa data inválida", () => {
    expect(() => data(new Date("não é data"))).toThrow(TypeError);
  });
});

describe("placa", () => {
  it("normaliza e formata os dois padrões", () => {
    expect(normalizarPlaca(" abc-1234 ")).toBe("ABC1234");
    expect(placa("abc1234")).toBe("ABC-1234");
    expect(placa("frt1a01")).toBe("FRT1A01");
  });

  it("valida e recusa placa fora do padrão", () => {
    expect(placaValida("ABC1D23")).toBe(true);
    expect(placaValida("AB12345")).toBe(false);
    expect(() => placa("1234ABC")).toThrow(TypeError);
  });
});

describe("quilometragem", () => {
  it("formata com separador de milhar", () => {
    expect(quilometragem(302_115)).toBe("302.115 km");
    expect(() => quilometragem(-1)).toThrow(TypeError);
  });
});
