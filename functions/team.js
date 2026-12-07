import { getContent } from "../lib/content.js";
import { teamPage } from "../lib/pages.js";

export async function onRequestGet({ env }) {
  const content = await getContent(env);
  return new Response(teamPage(content), { headers: { "content-type": "text/html; charset=utf-8" } });
}
