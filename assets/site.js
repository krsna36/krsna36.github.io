/* site.js: small UI helpers. No dependencies.
   - theme toggle (remembers your choice; falls back to the system setting)
   - reading-time badges: "Short read" up to 7 min, "Long read" beyond (230 words a minute)
   - the All / Short / Long filter on the Thoughts page
   - reading-progress bar, copy-link / share buttons, photo lightbox */
(function () {
  'use strict';
  var root = document.documentElement;
  var WPM = 230, SHORT_MAX = 7;

  /* ---------- theme ---------- */
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  var toggle = document.querySelector('.theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* private mode: fine */ }
      document.dispatchEvent(new Event('themechange'));
    });
  }

  /* ---------- reading time ---------- */
  function sizeOf(min) { return min <= SHORT_MAX ? 'short' : 'long'; }
  function paintLen(el, min) {
    el.setAttribute('data-size', sizeOf(min));
    el.style.setProperty('--m', Math.min(min, 28));
    el.innerHTML = '<span class="bar" aria-hidden="true"></span>' + (min <= SHORT_MAX ? 'Short read' : 'Long read') + ' · ' + min + ' min';
  }
  function countWords(node) { // same rule as tools/reading_time.py: whitespace-separated tokens per text node
    var n = 0, w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) n += (w.currentNode.nodeValue.match(/\S+/g) || []).length;
    return n;
  }
  var body = document.querySelector('[data-words]');
  if (body) {
    var min = Math.max(1, Math.round(countWords(body) / WPM));
    Array.prototype.forEach.call(document.querySelectorAll('[data-reading-time]'), function (el) { paintLen(el, min); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.thought[data-min]'), function (a) {
    var m = +a.getAttribute('data-min'), el = a.querySelector('.len');
    if (el) paintLen(el, m);
    if (a.parentElement) a.parentElement.setAttribute('data-size', sizeOf(m));
  });

  /* ---------- side-notes: tap the number to open the note ---------- */
  root.classList.add('js');
  Array.prototype.forEach.call(document.querySelectorAll('.sn'), function (sn, i) {
    var note = sn.nextElementSibling;
    if (!note || !note.classList.contains('sidenote')) return;
    sn.setAttribute('role', 'button'); sn.setAttribute('tabindex', '0');
    sn.setAttribute('aria-expanded', 'false'); sn.setAttribute('aria-label', 'Show note ' + (i + 1));
    function toggle() { var open = note.classList.toggle('open'); sn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    sn.addEventListener('click', toggle);
    sn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });

  /* ---------- Short / Long filter ---------- */
  var chips = document.querySelectorAll('.filter .chip');
  Array.prototype.forEach.call(chips, function (chip) {
    chip.addEventListener('click', function () {
      Array.prototype.forEach.call(chips, function (o) { o.setAttribute('aria-pressed', o === chip ? 'true' : 'false'); });
      var f = chip.getAttribute('data-filter');
      Array.prototype.forEach.call(document.querySelectorAll('.thought-list > li, .thought-grid > li'), function (li) {
        li.hidden = !(f === 'all' || li.getAttribute('data-size') === f);
      });
    });
  });

  /* ---------- reading progress ---------- */
  var bar = document.querySelector('.progress');
  if (bar) {
    var update = function () {
      var h = root.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? Math.min(100, window.scrollY / h * 100) : 0) + '%';
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- share ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
    btn.addEventListener('click', function () {
      var done = function (msg) { btn.textContent = msg; setTimeout(function () { btn.textContent = 'Copy link'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { done('Copied'); }, function () { done('Copy from the address bar'); });
      else done('Copy from the address bar');
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-share]'), function (a) {
    var u = encodeURIComponent(location.href), t = encodeURIComponent(document.title), k = a.getAttribute('data-share');
    a.href = k === 'linkedin' ? 'https://www.linkedin.com/sharing/share-offsite/?url=' + u
      : k === 'x' ? 'https://twitter.com/intent/tweet?url=' + u + '&text=' + t
      : 'mailto:?subject=' + t + '&body=' + u;
  });

  /* ---------- photographs: rendered from photos/photos.js ----------
     #gallery renders all photos by default (photos.html), or a preview of the first
     data-limit photos with a link to data-more (side-quests.html). */
  var PH = (window.PHOTOS || []).filter(function (p) { return p && p.src; });
  var prefix = document.body.getAttribute('data-root') || '';
  var shown = PH;
  function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function capOf(p) { return [p.caption, p.place].filter(Boolean).join(' · '); }
  var countEl = document.getElementById('photo-count');
  if (countEl && PH.length) countEl.textContent = PH.length + ' photographs';
  Array.prototype.forEach.call(document.querySelectorAll('[data-photo-total]'), function (el) { if (PH.length) el.textContent = PH.length; });
  var gallery = document.getElementById('gallery');
  if (gallery) {
    var lim = parseInt(gallery.getAttribute('data-limit'), 10);
    var moreHref = gallery.getAttribute('data-more');
    var contact = gallery.getAttribute('data-contact') === '1';
    shown = (lim > 0 && PH.length > lim) ? PH.slice(0, lim) : PH;
    gallery.innerHTML = shown.length ? shown.map(function (p, i) {
      var cap = capOf(p), size = p.w && p.h ? ' width="' + (+p.w) + '" height="' + (+p.h) + '"' : '';
      var num = contact ? '<span class="frame-no" aria-hidden="true">' + (i < 9 ? '0' : '') + (i + 1) + 'A</span>' : '';
      return '<figure><a href="' + esc(prefix + (p.full || p.src)) + '" data-i="' + i + '"><img src="' + esc(prefix + p.src) + '"' + size +
        ' alt="' + esc(p.alt || cap || 'Photograph') + '" loading="lazy" decoding="async"></a>' +
        num + (cap ? '<figcaption>' + esc(cap) + '</figcaption>' : '') + '</figure>';
    }).join('')
      : [0, 1, 2, 3].map(function (i) { return '<figure><div class="ghost">' + (i === 0 ? 'Photographs to come' : '') + '</div></figure>'; }).join('');
    if (!shown.length) gallery.classList.add('empty');
    if (lim > 0 && PH.length > lim && moreHref) {
      var more = document.createElement('a');
      more.className = 'btn more-photos'; more.href = moreHref;
      more.textContent = 'View all ' + PH.length + ' photographs →';
      var slot = gallery.parentElement && gallery.parentElement.querySelector('[data-more-slot]');
      if (slot) slot.appendChild(more); else gallery.insertAdjacentElement('afterend', more);
    }
  }

  /* ---------- portrait: shows photos/portrait.jpg, or a placeholder until it exists ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.portrait img'), function (img) {
    function empty() { img.closest('.portrait').classList.add('empty'); img.remove(); }
    if (img.complete && !img.naturalWidth) empty(); else img.addEventListener('error', empty);
  });

  /* ---------- photo lightbox: arrows, the ‹ › buttons, or a swipe move through the photos;
     a tap elsewhere or Esc closes it ---------- */
  var dlg = document.querySelector('dialog.lightbox');
  if (dlg && dlg.showModal && shown.length) {
    var big = dlg.querySelector('img'), cap = dlg.querySelector('p'), cur = 0, swiped = false, x0 = null;
    var show = function (i) {
      cur = (i + shown.length) % shown.length;
      var p = shown[cur], c = capOf(p);
      big.src = prefix + (p.full || p.src); big.alt = p.alt || c || 'Photograph';
      cap.textContent = (c ? c + '  ·  ' : '') + (cur + 1) + ' / ' + shown.length;
      var n = shown[(cur + 1) % shown.length]; (new Image()).src = prefix + (n.full || n.src); // fetch the next one early
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.gallery a[data-i]');
      if (!a) return;
      e.preventDefault(); show(+a.getAttribute('data-i')); dlg.showModal();
    });
    dlg.addEventListener('click', function (e) {
      if (swiped) { swiped = false; return; }
      var b = e.target.closest('[data-step]');
      if (b) show(cur + (+b.getAttribute('data-step'))); else dlg.close();
    });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); }
    });
    dlg.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    dlg.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { swiped = true; show(cur + (dx < 0 ? 1 : -1)); setTimeout(function () { swiped = false; }, 400); }
    }, { passive: true });
  }

  /* ---------- contents for long essays (wide screens) ---------- */
  var art = document.querySelector('article.reading'), heads = art ? art.querySelectorAll('.prose h2') : [];
  if (art && heads.length >= 3) {
    var nav = document.createElement('nav'); nav.className = 'toc'; nav.setAttribute('aria-label', 'Contents');
    var html = '<p>Contents</p><ol>';
    Array.prototype.forEach.call(heads, function (h, i) {
      if (!h.id) h.id = 's' + (i + 1) + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      html += '<li><a href="#' + h.id + '">' + esc(h.textContent) + '</a></li>';
    });
    nav.innerHTML = html + '</ol>';
    art.insertBefore(nav, art.querySelector('.prose')); art.classList.add('has-toc');
    var links = nav.querySelectorAll('a');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) Array.prototype.forEach.call(links, function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id); }); });
      }, { rootMargin: '0px 0px -70% 0px' });
      Array.prototype.forEach.call(heads, function (h) { io.observe(h); });
    }
  }

  /* ---------- mobile deck switchers: turns stacked lists into tappable cards on phones ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-mobile-deck]'), function (list) {
    var items = Array.prototype.filter.call(list.children, function (c) { return c.tagName === 'LI'; });
    if (items.length < 2) return;
    var bar = document.createElement('div');
    bar.className = 'deck-tabs'; bar.setAttribute('role', 'tablist');
    items.forEach(function (li, i) {
      var label = li.getAttribute('data-tab') || (li.querySelector('h3, .desk-title') && li.querySelector('h3, .desk-title').textContent) || ('0' + (i + 1));
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'deck-tab'; btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      btn.textContent = label;
      if (i === 0) li.classList.add('on');
      btn.addEventListener('click', function () {
        items.forEach(function (o, j) { o.classList.toggle('on', j === i); });
        Array.prototype.forEach.call(bar.children, function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
        window.dispatchEvent(new Event('resize'));
      });
      bar.appendChild(btn);
    });
    list.parentNode.insertBefore(bar, list);
  });

  /* ---------- collapsible news archive: keeps home crisp ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('ul.news[data-fold]'), function (ul) {
    var keep = parseInt(ul.getAttribute('data-fold'), 10);
    var items = ul.querySelectorAll(':scope > li');
    if (!(keep > 0) || items.length <= keep + 1) return;
    var extra = items.length - keep, open = false;
    function sync() {
      Array.prototype.forEach.call(items, function (li, i) { li.hidden = !open && i >= keep; });
      btn.textContent = open ? 'Show fewer −' : 'Earlier updates (' + extra + ') +';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn news-more';
    btn.addEventListener('click', function () { open = !open; sync(); });
    sync();
    ul.insertAdjacentElement('afterend', btn);
  });

  /* ---------- gentle editorial reveal on scroll ---------- */
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    var els = document.querySelectorAll('.desk, .passport, .book-card, .block, .sq-band, .aircard, .vinyl-card, .drawer-card');
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); rio.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    Array.prototype.forEach.call(els, function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight * 0.96) { el.classList.add('reveal'); rio.observe(el); }
    });
  }

  /* ---------- footer year ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-year]'), function (el) { el.textContent = new Date().getFullYear(); });
})();
