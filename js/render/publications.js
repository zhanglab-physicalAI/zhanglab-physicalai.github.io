// Draws the Publication page from data/publications.json: the papers under a heading for each year, newest first.
ZL.render.publications = function (d) {
  var NEW_TAB = ' target="_blank" rel="noopener"';

  // percent-encoded the way the tool that made the first links did (Python's quote), which also encodes !'()*
  function quote(s) {
    return encodeURIComponent(s).replace(/[!'()*]/g, function (c) {
      return '%' + c.charCodeAt(0).toString(16).toUpperCase();
    });
  }

  function figure(f, at) {
    if (!f) return '<div class="pf ph">Figure placeholder</div>';
    return '<figure class="pf"><img src="' + ZL.esc(ZL.url(f.image)) + '" alt="' + ZL.esc(f.alt) + '" width="' +
      ZL.esc(f.width) + '" height="' + ZL.esc(f.height) + '" loading="lazy"' + ZL.at(at + '.image') + '>' +
      // the lab's own figure has no licence to name
      '<figcaption>' + ZL.esc(f.caption) + (f.license ? ' · <a href="' + ZL.esc(f.license_url) + '"' + NEW_TAB +
      ZL.at(at + '.license') + '>' + ZL.esc(f.license) + '</a>' : '') + '</figcaption></figure>';
  }

  function paper(p, i) {
    var at = 'papers.' + i, doi = ZL.esc(p.doi);
    var authors = p.authors.split(', ').map(function (name) {
      return d.bold_names.indexOf(name) < 0 ? ZL.esc(name) : '<b>' + ZL.esc(name) + '</b>';
    }).join(', ');
    return '<li data-work="' + ZL.esc(p.openalex_id) + '"' + ZL.at(at) + '><div class="pp">' +
      '<a class="pt" href="https://doi.org/' + doi + '"' + NEW_TAB + ZL.at(at + '.title') + '>' + ZL.esc(p.title) + '</a>' +
      '<span class="pa"' + ZL.at(at + '.authors') + '>' + authors + '</span>' +
      '<span class="pv"><i' + ZL.at(at + '.venue') + '>' + ZL.esc(p.venue) + '</i>, ' + ZL.esc(p.year) + '</span>' +
      '<div class="pl">' +
      (p.pdf ? '<a href="' + ZL.esc(ZL.url(p.pdf)) + '"' + NEW_TAB + '>PDF</a>' : '') +
      // a search for the exact title, so the link follows any correction to the title
      '<a href="https://scholar.google.com/scholar?q=' + quote('"' + p.title + '"') + '"' + NEW_TAB + '>Google Scholar</a>' +
      '<a href="https://doi.org/' + doi + '"' + NEW_TAB + '>Journal</a>' +
      '<button type="button" class="cite" data-doi="' + doi + '">Cite</button>' +
      '</div></div>' + figure(p.figure, at + '.figure') + '</li>';
  }

  var h = '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div>' +
    '<p class="pubnote"' + ZL.at('updated_note') + '>' + ZL.esc(d.updated_note) + '</p>';
  // the papers are stored newest first; a new heading starts wherever the year changes
  d.papers.forEach(function (p, i) {
    if (i === 0 || p.year !== d.papers[i - 1].year) {
      h += (i ? '</ol>' : '') + '<h3 class="sub">' + ZL.esc(p.year) + '</h3><ol class="pubs">';
    }
    h += paper(p, i);
  });
  return h + '</ol><p class="pubgo"' + ZL.at('see_also') + '>' + ZL.rich(d.see_also) + '</p></div>';
};
