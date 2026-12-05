import { modoDemo } from "@/lib/demo";
import type { AcaoAuditoria, Prisma } from "@/generated/prisma/client";

/**
 * Único ponto de escrita da tabela `Auditoria`. Chame dentro de `prisma.$transaction`
 * passando o cliente da transação, para que a auditoria e a escrita de domínio
 * entrem (ou caiam) juntas.
 */
export type RegistroAuditoria = {
  usuarioId: string;
  acao: AcaoAuditoria;
  entidade: string;
  entidadeId: string;
  antes?: unknown;
  depois?: unknown;
};

function serializar(valor: unknown): string | null {
  if (valor === undefined || valor === null) return null;
  return JSON.stringify(valor);
}

export async function registrarAuditoria(tx: Prisma.TransactionClient, registro: RegistroAuditoria) {
  // Rede de segurança: a guarda de verdade fica antes da escrita (`exigirEscrita`); se uma escrita
  // escapar dela, a transação inteira cai aqui em vez de gravar no modo demonstração.
  if (modoDemo()) throw new Error("Escrita bloqueada: modo demonstração somente leitura");
  if (!registro.usuarioId || !registro.entidade || !registro.entidadeId) {
    throw new Error("Auditoria incompleta: usuarioId, entidade e entidadeId são obrigatórios");
  }
  return tx.auditoria.create({
    data: {
      usuarioId: registro.usuarioId,
      acao: registro.acao,
      entidade: registro.entidade,
      entidadeId: registro.entidadeId,
      antes: serializar(registro.antes),
      depois: serializar(registro.depois),
    },
  });
}
