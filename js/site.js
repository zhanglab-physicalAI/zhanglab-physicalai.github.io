// Fills each page from its data file. The element marked data-page="people" gets its content from data/people.json,
// drawn by ZL.render.people (js/render/people.js). The admin's edit mode uses the same drawing code, so what an
// editor sees is what visitors get.
// A copy of the site on another server (the ECE pages) sets <html data-base="https://zhanglab-physicalai.github.io/">
// and so reads the data files and pictures from GitHub, where the edits are made.
(function () {
  var base = document.documentElement.dataset.base || '';
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  // the only tags an editor's paragraph may carry: links, bold, italic, sub/superscript and line breaks
  var KEEP = { A: ['href', 'target', 'rel'], B: [], STRONG: [], I: [], EM: [], SUB: [], SUP: [], BR: [] };

  // The editor (admin/) shows a page with ?edit and draws it from its own unsaved copy of the data, so the page
  // then waits instead of loading the published file. A visitor who adds ?edit just sees an empty page.
  var ZL = window.ZL = { base: base, render: {}, editing: /[?&]edit(&|$)/.test(location.search) };

  // text from a data file always goes into the page as text, never as markup
  ZL.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  };

  // A link from a data file may only open a web page or a mail app. Browsers drop tabs, newlines and control
  // characters before reading the scheme ("java\tscript:" runs as javascript:), so those are dropped here too.
  function safe(href) {
    var h = String(href).replace(/[\x00-\x20]/g, '');
    return !/^[a-z][a-z0-9+.-]*:/i.test(h) || /^(https?|mailto):/i.test(h);
  }

  // paths in the data files ("img/x.jpg") are relative to the site root
  ZL.url = function (p) {
    if (!p) return '';
    if (!safe(p)) return '#';
    return /^([a-z]+:|\/\/|#)/i.test(p) ? p : base + p;
  };

  // an editor's paragraph, cut down to the tags above (anything else keeps its text and loses its tag)
  ZL.rich = function (s) {
    var t = document.createElement('template');
    t.innerHTML = s == null ? '' : String(s);
    (function clean(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) return;
        if (n.nodeType !== 1 || !KEEP[n.tagName]) {
          clean(n);
          n.replaceWith.apply(n, n.nodeType === 1 ? Array.prototype.slice.call(n.childNodes) : []);
          return;
        }
        Array.prototype.slice.call(n.attributes).forEach(function (a) {
          var bad = KEEP[n.tagName].indexOf(a.name) < 0 || (a.name === 'href' && !safe(a.value));
          if (bad) n.removeAttribute(a.name);
        });
        clean(n);
      });
    })(t.content);
    return t.innerHTML;
  };

  // marks an element as the place where the value at `path` (e.g. "areas.2.title") is shown; edit mode uses it to
  // know what a click should change. On the public site it adds nothing.
  ZL.at = function (path) {
    return ZL.editing ? ' data-edit="' + ZL.esc(path) + '"' : '';
  };

  ZL.draw = function (el, data) {
    el.innerHTML = ZL.render[el.dataset.page](data);
    document.dispatchEvent(new CustomEvent('zl:drawn', { detail: el.dataset.page }));
  };

  document.addEventListener('DOMContentLoaded', function () {
    var el = document.querySelector('[data-page]');
    if (!el || ZL.editing) return;
    // no-cache asks GitHub whether the file changed, so an edit shows on the next visit instead of 10 minutes later
    fetch(ZL.url('data/' + el.dataset.page + '.json'), { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) { ZL.draw(el, data); })
      .catch(function () {
        el.innerHTML = '<p class="intro">This page could not be loaded just now. Please reload in a moment.</p>';
      });
  });

  // An address written as "name [at] cmu [dot] edu" keeps harvesters from reading it; a click turns it back into the
  // real address and opens the visitor's mail app. Listening on the document covers links drawn after loading.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a.mail');
    if (!a || ZL.editing) return;
    e.preventDefault();
    location.href = 'mailto:' + a.textContent.replace(' [at] ', '@').replace(/ \[dot\] /g, '.');
  });
})();
