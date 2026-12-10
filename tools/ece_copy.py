#!/usr/bin/env python3
"""Makes the copy of the site that https://research.ece.cmu.edu/zhanglab/ serves.

The ECE server only serves files, and nobody can publish there without a CMU login and Duo, so it holds just the eight
pages. Everything else comes from GitHub Pages as visitors load them: the stylesheet, the code and the CMU wordmark by
their full address, and the data files and pictures through <html data-base="https://zhanglab-physicalai.github.io/">,
which js/site.js reads. So whatever is published here, in the editor or with GitHub Desktop, shows on the ECE site too.
The pages also lose the "Draft for review" banner and the noindex, as the ECE address is the lab's official one.

Only a change to the pages themselves (the menu, the footer, a page added or removed) needs a new copy uploaded.
Steps: admin/README.md, "The ECE copy".

Usage: python3 tools/ece_copy.py OUT   (OUT must not exist yet)
"""
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
BASE = 'https://zhanglab-physicalai.github.io/'
BANNER = '<div style="font:13px/1.4 var(--sans);background:#16171A;color:#ECEDEF;padding:7px 16px;text-align:center">' \
         'Draft for review. Not the official lab website.</div>\n'


def once(text, old, new, page):
    # every page is built the same way; one that is not should stop the copy rather than go up half changed
    if text.count(old) != 1:
        sys.exit(f'{page}: expected "{old.strip()}" once, found it {text.count(old)} times')
    return text.replace(old, new)


def from_github(m, page):
    path = m.group(2)
    # the other pages stay on ECE
    if path.endswith('.html'):
        return m.group(0)
    if not (SITE / path).is_file():
        sys.exit(f'{page}: {path} is not in the repository')
    return f'{m.group(1)}="{BASE}{path}"'


def main(out):
    out = Path(out)
    out.mkdir(parents=True)
    for page in sorted(SITE.glob('*.html')):
        text = page.read_text()
        text = once(text, '<html lang="en">', f'<html lang="en" data-base="{BASE}">', page.name)
        text = once(text, '<meta name="robots" content="noindex">\n', '', page.name)
        text = once(text, BANNER, '', page.name)
        text = re.sub(r'\b(src|href)="([^"#:?]+)"', lambda m: from_github(m, page.name), text)
        (out / page.name).write_text(text)
        print(page.name)


if __name__ == '__main__':
    main(sys.argv[1])
