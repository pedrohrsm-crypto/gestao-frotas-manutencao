/**
 * Validação de entrada dos cadastros (funções puras, sem banco).
 * A tela aceita texto ("1.234,56"); o domínio guarda centavos inteiros.
 */
import { moeda, normalizarPlaca, placaValida } from "@/lib/formato";
import { TIPOS_VEICULO } from "./opcoes";
import type { ErrosDeCampo } from "./resultado";

export type Validacao<T> = { ok: true; valores: T } | { ok: false; campos: ErrosDeCampo };

/** Lê campos de texto de um FormData (campo ausente ou arquivo vira ""). */
export function textoDoFormulario(formulario: FormData, nomes: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    nomes.map((nome) => {
      const valor = formulario.get(nome);
      return [nome, typeof valor === "string" ? valor : ""];
    }),
  );
}

const PRECO_MAXIMO_CENTAVOS = 99_999_999_99;

/**
 * "1.234,56" → 123456. Aceita "R$", espaços, "1234,5", "1234.56" e "1.234" (milhar pt-BR).
 * Devolve `null` para negativo, mais de 2 casas, texto ou valor acima do teto.
 */
export function parsePrecoCentavos(texto: string): number | null {
  const limpo = texto.replace(/R\$/gi, "").replace(/\s/g, "");
  if (limpo === "") return null;
  let inteiros: string;
  let decimais = "";
  if (limpo.includes(",")) {
    const partes = limpo.split(",");
    if (partes.length !== 2) return null;
    const [esquerda = "", direita = ""] = partes;
    if (!/^\d{1,3}(\.\d{3})+$|^\d+$/.test(esquerda) || !/^\d{1,2}$/.test(direita)) return null;
    inteiros = esquerda.replace(/\./g, "");
    decimais = direita;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    inteiros = limpo.replace(/\./g, "");
  } else if (/^\d+\.\d{1,2}$/.test(limpo)) {
    [inteiros = "", decimais = ""] = limpo.split(".");
  } else if (/^\d+$/.test(limpo)) {
    inteiros = limpo;
  } else {
    return null;
  }
  const centavos = Number(inteiros) * 100 + Number(decimais.padEnd(2, "0"));
  return Number.isSafeInteger(centavos) && centavos <= PRECO_MAXIMO_CENTAVOS ? centavos : null;
}

/** Centavos → "1.234,56" (sem "R$"), para preencher o campo na edição. */
export function centavosParaCampo(centavos: number): string {
  return moeda(centavos).replace(/^R\$\s?/, "");
}

function textoObrigatorio(valor: string | undefined, rotulo: string, min: number, max: number, campos: ErrosDeCampo, nome: string): string {
  const texto = (valor ?? "").trim();
  if (texto.length < min) campos[nome] = `${rotulo}: informe ao menos ${min} caracteres.`;
  else if (texto.length > max) campos[nome] = `${rotulo}: no máximo ${max} caracteres.`;
  return texto;
}

function inteiro(valor: string | undefined, rotulo: string, min: number, max: number, campos: ErrosDeCampo, nome: string): number {
  const texto = (valor ?? "").trim().replace(/\./g, "");
  if (!/^\d+$/.test(texto)) {
    campos[nome] = `${rotulo}: informe um número inteiro.`;
    return 0;
  }
  const numero = Number(texto);
  if (numero < min || numero > max) campos[nome] = `${rotulo}: informe um valor entre ${min} e ${max}.`;
  return numero;
}

function preco(valor: string | undefined, campos: ErrosDeCampo, nome = "preco"): number {
  const centavos = parsePrecoCentavos(valor ?? "");
  if (centavos === null) {
    campos[nome] = "Preço: informe um valor válido, a partir de 0, como 1.234,56.";
    return 0;
  }
  return centavos;
}

function fechar<T>(campos: ErrosDeCampo, valores: T): Validacao<T> {
  return Object.keys(campos).length > 0 ? { ok: false, campos } : { ok: true, valores };
}

export type EntradaVeiculo = Record<"placa" | "modelo" | "marca" | "ano" | "tipo" | "quilometragem" | "unidadeId", string>;
export type ValoresVeiculo = {
  placa: string;
  modelo: string;
  marca: string;
  ano: number;
  tipo: (typeof TIPOS_VEICULO)[number];
  quilometragem: number;
  unidadeId: string;
};

export function validarVeiculo(entrada: Partial<EntradaVeiculo>, anoAtual = new Date().getFullYear()): Validacao<ValoresVeiculo> {
  const campos: ErrosDeCampo = {};
  const placa = normalizarPlaca(entrada.placa ?? "");
  if (!placaValida(placa)) campos.placa = "Placa: use o formato ABC1234 ou ABC1D23.";
  const modelo = textoObrigatorio(entrada.modelo, "Modelo", 2, 60, campos, "modelo");
  const marca = textoObrigatorio(entrada.marca, "Marca", 2, 60, campos, "marca");
  const ano = inteiro(entrada.ano, "Ano", 1980, anoAtual + 1, campos, "ano");
  const quilometragem = inteiro(entrada.quilometragem, "Quilometragem", 0, 9_999_999, campos, "quilometragem");
  const tipo = TIPOS_VEICULO.find((t) => t === entrada.tipo);
  if (!tipo) campos.tipo = "Tipo: escolha uma opção.";
  const unidadeId = (entrada.unidadeId ?? "").trim();
  if (unidadeId === "") campos.unidadeId = "Unidade: escolha uma opção.";
  return fechar(campos, { placa, modelo, marca, ano, tipo: tipo ?? "CARRO", quilometragem, unidadeId });
}

export type EntradaOficina = Record<"nome" | "cnpj" | "cidade" | "telefone", string>;
export type ValoresOficina = EntradaOficina;

const CNPJ = /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/;
const TELEFONE = /^[\d\s()+-]{8,20}$/;

export function validarOficina(entrada: Partial<EntradaOficina>): Validacao<ValoresOficina> {
  const campos: ErrosDeCampo = {};
  const nome = textoObrigatorio(entrada.nome, "Nome", 2, 80, campos, "nome");
  const cnpj = (entrada.cnpj ?? "").trim();
  if (!CNPJ.test(cnpj)) campos.cnpj = "CNPJ: use o formato 00.000.000/0000-00.";
  const cidade = textoObrigatorio(entrada.cidade, "Cidade", 2, 60, campos, "cidade");
  const telefone = (entrada.telefone ?? "").trim();
  if (!TELEFONE.test(telefone)) campos.telefone = "Telefone: use números, espaços, parênteses e hífen (ao menos 8 caracteres).";
  return fechar(campos, { nome, cnpj, cidade, telefone });
}

export type EntradaItemCatalogo = Record<"codigo" | "nome" | "preco", string>;
export type ValoresItemCatalogo = { codigo: string; nome: string; precoCentavos: number };

/** Peças e serviços têm a mesma forma: código único, nome e preço em centavos (≥ 0). */
export function validarItemCatalogo(entrada: Partial<EntradaItemCatalogo>): Validacao<ValoresItemCatalogo> {
  const campos: ErrosDeCampo = {};
  const codigo = (entrada.codigo ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(codigo)) campos.codigo = "Código: 2 a 20 caracteres, só letras, números e hífen.";
  const nome = textoObrigatorio(entrada.nome, "Nome", 2, 80, campos, "nome");
  const precoCentavos = preco(entrada.preco, campos);
  return fechar(campos, { codigo, nome, precoCentavos });
}
