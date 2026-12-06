// Draws the Home page's opening (index.html) from data/home.json: headline, tagline, campus photo and two paragraphs.
ZL.render.home = function (d) {
  var photo = d.photo;
  return '<div class="wrap"><div class="lead"><div>' +
    '<h1' + ZL.at('headline') + '>' + ZL.esc(d.headline) + '</h1>' +
    '<p' + ZL.at('tagline') + ' class="deck">' + ZL.esc(d.tagline) + '</p></div>' +
    '<figure class="wide photo"><img' + ZL.at('photo.image') + ' src="' + ZL.esc(ZL.url(photo.image)) + '" alt="' +
    ZL.esc(photo.alt) + '" width="' + ZL.esc(photo.width) + '" height="' + ZL.esc(photo.height) + '"></figure></div>' +
    '<div class="cols">' +
    d.paragraphs.map(function (t, i) { return '<p' + ZL.at('paragraphs.' + i) + '>' + ZL.esc(t) + '</p>'; }).join('') +
    '</div></div>';
};
