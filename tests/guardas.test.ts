/**
 * Catracas de estilo (CLAUDE.md): toda cor vem de token em globals.css e tamanhos em rem.
 * Reprova hex/rgb/hsl literal e `px` em qualquer arquivo de src/ fora dos tokens.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "..", "src");
const TOKENS = path.join(RAIZ, "app", "globals.css");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = path.join(dir, nome);
    if (caminho.includes(`${path.sep}generated`)) return [];
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(tsx?|css)$/.test(nome) ? [caminho] : [];
  });
}

/** Trecho de globals.css que define os tokens (blocos :root e de tema). */
function semBlocoDeTokens(conteudo: string): string {
  return conteudo.replace(/\/\* tokens:inicio \*\/[\s\S]*?\/\* tokens:fim \*\//g, "");
}

const COR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/;
const PIXEL = /\b\d*\.?\d+px\b/;

export function violacoes(conteudo: string): string[] {
  const achados: string[] = [];
  conteudo.split("\n").forEach((linha, i) => {
    if (COR_LITERAL.test(linha)) achados.push(`${i + 1}: cor literal: ${linha.trim()}`);
    if (PIXEL.test(linha)) achados.push(`${i + 1}: px: ${linha.trim()}`);
  });
  return achados;
}

describe("guardas de estilo", () => {
  it("o detector pega as variantes (hex curto/longo, rgb, hsl, px decimal)", () => {
    expect(violacoes("color: #fff;")).toHaveLength(1);
    expect(violacoes("color: #12345678;")).toHaveLength(1);
    expect(violacoes("background: rgba(0, 0, 0, 0.5);")).toHaveLength(1);
    expect(violacoes("color: hsl(10 20% 30%);")).toHaveLength(1);
    expect(violacoes("padding: 0.5px;")).toHaveLength(1);
    expect(violacoes("padding: 1rem; color: var(--cor-texto);")).toHaveLength(0);
  });

  it("nenhum arquivo de src/ tem cor literal ou px fora do bloco de tokens", () => {
    const encontrados = arquivos(RAIZ).flatMap((arquivo) => {
      const bruto = readFileSync(arquivo, "utf8");
      const conteudo = arquivo === TOKENS ? semBlocoDeTokens(bruto) : bruto;
      return violacoes(conteudo).map((v) => `${path.relative(RAIZ, arquivo)}:${v}`);
    });
    expect(encontrados).toEqual([]);
  });
});
