import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { exigirEscrita } from "@/lib/demo";
import { registrarAuditoria } from "@/lib/auditoria";
import { pode } from "@/lib/permissoes";
import type { UsuarioSessao } from "@/lib/sessao";
import { violouUnicidade } from "./erros";
import { naoEncontrado, recusa, semPermissao, type ResultadoAcao } from "./resultado";
import { validarOficina, type EntradaOficina } from "./validacao";

type Usuario = Pick<UsuarioSessao, "id" | "perfil" | "unidadeId" | "oficinaId">;

export type FiltrosOficina = { ativo?: boolean; busca?: string };

export async function listarOficinas(db: PrismaClient, usuario: Usuario, filtros: FiltrosOficina) {
  if (!pode(usuario, "ler", "oficina")) return [];
  const busca = (filtros.busca ?? "").trim();
  const where: Prisma.OficinaWhereInput = {
    ...(filtros.ativo === undefined ? {} : { ativo: filtros.ativo }),
    ...(busca ? { OR: [{ nome: { contains: busca } }, { cnpj: { contains: busca } }, { cidade: { contains: busca } }] } : {}),
  };
  return db.oficina.findMany({ where, orderBy: { nome: "asc" } });
}

export async function obterOficina(db: PrismaClient, usuario: Usuario, id: string) {
  if (!pode(usuario, "ler", "oficina")) return null;
  return db.oficina.findUnique({ where: { id } });
}

const MSG = "Corrija os campos destacados.";
const DUPLICADOS = { nome: "Já existe uma oficina com este nome.", cnpj: "Já existe uma oficina com este CNPJ." };

async function conflito(tx: Prisma.TransactionClient, valores: { nome: string; cnpj: string }, ignorarId?: string) {
  const outras = await tx.oficina.findMany({
    where: { OR: [{ nome: valores.nome }, { cnpj: valores.cnpj }], ...(ignorarId ? { id: { not: ignorarId } } : {}) },
    select: { nome: true, cnpj: true },
  });
  const campos: Record<string, string> = {};
  if (outras.some((o) => o.nome === valores.nome)) campos.nome = DUPLICADOS.nome;
  if (outras.some((o) => o.cnpj === valores.cnpj)) campos.cnpj = DUPLICADOS.cnpj;
  return Object.keys(campos).length > 0 ? recusa(MSG, campos) : null;
}

export async function criarOficina(db: PrismaClient, usuario: Usuario, entrada: Partial<EntradaOficina>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarOficina(entrada);
  if (!validacao.ok) return recusa(MSG, validacao.campos);
  if (!pode(usuario, "criar", "oficina")) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      const duplicada = await conflito(tx, validacao.valores);
      if (duplicada) return duplicada;
      const criada = await tx.oficina.create({ data: validacao.valores });
      await registrarAuditoria(tx, { usuarioId: usuario.id, acao: "CRIAR", entidade: "Oficina", entidadeId: criada.id, depois: criada });
      return { ok: true as const, id: criada.id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa(MSG, DUPLICADOS);
    throw erro;
  }
}

export async function editarOficina(db: PrismaClient, usuario: Usuario, id: string, entrada: Partial<EntradaOficina>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarOficina(entrada);
  if (!validacao.ok) return recusa(MSG, validacao.campos);
  if (!pode(usuario, "editar", "oficina")) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.oficina.findUnique({ where: { id } });
      if (!atual) return naoEncontrado("Oficina");
      const duplicada = await conflito(tx, validacao.valores, id);
      if (duplicada) return duplicada;
      const atualizada = await tx.oficina.update({ where: { id }, data: validacao.valores });
      await registrarAuditoria(tx, { usuarioId: usuario.id, acao: "ATUALIZAR", entidade: "Oficina", entidadeId: id, antes: atual, depois: atualizada });
      return { ok: true as const, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa(MSG, DUPLICADOS);
    throw erro;
  }
}

export async function alterarSituacaoOficina(db: PrismaClient, usuario: Usuario, id: string, acao: "desativar" | "reativar"): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  if (!pode(usuario, acao === "desativar" ? "desativar" : "editar", "oficina")) return semPermissao();
  return db.$transaction(async (tx) => {
    const atual = await tx.oficina.findUnique({ where: { id } });
    if (!atual) return naoEncontrado("Oficina");
    const ativo = acao === "reativar";
    if (atual.ativo === ativo) return recusa(ativo ? "A oficina já está ativa." : "A oficina já está inativa.");
    await tx.oficina.update({ where: { id }, data: { ativo } });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: ativo ? "ATUALIZAR" : "DESATIVAR",
      entidade: "Oficina",
      entidadeId: id,
      antes: { ativo: atual.ativo },
      depois: { ativo },
    });
    return { ok: true as const, id };
  });
}
