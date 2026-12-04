import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { exigirEscrita } from "@/lib/demo";
import { registrarAuditoria } from "@/lib/auditoria";
import { escopos, pode } from "@/lib/permissoes";
import type { UsuarioSessao } from "@/lib/sessao";
import { violouUnicidade } from "./erros";
import { ESTADOS_VEICULO } from "./opcoes";
import { naoEncontrado, recusa, semPermissao, type ResultadoAcao } from "./resultado";
import { validarVeiculo, type EntradaVeiculo } from "./validacao";

type Usuario = Pick<UsuarioSessao, "id" | "perfil" | "unidadeId" | "oficinaId">;

export type FiltrosVeiculo = { unidadeId?: string; estado?: string; busca?: string };

/** Filtro de leitura imposto no servidor pelo escopo do perfil (nunca vem da query string). */
export function escopoDeLeituraVeiculo(usuario: Usuario): Prisma.VeiculoWhereInput {
  const lista = escopos(usuario, "ler", "veiculo");
  if (lista.includes("tudo")) return {};
  const ou: Prisma.VeiculoWhereInput[] = [];
  if (lista.includes("unidade") && usuario.unidadeId) ou.push({ unidadeId: usuario.unidadeId });
  if (lista.includes("oficina") && usuario.oficinaId) {
    ou.push({ manutencoes: { some: { oficinaId: usuario.oficinaId } } });
  }
  return ou.length > 0 ? { OR: ou } : { id: { in: [] } };
}

export async function listarVeiculos(db: PrismaClient, usuario: Usuario, filtros: FiltrosVeiculo) {
  const estado = ESTADOS_VEICULO.find((valor) => valor === filtros.estado);
  const busca = (filtros.busca ?? "").trim();
  return db.veiculo.findMany({
    where: {
      AND: [
        escopoDeLeituraVeiculo(usuario),
        filtros.unidadeId ? { unidadeId: filtros.unidadeId } : {},
        estado ? { estado } : {},
        busca
          ? { OR: [{ placa: { contains: busca.replace(/[\s-]/g, "").toUpperCase() } }, { modelo: { contains: busca } }, { marca: { contains: busca } }] }
          : {},
      ],
    },
    include: { unidade: { select: { nome: true } } },
    orderBy: [{ unidade: { nome: "asc" } }, { placa: "asc" }],
  });
}

/** Unidades que o perfil pode escolher (filtro e formulário): escopo "tudo" vê todas; "unidade", só a própria. */
export async function unidadesDoPerfil(db: PrismaClient, usuario: Usuario, acao: "ler" | "criar") {
  const lista = escopos(usuario, acao, "veiculo");
  const todas = lista.includes("tudo") || lista.includes("oficina");
  if (!todas && !usuario.unidadeId) return [];
  return db.unidade.findMany({
    where: todas ? { ativo: true } : { ativo: true, id: usuario.unidadeId ?? "" },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });
}

export type DetalheVeiculo =
  | { ok: true; veiculo: NonNullable<Awaited<ReturnType<typeof buscarVeiculo>>> }
  | { ok: false; motivo: "naoEncontrado" | "semPermissao" };

function buscarVeiculo(db: PrismaClient, id: string) {
  return db.veiculo.findUnique({
    where: { id },
    include: { unidade: { select: { nome: true } }, manutencoes: { select: { oficinaId: true } } },
  });
}

/** Detalhe com checagem de leitura sobre o registro (unidade / oficina com manutenção). */
export async function obterVeiculo(db: PrismaClient, usuario: Usuario, id: string): Promise<DetalheVeiculo> {
  const veiculo = await buscarVeiculo(db, id);
  if (!veiculo) return { ok: false, motivo: "naoEncontrado" };
  const permitido = pode(usuario, "ler", "veiculo", {
    unidadeId: veiculo.unidadeId,
    oficinaIds: veiculo.manutencoes.map((m) => m.oficinaId),
  });
  return permitido ? { ok: true, veiculo } : { ok: false, motivo: "semPermissao" };
}

const instantaneo = (v: { placa: string; modelo: string; marca: string; ano: number; tipo: string; quilometragem: number; unidadeId: string; estado: string }) => ({
  placa: v.placa,
  modelo: v.modelo,
  marca: v.marca,
  ano: v.ano,
  tipo: v.tipo,
  quilometragem: v.quilometragem,
  unidadeId: v.unidadeId,
  estado: v.estado,
});

