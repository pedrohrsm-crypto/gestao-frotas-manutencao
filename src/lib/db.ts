import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

/** URL padrão do banco local (mesma do `prisma.config.ts`). */
export const URL_BANCO_PADRAO = "file:./prisma/dev.db";

function criarCliente(url: string): PrismaClient {
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

const globalParaPrisma = globalThis as unknown as { prismaFrota?: PrismaClient };

/**
 * Cliente Prisma único do processo. Em desenvolvimento fica em `globalThis`
 * para não abrir uma conexão nova a cada recarga do servidor.
 */
export const prisma: PrismaClient =
  globalParaPrisma.prismaFrota ?? criarCliente(process.env.DATABASE_URL ?? URL_BANCO_PADRAO);

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prismaFrota = prisma;
}

export { criarCliente };
