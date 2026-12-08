import type { NextConfig } from "next";

const staticD2f = process.env.NOVA_D2F_STATIC === "1";
const config: NextConfig = {
  devIndicators: false,
  distDir: staticD2f ? "out-d2f" : ".next-server",
  agentRules: false,
  experimental: { cpus: 2, agentUpgrade: false },
  ...(staticD2f && {
    output: "export",
    basePath: "/nova/admin/business-simulator",
    trailingSlash: true,
  }),
};
export default config;
