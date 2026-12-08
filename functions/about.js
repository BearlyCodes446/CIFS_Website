import { getContent } from "../lib/content.js";
import { aboutPage, html } from "../lib/pages.js";

export async function onRequestGet({ env, request }) {
  return html(aboutPage(await getContent(env), new URL(request.url)));
}
