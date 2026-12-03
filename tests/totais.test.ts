import { describe, expect, it } from "vitest";
import { subtotalDoItem, totalDoOrcamento } from "@/lib/manutencao/totais";

describe("totais do orçamento", () => {
  it("soma quantidade × valor unitário em centavos", () => {
    expect(
      totalDoOrcamento([
        { quantidade: 4, valorUnitarioCentavos: 4_790 },
        { quantidade: 1, valorUnitarioCentavos: 8_000 },
      ]),
    ).toBe(27_160);
    expect(totalDoOrcamento([])).toBe(0);
  });

  it("recusa quantidade e valor inválidos", () => {
    expect(() => subtotalDoItem({ quantidade: 0, valorUnitarioCentavos: 100 })).toThrow(RangeError);
    expect(() => subtotalDoItem({ quantidade: 1, valorUnitarioCentavos: 10.5 })).toThrow(RangeError);
  });
});
