import { getContent, saveContent, validate } from "../../../lib/content.js";

export async function onRequestGet({ env, data }) {
  return Response.json({ content: await getContent(env), user: data.user.email });
}

export async function onRequestPut({ request, env, data }) {
  const content = await request.json().catch(() => null);
  const error = validate(content);
  if (error) return new Response(error, { status: 400 });
  const result = await saveContent(env, content, data.user.email);
  if (result.conflict) {
    return new Response("Someone else saved changes since you opened the portal. Copy any edits you need, then reload the page.", { status: 409 });
  }
  return Response.json(result);
}
