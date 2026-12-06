// Local test mode, offered only on localhost: reads the data files from the folder this page is served from and
// publishes by writing them back through tools/serve.py, which accepts PUT for data files and pictures and DELETE for
// pictures. Nothing goes to GitHub. It behaves like GitHub mode, including stopping when a file changed meanwhile.
(function () {
  var ZA = window.ZA;

  function get(path) {
    return fetch('../' + path, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw Object.assign(new Error('../' + path + ' answered ' + r.status), { status: r.status });
      return r.text();
    });
  }

  function send(method, path, body) {
    return fetch('../' + path, { method: method, body: body }).then(function (r) {
      if (r.ok) return;
      // the server answered no, and will again: it cannot save (an older serve.py, or another server altogether) or
      // it refuses (the editor was not opened as http://localhost)
      throw Object.assign(new Error(r.status === 501 || r.status === 405
        ? 'This preview server cannot save files. Stop it and start it again with tools/serve.py (see admin/README.md)'
        : method + ' ' + path + ' answered ' + r.status + (r.status === 403 ? ' (only allowed from http://localhost)' : '')),
      { stuck: true });
    });
  }

  ZA.local = {
    load: async function (names) {
      var texts = {};
      await Promise.all(names.map(async function (n) { texts[n] = await get('data/' + n + '.json'); }));
      return texts;
    },

    exists: async function (path) {
      return (await fetch('../' + path, { method: 'HEAD', cache: 'no-store' })).ok;
    },

    publish: async function (c) {
      var clash = [];
      await Promise.all(Object.keys(c.files).map(async function (p) {
        // a file that is gone counts as changed; a read that failed stops the publish
        var now = await get(p).catch(function (e) { if (e.status === 404) return null; throw e; });
        if (now !== c.bases[p]) clash.push(p);
      }));
      if (clash.length) throw Object.assign(new Error('changed on disk meanwhile'), { conflict: clash });
      var gone = await ZA.store.unused(c, get);
      // pictures first, so a data file never points at a picture that is not there yet
      for (var q in c.images) await send('PUT', q, c.images[q]);
      for (var p in c.files) await send('PUT', p, c.files[p]);
      for (var i = 0; i < gone.length; i++) {
        if (await this.exists(gone[i])) await send('DELETE', gone[i]);
      }
      return null;
    }
  };
})();
