// Draws the News page (News.html) from data/news.json: the items in list order (newest first), or the intro while there are none.
ZL.render.news = function (d) {
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // "2026-12-01" is shown as "Dec 1, 2026"; split by hand because new Date() reads it as UTC midnight, the day before in Pittsburgh
  function shown(date) {
    var p = date.split('-');
    return MONTHS[p[1] - 1] + ' ' + Number(p[2]) + ', ' + p[0];
  }

  return '<h1' + ZL.at('heading') + '>' + ZL.esc(d.heading) + '</h1><div>' + (d.items.length ?
    '<ol class="news">' + d.items.map(function (n, i) {
      var at = 'items.' + i + '.';
      return '<li' + ZL.at('items.' + i) + '><time' + ZL.at(at + 'date') + ' datetime="' + ZL.esc(n.date) + '">' + ZL.esc(shown(n.date)) + '</time>' +
        '<p' + ZL.at(at + 'text') + '>' + ZL.rich(n.text) + '</p></li>';
    }).join('') + '</ol>' :
    '<p' + ZL.at('intro') + ' class="intro">' + ZL.esc(d.intro) + '</p>') + '</div>';
};
