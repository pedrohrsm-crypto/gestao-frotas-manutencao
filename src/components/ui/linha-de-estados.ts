/**
 * Modelo da linha de estados: o que cada nó mostra para um estado de manutenção.
 * Só apresentação — a ordem do fluxo e as transições moram em src/lib/manutencao/estados.ts.
 */
import type { EstadoManutencao } from "@/generated/prisma/enums";

export type SituacaoDoNo = "passado" | "atual" | "futuro";
export type NoDaLinha = { estado: EstadoManutencao; situacao: SituacaoDoNo };

/** Nós da linha, na ordem do fluxo feliz. Reprovada e cancelada ficam fora dela. */
export const NOS_DA_LINHA = [
  "SOLICITADA",
  "EM_ORCAMENTO",
  "AGUARDANDO_APROVACAO",
  "APROVADA",
  "EM_EXECUCAO",
  "CONCLUIDA",
] as const satisfies readonly EstadoManutencao[];

export type EstadoDaLinha = (typeof NOS_DA_LINHA)[number];

export type ModeloDaLinha = {
  nos: NoDaLinha[];
  /** Reprovada ou cancelada: mostrada à parte, com rótulo, e a linha não tem nó atual. */
  fora: "REPROVADA" | "CANCELADA" | null;
};

/**
 * `estado` nulo mostra o fluxo inteiro sem nó aceso (legenda).
 * Reprovada marca como passados os nós até "aguardando aprovação" (onde a decisão acontece);
 * cancelada marca só `canceladaApos` (o último nó alcançado, se conhecido) e os anteriores.
 */
export function modeloDaLinha(estado: EstadoManutencao | null, canceladaApos?: EstadoDaLinha): ModeloDaLinha {
  if (estado === null) return { nos: NOS_DA_LINHA.map((e) => ({ estado: e, situacao: "futuro" })), fora: null };

  if (estado === "REPROVADA" || estado === "CANCELADA") {
    const ultimo: EstadoDaLinha | undefined = estado === "REPROVADA" ? "AGUARDANDO_APROVACAO" : canceladaApos;
    const posicao = ultimo ? NOS_DA_LINHA.indexOf(ultimo) : -1;
    return {
      nos: NOS_DA_LINHA.map((e, i) => ({ estado: e, situacao: i <= posicao ? "passado" : "futuro" })),
      fora: estado,
    };
  }

  const posicao = NOS_DA_LINHA.indexOf(estado);
  return {
    nos: NOS_DA_LINHA.map((e, i) => ({
      estado: e,
      // A manutenção concluída não tem "próximo": todos os nós ficam cheios e o último continua sendo o atual.
      situacao: i < posicao ? "passado" : i === posicao ? "atual" : "futuro",
    })),
    fora: null,
  };
}
