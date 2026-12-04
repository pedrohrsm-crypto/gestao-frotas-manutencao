import type { AcaoAuditoria } from "@/generated/prisma/client";

export const ROTULO_ACAO: Record<AcaoAuditoria, string> = {
  CRIAR: "Criação",
  ATUALIZAR: "Atualização",
  DESATIVAR: "Desativação",
  TRANSICAO: "Transição de estado",
};
