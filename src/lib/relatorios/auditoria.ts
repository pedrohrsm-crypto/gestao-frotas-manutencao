/**
 * Leitura do log de auditoria (só ADMIN, conferido aqui no servidor). Só leitura:
 * a escrita da tabela é exclusiva de `src/lib/auditoria.ts`.
 */
import type { AcaoAuditoria, Prisma, PrismaClient } from "@/generated/prisma/client";
import { pode, type UsuarioComPerfil } from "@/lib/permissoes";
import { inicioDoDia, type ParametrosBrutos } from "@/lib/relatorios/filtros";

export const ACOES_AUDITORIA: readonly AcaoAuditoria[] = ["CRIAR", "ATUALIZAR", "DESATIVAR", "TRANSICAO"];
export const TAMANHO_PAGINA = 20;
const DIA_EM_MS = 24 * 60 * 60 * 1000;

export type FiltrosAuditoria = {
  entidade?: string;
  acao?: AcaoAuditoria;
  usuarioId?: string;
  de?: string;
  ate?: string;
  pagina: number;
};

function um(valor: string | string[] | undefined): string | undefined {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v === undefined || v === "" ? undefined : v;
}

export function lerFiltrosAuditoria(parametros: ParametrosBrutos): { filtros: FiltrosAuditoria; erro?: string } {
  const filtros: FiltrosAuditoria = { pagina: 1 };
  let erro: string | undefined;
  const entidade = um(parametros.entidade);
  if (entidade) filtros.entidade = entidade;
  const acao = ACOES_AUDITORIA.find((a) => a === um(parametros.acao));
  if (acao) filtros.acao = acao;
  const usuarioId = um(parametros.usuario);
  if (usuarioId) filtros.usuarioId = usuarioId;
  const de = um(parametros.de);
  if (de) {
    if (inicioDoDia(de)) filtros.de = de;
    else erro = "Data inicial inválida. Use o formato AAAA-MM-DD.";
  }
  const ate = um(parametros.ate);
  if (ate) {
    if (inicioDoDia(ate)) filtros.ate = ate;
    else erro = "Data final inválida. Use o formato AAAA-MM-DD.";
  }
  const pagina = Number(um(parametros.pagina) ?? "1");
  if (Number.isSafeInteger(pagina) && pagina >= 1) filtros.pagina = pagina;
  return { filtros, erro };
}

export function filtroDeAuditoria(filtros: FiltrosAuditoria): Prisma.AuditoriaWhereInput {
  const de = filtros.de ? inicioDoDia(filtros.de) : null;
  const ate = filtros.ate ? inicioDoDia(filtros.ate) : null;
  return {
    ...(filtros.entidade ? { entidade: filtros.entidade } : {}),
    ...(filtros.acao ? { acao: filtros.acao } : {}),
    ...(filtros.usuarioId ? { usuarioId: filtros.usuarioId } : {}),
    ...(de || ate
      ? { criadoEm: { ...(de ? { gte: de } : {}), ...(ate ? { lt: new Date(ate.getTime() + DIA_EM_MS) } : {}) } }
      : {}),
  };
}

export type PaginaDeAuditoria = Awaited<ReturnType<typeof listarAuditoria>>;

/** `null` quando o perfil não pode ler a auditoria. */
export async function listarAuditoria(db: PrismaClient, usuario: UsuarioComPerfil, filtros: FiltrosAuditoria) {
  if (!pode(usuario, "ler", "auditoria")) return null;
  const where = filtroDeAuditoria(filtros);
  const total = await db.auditoria.count({ where });
  const totalPaginas = Math.max(1, Math.ceil(total / TAMANHO_PAGINA));
  const pagina = Math.min(filtros.pagina, totalPaginas);
  const registros = await db.auditoria.findMany({
    where,
    select: {
      id: true,
      acao: true,
      entidade: true,
      entidadeId: true,
      criadoEm: true,
      usuario: { select: { nome: true, perfil: true } },
    },
    orderBy: [{ criadoEm: "desc" }, { id: "desc" }],
    skip: (pagina - 1) * TAMANHO_PAGINA,
    take: TAMANHO_PAGINA,
  });
  return { registros, total, pagina, totalPaginas };
}

export async function detalharAuditoria(db: PrismaClient, usuario: UsuarioComPerfil, id: string) {
  if (!pode(usuario, "ler", "auditoria")) return null;
  return db.auditoria.findUnique({
    where: { id },
    select: {
      id: true,
      acao: true,
      entidade: true,
      entidadeId: true,
      antes: true,
      depois: true,
      criadoEm: true,
      usuario: { select: { nome: true, perfil: true, email: true } },
    },
  });
}

export async function opcoesDeFiltroDaAuditoria(db: PrismaClient) {
  const [entidades, usuarios] = await Promise.all([
    db.auditoria.findMany({ distinct: ["entidade"], select: { entidade: true }, orderBy: { entidade: "asc" } }),
    db.usuario.findMany({ select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
  ]);
  return { entidades: entidades.map((e) => e.entidade), usuarios };
}

/** "antes"/"depois" guardados como JSON texto → texto indentado; o que não for JSON válido aparece como está. */
export function jsonLegivel(texto: string | null): string | null {
  if (texto === null) return null;
  try {
    return JSON.stringify(JSON.parse(texto), null, 2);
  } catch {
    return texto;
  }
}
