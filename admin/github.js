// GitHub mode: signs in with the editor's username and password (key.js), reads the data files from GitHub itself rather
// than the published site (which lags behind by up to ten minutes), and publishes all changes as one commit. How the
// pieces fit together: admin/README.md.
(function () {
  var ZA = window.ZA, C = ZA.config;
  var API = 'https://api.github.com', REPO = API + '/repos/' + C.owner + '/' + C.repo;
  var me = null;     // who is signed in: { name, app, key }
  var pass = null;   // the promise of GitHub's token for this hour: { token, expires_at }
  var paths = null;

  // The sign-in stays in this browser until "Sign out". IndexedDB is the one place that can keep a key without this
  // page, or any other, being able to read it.
  function shelf(act) {
    return new Promise(function (resolve, reject) {
      var open = indexedDB.open('zl-admin');
      open.onupgradeneeded = function () { open.result.createObjectStore('sign-in'); };
      open.onerror = function () { reject(open.error); };
      open.onsuccess = function () {
        // some browsers will not keep a key in private windows, and say so by throwing here
        try { var t = open.result.transaction('sign-in', 'readwrite'), r = act(t.objectStore('sign-in')); } catch (e) {
          open.result.close();
          return reject(e);
        }
        t.oncomplete = function () { open.result.close(); resolve(r.result); };
        t.onabort = function () { open.result.close(); reject(t.error); };
      };
    });
  }

  async function ask(method, url, auth, body, raw) {
    var r = await fetch(/^https:/.test(url) ? url : REPO + url, {
      method: method,
      cache: 'no-cache',
      headers: {
        Authorization: 'Bearer ' + auth,
        // no X-GitHub-Api-Version: GitHub refuses a version it has retired (2022-11-28 in March 2028), while requests that
        // name none move on to the next one by themselves
        Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json'
      },
      body: body && JSON.stringify(body)
    });
    if (r.ok) return raw ? r.text() : r.json();
    var answer = await r.json().catch(function () { return {}; });
    throw Object.assign(new Error('GitHub answered ' + r.status + (answer.message ? ': ' + answer.message : '')), { status: r.status });
  }

  // The kept key stays: while a password is being set up it is not installed yet, and setup.js still needs it.
  function refused() {
    me = pass = null;
    return Object.assign(new Error('GitHub does not accept this sign-in. The password may have been changed, or this ' +
      'computer\'s clock may be wrong. Please sign in again; your unpublished changes are kept.'), { signedOut: true });
  }

  // GitHub gives the App a token for one hour. This one only works on the website's repository.
  async function newPass() {
    try {
      var note = await ZA.key.note(me.key, me.app), at = await ask('GET', '/installation', note);
      return await ask('POST', API + '/app/installations/' + at.id + '/access_tokens', note, { repositories: [C.repo] });
    } catch (e) {
      // 404: the App was deleted (that is how a password is changed) or taken off the repository
      throw e.status === 401 || e.status === 404 ? refused() : e;
    }
  }

  // bad: a token GitHub just turned down
  async function token(bad) {
    if (!me) throw Object.assign(new Error('Please sign in.'), { signedOut: true });
    var seen = pass, p = seen && await seen;
    // renewed five minutes early so a publish never starts on a token about to run out; calls that need a new one at
    // the same moment share it
    if (pass === seen && (!p || p.token === bad || Date.now() > Date.parse(p.expires_at) - 5 * 60 * 1000)) {
      var mine = pass = newPass();
      mine.catch(function () { if (pass === mine) pass = null; });
    }
    return (await pass).token;
  }

  async function api(method, url, body, raw) {
    var t = await token();
    try { return await ask(method, url, t, body, raw); } catch (e) {
      if (e.status !== 401) throw e;
    }
    // GitHub can need a few seconds until a brand-new token works everywhere
    var next = await token(t);
    await new Promise(function (go) { setTimeout(go, 3000); });
    try { return await ask(method, url, next, body, raw); } catch (e) {
      throw e.status === 401 ? refused() : e;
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
    ask: ask,

    // who is signed in on this browser from before, if anyone
    resume: async function () {
      me = await shelf(function (s) { return s.get('me'); });
      return me;
    },

    signIn: async function (username, password, file) {
      var key;
      try { key = await ZA.key.unlock(username, password, file); } catch (e) {
        throw new Error('That username or password is not right.');
      }
      pass = null;
      me = { name: username.trim(), app: file.app, key: key };
      // if the browser refuses to keep it (some private windows), the sign-in lasts until the page is closed
      await shelf(function (s) { return s.put(me, 'me'); }).catch(function () {});
      return me;
    },

    signOut: function () {
      me = pass = null;
      return shelf(function (s) { return s.delete('me'); }).catch(function () {});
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
