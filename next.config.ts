import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Driver nativo do SQLite fica fora do bundle do servidor.
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  // Permite um segundo servidor de desenvolvimento (e2e do modo demo) sem disputar a pasta `.next`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Demo: o banco de seed viaja no bundle das funções (copiado para /tmp na subida; ver src/lib/db.ts).
  outputFileTracingIncludes: {
    "/*": ["./prisma/demo.db"],
  },
  // As instruções para agentes moram no CLAUDE.md (que já manda ler a doc instalada do Next);
  // não deixar o `next dev` gerar um AGENTS.md paralelo.
  agentRules: false,
  experimental: {
    // Upgrade de versão é decisão do PM, não lembrete automático do CLI.
    agentUpgrade: false,
  },
};

export default nextConfig;
