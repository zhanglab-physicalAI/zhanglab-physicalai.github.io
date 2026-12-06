// The site editor (admin/index.html): signing in, the page tabs, the page itself in the frame (drawn from the working
// copy by the site's own drawing code, so it looks exactly as it will), the side panel, publishing and discarding.
(function () {
  var ZA = window.ZA, C = ZA.config, store = ZA.store;
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var NAMES = ZA.pages.map(function (p) { return p.id; }).concat('citations');
  var frame = $('#frame'), body = $('#panel-body');
  var page = null, view = null, ctx = null, queued = 0, busy = false;
  var fresh = null;    // an item just added with an "Add" button, and how it looked then
  var follow = false;  // the next drawing scrolls the page to the item the panel shows

  function $(s) { return document.querySelector(s); }

  function filesOf(p) { return p.files || [p.id]; }

  function changedPages() {
    return ZA.pages.filter(function (p) { return filesOf(p).some(function (n) { return store.changed(n); }); });
  }

  function pagesOf(names) {
    return ZA.pages.filter(function (p) { return filesOf(p).some(function (n) { return names.indexOf(n) >= 0; }); });
  }

  function titles(pages) { return pages.map(function (p) { return p.title; }); }

  function words(list) {
    return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }

  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o && o[k]; }, obj);
  }

  function fieldAt(path) {
    var fields = page.fields, f = null;
    path.split('.').forEach(function (k) {
      f = fields.filter(function (x) { return x.key === k; })[0];
      fields = f.fields;
    });
    return f;
  }

  function itemPath() {
    return view.list + '.' + get(store.data(page.id), view.list).indexOf(view.item);
  }

  // Questions and notices, in a dialog of the editor's own rather than the browser's. A question resolves to the
  // value of the button pressed ('' for Cancel or Escape); with a text box, to what was typed (null when cancelled).
  function ask(title, text, buttons, value) {
    var d = $('#ask'), input = $('#ask-input'), acts = $('#ask-acts');
    $('#ask-title').textContent = title;
    $('#ask-title').hidden = !title;
    $('#ask-text').textContent = text;
    input.hidden = value == null;
    input.value = value || '';
    acts.textContent = '';
    return new Promise(function (resolve) {
      function end(v) { d.close(); resolve(v); }
      buttons.forEach(function (b) {
        acts.appendChild(ZA.button(b[1], b[2] || 'quiet', function () {
          end(value == null ? b[0] : b[0] ? input.value : null);
        }));
      });
      d.oncancel = function (e) { e.preventDefault(); end(value == null ? '' : null); };
      input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); end(input.value); } };
      d.showModal();
      // the first button is the safe one (Cancel), so a stray Enter deletes nothing
      (value == null ? acts.firstChild : input).focus();
      // what the box already holds is selected, so pasting replaces it
      if (value != null) input.select();
    });
  }
  ZA.ask = function (text, buttons) { return ask('', text, buttons); };
  ZA.prompt = function (title, text, value, ok) { return ask(title, text, [['', 'Cancel'], ['ok', ok, 'primary']], value); };

  ZA.toast = function (text) {
    var t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(t.timer);
    t.timer = setTimeout(function () { t.hidden = true; }, 4000 + text.length * 40);
  };

  // shows the panel's field for a path ("members.3.email"), or the nearest field that holds it
  ZA.focus = function (path) {
    var target = null;
    for (var p = path; p && !target; p = p.slice(0, Math.max(0, p.lastIndexOf('.')))) {
      target = body.querySelector('[data-path="' + p + '"]');
    }
    target = target || (view && body.querySelector('.field'));
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    // a paragraph box's own text rather than its Bold button, which comes first
    var input = target.querySelector('input, textarea, select, [contenteditable]') || target.querySelector('button');
    if (input) input.focus({ preventScroll: true });
    target.classList.remove('flash');
    void target.offsetWidth;  // restarts the highlight when the same field is picked twice
    target.classList.add('flash');
  };

  function signIn(message, who) {
    $('#app').hidden = true;
    $('#signin').hidden = false;
    $('#signin-msg').textContent = message || '';
    $('#signin-msg').hidden = !message;
    var ready = !!(C.clientId && C.helper);
    $('#gh').hidden = !!who;
    $('#gh').disabled = !ready;
    $('#not-ready').hidden = ready || !!who;
    $('#out').hidden = !who;
    $('#local-box').hidden = !LOCAL;
  }

  async function start() {
    try {
      await ZA.github.finish();
      if (LOCAL && localStorage.getItem('zl-admin-mode') === 'local') return await open(ZA.local, { name: 'Local test', local: true });
      if (!ZA.github.signedIn()) return signIn();
      var who = await ZA.github.user();
      if (!(await ZA.github.canPush())) {
        return signIn('Your GitHub account "' + who.login + '" cannot change the website yet. An owner of the ' + C.owner +
          ' organization must give this account write access to the ' + C.repo + ' repository (on GitHub: the ' +
          'repository\'s Settings, then Collaborators and teams). If that is done already, the site editor\'s GitHub App ' +
          'may not be installed on the repository yet (see admin/README.md).', who);
      }
      await open(ZA.github, who);
    } catch (e) {
      signIn(e.signedOut ? e.message : 'Something went wrong: ' + e.message);
    }
  }

  async function open(backend, who) {
    ZA.backend = backend;
    var kept = await store.start(await backend.load(NAMES), backend === ZA.local ? 'local' : 'github', who.login || '');
    var stale = kept.stale;
    $('#signin').hidden = true;
    $('#app').hidden = false;
    $('#me-name').textContent = who.name;
    $('#me-pic').hidden = !who.avatar;
    if (who.avatar) $('#me-pic').src = who.avatar;
    $('#signout').textContent = who.local ? 'Leave test mode' : 'Sign out';
    $('#history').href = 'https://github.com/' + C.owner + '/' + C.repo + '/commits/' + C.branch;
    // on a narrow screen the panel covers the page, so it waits until something is picked
    if (matchMedia('(max-width: 900px)').matches) $('#app').classList.add('panel-off');
    show(location.hash.slice(1));
    if (stale.length) {
      var t = titles(pagesOf(stale));
      ZA.toast('The ' + words(t) + ' page' + (t.length > 1 ? 's were' : ' was') + ' changed on the website after you began ' +
        'editing here, so your changes there cannot be published as they are. Use Discard on that page and make them again.');
    }
    // a lab computer may be shared: the next person to sign in should not publish someone else's work unawares
    if (kept.by) {
      var choice = await ZA.ask('This computer keeps unpublished changes (' + words(titles(changedPages())) + ') made by the ' +
        'GitHub account "' + kept.by + '". Keep them, to publish them together with your own changes, or discard them?',
        [['keep', 'Keep them'], ['drop', 'Discard them', 'danger']]);
      if (choice === 'drop') {
        store.discard(NAMES);
        panel();
        counts();
      } else if (choice) store.save();
    }
  }

  function show(id) {
    leave();
    page = ZA.pages.filter(function (p) { return p.id === id; })[0] || ZA.pages[0];
    history.replaceState(null, '', '#' + page.id);
    document.querySelectorAll('.tab').forEach(function (t) {
      t.setAttribute('aria-current', t.dataset.id === page.id ? 'page' : 'false');
    });
    $('#live').href = (ZA.backend === ZA.local ? '../' : C.site) + page.file;
    view = null;
    frame.src = '../' + page.file + '?edit';
    panel();
    counts();
  }

  function mark(doc, cls, on) {
    doc.querySelectorAll('.' + cls).forEach(function (e) { if (e !== on) e.classList.remove(cls); });
    if (on) on.classList.add(cls);
  }

  function draw() {
    queued = 0;
    var doc = frame.contentDocument, win = frame.contentWindow, host = doc && doc.querySelector('[data-page]');
    // the frame may still be on its way to another page, or not have its drawing code yet
    if (!host || host.dataset.page !== page.id || !win.ZL || !win.ZL.render[page.id]) return;
    win.ZL.draw(host, store.data(page.id));
    // new pictures are not on the site yet: the frame shows them from this browser
    host.querySelectorAll('img').forEach(function (img) {
      var u = store.url(img.getAttribute('src'));
      if (u) img.src = u;
    });
    var on = view && host.querySelector('[data-edit="' + itemPath() + '"]');
    mark(doc, 'zl-on', on);
    if (follow && on) on.scrollIntoView({ block: 'center', behavior: 'smooth' });
    follow = false;
  }

  function redraw() { queued = queued || requestAnimationFrame(draw); }

  frame.addEventListener('load', function () {
    var win = frame.contentWindow, doc = frame.contentDocument, css = doc.createElement('style');
    css.textContent = '[data-edit]{cursor:pointer}' +
      '.zl-hover{outline:2px dashed rgba(196,18,48,.75);outline-offset:3px}' +
      '.zl-on{outline:2px solid #C41230;outline-offset:3px}';
    doc.head.appendChild(css);
    // nothing on the page opens or goes anywhere while editing: a click chooses what to change
    win.addEventListener('click', click, true);
    win.addEventListener('auxclick', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
    doc.addEventListener('mouseover', function (e) { mark(doc, 'zl-hover', e.target.closest('[data-edit]')); });
    doc.addEventListener('mouseout', function (e) { if (!e.relatedTarget) mark(doc, 'zl-hover', null); });
    draw();
  });

  function click(e) {
    e.preventDefault();
    e.stopPropagation();
    // the page's own menu takes the editor to that page; the university's links go nowhere
    var a = e.target.closest('nav a, .roof a');
    var to = a && ZA.pages.filter(function (p) { return p.file === a.getAttribute('href'); })[0];
    if (to) return show(to.id);
    if (a) return;
    var hit = e.target.closest('[data-edit]');
    openAt(hit ? hit.dataset.edit : '');
  }

  // An item just added and left without anything typed into it is taken out again, so that it is not published as
  // an empty entry (a person without a name, a news item without text). next: the item the panel goes on to show.
  function leave(next) {
    if (!fresh || fresh.item === next) return;
    var f = fresh, items = get(store.data(f.page), f.list);
    fresh = null;
    if (store.canon(f.item) !== f.was || items.indexOf(f.item) < 0) return;
    items.splice(items.indexOf(f.item), 1);
    store.save();
    redraw();
    counts();
  }

  // A click on the page opens the form of the list item it belongs to (a person, a paper...) with that field ready,
  // or the page's own form for anything not in a list (and for text that has no outline of its own).
  function openAt(path) {
    var fields = page.fields, obj = store.data(page.id), seg = path ? path.split('.') : [], found = null;
    for (var i = 0; i < seg.length && obj; i++) {
      var f = fields.filter(function (x) { return x.key === seg[i]; })[0];
      if (!f) break;
      if (f.kind === 'group') {
        fields = f.fields;
        obj = obj[f.key];
      } else if (f.kind === 'list' && f.item.kind === 'group' && i + 1 < seg.length) {
        obj = obj[f.key][seg[i + 1]];
        found = { list: seg.slice(0, i + 1).join('.'), item: obj, rest: seg.slice(i + 2).join('.') };
        fields = f.item.fields;
        i++;
      } else break;
    }
    leave(found && found.item);
    view = found;
    $('#app').classList.remove('panel-off');
    panel();
    // the item's place is looked up again: an empty new item taken out before it (see leave) moved it up one
    ZA.focus(view ? itemPath() + '.' + view.rest : path);
  }

  // added: the item was just made by an "Add" button (see leave)
  function openItem(list, item, added) {
    leave(item);
    if (added) fresh = { page: page.id, list: list, item: item, was: store.canon(item) };
    view = { list: list, item: item };
    $('#app').classList.remove('panel-off');
    panel();
    var first = fieldAt(list).first;
    ZA.focus(itemPath() + (first ? '.' + first : ''));
    follow = true;
    draw();
  }

  function title() {
    var lf = fieldAt(view.list);
    $('#panel-title').textContent = lf.summary(view.item, store.data(page.id)) || 'New ' + lf.noun;
  }

  // The "Add" button of the page's quick list (schema.js), for the top of the page's form (near: none) or for the form
  // of an item it can start from: "Add a person to PhD Students", "Add another news item".
  function adder(near) {
    var qf = fieldAt(page.quick), text = near ? 'Add another ' + qf.noun : 'Add a ' + qf.noun;
    if (near && qf.addText) text = qf.addText(near, ctx.data);
    return ZA.button(text, 'add wide', function () { ZA.form.add(qf, get(ctx.data, page.quick), page.quick, ctx, near); });
  }

  function panel(keep) {
    var data = store.data(page.id), top = keep ? body.scrollTop : 0, lf = view && fieldAt(view.list);
    var list = view && get(data, view.list);
    if (view && (!list || list.indexOf(view.item) < 0)) view = null;
    ctx = { data: data, page: page, item: view && view.item, shows: [], changed: changed, rebuild: rebuild, open: openItem,
      moved: moved, path: view ? itemPath() : '' };
    body.textContent = '';
    $('#back').hidden = !view;
    $('#back').textContent = '‹ All of ' + page.title;
    if (view) {
      title();
      body.appendChild(ZA.form(lf.item.fields, view.item, itemPath() + '.', ctx));
      if (page.quick && (view.list === page.quick || view.list === fieldAt(page.quick).from)) body.appendChild(adder(view.item));
      // typing is enough, but a form with no way to finish leaves people unsure whether their change was taken
      body.appendChild(ZA.button('Done', 'primary wide done', pageForm));
      body.appendChild(ZA.el('p', 'hint', 'Changes are kept on this computer as you type. They go live when you press Publish changes.'));
      body.appendChild(ZA.button('Delete this ' + lf.noun, 'quiet danger wide', function () {
        ZA.form.remove(lf, list, view.item, ctx).then(function (gone) {
          if (!gone) return;
          view = null;
          panel();
          changed();
        });
      }));
    } else {
      $('#panel-title').textContent = page.title + ' page';
      body.appendChild(ZA.el('p', 'hint', 'Click anything on the page to change it, or find it here. Changes are kept on ' +
        'this computer and go live when you press Publish changes. The × above hides this panel and shows the page full width.'));
      if (page.quick) body.appendChild(adder(null));
      body.appendChild(ZA.form(page.fields, data, '', ctx));
    }
    body.scrollTop = top;
    redraw();
  }

  function changed() {
    store.save();
    redraw();
    counts();
    ctx.shows.forEach(function (s) { s(); });
    if (view) title();
  }

  function rebuild() {
    panel(true);
    changed();
  }

  // the item took another place in its list (a paper's year, a person's group, a news date): the fields keep their
  // boxes (and the one being changed keeps the cursor), take the item's new place in their names, and the page
  // scrolls to where the item is now
  function moved() {
    var was = ctx.path + '.', now = itemPath();
    body.querySelectorAll('[data-path]').forEach(function (e) {
      if (e.dataset.path.indexOf(was) === 0) e.dataset.path = now + '.' + e.dataset.path.slice(was.length);
    });
    ctx.path = now;
    // "Add another person to PhD Students" names the group the person was in until a moment ago
    var add = body.querySelector('.add.wide');
    if (add) add.replaceWith(adder(view.item));
    follow = true;
    changed();
  }

  function counts() {
    var dirty = changedPages();
    $('#count').textContent = dirty.length;
    $('#publish').disabled = $('#discard').disabled = !dirty.length;
    document.querySelectorAll('.tab').forEach(function (t) {
      var on = dirty.some(function (p) { return p.id === t.dataset.id; });
      t.classList.toggle('changed', on);
      t.title = on ? 'Changed, not published yet' : '';
    });
  }

  // the review dialog; resolves to the button pressed and stays open, so it can show how publishing goes
  function sheet(head, text, lines, buttons) {
    var d = $('#review'), ul = $('#review-list'), acts = $('#review-acts');
    $('#review-title').textContent = head;
    $('#review-text').textContent = text;
    ul.textContent = '';
    lines.forEach(function (l) {
      var li = ZA.el('li');
      li.append(l);
      ul.appendChild(li);
    });
    acts.textContent = '';
    if (!d.open) d.showModal();
    return new Promise(function (resolve) {
      buttons.forEach(function (b) { acts.appendChild(ZA.button(b[1], b[2] || 'quiet', function () { resolve(b[0]); })); });
      d.oncancel = function (e) { e.preventDefault(); if (!busy) resolve(''); };
    });
  }

  function link(text, href) {
    var a = ZA.el('a', null, text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  $('#publish').addEventListener('click', async function () {
    leave();
    var dirty = changedPages(), c = store.changes();
    if (!dirty.length) return;
    // each page with the changes on it, value by value (review.js), so a slip of the keyboard can still be seen
    var lines = dirty.map(function (p) {
      var box = ZA.el('div'), ul = ZA.el('ul'), all = ZA.review(p);
      box.appendChild(ZA.el('b', null, p.title + ' page'));
      all.slice(0, 12).forEach(function (t) { ul.appendChild(ZA.el('li', null, t)); });
      if (all.length > 12) ul.appendChild(ZA.el('li', null, 'and ' + (all.length - 12) + ' more changes'));
      box.appendChild(ul);
      return box;
    });
    Object.keys(c.images).forEach(function (p) { lines.push('New picture: ' + p); });
    c.deleted.forEach(function (p) { lines.push('Old picture taken off the site, as no page uses it any more: ' + p); });
    var go = await sheet('Publish these changes?', 'They go live on the website for everyone to see.', lines,
      [['', 'Cancel'], ['go', 'Publish', 'primary']]);
    if (go) await publish(dirty, c);
    $('#review').close();
  });

  async function publish(dirty, c) {
    c.message = 'Update ' + words(titles(dirty)) + (dirty.length > 1 ? ' pages' : ' page') + ' (site editor)';
    busy = true;
    sheet('Publishing...', 'This takes a few seconds.', [], []);
    try {
      var url = await ZA.backend.publish(c);
      busy = false;
      store.published(c);
      counts();
      var lines = [link('Open the live site', $('#live').href)];
      if (url) lines.push(link('See this change on GitHub', url));
      await sheet('Published – the live site updates in about a minute.', '', lines, [['', 'Close', 'primary']]);
    } catch (e) {
      busy = false;
      if (e.signedOut) return signIn(e.message);
      if (!e.conflict) {
        // fetch() says "Failed to fetch" when the network is down
        var why = e instanceof TypeError ? 'The website could not be reached (is this computer online?)' : e.message;
        await sheet('Nothing was published', why + '. Your changes are still here' +
          (e.stuck ? '.' : '; please try again in a moment.'), [], [['', 'Close', 'primary']]);
        return;
      }
      var clash = pagesOf(e.conflict.map(function (path) { return path.slice(5, -5); }));
      var t = words(titles(clash));
      var choice = await sheet('Nothing was published', 'Someone changed the ' + t + ' page on the website while you were ' +
        'editing it (perhaps the weekly paper job). Publishing now would undo that change. Load the latest version of ' +
        'the page, then make your change again.', [], [['', 'Not now'], ['load', 'Load the latest version (your changes to ' + t + ' are dropped)', 'primary']]);
      if (choice !== 'load') return;
      var names = [].concat.apply([], clash.map(filesOf));
      store.discard(names, await ZA.backend.load(names));
      view = null;
      panel();
      counts();
      ZA.toast('The latest version of the ' + t + ' page is loaded. Changes on other pages are still here.');
    }
  }

  $('#discard').addEventListener('click', async function () {
    var dirty = changedPages(), here = dirty.indexOf(page) >= 0, buttons = [['', 'Keep editing']];
    if (here) buttons.push(['page', 'Discard changes to ' + page.title, 'danger']);
    if (dirty.length > (here ? 1 : 0)) buttons.push(['all', 'Discard all changes (' + words(titles(dirty)) + ')', 'danger']);
    var choice = await ZA.ask('Discard unpublished changes? They cannot be brought back.', buttons);
    if (!choice) return;
    store.discard(choice === 'all' ? NAMES : filesOf(page));
    view = null;
    panel();
    counts();
  });

  ZA.pages.forEach(function (p) {
    var b = ZA.button(p.title, 'tab', function () { show(p.id); });
    b.dataset.id = p.id;
    $('#tabs').appendChild(b);
  });

  function pageForm() {
    leave();
    view = null;
    $('#app').classList.remove('panel-off');
    panel();
  }
  $('#all').addEventListener('click', pageForm);
  $('#back').addEventListener('click', pageForm);
  $('#close').addEventListener('click', function () {
    leave();
    view = null;
    $('#app').classList.add('panel-off');
    redraw();
  });

  $('#me').addEventListener('click', function () {
    $('#menu').hidden = !$('#menu').hidden;
    $('#me').setAttribute('aria-expanded', String(!$('#menu').hidden));
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.me')) $('#menu').hidden = true; });
  $('#signout').addEventListener('click', function () {
    ZA.github.signOut();
    localStorage.removeItem('zl-admin-mode');
    location.reload();
  });

  $('#gh').addEventListener('click', function () { ZA.github.signIn(); });
  $('#out').addEventListener('click', function () { ZA.github.signOut(); signIn(); });
  $('#local').addEventListener('click', function () {
    localStorage.setItem('zl-admin-mode', 'local');
    start();
  });

  start();
})();
