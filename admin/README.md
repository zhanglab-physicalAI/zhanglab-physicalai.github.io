# Site editor (admin/)

A page for changing the website without touching code: https://zhanglab-physicalai.github.io/admin/

It shows each page of the site exactly as visitors see it, with a side panel of plain forms. A click on any text or
picture opens the form at that place. Changes stay in the editor (and survive closing the browser) until someone
presses **Publish changes**. Publishing makes one commit to the `main` branch of this repository, and GitHub Pages
puts it live about a minute later.

Anyone whose GitHub account has write access to this repository can use it. Nothing else is needed on their computer.

## Files

| File | What it does |
|---|---|
| `index.html` | The editor page: sign-in screen, top bar with the page tabs, the page frame, the side panel, the dialogs. Marked `noindex`. |
| `admin.css` | Its look: the site's own fonts and colours, large buttons for a tablet. |
| `config.js` | Repository, branch, the live site's address, and the two sign-in values (GitHub App Client ID, sign-in helper address). |
| `schema.js` | One entry per page: which data file feeds it and a form field for every value in that file, in the file's own order, with labels and help text. |
| `store.js` | The working copy: the data as read from the site, the data being edited, new pictures. Keeps unpublished work in the browser (localStorage for data, Cache Storage for pictures) and works out what publishing writes. |
| `github.js` | Sign-in through the GitHub App, reading the data files from GitHub, publishing as one commit. |
| `local.js` | Local test mode: reads and writes the files of the folder the editor is served from (see "Testing on your own computer"). |
| `form.js` | Builds the forms from `schema.js`: text boxes, paragraph boxes with Bold/Italic/Link/subscript/superscript, lists (add, delete, move up and down, drag). |
| `picture.js` | Choosing a picture, cropping it to the shape the page uses, shrinking it, naming it. |
| `papers.js` | Publication page: "Add paper by DOI" (OpenAlex) and the Cite button's texts (doi.org). |
| `review.js` | The list shown before publishing: every changed value, with its label, before and after. |
| `editor.js` | Ties it together: sign-in screen, tabs, the page frame, clicks on the page, the panel, publishing, discarding. |
| `sign-in-worker.js` | Code of the sign-in helper, which runs on Cloudflare (not loaded by the page). |

Outside this folder the editor relies on:

- `js/site.js`: `ZL.editing` is true when a page is opened with `?edit`; the page then waits to be drawn by the editor
  instead of loading its data file, and `ZL.at(path)` marks every drawn value with `data-edit="path"` (for example
  `members.3.email`) so a click can find its form field. The site's own e-mail link handler does nothing while editing.
