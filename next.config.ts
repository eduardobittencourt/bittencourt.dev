import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `pnpm dev` registra a rota `bittencourt` no proxy Portless compartilhado da
  // devbox. O curinga cobre o subdomínio prefixado que o Portless mantém ao
  // rodar de um worktree, mesmo com o nome explícito.
  allowedDevOrigins: ["bittencourt.local", "*.bittencourt.local"],
  reactCompiler: true,
};

export default nextConfig;
