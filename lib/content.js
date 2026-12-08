// Site content lives in one JSON document in Cloudflare KV.
// Every save keeps the previous version, so the last 10 can be restored.
import { DEFAULT_CONTENT } from "./defaults.js";

const KEY = "content";
const PREFIX = "history:";
const KEEP = 10;

export async function getContent(env) {
  return normalize(await env.CONTENT.get(KEY, "json"));
}

// The first version of the site shipped placeholder text and made-up firm names.
// They are treated as missing, so they never show on the public site.
const isPlaceholder = (s) => typeof s === "string" && /^placeholder\b/i.test(s.trim());
const OLD_SAMPLE_FIRMS = new Set(["Placeholder Capital", "Example Partners", "Sample & Co.", "Demo Securities", "Model Asset Management", "Specimen Bank"]);

// Fills in any field the saved content doesn't have yet (for example, fields added
// in a later version of the site), so older saved content keeps working.
export function normalize(saved) {
  const d = structuredClone(DEFAULT_CONTENT);
  if (!saved) return d;
  const club = { ...d.club };
  for (const [k, v] of Object.entries(saved.club || {})) {
    // Empty text falls back to the standard wording rather than leaving a gap.
    if (v !== undefined && v !== null && !isPlaceholder(v) && !(typeof v === "string" && !v.trim())) club[k] = v;
  }
  const whatWeDo = (club.whatWeDo || []).filter((w) => !isPlaceholder(w.text) && !isPlaceholder(w.title));
  club.whatWeDo = whatWeDo.length ? whatWeDo : d.club.whatWeDo;
  club.firms = (club.firms || []).filter((f) => !OLD_SAMPLE_FIRMS.has(f));
  return {
    ...saved,
    club,
    board: Array.isArray(saved.board) ? saved.board.filter((m) => !isPlaceholder(m.name)) : d.board,
    positions: Array.isArray(saved.positions) ? saved.positions : d.positions,
    pastEvents: Array.isArray(saved.pastEvents) ? saved.pastEvents.filter((e) => !isPlaceholder(e.title)) : d.pastEvents,
  };
}

export function validate(c) {
  if (!c || typeof c !== "object" || !c.club || typeof c.club !== "object" ||
      !Array.isArray(c.board) || !Array.isArray(c.pastEvents) ||
      (c.positions !== undefined && !Array.isArray(c.positions))) {
    return "Content is missing required sections.";
  }
  if (JSON.stringify(c).length > 1_000_000) return "Content is too large.";
  return null;
}

// Returns { meta } on success or { conflict: true } if someone else saved first.
export async function saveContent(env, content, email, { force = false } = {}) {
  const current = await env.CONTENT.get(KEY);
  const currentMeta = current ? JSON.parse(current)._meta || null : null;
  if (!force && currentMeta && content._meta?.updatedAt !== currentMeta.updatedAt) {
    return { conflict: true };
  }
  if (current) {
    // Keys count down over time, so the newest version sorts first.
    const key = PREFIX + String(1e13 - Date.now()).padStart(13, "0");
    await env.CONTENT.put(key, current, { metadata: currentMeta || {} });
    const { keys } = await env.CONTENT.list({ prefix: PREFIX });
    await Promise.all(keys.slice(KEEP).map((k) => env.CONTENT.delete(k.name)));
  }
  const meta = { updatedAt: new Date().toISOString(), updatedBy: email };
  await env.CONTENT.put(KEY, JSON.stringify({ ...content, _meta: meta }));
  return { meta };
}

export async function listHistory(env) {
  const { keys } = await env.CONTENT.list({ prefix: PREFIX });
  return keys.slice(0, KEEP).map((k) => ({ key: k.name, ...k.metadata }));
}

export async function restoreVersion(env, key, email) {
  if (typeof key !== "string" || !key.startsWith(PREFIX)) return false;
  const version = await env.CONTENT.get(key, "json");
  if (!version) return false;
  await saveContent(env, version, email, { force: true });
  return true;
}
