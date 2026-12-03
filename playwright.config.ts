import { defineConfig, devices } from "@playwright/test";

const PORTA = 3100;
const noCI = Boolean(process.env.CI);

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
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // No CI o build já rodou no portão anterior; localmente sobe o servidor de desenvolvimento.
    command: noCI ? `npm run start -- -p ${PORTA}` : `npm run dev -- -p ${PORTA}`,
    url: `http://localhost:${PORTA}/entrar`,
    reuseExistingServer: !noCI,
    timeout: 120_000,
  },
});
