const CDN_MAPPINGS = [
  {
    prefix: "/uv/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet/dist/",
    ],
  },
  {
    prefix: "/scramjet/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@petezah-games/scramjet/dist/",
      "https://cdn.jsdelivr.net/gh/Destroyed12121/Staticsj@main/JS/",
    ],
  },
  {
    prefix: "/baremux/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux/dist/",
    ],
  },
  {
    prefix: "/libcurl/",
    upstreams: [
      "https://cdn.jsdelivr.net/npm/@mercuryworkshop/libcurl-transport/dist/",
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
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let response = await env.ASSETS.fetch(request);

    // Automatically serve missing proxy engine files from the CDN under your own origin
    if (response.status === 404) {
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

    const headers = applyProxyHeaders(url.pathname, response.headers);

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
