import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * O Turbopack não grava o HTML prerenderizado em disco, então verificar "o que
 * chega ao navegador" exige servir de verdade. Sobe o servidor de produção uma
 * vez para toda a suíte.
 */

const PORT = 4321;
export const ORIGIN = `http://localhost:${PORT}`;

let server: ChildProcess | undefined;

async function waitForReady(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(ORIGIN, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // ainda subindo
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`o servidor não respondeu em ${ORIGIN}`);
}

export async function setup() {
  const marker = path.join(process.cwd(), ".next/build-manifest.json");
  if (!existsSync(marker)) {
    throw new Error(
      "não há build para servir — rode `pnpm build` antes de `pnpm test`.",
    );
  }

  server = spawn("node_modules/.bin/next", ["start", "--port", String(PORT)], {
    stdio: "ignore",
    env: {
      ...process.env,
      NEXT_PUBLIC_SITE_URL:
        process.env.NEXT_PUBLIC_SITE_URL ?? "https://bittencourt.dev",
    },
  });

  await waitForReady();
}

export async function teardown() {
  server?.kill("SIGTERM");
}
