// The editor's copy of the site's data files. For each file it keeps the text the editing started from (base), the
// newest text seen on the site (now) and the data being edited. Edited files stay in this browser's localStorage and
// new pictures in its Cache Storage until they are published or discarded, so closing the tab loses nothing.
(function () {
  var ZA = window.ZA;
  var KEY, SHELF;   // where the unpublished work is kept, one place for each mode (see start)
  var by = '';      // the GitHub account editing; kept with the work, as a computer may be shared
  var files = {};   // name ("people") -> { base, now, data }
  var images = {};  // path ("img/jane-doe.jpg") -> Blob of a picture not yet published
  var urls = {};    // path -> blob: address the frame and the panel show it from
  var PICTURE = /^[^:]+\.(jpe?g|png|gif|webp)$/i;

  // the same data written with its keys in another order is the same data
  function canon(v) {
    return JSON.stringify(v, function (k, x) {
      return x && typeof x === 'object' && !Array.isArray(x)
        ? Object.keys(x).sort().reduce(function (o, key) { o[key] = x[key]; return o; }, {}) : x;
    });
  }

  function text(name) { return JSON.stringify(files[name].data, null, 2) + '\n'; }

  function changed(name) { return canon(files[name].data) !== canon(JSON.parse(files[name].base)); }

  // every picture path a page's data refers to, once per use
  function refs(v, out) {
    out = out || [];
    if (typeof v === 'string' && PICTURE.test(v)) out.push(v);
    else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { refs(v[k], out); });
    return out;
  }

  function pageData(which) {
    return ZA.pages.map(function (p) { return which === 'data' ? files[p.id].data : JSON.parse(files[p.id][which]); });
  }

  function shelfKey(path) { return new URL('pending/' + path, location.href).href; }

  function keep(path, blob) {
    images[path] = blob;
    urls[path] = URL.createObjectURL(blob);
  }

  function drop(path) {
    URL.revokeObjectURL(urls[path]);
    delete images[path];
    delete urls[path];
    caches.open(SHELF).then(function (c) { c.delete(shelfKey(path)); });
  }

  // New pictures that nothing refers to any more (replaced again, or their page discarded) are not kept. Nor is one
  // whose name the site uses by now: someone else published a picture under it, and publishing would overwrite theirs.
  function prune() {
    var used = refs(pageData('data')), live = refs(pageData('now'));
    Object.keys(images).forEach(function (p) { if (used.indexOf(p) < 0 || live.indexOf(p) >= 0) drop(p); });
  }

  ZA.store = {
    canon: canon,
    refs: refs,
    changed: changed,
    data: function (name) { return files[name].data; },
    base: function (name) { return JSON.parse(files[name].base); },
    url: function (path) { return urls[path]; },
    images: images,
    // whether a picture is on the site or waiting to be published
    has: function (path) { return !!images[path] || refs(pageData('base')).indexOf(path) >= 0; },

    // texts: the site's files as just read; mode: 'github' or 'local'; login: the GitHub account ('' in local mode).
    // Returns the names of files edited here that the site has changed since, and the account that made the kept
    // changes when it is not this one.
    start: async function (texts, mode, login) {
      // edits made in local test mode are kept apart, so they can never be published to the live site
      KEY = 'zl-admin-work-' + mode;
      SHELF = 'zl-admin-pictures-' + mode;
      by = login;
      var kept = JSON.parse(localStorage.getItem(KEY) || '{"files":{}}'), saved = kept.files;
      Object.keys(texts).forEach(function (n) {
        var s = saved[n];
        files[n] = { base: s ? s.base : texts[n], now: texts[n], data: s ? s.data : JSON.parse(texts[n]) };
      });
      var shelf = await caches.open(SHELF), prefix = shelfKey('');
      await Promise.all((await shelf.keys()).map(async function (req) {
        keep(req.url.slice(prefix.length), await (await shelf.match(req)).blob());
      }));
      prune();
      return {
        stale: Object.keys(saved).filter(function (n) { return files[n] && saved[n].base !== texts[n]; }),
        by: Object.keys(saved).length && kept.by !== login ? kept.by : ''
      };
    },

    save: function () {
      var keepers = {};
      Object.keys(files).forEach(function (n) {
        if (changed(n)) keepers[n] = { base: files[n].base, data: files[n].data };
      });
      localStorage.setItem(KEY, JSON.stringify({ by: by, files: keepers }));
    },

    addImage: function (path, blob) {
      keep(path, blob);
      // kept for a reload too; if the browser refuses, the picture still publishes from this tab
      caches.open(SHELF).then(function (c) {
        return c.put(shelfKey(path), new Response(blob, { headers: { 'Content-Type': blob.type } }));
      }).catch(function () {});
    },

    // the titles of the pages that use a picture, one entry per use
    uses: function (path) {
      var out = [];
      ZA.pages.forEach(function (p) {
        refs(files[p.id].data).forEach(function (r) { if (r === path) out.push(p.title); });
      });
      return out;
    },

    // what publishing would write: the edited files, the new pictures still in use, and the published pictures
    // nothing uses any more (a replaced photo), so old files do not pile up in the repository
    changes: function () {
      var c = { files: {}, bases: {}, images: {}, deleted: [] };
      Object.keys(files).forEach(function (n) {
        if (!changed(n)) return;
        c.files['data/' + n + '.json'] = text(n);
        c.bases['data/' + n + '.json'] = files[n].base;
      });
      var used = refs(pageData('data'));
      Object.keys(images).forEach(function (p) { if (used.indexOf(p) >= 0) c.images[p] = images[p]; });
      refs(pageData('base')).forEach(function (p) {
        if (used.indexOf(p) < 0 && c.deleted.indexOf(p) < 0) c.deleted.push(p);
      });
      return c;
    },

    // The pictures of c.deleted that no data file uses once this publish is in, read(path) giving each file as it is
    // now on the site: a page changed meanwhile elsewhere (another editor, the weekly paper job) may have started
    // using one, and the editor's copy of that page does not know it.
    unused: async function (c, read) {
      if (!c.deleted.length) return [];
      var texts = await Promise.all(Object.keys(files).map(function (n) {
        var p = 'data/' + n + '.json';
        return c.files[p] || read(p);
      }));
      var used = refs(texts.map(function (t) { return JSON.parse(t); }));
      return c.deleted.filter(function (p) { return used.indexOf(p) < 0; });
    },

    published: function (c) {
      Object.keys(c.files).forEach(function (path) {
        var n = path.slice(5, -5);
        files[n].base = files[n].now = c.files[path];
      });
      // the site serves a new picture only after GitHub Pages has rebuilt it, so this visit keeps showing it from here
      Object.keys(c.images).forEach(function (p) {
        delete images[p];
        caches.open(SHELF).then(function (shelf) { shelf.delete(shelfKey(p)); });
      });
      this.save();
    },

    // back to what the site has now; texts, when given, are newer copies just read from the site
    discard: function (names, texts) {
      names.forEach(function (n) {
        if (texts) files[n].now = texts[n];
        files[n].base = files[n].now;
        files[n].data = JSON.parse(files[n].now);
      });
      prune();
      this.save();
    }
  };
})();
