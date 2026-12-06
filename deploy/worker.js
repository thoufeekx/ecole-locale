// The public front door: ecole.thoufeekxlabs.com -> the school machine, through Cloudflare.
// It forwards every request to the tunnel's hidden origin name and adds the shared key, so the
// app only answers traffic that came through here. It stores nothing and changes nothing else.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, env.ORIGIN);
    const headers = new Headers(request.headers);
    headers.set("x-proxy-key", env.PROXY_KEY);
    headers.set("x-client-ip", request.headers.get("cf-connecting-ip") ?? "");
    const res = await fetch(target, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });
    return new Response(res.body, res);
  },
};
