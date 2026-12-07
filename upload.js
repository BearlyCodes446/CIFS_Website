// Stores a photo (already resized in the browser) in Cloudflare R2.
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function onRequestPost({ request, env }) {
  const type = request.headers.get("content-type");
  if (!TYPES[type]) return new Response("Please upload a JPEG, PNG or WebP image.", { status: 415 });
  const body = await request.arrayBuffer();
  if (body.byteLength > 5_000_000) return new Response("That image is too large (5 MB maximum).", { status: 413 });
  const key = `uploads/${crypto.randomUUID()}.${TYPES[type]}`;
  await env.PHOTOS.put(key, body, { httpMetadata: { contentType: type } });
  return Response.json({ key });
}
