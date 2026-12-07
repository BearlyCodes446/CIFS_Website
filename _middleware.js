// Every portal API request must come from a signed-in board member.
import { verifyAccess } from "../../../lib/auth.js";

export async function onRequest(ctx) {
  const user = await verifyAccess(ctx.request, ctx.env);
  if (!user) return new Response("Not signed in. Reload the page to sign in again.", { status: 401 });
  ctx.data.user = user;
  return ctx.next();
}
