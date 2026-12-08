import policy from "../.cloudflare-generated/headers.json";
import { accessSettings, verifyAccess } from "./access.mjs";

const base = "/nova/admin/business-simulator";

function secure(response) {
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", policy.contentSecurityPolicy);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

const worker = {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path !== base && !path.startsWith(`${base}/`)) {
      return new Response("Introuvable", { status: 404 });
    }
    const settings = accessSettings(env);
    if (!settings) {
      return secure(new Response("Accès NOVA indisponible.", { status: 503 }));
    }
    const token = request.headers.get("Cf-Access-Jwt-Assertion");
    if (!(await verifyAccess(token, settings))) {
      return secure(new Response("Accès NOVA refusé.", { status: 403 }));
    }
    const response = await env.ASSETS.fetch(request);
    return secure(response);
  },
};

export default worker;
