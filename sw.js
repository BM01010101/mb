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

const SERIALIZED_SCRAMJET_CONFIG = {
  prefix: "/scramjet/",
  files: {
    wasm: "/scramjet/scramjet.wasm.wasm",
    all: "/scramjet/scramjet.all.js",
    sync: "/scramjet/scramjet.sync.js",
  },
  flags: {
    serviceworkers: true,
    syncxhr: true,
    strictRewrites: true,
    rewriterLogs: false,
    captureErrors: true,
    cleanErrors: false,
    scramitize: false,
    sourcemaps: true,
    destructureRewrites: false,
    interceptDownloads: false,
    allowInvalidJs: true,
    allowFailedSyncV2: false,
  },
  siteFlags: {},
  codec: {
    encode:
      "(url) => { if (!url) return url; return encodeURIComponent(String(url).split('').map((c, i) => i % 2 ? String.fromCharCode(c.charCodeAt(0) ^ 2) : c).join('')); }",
    decode:
      "(url) => { if (!url) return url; return decodeURIComponent(String(url)).split('').map((c, i) => i % 2 ? String.fromCharCode(c.charCodeAt(0) ^ 2) : c).join(''); }",
  },
};

self.__scramjet$config = {
  ...SERIALIZED_SCRAMJET_CONFIG,
  codec: {
    encode: (url) => {
      if (!url) return url;
      return encodeURIComponent(
        String(url)
          .split("")
          .map((c, i) => (i % 2 ? String.fromCharCode(c.charCodeAt(0) ^ 2) : c))
          .join("")
      );
    },
    decode: (url) => {
      if (!url) return url;
      return decodeURIComponent(String(url))
        .split("")
        .map((c, i) => (i % 2 ? String.fromCharCode(c.charCodeAt(0) ^ 2) : c))
        .join("");
    },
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

function writeDefaultConfig(db, done) {
  try {
    const tx = db.transaction("config", "readwrite");
    tx.objectStore("config").put(SERIALIZED_SCRAMJET_CONFIG, "config");
    tx.oncomplete = () => {
      db.close();
      done();
    };
    tx.onerror = () => {
      db.close();
      done();
    };
  } catch (_) {
    db.close();
    done();
  }
}

function resetAndSeedScramjetIdb() {
  return new Promise((resolve) => {
    try {
      const delReq = indexedDB.deleteDatabase("$scramjet");
      delReq.onsuccess = delReq.onerror = delReq.onblocked = () => {
        const openReq = indexedDB.open("$scramjet", 1);
        openReq.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains("config")) {
            db.createObjectStore("config");
          }
        };
        openReq.onsuccess = (e) => writeDefaultConfig(e.target.result, resolve);
        openReq.onerror = () => resolve();
      };
    } catch (_) {
      resolve();
    }
  });
}

function ensureScramjetIdbConfig() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("$scramjet");
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("config")) {
          db.createObjectStore("config");
        }
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("config")) {
          db.close();
          resetAndSeedScramjetIdb().then(resolve);
          return;
        }
        const tx = db.transaction("config", "readonly");
        const getReq = tx.objectStore("config").get("config");
        getReq.onsuccess = () => {
          const val = getReq.result;
          db.close();
          if (val && val.prefix && val.codec && typeof val.codec.encode === "string") {
            resolve();
          } else {
            resetAndSeedScramjetIdb().then(resolve);
          }
        };
        getReq.onerror = () => {
          db.close();
          resetAndSeedScramjetIdb().then(resolve);
        };
      };
      req.onerror = () => resetAndSeedScramjetIdb().then(resolve);
    } catch (_) {
      resolve();
    }
  });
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
  event.waitUntil(
    (async () => {
      await resetAndSeedScramjetIdb();
      await self.clients.claim();
    })()
  );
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
          await ensureScramjetIdbConfig();
          await scramjet.loadConfig();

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
