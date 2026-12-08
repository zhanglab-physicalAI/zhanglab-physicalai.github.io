// Sets the editor's username and password (setup.html). GitHub makes a new GitHub App for the lab's organization and
// hands this page the App's private key; the key is locked with the username and password typed here, and only the
// locked key leaves this page, as admin/key.json in the repository. Only an owner of the organization can get through
// it, because GitHub asks them to create and install the App. GitHub calls this the "App manifest" flow.
(function () {
  var ZA = window.ZA, C = ZA.config;
  var API = 'https://api.github.com', WEB = 'https://github.com';
  var CODE = 'zl-admin-setup-code';  // sessionStorage: what GitHub swaps for the key, once, within an hour
  var LOCKED = 'zl-admin-setup';     // localStorage: the locked key and the App's short name, until key.json is saved

  function $(s) { return document.querySelector(s); }

  function say(message) {
    $('#msg').textContent = message || '';
    $('#msg').hidden = !message;
  }

  function show(id, message) {
    document.querySelectorAll('section').forEach(function (s) { s.hidden = s.id !== id; });
    say(message);
  }

  function why(e) { return e instanceof TypeError ? 'GitHub could not be reached. Is this computer online?' : e.message; }

  async function create(message) {
    var here = location.origin + location.pathname, state = Array.from(crypto.getRandomValues(new Uint8Array(16))).join('');
    sessionStorage.setItem(CODE, JSON.stringify({ state: state }));
    $('#to-github').action = WEB + '/organizations/' + C.owner + '/settings/apps/new?state=' + state;
    $('#to-github').manifest.value = JSON.stringify({
      name: 'Zhang Lab site editor',
      description: 'Publishes what is changed in the site editor (admin/). Its key is in admin/key.json, locked with the editor\'s password.',
      url: C.site,
      hook_attributes: { url: C.site, active: false },
      redirect_url: here,
      setup_url: here,
      setup_on_update: true,  // so that GitHub comes back here too when the choice of repositories is corrected
      public: false,
      default_permissions: { contents: 'write' }
    });
    document.querySelectorAll('.apps').forEach(function (a) { a.href = WEB + '/organizations/' + C.owner + '/settings/apps'; });
    // asked of the repository, as the website is a minute behind it
    var old = await fetch(API + '/repos/' + C.owner + '/' + C.repo + '/contents/admin/key.json?ref=' + C.branch, { cache: 'no-cache' });
    $('#old').hidden = !old.ok;
    show('create', message);
  }

  $('#reveal').addEventListener('change', function () {
    $('#password').type = $('#again').type = this.checked ? 'text' : 'password';
    // Chrome saves what a visible text box holds to disk, with the tab, unless the box says off
    $('#password').autocomplete = $('#again').autocomplete = this.checked ? 'off' : 'new-password';
  });

  $('#pair').addEventListener('submit', async function (e) {
    e.preventDefault();
    var name = $('#username').value, word = $('#password').value.trim();
    if (word.length < 16) return say('Please use a password of at least 16 characters. The locked key is public, so a short password could be guessed.');
    if (word !== $('#again').value.trim()) return say('The two passwords are not the same.');
    $('#save').disabled = true;
    say();
    try {
      var r = await fetch(API + '/app-manifests/' + JSON.parse(sessionStorage.getItem(CODE)).code + '/conversions', { method: 'POST' });
      if (r.status === 404 || r.status === 422) {
        return await create('GitHub no longer hands out that key (it does so once, within an hour). Delete the App that was just created on GitHub, then start again.');
      }
      if (!r.ok) throw new Error('GitHub answered ' + r.status + '. Please press Save again in a minute.');
      var app = await r.json(), file = await ZA.key.lock(name, word, app.pem, app.client_id);
      file.slug = app.slug;
      localStorage.setItem(LOCKED, JSON.stringify(file));
      sessionStorage.removeItem(CODE);
      // signing in with it now shows that the pair opens the lock, and lets the last step write key.json
      await ZA.github.signIn(name, word, file);
      install();
    } catch (err) {
      say(why(err));
    } finally {
      $('#save').disabled = false;
    }
  });

  function install(message) {
    $('#repo').textContent = C.repo;
    show('install', message);
  }

  $('#to-install').addEventListener('click', function () {
    location.href = WEB + '/apps/' + JSON.parse(localStorage.getItem(LOCKED)).slug + '/installations/new';
  });

  $('#restart').addEventListener('click', function () {
    localStorage.removeItem(LOCKED);
    create('Please delete the App you just created on GitHub (the organization\'s Settings, Developer settings, GitHub Apps), then start again.');
  });

  // asked: someone pressed the button, rather than coming back from GitHub
  async function finish(asked) {
    show('done');
    $('#done-text').textContent = 'Checking with GitHub...';
    try { await save(JSON.parse(localStorage.getItem(LOCKED)), asked); } catch (e) { install(why(e)); }
  }

  async function save(file, asked) {
    var me = await ZA.github.resume();
    if (!me || me.app !== file.app) return install('This browser no longer has the key. Please press "Start again".');
    var note = await ZA.key.note(me.key, me.app), at;
    try { at = await ZA.github.ask('GET', '/installation', note); } catch (e) {
      if (e.status !== 404) throw e;
      return install(asked && 'The key is not on ' + C.repo + ' yet. Please press "Continue to GitHub" and install it there.');
    }
    // whoever has the password can write wherever the App is installed, so it may be on no other repository
    var pass = (await ZA.github.ask('POST', API + '/app/installations/' + at.id + '/access_tokens', note)).token;
    var reach = await ZA.github.ask('GET', API + '/installation/repositories', pass);
    if (reach.total_count > 1) {
      return install('The key can now change ' + reach.total_count + ' repositories of the lab. It must only reach the website\'s. ' +
        'Please go back to GitHub, choose "Only select repositories", leave only ' + C.repo + ', and save.');
    }
    var old = await ZA.github.ask('GET', '/contents/admin/key.json?ref=' + C.branch, pass).catch(function (e) {
      if (e.status !== 404) throw e;
      return {};
    });
    await ZA.github.ask('PUT', '/contents/admin/key.json', pass, {
      message: 'Set the site editor\'s password', branch: C.branch, sha: old.sha, content: btoa(JSON.stringify(file, null, 2) + '\n')
    });
    localStorage.removeItem(LOCKED);
    // App names are unique on GitHub, so another name means that the old App was still there, and with it the old password
    var left = old.content && JSON.parse(atob(old.content)).slug;
    if (left && left !== file.slug) {
      say('The old password keeps working until its App, "' + left + '", is deleted. If you have not done that yet, do it now on ' +
        'GitHub: the organization\'s Settings, Developer settings, GitHub Apps, Edit, Advanced, Delete GitHub App.');
    }
    $('#done-text').textContent = 'Saved. The website takes about a minute to update; please wait here...';
    for (var tries = 0; tries < 60; tries++) {
      await new Promise(function (go) { setTimeout(go, 5000); });
      var live = await fetch(C.site + 'admin/key.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
      if (live.salt !== file.salt) continue;
      $('#done-text').textContent = 'Done. The editor now opens with the username and password you chose, on any computer.';
      $('#open').hidden = false;
      return;
    }
    $('#done-text').textContent = 'The password is saved, but the website has not updated within five minutes. The Actions tab of the repository on GitHub shows why.';
  }

  $('#check').addEventListener('click', function () { finish(true); });

  (async function () {
    var q = new URLSearchParams(location.search), started = JSON.parse(sessionStorage.getItem(CODE) || '{}');
    history.replaceState(null, '', location.pathname);
    if (q.has('code')) {
      if (q.get('state') !== started.state) {
        return create('That App was not started from this page. Please delete it on GitHub, then start again.');
      }
      started.code = q.get('code');
      sessionStorage.setItem(CODE, JSON.stringify(started));
    }
    if (started.code) return show('choose');
    if (localStorage.getItem(LOCKED)) return finish();
    await create();
  })().catch(function (e) { say(why(e)); });
})();
