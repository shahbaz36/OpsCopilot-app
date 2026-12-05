const STATIC_ASSET_EXT_RE = /\.[a-z0-9]{1,8}$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      const apiOrigin = String(env.API_ORIGIN || "")
        .trim()
        .replace(/\/+$/, "");

      if (!apiOrigin) {
        return new Response(
          JSON.stringify({
            success: false,
            message:
              "API_ORIGIN is not configured in Cloudflare Pages environment variables.",
          }),
          {
            status: 502,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      const targetUrl = `${apiOrigin}${url.pathname}${url.search}`;
      const headers = new Headers(request.headers);
      headers.delete("host");
      headers.set("x-forwarded-host", url.host);
      headers.set("x-forwarded-proto", url.protocol.replace(":", ""));

      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const upstreamRequest = new Request(targetUrl, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        ...(hasBody && request.body ? { duplex: "half" } : {}),
        redirect: "manual",
      });

      const upstreamResponse = await fetch(upstreamRequest);
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: upstreamResponse.headers,
      });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return assetResponse;
    }

    if (
      url.pathname.startsWith("/assets/") ||
      STATIC_ASSET_EXT_RE.test(url.pathname)
    ) {
      return assetResponse;
    }

    const indexUrl = new URL("/index.html", url.origin);
    const indexResponse = await env.ASSETS.fetch(new Request(indexUrl, request));
    return new Response(indexResponse.body, {
      status: 200,
      headers: indexResponse.headers,
    });
  },
};
