import { Prisma } from "@/generated/prisma/client";

/** Violação de unicidade do banco (P2002), para virar mensagem de campo e não erro 500. */
export function violouUnicidade(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002";
}
