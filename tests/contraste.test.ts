/**
 * Guarda de contraste (docs/GUIA_VISUAL.md): os pares de texto e fundo dos dois temas precisam de
 * 4,5:1; contorno de campo e foco, 3:1. Lê os tokens de src/app/globals.css.
 */
import { describe, expect, it } from "vitest";
import { avaliar, lerDeclaracoes, lerTemas, luminancia, PARES, razaoDeContraste } from "./auxiliares/contraste";

describe("guarda de contraste", () => {
  it("calcula a razão WCAG (preto sobre branco 21:1; cinza e amarelo conferem com o guia)", () => {
    expect(razaoDeContraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(luminancia("#ffffff")).toBeCloseTo(1, 5);
    expect(razaoDeContraste("#1f2328", "#eceae4")).toBeGreaterThan(13);
    expect(razaoDeContraste("#f2b705", "#ffffff")).toBeLessThan(3);
  });

  it("falha quando um par ruim é plantado (amarelo como texto no tema claro)", () => {
    const { claro } = lerTemas();
    const ruim = { ...claro, "--cor-texto": "#f2b705" };
    const falhas = avaliar(ruim);
    expect(falhas.length).toBeGreaterThan(0);
    expect(falhas.join("\n")).toContain("--cor-texto #f2b705 sobre --cor-fundo");
  });

  it("falha quando o contorno do campo fica abaixo de 3:1", () => {
    const { claro } = lerTemas();
    const falhas = avaliar({ ...claro, "--cor-contorno-input": "#d4d1c8" });
    expect(falhas.join("\n")).toContain("contorno do campo");
  });

  it("acusa token ausente em vez de passar em silêncio", () => {
    const { claro } = lerTemas();
    const semTexto = Object.fromEntries(Object.entries(claro).filter(([nome]) => nome !== "--cor-texto"));
    expect(avaliar(semTexto).join("\n")).toContain("token ausente");
  });

  it("o leitor ignora valores que não são hex", () => {
    expect(lerDeclaracoes("--a: 1rem; --b: #123456; --c: 0 1rem rgb(0 0 0 / 0.1);")).toEqual({ "--b": "#123456" });
  });

  const temas = lerTemas();

  it("tema claro: todos os pares passam", () => {
    expect(avaliar(temas.claro)).toEqual([]);
  });

  it("tema escuro (alternador manual): todos os pares passam", () => {
    expect(avaliar(temas.escuro)).toEqual([]);
  });

  it("tema escuro por preferência do sistema: todos os pares passam", () => {
    expect(avaliar(temas.escuroPorPreferencia)).toEqual([]);
  });

  it("os dois blocos escuros têm exatamente os mesmos valores (uma fonte só)", () => {
    expect(temas.escuroPorPreferencia).toEqual(temas.escuro);
  });

  it("os temas declaram os mesmos tokens de cor", () => {
    expect(Object.keys(temas.escuro).sort()).toEqual(Object.keys(temas.claro).sort());
  });

  it("cada token de um par existe nos dois temas", () => {
    const nomes = PARES.flatMap((p) => [p.texto, p.fundo]);
    for (const n of nomes) {
      expect(temas.claro[n], `${n} no claro`).toBeDefined();
      expect(temas.escuro[n], `${n} no escuro`).toBeDefined();
    }
  });
});
