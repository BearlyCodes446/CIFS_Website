// Serves uploaded photos from Cloudflare R2.
export async function onRequestGet({ params, env }) {
  const key = [].concat(params.path).join("/");
  const obj = /^uploads\/[\w-]+\.(jpg|png|webp)$/.test(key) ? await env.PHOTOS.get(key) : null;
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "content-type": obj.httpMetadata?.contentType || "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",
      etag: obj.httpEtag,
    },
  });
}
