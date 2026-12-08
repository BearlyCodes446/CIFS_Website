// Newsletter sign-up form. Works without JavaScript: it redirects back to the page
// the form was on, with the result in the address so the page can show a message.
import { subscribe } from "../../lib/subscribers.js";

export async function onRequestPost({ request, env }) {
  const form = await request.formData().catch(() => new FormData());
  const result = await subscribe(env, form, request.headers.get("CF-Connecting-IP"));
  const back = new URL(request.headers.get("Referer") || "/", request.url);
  if (back.origin !== new URL(request.url).origin) back.href = new URL("/", request.url).href;
  back.search = result.ok ? "?subscribed=1" : `?subscribe_error=${result.error}`;
  back.hash = "newsletter";
  return Response.redirect(back.href, 303);
}
