import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["features/**/tests/*.test.ts", "cloudflare/*.test.mjs"], maxWorkers: 2 } });
