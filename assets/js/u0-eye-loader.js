/* u0-eye-loader — olho de robô em ASCII + dissolve em pixels (spec UNIT/0 §8 adaptada) */
(function () {
  'use strict';
  var CFG = window.EyeLoaderConfig || {};
  var SPEED = CFG.speed || 1;
  var ONCE = CFG.once === true;
  var BG = CFG.bg || '#050506';
  var ACCENT = CFG.accent || '#f2804a';
  var CREAM = CFG.cream || '#f3ead8';
  var html = document.documentElement;

  function reduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function markSeen() {
    try { sessionStorage.setItem('unit0-eyeloader-seen', '1'); } catch (e) { /* ignore */ }
  }
  function seen() {
    try { return sessionStorage.getItem('unit0-eyeloader-seen') === '1'; } catch (e) { return false; }
  }
  function finish0() {
    html.classList.add('eye-loaded');
    try { document.dispatchEvent(new CustomEvent('eyeloader:done')); } catch (e) { /* ignore */ }
  }
  if (reduced()) {
    html.classList.add('eye-loaded');
    html.classList.add('eye-static');
    try { document.dispatchEvent(new CustomEvent('eyeloader:done')); } catch (e) { /* ignore */ }
    return;
  }
  if (ONCE && seen()) { finish0(); return; }

  /* no-flash: cobre a tela antes do primeiro frame */
  var cover = document.createElement('style');
  cover.textContent = 'html::after{content:"";position:fixed;inset:0;background:' + BG + ';z-index:2147483646;pointer-events:none}';
  document.head.appendChild(cover);

  var savedOverflow = html.style.overflow;
  html.style.overflow = 'hidden';

  /* ---------- cores ---------- */
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mix(a, b, t) {
    return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); });
  }
  function css(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  var BGc = hex(BG), Ac = hex(ACCENT), Cc = hex(CREAM), Wc = [255, 255, 255], BLACK = [0, 0, 0];
  function ramp(stops) {
    /* stops: array de cores, vira 16 degraus interpolados */
    var out = [];
    for (var i = 0; i < 16; i++) {
      var t = i / 15 * (stops.length - 1);
      var k = Math.min(stops.length - 2, Math.floor(t));
      out.push(css(mix(stops[k], stops[k + 1], t - k)));
    }
    return out;
  }
  var orangeRamp = ramp([mix(Ac, BGc, 0.8), mix(Ac, BLACK, 0.38), Ac, mix(Ac, Wc, 0.5), Wc]);
  var creamRamp = ramp([mix(Ac, BGc, 0.8), mix(Cc, BGc, 0.62), mix(Cc, BGc, 0.62), Cc, Wc]);

  /* ---------- canvas ---------- */
  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:block;pointer-events:auto;background:transparent';
  (document.body || html).appendChild(canvas);
  var ctx = canvas.getContext('2d');
  var frame = document.createElement('canvas');
  var fctx = frame.getContext('2d');
  var rem = document.createElement('canvas');
  var rctx = rem.getContext('2d');

  var vw = 0, vh = 0, dpr = 1;
  var cols = 0, rows = 0;
  var CW = 8, CH = 12; /* celula em px css — maior no celular (pixel fisico miudo vira ruido) */
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    vw = window.innerWidth; vh = window.innerHeight;
    CW = vw < 820 ? 13 : 8;
    CH = vw < 820 ? 19 : 12;
    [canvas, frame, rem].forEach(function (c) {
      c.width = Math.round(vw * dpr);
      c.height = Math.round(vh * dpr);
    });
    cols = Math.ceil(vw / CW);
    rows = Math.ceil(vh / CH);
  }
  resize();

  /* ---------- rampa de caracteres ---------- */
  var RAMP = " .`-':,_^=;><+!rc*/z?sLTv)J7(|Fi{C}fI31tlu[neoZ5Yxjya]2ESwqkP6h9d4VpOGbUAKXHm8RD#$Bg0MNWQ%&@";
  var NC = RAMP.length; /* 92 */

  /* atlas: 92 colunas x 32 linhas de glifos — 16 laranja + 16 creme */
  var atlas = null;
  function buildAtlas() {
    atlas = document.createElement('canvas');
    atlas.width = NC * CW * dpr;
    atlas.height = 32 * CH * dpr;
    var a = atlas.getContext('2d');
    a.font = '600 ' + Math.round(11 * (CW / 8)) * dpr + 'px ui-monospace, Menlo, Consolas, monospace';
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    for (var band = 0; band < 2; band++) {
      var pal = band === 0 ? orangeRamp : creamRamp;
      for (var s = 0; s < 16; s++) {
        a.fillStyle = pal[s];
        for (var ci = 0; ci < NC; ci++) {
          var ch = RAMP[ci];
          if (ch === ' ') continue;
          var x = (ci * CW + CW / 2) * dpr;
          var y = ((band * 16 + s) * CH + CH / 2 + 1) * dpr;
          a.fillText(ch, x, y);
        }
      }
    }
  }

  /* ---------- utilitarios ---------- */
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hashNoise(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  /* ruido periodico de angulo: celulas em volta do circulo */
  function angleNoise(theta, cells, seed) {
    var u = (theta / (2 * Math.PI) + 1) % 1 * cells;
    var i0 = Math.floor(u) % cells, i1 = (i0 + 1) % cells;
    var f = u - Math.floor(u);
    var a = hashNoise(i0 + seed * 97), b = hashNoise(i1 + seed * 97);
    return a + (b - a) * (f * f * (3 - 2 * f));
  }

  /* ---------- timeline ---------- */
  var T_OPEN = 0.5, T_LOOK = 1.5, T_ZOOM = 3.5, T_MORPH = 4.215, T_SPARKLE = 4.935, T_DISSOLVE = 6.235;
  var D_OPEN = 1.0, D_LOOK = 2.0, D_ZOOM = 1.3, D_MORPH = 1.2, D_SPARKLE = 1.3, D_DISSOLVE = 1.3;

  /* gaze keyframes (fracao da fase look) */
  var GAZE = [
    [0, 0, 0], [0.12, 0, 0], [0.24, -0.42, 0.02], [0.40, -0.42, 0.02],
    [0.50, 0.38, -0.04], [0.64, 0.38, -0.04], [0.74, -0.12, -0.16], [0.86, -0.12, -0.16], [1, 0, 0]
  ];
  function gazeAt(f) {
    for (var i = 0; i < GAZE.length - 1; i++) {
      if (f <= GAZE[i + 1][0]) {
        var t = (f - GAZE[i][0]) / Math.max(1e-6, GAZE[i + 1][0] - GAZE[i][0]);
        t = easeInOutCubic(clamp(t, 0, 1));
        return [
          GAZE[i][1] + (GAZE[i + 1][1] - GAZE[i][1]) * t,
          GAZE[i][2] + (GAZE[i + 1][2] - GAZE[i][2]) * t
        ];
      }
    }
    return [0, 0];
  }

  /* ---------- estado da cena ---------- */
  var appear = null; /* tempo de aparecimento por celula */
  var dust = null; /* poeira de fundo por celula */
  var flickSeed = 0;
  function buildCells() {
    appear = new Float32Array(cols * rows);
    dust = new Float32Array(cols * rows);
    for (var i = 0; i < cols * rows; i++) {
      var row = Math.floor(i / cols);
      appear[i] = Math.random() * 0.33 + (row / rows) * 0.12;
      dust[i] = Math.random() < (vw < 820 ? 0.15 : 0.42) ? 0.02 + Math.random() * 0.06 : 0;
    }
  }
  buildCells();

  /* sparkles */
  var sparkles = [];
  function buildSparkles() {
    sparkles = [];
    var n = Math.round(vw * vh / 8000);
    for (var i = 0; i < n; i++) {
      sparkles.push({
        x: Math.random() * vw,
        y: Math.random() * vh,
        size: 7 + 48 * Math.pow(Math.random(), 3.2),
        born: Math.random() * 0.75 * D_SPARKLE,
        f: 2 + Math.random() * 3,
        phase: Math.random() * Math.PI * 2
      });
    }
  }
  buildSparkles();

  /* ---------- modelo do olho ---------- */
  function eyeUnit(zoom) {
    /* celular estreito: o olho precisa preencher a largura senao vira ruido miudo */
    var frac = vw < 820 ? 0.62 : 0.37;
    return Math.min(vw * frac, vh * 0.6) * zoom;
  }
  /* retorna {band(0 laranja,1 creme), pos(0-1), bright(0-1)} para o ponto em eye-units */
  function eyePixel(ex, ey, st) {
    /* st: {openness, gaze:[x,y], zoom, morph, t} */
    var m = st.morph;
    var fade = 1 - m;
    /* superelipse da carcaca */
    var ax = Math.abs(ex), ay = Math.abs(ey) / 0.74;
    var q = Math.pow(Math.pow(ax, 4) + Math.pow(ay, 4), 0.25);
    var inHousing = q < 1;
    var r0 = Math.sqrt(ex * ex + ey * ey);
    /* iris centrada no gaze */
    var gx = st.gaze[0] * 0.5, gy = st.gaze[1] * 0.5;
    var dx = ex - gx, dy = ey - gy;
    var distIris = Math.sqrt(dx * dx + dy * dy);
    var RI = 0.47;
    var r = distIris / RI;
    var openness = st.openness;
    var lift = 0.06 * Math.max(0, -st.gaze[1]);
    var topEdge = -(0.5 + lift) * openness;
    var botEdge = 0.5 * openness;

    /* zoom da fala: posicao em unidades ja considera centre+unit fora daqui */

    /* dentro do socket */
    var inSocket = r0 < 0.6;
    var coveredByTop = inSocket && ey < topEdge;
    var coveredByBot = inSocket && ey > botEdge;
    /* barra fora do socket: da borda ate 0.17 acima, |x|<0.64 */
    var topBar = !inSocket && ax < 0.64 && ey < topEdge && ey > topEdge - 0.17;
    var botBar = !inSocket && ax < 0.64 && ey > botEdge && ey < botEdge + 0.17;
    var onPlate = coveredByTop || coveredByBot || topBar || botBar;

    if (onPlate) {
      var groove = (Math.floor((ey + 10) / 0.042) % 2 === 0) ? 0.95 : 0.7;
      var edge = coveredByTop || topBar ? topEdge : botEdge;
      var lip = Math.abs(ey - edge) < 0.025 ? 0.25 : 0;
      var posP = 0.56 + (lip > 0 ? 0.15 : 0);
      var dark = 1 - 0.3 * Math.pow(ax / 0.64, 4);
      var brP = clamp((groove + lip) * dark * fade, 0, 1);
      return { band: 0, pos: clamp(posP + (vw < 820 ? 0.12 : 0), 0, 1), bright: brP * 0.9 };
    }

    /* morph: estrela de 4 pontas */
    if (m > 0) {
      var p = 2 - 1.5 * m;
      var R = RI * (1 - 0.06 * m) * (1 + 0.015 * Math.sin(9 * st.t));
      var sdx = Math.abs(dx), sdy = Math.abs(dy);
      var se = Math.pow(Math.pow(sdx / R, p) + Math.pow(sdy / R, p), 1 / p);
      if (se < 1) {
        var sr = clamp(se, 0, 1);
        var pos2 = clamp(0.5 + 0.22 * (1 - sr) + 0.35 * st.sparkleP, 0, 1);
        var br2 = clamp(0.62 + 0.35 * (1 - sr) + 0.3 * st.sparkleP, 0, 1);
        return { band: 0, pos: pos2, bright: br2 };
      }
    }

    if (inSocket && m < 1) {
      /* iris */
      if (distIris < RI && m < 1) {
        var rings = 0.5 + 0.5 * Math.cos(r * 9 * Math.PI);
        var theta = Math.atan2(dy, dx);
        var fibres = 0.5 * angleNoise(theta, 24, 1) + 0.3 * angleNoise(theta, 48, 2) + 0.2 * angleNoise(theta, 96, 3);
        var collarette = 0.25 * Math.exp(-Math.pow((r - 0.6) / 0.06, 2));
        var limbal = r > 0.9 ? 0.55 : 1;
        var nearPupil = r < 0.5 ? 0.9 : 1;
        var lightI = 1 + 0.15 * (dy / RI);
        var topShadow = 0.55 * Math.exp(-(ey - topEdge) / 0.12);
        /* pupil */
        var pupilR = 0.39 * RI * (1 + 0.05 * Math.sin(st.t * 1.6));
        if (distIris < pupilR) {
          return { band: 0, pos: 0.1, bright: 0.02 * fade };
        }
        /* catchlights: janela de 4 paines em (-0.36,-0.36) + ponto em (0.3,0.28) */
        var wx = dx / RI + 0.36, wy = dy / RI + 0.36;
        var gap = 0.022;
        if (Math.abs(wx) < 0.14 && Math.abs(wy) < 0.14 && Math.abs(wx) > gap && Math.abs(wy) > gap) {
          return { band: 1, pos: 1, bright: 1 };
        }
        var dotx = dx / RI - 0.3, doty = dy / RI - 0.28;
        if (dotx * dotx + doty * doty < 0.06 * 0.06) {
          return { band: 1, pos: 1, bright: 1 };
        }
        var pos = clamp(0.58 + 0.2 * (1 - r) + 0.08 * rings, 0, 1);
        var br = clamp((0.86 + 0.22 * rings + 0.12 * fibres + collarette) * limbal * nearPupil * lightI * (1 - topShadow), 0, 1);
        /* blend com estrela durante morph */
        if (m > 0) br *= (1 - m * 0.7);
        return { band: 0, pos: pos, bright: br * (m > 0 ? (1 - m) * 0.6 + 0.4 : 1) };
      }
      /* gap escuro entre iris e rim */
      var rimGlow = Math.exp(-Math.pow((r0 - 0.6) / 0.03, 2));
      var shadowGap = 1 - 0.5 * Math.exp(-(ey - topEdge) / 0.1);
      var posG = 0.12 + 0.3 * rimGlow;
      var brG = clamp((0.13 + 0.45 * rimGlow) * shadowGap, 0, 1) * fade;
      return { band: 0, pos: clamp(posG, 0, 1), bright: brG };
    }

    /* bezel */
    if (r0 >= 0.6 && r0 < 0.67) {
      return { band: 0, pos: 0.08, bright: 0.22 * fade };
    }

    if (inHousing) {
      /* parafusos */
      var bolts = [[0.82, 0.47], [-0.82, 0.47], [0.82, -0.47], [-0.82, -0.47]];
      for (var bi = 0; bi < 4; bi++) {
        var bx = ex - bolts[bi][0], by = ey - bolts[bi][1];
        var bd = Math.sqrt(bx * bx + by * by);
        if (bd < 0.025) return { band: 1, pos: 0.9, bright: 0.85 * fade };
        if (bd < 0.055) return { band: 1, pos: 0.25, bright: 0.2 * fade };
      }
      var dome = 1 - 0.5 * q * q;
      var lightH = 1 - 0.12 * ey;
      var seam = Math.abs(ax - 0.74) < 0.012 ? 0.45 : 1;
      var outline = q > 0.92 ? 0.55 : 1;
      var brH = clamp(0.95 * dome * lightH * seam * outline, 0, 1) * fade * (vw < 820 ? 0.55 : 1);
      var posH = clamp(0.6 + 0.2 * dome, 0, 1);
      return { band: 1, pos: posH, bright: brH };
    }

    return null;
  }

  /* ---------- render ---------- */
  var flickT = 0;
  function drawScene(t) {
    var zoom = 1, openness = 0.04, gaze = [0, 0], morph = 0, sparkleP = 0;
    if (t >= T_OPEN && t < T_OPEN + D_OPEN) {
      openness = 0.04 + (1 - 0.04) * easeInOutCubic((t - T_OPEN) / D_OPEN);
    } else if (t >= T_OPEN + D_OPEN) {
      openness = 1;
    }
    if (t >= T_LOOK && t < T_LOOK + D_LOOK) {
      var lf = (t - T_LOOK) / D_LOOK;
      gaze = gazeAt(lf);
      /* blink aos 45% */
      var bf = (lf - 0.45) / (0.24 / D_LOOK);
      if (bf > 0 && bf < 1) {
        openness *= 1 - 0.97 * Math.sin(Math.PI * bf);
      }
    } else if (t >= T_LOOK + D_LOOK) {
      gaze = [0, 0];
    }
    if (t >= T_ZOOM && t < T_ZOOM + D_ZOOM) {
      zoom = 1 + 0.9 * easeInOutCubic((t - T_ZOOM) / D_ZOOM);
    } else if (t >= T_ZOOM + D_ZOOM) {
      zoom = 1.9;
    }
    if (t >= T_MORPH && t < T_MORPH + D_MORPH) {
      morph = easeInOutCubic((t - T_MORPH) / D_MORPH);
    } else if (t >= T_MORPH + D_MORPH) {
      morph = 1;
    }
    if (t >= T_SPARKLE) {
      sparkleP = clamp((t - T_SPARKLE) / D_SPARKLE, 0, 1);
    }

    var unit = eyeUnit(zoom);
    var cx = vw / 2, cy = vh / 2;
    var st = { openness: openness, gaze: gaze, morph: morph, t: t, sparkleP: sparkleP };

    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.globalAlpha = 1;
    fctx.fillStyle = BG;
    fctx.fillRect(0, 0, vw, vh);

    flickT += 1 / 60;
    var reroll = Math.floor(flickT * 12);

    var halveDust = sparkleP > 0 ? 0.5 : 1;

    for (var row = 0; row < rows; row++) {
      var py = row * CH + CH / 2;
      var ey = (py - cy) / unit;
      for (var col = 0; col < cols; col++) {
        var px = col * CW + CW / 2;
        var ex = (px - cx) / unit;
        var idx = row * cols + col;

        var cell = eyePixel(ex, ey, st);
        var band, pos, bright;
        if (cell !== null) {
          band = cell.band; pos = cell.pos; bright = cell.bright;
        } else {
          var d = dust[idx] * halveDust;
          if (d <= 0) continue;
          band = 1; pos = 0.05; bright = d;
        }

        /* flicker */
        bright += (hashNoise(idx * 13.7 + reroll * 91.3) - 0.5) * 0.16;
        /* scanlines */
        if (row % 2 === 1) bright *= 0.84;
        bright = clamp(bright, 0, 1);

        /* fade-in */
        var at = appear[idx];
        var fa = clamp((t - at) / 0.15, 0, 1);
        if (fa <= 0) continue;

        var ci = Math.round(bright * (NC - 1));
        if (ci <= 0) continue;
        var alpha = fa * (0.3 + 0.7 * bright);
        if (alpha <= 0.01) continue;

        var si = clamp(Math.round(pos * 15), 0, 15) + band * 16;
        fctx.globalAlpha = alpha;
        fctx.drawImage(
          atlas,
          ci * CW * dpr, si * CH * dpr, CW * dpr, CH * dpr,
          col * CW * dpr, row * CH * dpr, CW * dpr, CH * dpr
        );
      }
    }
    fctx.globalAlpha = 1;

    /* sparkles */
    if (t >= T_SPARKLE && t < T_DISSOLVE + D_DISSOLVE) {
      var st2 = t - T_SPARKLE;
      for (var s = 0; s < sparkles.length; s++) {
        var sp = sparkles[s];
        var age = st2 - sp.born;
        if (age < 0) continue;
        var fadeIn = clamp(age / 0.25, 0, 1);
        var tw = 0.65 + 0.35 * Math.sin(age * sp.f * 2 * Math.PI + sp.phase);
        var sz = sp.size * (0.75 + 0.25 * tw) * fadeIn;
        if (sz < 1) continue;
        var colMix = clamp(age / 0.9, 0, 1);
        var sc = mix(Ac, hex('#ffe6cf'), colMix);
        fctx.save();
        fctx.globalAlpha = fadeIn * tw;
        fctx.font = Math.round(sz) + 'px system-ui, "Segoe UI Symbol", sans-serif';
        fctx.textAlign = 'center';
        fctx.textBaseline = 'middle';
        fctx.shadowColor = css(sc);
        fctx.shadowBlur = (4 + 0.35 * sp.size) * dpr;
        fctx.fillStyle = css(sc);
        fctx.fillText('✦', sp.x, sp.y);
        fctx.restore();
      }
    }

    /* barra de progresso */
    if (t >= T_MORPH && t < T_DISSOLVE + 0.2) {
      var pw = Math.min(260, vw * 0.5);
      var pf = easeInOutCubic(clamp((t - T_MORPH) / (T_DISSOLVE - T_MORPH), 0, 1));
      fctx.globalAlpha = clamp((t - T_MORPH) / 0.15, 0, 1);
      fctx.fillStyle = css(mix(Ac, BGc, 0.8));
      fctx.fillRect(16, vh - 42, pw, 4);
      fctx.fillStyle = ACCENT;
      fctx.fillRect(16, vh - 42, pw * pf, 4);
      fctx.globalAlpha = 1;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frame, 0, 0);
  }

  /* ---------- dissolve ---------- */
  var dissolving = false;
  var dState = null;
  function startDissolve() {
    if (dissolving) return;
    dissolving = true;
    canvas.style.pointerEvents = 'none';
    rctx.setTransform(1, 0, 0, 1, 0, 0);
    rctx.clearRect(0, 0, rem.width, rem.height);
    rctx.drawImage(frame, 0, 0);
    var imgd;
    try { imgd = rctx.getImageData(0, 0, rem.width, rem.height); } catch (e) { imgd = null; }

    var BS = 12;
    var bc = Math.ceil(vw / BS), br = Math.ceil(vh / BS);
    var seeds = sparkles.map(function (s) { return { x: s.x, y: s.y, size: s.size }; });
    seeds.push({ x: vw / 2, y: vh / 2, size: eyeUnit(1.9) * 0.47 * 2.2 });
    var blocks = [];
    var maxD = Math.sqrt(vw * vw + vh * vh);
    for (var by = 0; by < br; by++) {
      for (var bx = 0; bx < bc; bx++) {
        var px = bx * BS + BS / 2, py = by * BS + BS / 2;
        var best = 1e9;
        for (var si2 = 0; si2 < seeds.length; si2++) {
          var sd = seeds[si2];
          var dist = Math.sqrt((px - sd.x) * (px - sd.x) + (py - sd.y) * (py - sd.y));
          var eff = Math.max(0, dist - 1.2 * sd.size) / (1 + sd.size / 30);
          if (eff < best) best = eff;
        }
        var delay = (0.72 * best / maxD + 0.15 * Math.random()) * D_DISSOLVE;
        /* cor media de 5 amostras */
        var colS = [0, 0, 0], lum = 0;
        if (imgd) {
          var pts = [[2, 2], [BS - 3, 2], [BS / 2, BS / 2], [2, BS - 3], [BS - 3, BS - 3]];
          for (var pi = 0; pi < 5; pi++) {
            var sx = Math.min(rem.width - 1, Math.round((bx * BS + pts[pi][0]) * dpr));
            var sy = Math.min(rem.height - 1, Math.round((by * BS + pts[pi][1]) * dpr));
            var o = (sy * rem.width + sx) * 4;
            colS[0] += imgd.data[o] / 5; colS[1] += imgd.data[o + 1] / 5; colS[2] += imgd.data[o + 2] / 5;
          }
          lum = (0.2126 * colS[0] + 0.7152 * colS[1] + 0.0722 * colS[2]) / 255;
        }
        blocks.push({ x: bx * BS, y: by * BS, delay: delay, color: [colS[0] | 0, colS[1] | 0, colS[2] | 0], lum: lum, gone: false });
      }
    }
    /* burst seeds: marca de tempo por sparkle */
    var bursts = sparkles.map(function (s) {
      var cx0 = vw / 2, cy0 = vh / 2;
      var dist = Math.sqrt((s.x - cx0) * (s.x - cx0) + (s.y - cy0) * (s.y - cy0));
      return { x: s.x, y: s.y, size: s.size, at: clamp(dist / maxD, 0, 1) * 0.8 * D_DISSOLVE, done: false };
    });
    dState = { blocks: blocks, particles: [], bursts: bursts, t0: -1, remGone: 0, total: blocks.length };
  }

  /* ---------- loop ---------- */
  var raf = 0, last = 0, clock = 0, started = false, firstFrame = false, finished = false;

  function cleanup() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointerdown', onSkip, true);
    window.removeEventListener('keydown', onSkip, true);
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    if (cover.parentNode) cover.parentNode.removeChild(cover);
    html.style.overflow = savedOverflow;
    markSeen();
    atlas = null; frame = null; rem = null; sparkles = [];
    try { document.dispatchEvent(new CustomEvent('eyeloader:done')); } catch (e) { /* ignore */ }
  }

  function loop(now) {
    if (finished) return;
    if (!started) { started = true; last = now; }
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt * SPEED;

    if (!dissolving) {
      if (clock >= T_DISSOLVE) {
        drawScene(T_DISSOLVE);
        if (!firstFrame) { firstFrame = true; if (cover.parentNode) cover.parentNode.removeChild(cover); }
        startDissolve();
      } else {
        drawScene(clock);
        if (!firstFrame) { firstFrame = true; if (cover.parentNode) cover.parentNode.removeChild(cover); }
      }
    } else {
      var done = drawDissolveLast(dt);
      if (done) { cleanup(); return; }
    }
    raf = requestAnimationFrame(loop);
  }

  /* controle separado do dissolve pra nao confundir o relogio */
  var dClock = 0;
  function drawDissolveLast(dt) {
    dClock += dt * SPEED;
    return drawDissolveFrame(dt * SPEED, dClock);
  }
  function drawDissolveFrame(dt, t) {
    /* igual drawDissolve mas com clock proprio */
    if (dState === null) return true;
    var BS = 12;
    for (var i = 0; i < dState.blocks.length; i++) {
      var b = dState.blocks[i];
      if (!b.gone && t >= b.delay) {
        b.gone = true;
        dState.remGone++;
        rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        rctx.clearRect(b.x, b.y, BS, BS);
        if (b.lum > 0.32) {
          var n = b.lum > 0.62 ? 4 : 1;
          for (var k = 0; k < n; k++) {
            dState.particles.push({
              x: b.x + (k % 2) * BS / 2, y: b.y + Math.floor(k / 2) * BS / 2,
              vx: (Math.random() - 0.5) * 280,
              vy: -60 - Math.random() * 220,
              size: n === 4 ? BS / 2 : BS,
              color: b.color, age: 0, life: 1
            });
          }
        }
      }
    }
    for (var bi2 = 0; bi2 < dState.bursts.length; bi2++) {
      var bu = dState.bursts[bi2];
      if (!bu.done && t >= bu.at) {
        bu.done = true;
        var nb = 6 + bu.size / 5;
        for (var j = 0; j < nb; j++) {
          dState.particles.push({
            x: bu.x, y: bu.y,
            vx: (Math.random() - 0.5) * 300,
            vy: -60 - Math.random() * 200,
            size: 2 + Math.random() * 3,
            color: Math.random() < 0.5 ? [255, 255, 255] : mix(Ac, Wc, 0.5),
            age: 0, life: 1, glow: true
          });
        }
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.drawImage(rem, 0, 0, rem.width, rem.height, 0, 0, vw, vh);
    if (t < D_DISSOLVE * 0.6) {
      for (var g = 0; g < 3; g++) {
        var gh = 6 + Math.random() * 26;
        var gy = Math.random() * (vh - gh);
        var shift = (10 + Math.random() * 40) * (Math.random() < 0.5 ? -1 : 1);
        try {
          ctx.drawImage(rem, 0, gy * dpr, rem.width, gh * dpr, shift, gy, vw, gh);
        } catch (e) { /* ignore */ }
      }
    }
    var alive = false;
    for (var p2 = 0; p2 < dState.particles.length; p2++) {
      var pt = dState.particles[p2];
      pt.age += dt;
      if (pt.age >= pt.life) continue;
      alive = true;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 900 * dt;
      var alpha = clamp(1 - pt.age / pt.life, 0, 1);
      ctx.globalAlpha = alpha;
      if (pt.glow) { ctx.shadowColor = css(pt.color); ctx.shadowBlur = 8; } else { ctx.shadowBlur = 0; }
      ctx.fillStyle = css(pt.color);
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    if (!html.classList.contains('eye-loaded') && t >= D_DISSOLVE * 0.25) {
      html.classList.add('eye-loaded');
    }
    if (t >= D_DISSOLVE && dState.remGone >= dState.total && !alive) return true;
    return t >= D_DISSOLVE + 1.5;
  }

  function onSkip() {
    if (!dissolving && started) {
      clock = T_DISSOLVE;
    }
  }
  function onResize() {
    if (dissolving) return;
    resize();
    buildAtlas();
    buildCells();
    buildSparkles();
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('pointerdown', onSkip, true);
  window.addEventListener('keydown', onSkip, true);

  function boot() {
    buildAtlas();
    raf = requestAnimationFrame(loop);
  }
  var fontsReady = false;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { fontsReady = true; });
  }
  var booted = false;
  function tryBoot() {
    if (booted) return;
    booted = true;
    boot();
  }
  var iv = setInterval(function () {
    if (fontsReady) { clearInterval(iv); tryBoot(); }
  }, 30);
  setTimeout(function () { clearInterval(iv); tryBoot(); }, 300);

  window.EyeLoader = {
    replay: function () {
      html.classList.remove('eye-loaded');
      html.classList.remove('eye-static');
      if (!finished) return;
      finished = false;
      dissolving = false;
      dState = null;
      dClock = 0;
      clock = 0;
      started = false;
      firstFrame = false;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:block;pointer-events:auto;background:transparent';
      (document.body || html).appendChild(canvas);
      ctx = canvas.getContext('2d');
      frame = document.createElement('canvas');
      fctx = frame.getContext('2d');
      rem = document.createElement('canvas');
      rctx = rem.getContext('2d');
      resize();
      buildCells();
      buildSparkles();
      html.style.overflow = 'hidden';
      window.addEventListener('resize', onResize);
      window.addEventListener('pointerdown', onSkip, true);
      window.addEventListener('keydown', onSkip, true);
      buildAtlas();
      raf = requestAnimationFrame(loop);
    },
    skip: function () { onSkip(); }
  };
})();
