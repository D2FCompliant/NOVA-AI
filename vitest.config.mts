import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["features/**/tests/*.test.ts"], maxWorkers: 2 } });
