// Pictures: choosing a file, cutting it to the shape the page shows it in, shrinking it (longest side 2000 px, or
// the field's own size), and naming it after what it shows, in the folder the field already uses.
(function () {
  var ZA = window.ZA, el = function () { return ZA.el.apply(null, arguments); };
  var MAX = 2000;
  var dlg = document.getElementById('crop'), img = dlg.querySelector('img'), frame = dlg.querySelector('.crop-frame');
  // path of a picture cut in this visit -> the picture it was cut from and the frame used, so pressing Crop again can
  // move or widen the frame instead of only cutting more away
  var cuts = {};

  function pickFile() {
    return new Promise(function (resolve) {
      var input = document.getElementById('file');
      input.value = '';
      input.onchange = function () { if (input.files[0]) resolve(input.files[0]); };
      input.click();
    });
  }

  function clamp(v, lo, hi) { return Math.min(Math.max(v, lo), hi); }

  function blob(c, type) { return new Promise(function (resolve) { c.toBlob(resolve, type, 0.85); }); }

  // The file a picture becomes. A PNG that stays small keeps its sharp lines (a diagram); anything else becomes a JPEG
  // (quality 0.85), or a WebP when it has see-through parts, which a JPEG would fill in. A large PNG figure can be
  // 6 MB where a JPEG of it is 0.5 MB. Safari cannot write WebP and hands back a PNG instead.
  async function encode(c, png) {
    if (png) {
      var b = await blob(c, 'image/png');
      if (b.size <= 500 * 1024) return b;
    }
    var px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (var i = 3; i < px.length; i += 4) if (px[i] < 255) return blob(c, 'image/webp');
    return blob(c, 'image/jpeg');
  }

  // Shows the picture with a frame to drag and resize, then cuts and shrinks it. Resolves to
  // { blob, box, width, height } or null when cancelled; encode() picks the kind of file. again: the picture is
  // already on the page; its frame starts where it was (again.box, when known), and leaving it there changes nothing.
  function crop(file, f, holder, again) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file), ratio = f.crop, box, first, W, H;
      var png = file.type === 'image/png';
      // in percent of the picture, which changes size with the window (a tablet being turned)
      function show() {
        frame.style.left = box.x / W * 100 + '%';
        frame.style.top = box.y / H * 100 + '%';
        frame.style.width = box.w / W * 100 + '%';
        frame.style.height = box.h / H * 100 + '%';
      }
      function whole() {
        // with a fixed shape, the largest frame of that shape in the middle; otherwise the whole picture
        var w = ratio ? Math.min(W, H * ratio) : W, h = ratio ? w / ratio : H;
        box = { x: (W - w) / 2, y: (H - h) / 2, w: w, h: h };
        show();
      }
      function done(ok) {
        dlg.close();
        URL.revokeObjectURL(url);
        if (!ok || (again && ['x', 'y', 'w', 'h'].every(function (k) { return box[k] === first[k]; }))) return resolve(null);
        var r = { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) };
        // both rounded up, a cut at the right or bottom edge would reach 1 px past the picture and get a white line
        r.x = Math.min(r.x, W - r.w);
        r.y = Math.min(r.y, H - r.h);
        var s = Math.min(1, (f.max || MAX) / Math.max(r.w, r.h)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(r.w * s));
        c.height = Math.max(1, Math.round(r.h * s));
        var g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
        encode(c, png).then(function (b) { resolve({ blob: b, box: box, width: c.width, height: c.height }); });
      }

      frame.onpointerdown = function (e) {
        e.preventDefault();
        if (!e.isPrimary) return;  // a second finger would pull the frame to a point between the two
        frame.setPointerCapture(e.pointerId);
        var corner = e.target.dataset.corner || '', k = W / img.clientWidth, b = Object.assign({}, box);
        var x0 = e.clientX, y0 = e.clientY, least = Math.min(40 * k, W, H);
        frame.onpointermove = function (ev) {
          if (!ev.isPrimary) return;
          var dx = (ev.clientX - x0) * k, dy = (ev.clientY - y0) * k;
          if (!corner) {
            box.x = clamp(b.x + dx, 0, W - b.w);
            box.y = clamp(b.y + dy, 0, H - b.h);
            return show();
          }
          // a corner moves; the opposite one stays put
          var sx = corner[1] === 'e' ? 1 : -1, sy = corner[0] === 's' ? 1 : -1;
          var ax = sx > 0 ? b.x : b.x + b.w, ay = sy > 0 ? b.y : b.y + b.h;
          var roomW = sx > 0 ? W - ax : ax, roomH = sy > 0 ? H - ay : ay;
          var w = clamp(sx * (b.w * sx + dx), least, roomW), h = clamp(sy * (b.h * sy + dy), least, roomH);
          if (ratio) {
            if (w / h > ratio) h = w / ratio; else w = h * ratio;
            if (w > roomW) { w = roomW; h = w / ratio; }
            if (h > roomH) { h = roomH; w = h * ratio; }
          }
          box = { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w: w, h: h };
          show();
        };
      };
      frame.onpointerup = frame.onpointercancel = function () { frame.onpointermove = null; };

      dlg.querySelector('[data-act=whole]').hidden = !!ratio;
      dlg.querySelector('[data-act=whole]').onclick = function () { whole(); done(true); };
      dlg.querySelector('[data-act=cancel]').onclick = function () { done(false); };
      dlg.querySelector('[data-act=ok]').onclick = function () { done(true); };
      dlg.oncancel = function (e) { e.preventDefault(); done(false); };
      dlg.querySelector('.crop-hint').textContent = (ratio
        ? 'The page shows this picture ' + (ratio === 1 ? 'square' : ratio > 1 ? 'wider than tall' : 'taller than wide') +
          '. Drag the frame to choose the part to show, or drag a corner to make it bigger or smaller.'
        : 'Drag a corner of the frame to cut away edges you do not want, or use the whole picture.') +
        (f.hint ? ' ' + f.hint(holder) : '') +
        (again && !again.box ? ' A part that was cut away earlier is no longer in this picture: to get it back, press ' +
          'Replace and choose the original file.' : '');

      img.onerror = function () {
        URL.revokeObjectURL(url);
        ZA.toast('That file could not be opened as a picture. Please choose a JPEG or PNG file.');
        resolve(null);
      };
      img.onload = function () {
        W = img.naturalWidth;
        H = img.naturalHeight;
        dlg.showModal();
        whole();
        if (again && again.box) { box = Object.assign({}, again.box); show(); }
        first = Object.assign({}, box);
      };
      img.src = url;
    });
  }

  // "img/jane-doe.jpg", or "img/jane-doe-2.jpg" when that name is taken (a new name also means no visitor's
  // browser shows the old picture from its cache). The number goes on from the picture being replaced: publishing
  // jane-doe-2.jpg frees the name jane-doe.jpg, but browsers may still hold the old picture under it.
  async function freeName(stem, ext, old) {
    var last = old && old.indexOf(stem) === 0 && /^-(\d+)\./.exec(old.slice(stem.length));
    for (var n = last ? +last[1] + 1 : 1; ; n++) {
      var path = stem + (n > 1 ? '-' + n : '') + ext;
      if (!ZA.store.images[path] && !(await ZA.backend.exists(path))) return path;
    }
  }

  // file -> crop -> new picture in the working copy; holder is the object that keeps the picture's path (and its width
  // and height, when its fields have them). Resolves to true once the picture is in place.
  async function place(file, f, holder, fields, ctx, again) {
    var out = await crop(file, f, holder, again);
    if (!out) return false;
    var old = holder[f.key];
    var folder = old && old.indexOf('/') > 0 ? old.slice(0, old.lastIndexOf('/') + 1) : f.folder;
    var ext = { 'image/png': '.png', 'image/webp': '.webp' }[out.blob.type] || '.jpg';
    var path = await freeName(folder + ZA.slug(f.name(holder, ctx.item, ctx.data)), ext, old);
    ZA.store.addImage(path, out.blob);
    cuts[path] = { file: file, box: out.box };
    ZA.put(holder, f.key, path, fields);
    if (fields.some(function (x) { return x.key === 'width'; })) {
      ZA.put(holder, 'width', out.width, fields);
      ZA.put(holder, 'height', out.height, fields);
    }
    return true;
  }

  ZA.picture = {
    field: function (f, obj, ctx, fields) {
      var box = el('div', 'pic'), path = obj[f.key], side = el('div', 'pic-side'), thumb;
      if (path) {
        thumb = el('img', 'pic-thumb');
        thumb.src = ZA.store.url(path) || '../' + path;
        thumb.alt = '';
      } else {
        thumb = el('div', 'pic-thumb none', 'No photo');
      }
      box.appendChild(thumb);
      if (path) side.appendChild(el('span', 'pic-name', path));
      side.appendChild(ZA.button(path ? 'Replace' : 'Add photo', '', function () {
        var alt = box.closest('[data-path]').dataset.path.replace(/[^.]+$/, 'alt');
        ZA.picture.choose(f, obj, fields, ctx).then(function (ok) {
          if (!ok) return;
          ctx.rebuild();
          // the description read aloud to visitors who cannot see the picture still describes the old one
          if (!fields.some(function (x) { return x.key === 'alt'; })) return;
          ZA.focus(alt);
          document.querySelector('[data-path="' + alt + '"] input').select();
          ZA.toast('Now describe the new picture in "What the picture shows".');
        });
      }));
      if (path) {
        side.appendChild(ZA.button('Crop', '', function () {
          ZA.picture.recrop(f, obj, fields, ctx).then(function (ok) { if (ok) ctx.rebuild(); });
        }));
      }
      if (path && f.optional) {
        side.appendChild(ZA.button('Remove', 'quiet danger', function () {
          ZA.picture.forget(path, 'Remove this photo?', ctx).then(function (ok) {
            if (!ok) return;
            delete obj[f.key];
            ctx.rebuild();
          });
        }));
      }
      box.appendChild(side);
      return box;
    },

    choose: function (f, holder, fields, ctx) {
      return pickFile().then(function (file) { return place(file, f, holder, fields, ctx); });
    },

    // Cuts the picture that is there now. The result is a new file, so a page that shows the same picture keeps it whole.
    recrop: async function (f, holder, fields, ctx) {
      // the store forgets a picture whose name turned out to be taken on the site; the one there is another picture
      var path = holder[f.key], cut = ZA.store.url(path) && cuts[path], file = cut ? cut.file : ZA.store.images[path];
      if (!file) {
        var r = await fetch(ZA.store.url(path) || '../' + path).catch(function () { return {}; });
        if (!r.ok) {
          ZA.toast('That picture could not be loaded just now. Please try again in a minute.');
          return false;
        }
        file = await r.blob();
      }
      return place(file, f, holder, fields, ctx, cut || {});
    },

    // Asks before a picture comes off the page. One that is also used elsewhere stays there, and the question says
    // so: someone taking down a photo should not believe it is gone from the site when it is not.
    forget: function (path, question, ctx) {
      var others = ZA.store.uses(path);
      others.splice(others.indexOf(ctx.page.title), 1);
      var where = others.filter(function (t, i) { return others.indexOf(t) === i; }).map(function (t) {
        return t === ctx.page.title ? 'elsewhere on this page' : 'on the ' + t + ' page';
      });
      return ZA.ask(question + (where.length ? ' The same picture is also used ' + where.join(' and ') +
        ', and stays there.' : ''), [['', 'Cancel', 'quiet'], ['yes', 'Remove', 'primary']]).then(Boolean);
    }
  };
})();
