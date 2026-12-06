import { describe, expect, it } from "vitest";
import { numeroDaOS } from "../src/app/(app)/manutencoes/numero-os";

describe("numeroDaOS", () => {
  it("usa o final numérico do id do seed", () => {
    expect(numeroDaOS("man-07")).toBe("OS-0007");
    expect(numeroDaOS("man-31")).toBe("OS-0031");
  });
  it("deriva um número estável de 0001 a 9999 para ids em cuid", () => {
    const a = numeroDaOS("cmabc123def456ghi789jkl0");
    expect(a).toMatch(/^OS-\d{4}$/);
    expect(a).toBe(numeroDaOS("cmabc123def456ghi789jkl0"));
    expect(a).not.toBe("OS-0000");
  });
});
