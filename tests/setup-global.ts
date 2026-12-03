import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

/** Banco SQLite só dos testes, recriado do zero pelas migrations versionadas. */
export const URL_BANCO_TESTE = "file:./prisma/test.db";

export default function setup() {
  const arquivo = path.resolve(process.cwd(), "prisma/test.db");
  for (const sufixo of ["", "-journal", "-wal", "-shm"]) {
    if (existsSync(`${arquivo}${sufixo}`)) rmSync(`${arquivo}${sufixo}`);
  }
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: URL_BANCO_TESTE },
  });
  process.env.DATABASE_URL = URL_BANCO_TESTE;
}
