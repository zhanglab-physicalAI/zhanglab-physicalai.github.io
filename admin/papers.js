// The Publication page's extras: "Add paper by DOI" fills a paper in from OpenAlex, and the Cite button's texts
// (data/citations.json) come from the DOI service, asked the way tools/add_new_publications.py asks it.
(function () {
  var ZA = window.ZA;
  // the formats the Cite dialog offers (cite/cite.js), and what the DOI service is asked for each
  var FORMATS = [
    ['ieee', 'Plain text', 'text/x-bibliography; style=ieee'],
    ['apa', 'APA', 'text/x-bibliography; style=apa'],
    ['harvard', 'Harvard', 'text/x-bibliography; style=harvard-cite-them-right'],
    ['chicago', 'Chicago', 'text/x-bibliography; style=chicago-author-date'],
    ['mla', 'MLA', 'text/x-bibliography; style=modern-language-association'],
    ['bibtex', 'BibTeX', 'application/x-bibtex'],
    ['ris', 'RIS', 'application/x-research-info-systems']
  ];
  var SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  var ELEMENTS = ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb ' +
    'Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os ' +
    'Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr').split(' ');
  var home = null;  // the paper whose Year box is being changed, with its year and place before (see place)

  // "https://doi.org/10.1021/ABC" and "doi:10.1021/abc" both mean 10.1021/abc; the data keeps DOIs in lower case
  function doiOf(s) {
    var m = String(s).trim().match(/10\.\d{4,9}\/\S+/);
    return m ? m[0].toLowerCase() : '';
  }

  // OpenAlex writes formulas with tags (MoS<sub>2</sub>) or plain (MoS2); the page's titles use the small Unicode
  // digits. A plain word counts as a formula only when it is two or more element symbols with numbers among them
  // (MoS2, Bi2O2Se, CO2), so "2D", "6G", "COVID19", "Fig. S2" or "N95" stay as they are.
  function title(s) {
    var t = document.createElement('template');
    t.innerHTML = String(s || '')
      .replace(/<sub>(\d+)<\/sub>/gi, function (m, d) { return d.replace(/\d/g, function (c) { return SUB[c]; }); })
      .replace(/<sup>(\d+)<\/sup>/gi, function (m, d) { return d.replace(/\d/g, function (c) { return SUP[c]; }); });
    return t.content.textContent.trim().replace(/\b(?:[A-Z][a-z]?\d*)+\b/g, function (w) {
      var parts = w.match(/[A-Z][a-z]?\d*/g);
      var formula = /\d/.test(w) && parts.length > 1 && parts.every(function (e) { return ELEMENTS.indexOf(e.replace(/\d+/, '')) >= 0; });
      return formula ? w.replace(/\d/g, function (c) { return SUB[c]; }) : w;
    });
  }

  async function lookup(doi) {
    var r = await fetch('https://api.openalex.org/works/doi:' + encodeURI(doi)).catch(function () {
      throw new Error('OpenAlex could not be reached. Check the internet connection and try again.');
    });
    if (r.status === 404) throw new Error('OpenAlex does not know this DOI yet. New papers usually appear there a few days after they come out.');
    if (!r.ok) throw new Error('OpenAlex did not answer (' + r.status + '). Please try again in a minute.');
    var w = await r.json(), loc = w.primary_location || {};
    var paper = {
      title: title(w.title),
      authors: w.authorships.map(function (a) {
        // a few records come as "Zou, Jingyi", which would read as two people in a comma list
        var parts = a.author.display_name.split(',');
        return parts.length === 2 ? parts[1].trim() + ' ' + parts[0].trim() : a.author.display_name;
      }).join(', '),
      venue: (loc.source || {}).display_name || '',
      year: w.publication_year,
      doi: doi
    };
    // only a web address goes into the page's PDF link
    var pdf = loc.pdf_url || (w.best_oa_location || {}).pdf_url;
    if (/^https?:\/\//.test(pdf)) paper.pdf = pdf;
    paper.openalex_id = w.id.split('/').pop();
    return paper;
  }

  // one format at a time, as the paper script does: the DOI service turns away quick bursts
  async function citations(doi) {
    var out = {};
    for (var i = 0; i < FORMATS.length; i++) {
      var r = await fetch('https://doi.org/' + encodeURI(doi), { headers: { Accept: FORMATS[i][2] } });
      if (!r.ok) throw new Error('the DOI service answered ' + r.status);
      // the same tidying as the paper script: no "[1]" numbering, no empty "Edited by ,", BibTeX one field a line
      var t = (await r.text()).trim().replace(/^\[\d+\]\s*/, '').replace(/[Ee]dited by ,\s*/g, '');
      if (FORMATS[i][0] === 'bibtex') t = t.replace(/, (?=[A-Za-z]+=)/g, ',\n  ').replace(/\s*\}$/, '\n}');
      out[FORMATS[i][0]] = t;
    }
    return out;
  }

  // Papers are kept newest first, and a paper goes to the top of its year. One whose year is set back to what it was
  // when its Year box was entered (the box's arrows, up and down again) goes back to its own place.
  function place(papers, p) {
    var i = papers.indexOf(p);
    if (i >= 0) papers.splice(i, 1);
    if (home && home.p === p && home.year === p.year) return papers.splice(home.at, 0, p);
    var at = papers.findIndex(function (q) { return q.year <= p.year; });
    papers.splice(at < 0 ? papers.length : at, 0, p);
  }

  ZA.papers = {
    place: place,
    mark: function (papers, p) { home = { p: p, year: p.year, at: papers.indexOf(p) }; },

    doiBox: function (ctx) {
      var box = ZA.el('form', 'doi'), input = ZA.el('input'), go = ZA.el('button', 'primary', 'Add paper by DOI');
      var note = ZA.el('p', 'help doi-note');
      input.placeholder = 'DOI, e.g. 10.1021/acs.nanolett.5c03156';
      input.setAttribute('aria-label', 'DOI of the paper to add');
      go.type = 'submit';
      note.setAttribute('role', 'status');
      box.append(input, go, note);
      box.addEventListener('submit', async function (e) {
        e.preventDefault();
        var doi = doiOf(input.value), papers = ctx.data.papers, cites = ZA.store.data('citations');
        if (!doi) { note.textContent = 'That does not look like a DOI. A DOI starts with 10., for example 10.1021/acs.nanolett.5c03156.'; return; }
        var known = papers.filter(function (p) { return p.doi.toLowerCase() === doi; })[0];
        if (known) { ctx.open('papers', known); ZA.toast('That paper is already on the page.'); return; }
        go.disabled = true;
        note.textContent = 'Looking the paper up in OpenAlex...';
        try {
          var p = await lookup(doi);
        } catch (err) {
          note.textContent = err.message;
          go.disabled = false;
          return;
        }
        place(papers, p);
        var d = new Date();
        ctx.data.updated_note = 'Updated ' + d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '.';
        ctx.changed();
        note.textContent = 'Fetching the texts for its Cite button...';
        var cited = !!cites[doi];
        if (!cited) {
          try {
            cites[doi] = await citations(doi);
            cited = true;
            ctx.changed();
          } catch (err) { cited = false; }
        }
        ctx.open('papers', p);
        // the year is the value OpenAlex most often gets wrong for the page (see the Year box's help)
        ZA.focus('papers.' + papers.indexOf(p) + '.year');
        ZA.toast(cited ? 'Paper added, with its Cite button texts. Please check its year.'
          : 'Paper added. Its Cite button texts could not be fetched just now: press "Fetch them now" under "Texts for the Cite button" later. Please check its year.');
      });
      return box;
    },

    // the paper's entry in data/citations.json, one box per format, under a fold as most people never need it
    cite: function (paper, ctx) {
      var box = ZA.el('details', 'cite'), cites = ZA.store.data('citations'), entry = cites[paper.doi];
      box.appendChild(ZA.el('summary', null, 'Texts for the Cite button'));
      if (!entry) {
        box.appendChild(ZA.el('p', 'help', 'None stored yet, so the Cite button has nothing to show.'));
        var b = ZA.button('Fetch them now', '', function () {
          b.disabled = true;
          b.textContent = 'Fetching...';
          citations(paper.doi).then(function (c) {
            cites[paper.doi] = c;
            ctx.rebuild();
          }, function () { b.textContent = 'They could not be fetched from here'; });
        });
        box.appendChild(b);
        return box;
      }
      FORMATS.forEach(function (f) {
        var label = ZA.el('label', 'label', f[1]), t = ZA.el('textarea');
        label.htmlFor = t.id = 'cite-' + f[0];
        t.rows = f[0] === 'bibtex' || f[0] === 'ris' ? 8 : 3;
        t.value = entry[f[0]] || '';
        t.addEventListener('input', function () { entry[f[0]] = t.value; ctx.changed(); });
        box.append(label, t);
      });
      return box;
    }
  };
})();
