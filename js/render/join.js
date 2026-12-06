// Draws the Join Us page (Join.html) from data/join.json: who we are looking for, then how to get in touch.
ZL.render.join = function (d) {
  return '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div>' +
    '<p' + ZL.at('intro') + ' class="cta">' + ZL.esc(d.intro) + '</p>' +
    '<h3' + ZL.at('contact_heading') + ' class="sub">' + ZL.esc(d.contact_heading) + '</h3>' +
    // the address stays in its "[at]" form on the page; site.js turns it into a real one when it is clicked
    '<p' + ZL.at('contact_before_email') + ' class="cta">' + ZL.esc(d.contact_before_email) + ' <a' + ZL.at('email') + ' class="mail" href="#">' +
    ZL.esc(d.email) + '</a> ' + ZL.esc(d.contact_after_email) + '</p></div>';
};
