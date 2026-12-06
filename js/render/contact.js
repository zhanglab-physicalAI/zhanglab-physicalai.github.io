// Draws the Contact page (Contact.html) from data/contact.json: the PI's and the assistant's details, directions, two maps.
ZL.render.contact = function (d) {
  var pi = d.pi, admin = d.admin, dir = d.directions;
  // the PI's address stays in its "[at]" form on the page; site.js turns it into a real one when it is clicked
  var piLines = pi.affiliation.map(ZL.esc).concat([
    'Email: <a' + ZL.at('pi.email') + ' class="mail" href="#">' + ZL.esc(pi.email) + '</a>',
    'Phone: ' + ZL.esc(pi.phone),
    'Address: ' + ZL.esc(pi.address),
    'Lab Address: ' + ZL.esc(pi.lab_address)
  ]);
  var adminLines = [
    ZL.esc(admin.role) + ':',
    ZL.esc(admin.name),
    'Email: <a' + ZL.at('admin.email') + ' href="' + ZL.esc('mailto:' + admin.email) + '">' + ZL.esc(admin.email) + '</a>',
    'Office: ' + ZL.esc(admin.office),
    'Phone: ' + ZL.esc(admin.phone)
  ];

  return '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div class="contact">' +
    '<p' + ZL.at('pi.name') + ' class="label">' + ZL.esc(pi.name) + '</p>' +
    '<p' + ZL.at('pi') + '>' + piLines.join('<br>\n') + '</p>' +
    '<p' + ZL.at('admin.heading') + ' class="label">' + ZL.esc(admin.heading) + '</p>' +
    '<p' + ZL.at('admin') + '>' + adminLines.join('<br>\n') + '</p>' +
    '<p' + ZL.at('directions.heading') + ' class="label">' + ZL.esc(dir.heading) + '</p>' +
    '<p><a' + ZL.at('directions.link_text') + ' href="' + ZL.esc(dir.link) + '" target="_blank" rel="noopener">' +
    ZL.esc(dir.link_text) + '</a></p>' +
    '<div class="maps">' +
    d.maps.map(function (m, i) {
      return '<figure' + ZL.at('maps.' + i) + ' class="wide"><a href="' + ZL.esc(m.link) + '" target="_blank" rel="noopener">' +
        '<img' + ZL.at('maps.' + i + '.image') + ' src="' + ZL.esc(ZL.url(m.image)) + '" alt="' + ZL.esc(m.alt) +
        '" width="' + ZL.esc(m.width) + '" height="' + ZL.esc(m.height) + '" loading="lazy"></a></figure>';
    }).join('') +
    '</div></div>';
};
