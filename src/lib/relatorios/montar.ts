/**
 * Monta cada relatório como tabela de texto (cabeçalho em pt-BR + linhas), para a tela e para o CSV.
 * A única diferença entre os dois destinos é o formato do dinheiro: tela "R$ 1.234,56", CSV "1234,56".
 */
import { decimal, moeda, placa, reaisParaCsv } from "@/lib/formato";
import { ESTADOS_MANUTENCAO } from "@/components/ui/SeloEstado";
import {
  custoPorOficina,
  custoPorVeiculo,
  porEstado,
  tempoMedioAteConclusao,
  type ManutencaoDeRelatorio,
} from "@/lib/relatorios/agregar";

export const IDS_RELATORIO = ["manutencoes-por-estado", "custo-por-veiculo", "custo-por-oficina", "tempo-medio"] as const;
export type IdRelatorio = (typeof IDS_RELATORIO)[number];

export function ehIdRelatorio(valor: string): valor is IdRelatorio {
  return (IDS_RELATORIO as readonly string[]).includes(valor);
}

export type Destino = "tela" | "csv";

export type RelatorioMontado = {
  id: IdRelatorio;
  titulo: string;
  descricao: string;
  cabecalho: string[];
  /** `true` na coluna numérica (alinha à direita na tela). */
  numerica: boolean[];
  linhas: string[][];
};

function dinheiro(destino: Destino, centavos: number): string {
  return destino === "csv" ? reaisParaCsv(centavos) : moeda(centavos);
}

export function montarRelatorio(id: IdRelatorio, manutencoes: readonly ManutencaoDeRelatorio[], destino: Destino): RelatorioMontado {
  switch (id) {
    case "manutencoes-por-estado":
      return {
        id,
        titulo: "Manutenções por estado",
        descricao: "Quantas manutenções abertas no período estão em cada estado.",
        cabecalho: ["Estado", "Quantidade"],
        numerica: [false, true],
        linhas: porEstado(manutencoes).map((l) => [ESTADOS_MANUTENCAO[l.estado].rotulo, String(l.quantidade)]),
      };
    case "custo-por-veiculo":
      return {
        id,
        titulo: "Custo por veículo",
        descricao: "Soma dos orçamentos aprovados, por veículo.",
        cabecalho: ["Placa", "Modelo", "Unidade", "Manutenções", destino === "csv" ? "Total aprovado (R$)" : "Total aprovado"],
        numerica: [false, false, false, true, true],
        linhas: custoPorVeiculo(manutencoes).map((l) => [
          placa(l.placa),
          l.modelo,
          l.unidade,
          String(l.manutencoes),
          dinheiro(destino, l.totalCentavos),
        ]),
      };
    case "custo-por-oficina":
      return {
        id,
        titulo: "Custo por oficina",
        descricao: "Soma dos orçamentos aprovados, por oficina executante.",
        cabecalho: ["Oficina", "Manutenções", destino === "csv" ? "Total aprovado (R$)" : "Total aprovado"],
        numerica: [false, true, true],
        linhas: custoPorOficina(manutencoes).map((l) => [l.oficina, String(l.manutencoes), dinheiro(destino, l.totalCentavos)]),
      };
    case "tempo-medio":
      return {
        id,
        titulo: "Tempo médio até a conclusão",
        descricao: "Dias entre a solicitação e a conclusão, só das manutenções concluídas, por unidade.",
        cabecalho: ["Unidade", "Concluídas", "Tempo médio (dias)"],
        numerica: [false, true, true],
        linhas: tempoMedioAteConclusao(manutencoes).map((l) => [l.unidade, String(l.concluidas), decimal(l.diasMedios, 1)]),
      };
  }
}
