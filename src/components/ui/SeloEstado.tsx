import type {
  EstadoManutencao,
  EstadoOrcamento,
  EstadoVeiculo,
} from "@/generated/prisma/enums";

type Tom = "neutro" | "info" | "alerta" | "sucesso" | "perigo" | "execucao";
type Definicao = { rotulo: string; tom: Tom };

export const ESTADOS_MANUTENCAO: Record<EstadoManutencao, Definicao> = {
  SOLICITADA: { rotulo: "Solicitada", tom: "neutro" },
  EM_ORCAMENTO: { rotulo: "Em orçamento", tom: "info" },
  AGUARDANDO_APROVACAO: { rotulo: "Aguardando aprovação", tom: "alerta" },
  APROVADA: { rotulo: "Aprovada", tom: "sucesso" },
  EM_EXECUCAO: { rotulo: "Em execução", tom: "execucao" },
  CONCLUIDA: { rotulo: "Concluída", tom: "sucesso" },
  REPROVADA: { rotulo: "Reprovada", tom: "perigo" },
  CANCELADA: { rotulo: "Cancelada", tom: "neutro" },
};

export const ESTADOS_VEICULO: Record<EstadoVeiculo, Definicao> = {
  ATIVO: { rotulo: "Ativo", tom: "sucesso" },
  EM_MANUTENCAO: { rotulo: "Em manutenção", tom: "alerta" },
  INATIVO: { rotulo: "Inativo", tom: "neutro" },
};

export const ESTADOS_ORCAMENTO: Record<EstadoOrcamento, Definicao> = {
  ENVIADO: { rotulo: "Enviado", tom: "info" },
  APROVADO: { rotulo: "Aprovado", tom: "sucesso" },
  RECUSADO: { rotulo: "Recusado", tom: "perigo" },
};

type SeloProps =
  | { tipo: "manutencao"; estado: EstadoManutencao }
  | { tipo: "veiculo"; estado: EstadoVeiculo }
  | { tipo: "orcamento"; estado: EstadoOrcamento }
  | { tipo: "ativo"; ativo: boolean };

function definicao(props: SeloProps): Definicao {
  switch (props.tipo) {
    case "manutencao":
      return ESTADOS_MANUTENCAO[props.estado];
    case "veiculo":
      return ESTADOS_VEICULO[props.estado];
    case "orcamento":
      return ESTADOS_ORCAMENTO[props.estado];
    case "ativo":
      return props.ativo ? { rotulo: "Ativo", tom: "sucesso" } : { rotulo: "Inativo", tom: "neutro" };
  }
}

/** Selo de estado com texto (a cor nunca é a única pista). */
export function SeloEstado(props: SeloProps) {
  const { rotulo, tom } = definicao(props);
  return <span className={`selo selo--${tom}`}>{rotulo}</span>;
}