- `js/render/*.js`: the same drawing code draws the public page and the editor's preview.
- `Research.html`: its picture viewer does nothing while editing.
- `tools/serve.py` (in the lab's `Lab Webside Update` folder, not in this repository): accepts the local test mode's writes.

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
  **Discard** drops the changes of the current page or of all pages. The work remembers which GitHub account made it:
  when someone else signs in on the same browser, the editor asks whether to keep or discard it. Work from the local
  test mode is kept apart from GitHub work, so a test can never be published to the live site.
- **Publishing** lists every changed value with its label, before and after (`review.js`), then writes one commit with a message like
  "Update People page (site editor)". If someone else (or the weekly paper job) changed the same data file on GitHub
  since the editing began, nothing is published: the editor says which page, and offers to load the latest version so
  the change can be made again. A change to another file meanwhile is fine; the commit is built on top of it.
  The menu under your name links to **History of changes** (the repository's list of commits; in GitHub Desktop, "Revert Changes in Commit" undoes one).
- **Pictures** are cropped to the shape the page shows (square for people's photos, the portrait's 400:460, 4:3 for
  the home page photo, anything for the rest), shrunk to at most 2000 px on the longest side (people's photos to the
  240 px squares the People page uses), saved as JPEG (quality 0.85) or kept as PNG when they come as PNG, and named
  after what they show (`img/jane-doe.jpg`, `pubPIC/10.1021_acs.nanolett.5c03156.png`) in the folder the field already
  uses. A name that is taken gets `-2`. Width and height are filled in. A picture that a publish leaves unused anywhere
  in the data (a replaced photo, a removed figure) is deleted from the repository in the same commit; the history
  keeps it. Just before the commit, the editor reads every data file again and keeps any picture one of them still
  uses (another page may have started using it meanwhile). Before a picture is removed that is also used elsewhere,
  the editor says so.
  **Crop** cuts a picture that is already on the page. The result is a new file, so another page showing the same
  picture keeps it whole. Until the editor is closed, pressing Crop again starts from the uncut picture; after that only
  the cut one exists, and getting a part back means Replace with the original file.
  Photos from an iPhone in HEIC format open in Safari but not in Chrome; export them as JPEG for Chrome.
- **Publications.** "Add paper by DOI" asks OpenAlex for the title, authors, journal, year, OpenAlex ID and PDF link,
  puts the paper at the top of its year and sets the "Updated ..." note to today. It then asks doi.org for the seven
  Cite texts, with the same Accept headers as `tools/add_new_publications.py` (this works from the browser; tested in
  December 2026). If that fails, the paper is added without them, and "Fetch them now" in its form asks again. OpenAlex gives
  the year a paper came out online; the page uses the journal issue's year, so check it.
  Deleting a paper does not stop the weekly paper job from adding it back: for that, add its ID to `exclude_works` in
  the job's configuration (see `tools/README.md`).
  The weekly paper job is planned and does not run yet (December 2026).

## How sign-in works

A page on GitHub Pages cannot keep a secret, and GitHub only hands out sign-in tokens to whoever knows the GitHub
App's client secret. So a small helper on Cloudflare (`sign-in-worker.js`) holds the secret and does that one step.

1. **Sign in with GitHub** sends the browser to GitHub with the App's Client ID, this page's address, a random
   `state` and a PKCE `code_challenge` (the SHA-256 of a random `code_verifier` that stays in the browser).
2. The person signs in on GitHub and, the first time, approves "Zhang Lab site editor".
3. GitHub sends the browser back to the editor with `?code=...&state=...`. The editor checks `state`, removes the code
   from the address, and posts the code, the `code_verifier` and the page address to the helper's `/token`.
4. The helper adds the client secret, asks GitHub for the token and passes GitHub's answer back. It stores nothing.
5. The editor keeps the token (valid 8 hours) and the refresh token (valid 6 months) in this browser's localStorage.
   Shortly before the token runs out, it gets a new one through the helper's `/refresh`. **Sign out** forgets both.
6. It asks GitHub who is signed in (`GET /user`) and whether they may change the repository
   (`GET /repos/zhanglab-physicalAI/zhanglab-physicalai.github.io`, `permissions.push`). If not, it says that an owner
   of the organization must give that account write access.

A token can only do what both the App and the person may do: read and write files in this one repository.

**Where the sign-in is kept.** The tokens, and the unpublished work, are in the localStorage of the site's address,
`https://zhanglab-physicalai.github.io`. GitHub serves the Pages site of every other repository of the organization
from that same address (`https://zhanglab-physicalai.github.io/<repository>/`), and a script on any of those pages could
read them. So no other repository of zhanglab-physicalAI may publish a GitHub Pages site (step 5 below). The helper's
`ALLOWED_ORIGINS` only keeps other web sites' pages from using it in a browser; it is not a lock, as a program can
send any origin.

## Setting up sign-in (once)

You need to be an owner of the zhanglab-physicalAI organization on GitHub, and a free Cloudflare account.

### 1. Create the GitHub App

1. On GitHub open the organization, then **Settings > Developer settings > GitHub Apps > New GitHub App**
   (https://github.com/organizations/zhanglab-physicalAI/settings/apps/new). Creating it under the organization, not a
   personal account, keeps it working when people leave.
2. Fill in:
   - **GitHub App name**: `Zhang Lab site editor` (names are unique on GitHub; add a word if it is taken). People see
     this name when they first sign in.
   - **Homepage URL**: `https://zhanglab-physicalai.github.io/`
   - **Callback URL**: `https://zhanglab-physicalai.github.io/admin/` Then **Add Callback URL** and add
     `http://localhost:8001/admin/` for testing on a computer (see below). Both must end with `/admin/`.
   - **Expire user authorization tokens**: leave ticked (8-hour tokens with a 6-month refresh token).
   - **Request user authorization (OAuth) during installation**: leave unticked.
   - **Enable Device Flow**: leave unticked.
   - **Setup URL**: leave empty.
   - **Webhook**: untick **Active**. No webhook is needed.
   - **Permissions > Repository permissions > Contents**: **Read and write**. Leave everything else at "No access"
     ("Metadata: Read-only" is added by GitHub and must stay). No organization or account permissions.
   - **Where can this GitHub App be installed?**: **Only on this account**.
3. Press **Create GitHub App**.
4. On the App's page (**General**), copy the **Client ID** (it starts with `Iv`). Under **Client secrets** press
   **Generate a new client secret** and copy it straight away: GitHub shows it only once. A private key is not needed.
5. In the App's left menu choose **Install App**, press **Install** next to zhanglab-physicalAI, choose
   **Only select repositories**, pick `zhanglab-physicalai.github.io`, and press **Install**.

### 2. Create the sign-in helper on Cloudflare

1. Sign in at https://dash.cloudflare.com (the free plan is enough).
2. Open **Workers & Pages** (under **Compute**), press **Create**, choose to start from **Hello World**, name it
   `zhanglab-sign-in`, and press **Deploy**.
3. Press **Edit code**, replace everything with the contents of `admin/sign-in-worker.js`, and press **Deploy**.
4. Open the worker's **Settings > Variables and Secrets** and add three, then press **Deploy**:
   - `GITHUB_CLIENT_ID`, type **Text**: the App's Client ID.
   - `GITHUB_CLIENT_SECRET`, type **Secret**: the client secret.
   - `ALLOWED_ORIGINS`, type **Text**: `https://zhanglab-physicalai.github.io,http://localhost:8001`
     (the sites whose editor may use the helper, without a trailing slash, comma-separated).
5. Copy the worker's address from its page, for example `https://zhanglab-sign-in.example.workers.dev`.
   Opened in a browser it says "Not found": that is right, it only answers the editor.

### 3. Fill in `admin/config.js`

Put the Client ID in `clientId` and the worker's address in `helper`, then commit and push (GitHub Desktop). About a
minute later the editor's **Sign in with GitHub** button works.

### 4. Give people access

Everyone who should edit the site needs a GitHub account with write access to the repository: on GitHub open the
repository, then **Settings > Collaborators and teams > Add people** (or add a team) with the **Write** role.
Someone without it can sign in but is told to ask an organization owner for access.

### 5. Keep the editor's address to the editor

1. In the organization's **Settings > Member privileges > Pages creation**, untick **Public** (and **Private**, where
   it is offered) and press **Save**. Members then cannot turn on GitHub Pages for other repositories of the
   organization; owners still can, so they should not either.
2. Check the organization's other repositories: in each, **Settings > Pages** must say that the site is not published
   (or the site must use its own custom domain). See "Where the sign-in is kept" above for why.

## Testing on your own computer

**Local test mode** changes the files in a folder on your computer and never touches GitHub:

1. From the `Lab Webside Update` folder run
   `python3 tools/serve.py Github/zhanglab-physicalai.github.io 8001`
   (a server started before `tools/serve.py` learned to save files must be stopped with Ctrl-C and started again).
2. Open http://localhost:8001/admin/ and press **Test on this computer** (offered only on localhost).
3. Edit and publish as usual. Publishing writes `data/*.json` and the pictures in the working copy; `git diff` shows
   what changed, and `git checkout -- data img pubPIC teachingPIC` plus deleting new pictures undoes it.
4. **Sign out** (top right) leaves test mode.

Without `tools/serve.py`, run `python3 -m http.server 8001` in the repository's folder and open the same address:
everything can be tried there except saving.

The server only accepts writes to `data/*.json` (which must be valid JSON) and to pictures in `img/` or another folder
that already holds pictures, one folder deep; it deletes only pictures. It accepts them only from this computer, opened
as `http://localhost:...`: other devices on the network can view the pages but not change anything. If publishing in
test mode says "This preview server cannot save files", the server is an older `serve.py`: stop it and start it again.

**GitHub mode from your computer**: with `http://localhost:8001/admin/` among the App's callback URLs and
`http://localhost:8001` in `ALLOWED_ORIGINS`, **Sign in with GitHub** works on localhost too. It publishes to the real
repository, so the live site changes.

## Changing the editor

- **A data file gets a new value**: add a field for it in `schema.js`, at the same place as in the file, and use the
  same name in the page's drawing code (`ZL.at('the.path')`). Labels and help text are written there.
- **A new page**: its HTML page, `js/render/<page>.js`, `data/<page>.json` and an entry in `schema.js`. The tab
  appears by itself.
- No build step and no libraries: edit the files, reload the page.

## When something stops working

| What you see | What to check |
|---|---|
| "Sign-in is not set up yet" | `config.js` needs `clientId` and `helper`. |
| GitHub says the redirect_uri is not associated with the application | The App's callback URLs must include the editor's address exactly, ending in `/admin/`. |
| "Signing in did not work: ..." | The worker's three variables; the client secret may have been deleted on GitHub (make a new one, put it in `GITHUB_CLIENT_SECRET`). The worker's **Logs** tab on Cloudflare shows what happened. |
| "... cannot change the website yet" | The account needs write access (above), and the App must be installed on the repository. |
| "Your sign-in has run out" or "GitHub no longer accepts your sign-in" | Sign in again. Unpublished changes are kept. (A refresh token unused for 6 months, a removed App, or a revoked approval all end a sign-in.) |
| "Nothing was published: GitHub answered 403 / 404" | The App's permission (Contents: Read and write) or its installation on the repository was changed. |
| "Nothing was published: GitHub answered 422 ..." | A rule on the repository (a protected `main` branch, a ruleset) refuses commits from the editor. |
| A computer with a sign-in was lost or stolen | Its owner opens GitHub's **Settings > Applications > Authorized GitHub Apps** and revokes "Zhang Lab site editor"; that ends every sign-in of that account at once. An organization owner can also remove the account's write access to the repository. |
| Published, but the site does not change | The repository's **Actions** tab shows the Pages build; the site must be published from `main`. |
| The page in the editor looks wrong but the public page is fine | A field in `schema.js` no longer matches the data file or the drawing code. |

**If GitHub changes something.** The editor uses only these REST endpoints, all in `github.js`, with the API version
header `X-GitHub-Api-Version: 2022-11-28`: `GET /user`, `GET /repos/{owner}/{repo}`,
`GET /repos/{owner}/{repo}/git/ref/heads/main`, `GET .../git/commits/{sha}`, `GET .../git/trees/{sha}?recursive=1`,
`GET .../contents/{path}?ref={sha}`, `POST .../git/blobs`, `POST .../git/trees`, `POST .../git/commits` and
`PATCH .../git/refs/heads/main`. GitHub keeps each API version working for at least 24 months after it releases a newer
one and announces removals on https://github.blog/changelog/. When a newer version comes, read its breaking changes for
these endpoints, change the header in `github.js`, and try a publish in GitHub mode from localhost. The sign-in steps
(authorize address, PKCE, token and refresh) are in `github.js` (`signIn`, `finish`, `helper`) and
`sign-in-worker.js`; GitHub documents them under "Generating a user access token for a GitHub App".

**If OpenAlex or doi.org change**: `papers.js` asks them the same way `tools/add_new_publications.py` does, so a fix
to one usually belongs in both.
