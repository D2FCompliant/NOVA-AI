import { generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { accessSettings, verifyAccess } from "./access.mjs";

const issuer = "https://d2f-example.cloudflareaccess.com";
const audience = "nova-application";
let pair;

beforeAll(async () => {
  pair = await generateKeyPair("RS256");
});

function issue({ from = issuer, to = audience, expiry = "5m" } = {}) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(from)
    .setAudience(to)
    .setSubject("nova-user")
    .setExpirationTime(expiry)
    .sign(pair.privateKey);
}

describe("Cloudflare Access administration boundary", () => {
  it("requires an HTTPS team address and application audience", () => {
    expect(accessSettings({})).toBeUndefined();
    expect(accessSettings({ CF_ACCESS_TEAM_URL: "https://example.org", CF_ACCESS_AUD: audience })).toBeUndefined();
    expect(accessSettings({ CF_ACCESS_TEAM_URL: issuer, CF_ACCESS_AUD: " " })).toBeUndefined();
    expect(accessSettings({ CF_ACCESS_TEAM_URL: `${issuer}/`, CF_ACCESS_AUD: audience })).toEqual({ issuer, audience });
  });

  it("accepts a current, signed assertion for NOVA", async () => {
    expect(await verifyAccess(await issue(), { issuer, audience }, pair.publicKey)).toBe(true);
  });

  it("rejects absent, expired, wrong-issuer, wrong-app and wrongly signed assertions", async () => {
    const unrelated = await generateKeyPair("RS256");
    const options = { issuer, audience };
    const assertions = await Promise.all([
      issue({ expiry: 1 }),
      issue({ from: "https://another-team.cloudflareaccess.com" }),
      issue({ to: "different-application" }),
    ]);
    for (const token of [null, "not-a-token", ...assertions]) {
      expect(await verifyAccess(token, options, pair.publicKey)).toBe(false);
    }
    expect(await verifyAccess(await issue(), options, unrelated.publicKey)).toBe(false);
  });
});
