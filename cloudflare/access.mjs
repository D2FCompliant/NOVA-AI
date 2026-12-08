import { createRemoteJWKSet, jwtVerify } from "jose";

const accessIssuers = new Map();

export function accessSettings(env) {
  const issuer = env.CF_ACCESS_TEAM_URL?.replace(/\/$/, "");
  const audience = env.CF_ACCESS_AUD;
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/i.test(issuer) || !audience?.trim()) {
    return undefined;
  }
  return { issuer, audience };
}

export async function verifyAccess(token, settings, resolveKey) {
  if (!token) return false;
  try {
    let key = resolveKey ?? accessIssuers.get(settings.issuer);
    if (!key) {
      key = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", settings.issuer));
      accessIssuers.set(settings.issuer, key);
    }
    await jwtVerify(token, key, {
      ...settings,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    });
    return true;
  } catch {
    return false;
  }
}
