/** Gerador de CSV: BOM, separador `;`, escape e neutralização de injeção de fórmula. */
import { describe, expect, it } from "vitest";
import { BOM, celulaCsv, gerarCsv, neutralizarFormula } from "@/lib/relatorios/csv";
import { decimal, reaisParaCsv } from "@/lib/formato";

describe("gerarCsv", () => {
  it("começa com BOM UTF-8, separa por ';' e termina linhas com CRLF", () => {
    const csv = gerarCsv(["Placa", "Total"], [["ABC1D23", "10,50"]]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toBe(`${BOM}Placa;Total\r\nABC1D23;10,50\r\n`);
  });

  it("mantém acentos do cabeçalho em pt-BR", () => {
    expect(gerarCsv(["Manutenções", "Situação"], [])).toBe(`${BOM}Manutenções;Situação\r\n`);
  });

  it("recusa linha com número de colunas diferente do cabeçalho", () => {
    expect(() => gerarCsv(["A", "B"], [["só uma"]])).toThrow(/colunas/);
  });
});

describe("celulaCsv: escape", () => {
  it("põe entre aspas quando há ';', aspas ou quebra de linha, dobrando as aspas", () => {
    expect(celulaCsv("a;b")).toBe('"a;b"');
    expect(celulaCsv('ele disse "oi"')).toBe('"ele disse ""oi"""');
    expect(celulaCsv("linha1\nlinha2")).toBe('"linha1\nlinha2"');
    expect(celulaCsv("linha1\r\nlinha2")).toBe('"linha1\r\nlinha2"');
  });

  it("deixa texto simples e vírgula decimal sem aspas", () => {
    expect(celulaCsv("Oficina Engrenagem")).toBe("Oficina Engrenagem");
    expect(celulaCsv("1234,56")).toBe("1234,56");
  });
});

describe("celulaCsv: injeção de fórmula", () => {
  it.each(["=SOMA(A1:A2)", "+1", "-2", "@cmd", "\t=1", "\r=1"])("prefixa ' em %j", (texto) => {
    expect(neutralizarFormula(texto)).toBe(`'${texto}`);
    expect(celulaCsv(texto).replace(/^"/, "").startsWith("'")).toBe(true);
  });

  it("prefixa antes de escapar: '=1;2' vira \"'=1;2\" entre aspas", () => {
    expect(celulaCsv("=1;2")).toBe(`"'=1;2"`);
  });

  it("não mexe em texto que só contém o caractere no meio", () => {
    expect(neutralizarFormula("a=b")).toBe("a=b");
    expect(neutralizarFormula("")).toBe("");
  });
});

describe("formatação de números para o CSV (borda)", () => {
  it("reaisParaCsv: centavos inteiros → reais com vírgula, sem símbolo nem milhar", () => {
    expect(reaisParaCsv(0)).toBe("0,00");
    expect(reaisParaCsv(5)).toBe("0,05");
    expect(reaisParaCsv(123456)).toBe("1234,56");
    expect(reaisParaCsv(31050)).toBe("310,50");
    expect(() => reaisParaCsv(10.5)).toThrow(TypeError);
  });

  it("decimal: vírgula e casas fixas", () => {
    expect(decimal(4.3333, 1)).toBe("4,3");
    expect(decimal(2, 1)).toBe("2,0");
  });
});
