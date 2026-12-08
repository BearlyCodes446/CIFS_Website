import { getContent } from "../lib/content.js";
import { getInvolvedPage, html } from "../lib/pages.js";

export async function onRequestGet({ env, request }) {
  return html(getInvolvedPage(await getContent(env), new URL(request.url)));
}
