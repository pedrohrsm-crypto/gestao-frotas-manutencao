/**
 * Leitura de campos digitados (formulários). Aqui só se interpreta texto; a formatação
 * de dinheiro para exibição mora em `src/lib/formato.ts`.
 */

/**
 * "47,90" | "1.234,56" | "47.90" | "50" → centavos inteiros. Devolve `null` se não for dinheiro.
 * Sem ponto flutuante: separa reais e centavos e monta o inteiro.
 */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/\s+/g, "");
  if (limpo === "") return null;

  let reais: string;
  let centavos = "";
  if (limpo.includes(",")) {
    const partes = limpo.split(",");
    if (partes.length !== 2) return null;
    const [inteira, fracao] = partes as [string, string];
    if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(inteira) || !/^\d{1,2}$/.test(fracao)) return null;
    reais = inteira.replaceAll(".", "");
    centavos = fracao;
  } else if (/^\d+\.\d{1,2}$/.test(limpo)) {
    [reais = "", centavos = ""] = limpo.split(".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo) || /^\d+$/.test(limpo)) {
    reais = limpo.replaceAll(".", "");
  } else {
    return null;
  }

  const total = Number(reais) * 100 + Number(centavos.padEnd(2, "0"));
  return Number.isSafeInteger(total) ? total : null;
}

/** Centavos → texto para preencher o campo de valor ("4790" → "47,90"). */
export function centavosParaCampo(centavos: number): string {
  if (!Number.isSafeInteger(centavos) || centavos < 0) {
    throw new RangeError(`Valor em centavos inválido: ${centavos}`);
  }
  const reais = Math.trunc(centavos / 100);
  const resto = String(centavos % 100).padStart(2, "0");
  return `${reais},${resto}`;
}

/** Inteiro digitado ("12", " 7 ") ou `null` se não for um inteiro simples. */
export function inteiroDoCampo(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d+$/.test(limpo)) return null;
  const numero = Number(limpo);
  return Number.isSafeInteger(numero) ? numero : null;
}
