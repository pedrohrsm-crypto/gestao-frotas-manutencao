import type { Prioridade } from "@/generated/prisma/enums";

export const ROTULO_PRIORIDADE: Record<Prioridade, string> = { BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta" };

const TOM: Record<Prioridade, "neutro" | "alerta" | "perigo"> = { BAIXA: "neutro", MEDIA: "alerta", ALTA: "perigo" };

/** Selo de prioridade com texto (a cor nunca é a única pista). */
export function SeloPrioridade({ prioridade }: { prioridade: Prioridade }) {
  return <span className={`selo selo--${TOM[prioridade]}`}>{ROTULO_PRIORIDADE[prioridade]}</span>;
}
