// The review before publishing: what changed on a page, value by value and in the words of its form, so that a slip
// of the keyboard in the wrong box shows before it goes live. For example
//   Professor › Phone: "(412) 268-3944" → "(412) 268-1234"
//   People › Jingyi Zou › Group: "Postdoctoral Fellow" → "Alumni"
//   People: added "Zoë O'Brien"
(function () {
  var ZA = window.ZA;

  function same(a, b) { return ZA.store.canon(a) === ZA.store.canon(b); }

  function short(t, n) { return t.length > n ? t.slice(0, n - 1) + '…' : t; }

  function quote(t) { return t ? '“' + t + '”' : 'nothing'; }

  // a value as the form shows it: a group's name rather than its id, a paragraph's words without their tags
  function text(f, v, d) {
    if (v == null) return '';
    if (f.kind === 'select') return f.options(d).filter(function (o) { return o[0] === v; }).map(function (o) { return o[1]; })[0] || v;
    return f.kind === 'rich' ? ZA.plain(v) : String(v);
  }

  // a long text is cut down to the part that changed, with a few words around it
  function cut(t, from, to) {
    var a = Math.max(0, from - 30), b = Math.min(t.length, to + 30, a + 160);
    return (a ? '…' : '') + t.slice(a, b) + (b < t.length ? '…' : '');
  }

  function change(f, a, b, d) {
    var x = text(f, a, d), y = text(f, b, d), s = 0, e = 0;
    if (x === y) return 'its links or formatting changed';
    if (x.length + y.length > 120) {
      while (s < x.length && x[s] === y[s]) s++;
      while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
      x = cut(x, s, x.length - e);
      y = cut(y, s, y.length - e);
    }
    return quote(x) + ' → ' + quote(y);
  }

  function walk(fields, a, b, at, d, out) {
    fields.forEach(function (f) {
      var x = a[f.key], y = b[f.key], here = at.concat(f.label);
      if (same(x, y)) return;
      if (f.kind === 'group' && x && y) return walk(f.fields, x, y, here, d, out);
      if (f.kind === 'group') return out.push(here.join(' › ') + (y ? ': added' : ': removed'));
      if (f.kind === 'list') return list(f, x || [], y || [], here, d, out);
      out.push(here.join(' › ') + ': ' + change(f, x, y, d));
    });
  }

  // The entries of a list before and after are matched up: unchanged ones first, then by name (a person, a paper's
  // title), then by place, so that a renamed person reads as a new name rather than as one deleted and one added.
  function list(f, x, y, at, d, out) {
    var n = out.length, pairs = [];
    var name = function (v) { return f.summary ? f.summary(v, d) : String(v); };
    var called = function (v) { return name(v) ? quote(short(name(v).replace(/\s+/g, ' '), 80)) : 'a ' + f.noun + ' without a name'; };
    var left = x.map(function (v, i) { return { v: v, i: i }; }), right = y.map(function (v, i) { return { v: v, i: i }; });
    [function (p, q) { return same(p.v, q.v); },
      function (p, q) { return name(p.v) && name(p.v) === name(q.v); },
      function (p, q) { return p.i === q.i; }].forEach(function (match) {
      left = left.filter(function (p) {
        var q = right.filter(function (q) { return match(p, q); })[0];
        if (q) {
          pairs.push([p.v, q.v]);
          right.splice(right.indexOf(q), 1);
        }
        return !q;
      });
    });
    pairs.forEach(function (p) {
      if (same(p[0], p[1])) return;
      if (f.item.kind === 'group') walk(f.item.fields, p[0], p[1], at.concat(short(name(p[1]) || name(p[0]) || 'a ' + f.noun, 60)), d, out);
      else out.push(at.join(' › ') + ': ' + change(f.item, p[0], p[1], d));
    });
    right.forEach(function (q) { out.push(at.join(' › ') + ': added ' + called(q.v)); });
    left.forEach(function (p) { out.push(at.join(' › ') + ': deleted ' + called(p.v)); });
    if (out.length === n) out.push(at.join(' › ') + ': new order');
  }

  ZA.review = function (p) {
    var out = [], d = ZA.store.data(p.id);
    walk(p.fields, ZA.store.base(p.id), d, [], d, out);
    if (p.files && ZA.store.changed('citations')) out.push('Texts for the Cite button');
    return out;
  };
})();
