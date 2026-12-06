/**
 * Número de exibição da OS ("OS-0031"), derivado do id existente — nenhum dado novo é gravado.
 * Ids do seed terminam em dígitos ("man-07" → "OS-0007"); os demais (cuid) viram um número de
 * 0001 a 9999 por hash estável do id. É rótulo de tela, não chave: a rota e as regras seguem usando o id inteiro.
 */
export function numeroDaOS(id: string): string {
  const final = /^[a-z]+-(\d{1,4})$/.exec(id);
  if (final?.[1]) return `OS-${final[1].padStart(4, "0")}`;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `OS-${String((h % 9999) + 1).padStart(4, "0")}`;
}
