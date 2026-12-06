// Draws the People page (Team.html) from data/people.json: the group photo, the PI card, then one list per group.
ZL.render.people = function (d) {
  var photo = d.group_photo, pi = d.pi, portrait = pi.portrait;

  function member(m, i) {
    var at = 'members.' + i + '.';
    // an alumnus is listed with where they went instead of an address
    if (m.destination) {
      return '<li' + ZL.at('members.' + i) + '><span' + ZL.at(at + 'name') + ' class="n">' + ZL.esc(m.name) + '</span> ' +
        '<span' + ZL.at(at + 'destination') + ' class="e co">(' + ZL.esc(m.destination) + ')</span></li>';
    }
    // every head shot is prepared as a 240 px square, and its alt text is the person's name
    return '<li' + ZL.at('members.' + i) + '>' +
      (m.photo ? '<img' + ZL.at(at + 'photo') + ' class="av" src="' + ZL.esc(ZL.url(m.photo)) + '" alt="' + ZL.esc(m.name) +
        '" width="240" height="240" loading="lazy">' : '') +
      '<span class="who"><span' + ZL.at(at + 'name') + ' class="n">' + ZL.esc(m.name) + '</span>' +
      (m.email ? '<a' + ZL.at(at + 'email') + ' class="e" href="mailto:' + ZL.esc(m.email) + '">' + ZL.esc(m.email) + '</a>' : '') +
      '</span></li>';
  }

  var h = '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div>' +
    '<figure class="wide first"><img' + ZL.at('group_photo.image') + ' src="' + ZL.esc(ZL.url(photo.image)) +
    '" alt="' + ZL.esc(photo.alt) + '" width="' + ZL.esc(photo.width) + '" height="' + ZL.esc(photo.height) + '" loading="lazy"></figure>' +
    '<p' + ZL.at('pi_label') + ' class="label">' + ZL.esc(d.pi_label) + '</p>' +
    '<div class="pi"><img' + ZL.at('pi.portrait.image') + ' class="portrait" src="' + ZL.esc(ZL.url(portrait.image)) +
    '" alt="' + ZL.esc(portrait.alt) + '" width="' + ZL.esc(portrait.width) + '" height="' + ZL.esc(portrait.height) + '"><div>' +
    '<h3><a' + ZL.at('pi.name') + ' href="' + ZL.esc(ZL.url(pi.link)) + '" target="_blank" rel="noopener">' + ZL.esc(pi.name) + '</a></h3>' +
    pi.titles.map(function (t, i) { return '<p' + ZL.at('pi.titles.' + i) + ' class="meta">' + ZL.esc(t) + '</p>'; }).join('') +
    '<p' + ZL.at('pi.bio') + ' class="bio">' + ZL.esc(pi.bio) + '</p></div></div>';

  // members stay in list order within their group, so changing a member's "group" moves them to that list
  d.groups.forEach(function (g, gi) {
    h += '<p' + ZL.at('groups.' + gi + '.label') + ' class="label">' + ZL.esc(g.label) + '</p>' +
      '<ul' + ZL.at('groups.' + gi) + ' class="people">';
    d.members.forEach(function (m, mi) {
      if (m.group === g.id) h += member(m, mi);
    });
    h += '</ul>';
  });

  return h + '</div>';
};
