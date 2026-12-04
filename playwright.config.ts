import { defineConfig, devices } from "@playwright/test";

const PORTA = 3100;
const PORTA_DEMO = 3101;
const noCI = Boolean(process.env.CI);
// O servidor do modo demo abre uma cópia do mesmo banco de seed que o servidor principal usa.
const bancoDeOrigem = (process.env.DATABASE_URL ?? "file:./prisma/dev.db").replace(/^file:/, "");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  forbidOnly: noCI,
  retries: noCI ? 1 : 0,
  workers: 1,
  reporter: noCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    trace: "off",
  },
  projects: [
    { name: "chromium", testIgnore: /demo\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
    { name: "demo", testMatch: /demo\.spec\.ts/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORTA_DEMO}` } },
  ],
  webServer: [{
    // No CI o build já rodou no portão anterior; localmente sobe o servidor de desenvolvimento.
    command: noCI ? `npm run start -- -p ${PORTA}` : `npm run dev -- -p ${PORTA}`,
    url: `http://localhost:${PORTA}/entrar`,
    reuseExistingServer: !noCI,
    timeout: 120_000,
  },
  {
    // Segundo servidor, em modo demonstração (somente leitura). Em desenvolvimento usa outra pasta de build.
    command: noCI ? `npm run dev -- -p ${PORTA_DEMO}` : `npm run start -- -p ${PORTA_DEMO}`,
    url: `http://localhost:${PORTA_DEMO}/entrar`,
    reuseExistingServer: !noCI,
    timeout: 120_000,
    env: {
      DEMO_SOMENTE_LEITURA: "1",
      DEMO_BANCO_ORIGEM: bancoDeOrigem,
      ...(noCI ? {} : { NEXT_DIST_DIR: ".next-demo" }),
    },
  }],
});
