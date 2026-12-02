// Cloudflare Worker: proxy first-party de Mixpanel (anti-adblock).
// Ruta: lenincuadra.com/e/*  ->  api-js.mixpanel.com/*  (data center US).
// Los bloqueadores filtran por dominio (*.mixpanel.com); desde el navegador el
// tráfico va a lenincuadra.com/e/..., que no está en ninguna lista.
// Se despliega a mano en el dashboard de Cloudflare (Workers) y se enruta en
// lenincuadra.com/e/*. Ver docs/analytics.md § Proxy anti-adblock.
const UPSTREAM = "api-js.mixpanel.com";
const PREFIX = "/e";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(PREFIX + "/")) return new Response("Not found", { status: 404 });

    const target = new URL(request.url);
    target.hostname = UPSTREAM;
    target.protocol = "https:";
    target.port = "";
    target.pathname = url.pathname.slice(PREFIX.length);

    const headers = new Headers(request.headers);
    headers.set("Host", UPSTREAM);
    // Geolocalización correcta: Mixpanel lee la IP del visitante de estos headers.
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) { headers.set("X-Forwarded-For", ip); headers.set("X-Real-IP", ip); }
    headers.delete("Cookie");

    const upstream = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
    });
    const res = new Response(upstream.body, upstream);
    res.headers.set("Cache-Control", "no-store");
    return res;
  },
};
