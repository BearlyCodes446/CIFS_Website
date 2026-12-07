// Checks that a request to the portal API was signed in through Cloudflare Access.
// Access already blocks visitors at the edge; this second check means the API
// stays closed even if Access is misconfigured or a preview URL is left open.
const keys = new Map();

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(b64url(s)));

export async function verifyAccess(request, env) {
  if (env.DEV_ALLOW_UNAUTH === "true") return { email: "local-dev" };
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const issuer = (env.ACCESS_TEAM_DOMAIN || "").replace(/\/$/, "");
  if (!token || !issuer.startsWith("https://") || !env.ACCESS_AUD) return null;
  try {
    const [h, p, sig] = token.split(".");
    const header = json(h);
    const payload = json(p);
    const aud = [].concat(payload.aud);
    if (header.alg !== "RS256" || payload.iss !== issuer || !aud.includes(env.ACCESS_AUD) ||
        payload.exp < Date.now() / 1000) return null;
    const key = await getKey(issuer, header.kid);
    const ok = key && await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(sig),
      new TextEncoder().encode(`${h}.${p}`));
    return ok ? { email: payload.email || "board member" } : null;
  } catch {
    return null;
  }
}

async function getKey(issuer, kid) {
  if (!keys.has(kid)) {
    const res = await fetch(`${issuer}/cdn-cgi/access/certs`);
    for (const jwk of (await res.json()).keys || []) {
      keys.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    }
  }
  return keys.get(kid);
}
