# Personal site

Hand-written HTML, CSS and a little JavaScript. No build step and no dependencies apart from two Google Fonts. Open `index.html` in a browser to preview it, or run `python3 -m http.server` in this folder and visit http://localhost:8000.

## Layout

```
index.html              home: intro, how I think & work, on my desk, news, writing, elsewhere
research.html           current work, publications by year, projects, teaching & service
thoughts.html           essays and notes, filterable by Short / Long read
thoughts/*.html         one file per piece (copy thoughts/_template.html to start a new one)
side-quests.html        fiction, photography preview, trails, little elsewheres, music, cabinet of curiosities
photos.html             the full photography gallery (scales as you add more photos)
books/*.html            one page per book: cover, back-cover copy, and the reader
books/covers/           cover images
books/pages/<id>/       the book pages, stored scrambled, plus m.js (the page list)
assets/site.css         all styles; colours are tokens at the top (light + dark)
assets/automata.js      the frontispiece automata, and the stamps (little elsewheres, trails)
assets/reader.js        the on-site book reader
assets/site.js          theme toggle, side-notes, reading time, filter, share buttons, photo gallery
tools/sync_chrome.py    rewrites the letterhead (navigation) and footer on every page
tools/reading_time.py   recomputes reading times and updates the badges
_private/               working notes and private tools. Git-ignored and never published.
my publications/, writings/   source files. Git-ignored.
photos/originals/, Profile Pic/   full-size originals of the photos. Git-ignored.
```

## The design

- **The frontispiece.** Each page opens with a live cellular automaton across the top, like the illustrated plate that faces a book's title page. The wide paper page then slides up over it as you scroll. Pick a page's pattern with `<body data-endpaper="coral|spirals|lace|trails|life">`; on reading pages also add `data-seed="slug"` so each piece gets its own pattern. The band's height is set by the body class: none on home (tallest), `inner` on section pages, `post` on essays and books. Visitors can switch the pattern with the chips on the band, and it pauses once the page covers it.
- **Wide pages.** Sections sit side by side using `.grid` with `.g-2`, `.g-3`, `.g-7-5` or `.g-5-7`, and collapse to one column on small screens. Long essays get a contents rail on wide screens automatically.
- **Letterhead and footer** are generated: edit `tools/sync_chrome.py`, then run `python3 tools/sync_chrome.py`.
- **Side-notes** sit inline and open when the reader taps the number: `<span class="sn"></span><span class="sidenote">The note.</span>`

## Photographs and the portrait

- **Portrait:** `photos/portrait.jpg`, 800 × 1000 px (4:5). The home page shows it in the arched frame; if the file is missing, a quiet placeholder shows instead. To change it, save a new 4:5 image under the same name.
- **Photographs:** each one has two copies: `photos/pNN.jpg` (1600 px on the long side, shown full-screen) and `photos/thumbs/pNN.jpg` (720 px wide, shown in the grid), both JPEG with the metadata removed. List them in `photos/photos.js`, in the order you want, with `alt` text and optionally a `caption` and `place`. `side-quests.html` previews the first 9 at full size and links to `photos.html` for the entire collection; tapping a photo on either page opens it full-screen, and the arrow keys, the ‹ › buttons or a swipe move through them.
- Keep the untouched originals in `photos/originals/`: it is git-ignored, so they never get published.

## Trails

Each trail is an ink stamp on the passport page in `side-quests.html`. To add one, copy a line inside `<ul class="pp-stamps">`:

```html
<li class="tstamp" id="slug" data-seed="slug" data-state="Karnataka"><span class="t-name">Trail name</span><span class="t-where">District or area</span></li>
```

The name runs around the top of the stamp and `data-state` around the bottom. The emblem in the middle is an elementary automaton grown from `data-seed`, so every trail gets its own. The ink colour is picked from the seed too; set `data-ink="0"`, `"1"` or `"2"` to choose it. Update the "7 stamps" count in `.pp-head`.

## The cabinet of curiosities

For anything that fits none of the other sections. Copy one `<li class="curio">` in `side-quests.html`: a one-word `kind` (Toy, Rabbit hole, Experiment, Find…), a title, and a paragraph.

## Writing a new thought

1. Copy `thoughts/_template.html` to `thoughts/your-slug.html`, set `data-seed` on `<body>`, and write inside `<div class="prose" data-words>`.
2. Add an entry to `thoughts.html` (and optionally `index.html`) in the same format as the others. Pieces drafted with AI help carry `<span class="ai-tag">AI-assisted</span>` in their listing.
3. Run `python3 tools/reading_time.py`. It counts the words (230 a minute), labels the piece **Short read** (up to 7 min) or **Long read**, and updates the badges everywhere.

## Writing a little elsewhere

In `side-quests.html`, copy one `<details class="postcard">` block. Give its `id` and its stamp's `data-seed` the same short name, then write inside `<div class="pc-body">`.

## The books

The books can only be read on the site. There are no download links, and no book text appears in the HTML. Each page is rendered to an image, cut into a grid of tiles, shuffled with a per-page key, and saved under a random name in `books/pages/<id>/`. `assets/reader.js` puts the tiles back together inside a canvas and shows one spread at a time. Saving the web page, inspecting it or scraping it only yields scrambled tiles. Right-click saving and printing are blocked in the reader.

This deters casual copying; it cannot stop a determined person taking screenshots, and nothing on the web can.

To rebuild the pages after changing a book, use the private tool in `_private/tools/build_reader_pages.py` (it is deliberately not published).

## Before publishing

Search for `class="todo"`. There should be none left on public pages.

## Deploying to GitHub Pages

1. Create a repository named `<your-github-username>.github.io`. On a free account it will be **public**.
2. Push this folder. `_private/`, `my publications/` and `writings/` are excluded by `.gitignore`.
   If you upload through the GitHub website instead, `.gitignore` does not apply: leave those folders out yourself.
3. In the repository, go to Settings → Pages, choose "Deploy from a branch", then `main` / root. The site appears at `https://<your-github-username>.github.io`.
