# Site editor (admin/)

A page for changing the website without touching code: https://zhanglab-physicalai.github.io/admin/

It shows each page of the site exactly as visitors see it, with a side panel of plain forms. A click on any text or
picture opens the form at that place. Changes stay in the editor (and survive closing the browser) until someone
presses **Publish changes**. Publishing makes one commit to the `main` branch of this repository, and GitHub Pages
puts it live about a minute later.

Everyone who edits the site signs in with the same username and password. No GitHub account is needed.

## Files

| File | What it does |
|---|---|
| `index.html` | The editor page: sign-in screen, top bar with the page tabs, the page frame, the side panel, the dialogs. Marked `noindex`. |
| `admin.css` | Its look: the site's own fonts and colours, large buttons for a tablet. |
| `config.js` | Repository, branch, and the live site's address. |
| `schema.js` | One entry per page: which data file feeds it and a form field for every value in that file, in the file's own order, with labels and help text. |
| `store.js` | The working copy: the data as read from the site, the data being edited, new pictures. Keeps unpublished work in the browser (localStorage for data, Cache Storage for pictures) and works out what publishing writes. |
| `key.json` | The site's GitHub key, encrypted with the username and password. Written by `setup.html`; not there until a password is set. |
| `key.js` | Locks and unlocks that key, and signs with it. |
| `github.js` | Signing in, reading the data files from GitHub, publishing as one commit. |
| `local.js` | Local test mode: reads and writes the files of the folder the editor is served from (see "Testing on your own computer"). |
| `form.js` | Builds the forms from `schema.js`: text boxes, paragraph boxes with Bold/Italic/Link/subscript/superscript, lists (add, delete, move up and down, drag). |
| `picture.js` | Choosing a picture, cropping it to the shape the page uses, shrinking it, naming it. |
| `papers.js` | Publication page: "Add paper by DOI" (OpenAlex) and the Cite button's texts (doi.org). |
| `review.js` | The list shown before publishing: every changed value, with its label, before and after. |
| `editor.js` | Ties it together: sign-in screen, tabs, the page frame, clicks on the page, the panel, publishing, discarding. |
| `setup.html`, `setup.js` | Sets or changes the username and password. |

Outside this folder the editor relies on:

- `js/site.js`: `ZL.editing` is true when a page is opened with `?edit`; the page then waits to be drawn by the editor
  instead of loading its data file, and `ZL.at(path)` marks every drawn value with `data-edit="path"` (for example
  `members.3.email`) so a click can find its form field. The site's own e-mail link handler does nothing while editing.
