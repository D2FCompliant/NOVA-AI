import core from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
const config = [...core, ...typescript, { ignores: [".next/**", ".next-server/**", "out-d2f/**", ".cloudflare-static/**", ".cloudflare-generated/**", ".wrangler/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] }];

export default config;
