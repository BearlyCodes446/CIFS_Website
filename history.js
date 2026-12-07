import { listHistory, restoreVersion } from "../../../lib/content.js";

export async function onRequestGet({ env }) {
  return Response.json(await listHistory(env));
}

export async function onRequestPost({ request, env, data }) {
  const { key } = await request.json().catch(() => ({}));
  const ok = await restoreVersion(env, key, data.user.email);
  return ok ? Response.json({ ok: true }) : new Response("That version was not found.", { status: 404 });
}
