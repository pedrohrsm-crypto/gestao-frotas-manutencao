/**
 * `npm run db:setup`: recria o banco SQLite local do zero, aplica as migrations
 * versionadas (`prisma migrate deploy`) e roda o seed. Idempotente.
 *
 * Só aceita `DATABASE_URL` de arquivo local (`file:`): nunca apaga banco remoto.
 * Usado no lugar de `prisma migrate reset` porque o reset exige confirmação interativa.
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const URL_PADRAO = "file:./prisma/dev.db";

export function arquivoDoBanco(url: string, raiz: string): string {
  if (!url.startsWith("file:")) {
    throw new Error(`db:setup só recria banco SQLite local (file:); recebido: ${url}`);
  }
  const caminho = url.slice("file:".length).split("?")[0] ?? "";
  if (!caminho) throw new Error("DATABASE_URL sem caminho de arquivo");
  return path.resolve(raiz, caminho);
}

function main() {
  const raiz = process.cwd();
  const url = process.env.DATABASE_URL ?? URL_PADRAO;
  const arquivo = arquivoDoBanco(url, raiz);

  for (const sufixo of ["", "-journal", "-wal", "-shm"]) {
    const alvo = `${arquivo}${sufixo}`;
    if (existsSync(alvo)) rmSync(alvo);
  }

  const env = { ...process.env, DATABASE_URL: url };
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env });
  execFileSync("npx", ["tsx", "prisma/seed.ts"], { stdio: "inherit", env });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
