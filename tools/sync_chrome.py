#!/usr/bin/env python3
"""Rewrite the shared header (the spine) and footer on every page, so they never drift apart.

    python3 tools/sync_chrome.py

Each page's header and footer live between marker comments:
    <!-- chrome:header --> … <!-- /chrome:header -->
    <!-- chrome:footer --> … <!-- /chrome:footer -->
On the first run, an old <header class="masthead">…</header> or <footer class="colophon">…</footer>
is replaced and the markers are added. Relative paths and the highlighted section are worked out
from each file's location. Edit HEADER / FOOTER below to change the site-wide chrome.
Standard library only.
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_DIRS = {"_private", "my publications", "writings", "tools", "assets", "photos", "papers"}
TOP_LEVEL = {"index.html", "research.html", "thoughts.html", "side-quests.html"}

HEADER = """<!-- chrome:header -->
<header class="letterhead">
  <a class="wordmark" href="{p}index.html"{c_home}>Krishna</a>
  <nav class="nav" aria-label="Site">
    <a href="{p}research.html"{c_research}>Research</a>
    <a href="{p}thoughts.html"{c_thoughts}>Thoughts</a>
    <a href="{p}side-quests.html"{c_side}>Side-quests</a>
    <button class="theme-toggle" type="button" aria-label="Switch between light and dark">◐</button>
  </nav>
</header>
<!-- /chrome:header -->"""

COLLECTION = ""

FOOTER = """<!-- chrome:footer -->
<footer class="colophon">
  <span>© <span data-year>2026</span> Krishna · Bangalore</span>
  <span>{note} <a href="{p}thoughts/simple-rules.html">Why?</a></span>
</footer>
<!-- /chrome:footer -->"""

NOTE_TOP = "Every page opens on a live cellular automaton; move across it."
NOTE_POST = "This page opens on a live cellular automaton; move across it."


def section_of(rel):
    parts = rel.parts
    if parts[0] == "index.html":
        return "home"
    if parts[0] in ("research.html",):
        return "research"
    if parts[0] in ("thoughts.html", "thoughts"):
        return "thoughts"
    if parts[0] in ("side-quests.html", "photos.html", "books"):
        return "side"
    return ""


def render(rel):
    p = "../" * (len(rel.parts) - 1)
    sec = section_of(rel)
    cur = {k: (' aria-current="page"' if sec == k else "") for k in ("home", "research", "thoughts", "side")}
    header = HEADER.format(p=p, c_home=cur["home"], c_research=cur["research"], c_thoughts=cur["thoughts"], c_side=cur["side"])
    top = len(rel.parts) == 1 and rel.name in TOP_LEVEL
    footer = FOOTER.format(p=p, note=NOTE_TOP if top else NOTE_POST)
    return header, footer


def replace_block(text, marker, legacy_re, block):
    marked = re.compile(r"<!-- chrome:%s -->.*?<!-- /chrome:%s -->" % (marker, marker), re.S)
    if marked.search(text):
        return marked.sub(lambda _: block, text, count=1)
    legacy = re.compile(legacy_re, re.S)
    if legacy.search(text):
        return legacy.sub(lambda _: block, text, count=1)
    return None


def main():
    changed = []
    for f in sorted(ROOT.rglob("*.html")):
        rel = f.relative_to(ROOT)
        if set(rel.parts[:-1]) & SKIP_DIRS:
            continue
        text = f.read_text(encoding="utf-8")
        header, footer = render(rel)
        new = replace_block(text, "header", r'<header class="(?:masthead|spine|letterhead)">.*?</header>', header)
        if new is None:
            print(f"  ! no header found in {rel}")
            continue
        new2 = replace_block(new, "footer", r'<footer class="colophon">.*?</footer>', footer)
        if new2 is None:
            print(f"  ! no footer found in {rel}")
            continue
        if new2 != text:
            f.write_text(new2, encoding="utf-8")
            changed.append(str(rel))
    print("updated:", ", ".join(changed) if changed else "nothing")


if __name__ == "__main__":
    main()
