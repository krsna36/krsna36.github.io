/* automata.js
   Small live cellular automata ("plates") for the site.

   Markup:  <figure class="specimen" data-ca="life|eca|rd|ant"> <div class="frame"></div> ... </figure>
   Optional data-* on the figure: cell (px per cell), rule, seed, preset, idle="off", label (aria).
   Buttons inside .controls with data-v switch the rule/preset.
   Book covers: <canvas class="cover-art" data-rule="90" data-k="8"> inside a .cover (static mandala).

   Colours are read from the CSS custom properties, so everything follows the light/dark theme.
   Plates pause when off-screen or in a background tab. With prefers-reduced-motion they hold
   still and only move while you are interacting with them. */
(function () {
  'use strict';

  var REDUCE = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var C = {};

  /* ---------- helpers ---------- */
  function parse(s) {
    s = (s || '').trim();
    if (s.charAt(0) === '#') {
      if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
      return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
    }
    var m = s.match(/[\d.]+/g);
    return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : [0, 0, 0];
  }
  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    C.paper = parse(cs.getPropertyValue('--paper'));
    C.ink = parse(cs.getPropertyValue('--ink'));
    C.rule = parse(cs.getPropertyValue('--rule'));
    C.accent = parse(cs.getPropertyValue('--accent'));
    C.accent2 = parse(cs.getPropertyValue('--accent-2'));
  }
  function readColors(el) {
    var cs = getComputedStyle(el);
    return { paper: parse(cs.getPropertyValue('--paper')), ink: parse(cs.getPropertyValue('--ink')), rule: parse(cs.getPropertyValue('--rule')),
      accent: parse(cs.getPropertyValue('--accent')), accent2: parse(cs.getPropertyValue('--accent-2')) };
  }
  var NARROW = !!(window.matchMedia && matchMedia('(max-width: 47.99rem)').matches);
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rng(seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) { // FNV-1a
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function fmt(n) { return n.toLocaleString('en-US'); }
  function wrap(v, n) { return ((v % n) + n) % n; }

  var ENGINES = {}, live = [];

  /* =====================================================================
     life: Life-like rules (B/S notation). Move to seed, click for an R-pentomino.
     ===================================================================== */
  ENGINES.life = function (s) {
    var W = 0, H = 0, a, b, age, img, gen = 0, pop = 0, last = 0, hist = [], cool = 0, lastSeed = 0;
    var STEP_MS = 1000 / 12;
    var R_PENT = [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]];
    var ACORN = [[1, 0], [3, 1], [0, 2], [1, 2], [4, 2], [5, 2], [6, 2]];
    var rule = parseRule(s.fig.dataset.rule || 'B3/S23');

    function parseRule(str) {
      var m = /B(\d*)\/S(\d*)/i.exec(str) || [0, '3', '23'], B = 0, S = 0, i;
      for (i = 0; i < m[1].length; i++) B |= 1 << +m[1][i];
      for (i = 0; i < m[2].length; i++) S |= 1 << +m[2][i];
      return { B: B, S: S, name: str.toUpperCase() };
    }
    function set(x, y) { var i = wrap(y, H) * W + wrap(x, W); if (!a[i]) { a[i] = 1; age[i] = 0; } }
    function stamp(cx, cy, pat) { for (var k = 0; k < pat.length; k++) set(cx + pat[k][0], cy + pat[k][1]); }
    function step() {
      pop = 0;
      for (var y = 0; y < H; y++) {
        var up = (y ? y - 1 : H - 1) * W, mid = y * W, dn = (y < H - 1 ? y + 1 : 0) * W;
        for (var x = 0; x < W; x++) {
          var l = x ? x - 1 : W - 1, r = x < W - 1 ? x + 1 : 0;
          var n = a[up + l] + a[up + x] + a[up + r] + a[mid + l] + a[mid + r] + a[dn + l] + a[dn + x] + a[dn + r];
          var i = mid + x, was = a[i], now = was ? (rule.S >> n) & 1 : (rule.B >> n) & 1;
          b[i] = now; pop += now;
          if (now !== was) age[i] = 0; else if (age[i] < 255) age[i]++;
        }
      }
      var t = a; a = b; b = t; gen++;
      // Keep the plate alive: if the population has flat-lined, drop a methuselah somewhere.
      hist.push(pop); if (hist.length > 40) hist.shift();
      if (cool > 0) cool--;
      else if (hist.length === 40) {
        var lo = Math.min.apply(null, hist), hi = Math.max.apply(null, hist);
        if (hi - lo <= Math.max(4, pop * 0.015)) {
          stamp((Math.random() * W) | 0, (Math.random() * H) | 0, Math.random() < 0.5 ? R_PENT : ACORN);
          cool = 120;
        }
      }
    }
    function draw() {
      var d = img.data, ink = s.C.ink, acc = s.C.accent, tr = s.C.accent2;
      for (var i = 0, j = 0, n = a.length; i < n; i++, j += 4) {
        var t = age[i];
        if (a[i]) { // newborn cells start in the accent colour and settle into ink
          var m = t > 7 ? 1 : t / 7;
          d[j] = acc[0] + (ink[0] - acc[0]) * m; d[j + 1] = acc[1] + (ink[1] - acc[1]) * m; d[j + 2] = acc[2] + (ink[2] - acc[2]) * m; d[j + 3] = 255;
        } else if (t < 8) { // the recently dead leave a short, fading trace
          d[j] = tr[0]; d[j + 1] = tr[1]; d[j + 2] = tr[2]; d[j + 3] = 44 - t * 5;
        } else d[j + 3] = 0;
      }
      s.ctx.putImageData(img, 0, 0);
      if (s.readout) s.readout.textContent = rule.name + ' · gen ' + fmt(gen) + ' · pop ' + fmt(pop);
    }
    s.resize = function (w, h) {
      var nW = Math.max(24, Math.round(w / s.cell)), nH = Math.max(24, Math.round(h / s.cell));
      if (nW === W && nH === H) return;
      W = nW; H = nH; s.cv.width = W; s.cv.height = H; img = s.ctx.createImageData(W, H);
      a = new Uint8Array(W * H); b = new Uint8Array(W * H); age = new Uint8Array(W * H).fill(255);
      gen = 0; hist = []; cool = 60;
      for (var i = 0; i < a.length; i++) if (Math.random() < 0.26) a[i] = 1;
      for (var k = 0, pre = +s.fig.dataset.pre || (REDUCE ? 120 : 45); k < pre; k++) step();
      age.fill(255);
      draw();
    };
    s.tick = function (now) { if (now - last < STEP_MS) return; last = now; step(); draw(); };
    s.redraw = function () { if (W) draw(); };
    s.pointer = function (fx, fy, type) {
      if (type === 'leave' || !W) return;
      var gx = (fx * W) | 0, gy = (fy * H) | 0;
      if (type === 'down') { stamp(gx - 1, gy - 1, R_PENT); draw(); return; }
      var now = performance.now(); if (now - lastSeed < 24) return; lastSeed = now;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5 && Math.random() < 0.42) set(gx + dx, gy + dy);
      draw();
    };
    s.variant = function (v) { rule = parseRule(v); hist = []; cool = 60; draw(); };
  };

  /* =====================================================================
     eca: an elementary (1-D) cellular automaton, time running downwards.
     Hovering flips ONE cell at (x, t); everything that changes as a result
     is drawn in the accent colour: damage spreading, i.e. the "light cone"
     of a single perturbation. Click for a new initial row.
     ===================================================================== */
  var RIBBON_RULES = [30, 45, 54, 73, 90, 105, 106, 110, 122, 126, 137, 146, 150, 182, 193, 225];
  ENGINES.eca = function (s) {
    var ds = s.fig.dataset, idle = ds.idle !== 'off';
    var seed = ds.seed ? hash(ds.seed) : 20261119;
    var rule = ds.rule ? +ds.rule : RIBBON_RULES[seed % RIBBON_RULES.length];
    var W = 0, T = 0, base, pert, img, px = 0, pt = 0, flipped = false, lastIdle = 0;

    function evolve(arr, from) {
      for (var t = from + 1; t < T; t++) {
        var o = t * W, q = o - W;
        for (var x = 0; x < W; x++) {
          var l = arr[q + (x ? x - 1 : W - 1)], c = arr[q + x], r = arr[q + (x < W - 1 ? x + 1 : 0)];
          arr[o + x] = (rule >> ((l << 2) | (c << 1) | r)) & 1;
        }
      }
    }
    function build() { var r = rng(seed); for (var x = 0; x < W; x++) base[x] = r() < 0.5 ? 1 : 0; evolve(base, 0); }
    function perturb() {
      if (!flipped) { pert.set(base); return; }
      pert.set(base.subarray(0, (pt + 1) * W));
      pert[pt * W + px] ^= 1;
      evolve(pert, pt);
    }
    function draw() {
      var d = img.data, ink = s.C.ink, acc = s.C.accent, dmg = 0;
      for (var i = 0, j = 0, n = W * T; i < n; i++, j += 4) {
        if (base[i] !== pert[i]) { dmg++; d[j] = acc[0]; d[j + 1] = acc[1]; d[j + 2] = acc[2]; d[j + 3] = 255; }
        else if (base[i]) { d[j] = ink[0]; d[j + 1] = ink[1]; d[j + 2] = ink[2]; d[j + 3] = s.fig.parentNode && s.fig.parentNode.classList.contains('frontis') ? 62 : 96; }
        else d[j + 3] = 0;
      }
      s.ctx.putImageData(img, 0, 0);
      if (s.readout) s.readout.textContent = flipped
        ? 'rule ' + rule + ' · flip (' + px + ', ' + pt + ') · ' + fmt(dmg) + ' differ'
        : 'rule ' + rule + ' · hover to flip one cell';
    }
    s.resize = function (w, h) {
      var nW = Math.max(16, Math.round(w / s.cell)), nT = Math.max(8, Math.round(h / s.cell));
      if (nW === W && nT === T) return;
      W = nW; T = nT; s.cv.width = W; s.cv.height = T; img = s.ctx.createImageData(W, T);
      base = new Uint8Array(W * T); pert = new Uint8Array(W * T);
      build(); px = W >> 1; pt = 0; flipped = idle; perturb(); draw();
    };
    s.redraw = function () { if (W) draw(); };
    s.tick = function (now) { // idle: the flipped cell drifts slowly along the first row
      if (!idle || s.hover || now - lastIdle < 220) return;
      lastIdle = now;
      var target = Math.round(W / 2 + W * 0.36 * Math.sin(now / 5200));
      if (target === px && pt === 0) return;
      px = wrap(target, W); pt = 0; flipped = true; perturb(); draw();
    };
    s.pointer = function (fx, fy, type) {
      if (!W) return;
      if (type === 'leave') { if (!idle) { flipped = false; perturb(); draw(); } return; }
      if (type === 'down') { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; build(); }
      px = Math.min(W - 1, Math.max(0, (fx * W) | 0));
      pt = Math.min(T - 2, Math.max(0, (fy * T) | 0));
      flipped = true; perturb(); draw();
    };
    s.variant = function (v) { rule = +v; build(); perturb(); draw(); };
  };

  /* =====================================================================
     rd: Gray–Scott reaction–diffusion (Turing patterns).
       du/dt = Du ∇²u − uv² + F(1−u)      dv/dt = Dv ∇²v + uv² − (F+k)v
     Move to add a drop of v; click for a bigger one.
     ===================================================================== */
  ENGINES.rd = function (s) {
    var PRESET = { coral: [0.0545, 0.062], mitosis: [0.0367, 0.0649], maze: [0.029, 0.057] };
    var W = 0, H = 0, u, v, u2, v2, img, F = 0.0545, K = 0.062, t = 0, lastDrop = 0, ITER = +s.fig.dataset.iter || 5, lastAuto = 0, frameN = 0, EVERY = +s.fig.dataset.every || 1;
    function use(name) { var p = PRESET[name] || PRESET.coral; F = p[0]; K = p[1]; }
    use(s.fig.dataset.preset || 'coral');
    function blob(cx, cy, r) {
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        var i = wrap(cy + dy, H) * W + wrap(cx + dx, W); u[i] = 0; v[i] = 1;
      }
    }
    function reset() {
      u.fill(1); v.fill(0); t = 0;
      for (var k = 0, nb = Math.max(7, Math.round(W * H / 1400)); k < nb; k++) blob((Math.random() * W) | 0, (Math.random() * H) | 0, 2 + ((Math.random() * 2) | 0));
    }
    function step() {
      for (var y = 0; y < H; y++) {
        var up = (y ? y - 1 : H - 1) * W, mid = y * W, dn = (y < H - 1 ? y + 1 : 0) * W;
        for (var x = 0; x < W; x++) {
          var l = x ? x - 1 : W - 1, r = x < W - 1 ? x + 1 : 0, i = mid + x, uc = u[i], vc = v[i];
          var lu = 0.2 * (u[mid + l] + u[mid + r] + u[up + x] + u[dn + x]) + 0.05 * (u[up + l] + u[up + r] + u[dn + l] + u[dn + r]) - uc;
          var lv = 0.2 * (v[mid + l] + v[mid + r] + v[up + x] + v[dn + x]) + 0.05 * (v[up + l] + v[up + r] + v[dn + l] + v[dn + r]) - vc;
          var uvv = uc * vc * vc;
          u2[i] = uc + lu - uvv + F * (1 - uc);
          v2[i] = vc + 0.5 * lv + uvv - (F + K) * vc;
        }
      }
      var tmp = u; u = u2; u2 = tmp; tmp = v; v = v2; v2 = tmp; t++;
    }
    function draw() {
      var d = img.data, p = s.C.paper, a2 = s.C.accent2, ink = s.C.ink;
      for (var i = 0, j = 0, n = W * H; i < n; i++, j += 4) {
        var q = v[i] * 2.3, c0, c1, m;
        if (q > 1) q = 1; else if (q < 0) q = 0;
        if (q < 0.55) { c0 = p; c1 = a2; m = q / 0.55; } else { c0 = a2; c1 = ink; m = (q - 0.55) / 0.45; }
        d[j] = c0[0] + (c1[0] - c0[0]) * m; d[j + 1] = c0[1] + (c1[1] - c0[1]) * m; d[j + 2] = c0[2] + (c1[2] - c0[2]) * m; d[j + 3] = 255;
      }
      s.ctx.putImageData(img, 0, 0);
      if (s.readout) s.readout.textContent = 'F ' + F.toFixed(4) + ' · k ' + K.toFixed(4) + ' · t ' + fmt(t);
    }
    s.resize = function (w, h) {
      var nW = Math.max(24, Math.round(w / s.cell)), nH = Math.max(24, Math.round(h / s.cell));
      if (nW === W && nH === H) return;
      W = nW; H = nH; s.cv.width = W; s.cv.height = H; img = s.ctx.createImageData(W, H);
      var n = W * H; u = new Float32Array(n); v = new Float32Array(n); u2 = new Float32Array(n); v2 = new Float32Array(n);
      reset();
      for (var k = 0, pre = +s.fig.dataset.pre || (REDUCE ? 2400 : 120); k < pre; k++) step();
      draw();
    };
    var WARM = +s.fig.dataset.warm || 0;
    s.tick = function (now) {
      if (t < WARM) { for (var w = 0; w < 40; w++) step(); draw(); return; }
      if (++frameN % EVERY) return;
      if (s.fig.dataset.alive && now - lastAuto > 4500) { lastAuto = now; blob((Math.random() * W) | 0, (Math.random() * H) | 0, 3); }
      for (var k = 0; k < ITER; k++) step(); draw();
    };
    s.redraw = function () { if (W) draw(); };
    s.pointer = function (fx, fy, type) {
      if (type === 'leave' || !W) return;
      var now = performance.now();
      if (type === 'move' && now - lastDrop < 40) return;
      lastDrop = now;
      blob((fx * W) | 0, (fy * H) | 0, type === 'down' ? 4 : 2);
      draw();
    };
    s.variant = function (name) { use(name); reset(); for (var k = 0; k < 120; k++) step(); draw(); };
  };

  /* =====================================================================
     ant: Langton's ant and its multi-colour relatives (turmites).
     The rule string says which way to turn on each colour (R/L).
     Move to scribble on the ant's world; click to release another ant.
     ===================================================================== */
  ENGINES.ant = function (s) {
    var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    var W = 0, H = 0, g, stamp, img, ants = [], steps = 0, PER = 28, LIMIT = 160000, fading = false, lastPaint = 0, rule, K, TURN, pal;
    function setRule(r) { rule = r; K = r.length; TURN = []; for (var i = 0; i < K; i++) TURN.push(r.charAt(i) === 'R' ? 1 : 3); }
    setRule(s.fig.dataset.rule || 'RL');
    function run(n) {
      for (var k = 0; k < n; k++) {
        for (var q = 0; q < ants.length; q++) {
          var A = ants[q], i = A.y * W + A.x, st = g[i];
          A.d = (A.d + TURN[st]) & 3;
          g[i] = st + 1 === K ? 0 : st + 1;
          stamp[i] = steps;
          A.x += DX[A.d]; A.y += DY[A.d];
          if (A.x < 0) A.x = W - 1; else if (A.x >= W) A.x = 0;
          if (A.y < 0) A.y = H - 1; else if (A.y >= H) A.y = 0;
        }
        steps++;
      }
    }
    function reset() {
      g = new Uint8Array(W * H); stamp = new Int32Array(W * H).fill(-1000000);
      ants = [{ x: W >> 1, y: H >> 1, d: 0 }]; steps = 0;
      for (var q = 1; q < (+s.fig.dataset.ants || 1); q++) ants.push({ x: (Math.random() * W) | 0, y: (Math.random() * H) | 0, d: (Math.random() * 4) | 0 });
      var pre = +s.fig.dataset.pre || (REDUCE ? 11500 : 0);
      if (pre) run(pre);
      draw();
    }
    function draw() {
      pal = [null];
      for (var k = 1; k < K; k++) pal.push(K === 2 ? s.C.ink : lerp3(s.C.ink, s.C.accent2, (k - 1) / Math.max(1, K - 2)));
      var d = img.data, acc = s.C.accent;
      for (var i = 0, j = 0, n = W * H; i < n; i++, j += 4) {
        var st = g[i];
        if (!st) { d[j + 3] = 0; continue; }
        var c = pal[st], age = steps - stamp[i], m = age > 700 ? 1 : age / 700;
        d[j] = acc[0] + (c[0] - acc[0]) * m; d[j + 1] = acc[1] + (c[1] - acc[1]) * m; d[j + 2] = acc[2] + (c[2] - acc[2]) * m; d[j + 3] = 255;
      }
      s.ctx.putImageData(img, 0, 0);
      s.ctx.fillStyle = 'rgb(' + acc[0] + ',' + acc[1] + ',' + acc[2] + ')';
      for (var q = 0; q < ants.length; q++) s.ctx.fillRect(ants[q].x - 1, ants[q].y - 1, 3, 3);
      if (s.readout) s.readout.textContent = rule + ' · step ' + fmt(steps) + ' · ' + ants.length + (ants.length > 1 ? ' ants' : ' ant');
    }
    s.resize = function (w, h) {
      var nW = Math.max(40, Math.round(w / s.cell)), nH = Math.max(40, Math.round(h / s.cell));
      if (nW === W && nH === H) return;
      W = nW; H = nH; s.cv.width = W; s.cv.height = H; img = s.ctx.createImageData(W, H);
      reset();
    };
    s.tick = function () {
      if (fading) return;
      run(PER); draw();
      if (steps > LIMIT) {
        fading = true; s.cv.style.opacity = '0';
        setTimeout(function () { reset(); s.cv.style.opacity = '1'; fading = false; }, 950);
      }
    };
    s.redraw = function () { if (W) draw(); };
    s.pointer = function (fx, fy, type) {
      if (type === 'leave' || !W) return;
      var gx = Math.min(W - 1, Math.max(0, (fx * W) | 0)), gy = Math.min(H - 1, Math.max(0, (fy * H) | 0));
      if (type === 'down') { if (ants.length < 9) ants.push({ x: gx, y: gy, d: (Math.random() * 4) | 0 }); draw(); return; }
      var now = performance.now(); if (now - lastPaint < 30) return; lastPaint = now;
      var i = gy * W + gx; g[i] = 1 % K; stamp[i] = steps; draw();
    };
    s.variant = function (v) { setRule(v); reset(); };
  };

  /* =====================================================================
     cca: a cyclic cellular automaton (Griffeath). Each cell advances to the
     next of N colours when a neighbour already holds it. From noise, spirals.
     ===================================================================== */
  ENGINES.cca = function (s) {
    var N = 14, W = 0, H = 0, a, b, img, pal = [], last = 0, STEP_MS = 1000 / 15, lastStir = 0;
    function palette() {
      var mid = lerp3(s.C.rule, s.C.accent2, 0.65), deep = lerp3(s.C.accent2, s.C.ink, 0.15), st = [s.C.paper, s.C.rule, mid, deep, mid, s.C.rule]; pal = [];
      for (var k = 0; k < N; k++) { var u = k / N * st.length, i = Math.floor(u); pal.push(lerp3(st[i], st[(i + 1) % st.length], u - i)); }
    }
    function noise(cx, cy, r) {
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r) a[wrap(cy + dy, H) * W + wrap(cx + dx, W)] = (Math.random() * N) | 0;
      }
    }
    function step() {
      for (var y = 0; y < H; y++) {
        var up = (y ? y - 1 : H - 1) * W, mid = y * W, dn = (y < H - 1 ? y + 1 : 0) * W;
        for (var x = 0; x < W; x++) {
          var i = mid + x, st = a[i], nx = st + 1 === N ? 0 : st + 1;
          b[i] = (a[up + x] === nx || a[dn + x] === nx || a[mid + (x ? x - 1 : W - 1)] === nx || a[mid + (x < W - 1 ? x + 1 : 0)] === nx) ? nx : st;
        }
      }
      var t = a; a = b; b = t;
    }
    function draw() {
      palette();
      var d = img.data;
      for (var i = 0, j = 0, n = W * H; i < n; i++, j += 4) { var c = pal[a[i]]; d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; }
      s.ctx.putImageData(img, 0, 0);
    }
    s.resize = function (w, h) {
      var nW = Math.max(24, Math.round(w / s.cell)), nH = Math.max(24, Math.round(h / s.cell));
      if (nW === W && nH === H) return;
      W = nW; H = nH; s.cv.width = W; s.cv.height = H; img = s.ctx.createImageData(W, H);
      a = new Uint8Array(W * H); b = new Uint8Array(W * H);
      for (var i = 0; i < a.length; i++) a[i] = (Math.random() * N) | 0;
      for (var k = 0, pre = +s.fig.dataset.pre || (REDUCE ? 400 : 160); k < pre; k++) step();
      draw();
    };
    s.tick = function (now) { if (now - last < STEP_MS) return; last = now; step(); draw(); };
    s.redraw = function () { if (W) draw(); };
    s.pointer = function (fx, fy, type) {
      if (type === 'leave' || !W) return;
      var now = performance.now(); if (type === 'move' && now - lastStir < 40) return; lastStir = now;
      noise((fx * W) | 0, (fy * H) | 0, type === 'down' ? 6 : 3); draw();
    };
  };

  /* =====================================================================
     The endpaper: each page rests on one live automaton that fills the screen
     around the sheet. A small legend names it and lets visitors switch.
     <body data-endpaper="coral|spirals|lace|trails|life" [data-seed="…"]>
     ===================================================================== */
  var EP = {
    coral:   { ca: 'rd', smooth: true, name: 'Gray–Scott · coral', data: { cell: '5', preset: 'coral', iter: '3', every: '2', alive: '1', pre: '600', warm: '4200' },
               cap: 'Two chemicals, one fed in and one removed, reacting where they meet: Alan Turing’s idea for how a leopard gets its spots. Move across it to add a drop.' },
    spirals: { ca: 'cca', smooth: true, name: 'Cyclic automaton · spirals', data: { cell: '5', pre: '320' },
               cap: 'Each cell takes the next colour when a neighbour already holds it. It begins as noise and organises itself into spirals. Move across it to stir it.' },
    lace:    { ca: 'eca', smooth: false, name: 'Rule 110 · lace', data: { cell: '4', rule: '110', idle: 'off' },
               cap: 'One row of cells, each updated from its neighbours, time running down the screen. Touch a cell and everything that changes because of it lights up.' },
    trails:  { ca: 'ant', smooth: false, name: 'Langton’s ants · trails', data: { cell: '3', ants: '6', pre: '22000' },
               cap: 'Each ant turns right on white and left on black, flipping the square as it goes. Noise for thousands of steps, then roads. Click to release another.' },
    life:    { ca: 'life', smooth: false, name: 'Conway’s Life', data: { cell: '6' },
               cap: 'Born with three neighbours, survives with two or three, and nobody designs what follows. Move across it to seed it.' }
  };
  var EP_ORDER = ['coral', 'spirals', 'lace', 'trails', 'life'], epFig = null, frontis = null, fcap = null;
  function unmount(fig) { live = live.filter(function (x) { return x.fig !== fig; }); }
  function mountEndpaper(key) {
    var def = EP[key] || EP.coral;
    if (epFig) { unmount(epFig); epFig.parentNode.removeChild(epFig); }
    var fig = document.createElement('figure');
    fig.className = 'specimen' + (def.smooth ? ' smooth' : '');
    fig.setAttribute('aria-hidden', 'true');
    fig.dataset.ca = def.ca;
    Object.keys(def.data).forEach(function (k) { fig.dataset[k] = def.data[k]; });
    var seed = document.body.getAttribute('data-seed');
    if (seed && def.ca === 'eca') fig.dataset.seed = seed;
    var fr = document.createElement('div'); fr.className = 'frame'; fig.appendChild(fr);
    frontis.insertBefore(fig, frontis.firstChild);
    mount(fig); epFig = fig;
    paintCaption(key);
  }
  function paintCaption(key) {
    var def = EP[key] || EP.coral;
    fcap.querySelector('.fcap-name').textContent = def.name;
    fcap.querySelector('.fcap-cap').textContent = def.cap;
    Array.prototype.forEach.call(fcap.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ep') === key ? 'true' : 'false'); });
  }
  function initEndpaper() {
    var key = document.body.getAttribute('data-endpaper');
    if (!key || !document.querySelector('.wrap')) return;
    frontis = document.createElement('div');
    frontis.className = 'frontis';
    fcap = document.createElement('div');
    fcap.className = 'fcap';
    fcap.innerHTML = '<p class="fcap-text" tabindex="0"><span class="fcap-k">A live automaton · move across it</span><span class="fcap-name"></span><span class="fcap-cap"></span></p>' +
      '<div class="controls" role="group" aria-label="Change the frontispiece"></div>';
    var ctr = fcap.querySelector('.controls');
    EP_ORDER.forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-ep', k);
      b.textContent = k.charAt(0).toUpperCase() + k.slice(1);
      b.addEventListener('click', function () { mountEndpaper(k); });
      ctr.appendChild(b);
    });
    frontis.appendChild(fcap);
    document.body.insertBefore(frontis, document.body.firstChild);
    mountEndpaper(key);
  }

  /* =====================================================================
     Book covers: a 1-D rule wrapped around a ring, so time becomes radius.
     Drawn once (and again when the theme changes).
     ===================================================================== */
  function drawCovers() {
    var list = document.querySelectorAll('canvas.cover-art');
    for (var c = 0; c < list.length; c++) {
      var cv = list[c], r = cv.getBoundingClientRect();
      if (!r.width) continue;
      var dpr = Math.min(2, window.devicePixelRatio || 1), P = Math.max(64, Math.round(r.width * dpr));
      cv.width = cv.height = P;
      var host = cv.closest('.cover') || cv, cs = getComputedStyle(host);
      var fg = parse(cs.getPropertyValue('--cover-fg')), acc = parse(cs.getPropertyValue('--cover-acc'));
      var rule = +cv.dataset.rule || 90, k = +cv.dataset.k || 6, N = 480, T = 150, S = new Uint8Array(N * T);
      for (var j = 0; j < k; j++) S[Math.floor(j * N / k)] = 1;
      for (var y = 1; y < T; y++) {
        var o = y * N, q = o - N;
        for (var x = 0; x < N; x++) {
          var l = S[q + (x ? x - 1 : N - 1)], cc = S[q + x], rr = S[q + (x < N - 1 ? x + 1 : 0)];
          S[o + x] = (rule >> ((l << 2) | (cc << 1) | rr)) & 1;
        }
      }
      var ctx = cv.getContext('2d'), img = ctx.createImageData(P, P), d = img.data, R = P / 2;
      for (var py = 0; py < P; py++) for (var px = 0; px < P; px++) {
        var dx = px + 0.5 - R, dy = py + 0.5 - R, rad = Math.sqrt(dx * dx + dy * dy), o4 = (py * P + px) * 4;
        if (rad >= R) continue;
        var row = Math.min(T - 1, (rad / R * T) | 0), col = (((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI) * N) | 0) % N;
        if (!S[row * N + col]) continue;
        var m = row / T, c3 = lerp3(fg, acc, m);
        d[o4] = c3[0]; d[o4 + 1] = c3[1]; d[o4 + 2] = c3[2]; d[o4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
  }

  /* =====================================================================
     strata: every section rule on a page is a window onto ONE elementary
     automaton, a few generations further on each time. Flip a cell in one
     rule and its consequences turn up in the rules further down the page.
     Reading pages (body.post) stay quiet and get none.
     ===================================================================== */
  var STRATA_RULES = [30, 54, 90, 110, 150, 105, 73, 137];
  var strata = null;
  function initStrata() {
    var main = document.querySelector('main');
    if (!main || document.body.classList.contains('post')) return;
    Array.prototype.forEach.call(main.querySelectorAll('h2.sec'), function (h) {
      var prev = h.previousElementSibling;
      if (prev && prev.classList.contains('stratum')) return;
      var d = document.createElement('div'); d.className = 'stratum';
      h.parentNode.insertBefore(d, h);
    });
    var bands = Array.prototype.slice.call(document.querySelectorAll('.stratum'));
    if (!bands.length) return;
    var CELL = 3, ROWS = 5, GAP = 14, W = 0, T = 0, base, pert, timer = 0;
    var key = document.body.getAttribute('data-strata') || location.pathname.split('/').pop() || 'index.html';
    var seed = hash(key), rule = STRATA_RULES[seed % STRATA_RULES.length];
    var cvs = bands.map(function (b) {
      b.setAttribute('aria-hidden', 'true');
      var c = document.createElement('canvas'); b.appendChild(c); return c;
    });
    function off(k) { return k * (ROWS + GAP); }
    function evolve(arr, from) {
      for (var t = from + 1; t < T; t++) {
        var o = t * W, q = o - W;
        for (var x = 0; x < W; x++) {
          var l = arr[q + (x ? x - 1 : W - 1)], c = arr[q + x], r = arr[q + (x < W - 1 ? x + 1 : 0)];
          arr[o + x] = (rule >> ((l << 2) | (c << 1) | r)) & 1;
        }
      }
    }
    function draw() {
      var ink = C.ink, acc = C.accent;
      for (var k = 0; k < cvs.length; k++) {
        var ctx = cvs[k].getContext('2d'), img = ctx.createImageData(W, ROWS), d = img.data, o = off(k) * W;
        for (var i = 0, j = 0, n = W * ROWS; i < n; i++, j += 4) {
          var b0 = base[o + i];
          if (b0 !== pert[o + i]) { d[j] = acc[0]; d[j + 1] = acc[1]; d[j + 2] = acc[2]; d[j + 3] = 255; }
          else if (b0) { d[j] = ink[0]; d[j + 1] = ink[1]; d[j + 2] = ink[2]; d[j + 3] = 46; }
        }
        ctx.putImageData(img, 0, 0);
      }
    }
    function size() {
      var w = Math.max(16, Math.round(bands[0].getBoundingClientRect().width / CELL));
      if (w === W) return;
      W = w; T = off(cvs.length - 1) + ROWS;
      base = new Uint8Array(W * T); pert = new Uint8Array(W * T);
      var r = rng(seed); for (var x = 0; x < W; x++) base[x] = r() < 0.5 ? 1 : 0;
      evolve(base, 0); pert.set(base);
      cvs.forEach(function (c) { c.width = W; c.height = ROWS; });
      draw();
    }
    cvs.forEach(function (c, k) {
      c.addEventListener('pointermove', function (e) {
        if (!W) return;
        var r = c.getBoundingClientRect();
        var x = Math.min(W - 1, Math.max(0, ((e.clientX - r.left) / r.width * W) | 0));
        var t = off(k) + Math.min(ROWS - 1, Math.max(0, ((e.clientY - r.top) / r.height * ROWS) | 0));
        pert.set(base.subarray(0, (t + 1) * W)); pert[t * W + x] ^= 1; evolve(pert, t); draw();
        clearTimeout(timer);
      });
      c.addEventListener('pointerleave', function () {
        clearTimeout(timer);
        timer = setTimeout(function () { pert.set(base); draw(); }, 2600);
      });
    });
    size();
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 200); });
    strata = { redraw: function () { if (W) draw(); } };
  }

  /* ---------- postage stamps: a tiny static automaton per short piece ---------- */
  function drawStamps() {
    Array.prototype.forEach.call(document.querySelectorAll('canvas.stamp-art'), function (cv) {
      var seed = hash(cv.getAttribute('data-seed') || 'stamp'), rule = RIBBON_RULES[seed % RIBBON_RULES.length];
      var W = 20, T = 25, S = new Uint8Array(W * T), r = rng(seed);
      for (var x = 0; x < W; x++) S[x] = r() < 0.5 ? 1 : 0;
      for (var t = 1; t < T; t++) {
        var o = t * W, q = o - W;
        for (var x2 = 0; x2 < W; x2++) {
          var l = S[q + (x2 ? x2 - 1 : W - 1)], c = S[q + x2], rr = S[q + (x2 < W - 1 ? x2 + 1 : 0)];
          S[o + x2] = (rule >> ((l << 2) | (c << 1) | rr)) & 1;
        }
      }
      cv.width = W; cv.height = T;
      var ctx = cv.getContext('2d'), img = ctx.createImageData(W, T), d = img.data;
      for (var i = 0, j = 0; i < W * T; i++, j += 4) {
        if (!S[i]) continue;
        var c3 = lerp3(C.accent, C.ink, ((i / W) | 0) / T);
        d[j] = c3[0]; d[j + 1] = c3[1]; d[j + 2] = c3[2]; d[j + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    });
  }

  /* ---------- trail stamps: an ink stamp per trail ----------
     <li class="tstamp" data-seed="koksar" data-state="Himachal Pradesh"><span class="t-name">Koksar</span>…</li>
     The name runs around the top of the ring and the state around the bottom; the emblem in the
     middle is an elementary automaton grown from the trail's name. Drawn in currentColor, so the
     ink follows the theme. Optional: data-name (if there is no .t-name), data-ink="0|1|2". */
  function drawTrailStamps() {
    var els = document.querySelectorAll('.tstamp[data-seed]');
    if (!els.length) return;
    function clean(t) { return String(t || '').replace(/[&<>"]/g, ''); }
    if (!document.getElementById('ts-worn')) {
      document.body.insertAdjacentHTML('beforeend', '<svg aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">' +
        '<filter id="ts-worn" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="2" seed="11" result="n"/>' +
        '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.55" result="m"/>' +
        '<feComposite in="SourceGraphic" in2="m" operator="in"/></filter></svg>');
    }
    Array.prototype.forEach.call(els, function (el) {
      if (el.querySelector('svg')) return;
      var key = el.getAttribute('data-seed'), seed = hash(key), r = rng(seed);
      var nameEl = el.querySelector('.t-name');
      var name = clean(el.getAttribute('data-name') || (nameEl && nameEl.textContent)).toUpperCase();
      var state = clean(el.getAttribute('data-state')).toUpperCase();
      var rule = RIBBON_RULES[seed % RIBBON_RULES.length], N = 23, S = new Uint8Array(N * N), x, t;
      for (x = 0; x < N; x++) S[x] = r() < 0.5 ? 1 : 0;
      for (t = 1; t < N; t++) for (x = 0; x < N; x++) {
        var q = (t - 1) * N, l = S[q + (x ? x - 1 : N - 1)], c = S[q + x], rr = S[q + (x < N - 1 ? x + 1 : 0)];
        S[t * N + x] = (rule >> ((l << 2) | (c << 1) | rr)) & 1;
      }
      var cell = 104 / N, dot = (cell * 0.84).toFixed(2), d = '';
      for (var i = 0; i < N * N; i++) if (S[i]) d += 'M' + (48 + (i % N) * cell).toFixed(2) + ' ' + (48 + ((i / N) | 0) * cell).toFixed(2) + 'h' + dot + 'v' + dot + 'h-' + dot + 'z';
      var id = 'ts-' + key.replace(/[^a-z0-9-]/gi, '');
      el.insertAdjacentHTML('afterbegin',
        '<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>' +
        '<path id="' + id + '-t" d="M 30.5 100 A 69.5 69.5 0 0 1 169.5 100"/>' +
        '<path id="' + id + '-b" d="M 21.5 100 A 78.5 78.5 0 0 0 178.5 100"/>' +
        '<clipPath id="' + id + '-c"><circle cx="100" cy="100" r="51"/></clipPath></defs>' +
        '<g filter="url(#ts-worn)">' +
        '<circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" stroke-width="3.4"/>' +
        '<circle cx="100" cy="100" r="88.5" fill="none" stroke="currentColor" stroke-width="1"/>' +
        '<circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
        '<path d="' + d + '" fill="currentColor" clip-path="url(#' + id + '-c)"/>' +
        '<text class="ts-name"><textPath href="#' + id + '-t" xlink:href="#' + id + '-t" startOffset="50%" text-anchor="middle">' + name + '</textPath></text>' +
        '<text class="ts-state"><textPath href="#' + id + '-b" xlink:href="#' + id + '-b" startOffset="50%" text-anchor="middle">' + state + '</textPath></text>' +
        '<circle cx="25" cy="100" r="2.6" fill="currentColor"/><circle cx="175" cy="100" r="2.6" fill="currentColor"/>' +
        '</g></svg>');
      var big = el.classList.contains('big');
      el.style.setProperty('--rot', ((r() * 2 - 1) * (big ? 5 : 10)).toFixed(1) + 'deg');
      el.style.setProperty('--dy', (big ? 0 : (r() * 2 - 1) * 0.7).toFixed(2) + 'rem');
      el.classList.add('ink-' + (el.getAttribute('data-ink') || seed % 3), 'drawn');
    });
  }

  /* ---------- interactive Wolfram rule dial (tiny live damage-spreading specimen) ----------
     <div class="rule-dial" data-rule-dial></div>
     Tap or drag across the lattice to flip a single bit and watch its causal light-cone spread. */
  var dials = [];
  function initRuleDials() {
    var RULES = [
      { r: 110, label: 'Rule 110', mode: 'rand' },
      { r: 30,  label: 'Rule 30',  mode: 'pulse' },
      { r: 90,  label: 'Rule 90',  mode: 'pulse' },
      { r: 73,  label: 'Rule 73',  mode: 'rand' }
    ];
    Array.prototype.forEach.call(document.querySelectorAll('[data-rule-dial]'), function (box) {
      if (box.querySelector('canvas')) return;
      box.innerHTML = '<canvas class="rd-cv" role="img" aria-label="Interactive elementary cellular automaton: tap to flip a bit"></canvas>' +
        '<div class="rd-bar"><span class="rd-rules" role="group" aria-label="Cellular automaton rule">' +
        RULES.map(function (o, i) { return '<button type="button" data-r="' + o.r + '" data-m="' + o.mode + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' + o.label + '</button>'; }).join('') +
        '</span><span class="rd-hint">tap to flip a bit</span></div>';
      var cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), btns = box.querySelectorAll('button');
      var rule = 110, mode = 'rand', W = 0, T = 22, base, pert, flipX = -1, flipT = 0;

      function evolve(buf, fromT) {
        for (var t = fromT + 1; t < T; t++) {
          var o = t * W, q = o - W;
          for (var x = 0; x < W; x++) {
            var l = buf[q + (x ? x - 1 : W - 1)], c = buf[q + x], rr = buf[q + (x < W - 1 ? x + 1 : 0)];
            buf[o + x] = (rule >> ((l << 2) | (c << 1) | rr)) & 1;
          }
        }
      }
      function seed() {
        var r = rng(hash('dial-' + rule + '-' + W));
        base = new Uint8Array(W * T); pert = new Uint8Array(W * T);
        if (mode === 'pulse') { base[W >> 1] = 1; }
        else { for (var x = 0; x < W; x++) base[x] = r() < 0.48 ? 1 : 0; }
        evolve(base, 0);
        pert.set(base);
        if (flipX >= 0 && flipX < W) {
          pert[flipT * W + flipX] ^= 1;
          evolve(pert, flipT);
        }
      }
      function draw() {
        if (!W) return;
        var img = ctx.createImageData(W, T), d = img.data;
        var bg = lerp3(C.paper, C.rule, 0.22);
        var alive = lerp3(C.ink, C.accent2, 0.35);
        for (var i = 0, j = 0; i < W * T; i++, j += 4) {
          var diff = base[i] ^ pert[i];
          var col = diff ? (pert[i] ? C.accent : lerp3(bg, C.accent, 0.38)) : (base[i] ? alive : bg);
          d[j] = col[0]; d[j + 1] = col[1]; d[j + 2] = col[2]; d[j + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      }
      function size() {
        var w = box.clientWidth;
        if (w < 40) return;
        var nw = Math.max(54, Math.min(180, Math.round(w / 4)));
        if (nw !== W) { W = nw; cv.width = W; cv.height = T; flipX = (W * 0.62) | 0; flipT = 1; seed(); }
        draw();
      }
      function hit(e) {
        if (!W) return;
        var r = cv.getBoundingClientRect();
        flipX = Math.max(0, Math.min(W - 1, ((e.clientX - r.left) / r.width * W) | 0));
        flipT = Math.max(0, Math.min(T - 2, ((e.clientY - r.top) / r.height * T) | 0));
        pert.set(base); pert[flipT * W + flipX] ^= 1; evolve(pert, flipT); draw();
      }
      cv.addEventListener('pointerdown', hit);
      cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'mouse') hit(e); });
      Array.prototype.forEach.call(btns, function (b) {
        b.addEventListener('click', function () {
          Array.prototype.forEach.call(btns, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          rule = +b.getAttribute('data-r'); mode = b.getAttribute('data-m');
          flipX = (W * 0.56) | 0; flipT = mode === 'pulse' ? 3 : 1;
          seed(); draw();
        });
      });
      size();
      if ('ResizeObserver' in window) new ResizeObserver(size).observe(box);
      window.addEventListener('resize', size);
      dials.push({ redraw: draw });
    });
  }

  /* ---------- mounting & the shared animation loop ---------- */
  function mount(fig) {
    var make = ENGINES[fig.dataset.ca], frameEl = fig.querySelector('.frame');
    if (!make || !frameEl) return;
    var cv = document.createElement('canvas');
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', fig.dataset.label || 'A live cellular automaton');
    frameEl.appendChild(cv);
    var s = { fig: fig, frame: frameEl, cv: cv, ctx: cv.getContext('2d'), visible: true, hover: false,
      hoverOnly: fig.dataset.hover === '1', readout: fig.querySelector('.readout'), cell: +fig.dataset.cell || 3 };
    s.C = readColors(fig);
    make(s);
    function measure() { var r = frameEl.getBoundingClientRect(); if (r.width > 0 && r.height > 0) s.resize(r.width, r.height); }
    measure();
    if ('ResizeObserver' in window) { var t; new ResizeObserver(function () { clearTimeout(t); t = setTimeout(measure, 120); }).observe(frameEl); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { s.visible = es[es.length - 1].isIntersecting; }, { rootMargin: '80px' }).observe(frameEl);
    function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
    cv.addEventListener('pointermove', function (e) { s.hover = true; var p = at(e); if (s.pointer) s.pointer(p[0], p[1], 'move'); });
    cv.addEventListener('pointerdown', function (e) { s.hover = true; var p = at(e); if (s.pointer) s.pointer(p[0], p[1], 'down'); });
    cv.addEventListener('pointerleave', function () { s.hover = false; if (s.pointer) s.pointer(-1, -1, 'leave'); });
    cv.addEventListener('pointercancel', function () { s.hover = false; });
    var btns = fig.querySelectorAll('.controls button');
    Array.prototype.forEach.call(btns, function (btn) {
      btn.addEventListener('click', function () {
        Array.prototype.forEach.call(btns, function (o) { o.setAttribute('aria-pressed', o === btn ? 'true' : 'false'); });
        if (s.variant) s.variant(btn.dataset.v);
      });
    });
    live.push(s);
  }

  function loop(now) {
    if (!document.hidden) {
      for (var i = 0; i < live.length; i++) {
        var s = live[i];
        if (s.fig.parentNode && s.fig.parentNode.classList && s.fig.parentNode.classList.contains('frontis') && window.scrollY > s.fig.parentNode.offsetHeight) continue;
        if (s.visible && s.tick && (!REDUCE || s.hover) && (!s.hoverOnly || s.hover)) s.tick(now);
      }
    }
    requestAnimationFrame(loop);
  }

  function retheme() { readTheme(); for (var i = 0; i < live.length; i++) { live[i].C = readColors(live[i].fig); if (live[i].redraw) live[i].redraw(); } drawCovers(); drawStamps(); for (var j = 0; j < dials.length; j++) dials[j].redraw(); }

  function init() {
    readTheme();
    Array.prototype.forEach.call(document.querySelectorAll('figure.specimen[data-ca]'), mount);
    drawCovers();
    drawStamps();
    drawTrailStamps();
    initRuleDials();
    initEndpaper();
    requestAnimationFrame(loop);
    if (window.matchMedia) {
      var mq = matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', retheme); else if (mq.addListener) mq.addListener(retheme);
    }
    document.addEventListener('themechange', retheme);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(drawCovers, 200); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
