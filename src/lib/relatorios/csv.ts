/**
 * Gerador de CSV para o Excel em pt-BR: BOM UTF-8, separador `;`, linhas CRLF.
 * Escapa `;`, aspas e quebras de linha, e neutraliza injeção de fórmula: célula de texto que
 * começa com `=`, `+`, `-`, `@` (ou TAB/CR) ganha um `'` na frente.
 * Quem chama passa texto já formatado (dinheiro e datas vêm de `src/lib/formato.ts`).
 */

export const BOM = String.fromCharCode(0xfeff);
export const SEPARADOR = ";";
export const QUEBRA_DE_LINHA = "\r\n";

const INICIOS_DE_FORMULA = new Set(["=", "+", "-", "@", "\t", "\r"]);

export function neutralizarFormula(texto: string): string {
  const primeiro = texto.charAt(0);
  return INICIOS_DE_FORMULA.has(primeiro) ? `'${texto}` : texto;
}

export function celulaCsv(valor: string): string {
  const seguro = neutralizarFormula(valor);
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

export function gerarCsv(cabecalho: readonly string[], linhas: readonly (readonly string[])[]): string {
  for (const [i, linha] of linhas.entries()) {
    if (linha.length !== cabecalho.length) {
      throw new Error(`Linha ${i + 1} do CSV tem ${linha.length} colunas; o cabeçalho tem ${cabecalho.length}`);
    }
  }
  const todas = [cabecalho, ...linhas].map((linha) => linha.map(celulaCsv).join(SEPARADOR));
  return BOM + todas.join(QUEBRA_DE_LINHA) + QUEBRA_DE_LINHA;
}
