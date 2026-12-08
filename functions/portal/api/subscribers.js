import { listSubscribers, deleteSubscriber } from "../../../lib/subscribers.js";

export async function onRequestGet({ env }) {
  return Response.json(await listSubscribers(env));
}

export async function onRequestDelete({ request, env }) {
  const { email } = await request.json().catch(() => ({}));
  if (!email) return new Response("No email address given.", { status: 400 });
  await deleteSubscriber(env, email);
  return Response.json({ ok: true });
}
