import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Driver nativo do SQLite fica fora do bundle do servidor.
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  // As instruções para agentes moram no CLAUDE.md (que já manda ler a doc instalada do Next);
  // não deixar o `next dev` gerar um AGENTS.md paralelo.
  agentRules: false,
  experimental: {
    // Upgrade de versão é decisão do PM, não lembrete automático do CLI.
    agentUpgrade: false,
  },
};

export default nextConfig;
