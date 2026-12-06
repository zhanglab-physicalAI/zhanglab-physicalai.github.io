// Sign-in helper for the site editor (admin/), run as a Cloudflare Worker on the free plan.
// GitHub hands out a sign-in token only to a server that knows the GitHub App's client secret, and a page on GitHub Pages
// cannot keep a secret. So the editor sends GitHub's one-time code here, this worker adds the secret and asks GitHub for
// the token, and passes GitHub's answer straight back. It stores nothing and serves nothing else.
//
// Settings, in the Cloudflare dashboard under this worker > Settings > Variables and secrets:
//   GITHUB_CLIENT_ID      the GitHub App's Client ID (type: text)
//   GITHUB_CLIENT_SECRET  a client secret generated on the GitHub App's page (type: secret)
//   ALLOWED_ORIGINS       the sites whose editor may use it, comma-separated, e.g.
//                         https://zhanglab-physicalai.github.io,http://localhost:8001
// Setup and renewal steps: admin/README.md.

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).includes(origin);
    const cors = allowed
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
      : {};
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: cors });

    const path = new URL(request.url).pathname;
    if (!allowed || request.method !== 'POST' || (path !== '/token' && path !== '/refresh')) {
      return new Response('Not found', { status: 404, headers: cors });
    }

    const body = await request.json();
    const ask = { client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET };
    if (path === '/token') {
      // the code from GitHub's sign-in page, plus the PKCE verifier only the editor that started the sign-in knows
      Object.assign(ask, { code: body.code, code_verifier: body.code_verifier, redirect_uri: body.redirect_uri });
    } else {
      // tokens last 8 hours; the editor renews them with the refresh token, which lasts 6 months
      Object.assign(ask, { grant_type: 'refresh_token', refresh_token: body.refresh_token });
    }
    const answer = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(ask),
    });
    return new Response(await answer.text(), { status: answer.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  },
};
