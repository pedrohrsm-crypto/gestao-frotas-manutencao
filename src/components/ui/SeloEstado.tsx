import type {
  EstadoManutencao,
  EstadoOrcamento,
  EstadoVeiculo,
} from "@/generated/prisma/enums";

/** Tom do chip (docs/GUIA_VISUAL.md): contorno, sinal (amarelo), ok (verde), execução (petróleo) e erro (ferrugem). */
export type Tom = "contorno" | "sinal" | "ok" | "exec" | "erro";
type Definicao = { rotulo: string; tom: Tom };

export const ESTADOS_MANUTENCAO: Record<EstadoManutencao, Definicao> = {
  SOLICITADA: { rotulo: "Solicitada", tom: "contorno" },
  EM_ORCAMENTO: { rotulo: "Em orçamento", tom: "contorno" },
  AGUARDANDO_APROVACAO: { rotulo: "Aguardando aprovação", tom: "sinal" },
  APROVADA: { rotulo: "Aprovada", tom: "ok" },
  EM_EXECUCAO: { rotulo: "Em execução", tom: "exec" },
  CONCLUIDA: { rotulo: "Concluída", tom: "ok" },
  REPROVADA: { rotulo: "Reprovada", tom: "erro" },
  CANCELADA: { rotulo: "Cancelada", tom: "erro" },
};

export const ESTADOS_VEICULO: Record<EstadoVeiculo, Definicao> = {
  ATIVO: { rotulo: "Ativo", tom: "ok" },
  EM_MANUTENCAO: { rotulo: "Em manutenção", tom: "sinal" },
  INATIVO: { rotulo: "Inativo", tom: "contorno" },
};

export const ESTADOS_ORCAMENTO: Record<EstadoOrcamento, Definicao> = {
  ENVIADO: { rotulo: "Enviado", tom: "contorno" },
  APROVADO: { rotulo: "Aprovado", tom: "ok" },
  RECUSADO: { rotulo: "Recusado", tom: "erro" },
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
      return props.ativo ? { rotulo: "Ativo", tom: "ok" } : { rotulo: "Inativo", tom: "contorno" };
  }
}

/** Chip de estado, mono e caixa-alta, com texto (a cor nunca é a única pista). */
export function SeloEstado(props: SeloProps) {
  const { rotulo, tom } = definicao(props);
  return <span className={`selo selo--${tom}`}>{rotulo}</span>;
}
