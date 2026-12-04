/**
 * Formatação na borda (interface e CSV). O domínio guarda centavos inteiros e `Date`.
 * Nenhum outro arquivo formata dinheiro, data ou placa.
 */

const FUSO = "America/Sao_Paulo";

const formatadorMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatadorData = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const formatadorDataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Centavos inteiros → "R$ 1.234,56" (com espaço não separável, padrão do Intl pt-BR). */
export function moeda(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new TypeError(`Valor em dinheiro deve ser centavos inteiros; recebido: ${centavos}`);
  }
  return formatadorMoeda.format(centavos / 100);
}

function exigirDataValida(valor: Date): Date {
  if (Number.isNaN(valor.getTime())) {
    throw new TypeError("Data inválida");
  }
  return valor;
}

/** Data no fuso de Brasília → "03/12/2026". */
export function data(valor: Date): string {
  return formatadorData.format(exigirDataValida(valor));
}

/** Data e hora no fuso de Brasília → "03/12/2026, 14:05". */
export function dataHora(valor: Date): string {
  return formatadorDataHora.format(exigirDataValida(valor));
}

const PLACA_ANTIGA = /^[A-Z]{3}[0-9]{4}$/;
const PLACA_MERCOSUL = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;

/** Remove espaços e hífen e põe em maiúsculas: "abc-1234" → "ABC1234". */
export function normalizarPlaca(placa: string): string {
  return placa.replace(/[\s-]/g, "").toUpperCase();
}

/** Placa válida no padrão antigo (ABC1234) ou Mercosul (ABC1D23). */
export function placaValida(placa: string): boolean {
  const p = normalizarPlaca(placa);
  return PLACA_ANTIGA.test(p) || PLACA_MERCOSUL.test(p);
}

/** Placa para exibição: antiga com hífen ("ABC-1234"), Mercosul sem ("ABC1D23"). */
export function placa(valor: string): string {
  const p = normalizarPlaca(valor);
  if (PLACA_ANTIGA.test(p)) return `${p.slice(0, 3)}-${p.slice(3)}`;
  if (PLACA_MERCOSUL.test(p)) return p;
  throw new TypeError(`Placa inválida: ${valor}`);
}

/** Quilometragem inteira → "123.456 km". */
export function quilometragem(km: number): string {
  if (!Number.isSafeInteger(km) || km < 0) {
    throw new TypeError(`Quilometragem inválida: ${km}`);
  }
  return `${new Intl.NumberFormat("pt-BR").format(km)} km`;
}

/** Centavos inteiros → "1234,56" (reais com vírgula, sem símbolo nem separador de milhar): valor de célula de CSV. */
export function reaisParaCsv(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new TypeError(`Valor em dinheiro deve ser centavos inteiros; recebido: ${centavos}`);
  }
  const sinal = centavos < 0 ? "-" : "";
  const absoluto = Math.abs(centavos);
  return `${sinal}${Math.floor(absoluto / 100)},${String(absoluto % 100).padStart(2, "0")}`;
}

/** Número decimal com vírgula e `casas` casas fixas: (3.5, 1) → "3,5". */
export function decimal(valor: number, casas: number): string {
  if (!Number.isFinite(valor)) throw new TypeError(`Número inválido: ${valor}`);
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: false }).format(valor);
}