const MSG_PLACA_DUPLICADA = "Já existe um veículo com esta placa.";

export async function criarVeiculo(db: PrismaClient, usuario: Usuario, entrada: Partial<EntradaVeiculo>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarVeiculo(entrada);
  if (!validacao.ok) return recusa("Corrija os campos destacados.", validacao.campos);
  const valores = validacao.valores;
  if (!pode(usuario, "criar", "veiculo", { unidadeId: valores.unidadeId })) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      const unidade = await tx.unidade.findFirst({ where: { id: valores.unidadeId, ativo: true }, select: { id: true } });
      if (!unidade) return recusa("Corrija os campos destacados.", { unidadeId: "Unidade não encontrada ou inativa." });
      if (await tx.veiculo.findUnique({ where: { placa: valores.placa }, select: { id: true } })) {
        return recusa("Corrija os campos destacados.", { placa: MSG_PLACA_DUPLICADA });
      }
      const criado = await tx.veiculo.create({ data: { ...valores, estado: "ATIVO" } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id,
        acao: "CRIAR",
        entidade: "Veiculo",
        entidadeId: criado.id,
        depois: instantaneo(criado),
      });
      return { ok: true as const, id: criado.id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa("Corrija os campos destacados.", { placa: MSG_PLACA_DUPLICADA });
    throw erro;
  }
}

export async function editarVeiculo(db: PrismaClient, usuario: Usuario, id: string, entrada: Partial<EntradaVeiculo>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarVeiculo(entrada);
  if (!validacao.ok) return recusa("Corrija os campos destacados.", validacao.campos);
  const valores = validacao.valores;
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.veiculo.findUnique({ where: { id } });
      if (!atual) return naoEncontrado("Veículo");
      // Permissão sobre o registro atual E sobre o destino (gestor não move veículo para outra unidade).
      if (!pode(usuario, "editar", "veiculo", { unidadeId: atual.unidadeId })) return semPermissao();
      if (!pode(usuario, "editar", "veiculo", { unidadeId: valores.unidadeId })) return semPermissao();
      const unidade = await tx.unidade.findFirst({ where: { id: valores.unidadeId, ativo: true }, select: { id: true } });
      if (!unidade) return recusa("Corrija os campos destacados.", { unidadeId: "Unidade não encontrada ou inativa." });
      const outro = await tx.veiculo.findUnique({ where: { placa: valores.placa }, select: { id: true } });
      if (outro && outro.id !== id) return recusa("Corrija os campos destacados.", { placa: MSG_PLACA_DUPLICADA });
      const atualizado = await tx.veiculo.update({ where: { id }, data: valores });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id,
        acao: "ATUALIZAR",
        entidade: "Veiculo",
        entidadeId: id,
        antes: instantaneo(atual),
        depois: instantaneo(atualizado),
      });
      return { ok: true as const, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa("Corrija os campos destacados.", { placa: MSG_PLACA_DUPLICADA });
    throw erro;
  }
}

/** Desativar = estado INATIVO (nunca apaga). Reativar volta para ATIVO. EM_MANUTENCAO é da frente de manutenção. */
export async function alterarSituacaoVeiculo(
  db: PrismaClient,
  usuario: Usuario,
  id: string,
  acao: "desativar" | "reativar",
): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  return db.$transaction(async (tx) => {
    const atual = await tx.veiculo.findUnique({ where: { id } });
    if (!atual) return naoEncontrado("Veículo");
    const permissao = acao === "desativar" ? "desativar" : "editar";
    if (!pode(usuario, permissao, "veiculo", { unidadeId: atual.unidadeId })) return semPermissao();
    if (acao === "desativar") {
      if (atual.estado === "INATIVO") return recusa("O veículo já está inativo.");
      if (atual.estado === "EM_MANUTENCAO") return recusa("O veículo está em manutenção; conclua a manutenção antes de desativar.");
    } else if (atual.estado !== "INATIVO") {
      return recusa("Só é possível reativar um veículo inativo.");
    }
    const atualizado = await tx.veiculo.update({ where: { id }, data: { estado: acao === "desativar" ? "INATIVO" : "ATIVO" } });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: acao === "desativar" ? "DESATIVAR" : "ATUALIZAR",
      entidade: "Veiculo",
      entidadeId: id,
      antes: { estado: atual.estado },
      depois: { estado: atualizado.estado },
    });
    return { ok: true as const, id };
  });
}
