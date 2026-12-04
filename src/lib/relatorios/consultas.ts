/**
 * Leituras dos relatórios. A base é sempre a lista de manutenções que o perfil pode ver
 * (`filtroDeLeitura`) mais período e unidade; as agregações são funções puras (`agregar.ts`).
 */
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { filtroDeLeitura } from "@/lib/manutencao/visibilidade";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { podeVerRelatorios, type FiltrosRelatorio } from "@/lib/relatorios/filtros";
import type { ManutencaoDeRelatorio } from "@/lib/relatorios/agregar";

export function filtroDeRelatorio(usuario: UsuarioComPerfil, filtros: FiltrosRelatorio): Prisma.ManutencaoWhereInput {
  return {
    AND: [
      filtroDeLeitura(usuario),
      {
        ...(filtros.unidadeId ? { veiculo: { unidadeId: filtros.unidadeId } } : {}),
        ...(filtros.de || filtros.ateExclusivo
          ? { criadaEm: { ...(filtros.de ? { gte: filtros.de } : {}), ...(filtros.ateExclusivo ? { lt: filtros.ateExclusivo } : {}) } }
          : {}),
      },
    ],
  };
}

/** Manutenções do período, já limitadas ao que o perfil enxerga. Perfil sem relatório recebe lista vazia. */
export async function manutencoesParaRelatorio(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  filtros: FiltrosRelatorio,
): Promise<ManutencaoDeRelatorio[]> {
  if (!podeVerRelatorios(usuario)) return [];
  return db.manutencao.findMany({
    where: filtroDeRelatorio(usuario, filtros),
    select: {
      id: true,
      estado: true,
      criadaEm: true,
      concluidaEm: true,
      veiculo: { select: { id: true, placa: true, modelo: true, unidade: { select: { id: true, nome: true } } } },
      oficina: { select: { id: true, nome: true } },
      orcamentoAprovado: { select: { totalCentavos: true } },
    },
    orderBy: [{ criadaEm: "asc" }, { id: "asc" }],
  });
}

export async function unidadesParaFiltro(db: PrismaClient) {
  return db.unidade.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } });
}
