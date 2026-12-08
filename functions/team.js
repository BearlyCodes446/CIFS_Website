import { getContent } from "../lib/content.js";
import { teamPage, html } from "../lib/pages.js";

export async function onRequestGet({ env, request }) {
  return html(teamPage(await getContent(env), new URL(request.url)));
}
