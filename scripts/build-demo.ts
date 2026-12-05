/**
 * `npm run build:demo`: simula localmente o build da demonstração na hospedagem.
 * 1. recria o banco de seed em `prisma/demo.db` (migrations + seed), que entra no bundle;
 * 2. roda `next build`.
 * Na Vercel, o comando de build do projeto é este mesmo (`npm run build:demo`).
 *
 * O seed grava (auditoria inclusive), então o passo 1 roda SEM `DEMO_SOMENTE_LEITURA`,
 * mesmo que a variável esteja definida no ambiente de build da hospedagem.
 */
import { execFileSync } from "node:child_process";

const envBase = { ...process.env };
delete envBase.DEMO_SOMENTE_LEITURA;

execFileSync("npx", ["tsx", "scripts/db-setup.ts"], {
  stdio: "inherit",
  // "0" (e não ausente) para o `dotenv/config` do seed não religar o modo a partir de um `.env` local.
  env: { ...envBase, DATABASE_URL: "file:./prisma/demo.db", DEMO_SOMENTE_LEITURA: "0" },
});
execFileSync("npx", ["next", "build"], { stdio: "inherit", env: process.env });
