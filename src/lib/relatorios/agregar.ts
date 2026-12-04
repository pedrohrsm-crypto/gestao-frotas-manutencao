/**
 * Agregações dos relatórios: funções puras sobre as manutenções já filtradas.
 * Dinheiro em centavos inteiros; formatação só na borda (`montar.ts`).
 */
import type { EstadoManutencao } from "@/generated/prisma/enums";

export type ManutencaoDeRelatorio = {
  id: string;
  estado: EstadoManutencao;
  criadaEm: Date;
  concluidaEm: Date | null;
  veiculo: { id: string; placa: string; modelo: string; unidade: { id: string; nome: string } };
  oficina: { id: string; nome: string } | null;
  /** Orçamento aprovado (existe de APROVADA em diante). */
  orcamentoAprovado: { totalCentavos: number } | null;
};

export const ORDEM_DOS_ESTADOS: readonly EstadoManutencao[] = [
  "SOLICITADA",
  "EM_ORCAMENTO",
  "AGUARDANDO_APROVACAO",
  "APROVADA",
  "EM_EXECUCAO",
  "CONCLUIDA",
  "REPROVADA",
  "CANCELADA",
];

const DIA_EM_MS = 24 * 60 * 60 * 1000;

export function porEstado(linhas: readonly ManutencaoDeRelatorio[]): { estado: EstadoManutencao; quantidade: number }[] {
  return ORDEM_DOS_ESTADOS.map((estado) => ({ estado, quantidade: linhas.filter((m) => m.estado === estado).length }));
}

export type CustoPorVeiculo = { veiculoId: string; placa: string; modelo: string; unidade: string; manutencoes: number; totalCentavos: number };

/** Custo = total do orçamento aprovado; manutenção sem orçamento aprovado não entra. Maior custo primeiro. */
export function custoPorVeiculo(linhas: readonly ManutencaoDeRelatorio[]): CustoPorVeiculo[] {
  const mapa = new Map<string, CustoPorVeiculo>();
  for (const m of linhas) {
    if (!m.orcamentoAprovado) continue;
    const atual = mapa.get(m.veiculo.id) ?? {
      veiculoId: m.veiculo.id,
      placa: m.veiculo.placa,
      modelo: m.veiculo.modelo,
      unidade: m.veiculo.unidade.nome,
      manutencoes: 0,
      totalCentavos: 0,
    };
    atual.manutencoes += 1;
    atual.totalCentavos += m.orcamentoAprovado.totalCentavos;
    mapa.set(m.veiculo.id, atual);
  }
  return [...mapa.values()].sort((a, b) => b.totalCentavos - a.totalCentavos || a.placa.localeCompare(b.placa));
}

export type CustoPorOficina = { oficinaId: string; oficina: string; manutencoes: number; totalCentavos: number };

export function custoPorOficina(linhas: readonly ManutencaoDeRelatorio[]): CustoPorOficina[] {
  const mapa = new Map<string, CustoPorOficina>();
  for (const m of linhas) {
    if (!m.orcamentoAprovado || !m.oficina) continue;
    const atual = mapa.get(m.oficina.id) ?? { oficinaId: m.oficina.id, oficina: m.oficina.nome, manutencoes: 0, totalCentavos: 0 };
    atual.manutencoes += 1;
    atual.totalCentavos += m.orcamentoAprovado.totalCentavos;
    mapa.set(m.oficina.id, atual);
  }
  return [...mapa.values()].sort((a, b) => b.totalCentavos - a.totalCentavos || a.oficina.localeCompare(b.oficina));
}

export type TempoMedio = { unidade: string; concluidas: number; diasMedios: number };

/** Dias entre a solicitação e a conclusão, só das concluídas; uma linha por unidade, por nome. */
export function tempoMedioAteConclusao(linhas: readonly ManutencaoDeRelatorio[]): TempoMedio[] {
  const mapa = new Map<string, { unidade: string; soma: number; n: number }>();
  for (const m of linhas) {
    if (m.estado !== "CONCLUIDA" || !m.concluidaEm) continue;
    const atual = mapa.get(m.veiculo.unidade.id) ?? { unidade: m.veiculo.unidade.nome, soma: 0, n: 0 };
    atual.soma += m.concluidaEm.getTime() - m.criadaEm.getTime();
    atual.n += 1;
    mapa.set(m.veiculo.unidade.id, atual);
  }
  return [...mapa.values()]
    .map((u) => ({ unidade: u.unidade, concluidas: u.n, diasMedios: u.soma / u.n / DIA_EM_MS }))
    .sort((a, b) => a.unidade.localeCompare(b.unidade));
}
