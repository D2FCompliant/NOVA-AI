import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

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

const inlineScripts = new Set();
for (const name of ["index.html", "404.html"]) {
  const html = readFileSync(new URL(name, exported), "utf8");
  for (const [, script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (!script) continue;
    const hash = createHash("sha256").update(script).digest("base64");
    inlineScripts.add(`'sha256-${hash}'`);
  }
}
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' ${[...inlineScripts].join(" ")}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");
const generated = new URL("../.cloudflare-generated/", import.meta.url);
mkdirSync(generated, { recursive: true });
writeFileSync(new URL("headers.json", generated), JSON.stringify({ contentSecurityPolicy }));
