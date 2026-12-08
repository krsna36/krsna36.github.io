#!/usr/bin/env python3
"""Recompute reading times for every piece in thoughts/ and update the badges.

    python3 tools/reading_time.py

For each thoughts/*.html (files starting with "_" are skipped) it counts the words
inside the element marked `data-words`, at 230 words a minute, and rewrites:
  * the post's own badge:   <span class="len" data-reading-time>…</span>
  * the matching listing entry in thoughts.html and index.html:
        <li data-size="…"><a class="thought" href="thoughts/SLUG.html" data-min="N"><span class="len">…</span>
Up to 7 minutes is a "Short read"; anything longer is a "Long read".
The word-count rule (whitespace-separated tokens per text node) matches assets/site.js,
so the numbers on the listing and on the post always agree. Standard library only.
"""
import pathlib
import re
from html.parser import HTMLParser

WPM = 230
SHORT_MAX = 7
ROOT = pathlib.Path(__file__).resolve().parent.parent
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class WordCounter(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0      # > 0 while inside the data-words element
        self.words = 0

    def handle_starttag(self, tag, attrs):
        if self.depth:
            if tag not in VOID:
                self.depth += 1
        elif any(k == "data-words" for k, _ in attrs):
            self.depth = 1

    def handle_endtag(self, tag):
        if self.depth and tag not in VOID:
            self.depth -= 1

    def handle_data(self, data):
        if self.depth:
            self.words += len(data.split())


def minutes(words):
    return max(1, int(words / WPM + 0.5))   # round half up, like Math.round in site.js


def label(m):
    return f"{'Short' if m <= SHORT_MAX else 'Long'} read · {m} min"


def main():
    results = {}
    for post in sorted((ROOT / "thoughts").glob("*.html")):
        if post.name.startswith("_"):
            continue
        text = post.read_text(encoding="utf-8")
        counter = WordCounter()
        counter.feed(text)
        if not counter.words:
            print(f"  skipped {post.name}: no data-words element")
            continue
        m = minutes(counter.words)
        results[post.stem] = (counter.words, m)
        new = re.sub(r'(<span class="len" data-reading-time>)[^<]*(</span>)',
                     lambda mo: mo.group(1) + label(m) + mo.group(2), text)
        if new != text:
            post.write_text(new, encoding="utf-8")

    for page in ("thoughts.html", "index.html"):
        f = ROOT / page
        text = f.read_text(encoding="utf-8")
        for slug, (_, m) in results.items():
            size = "short" if m <= SHORT_MAX else "long"
            entry = re.compile(
                r'<li data-size="(?:short|long)"><a class="thought" href="thoughts/' + re.escape(slug)
                + r'\.html" data-min="\d+"><span class="len">[^<]*</span>')
            text = entry.sub(
                f'<li data-size="{size}"><a class="thought" href="thoughts/{slug}.html" data-min="{m}">'
                f'<span class="len">{label(m)}</span>', text)
        f.write_text(text, encoding="utf-8")

    for slug, (w, m) in results.items():
        print(f"{slug:28s} {w:6d} words   {label(m)}")


if __name__ == "__main__":
    main()