- `js/render/*.js`: the same drawing code draws the public page and the editor's preview.
- `Research.html`: its picture viewer does nothing while editing.
- `tools/serve.py` (in the lab's `Lab Webside Update` folder, not in this repository): accepts the local test mode's
  writes.

## How it works

- **The preview.** The frame loads the real page (for example `../Team.html?edit`) and the editor draws it from its
  working copy with the page's own drawing code, again on every keystroke. New pictures that are not published yet are
  shown from the browser. Links, the Cite button and the picture viewer do nothing in the frame; a click picks what to
  change. A click on the page's own menu switches the editor to that page.
- **Forms.** A click on something in a list (a person, a paper, a course) opens that item's form with the field ready.
  Text that has no outline of its own (the Contact page's address lines, the parts of the Join Us sentence) is in the
  page's form: **All fields**. Every value of every data file is in some form. People and News have their "Add"
  button at the top of the page's form too, and in the form of a person or a group (with that group chosen) or of a
  news item. An item added and left without anything typed into it is taken out again.
- **Unpublished work** is kept in this browser until it is published or discarded. Tabs with changes have a red dot.
  **Discard** drops the changes of the current page or of all pages. On a shared computer the next person finds it there
  too; the list shown before publishing has every change in it. Work from the local test mode is kept apart from GitHub
  work, so a test can never be published to the live site. Safari deletes unpublished work, and the sign-in, after seven
  days of use without a visit to the website, so publish within a week there.
- **Publishing** lists every changed value with its label, before and after (`review.js`), then writes one commit with a
  message like "Update People page (site editor)". If someone else (or the weekly paper job) changed the same data file
  on GitHub since the editing began, nothing is published: the editor says which page, and offers to load the latest
  version so the change can be made again. A change to another file meanwhile is fine; the commit is built on top of it.
  The menu under the username links to **History of changes** (the repository's list of commits; in GitHub Desktop,
  "Revert Changes in Commit" undoes one). Everything published here appears there as "zhang-lab-site-editor[bot]": with
  one shared sign-in, the history shows what changed and when, but not who did it.
- **Pictures** are cropped to the shape the page shows (square for people's photos, the portrait's 400:460, 4:3 for the
  home page photo, anything for the rest), shrunk to at most 2000 px on the longest side (people's photos to the 240 px
  squares the People page uses), saved as JPEG (quality 0.85), as WebP when they have see-through parts (Safari makes
  those PNG), or kept as PNG when they come as PNG and stay under 500 KB (diagrams with sharp lines), and named after
  what they show (`img/jane-doe.jpg`, `pubPIC/10.1021_acs.nanolett.5c03156.png`) in the folder the field already uses. A
  name that is taken gets `-2`. Width and height are filled in. A picture that a publish leaves unused anywhere in the
  data (a replaced photo, a removed figure) is deleted from the repository in the same commit; the history keeps it.
  Just before the commit, the editor reads every data file again and keeps any picture one of them still uses (another
  page may have started using it meanwhile). Before a picture is removed that is also used elsewhere, the editor says
  so.
  **Crop** cuts a picture that is already on the page. The result is a new file, so another page showing the same
  picture keeps it whole. Until the editor is closed, pressing Crop again starts from the uncut picture; after that only
  the cut one exists, and getting a part back means Replace with the original file.
  Photos from an iPhone in HEIC format open in Safari but not in Chrome; export them as JPEG for Chrome.
- **Publications.** "Add paper by DOI" asks OpenAlex for the title, authors, journal, year, OpenAlex ID and PDF link,
  puts the paper at the top of its year and sets the "Updated ..." note to today. It then asks doi.org for the seven
  Cite texts, with the same Accept headers as `tools/add_new_publications.py` (this works from the browser; tested in
  December 2026). If that fails, the paper is added without them, and "Fetch them now" in its form asks again. OpenAlex
  gives the year a paper came out online; the page uses the journal issue's year, so check it. Deleting a paper does not
  stop the weekly paper job from adding it back: for that, add its ID to `exclude_works` in the job's configuration (see
  `tools/README.md`). The weekly paper job is planned and does not run yet (December 2026).

## How sign-in works

There is no server and no list of users. The website's GitHub key is in this repository, in `admin/key.json`, encrypted
with the username and password; signing in means decrypting it in the browser.

1. The setup page has GitHub create a **GitHub App** (GitHub's name for a program with its own key) that can read and
   write the files of this one repository and nothing else. Its key does not expire and belongs to the organization, so
   it keeps working when people leave.
2. The page encrypts that key: the username and password go through PBKDF2 (SHA-256, 1,000,000 rounds, random salt) and
   the result is the AES-256-GCM key that locks it. Only the locked key is saved. The password itself is stored nowhere,
   which is also why nobody can look it up.
3. Signing in unlocks the key in the browser. With it the editor signs a short note (a JWT) that GitHub exchanges for a
   token that works for one hour on this repository; the editor gets a new one when needed.
4. The browser stays signed in until **Sign out** (Safari: at most seven days without a visit). It keeps the key in
   IndexedDB in a form it can sign with but that no page can read out.

**What this rests on.** `key.json` is public, so anyone can try passwords on a copy of it, as often as they like and
without anybody noticing. A long random password makes that hopeless; a short or reused one, or one made of words, does
not. GitHub's own advice is to keep App keys on a server. This site has none on purpose: there is nothing to pay for,
update or move in the coming years. The worst someone with the password can do is change this website's
files; the lab's other repositories are out of reach, and the history brings everything back (step 4 below protects it).

**Keep the address to the editor.** A signed-in browser keeps its sign-in under the address
`https://zhanglab-physicalai.github.io`. GitHub serves the Pages site of every other repository of the organization from
that same address, and a script there could publish with it. So no other repository of zhanglab-physicalAI may have a
GitHub Pages site (step 5 below; owners can still make one, so they should not).

## Setting the password (once)

You need to be an owner of the zhanglab-physicalAI organization on GitHub. It takes about five minutes.

1. Have the username and a password ready: at least 16 characters from a password generator, used nowhere else.
2. Open https://zhanglab-physicalai.github.io/admin/setup.html and press **Continue to GitHub**. GitHub shows the name
   of the App; press **Create GitHub App**.
3. Back on the setup page, type the username and the password and press **Save**. Then **Continue to GitHub** again:
   choose **Only select repositories**, pick `zhanglab-physicalai.github.io` and nothing else, and press **Install**.
   The page refuses to go on if the App can reach another repository. It then saves `key.json` (a commit on `main`) and
   says when the live site has it.
4. Protect the history, so that nobody with the password can erase it: in the repository's **Settings > Rules >
   Rulesets > New branch ruleset**, name it, set **Enforcement status** to **Active**, add the default branch under **Target
   branches**, leave **Restrict deletions** and **Block force pushes** ticked and everything else unticked, and press
   **Create**.
5. Keep other sites off the editor's address (why: see above): in the organization's **Settings > Member privileges >
   Pages creation**, untick **Public** and press **Save**.

Give people the password in person or through a password manager, not by e-mail.

## Changing the password

Do this when someone who knows it leaves the lab, or when it was lost or seen by others. Encrypting the same key again
would not help, because the old `key.json` stays in the history and the old password still opens it. So the key itself
is replaced:

1. On GitHub open the organization's **Settings > Developer settings > GitHub Apps** (the setup page links to it), press
   **Edit** beside "Zhang Lab site editor", then **Advanced** and **Delete GitHub App**. From then on the old password
   opens nothing, and every browser that was signed in is signed out.
2. If someone may have misused the old password, look through the repository's history before going on. The editor only
   changes `data/*.json` and pictures (and the setup page `admin/key.json`). Undo any other change that the person who
   looks after the code does not recognise, above all in `admin/`, `js/` and the `.html` files and whatever name is on
   it, then wait ten minutes and reload the setup page: altered code there could pass on the new password.
3. Go through the setup (steps 1 to 3 above) with the new password. The App must get the same name as before; GitHub
   calling it "taken" means the old one is not deleted yet.

## The ECE copy

https://research.ece.cmu.edu/zhanglab/ serves a copy of the eight pages, made by `tools/ece_copy.py`. They load the
stylesheet, the code, the data files and the pictures from https://zhanglab-physicalai.github.io/, so everything published
here, in the editor or with GitHub Desktop, shows on the ECE site too, with nothing to upload. Only a change to the pages
themselves (the menu, the footer, a page added or removed: the `*.html` files) needs a new copy uploaded:

1. `python3 tools/ece_copy.py ../ece-copy` makes the copy in a new folder.
2. The site lives in the AFS folder `/afs/ece.cmu.edu/project/zhanglab/public_html/`, which members of the AFS group
   `xuzhang2:zhanglab-admins` can write (ECE IT, help@ece.cmu.edu, adds people). From the CMU network or VPN, in the
   new folder: `tar cf - *.html | ssh ANDREWID@unix.andrew.cmu.edu 'aklog ece.cmu.edu && cd
   /afs/ece.cmu.edu/project/zhanglab/public_html && tar xf -'` (it asks for the Andrew password and Duo). Keep a copy of
   what was there first.

The copy has no draft banner and no `noindex`, as the ECE address is the lab's official one; this GitHub copy keeps both so
that search engines send people to ECE. The old site's files from 2022 are still in the AFS folder, unused.

## Testing on your own computer

**Local test mode** changes the files in a folder on your computer and never touches GitHub:

1. From the `Lab Webside Update` folder run
   `python3 tools/serve.py Github/zhanglab-physicalai.github.io 8001`
   (a server started before `tools/serve.py` learned to save files must be stopped with Ctrl-C and started again).
2. Open http://localhost:8001/admin/ and press **Test on this computer** (offered only on localhost).
3. Edit and publish as usual. Publishing writes `data/*.json` and the pictures in the working copy; `git diff` shows
   what changed, and `git checkout -- data img pubPIC teachingPIC` plus deleting new pictures undoes it.
4. **Local test** (top right) > **Leave test mode** ends it.

Without `tools/serve.py`, run `python3 -m http.server 8001` in the repository's folder and open the same address:
everything can be tried there except saving.

The server only accepts writes to `data/*.json` (which must be valid JSON) and to pictures in `img/` or another folder
that already holds pictures, one folder deep; it deletes only pictures. It accepts them only from this computer, opened
as `http://localhost:...`: other devices on the network can view the pages but not change anything. If publishing in
test mode says "This preview server cannot save files", the server is an older `serve.py`: stop it and start it again.

**GitHub mode from your computer**: once the current `admin/key.json` is in your copy (pull it, and again after every
password change), the username and password work on localhost too. That publishes to the real repository, so the live
site changes.

## Changing the editor

- **A data file gets a new value**: add a field for it in `schema.js`, at the same place as in the file, and use the
  same name in the page's drawing code (`ZL.at('the.path')`). Labels and help text are written there.
- **A new page**: its HTML page, `js/render/<page>.js`, `data/<page>.json` and an entry in `schema.js`. The tab
  appears by itself.
- No build step and no libraries: edit the files, reload the page.

## When something stops working

| What you see | What to check |
|---|---|
| "No password has been set yet" | `admin/key.json` is missing: go through "Setting the password". |
| "That username or password is not right" | Type it with **Show password** ticked. If it is lost, change it (above). |
| "GitHub does not accept this sign-in" | The password was changed, the App was deleted or is no longer installed on the repository (the organization's **Settings > GitHub Apps**), or the computer's clock is off by more than a minute. If the App is gone, set the password again. |
| During the setup, GitHub says the name is taken | An App from before is still there, perhaps from a setup that was not finished. Delete it (step 1 of "Changing the password"). Do not choose another name: the old password would keep working. |
| During the setup, GitHub cannot load the App's manifest or shows an empty form | Signing in to GitHub took too long. Go back to the setup page and press **Continue to GitHub** again. |
| "Nothing was published: GitHub answered 403 / 404" | The App's permission (Contents: Read and write) or its installation on the repository was changed. |
| "Nothing was published: GitHub answered 422 ..." | A rule on the repository (a protected `main` branch, a ruleset) refuses commits from the editor. |
| A computer with a sign-in was lost or stolen | Change the password (above). That signs out every computer. |
| Published, but the site does not change | The repository's **Actions** tab shows the Pages build; the site must be published from `main`. |
| The page in the editor looks wrong but the public page is fine | A field in `schema.js` no longer matches the data file or the drawing code. |

**If GitHub changes something.** The editor uses only these REST endpoints. In `github.js`: `GET
/repos/{owner}/{repo}/installation`, `POST /app/installations/{id}/access_tokens`, `GET
/repos/{owner}/{repo}/git/ref/heads/main`, `GET .../git/commits/{sha}`, `GET .../git/trees/{sha}?recursive=1`, `GET
.../contents/{path}?ref={sha}`, `POST .../git/blobs`, `POST .../git/trees`, `POST .../git/commits` and `PATCH
.../git/refs/heads/main`. In `setup.js` also `POST /app-manifests/{code}/conversions`, `GET /installation/repositories`
and `PUT .../contents/admin/key.json`. The editor names no API version on purpose: GitHub refuses a version it has
retired, but moves requests that name none on to the next one. If something stops working, read GitHub's "Breaking
changes" page of the REST API for these endpoints, and try a publish in GitHub mode from localhost after a fix. GitHub
documents the sign-in steps under "Generating a JSON Web Token (JWT) for a GitHub App" and "Generating an installation
access token", and the setup page's under "Registering a GitHub App from a manifest".

**If OpenAlex or doi.org change**: `papers.js` asks them the same way `tools/add_new_publications.py` does, so a fix
to one usually belongs in both.
