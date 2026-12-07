// The public front door: ecole.thoufeekxlabs.com -> the school machine, through Cloudflare.
// It forwards every request to the tunnel's hidden origin name and adds the shared key, so the
// app only answers traffic that came through here. It stores nothing. It also:
//  - removes any analytics script in the page (Cloudflare's own Web Analytics script is added after
//    this Worker, so it can't be removed here; the app's CSP blocks it and it sends nothing: NOTES 24),
//  - shows a calm "back in a moment" page if the school machine is restarting or offline,
//    instead of Cloudflare's error page (which names the hidden origin).
const DOWN_PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="10">
<title>École locale · back in a moment</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#faf8f4;color:#1d2433;
font:17px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;padding:24px}
.m{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#2f5bd3;color:#fff;font-weight:700;font-size:22px}
h1{font-size:24px;margin:16px 0 8px}p{color:#4a5468;margin:4px 0}</style></head>
<body><main><span class="m">É</span><h1>Back in a moment</h1>
<p>The school's tutor is restarting. This page tries again by itself.</p>
<p lang="fr">Le tuteur redémarre. Cette page réessaie toute seule.</p></main></body></html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, env.ORIGIN);
    const headers = new Headers(request.headers);
    headers.set("x-proxy-key", env.PROXY_KEY);
    headers.set("x-client-ip", request.headers.get("cf-connecting-ip") ?? "");
    let res;
    try {
      res = await fetch(target, {
        method: request.method,
        headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
        redirect: "manual",
      });
    } catch {
      res = null;
    }
    if (!res || res.status === 502 || res.status === 503 || res.status === 504 || res.status === 530) {
      const wantsPage = (request.headers.get("accept") ?? "").includes("text/html");
      return wantsPage
        ? new Response(DOWN_PAGE, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "10", "cache-control": "no-store" } })
        : new Response(JSON.stringify({ error: "restarting" }), { status: 503, headers: { "content-type": "application/json", "retry-after": "10" } });
    }
    const out = new Response(res.body, res);
    if ((res.headers.get("content-type") ?? "").includes("text/html")) {
      return new HTMLRewriter()
        .on('script[src*="cloudflareinsights"]', { element: (el) => el.remove() })
        .transform(out);
    }
    return out;
  },
};
