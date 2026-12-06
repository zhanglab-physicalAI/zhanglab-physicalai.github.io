// Draws the Research page (Research.html) from data/research.json: the intro, then one block per research area.
ZL.render.research = function (d) {
  return '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div>' +
    '<p' + ZL.at('intro') + ' class="intro">' + ZL.esc(d.intro) + '</p><div class="areas">' +
    // the areas are numbered 01, 02, ... by the style sheet, so their order here is their number
    d.areas.map(function (a, i) {
      var at = 'areas.' + i + '.', src = ZL.esc(ZL.url(a.image));
      // the picture links to its own file: the page's zoom viewer opens it, or the browser does when that is not available
      return '<div' + ZL.at('areas.' + i) + ' class="area"><h3' + ZL.at(at + 'title') + '>' + ZL.esc(a.title) + '</h3>' +
        '<p' + ZL.at(at + 'text') + '>' + ZL.esc(a.text) + '</p>' +
        '<a class="zoom" href="' + src + '"><img' + ZL.at(at + 'image') + ' src="' + src + '" alt="' + ZL.esc(a.alt) +
        '" width="' + ZL.esc(a.width) + '" height="' + ZL.esc(a.height) + '" loading="lazy"></a></div>';
    }).join('') + '</div></div>';
};
