// Newsletter sign-ups, stored in Cloudflare KV as one key per email address.
// Only signed-in board members can list or delete them (portal API).
const PREFIX = "sub:";
export const STATUSES = ["Undergraduate", "Graduate", "Alumni", "Other"];
export const SCHOOLS = [
  "School of Professional Studies", "Columbia College", "School of Engineering and Applied Science",
  "School of General Studies", "Barnard College", "Columbia Business School",
  "School of International and Public Affairs", "Other Columbia school", "Not at Columbia",
];

const clean = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);

// Returns { ok: true } or { error: "<code>" }.
export async function subscribe(env, form, ip) {
  if (clean(form.get("company"), 10)) return { ok: true }; // hidden field: bots fill it, people don't
  const email = clean(form.get("email"), 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "email" };

  // At most 5 sign-ups a minute from one address.
  const rlKey = `rl:sub:${ip || "unknown"}`;
  const count = Number(await env.CONTENT.get(rlKey)) || 0;
  if (count >= 5) return { error: "busy" };
  await env.CONTENT.put(rlKey, String(count + 1), { expirationTtl: 60 });

  const existing = await env.CONTENT.getWithMetadata(PREFIX + email);
  const status = STATUSES.includes(form.get("status")) ? form.get("status") : "";
  const school = SCHOOLS.includes(form.get("school")) ? form.get("school") : "";
  const meta = {
    name: clean(form.get("name"), 120),
    status,
    school,
    createdAt: existing.metadata?.createdAt || new Date().toISOString(),
  };
  await env.CONTENT.put(PREFIX + email, "1", { metadata: meta });
  return { ok: true };
}

export async function listSubscribers(env) {
  const out = [];
  let cursor;
  do {
    const page = await env.CONTENT.list({ prefix: PREFIX, cursor });
    for (const k of page.keys) out.push({ email: k.name.slice(PREFIX.length), ...k.metadata });
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export async function deleteSubscriber(env, email) {
  await env.CONTENT.delete(PREFIX + String(email || "").toLowerCase());
}
