const CDN_MAPPINGS = [
  {
    prefix: "/uv/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/",
    ],
  },
  {
    prefix: "/scramjet/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@mercuryworkshop/scramjet@1.1.0/dist/",
    ],
  },
  {
    prefix: "/baremux/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.9/dist/",
    ],
  },
  {
    prefix: "/libcurl/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@mercuryworkshop/libcurl-transport@1/dist/",
    ],
  },
  {
    prefix: "/epoxy/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2/dist/",
    ],
  },
];

function applyProxyHeaders(pathname, originalHeaders) {
  const headers = new Headers(originalHeaders);
  if (pathname.endsWith(".js") || pathname.endsWith(".mjs")) {
    headers.set("Content-Type", "application/javascript; charset=utf-8");
    headers.set("Service-Worker-Allowed", "/");
  } else if (pathname.endsWith(".wasm")) {
    headers.set("Content-Type", "application/wasm");
  }
  if (pathname === "/sw.js") {
    headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let response = await env.ASSETS.fetch(request);

    if (response.status === 404) {
      if (url.pathname === "/libcurl.wasm") {
        const wasmRes = await fetch(
          "https://cdn.jsdelivr.net/npm/@mercuryworkshop/libcurl-transport@1/dist/libcurl.wasm"
        );
        if (wasmRes.ok) {
          response = wasmRes;
        }
      } else {
        const match = CDN_MAPPINGS.find((m) => url.pathname.startsWith(m.prefix));
        if (match) {
          const relativePath = url.pathname.slice(match.prefix.length);
          for (const base of match.upstreams) {
            const cdnResponse = await fetch(base + relativePath);
            if (cdnResponse.ok) {
              response = cdnResponse;
              break;
            }
          }
        }
      }
    }

    const headers = applyProxyHeaders(url.pathname, response.headers);

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
