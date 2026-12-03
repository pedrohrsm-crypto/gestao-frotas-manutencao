import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Driver nativo do SQLite fica fora do bundle do servidor.
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
};

export default nextConfig;
