import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { exigirEscrita } from "@/lib/demo";
import { registrarAuditoria } from "@/lib/auditoria";
import { pode } from "@/lib/permissoes";
import type { UsuarioSessao } from "@/lib/sessao";
import { violouUnicidade } from "./erros";
import { naoEncontrado, recusa, semPermissao, type ResultadoAcao } from "./resultado";
import { validarItemCatalogo, type EntradaItemCatalogo } from "./validacao";

type Usuario = Pick<UsuarioSessao, "id" | "perfil" | "unidadeId" | "oficinaId">;

export type FiltrosServico = { ativo?: boolean; busca?: string };

const MSG = "Corrija os campos destacados.";
const CODIGO_DUPLICADO = "Já existe um serviço com este código.";

export async function listarServicos(db: PrismaClient, usuario: Usuario, filtros: FiltrosServico) {
  if (!pode(usuario, "ler", "servico")) return [];
  const busca = (filtros.busca ?? "").trim();
  const where: Prisma.ServicoWhereInput = {
    ...(filtros.ativo === undefined ? {} : { ativo: filtros.ativo }),
    ...(busca ? { OR: [{ codigo: { contains: busca.toUpperCase() } }, { nome: { contains: busca } }] } : {}),
  };
  return db.servico.findMany({ where, orderBy: { codigo: "asc" } });
}

export async function obterServico(db: PrismaClient, usuario: Usuario, id: string) {
  if (!pode(usuario, "ler", "servico")) return null;
  return db.servico.findUnique({ where: { id } });
}

export async function criarServico(db: PrismaClient, usuario: Usuario, entrada: Partial<EntradaItemCatalogo>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarItemCatalogo(entrada);
  if (!validacao.ok) return recusa(MSG, validacao.campos);
  if (!pode(usuario, "criar", "servico")) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      if (await tx.servico.findUnique({ where: { codigo: validacao.valores.codigo }, select: { id: true } })) {
        return recusa(MSG, { codigo: CODIGO_DUPLICADO });
      }
      const criado = await tx.servico.create({ data: validacao.valores });
      await registrarAuditoria(tx, { usuarioId: usuario.id, acao: "CRIAR", entidade: "Servico", entidadeId: criado.id, depois: criado });
      return { ok: true as const, id: criado.id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa(MSG, { codigo: CODIGO_DUPLICADO });
    throw erro;
  }
}

export async function editarServico(db: PrismaClient, usuario: Usuario, id: string, entrada: Partial<EntradaItemCatalogo>): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  const validacao = validarItemCatalogo(entrada);
  if (!validacao.ok) return recusa(MSG, validacao.campos);
  if (!pode(usuario, "editar", "servico")) return semPermissao();
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.servico.findUnique({ where: { id } });
      if (!atual) return naoEncontrado("Serviço");
      const outro = await tx.servico.findUnique({ where: { codigo: validacao.valores.codigo }, select: { id: true } });
      if (outro && outro.id !== id) return recusa(MSG, { codigo: CODIGO_DUPLICADO });
      const atualizado = await tx.servico.update({ where: { id }, data: validacao.valores });
      await registrarAuditoria(tx, { usuarioId: usuario.id, acao: "ATUALIZAR", entidade: "Servico", entidadeId: id, antes: atual, depois: atualizado });
      return { ok: true as const, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return recusa(MSG, { codigo: CODIGO_DUPLICADO });
    throw erro;
  }
}

export async function alterarSituacaoServico(db: PrismaClient, usuario: Usuario, id: string, acao: "desativar" | "reativar"): Promise<ResultadoAcao> {
  const demo = exigirEscrita();
  if (demo) return demo;
  if (!pode(usuario, acao === "desativar" ? "desativar" : "editar", "servico")) return semPermissao();
  return db.$transaction(async (tx) => {
    const atual = await tx.servico.findUnique({ where: { id } });
    if (!atual) return naoEncontrado("Serviço");
    const ativo = acao === "reativar";
    if (atual.ativo === ativo) return recusa(ativo ? "O cadastro já está ativo." : "O cadastro já está inativo.");
    await tx.servico.update({ where: { id }, data: { ativo } });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: ativo ? "ATUALIZAR" : "DESATIVAR",
      entidade: "Servico",
      entidadeId: id,
      antes: { ativo: atual.ativo },
      depois: { ativo },
    });
    return { ok: true as const, id };
  });
}
