/** Opções de seleção dos cadastros (rótulos pt-BR). Os valores são os enums do Prisma. */
export const TIPOS_VEICULO = ["CARRO", "UTILITARIO", "CAMINHAO", "MOTO"] as const;
export const ESTADOS_VEICULO = ["ATIVO", "EM_MANUTENCAO", "INATIVO"] as const;

export const ROTULO_TIPO_VEICULO: Record<(typeof TIPOS_VEICULO)[number], string> = {
  CARRO: "Carro",
  UTILITARIO: "Utilitário",
  CAMINHAO: "Caminhão",
  MOTO: "Moto",
};

export const ROTULO_ESTADO_VEICULO: Record<(typeof ESTADOS_VEICULO)[number], string> = {
  ATIVO: "Ativo",
  EM_MANUTENCAO: "Em manutenção",
  INATIVO: "Inativo",
};

export const OPCOES_SITUACAO = [
  { valor: "ativo", rotulo: "Ativo" },
  { valor: "inativo", rotulo: "Inativo" },
] as const;

/** Valor de `searchParams` (string, lista ou ausente) → primeira string, ou "". */
export function parametro(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? "";
}

export function situacaoDoFiltro(valor: string): boolean | undefined {
  if (valor === "ativo") return true;
  if (valor === "inativo") return false;
  return undefined;
}
