// Builds the side panel's forms from schema.js. Every input writes straight into the editor's working copy and calls
// ctx.changed(), so the page beside the panel is redrawn while the user types; adding, deleting or moving something
// calls ctx.rebuild(), which draws the panel again.
// ctx: { data (the page's data), page, item (the list item the panel shows, if any), shows, changed, rebuild, open,
//        moved (the item took another place in its list: a paper's year, a person's group, a news date) }
(function () {
  var ZA = window.ZA, uid = 0, lastRange = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function button(text, cls, onclick, label) {
    var b = el('button', cls, text);
    b.type = 'button';
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
    b.addEventListener('click', onclick);
    return b;
  }

  // a value the file did not have yet goes where the schema, and so every other entry in the file, has it
  function put(obj, key, value, fields) {
    if (key in obj) { obj[key] = value; return; }
    var order = fields.map(function (f) { return f.key; });
    var rank = function (k) { var i = order.indexOf(k); return i < 0 ? order.length : i; };
    var keys = Object.keys(obj).concat(key).sort(function (a, b) { return rank(a) - rank(b); });
    var values = keys.map(function (k) { return k === key ? value : obj[k]; });
    keys.forEach(function (k) { delete obj[k]; });
    keys.forEach(function (k, i) { obj[k] = values[i]; });
  }

  // an optional value left empty is taken out, as the files leave it out (someone without a photo has no "photo")
  function set(obj, f, value, fields) {
    if (f.optional && value === '') delete obj[f.key];
    else put(obj, f.key, value, fields);
  }

  // What was typed as a web address, tidied: https:// added when it is missing, and a doubled one (pasted over a box
  // that already said https://) taken out. Anything else, such as words with spaces or a javascript: link, comes back
  // as { error } in plain words.
  ZA.address = function (s) {
    var t = String(s).trim().replace(/^(https?:\/\/)+(?=https?:\/\/)/i, '');
    if (!t) return { url: '' };
    if (/[\s\x00-\x1f]/.test(t)) return { error: 'A web address has no spaces in it.' };
    if (!/^(https?:\/\/|mailto:)/i.test(t)) {
      if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t)) return { error: 'Only web addresses (https://...) and e-mail links (mailto:...) can be used.' };
      t = 'https://' + t;
    }
    try { var u = new URL(t); } catch (e) { u = null; }
    if (!u || (u.protocol !== 'mailto:' && u.hostname.indexOf('.') < 0)) {
      return { error: 'That does not look like a web address. Copy it from the address bar of the browser.' };
    }
    return { url: t };
  };

  // a note in red under a box, about what was typed in it
  function warn(input, text) {
    var n = input.nextElementSibling;
    if (!n || n.className !== 'warn') input.after(n = el('p', 'warn'));
    n.textContent = text;
    n.hidden = !text;
  }

  function form(fields, obj, path, ctx) {
    var box = el('div', 'fields');
    fields.forEach(function (f) { box.appendChild(field(f, obj, path + f.key, ctx, fields)); });
    return box;
  }

  function field(f, obj, path, ctx, fields) {
    var wrap = el('div', 'field field-' + f.kind);
    wrap.dataset.path = path;
    if (f.show) {
      var check = function () { wrap.hidden = !f.show(obj, ctx.data); };
      check();
      ctx.shows.push(check);
    }
    if (f.kind === 'group') return group(f, obj, path, ctx, fields, wrap);
    if (f.kind === 'list') return list(f, obj[f.key], path, ctx, wrap);
    if (f.kind === 'cite') { wrap.appendChild(ZA.papers.cite(obj, ctx)); return wrap; }
    var id = 'f' + (++uid), label = el('label', 'label', f.label);
    label.htmlFor = id;
    label.id = id + '-label';
    wrap.appendChild(label);
    if (f.help) wrap.appendChild(el('p', 'help', f.help));
    wrap.appendChild(control(f, obj, ctx, fields, id));
    return wrap;
  }

  function grow(t) {
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 2 + 'px';
  }

  function control(f, obj, ctx, fields, id) {
    if (f.kind === 'image') return ZA.picture.field(f, obj, ctx, fields);
    if (f.kind === 'rich') return rich(f, obj, ctx, fields, id);
    var value = obj[f.key] == null ? '' : obj[f.key], input;
    // a number or a date the page needs keeps its value while its box is empty (the News page would show an empty
    // date as "undefined NaN"); the box gets it back when it is left
    var needed = (f.kind === 'number' || f.kind === 'date') && !f.optional;
    if (f.kind === 'long') {
      input = el('textarea');
      input.rows = Math.min(14, Math.max(2, Math.ceil(String(value).length / 48)));
    } else if (f.kind === 'select') {
      input = el('select');
      f.options(ctx.data).forEach(function (o) {
        var option = el('option', null, o[1]);
        option.value = o[0];
        input.appendChild(option);
      });
    } else {
      input = el('input');
      input.type = { url: 'url', date: 'date', number: 'number' }[f.kind] || f.type || 'text';
    }
    input.id = id;
    input.value = value;
    input.addEventListener('input', function () {
      var v = input.value;
      if (needed && v === '') return;
      // a web address is only taken once it is one
      if (f.kind === 'url') {
        var t = ZA.address(v);
        if (t.error) return;
        v = t.url;
        warn(input, '');
      }
      set(obj, f, f.kind === 'number' && v !== '' ? Number(v) : v, fields);
      if (f.kind === 'long') grow(input);
      ctx.changed();
    });
    input.addEventListener('change', function () {
      if (needed && input.value === '') input.value = obj[f.key];
      if (f.kind === 'url') {
        var t = ZA.address(input.value);
        if (t.error) warn(input, t.error + ' The page keeps ' + (obj[f.key] || 'no link') + ' until this is right.');
        else input.value = t.url;
      }
      if (f.change) {
        f.change(obj, ctx);
        ctx.moved();
      }
    });
    if (f.focus) input.addEventListener('focus', function () { f.focus(obj, ctx); });
    return input;
  }

  // the selection inside a paragraph box, kept so a toolbar button (or the link dialog) acts on it
  document.addEventListener('selectionchange', function () {
    var s = getSelection();
    var box = s.rangeCount && s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode).closest('.rich-box');
    if (box) lastRange = { box: box, range: s.getRangeAt(0).cloneRange() };
  });

  // only links to web pages and e-mail: ZL.rich lets through a javascript: link written with a tab or a control
  // character in it, which the browser still runs
  function safe(href) {
    try { return /^(https?|mailto):$/.test(new URL(href, location.href).protocol); } catch (e) { return false; }
  }

  // what a paragraph box holds, as the site stores it: only the tags ZL.rich keeps, links opening in a new tab like
  // the ones already in the data files, no stray line breaks or spaces at the ends
  function clean(html) {
    var t = document.createElement('template');
    t.innerHTML = ZL.rich(html);
    t.content.querySelectorAll('a').forEach(function (a) {
      if (!safe(a.getAttribute('href') || '')) a.removeAttribute('href');
      a.target = '_blank';
      a.rel = 'noopener';
    });
    return t.innerHTML.replace(/^(<br>|&nbsp;|\s)+|(<br>|&nbsp;|\s)+$/g, '');
  }

  function rich(f, obj, ctx, fields, id) {
    var wrap = el('div', 'rich'), bar = el('div', 'rich-bar'), box = el('div', 'rich-box');
    box.contentEditable = 'true';
    box.id = id;
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-multiline', 'true');
    box.setAttribute('aria-labelledby', id + '-label');
    box.innerHTML = ZL.rich(obj[f.key] || '');

    function save() {
      set(obj, f, clean(box.innerHTML), fields);
      ctx.changed();
    }
    function restore() {
      box.focus();
      if (lastRange && lastRange.box === box) {
        var s = getSelection();
        s.removeAllRanges();
        s.addRange(lastRange.range);
      }
    }
    async function link() {
      restore();
      var s = getSelection(), at = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode);
      var a = at && at.closest('a');
      if (a && !box.contains(a)) a = null;
      if (!a && s.isCollapsed) { ZA.toast('First select the words that should become a link.'); return; }
      var range = s.getRangeAt(0).cloneRange(), url = a ? a.getAttribute('href') : '', t;
      var text = 'The web address the words should open' + (a ? '. Leave it empty to remove the link.' : ', copied from the browser.');
      // asked again, saying what is wrong, until the address is one
      for (;;) {
        url = await ZA.prompt(a ? 'Change the link' : 'Add a link', text, url, a ? 'Save link' : 'Add link');
        if (url == null) return;
        t = ZA.address(url);
        if (!t.error) break;
        text = t.error;
      }
      box.focus();
      s.removeAllRanges();
      s.addRange(range);
      if (a && !t.url) {
        s.selectAllChildren(a);
        document.execCommand('unlink');
      } else if (a) a.setAttribute('href', t.url);
      else if (t.url) document.execCommand('createLink', false, t.url);
      save();
    }

    [['bold', 'B', 'Bold'], ['italic', 'I', 'Italic'], ['link', 'Link', 'Link'],
      ['subscript', 'x₂', 'Subscript (small, low)'], ['superscript', 'x²', 'Superscript (small, high)']].forEach(function (c) {
      var b = button(c[1], 'tool tool-' + c[0], function () {
        if (c[0] === 'link') return link();
        restore();
        document.execCommand(c[0]);
        save();
      }, c[2]);
      // pressing a button would otherwise take the selection out of the text box
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      bar.appendChild(b);
    });

    box.addEventListener('input', save);
    // one paragraph: Enter starts a new line inside it rather than a new paragraph the page would not show
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      document.execCommand('insertLineBreak');
    });
    // text pasted from Word or a web page arrives as plain words, without its fonts and colours
    box.addEventListener('paste', function (e) {
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });
    wrap.appendChild(bar);
    wrap.appendChild(box);
    return wrap;
  }

  function group(f, obj, path, ctx, fields, wrap) {
    var box = el('fieldset', 'group'), value = obj[f.key];
    box.appendChild(el('legend', null, f.label));
    if (f.help) box.appendChild(el('p', 'help', f.help));
    wrap.appendChild(box);
    if (!value) {
      // an optional group the file leaves out (a paper without a figure) starts with choosing its picture
      box.appendChild(button(f.add, 'add', function () {
        var fresh = f.blank();
        ZA.picture.choose(f.fields[0], fresh, f.fields, ctx).then(function (ok) {
          if (!ok) return;
          put(obj, f.key, fresh, fields);
          ctx.rebuild();
        });
      }));
      return wrap;
    }
    box.appendChild(form(f.fields, value, path + '.', ctx));
    if (f.optional) {
      box.appendChild(button('Remove ' + f.label.toLowerCase(), 'quiet danger', function () {
        ZA.picture.forget(value.image, 'Remove this ' + f.label.toLowerCase() + '? The page shows a placeholder instead.', ctx).then(function (ok) {
          if (!ok) return;
          delete obj[f.key];
          ctx.rebuild();
        });
      }));
    }
    return wrap;
  }

  // Lists. Simple values (paragraphs, title lines) and inline items (People's groups) are edited in the list
  // itself; other items are rows that open their own form. Grouped lists (people by group, papers by year) show
  // the groups the page shows, and items move only within their group, as only that order shows on the page.
  function list(f, items, path, ctx, wrap) {
    wrap.appendChild(el('h3', 'list-label', f.label));
    if (f.help) wrap.appendChild(el('p', 'help', f.help));
    if (f.doi) wrap.appendChild(ZA.papers.doiBox(ctx));
    var body = el('div', 'list'), search = null;
    if (f.search) {
      search = el('input', 'search');
      search.type = 'search';
      search.placeholder = 'Search the ' + f.label.toLowerCase();
      search.setAttribute('aria-label', search.placeholder);
      wrap.appendChild(search);
    }
    wrap.appendChild(body);

    var groups = f.groups ? f.groups(ctx.data) : [[null, '']];
    var all = items.map(function (it, i) { return i; }), shown = [];
    groups.forEach(function (g) {
      var idx = all.filter(function (i) { return !f.groupOf || f.groupOf(items[i]) === g[0]; });
      shown = shown.concat(idx);
      section(g[1], idx);
    });
    // items whose group is not in the list are not on the page either; listed so they can be found and fixed
    var lost = all.filter(function (i) { return shown.indexOf(i) < 0; });
    if (lost.length) section('Not shown on the page (their group is missing)', lost);

    function section(title, idx) {
      if (f.groups) body.appendChild(el('h4', 'list-group', title));
      var ol = el('ol', 'rows');
      body.appendChild(ol);
      idx.forEach(function (i, pos) { ol.appendChild(row(f, items, i, idx, pos, path, ctx, ol)); });
    }

    if (search) {
      search.addEventListener('input', function () {
        var words = search.value.trim().toLowerCase();
        body.classList.toggle('searching', !!words);
        body.querySelectorAll('.row').forEach(function (r) { r.hidden = words && r.dataset.text.indexOf(words) < 0; });
        body.querySelectorAll('.rows').forEach(function (ol) {
          ol.previousSibling.hidden = !ol.querySelector('.row:not([hidden])');
        });
      });
    }

    if (!f.doi) wrap.appendChild(button('Add a ' + f.noun, 'add', function () { add(f, items, path, ctx); }));
    return wrap;
  }

  // a new entry; near is what the panel shows when it is added from there (a group, or another person), so that a
  // new person starts in that group
  function add(f, items, path, ctx, near) {
    var item = f.blank(ctx.data, near);
    // news is shown newest first: a second item of the same day goes above the first
    if (f.sort) {
      items.unshift(item);
      items.sort(f.sort);
    } else items.push(item);
    if (f.item.kind === 'group' && !f.inline) return ctx.open(path, item, true);
    ctx.rebuild();
    ZA.focus(path + '.' + items.indexOf(item));
  }

  function row(f, items, i, idx, pos, path, ctx, ol) {
    var li = el('li', 'row'), item = items[i], p = path + '.' + i;
    var name = f.summary ? f.summary(item, ctx.data) : '';
    li.dataset.path = p;
    li.dataset.text = (typeof item === 'string' ? item : JSON.stringify(item)).toLowerCase();
    var movable = !f.sort && idx.length > 1;
    if (movable) li.appendChild(grip(li, ol, items, idx, pos, ctx));

    var main;
    if (f.item.kind !== 'group') {
      main = control(Object.assign({}, f.item, { key: i }), items, ctx, [], 'f' + (++uid));
      main.setAttribute('aria-label', f.item.label + ' ' + (pos + 1));
    } else if (f.inline) {
      main = form(f.item.fields, item, p + '.', ctx);
    } else {
      main = button(name || 'New ' + f.noun + ' (no title yet)', 'row-open', function () { ctx.open(path, item); });
    }
    main.classList.add('main');
    li.appendChild(main);

    if (movable) {
      li.appendChild(button('↑', 'icon', function () { move(items, idx, pos, pos - 1, ctx); }, 'Move up')).disabled = pos === 0;
      li.appendChild(button('↓', 'icon', function () { move(items, idx, pos, pos + 1, ctx); }, 'Move down')).disabled = pos === idx.length - 1;
    }
    li.appendChild(button('Delete', 'quiet danger', function () {
      remove(f, items, item, ctx).then(function (gone) { if (gone) ctx.rebuild(); });
    }, 'Delete ' + (name || 'this ' + f.noun)));
    return li;
  }

  // idx: the list positions of the items in this group, in order; the item at idx[from] takes the place of idx[to]
  function move(items, idx, from, to, ctx) {
    items.splice(idx[to], 0, items.splice(idx[from], 1)[0]);
    ctx.rebuild();
  }

  // dragging by the handle works with a mouse, a finger or a pen alike
  function grip(li, ol, items, idx, pos, ctx) {
    var g = el('span', 'grip', '⋮⋮');
    g.title = 'Drag to move';
    g.setAttribute('aria-hidden', 'true');
    g.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      g.setPointerCapture(e.pointerId);
      var rows = Array.prototype.slice.call(ol.children), y0 = e.clientY, to = pos;
      li.classList.add('dragging');
      function follow(ev) {
        li.style.transform = 'translateY(' + (ev.clientY - y0) + 'px)';
        // the new place: how many of the other rows have their middle above the pointer
        to = rows.filter(function (r) {
          var b = r.getBoundingClientRect();
          return r !== li && b.top + b.height / 2 < ev.clientY;
        }).length;
      }
      function drop() {
        g.removeEventListener('pointermove', follow);
        g.removeEventListener('pointerup', drop);
        g.removeEventListener('pointercancel', drop);
        li.classList.remove('dragging');
        li.style.transform = '';
        if (to !== pos) move(items, idx, pos, to, ctx);
      }
      g.addEventListener('pointermove', follow);
      g.addEventListener('pointerup', drop);
      g.addEventListener('pointercancel', drop);
    });
    return g;
  }

  // asks first; a picture the item had that is also shown elsewhere is mentioned, as it stays there
  async function remove(f, items, item, ctx) {
    var why = f.canDelete && f.canDelete(item, ctx.data);
    if (why) { await ZA.ask(why, [['', 'OK', 'primary']]); return false; }
    var name = f.summary ? f.summary(item, ctx.data) : String(item);
    var shared = ZA.store.refs(item).filter(function (p) { return ZA.store.uses(p).length > 1; });
    var ok = await ZA.ask('Delete ' + (name ? '"' + name.slice(0, 80) + '"' : 'this ' + f.noun) + '?' +
      (shared.length ? ' Its picture is also used elsewhere on the site and stays there.' : ''),
      [['', 'Cancel', 'quiet'], ['yes', 'Delete', 'primary']]);
    if (!ok) return false;
    items.splice(items.indexOf(item), 1);
    return true;
  }

  ZA.el = el;
  ZA.button = button;
  ZA.put = put;
  ZA.form = form;
  ZA.form.remove = remove;
  ZA.form.add = add;
})();
