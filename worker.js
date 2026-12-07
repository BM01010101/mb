export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const response = await env.ASSETS.fetch(request);

    // Clone headers so we can safely modify them
    const headers = new Headers(response.headers);

    // Ensure Service Workers & proxy scripts have valid JS MIME types and root scope permission
    if (url.pathname.endsWith(".js") || url.pathname.endsWith(".mjs")) {
      headers.set("Content-Type", "application/javascript; charset=utf-8");
      headers.set("Service-Worker-Allowed", "/");
    }

    // Ensure WebAssembly modules (used by libcurl / scramjet / bare-mux) have the right MIME type
    if (url.pathname.endsWith(".wasm")) {
      headers.set("Content-Type", "application/wasm");
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
