// GitHub mode: signs in through the lab's GitHub App and the sign-in helper (admin/sign-in-worker.js), reads the data
// files from GitHub itself rather than the published site (which lags behind by up to ten minutes), and publishes
// all changes as one commit. How the pieces fit together: admin/README.md.
(function () {
  var ZA = window.ZA, C = ZA.config;
  var API = 'https://api.github.com', REPO = API + '/repos/' + C.owner + '/' + C.repo;
  var KEY = 'zl-admin-github';   // the sign-in, in this browser's localStorage
  var START = 'zl-admin-signin'; // what a sign-in in progress must find again when GitHub sends the browser back
  var renewing = null, paths = null;

  function here() { return location.origin + location.pathname; }

  function b64url(bytes) {
    return btoa(String.fromCharCode.apply(null, new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function signedOut(message) {
    localStorage.removeItem(KEY);
    return Object.assign(new Error(message), { signedOut: true });
  }

  // GitHub's answer comes back through the helper; tokens last 8 hours and are renewed with the refresh token (6 months)
  async function helper(path, body) {
    var r = await fetch(C.helper.replace(/\/$/, '') + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    var t = await r.json().catch(function () { return {}; });
    if (!r.ok || !t.access_token) throw new Error(t.error_description || t.error || 'the sign-in helper answered ' + r.status);
    localStorage.setItem(KEY, JSON.stringify({
      access: t.access_token, refresh: t.refresh_token, expires: t.expires_in ? Date.now() + t.expires_in * 1000 : 0
    }));
  }

  async function token(force) {
    var t = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!t) throw signedOut('Please sign in.');
    // renewed five minutes early so a publish never starts on a token about to run out; a refresh token works once,
    // so calls that need a new token at the same moment share one renewal
    if (force || (t.expires && Date.now() > t.expires - 5 * 60 * 1000)) {
      renewing = renewing || helper('/refresh', { refresh_token: t.refresh }).finally(function () { renewing = null; });
      try { await renewing; } catch (e) {
        throw signedOut('Your sign-in has run out. Please sign in again; your unpublished changes are kept.');
      }
      t = JSON.parse(localStorage.getItem(KEY));
    }
    return t.access;
  }

  async function api(method, url, body, raw) {
    for (var attempt = 0; ; attempt++) {
      var r = await fetch(/^https:/.test(url) ? url : REPO + url, {
        method: method,
        cache: 'no-cache',
        headers: {
          Authorization: 'Bearer ' + await token(attempt > 0),
          Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        body: body && JSON.stringify(body)
      });
      // a token GitHub no longer accepts (revoked, or the clock was off) gets one renewal before giving up
      if (r.status === 401 && attempt === 0) continue;
      if (r.status === 401) throw signedOut('GitHub no longer accepts your sign-in. Please sign in again; your unpublished changes are kept.');
      if (!r.ok) {
        var answer = await r.json().catch(function () { return {}; });
        throw Object.assign(new Error('GitHub answered ' + r.status + (answer.message ? ': ' + answer.message : '')), { status: r.status });
      }
      return raw ? r.text() : r.json();
    }
  }

  async function head() { return (await api('GET', '/git/ref/heads/' + C.branch)).object.sha; }

  async function listing(commit) {
    var tree = (await api('GET', '/git/commits/' + commit)).tree.sha;
    paths = new Set((await api('GET', '/git/trees/' + tree + '?recursive=1')).tree.map(function (e) { return e.path; }));
    return tree;
  }

  function base64(blob) {
    return new Promise(function (resolve) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result.slice(r.result.indexOf(',') + 1)); };
      r.readAsDataURL(blob);
    });
  }

  ZA.github = {
    signedIn: function () { return !!localStorage.getItem(KEY); },

    // PKCE: the code GitHub hands back is only good together with a secret that never left this browser
    signIn: async function () {
      var verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
      var state = b64url(crypto.getRandomValues(new Uint8Array(16)));
      var challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      sessionStorage.setItem(START, JSON.stringify({ verifier: verifier, state: state }));
      location.href = 'https://github.com/login/oauth/authorize?' + new URLSearchParams({
        client_id: C.clientId, redirect_uri: here(), state: state, code_challenge: challenge, code_challenge_method: 'S256'
      });
    },

    // back from GitHub's sign-in page with ?code=...&state=... (or ?error=... when the person said no)
    finish: async function () {
      var q = new URLSearchParams(location.search);
      if (!q.has('code') && !q.has('error')) return;
      var started = JSON.parse(sessionStorage.getItem(START) || 'null');
      sessionStorage.removeItem(START);
      history.replaceState(null, '', location.pathname + location.hash);
      // checked first, and GitHub's own words are not shown: anyone can make a link to this page with any ?error text
      if (!started || q.get('state') !== started.state) throw new Error('That sign-in was not started from this page. Please sign in again.');
      if (q.has('error')) throw new Error('Signing in was cancelled on GitHub. Please try again.');
      try {
        await helper('/token', { code: q.get('code'), code_verifier: started.verifier, redirect_uri: here() });
      } catch (e) {
        throw new Error('Signing in did not work: ' + e.message + '. Please try again.');
      }
    },

    signOut: function () { localStorage.removeItem(KEY); },

    user: async function () {
      var u = await api('GET', API + '/user');
      return { login: u.login, name: u.name || u.login, avatar: u.avatar_url };
    },

    // false also when the repository is invisible to this sign-in (no access, or the App is not installed on it)
    canPush: async function () {
      try { return !!(await api('GET', REPO)).permissions.push; } catch (e) {
        if (e.status === 404 || e.status === 403) return false;
        throw e;
      }
    },

    load: async function (names) {
      var at = await head(), texts = {};
      await listing(at);
      await Promise.all(names.map(async function (n) {
        texts[n] = await api('GET', '/contents/data/' + n + '.json?ref=' + at, null, true);
      }));
      return texts;
    },

    exists: function (path) { return paths.has(path); },

    // One commit with every change. If main moved on meanwhile (someone else, or the weekly paper job), the files
    // this publish replaces must still be as they were when the editing began: otherwise publishing stops with
    // e.conflict, the paths that changed, instead of undoing that other change. Other files moving is fine: the
    // commit is then built again on the new main.
    publish: async function (c) {
      for (var tries = 0; tries < 3; tries++) {
        var at = await head(), clash = [];
        var read = function (p) { return api('GET', '/contents/' + p + '?ref=' + at, null, true); };
        await Promise.all(Object.keys(c.files).map(async function (p) {
          // a file that is gone counts as changed; a read that failed (the network, GitHub busy) stops the publish
          var now = await read(p).catch(function (e) { if (e.status === 404) return null; throw e; });
          if (now !== c.bases[p]) clash.push(p);
        }));
        if (clash.length) throw Object.assign(new Error('changed on GitHub meanwhile'), { conflict: clash });
        var gone = await ZA.store.unused(c, read), tree = await listing(at), entries = [];
        for (var p in c.files) {
          entries.push({ path: p, mode: '100644', type: 'blob', sha: (await api('POST', '/git/blobs', { content: c.files[p], encoding: 'utf-8' })).sha });
        }
        for (var q in c.images) {
          entries.push({ path: q, mode: '100644', type: 'blob', sha: (await api('POST', '/git/blobs', { content: await base64(c.images[q]), encoding: 'base64' })).sha });
        }
        gone.forEach(function (d) { if (paths.has(d)) entries.push({ path: d, mode: '100644', type: 'blob', sha: null }); });
        var newTree = await api('POST', '/git/trees', { base_tree: tree, tree: entries });
        var commit = await api('POST', '/git/commits', { message: c.message, tree: newTree.sha, parents: [at] });
        try {
          // force: false, so this only lands if main is still where the commit was built on
          await api('PATCH', '/git/refs/heads/' + C.branch, { sha: commit.sha, force: false });
        } catch (e) {
          // 422 also means a rule of the repository (a protected branch) refused the commit; trying again only helps
          // when main really moved on
          if (e.status === 422 && await head() !== at) continue;
          throw Object.assign(e, { stuck: e.status === 422 });
        }
        Object.keys(c.images).forEach(function (q) { paths.add(q); });
        gone.forEach(function (d) { paths.delete(d); });
        return commit.html_url;
      }
      throw new Error('GitHub kept changing while publishing. Please try again in a minute.');
    }
  };
})();
