import { defineConfig } from "@playwright/test"
import { METRIKA_CHOICE_KEY, refusalRecord } from "./lib/metrika"

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000"

const BROWSERS = ["chromium", "firefox", "webkit"] as const
const browserName = BROWSERS.find((name) => name === (process.env.E2E_BROWSER || "chromium"))
if (!browserName) throw new Error(`E2E_BROWSER must be one of ${BROWSERS.join(", ")}`)

const { protocol, hostname } = new URL(baseURL)
// Chromium starts no worker (e2e/push.spec.ts) from an address with such a certificate, whatever `ignoreHTTPSErrors` says.
const launchOptions = browserName === "chromium" && protocol === "https:" && hostname === "localhost" ? { args: ["--ignore-certificate-errors"] } : {}

/**
 * The end-to-end specs of the plan (P5.3a to P7.2). They need the whole stack: the backend, PostgreSQL, a Mailpit (or e2e/dev/mailpit-lite.mjs)
 * and the web client built and started; see docs/e2e.md. Where the browser comes from: `E2E_CHANNEL=chrome` (or `msedge`) uses the one that
 * is installed, nothing set uses the Chromium of `pnpm exec playwright install chromium`. `E2E_BROWSER=firefox` (or `webkit`, the engine of
 * Safari) runs the same specs in that engine.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  // One worker: the specs share one database and the queue of moderation, and a spec that polls must not be slowed by another.
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    // Every browser starts as a visitor who refused Yandex Metrika (ADR 0060), so that nothing goes to Yandex; e2e/metrika.spec.ts
    // starts without a refusal.
    storageState: {
      cookies: [],
      origins: [{ origin: new URL(baseURL).origin, localStorage: [{ name: METRIKA_CHOICE_KEY, value: refusalRecord(new Date()) }] }],
    },
    channel: process.env.E2E_CHANNEL || undefined,
    locale: "ru-RU",
    // The certificate of e2e/dev/https-lite.mjs is made on the spot; no other address is trusted without a real one.
    ignoreHTTPSErrors: hostname === "localhost",
    launchOptions,
    trace: "retain-on-failure",
  },
  projects: [{ name: browserName, use: { browserName } }],
})
