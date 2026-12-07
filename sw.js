/* Service Worker for Metallic STEM Workspace (Ultraviolet v3 + BareMux + Libcurl/Epoxy) */
importScripts("https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js");

const UV_CONFIG_CODE = `self.__uv$config = {
  prefix: "/uv/service/",
  encodeUrl: Ultraviolet.codec.xor.encode,
  decodeUrl: Ultraviolet.codec.xor.decode,
  handler: "/uv/uv.handler.js",
  client: "/uv/uv.client.js",
  bundle: "/uv/uv.bundle.js",
  config: "/uv/uv.config.js",
  sw: "/uv/uv.sw.js",
};`;

self.__uv$config = {
  prefix: "/uv/service/",
  encodeUrl: Ultraviolet.codec.xor.encode,
  decodeUrl: Ultraviolet.codec.xor.decode,
  handler: "/uv/uv.handler.js",
  client: "/uv/uv.client.js",
  bundle: "/uv/uv.bundle.js",
  config: "/uv/uv.config.js",
  sw: "/uv/uv.sw.js",
};

importScripts("https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.sw.js");

const uv = new UVServiceWorker();

const CDN_ROUTES = [
  {
    prefix: "/uv/",
    base: "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/",
  },
  {
    prefix: "/baremux/",
    base: "https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.9/dist/",
  },
  {
    prefix: "/libcurl/",
    base: "https://cdn.jsdelivr.net/npm/@mercuryworkshop/libcurl-transport@1/dist/",
  },
  {
    prefix: "/epoxy/",
    base: "https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2/dist/",
  },
];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (uv.route(event)) {
    event.respondWith(uv.fetch(event));
    return;
  }

  if (url.origin === self.location.origin) {
    if (url.pathname === "/uv/uv.config.js") {
      event.respondWith(
        new Response(UV_CONFIG_CODE, {
          status: 200,
          headers: { "Content-Type": "application/javascript; charset=utf-8" },
        })
      );
      return;
    }

    const match = CDN_ROUTES.find((r) => url.pathname.startsWith(r.prefix));
    if (match) {
      const rel = url.pathname.slice(match.prefix.length);
      event.respondWith(
        fetch(match.base + rel).then((res) => {
          const headers = new Headers(res.headers);
          if (url.pathname.endsWith(".js") || url.pathname.endsWith(".mjs")) {
            headers.set("Content-Type", "application/javascript; charset=utf-8");
          } else if (url.pathname.endsWith(".wasm")) {
            headers.set("Content-Type", "application/wasm");
          }
          return new Response(res.body, {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        })
      );
      return;
    }
  }
});
