/**
 * Leituras do fluxo de manutenção. Toda consulta nasce filtrada pelo perfil
 * (`filtroDeLeitura`, `filtroDeOrcamentos`, `filtroDeEventos`): a página não decide o que mostrar,
 * o servidor só devolve o que o perfil pode ver.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { EstadoManutencao, Prioridade } from "@/generated/prisma/enums";
import { pode, type UsuarioComPerfil } from "@/lib/permissoes";
import {
  transicoesPermitidas,
  type ContextoManutencao,
  type Transicao,
} from "@/lib/manutencao/estados";
import {
  alvoDeLeitura,
  filtroDeEventos,
  filtroDeLeitura,
  filtroDeOrcamentos,
} from "@/lib/manutencao/visibilidade";

export type FiltrosLista = {
  estado?: EstadoManutencao;
  unidadeId?: string;
  prioridade?: Prioridade;
};

export async function listarManutencoes(db: PrismaClient, usuario: UsuarioComPerfil, filtros: FiltrosLista) {
  return db.manutencao.findMany({
    where: {
      AND: [
        filtroDeLeitura(usuario),
        {
          ...(filtros.estado ? { estado: filtros.estado } : {}),
          ...(filtros.prioridade ? { prioridade: filtros.prioridade } : {}),
          ...(filtros.unidadeId ? { veiculo: { unidadeId: filtros.unidadeId } } : {}),
        },
      ],
    },
    select: {
      id: true,
      descricao: true,
      prioridade: true,
      estado: true,
      criadaEm: true,
      veiculo: { select: { placa: true, modelo: true, unidade: { select: { nome: true } } } },
      solicitante: { select: { nome: true } },
      oficina: { select: { nome: true } },
    },
    orderBy: [{ criadaEm: "desc" }, { id: "asc" }],
  });
}

export type DetalheManutencao = NonNullable<Awaited<ReturnType<typeof detalharManutencao>>>;

/** Detalhe completo, ou `null` quando não existe ou o perfil não pode ver (a página mostra "não encontrada"). */
export async function detalharManutencao(db: PrismaClient, usuario: UsuarioComPerfil, id: string) {
  const m = await db.manutencao.findUnique({
    where: { id },
    select: {
      id: true,
      descricao: true,
      prioridade: true,
      estado: true,
      quilometragem: true,
      criadaEm: true,
      concluidaEm: true,
      solicitanteId: true,
      oficinaId: true,
      orcamentoAprovadoId: true,
      veiculo: {
        select: {
          id: true,
          placa: true,
          modelo: true,
          marca: true,
          quilometragem: true,
          estado: true,
          unidadeId: true,
          unidade: { select: { nome: true } },
        },
      },
      solicitante: { select: { nome: true } },
      oficina: { select: { nome: true } },
      // Só os identificadores das oficinas que orçaram: servem à permissão e à regra "um orçamento por oficina".
      orcamentos: { select: { oficinaId: true } },
    },
  });
  if (!m || !pode(usuario, "ler", "manutencao", alvoDeLeitura(m))) return null;

  const [orcamentos, eventos] = await Promise.all([
    db.orcamento.findMany({
      where: { AND: [{ manutencaoId: id }, filtroDeOrcamentos(usuario)] },
      select: {
        id: true,
        totalCentavos: true,
        prazoDias: true,
        observacao: true,
        estado: true,
        criadoEm: true,
        oficina: { select: { id: true, nome: true } },
        itens: {
          select: {
            id: true,
            tipo: true,
            quantidade: true,
            valorUnitarioCentavos: true,
            peca: { select: { codigo: true, nome: true } },
            servico: { select: { codigo: true, nome: true } },
          },
          orderBy: { id: "asc" },
        },
      },
      orderBy: [{ totalCentavos: "asc" }, { id: "asc" }],
    }),
    db.eventoManutencao.findMany({
      where: { AND: [{ manutencaoId: id }, filtroDeEventos(usuario)] },
      select: {
        id: true,
        de: true,
        para: true,
        comentario: true,
        criadoEm: true,
        usuario: { select: { nome: true, perfil: true } },
      },
      orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
    }),
  ]);

  const contexto: ContextoManutencao = {
    unidadeId: m.veiculo.unidadeId,
    solicitanteId: m.solicitanteId,
    oficinaId: m.oficinaId,
    oficinasQueOrcaram: m.orcamentos.map((o) => o.oficinaId),
  };
  const transicoes: Transicao[] = transicoesPermitidas(m.estado, usuario, contexto);

  return {
    id: m.id,
    descricao: m.descricao,
    prioridade: m.prioridade,
    estado: m.estado,
    quilometragem: m.quilometragem,
    criadaEm: m.criadaEm,
    concluidaEm: m.concluidaEm,
    orcamentoAprovadoId: m.orcamentoAprovadoId,
    veiculo: m.veiculo,
    solicitante: m.solicitante,
    oficina: m.oficina,
    orcamentos,
    eventos,
    transicoes,
  };
}

/** Veículos para os quais o usuário pode abrir solicitação (unidade própria; administrador, todos). */
export async function veiculosParaSolicitar(db: PrismaClient, usuario: UsuarioComPerfil) {
  const escopoUnidade =
    usuario.perfil === "ADMIN" ? {} : usuario.unidadeId ? { unidadeId: usuario.unidadeId } : { id: { in: [] as string[] } };
  const veiculos = await db.veiculo.findMany({
    where: { ...escopoUnidade, estado: { not: "INATIVO" } },
    select: { id: true, placa: true, modelo: true, unidadeId: true, unidade: { select: { nome: true } } },
    orderBy: [{ placa: "asc" }],
  });
  // Confere cada veículo com a mesma regra que o servidor usa ao gravar.
  return veiculos.filter((v) => pode(usuario, "solicitar", "manutencao", { unidadeId: v.unidadeId }));
}

/** Catálogo ativo para montar o orçamento (preço de referência pré-preenche o valor unitário). */
export async function catalogoParaOrcamento(db: PrismaClient) {
  const [pecas, servicos] = await Promise.all([
    db.peca.findMany({
      where: { ativo: true },
      select: { id: true, codigo: true, nome: true, precoCentavos: true },
      orderBy: { codigo: "asc" },
    }),
    db.servico.findMany({
      where: { ativo: true },
      select: { id: true, codigo: true, nome: true, precoCentavos: true },
      orderBy: { codigo: "asc" },
    }),
  ]);
  return { pecas, servicos };
}
