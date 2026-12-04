import { copyFileSync, existsSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { modoDemo } from "@/lib/demo";

/** URL padrão do banco local (mesma do `prisma.config.ts`). */
export const URL_BANCO_PADRAO = "file:./prisma/dev.db";

/** Banco de seed incluído no build da demonstração (`npm run build:demo`). */
export const BANCO_DEMO_PADRAO = "prisma/demo.db";

function criarCliente(url: string): PrismaClient {
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

/**
 * Modo demo: o sistema de arquivos da hospedagem é só leitura (exceto `/tmp`), então o seed
 * é copiado para o diretório temporário e o banco é aberto de lá. Cada instância volta ao seed.
 */
export function prepararBancoDemo(origemRelativa = process.env.DEMO_BANCO_ORIGEM ?? BANCO_DEMO_PADRAO): string {
  const origem = path.resolve(process.cwd(), origemRelativa);
  if (!existsSync(origem)) {
    throw new Error(`Banco de demonstração não encontrado em ${origem}. Rode \`npm run build:demo\`.`);
  }
  const destino = path.join(os.tmpdir(), "frota-demo.db");
  if (!existsSync(destino) || statSync(origem).mtimeMs > statSync(destino).mtimeMs) {
    copyFileSync(origem, destino);
  }
  return `file:${destino}`;
}

function urlDoBanco(): string {
  return modoDemo() ? prepararBancoDemo() : (process.env.DATABASE_URL ?? URL_BANCO_PADRAO);
}

const globalParaPrisma = globalThis as unknown as { prismaFrota?: PrismaClient };

/**
 * Cliente Prisma único do processo. Em desenvolvimento fica em `globalThis`
 * para não abrir uma conexão nova a cada recarga do servidor.
 */
export const prisma: PrismaClient = globalParaPrisma.prismaFrota ?? criarCliente(urlDoBanco());

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prismaFrota = prisma;
}

export { criarCliente };
