// The Publication page's Cite button: one shared dialog shows the paper's citation in each format stored in
// data/citations.json, with Copy and Download, much like the "Cite This" box on IEEE Xplore.
(function () {
  var FORMATS = [
    ['ieee', 'Plain text', 'txt'], ['apa', 'APA', 'txt'], ['harvard', 'Harvard', 'txt'], ['chicago', 'Chicago', 'txt'],
    ['mla', 'MLA', 'txt'], ['bibtex', 'BibTeX', 'bib'], ['ris', 'RIS', 'ris']
  ];
  var TYPES = { txt: 'text/plain', bib: 'application/x-bibtex', ris: 'application/x-research-info-systems' };
  var box = document.getElementById('cite');
  var tabs = box.querySelector('.cite-tabs');
  var text = box.querySelector('.cite-text');
  var done = box.querySelector('.cite-done');
  var entry = null, doi = '', current = 'ieee';
  // fetched on the first Cite click rather than with the page: most visitors never cite, and the file is about 90 KB
  var citations = null;

  FORMATS.forEach(function (f) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = f[1];
    b.dataset.format = f[0];
    tabs.appendChild(b);
  });

  function show(key) {
    current = key;
    tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.format === key); });
    text.value = entry ? entry[key] : 'No citation is stored for this paper yet. The Journal link has the publisher\'s own.';
    done.textContent = '';
  }

  function close() {
    if (box.close) box.close(); else box.removeAttribute('open');
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('button.cite');
    if (!btn) return;
    doi = btn.dataset.doi;
    box.querySelector('.cite-paper').textContent = btn.closest('li').querySelector('.pt').textContent;
    citations = citations || fetch(ZL.url('data/citations.json'), { cache: 'no-cache' }).then(function (r) { return r.json(); });
    // a failed fetch is forgotten so the next click tries again; this one shows the "no citation" text
    citations.then(function (all) { return all[doi]; }, function () { citations = null; }).then(function (found) {
      entry = found || null;
      show(current);  // a visitor citing several papers usually wants the same format each time
      // <dialog> arrived in iOS Safari 15.4; older phones get it opened in place instead of as a pop-up
      if (box.showModal) box.showModal(); else { box.setAttribute('open', ''); box.scrollIntoView(); }
    });
  });

  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) show(b.dataset.format);
  });
  box.querySelector('.cite-x').addEventListener('click', close);
  // a click on the dimmed backdrop lands on the dialog element itself, outside its inner box
  box.addEventListener('click', function (e) { if (e.target === box) close(); });

  box.querySelector('.cite-copy').addEventListener('click', function () {
    function fallback() {
      text.select();
      done.textContent = document.execCommand('copy') ? 'Copied' : 'Selected: press Ctrl-C (Cmd-C on a Mac) to copy';
    }
    // the clipboard API only exists on https and localhost
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text.value).then(function () { done.textContent = 'Copied'; }, fallback);
    } else {
      fallback();
    }
  });

  box.querySelector('.cite-save').addEventListener('click', function () {
    var ext = FORMATS.filter(function (f) { return f[0] === current; })[0][2];
    var url = URL.createObjectURL(new Blob([text.value + '\n'], { type: TYPES[ext] }));
    var a = document.createElement('a');
    a.href = url;
    a.download = doi.replace(/[^a-z0-9.-]+/gi, '_') + '_' + current + '.' + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
})();
