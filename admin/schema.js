// The form for each page: which data file feeds it and every value in that file, in the file's own order (a value
// the editor adds back, such as a photo for someone who had none, goes where the other entries have it).
// Field kinds: text, long (several lines), rich (a paragraph with bold, italic, links...), url, date, number, select,
// image, group (values kept together, e.g. a picture and its size), list, and cite (the Cite button's texts).
// optional: the file leaves the value out when it is empty. show: the field is only offered when this says so.
// A page's quick list (People's members, News's items) has its "Add" button at the top of the page's form and in the
// form of each of its items; a list's from names another list whose items' forms have it too (a group's form: "Add a
// person to this group"), and its first the field its items' forms start in.
(function () {
  var ZA = window.ZA;

  // a file name made from what the picture shows: "Yichuan (Michael) Li" -> "yichuan-michael-li"
  ZA.slug = function (s) {
    return String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9._]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60).replace(/[-.]+$/, '') || 'picture';
  };

  // the words of a paragraph that may carry links and bold, for a list label
  ZA.plain = function (html) {
    var t = document.createElement('template');
    t.innerHTML = html || '';
    return t.content.textContent;
  };

  // "2026-12-05" in Pittsburgh (the browser's own time), as the News dates are written
  ZA.today = function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  function f(kind, key, label, help, more) {
    return Object.assign({ kind: kind, key: key, label: label, help: help || '' }, more);
  }

  // a picture with its description and size, as every page but People keeps them
  function picture(folder, name, more) {
    return [
      f('image', 'image', 'Picture', '', Object.assign({ folder: folder, name: name }, more)),
      f('text', 'alt', 'What the picture shows', 'One sentence, read aloud to visitors who cannot see it.'),
      f('number', 'width', 'Width in pixels', 'Filled in when you choose a picture.'),
      f('number', 'height', 'Height in pixels', 'Filled in when you choose a picture.')
    ];
  }

  function line(noun) {
    return { item: f('text', '', noun), noun: noun.toLowerCase(), blank: function () { return ''; } };
  }

  function notAlumni(m) { return m.group !== 'alumni'; }

  // Alumni are listed with where they went instead of an e-mail address and a photo (js/render/people.js). Moving
  // someone into or out of Alumni puts away what the new place does not show, so it is not published unseen, and
  // moving them back gives it back (a photo only while there is one: publishing them as alumni deletes the file).
  var away = new WeakMap();
  function regroup(m) {
    var off = m.group === 'alumni' ? ['email', 'photo'] : ['destination'], back = away.get(m) || {}, kept = {};
    off.forEach(function (k) { if (k in m) { kept[k] = m[k]; delete m[k]; } });
    Object.keys(back).forEach(function (k) {
      if (off.indexOf(k) < 0 && (k !== 'photo' || ZA.store.has(back[k]))) ZA.put(m, k, back[k], PERSON);
    });
    away.set(m, kept);
    if (kept.email || kept.photo) ZA.toast(m.name + ' is now listed under Alumni, without e-mail address and photo. Add where they work now, if you know it.');
  }

  // "2026-12-05" as the News page shows it: "Dec 5, 2026"
  function day(date) {
    return new Date(date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  var PERSON = [
    f('text', 'name', 'Name'),
    f('select', 'group', 'Group', '', { change: regroup,
      options: function (d) { return d.groups.map(function (g) { return [g.id, g.label]; }); } }),
    f('text', 'email', 'E-mail', '', { type: 'email', optional: true, show: notAlumni }),
    // the page shows every head shot as a small circle and the files are 240 px squares (js/render/people.js)
    f('image', 'photo', 'Photo', 'Optional.', { optional: true, folder: 'img/', crop: 1, max: 240, show: notAlumni,
      name: function (m) { return m.name; } }),
    f('text', 'destination', 'Where they work now (alumni only)', 'For example "Intel". Shown after the name.',
      { optional: true, show: function (m) { return m.group === 'alumni'; } })
  ];

  ZA.pages = [
    { id: 'home', title: 'Home', file: 'index.html', fields: [
      f('text', 'headline', 'Headline', 'The large title at the top of the page.'),
      f('long', 'tagline', 'Line under the headline'),
      f('group', 'photo', 'Photo', 'Beside the headline. The page shows it 4:3 (a little wider than tall).',
        { fields: picture('img/', function () { return 'home-photo'; }, { crop: 4 / 3 }) }),
      f('list', 'paragraphs', 'Paragraphs', 'Side by side under the headline.',
        { item: f('long', '', 'Paragraph'), noun: 'paragraph', blank: function () { return ''; } })
    ] },

    { id: 'research', title: 'Research', file: 'Research.html', fields: [
      f('text', 'heading', 'Page title'),
      f('long', 'intro', 'Introduction', 'The paragraph above the research areas.'),
      f('list', 'areas', 'Research areas', 'Numbered 01, 02, 03 ... in this order.', {
        noun: 'research area',
        summary: function (a) { return a.title; },
        blank: function () { return { title: '', text: '', image: '', alt: '', width: 0, height: 0 }; },
        item: f('group', '', 'Research area', '', { fields: [
          f('text', 'title', 'Title'),
          f('long', 'text', 'Text')
        ].concat(picture('img/', function (a) { return 'research-' + a.title; })) })
      })
    ] },

    { id: 'publications', title: 'Publication', file: 'Publications.html', files: ['publications', 'citations'], fields: [
      f('text', 'heading', 'Page title'),
      f('text', 'updated_note', 'Last-updated note', 'Under the title. It changes to today when you add a paper.'),
      f('list', 'bold_names', 'Names in bold', 'Wherever one of these names is in an author list, it is shown in bold. ' +
        'Write it exactly as in the author lists.', line('Name')),
      f('list', 'papers', 'Papers', 'Grouped by year, newest first. Add a new paper by its DOI.', {
        noun: 'paper', search: true, doi: true,
        summary: function (p) { return p.title; },
        groups: function (d) {
          return d.papers.map(function (p) { return p.year; })
            .filter(function (y, i, all) { return all.indexOf(y) === i; })
            .map(function (y) { return [y, String(y)]; });
        },
        groupOf: function (p) { return p.year; },
        item: f('group', '', 'Paper', '', { fields: [
          f('long', 'title', 'Title', 'For formulas use the small digits, e.g. MoS₂ (copy them from here: ₀₁₂₃₄₅₆₇₈₉ ⁰¹²³⁴⁵⁶⁷⁸⁹).'),
          f('long', 'authors', 'Authors', 'Separated by a comma and a space, as in the journal.'),
          f('text', 'venue', 'Journal', 'Shown in italics.'),
          f('number', 'year', 'Year', 'The year of the journal issue; "Add paper by DOI" fills in the year the paper came ' +
            'out online, so check it. Changing the year moves the paper to the top of that year.', {
            focus: function (p, ctx) { ZA.papers.mark(ctx.data.papers, p); },
            change: function (p, ctx) { ZA.papers.place(ctx.data.papers, p); }
          }),
          f('text', 'doi', 'DOI', 'For example 10.1021/acs.nanolett.5c03156. The title and the Journal button open it.'),
          f('url', 'pdf', 'PDF link', 'A free PDF of the article, filled in by "Add paper by DOI" when one is known. Leave it ' +
            'empty if there is none.', { optional: true }),
          f('group', 'figure', 'Figure', 'Without one, the page shows a placeholder. Only use pictures the lab may repost: ' +
            'its own, or from an article under a Creative Commons licence (then fill in the licence).', {
            optional: true, add: 'Add figure',
            blank: function () { return { image: '', alt: '', width: 0, height: 0, caption: '', license: '', license_url: '' }; },
            fields: picture('pubPIC/', function (fig, p) { return p.doi.replace(/\//g, '_'); },
              { hint: function (fig) {
                return /\bND\b/.test(fig.license)
                  ? 'The licence filled in here, ' + fig.license + ', does not allow a cropped figure: keep the whole picture.'
                  : 'A figure under a licence with "ND" (no derivatives) must be shown whole: keep the whole picture.';
              } })
              .concat([
                f('text', 'caption', 'Caption', 'For example "Fig. 1" or "Graphical abstract".'),
                f('text', 'license', 'Licence', 'For example "CC BY 4.0".'),
                f('url', 'license_url', 'Licence link', 'For example https://creativecommons.org/licenses/by/4.0/')
              ])
          }),
          f('cite', '', 'Citation texts', 'What the Cite button shows, one box per format.'),
          f('text', 'openalex_id', 'OpenAlex ID', 'Filled in by "Add paper by DOI". The weekly paper job uses it to recognise papers that are already listed.')
        ] })
      }),
      f('rich', 'see_also', 'Line under the list', 'With its link to Google Scholar.')
    ] },

    { id: 'news', title: 'News', file: 'News.html', quick: 'items', fields: [
      f('text', 'heading', 'Page title'),
      f('long', 'intro', 'Text shown while there is no news'),
      f('list', 'items', 'News', 'Shown newest first.', {
        noun: 'news item', first: 'text',
        summary: function (n) { return day(n.date) + '   ' + ZA.plain(n.text); },
        blank: function () { return { date: ZA.today(), text: '' }; },
        // the page lists the items in file order, so the file is kept newest first
        sort: function (a, b) { return b.date.localeCompare(a.date); },
        item: f('group', '', 'News item', '', { fields: [
          f('date', 'date', 'Date', '', { change: function (n, ctx) { ctx.data.items.sort(function (a, b) { return b.date.localeCompare(a.date); }); } }),
          f('rich', 'text', 'Text', 'To add a link, select the words and press Link.')
        ] })
      })
    ] },

    { id: 'people', title: 'People', file: 'Team.html', quick: 'members', fields: [
      f('text', 'heading', 'Page title'),
      f('group', 'group_photo', 'Group photo', '', { fields: picture('img/', function () { return 'group-photo'; }) }),
      f('text', 'pi_label', 'Label above the professor', 'For example "Principal Investigator".'),
      f('group', 'pi', 'Professor', '', { fields: [
        f('text', 'name', 'Name'),
        f('url', 'link', 'Link on the name', 'Usually the ECE directory page.'),
        f('group', 'portrait', 'Portrait', 'The page shows it a little taller than wide.',
          { fields: picture('img/', function (o, item, d) { return d.pi.name; }, { crop: 400 / 460 }) }),
        f('list', 'titles', 'Title lines', 'Each one is a line under the name.', line('Line')),
        f('long', 'bio', 'Biography')
      ] }),
      f('list', 'groups', 'Groups', 'The headings people are listed under, in this order. Change a name to rename the group.', {
        noun: 'group', inline: true,
        summary: function (g) { return g.label; },
        // the id files people under the group and never shows; a new one only has to differ from the others
        blank: function () { return { id: 'group-' + Date.now().toString(36), label: '' }; },
        canDelete: function (g, d) {
          var n = d.members.filter(function (m) { return m.group === g.id; }).length;
          return n ? 'Move the ' + (n === 1 ? 'person' : n + ' people') + ' in "' + g.label + '" to another group first.' : '';
        },
        item: f('group', '', 'Group', '', { fields: [f('text', 'label', 'Name')] })
      }),
      f('list', 'members', 'People', 'Listed under their group, in this order. To move someone to Alumni, change their group.', {
        noun: 'person', from: 'groups',
        summary: function (m) { return m.name; },
        groups: function (d) { return d.groups.map(function (g) { return [g.id, g.label]; }); },
        groupOf: function (m) { return m.group; },
        // near: the group, or the person, whose form the new person was added from
        blank: function (d, near) { return { name: '', group: near ? near.group || near.id : d.groups[0].id }; },
        addText: function (near, d) {
          var g = d.groups.filter(function (g) { return g.id === (near.group || near.id); })[0];
          return (near.group ? 'Add another person' : 'Add a person') + (g ? ' to ' + g.label : '');
        },
        item: f('group', '', 'Person', '', { fields: PERSON })
      })
    ] },

    { id: 'teaching', title: 'Teaching', file: 'Teaching.html', fields: [
      f('text', 'heading', 'Page title'),
      f('group', 'banner', 'Banner photo', '', { fields: picture('img/', function () { return 'teaching-banner'; }) }),
      f('list', 'courses', 'Courses', '', {
        noun: 'course',
        summary: function (c) { return c.title; },
        blank: function () { return { title: '', link: '', facts: [], image: '', alt: '', width: 0, height: 0, description: '' }; },
        item: f('group', '', 'Course', '', { fields: [
          f('text', 'title', 'Course number and name', 'For example "18-310: Fundamentals of Semiconductor Devices".'),
          f('url', 'link', 'Course page'),
          f('list', 'facts', 'Facts', 'Short facts in a row under the title, for example "Semester: Spring".', line('Fact'))
        ].concat(picture('teachingPIC/', function (c) { return c.title.split(':')[0]; }), [
          f('long', 'description', 'Description'),
          f('rich', 'note', 'Note', 'Optional. In grey under the description, for example the prerequisites.', { optional: true })
        ]) })
      })
    ] },

    { id: 'join', title: 'Join Us', file: 'Join.html', fields: [
      f('text', 'heading', 'Page title'),
      f('long', 'intro', 'Who the lab is looking for'),
      f('text', 'contact_heading', 'Heading above the contact sentence'),
      f('text', 'contact_before_email', 'Words before the e-mail address'),
      f('text', 'email', 'E-mail address', 'Written as "name [at] cmu [dot] edu" so that robots cannot collect it. ' +
        'A visitor\'s click turns it back into a real address.'),
      f('text', 'contact_after_email', 'Words after the e-mail address')
    ] },

    { id: 'contact', title: 'Contact', file: 'Contact.html', fields: [
      f('text', 'heading', 'Page title'),
      f('group', 'pi', 'Professor', '', { fields: [
        f('text', 'name', 'Name'),
        f('list', 'affiliation', 'Affiliation lines', 'Each one is a line under the name.', line('Line')),
        f('text', 'email', 'E-mail address', 'Written as "name [at] cmu [dot] edu" so that robots cannot collect it.'),
        f('text', 'phone', 'Phone'),
        f('text', 'address', 'Office address'),
        f('text', 'lab_address', 'Lab address')
      ] }),
      f('group', 'admin', 'Administrative contact', '', { fields: [
        f('text', 'heading', 'Heading'),
        f('text', 'role', 'Role'),
        f('text', 'name', 'Name'),
        f('text', 'email', 'E-mail', '', { type: 'email' }),
        f('text', 'office', 'Office'),
        f('text', 'phone', 'Phone')
      ] }),
      f('group', 'directions', 'Directions', '', { fields: [
        f('text', 'heading', 'Heading'),
        f('text', 'link_text', 'Link text'),
        f('url', 'link', 'Link')
      ] }),
      f('list', 'maps', 'Maps', '', {
        noun: 'map',
        summary: function (m) { return m.alt; },
        blank: function () { return { image: '', alt: '', width: 0, height: 0, link: '' }; },
        item: f('group', '', 'Map', '', { fields: picture('img/', function (m) { return 'contact-map-' + m.alt; }).concat([
          f('url', 'link', 'Where a click on the map goes')
        ]) })
      })
    ] }
  ];
})();
