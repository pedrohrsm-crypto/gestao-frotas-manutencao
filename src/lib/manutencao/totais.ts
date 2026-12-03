/**
 * Cálculo de totais do orçamento — mora só aqui (regra de negócio única).
 * Valores em centavos inteiros.
 */
export type ItemParaTotal = {
  quantidade: number;
  valorUnitarioCentavos: number;
};

export function subtotalDoItem(item: ItemParaTotal): number {
  if (!Number.isSafeInteger(item.quantidade) || item.quantidade <= 0) {
    throw new RangeError(`Quantidade inválida: ${item.quantidade}`);
  }
  if (!Number.isSafeInteger(item.valorUnitarioCentavos) || item.valorUnitarioCentavos < 0) {
    throw new RangeError(`Valor unitário inválido: ${item.valorUnitarioCentavos}`);
  }
  return item.quantidade * item.valorUnitarioCentavos;
}

export function totalDoOrcamento(itens: readonly ItemParaTotal[]): number {
  return itens.reduce((soma, item) => soma + subtotalDoItem(item), 0);
}
