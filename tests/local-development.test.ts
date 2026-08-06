import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda do contrato de desenvolvimento local. É estática de propósito: lê os
 * arquivos do repositório e não fala com o proxy nem depende de sessão Portless
 * ativa. Verificar que `https://bittencourt.local` responde testaria a devbox, e
 * não este repositório — e falharia em qualquer máquina sem o proxy.
 *
 * O que ela previne é a divergência silenciosa entre três lugares que precisam
 * concordar sobre o mesmo hostname: o script que registra a rota, a origem que o
 * Next.js aceita e a URL que alimenta o `metadataBase`.
 */

const ROOT = path.join(__dirname, "..");

function read(file: string) {
  return readFileSync(path.join(ROOT, file), "utf8");
}

const packageJson = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe("comando principal", () => {
  it("fixa a versão do Portless em vez de depender da instalação global", () => {
    // Sem a dependência declarada, `pnpm dev` passaria a depender de estado não
    // declarado da máquina, e duas máquinas rodariam CLIs diferentes sem sinal.
    expect(packageJson.devDependencies.portless).toBe("0.15.5");
  });

  it("registra a rota com nome explícito", () => {
    // Nem o diretório (`eduardobittencourt`) nem o pacote (`bittencourt-dev`)
    // inferem `bittencourt`: sem o nome explícito, a URL não é a documentada.
    expect(packageJson.scripts.dev).toBe("portless --name bittencourt next dev");
  });

  it("mantém o escape de diagnóstico sem proxy", () => {
    expect(packageJson.scripts["dev:direct"]).toBe("next dev");
  });

  it("não administra o proxy compartilhado", () => {
    // O proxy é infraestrutura da devbox e serve os outros projetos: um script
    // deste repositório não impõe configuração global a cada `pnpm dev`.
    for (const script of [
      packageJson.scripts.dev,
      packageJson.scripts["dev:direct"],
    ]) {
      expect(script).not.toMatch(/portless\s+(proxy|service|clean|trust)\b/);
      expect(script).not.toMatch(/--lan\b/);
    }
  });
});

describe("origem de desenvolvimento", () => {
  const nextConfig = read("next.config.ts");

  it("autoriza o hostname da rota e o prefixo de worktree", () => {
    // O `--name` sobrescreve o nome base, mas o Portless continua prefixando o
    // subdomínio em worktrees. Sem o curinga, a página abre e só os recursos de
    // desenvolvimento são recusados — sintoma ruim de diagnosticar.
    expect(nextConfig).toContain(
      'allowedDevOrigins: ["bittencourt.local", "*.bittencourt.local"]',
    );
  });

  it("não alcança domínio fora do projeto", () => {
    const origens = nextConfig.match(/allowedDevOrigins:\s*\[([^\]]*)\]/)?.[1];

    expect(origens).toBeDefined();
    for (const origem of origens!.match(/"([^"]+)"/g) ?? []) {
      expect(origem).toMatch(/bittencourt\.local"$/);
    }
  });
});

describe("ambiente de exemplo", () => {
  const envExample = read(".env.example");

  it("vem preenchido com a URL local canônica", () => {
    // Copiar o arquivo precisa produzir uma sessão correta: é o `metadataBase` e
    // o Open Graph que dependem de a origem casar com a aberta no navegador.
    expect(envExample).toContain(
      "NEXT_PUBLIC_SITE_URL=https://bittencourt.local",
    );
  });

  it("mantém produção como a única origem indexável", () => {
    expect(envExample).toContain("https://bittencourt.dev");
  });
});

describe("documentação", () => {
  /** A quebra de linha do Markdown não é contrato; o texto é. */
  const readme = read("README.md").replace(/\s+/g, " ");

  it("apresenta a URL local e o comando direto", () => {
    expect(readme).toContain("https://bittencourt.local");
    expect(readme).toContain("pnpm dev:direct");
  });

  it("declara a fronteira do repositório", () => {
    // Quem tenta rodar numa máquina sem o proxy precisa saber onde procurar, em
    // vez de tratar a falha como bug do projeto.
    expect(readme).toContain("não inicia, para nem reconfigura o proxy");
    expect(readme).toContain("confiar na autoridade certificadora do Portless");
  });
});
