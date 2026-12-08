/* reader.js: an on-site book reader.
   Page images are stored scrambled (tiles shuffled per page); this reassembles each page
   inside a canvas and shows one spread at a time. No book text exists in the HTML, and
   there are no download links. It deters casual saving and scraping; nothing on the web
   can stop a screenshot.
   Markup: <script src=".../pages/<id>/m.js"></script> registers window.READER[<id>];
           <button data-reader-open="<id>" data-title="…">Read</button> opens it. */
(function () {
  'use strict';

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function perm(n, seed) {
    var r = rng(seed), p = [], i;
    for (i = 0; i < n; i++) p.push(i);
    for (i = n - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    return p;
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  function Reader(book, base, title) {
    var m = book, N = m.pages.length, aspect = m.w / m.h, cache = {}, pos = 0, spread = false;
    var el = document.createElement('div');
    el.className = 'reader'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Reading ' + title); el.hidden = true;
    el.innerHTML =
      '<div class="reader-bar"><span class="reader-title"></span><span class="reader-count" aria-live="polite"></span>' +
      '<button type="button" class="reader-close" aria-label="Close the book">Close ✕</button></div>' +
      '<div class="reader-stage"><button type="button" class="reader-turn prev" aria-label="Previous page">‹</button>' +
      '<canvas class="reader-page" role="img"></canvas>' +
      '<button type="button" class="reader-turn next" aria-label="Next page">›</button></div>' +
      '<div class="reader-foot">' +
      '<button type="button" class="reader-btn prev" aria-label="Previous page">← Prev</button>' +
      '<input class="reader-seek" type="range" min="0" step="1" aria-label="Go to page">' +
      '<button type="button" class="reader-btn next" aria-label="Next page">Next →</button></div>';
    document.body.appendChild(el);
    var cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), stage = el.querySelector('.reader-stage');
    var seek = el.querySelector('.reader-seek'), count = el.querySelector('.reader-count');
    var prevBtns = el.querySelectorAll('.prev'), nextBtns = el.querySelectorAll('.next');
    el.querySelector('.reader-title').textContent = title;
    seek.max = N - 1;
    ['contextmenu', 'dragstart', 'selectstart', 'copy'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); }); });

    // pages are reassembled once, at full resolution, into an offscreen canvas
    function page(i, done) {
      if (cache[i]) { if (cache[i].ready) done(cache[i].c); else cache[i].wait.push(done); return; }
      var entry = cache[i] = { ready: false, wait: [done], c: null };
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = m.w; c.height = m.h;
        var g = c.getContext('2d'), tw = m.w / m.cols, th = m.h / m.rows, p = perm(m.cols * m.rows, m.pages[i][1]);
        for (var k = 0; k < p.length; k++) {
          g.drawImage(img, (k % m.cols) * tw, Math.floor(k / m.cols) * th, tw, th,
                      (p[k] % m.cols) * tw, Math.floor(p[k] / m.cols) * th, tw, th);
        }
        entry.c = c; entry.ready = true;
        Object.keys(cache).forEach(function (k) { if (Math.abs(k - pos) > 6 && cache[k].ready) delete cache[k]; });
        entry.wait.forEach(function (f) { f(c); }); entry.wait = [];
      };
      img.src = base + m.pages[i][0];
    }

    function visible() { // which pages are on screen for the current position
      if (!spread) return [pos];
      if (pos === 0) return [0];
      var l = pos % 2 === 1 ? pos : pos - 1;
      return l + 1 < N ? [l, l + 1] : [l];
    }
    function decide() {
      var r = stage.getBoundingClientRect();
      var pad = r.width < 640 ? 16 : 96;
      var A = { w: Math.max(120, r.width - pad), h: Math.max(120, r.height - 8) };
      spread = A.w > 760 && A.w / A.h > aspect * 1.55;
      return A;
    }
    function render() {
      var A = decide(), vis = visible(), n = vis.length, dpr = Math.min(window.devicePixelRatio || 1, 2);
      var ph = Math.min(A.h, A.w / (aspect * (spread ? 2 : 1))), pw = ph * aspect;
      var w = Math.round(pw * n), h = Math.round(ph);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      var L = { pw: cv.width / n, ph: cv.height };
      ctx.fillStyle = '#fbf8f1'; ctx.fillRect(0, 0, cv.width, cv.height);
      vis.forEach(function (i, slot) {
        page(i, function (c) {
          if (visible().indexOf(i) === -1) return;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(c, 0, 0, m.w, m.h, Math.round(slot * L.pw), 0, Math.round(L.pw), L.ph);
          if (vis.length === 2) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(Math.round(L.pw) - 1, 0, 2, cv.height); }
        });
      });
      var a = vis[0] + 1, b = vis[vis.length - 1] + 1;
      count.textContent = (a === b ? a : a + '–' + b) + ' / ' + N;
      cv.setAttribute('aria-label', title + ', page ' + (a === b ? a : a + ' to ' + b) + ' of ' + N);
      seek.value = vis[0];
      Array.prototype.forEach.call(prevBtns, function (btn) { btn.disabled = vis[0] === 0; });
      Array.prototype.forEach.call(nextBtns, function (btn) { btn.disabled = vis[vis.length - 1] >= N - 1; });
      store('reader:' + m.id, String(vis[0]));
      for (var k = 1; k <= 3; k++) { if (vis[vis.length - 1] + k < N) page(vis[vis.length - 1] + k, function () {}); }
      if (vis[0] - 1 >= 0) page(vis[0] - 1, function () {});
    }
    function go(delta) {
      var vis = visible();
      if (delta > 0) pos = Math.min(N - 1, vis[vis.length - 1] + 1);
      else pos = Math.max(0, vis[0] - 1);
      render();
    }
    function open() { el.hidden = false; document.documentElement.classList.add('reading-mode'); var saved = +store('reader:' + m.id); pos = saved > 0 && saved < N ? saved : 0; render(); (el.querySelector('.reader-btn.next') || el.querySelector('.reader-turn.next')).focus(); }
    function close() { el.hidden = true; document.documentElement.classList.remove('reading-mode'); }

    Array.prototype.forEach.call(prevBtns, function (btn) { btn.addEventListener('click', function () { go(-1); }); });
    Array.prototype.forEach.call(nextBtns, function (btn) { btn.addEventListener('click', function () { go(1); }); });
    el.querySelector('.reader-close').addEventListener('click', close);
    seek.addEventListener('input', function () { pos = +seek.value; render(); });
    var sx = null, swiped = false;
    cv.addEventListener('click', function (e) {
      if (swiped) { swiped = false; return; }
      var r = cv.getBoundingClientRect(); go(e.clientX - r.left > r.width / 2 ? 1 : -1);
    });
    cv.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    cv.addEventListener('pointerup', function (e) {
      if (sx !== null && Math.abs(e.clientX - sx) > 45) {
        swiped = true; go(e.clientX < sx ? 1 : -1);
        setTimeout(function () { swiped = false; }, 350);
      }
      sx = null;
    });
    document.addEventListener('keydown', function (e) {
      if (el.hidden) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { go(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { go(-1); e.preventDefault(); }
      else if (e.key === 'Escape') close();
    });
    var rt; window.addEventListener('resize', function () { if (el.hidden) return; clearTimeout(rt); rt = setTimeout(render, 150); });
    return { open: open };
  }

  var readers = {};
  Array.prototype.forEach.call(document.querySelectorAll('[data-reader-open]'), function (btn) {
    var id = btn.getAttribute('data-reader-open'), book = window.READER && window.READER[id];
    if (!book) { btn.disabled = true; return; }
    var src = document.querySelector('script[src*="pages/' + id + '/m.js"]');
    var base = src ? src.getAttribute('src').replace(/m\.js$/, '') : '';
    btn.addEventListener('click', function () {
      if (!readers[id]) readers[id] = Reader(book, base, btn.getAttribute('data-title') || document.title);
      readers[id].open();
    });
  });
})();
