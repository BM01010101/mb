/* Service Worker for Metallic STEM Workspace (Scramjet v1.1.0 + Ultraviolet v3 + BareMux + Libcurl/Epoxy) */
importScripts(
  "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js",
  "https://cdn.jsdelivr.net/npm/@mercuryworkshop/scramjet@1.1.0/dist/scramjet.all.js"
);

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

self.__scramjet$config = {
  prefix: "/scramjet/",
  files: {
    wasm: "/scramjet/scramjet.wasm.wasm",
    all: "/scramjet/scramjet.all.js",
    sync: "/scramjet/scramjet.sync.js",
  },
};

importScripts("https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.sw.js");

const uv = new UVServiceWorker();

let scramjet = null;
try {
  if (typeof $scramjetLoadWorker === "function") {
    const { ScramjetServiceWorker } = $scramjetLoadWorker();
    scramjet = new ScramjetServiceWorker();
  }
} catch (err) {
  console.error("Scramjet worker init failed:", err);
}

const SCRAMJET_CDN_BASE = "https://cdn.jsdelivr.net/npm/@mercuryworkshop/scramjet@1.1.0/dist/";
const SCRAMJET_STATIC_FILES = new Set([
  "/scramjet/scramjet.all.js",
  "/scramjet/scramjet.wasm.wasm",
  "/scramjet/scramjet.sync.js",
  "/scramjet/scramjet.worker.js",
  "/scramjet/scramjet.client.js",
  "/scramjet/scramjet.shared.js",
]);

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

function proxyCdnAsset(targetUrl, pathname) {
  return fetch(targetUrl).then((res) => {
    const headers = new Headers(res.headers);
    if (pathname.endsWith(".js") || pathname.endsWith(".mjs")) {
      headers.set("Content-Type", "application/javascript; charset=utf-8");
    } else if (pathname.endsWith(".wasm")) {
      headers.set("Content-Type", "application/wasm");
    }
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers,
    });
  });
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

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

    if (url.pathname === "/libcurl.wasm") {
      event.respondWith(
        proxyCdnAsset(
          "https://cdn.jsdelivr.net/npm/@mercuryworkshop/libcurl-transport@1/dist/libcurl.wasm",
          url.pathname
        )
      );
      return;
    }

    if (SCRAMJET_STATIC_FILES.has(url.pathname)) {
      const rel = url.pathname.slice("/scramjet/".length);
      event.respondWith(proxyCdnAsset(SCRAMJET_CDN_BASE + rel, url.pathname));
      return;
    }
  }

  if (uv.route(event)) {
    event.respondWith(
      (async () => {
        try {
          return await uv.fetch(event);
        } catch (err) {
          if (String(err).includes("wasm not loaded yet")) {
            await new Promise((r) => setTimeout(r, 350));
            return await uv.fetch(event);
          }
          throw err;
        }
      })()
    );
    return;
  }

  if (scramjet && url.origin === self.location.origin && url.pathname.startsWith("/scramjet/")) {
    event.respondWith(
      (async () => {
        try {
          await scramjet.loadConfig();
          if (scramjet.config) {
            self.__scramjet$config = { ...self.__scramjet$config, ...scramjet.config };
          } else {
            scramjet.config = self.__scramjet$config;
          }

          if (scramjet.route(event)) {
            return await scramjet.fetch(event);
          }
          return await fetch(event.request);
        } catch (err) {
          return new Response(
            `<!DOCTYPE html><html><body style="background:#0b0d11;color:#f87171;font-family:monospace;padding:24px;"><h3>Scramjet Worker Error</h3><pre style="white-space:pre-wrap;color:#e2e8f0;">${String(err && err.stack ? err.stack : err)}</pre></body></html>`,
            { status: 500, headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }
      })()
    );
    return;
  }

  if (url.origin === self.location.origin) {
    const match = CDN_ROUTES.find((r) => url.pathname.startsWith(r.prefix));
    if (match) {
      const rel = url.pathname.slice(match.prefix.length);
      event.respondWith(proxyCdnAsset(match.base + rel, url.pathname));
      return;
    }
  }
});
