import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";

const exported = new URL("../out-d2f/", import.meta.url);
const assets = new URL("../.cloudflare-static/", import.meta.url);
const simulator = new URL("nova/admin/business-simulator/", assets);

const rootFiles = readdirSync(exported).filter(name =>
  name.startsWith("__next.") || name === "index.html" || name === "index.txt",
);
if (!rootFiles.includes("index.html")) {
  throw new Error("The NOVA static build is missing index.html.");
}

rmSync(assets, { recursive: true, force: true });
mkdirSync(simulator, { recursive: true });
cpSync(new URL("_next/", exported), new URL("_next/", simulator), { recursive: true });
cpSync(new URL("404.html", exported), new URL("404.html", assets));
for (const name of rootFiles) {
  cpSync(new URL(name, exported), new URL(name, simulator));
}
