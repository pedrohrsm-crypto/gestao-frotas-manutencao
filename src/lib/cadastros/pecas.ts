import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { exigirEscrita } from "@/lib/demo";
import { registrarAuditoria } from "@/lib/auditoria";
import { pode } from "@/lib/permissoes";
import type { UsuarioSessao } from "@/lib/sessao";
import { violouUnicidade } from "./erros";
import { naoEncontrado, recusa, semPermissao, type ResultadoAcao } from "./resultado";
import { validarItemCatalogo, type EntradaItemCatalogo } from "./validacao";

type Usuario = Pick<UsuarioSessao, "id" | "perfil" | "unidadeId" | "oficinaId">;

export type FiltrosPeca = { ativo?: boolean; busca?: string };

const MSG = "Corrija os campos destacados.";
const CODIGO_DUPLICADO = "Já existe uma peça com este código.";

export async function listarPecas(db: PrismaClient, usuario: Usuario, filtros: FiltrosPeca) {
  if (!pode(usuario, "ler", "peca")) return [];
  const busca = (filtros.busca ?? "").trim();
  const where: Prisma.PecaWhereInput = {
    ...(filtros.ativo === undefined ? {} : { ativo: filtros.ativo }),
    ...(busca ? { OR: [{ codigo: { contains: busca.toUpperCase() } }, { nome: { contains: busca } }] } : {}),
  };
  return db.peca.findMany({ where, orderBy: { codigo: "asc" } });
}

export async function obterPeca(db: PrismaClient, usuario: Usuario, id: string) {
  if (!pode(usuario, "ler", "peca")) return null;
  return db.peca.findUnique({ where: { id } });
}

export async function criarPeca(db: PrismaClient, usuario: Usuario, entrada: Partial<EntradaItemCatalogo>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarItemCatalogo(entrada);
  if (!validacao.ok) return recusa(MSG, validacao.campos);
  if (!pode(usuario, "criar", "peca")) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      if (await tx.peca.findUnique({ where: { codigo: validacao.valores.codigo }, select: { id: true } })) {
        return recusa(MSG, { codigo: CODIGO_DUPLICADO });
      }
      const criado = await tx.peca.create({ data: validacao.valores });
      await registrarAuditoria(tx, { usuarioId: usuario.id, acao: "CRIAR", entidade: "Peca", entidadeId: criado.id, depois: criado });
      return { ok: true as const, id: criado.id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa(MSG, { codigo: CODIGO_DUPLICADO });
    throw erro;
  }
}

export async function editarPeca(db: PrismaClient, usuario: Usuario, id: string, entrada: Partial<EntradaItemCatalogo>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarItemCatalogo(entrada);
  if (!validacao.ok) return recusa(MSG, validacao.campos);
  if (!pode(usuario, "editar", "peca")) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.peca.findUnique({ where: { id } });
      if (!atual) return naoEncontrado("Peça");
      const outro = await tx.peca.findUnique({ where: { codigo: validacao.valores.codigo }, select: { id: true } });
      if (outro && outro.id !== id) return recusa(MSG, { codigo: CODIGO_DUPLICADO });
      const atualizado = await tx.peca.update({ where: { id }, data: validacao.valores });
      await registrarAuditoria(tx, { usuarioId: usuario.id, acao: "ATUALIZAR", entidade: "Peca", entidadeId: id, antes: atual, depois: atualizado });
      return { ok: true as const, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa(MSG, { codigo: CODIGO_DUPLICADO });
    throw erro;
  }
}

export async function alterarSituacaoPeca(db: PrismaClient, usuario: Usuario, id: string, acao: "desativar" | "reativar"): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  if (!pode(usuario, acao === "desativar" ? "desativar" : "editar", "peca")) return semPermissao();
  return db.$transaction(async (tx) => {
    const atual = await tx.peca.findUnique({ where: { id } });
    if (!atual) return naoEncontrado("Peça");
    const ativo = acao === "reativar";
    if (atual.ativo === ativo) return recusa(ativo ? "O cadastro já está ativo." : "O cadastro já está inativo.");
    await tx.peca.update({ where: { id }, data: { ativo } });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: ativo ? "ATUALIZAR" : "DESATIVAR",
      entidade: "Peca",
      entidadeId: id,
      antes: { ativo: atual.ativo },
      depois: { ativo },
    });
    return { ok: true as const, id };
  });
}
