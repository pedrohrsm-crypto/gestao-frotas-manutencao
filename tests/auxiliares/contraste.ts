/** Contraste WCAG 2.x entre tokens de cor de src/app/globals.css (usado por tests/contraste.test.ts). */
import { readFileSync } from "node:fs";
import path from "node:path";

export const CSS_GLOBAL = path.resolve(import.meta.dirname, "..", "..", "src", "app", "globals.css");

export type Tokens = Record<string, string>;
export type Par = { texto: string; fundo: string; minimo: number; nota: string };

function canal(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function luminancia(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Cor inválida para contraste: "${hex}"`);
  const n = parseInt(m[1]!, 16);
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}

export function razaoDeContraste(a: string, b: string): number {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (maior + 0.05) / (menor + 0.05);
}

/** Declarações `--nome: #hex` de um bloco de CSS. Valores que não são hex (sombras, rem) são ignorados. */
export function lerDeclaracoes(bloco: string): Tokens {
  const tokens: Tokens = {};
  for (const m of bloco.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) tokens[m[1]!] = m[2]!;
  return tokens;
}

function corpoDoBloco(css: string, abertura: string): string {
  const i = css.indexOf(abertura);
  if (i < 0) throw new Error(`Bloco não encontrado em globals.css: ${abertura}`);
  const ini = css.indexOf("{", i) + 1;
  let nivel = 1;
  for (let k = ini; k < css.length; k++) {
    if (css[k] === "{") nivel++;
    if (css[k] === "}" && --nivel === 0) return css.slice(ini, k);
  }
  throw new Error(`Bloco sem fechamento: ${abertura}`);
}

export function lerTemas(css = readFileSync(CSS_GLOBAL, "utf8")): { claro: Tokens; escuro: Tokens; escuroPorPreferencia: Tokens } {
  const claro = lerDeclaracoes(corpoDoBloco(css, ":root {"));
  const escuro = lerDeclaracoes(corpoDoBloco(css, ':root[data-tema="escuro"]'));
  const escuroPorPreferencia = lerDeclaracoes(corpoDoBloco(css, ":root:not([data-tema])"));
  return { claro, escuro, escuroPorPreferencia };
}

const T = 4.5;
const NT = 3;

/** Pares de texto/fundo (4,5:1) e de elemento de interface (3:1) que valem para os dois temas. */
export const PARES: readonly Par[] = [
  { texto: "--cor-texto", fundo: "--cor-fundo", minimo: T, nota: "texto na página" },
  { texto: "--cor-texto", fundo: "--cor-superficie", minimo: T, nota: "texto em cartão" },
  { texto: "--cor-texto", fundo: "--cor-superficie-suave", minimo: T, nota: "texto em zebra" },
  { texto: "--cor-texto-suave", fundo: "--cor-fundo", minimo: T, nota: "apoio na página" },
  { texto: "--cor-texto-suave", fundo: "--cor-superficie", minimo: T, nota: "apoio em cartão" },
  { texto: "--cor-texto-suave", fundo: "--cor-superficie-suave", minimo: T, nota: "cabeçalho de tabela na zebra" },
  { texto: "--cor-primaria", fundo: "--cor-fundo", minimo: T, nota: "link na página" },
  { texto: "--cor-primaria", fundo: "--cor-superficie", minimo: T, nota: "link em cartão" },
  { texto: "--cor-primaria", fundo: "--cor-superficie-suave", minimo: T, nota: "link na zebra da tabela" },
  { texto: "--cor-texto-sobre-primaria", fundo: "--cor-primaria", minimo: T, nota: "botão primário" },
  { texto: "--cor-texto-sobre-primaria", fundo: "--cor-primaria-forte", minimo: T, nota: "botão primário (hover)" },
  { texto: "--cor-primaria", fundo: "--cor-nav-ativo-fundo", minimo: T, nota: "botão secundário (hover)" },
  { texto: "--cor-topo-texto", fundo: "--cor-topo-fundo", minimo: T, nota: "cabeçalho" },
  { texto: "--cor-nav-ativo-texto", fundo: "--cor-nav-ativo-fundo", minimo: T, nota: "item ativo da navegação" },
  { texto: "--cor-texto", fundo: "--cor-nav-ativo-fundo", minimo: T, nota: "texto sobre fundo do item ativo" },
  { texto: "--cor-texto-sobre-sinal", fundo: "--cor-sinal", minimo: T, nota: "chip e faixa em amarelo" },
  { texto: "--cor-sucesso", fundo: "--cor-superficie", minimo: T, nota: "sucesso como texto" },
  { texto: "--cor-perigo", fundo: "--cor-superficie", minimo: T, nota: "erro como texto" },
  { texto: "--cor-perigo", fundo: "--cor-fundo", minimo: T, nota: "erro como texto na página" },
  { texto: "--cor-perigo", fundo: "--cor-superficie-suave", minimo: T, nota: "antes riscado da auditoria" },
  { texto: "--cor-sucesso", fundo: "--cor-superficie-suave", minimo: T, nota: "depois da auditoria" },
  { texto: "--cor-atencao-texto", fundo: "--cor-superficie", minimo: T, nota: "atenção como texto" },
  { texto: "--cor-texto-sobre-perigo", fundo: "--cor-perigo", minimo: T, nota: "botão destrutivo" },
  { texto: "--chip-ok-texto", fundo: "--chip-ok-fundo", minimo: T, nota: "chip aprovada/concluída" },
  { texto: "--chip-erro-texto", fundo: "--chip-erro-fundo", minimo: T, nota: "chip reprovada/cancelada" },
  { texto: "--chip-exec-texto", fundo: "--chip-exec-fundo", minimo: T, nota: "chip em execução" },
  { texto: "--selo-neutro-texto", fundo: "--selo-neutro-fundo", minimo: T, nota: "selo neutro" },
  { texto: "--selo-info-texto", fundo: "--selo-info-fundo", minimo: T, nota: "aviso informativo" },
  { texto: "--selo-alerta-texto", fundo: "--selo-alerta-fundo", minimo: T, nota: "selo de alerta" },
  { texto: "--selo-sucesso-texto", fundo: "--selo-sucesso-fundo", minimo: T, nota: "selo de sucesso" },
  { texto: "--selo-perigo-texto", fundo: "--selo-perigo-fundo", minimo: T, nota: "aviso de erro" },
  { texto: "--selo-execucao-texto", fundo: "--selo-execucao-fundo", minimo: T, nota: "selo de execução" },
  { texto: "--cor-contorno-input", fundo: "--cor-superficie", minimo: NT, nota: "contorno do campo" },
  { texto: "--cor-foco", fundo: "--cor-foco-halo", minimo: NT, nota: "anel de foco sobre o halo" },
  { texto: "--cor-primaria", fundo: "--cor-superficie", minimo: NT, nota: "foco do campo e marcador de nó" },
];

export function avaliar(tema: Tokens, pares: readonly Par[] = PARES): string[] {
  return pares.flatMap((p) => {
    const t = tema[p.texto];
    const f = tema[p.fundo];
    if (!t || !f) return [`${p.texto} / ${p.fundo}: token ausente (${p.nota})`];
    const r = razaoDeContraste(t, f);
    return r + 1e-9 >= p.minimo ? [] : [`${p.texto} ${t} sobre ${p.fundo} ${f}: ${r.toFixed(2)}:1 < ${p.minimo}:1 (${p.nota})`];
  });
}
