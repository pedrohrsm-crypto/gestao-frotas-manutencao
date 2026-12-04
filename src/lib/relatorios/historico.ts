/**
 * Histórico de manutenções de um veículo: parte da lista que o perfil já pode ver
 * (`filtroDeLeitura`) e o valor aprovado só aparece quando o perfil pode ver aquele orçamento
 * (`filtroDeOrcamentos`): a oficina vê só o dela, o motorista nenhum.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { filtroDeLeitura, filtroDeOrcamentos } from "@/lib/manutencao/visibilidade";

export async function historicoDoVeiculo(db: PrismaClient, usuario: UsuarioComPerfil, veiculoId: string) {
  const manutencoes = await db.manutencao.findMany({
    where: { AND: [filtroDeLeitura(usuario), { veiculoId }] },
    select: {
      id: true,
      descricao: true,
      estado: true,
      criadaEm: true,
      concluidaEm: true,
      quilometragem: true,
      orcamentoAprovadoId: true,
      oficina: { select: { nome: true } },
    },
    orderBy: [{ criadaEm: "desc" }, { id: "desc" }],
  });

  const idsAprovados = manutencoes.flatMap((m) => (m.orcamentoAprovadoId ? [m.orcamentoAprovadoId] : []));
  const visiveis = idsAprovados.length
    ? await db.orcamento.findMany({
        where: { AND: [{ id: { in: idsAprovados } }, filtroDeOrcamentos(usuario)] },
        select: { id: true, totalCentavos: true },
      })
    : [];
  const totalPorOrcamento = new Map(visiveis.map((o) => [o.id, o.totalCentavos]));

  const linhas = manutencoes.map((m) => ({
    id: m.id,
    descricao: m.descricao,
    estado: m.estado,
    criadaEm: m.criadaEm,
    concluidaEm: m.concluidaEm,
    quilometragem: m.quilometragem,
    oficina: m.oficina?.nome ?? null,
    /** `null` = sem orçamento aprovado ou valor não visível para este perfil. */
    totalAprovadoCentavos: m.orcamentoAprovadoId ? (totalPorOrcamento.get(m.orcamentoAprovadoId) ?? null) : null,
  }));
  // Sem nenhum valor visível (ex.: motorista) o total não existe: `null`, não "R$ 0,00".
  const totalGastoCentavos =
    idsAprovados.length > 0 && visiveis.length === 0 ? null : linhas.reduce((soma, l) => soma + (l.totalAprovadoCentavos ?? 0), 0);
  return { linhas, totalGastoCentavos };
}
