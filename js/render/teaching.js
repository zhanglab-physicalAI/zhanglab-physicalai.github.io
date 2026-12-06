// Draws the Teaching page (Teaching.html) from data/teaching.json: the banner photo, then one entry per course.
ZL.render.teaching = function (d) {
  var b = d.banner;
  return '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div>' +
    '<figure class="wide first"><img' + ZL.at('banner.image') + ' src="' + ZL.esc(ZL.url(b.image)) + '" alt="' + ZL.esc(b.alt) +
    '" width="' + ZL.esc(b.width) + '" height="' + ZL.esc(b.height) + '" loading="lazy"></figure>' +
    d.courses.map(function (c, i) {
      var at = 'courses.' + i + '.';
      return '<div' + ZL.at('courses.' + i) + ' class="course has-img">' +
        '<img' + ZL.at(at + 'image') + ' class="course-img" src="' + ZL.esc(ZL.url(c.image)) + '" alt="' + ZL.esc(c.alt) +
        '" width="' + ZL.esc(c.width) + '" height="' + ZL.esc(c.height) + '" loading="lazy"><div>' +
        '<h3><a' + ZL.at(at + 'title') + ' href="' + ZL.esc(ZL.url(c.link)) + '" target="_blank" rel="noopener">' + ZL.esc(c.title) + '</a></h3>' +
        '<div class="facts">' + c.facts.map(function (f, j) { return '<span' + ZL.at(at + 'facts.' + j) + '>' + ZL.esc(f) + '</span>'; }).join('') + '</div>' +
        '<p' + ZL.at(at + 'description') + '>' + ZL.esc(c.description) + '</p>' +
        // the note (a prerequisite, say) is set in grey under the description, and carries links
        (c.note ? '<p' + ZL.at(at + 'note') + '>' + ZL.rich(c.note) + '</p>' : '') +
        '</div></div>';
    }).join('') + '</div>';
};
