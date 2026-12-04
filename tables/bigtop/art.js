/* Big Top: all the art for the table (canvas 2D, no image files). Defines one global, BigTopArt, the TABLE object
   described in the contract at the top of shared/shell.js. Every coordinate comes from the sim object (env.sim).
   A bright daytime circus: red and cream tent stripes fanning out from the top of the tent, a sawdust floor, bunting,
   stars, drums, a carousel, a cannon and a ring of fire. */
var BigTopArt = (function () {
  'use strict';
  var rnd = PinArt.rnd,
    mk = PinArt.mk,
    lum = PinArt.lum,
    tablePath = PinArt.tablePath,
    sample = PinArt.sample,
    arrow = PinArt.arrow,
    chevron = PinArt.chevron,
    mixCol = PinArt.mixCol,
    rrect = PinArt.rrect;
  var INK = '#2b1638';
  var FD = '"Bungee","Arial Black",sans-serif';
  var FB = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  var C = {
    red: '#e23b2e',
    redD: '#a02218',
    cream: '#fff3d6',
    creamD: '#e6cf9e',
    saw: '#f2c35b',
    sawD: '#d9a53c',
    sawL: '#f9dc8a',
    sky: '#58b7e8',
    skyD: '#2f86b8',
    teal: '#14a3a0',
    tealD: '#0d7a78',
    gold: '#ffd23f',
    goldD: '#d39a14',
    blue: '#2d5fd0',
    blueD: '#1d3f94',
    pink: '#ff6fa3',
    pinkD: '#c9406f',
    plumL: '#5b3a6e',
    skin: '#f6c9a0',
    orange: '#ff8a1f'
  };
  var ZR = 34,
    KX = 0.002,
    TAU = 6.2832;
  var ACT_NAMES = ['CANNON', 'BIG LANES', 'RINGMASTER', 'TRAPEZE', 'BALLOONS', 'JUGGLER'];
  var ACT_TAGS = ['CAN', 'BIG', 'RNG', 'TRP', 'BAL', 'JUG'];
  var BAL_COL = [
    [C.pink, C.pinkD],
    [C.sky, C.skyD],
    [C.gold, C.goldD]
  ];
  var PIN_COL = [C.pink, C.sky, C.gold];
  var PRIZE_WORDS = {
    points: ['PRIZE: BONUS POINTS', 'FROM THE PRIZE WHEEL'],
    saver: ['PRIZE: BALL SAVER', '12 SECONDS'],
    spotlight: ['PRIZE: SPOTLIGHT', 'ALL SCORES x2'],
    lock: ['PRIZE: JUGGLER LOCK', 'ONE BALL LOCKED FREE'],
    net: ['PRIZE: SAFETY NET', 'BOTH OUTLANES COVERED'],
    extra: ['PRIZE: EXTRA BALL LIT', 'THE JUGGLER COLLECTS IT']
  };
  var HOOP_NAMES = ['LEFT', 'MIDDLE', 'RIGHT'];
  // Hoop prizes: the short word printed on the table and on the display, and what the prize does
  var HP_WORD = { saver: 'SAVER', balloon: 'POP', lock: 'LOCK', spot: 'SPOT', net: 'NET' };
  var HP_SAYS = {
    saver: ['BALL SAVER', '10 SECONDS'],
    balloon: ['HOOP PRIZE: BALLOON', 'THE NEXT BALLOON POPS'],
    lock: ['HOOP PRIZE: LOCK', 'A BALL LOCKED AT THE JUGGLER'],
    spot: ['HOOP PRIZE: SPOTLIGHT', 'ALL SCORES x2'],
    net: ['HOOP PRIZE: SAFETY NET', 'RELIT']
  };
  // Tonight's Act: name, what it does (the banner, and the line on the display badge), badge colour
  var ACT_NAME = { lion: 'LION TAMER', drums: 'DRUM ROLL', wire: 'HIGH WIRE', fire: 'RING OF FIRE' };
  var ACT_DOES = {
    lion: 'BALLOONS GONE, RINGMASTER HITS x2',
    drums: 'DRUMS AND CAROUSEL PAY x5',
    wire: 'EVERY TRAPEZE RAMP IS A CATCH',
    fire: 'EVERY HOOP IS FLAMING'
  };
  var ACT_COL = { lion: C.orange, drums: C.red, wire: C.sky, fire: C.pink };
  var env = null,
    sim = null,
    ctx = null,
    LX = 0,
    LY = 0,
    shSpr = null,
    ballSpr = null,
    carSpr = null,
    netSpr = null,
    wire = null,
    ringK = 0,
    cannonA = -1.4,
    trailT = 0;
  var fl = {
    bumper: [0, 0],
    hoop: [0, 0, 0],
    top: [0, 0, 0],
    lane: [0, 0, 0, 0],
    net: [0, 0],
    letter: [0, 0, 0, 0, 0, 0],
    sling: [0, 0],
    back: [0, 0, 0],
    ringHit: 0,
    fire: 0,
    loaded: 0,
    bell: 0,
    wiz: 0,
    spot: 0,
    ramp: 0,
    lock: 0,
    extra: 0,
    carousel: 0,
    prize: 0,
    spin: 0,
    mult: 0
  };
  var fx = [];
  var pops = [];

  function calm() {
    return !!(env && env.calm);
  }
  function lift(x, y, z) {
    LX = x + (200 - x) * z * KX;
    LY = y - z;
  }
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function disc(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function ring(x, y, r, col, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  function poly(pts, fill, stroke, lw) {
    var i;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
  function pill(x, y, w, h, fill) {
    var r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arc(x + w - r, y + r, r, -1.5708, 1.5708);
    ctx.arc(x + r, y + r, r, 1.5708, 4.7124);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function star4(x, y, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  // five-pointed star with an ink outline
  function star5(g, x, y, ro, ri, fill, ink, lw, rot) {
    var i,
      a;
    g.beginPath();
    for (i = 0; i < 10; i++) {
      a = (i * Math.PI) / 5 - 1.5708 + (rot || 0);
      g.lineTo(x + Math.cos(a) * (i % 2 ? ri : ro), y + Math.sin(a) * (i % 2 ? ri : ro));
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (ink) {
      g.lineWidth = lw || 1.6;
      g.lineJoin = 'round';
      g.strokeStyle = ink;
      g.stroke();
    }
  }
  // spiky burst
  function burst(g, x, y, ro, ri, n, fill, rot, ink) {
    var i;
    g.beginPath();
    for (i = 0; i < n * 2; i++) {
      var a = (i * Math.PI) / n + rot,
        r = i % 2 ? ri : ro;
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (ink) {
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.strokeStyle = ink;
      g.stroke();
    }
  }
  function sprites() {
    if (shSpr) return;
    var c = mk(32, 32),
      g = c.getContext('2d'),
      gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(43,22,56,.7)');
    gr.addColorStop(0.6, 'rgba(43,22,56,.3)');
    gr.addColorStop(1, 'rgba(43,22,56,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    shSpr = c;
    c = mk(64, 64);
    g = c.getContext('2d');
    gr = g.createRadialGradient(23, 20, 2, 32, 32, 31);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.35, '#e9eef2');
    gr.addColorStop(0.78, '#9aa6b4');
    gr.addColorStop(1, '#3a3f58');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(32, 32, 30, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(21, 19, 6, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fill();
    g.fillStyle = 'rgba(255,111,163,.28)';
    g.beginPath();
    g.arc(40, 44, 8, 0, TAU);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(32, 32, 30, 0, TAU);
    g.stroke();
    ballSpr = c;
  }
  function shad(x, y, rx, ry, a) {
    ctx.globalAlpha = a;
    ctx.drawImage(shSpr, x - rx, y - ry, rx * 2, ry * 2);
    ctx.globalAlpha = 1;
  }
  // text with an ink outline, shrunk to fit maxW; family FD or FB
  function txt(g, s, x, y, size, fam, fill, ink, lw, align, maxW, weight) {
    var w;
    weight = weight || (fam === FB ? '700' : '400');
    g.font = weight + ' ' + size + 'px ' + fam;
    if (maxW) {
      w = g.measureText(s).width;
      if (w > maxW) {
        size = Math.max(4, (size * maxW) / w);
        g.font = weight + ' ' + size + 'px ' + fam;
      }
    }
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (ink && lw) {
      g.lineWidth = lw;
      g.strokeStyle = ink;
      g.strokeText(s, x, y);
    }
    g.fillStyle = fill;
    g.fillText(s, x, y);
    return size;
  }
  // letter-spaced small caps (canvas letterSpacing is not everywhere)
  function spaced(g, s, x, y, size, sp, fill, ink, lw) {
    var i,
      w = 0,
      ws = [];
    g.font = '700 ' + size + 'px ' + FB;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (i = 0; i < s.length; i++) {
      ws[i] = g.measureText(s.charAt(i)).width;
      w += ws[i] + sp;
    }
    w -= sp;
    var cx = x - w / 2;
    g.lineJoin = 'round';
    for (i = 0; i < s.length; i++) {
      if (ink && lw) {
        g.lineWidth = lw;
        g.strokeStyle = ink;
        g.strokeText(s.charAt(i), cx, y);
      }
      g.fillStyle = fill;
      g.fillText(s.charAt(i), cx, y);
      cx += ws[i] + sp;
    }
    return w;
  }
  // what the engine multiplies a score by (see rules.scoreX in the sim)
  function sxMul() {
    var s = sim.st;
    return s.mult * (s.wiz ? 3 : s.mb || s.spot > 0 ? 2 : 1);
  }
  function money(n) {
    return '+' + Math.round(n * sxMul());
  }

  /* ---------- raised rails: shadow, inked outline, dark side face, lit top, all in passes so joins stay clean ---------- */
  function rails(list, z, w, top, side) {
    var i,
      s,
      A = [];
    for (i = 0; i < list.length; i++) {
      s = list[i];
      lift(s.x1, s.y1, z);
      var ax = LX,
        ay = LY;
      lift(s.x2, s.y2, z);
      A.push([s.x1, s.y1, s.x2, s.y2, ax, ay, LX, LY]);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(43,22,56,.3)';
    ctx.lineWidth = w + 3;
    for (i = 0; i < A.length; i++) line(A[i][0] + 1.5, A[i][1] + 3, A[i][2] + 1.5, A[i][3] + 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 3.6;
    for (i = 0; i < A.length; i++) {
      line(A[i][0], A[i][1], A[i][2], A[i][3]);
      line(A[i][4], A[i][5], A[i][6], A[i][7]);
    }
    for (i = 0; i < A.length; i++) {
      ctx.beginPath();
      ctx.moveTo(A[i][0], A[i][1]);
      ctx.lineTo(A[i][2], A[i][3]);
      ctx.lineTo(A[i][6], A[i][7]);
      ctx.lineTo(A[i][4], A[i][5]);
      ctx.closePath();
      ctx.fillStyle = side;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.strokeStyle = side;
    ctx.lineWidth = w;
    for (i = 0; i < A.length; i++) line(A[i][0], A[i][1], A[i][2], A[i][3]);
    ctx.strokeStyle = top;
    for (i = 0; i < A.length; i++) line(A[i][4], A[i][5], A[i][6], A[i][7]);
    ctx.strokeStyle = 'rgba(255,243,214,.55)';
    ctx.lineWidth = 1;
    for (i = 0; i < A.length; i++) line(A[i][4], A[i][5] - w * 0.28, A[i][6], A[i][7] - w * 0.28);
  }
  // an upright block from a flat polygon: stacked copies for the side, lit top
  function extrude(pts, z, side, top, lw) {
    var j,
      n = Math.max(3, Math.round(z / 1.5)),
      q = [],
      k;
    for (j = 0; j <= n; j++) {
      q = [];
      for (k = 0; k < pts.length; k++) {
        lift(pts[k][0], pts[k][1], (z * j) / n);
        q.push([LX, LY]);
      }
      poly(q, j === 0 ? INK : side, j === 0 ? INK : null, lw || 3);
    }
    q = [];
    for (k = 0; k < pts.length; k++) {
      lift(pts[k][0], pts[k][1], z);
      q.push([LX, LY]);
    }
    poly(q, top, INK, lw || 2);
    return q;
  }
  function cyl(x, y, r, z, side, top, topInk) {
    var j,
      n = 4;
    disc(x, y, r + 2, INK);
    ctx.fillStyle = side;
    for (j = 0; j <= n; j++) {
      ctx.beginPath();
      ctx.arc(x, y - (z * j) / n, r, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y - z, r + 1, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    disc(x, y - z, r - 0.5, top);
  }
  // a tapered raised tube (flipper bat, cannon barrel): stacked hulls for the side, lit top
  function tube(g, px, py, tx, ty, r0, r1, z, side, top, hi, cap) {
    var th = Math.atan2(ty - py, tx - px),
      j,
      n = Math.max(2, Math.round(z / 1.4));
    function hull(oy, fill, stroke, lw) {
      g.beginPath();
      g.arc(px, py - oy, r0, th + 1.5708, th + 4.7124);
      g.arc(tx, ty - oy, r1, th - 1.5708, th + 1.5708);
      g.closePath();
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      }
      if (stroke) {
        g.lineWidth = lw;
        g.strokeStyle = stroke;
        g.lineJoin = 'round';
        g.stroke();
      }
    }
    g.globalAlpha = 0.3;
    g.save();
    g.translate(2, 5);
    hull(0, '#2b1638', null);
    g.restore();
    g.globalAlpha = 1;
    hull(0, INK, INK, 3.2);
    for (j = 1; j <= n; j++) hull((z * j) / n, j < n ? side : null, j < n ? INK : null, 0.6);
    hull(z, INK, INK, 2.6);
    g.save();
    g.beginPath();
    g.arc(px, py - z, r0 - 1.4, th + 1.5708, th + 4.7124);
    g.arc(tx, ty - z, r1 - 1.4, th - 1.5708, th + 1.5708);
    g.closePath();
    g.fillStyle = top;
    g.fill();
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1.4;
    line(
      px + Math.cos(th) * 3 + Math.sin(th) * r0 * 0.45,
      py - z - Math.cos(th) * r0 * 0.45,
      tx - Math.cos(th) * 4 + Math.sin(th) * r1 * 0.4,
      ty - z - Math.cos(th) * r1 * 0.4
    );
    if (hi) {
      g.strokeStyle = hi;
      g.lineWidth = 2.4;
      var d = Math.sqrt((tx - px) * (tx - px) + (ty - py) * (ty - py));
      for (j = 1; j <= 2; j++) {
        var fx0 = px + ((tx - px) * j) / 3.2,
          fy0 = py + ((ty - py) * j) / 3.2 - z;
        line(fx0 - Math.sin(th) * (r0 + 2), fy0 + Math.cos(th) * (r0 + 2), fx0 + Math.sin(th) * (r0 + 2), fy0 - Math.cos(th) * (r0 + 2));
      }
    }
    g.restore();
    if (cap) {
      disc(px, py - z, 4.6, INK);
      disc(px, py - z, 3.3, cap);
      disc(px - 0.6, py - z - 0.8, 1.2, C.cream);
    }
  }
  // printed label: small cream plate, dark letters
  function label(g, s, x, y, size) {
    g.font = '700 ' + size + 'px ' + FB;
    var w = g.measureText(s).width + s.length * 0.9 + 10,
      r = size * 0.62;
    g.globalAlpha = 0.92;
    pill(x - w / 2, y - size * 0.62, w, size * 1.24, C.cream);
    g.globalAlpha = 1;
    g.strokeStyle = INK;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x - w / 2 + r, y - r);
    g.arc(x + w / 2 - r, y, r, -1.5708, 1.5708);
    g.arc(x - w / 2 + r, y, r, 1.5708, 4.7124);
    g.closePath();
    g.stroke();
    spaced(g, s, x, y + 0.5, size, 0.9, C.redD);
  }
  // a tear-drop flame, base at (x,y), height h, width w
  function flame(g, x, y, w, h, fill) {
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w * 1.1, y - h * 0.5, x + w * 0.15, y - h);
    g.quadraticCurveTo(x + w * 1.1, y - h * 0.45, x + w, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  /* ---------- the surround: sign-painter blue with stars and bunting ---------- */
  function surround(g) {
    var i,
      x,
      y,
      a,
      R = 198,
      cols = [C.red, C.cream, C.gold, C.pink, C.sky, C.teal];
    g.fillStyle = C.blue;
    g.fillRect(-60, -110, 520, 880);
    g.fillStyle = 'rgba(20,16,90,.3)';
    g.beginPath();
    for (y = -100; y < 760; y += 7)
      for (x = -50 + ((y / 7) % 2 ? 3.5 : 0); x < 450; x += 7) {
        g.moveTo(x + 1.3, y);
        g.arc(x, y, 1.3, 0, TAU);
      }
    g.fill();
    for (i = 0; i < 46; i++) {
      x = -40 + rnd(i + 5) * 480;
      y = -90 + rnd(i + 6) * 840;
      star4(x, y, 3 + rnd(i + 7) * 5, i % 3 ? 'rgba(255,243,214,.85)' : 'rgba(255,210,63,.9)');
    }
    // a string of pennants round the arc, and straight down both sides
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(200, 190, R - 1, Math.PI, 0);
    g.stroke();
    var n = 30;
    for (i = 0; i < n; i++) {
      var a0 = Math.PI + (Math.PI * (i + 0.12)) / n,
        a1 = Math.PI + (Math.PI * (i + 0.88)) / n,
        am = (a0 + a1) / 2;
      poly(
        [
          [200 + Math.cos(a0) * (R - 1), 190 + Math.sin(a0) * (R - 1)],
          [200 + Math.cos(a1) * (R - 1), 190 + Math.sin(a1) * (R - 1)],
          [200 + Math.cos(am) * (R + 15), 190 + Math.sin(am) * (R + 15)]
        ],
        cols[i % cols.length],
        INK,
        1.4
      );
    }
    for (y = 196; y < 720; y += 22)
      for (i = 0; i < 2; i++) {
        var sx = i ? 391 : 9,
          dx = i ? 13 : -13;
        poly([[sx, y], [sx, y + 14], [sx + dx, y + 7]], cols[(y / 22 + i) % cols.length | 0], INK, 1.4);
      }
  }

  function floor(g) {
    var i,
      x,
      y,
      k,
      VY = 150,
      SW = 24;
    g.save();
    tablePath(g);
    g.clip();
    g.fillStyle = C.saw;
    g.fillRect(0, -60, 400, 800);
    // sawdust grain and a few scraps of confetti
    for (k = 0; k < 340; k++) {
      var px = rnd(k + 70) * 400,
        py = 120 + rnd(k + 71) * 620;
      g.fillStyle = k % 3 ? 'rgba(190,128,30,.4)' : 'rgba(255,243,180,.7)';
      g.fillRect(px, py, 1.6, 1.1);
    }
    var cc = [C.red, C.sky, C.pink, C.teal, C.blue];
    for (k = 0; k < 46; k++) {
      g.save();
      g.translate(24 + rnd(k + 400) * 340, 190 + rnd(k + 401) * 520);
      g.rotate(rnd(k + 402) * 3);
      g.fillStyle = cc[k % 5];
      g.globalAlpha = 0.45;
      g.fillRect(-2.2, -1.1, 4.4, 2.2);
      g.restore();
    }
    g.globalAlpha = 1;
    // the tent roof: red and cream stripes fanning out from the top
    g.save();
    g.beginPath();
    g.rect(-10, -60, 420, VY + 60);
    g.clip();
    for (i = 0; i < 36; i++) {
      var a0 = (i * Math.PI) / 36,
        a1 = ((i + 1) * Math.PI) / 36;
      g.beginPath();
      g.moveTo(200, -40);
      g.lineTo(200 + Math.cos(a0) * 520, -40 + Math.sin(a0) * 520);
      g.lineTo(200 + Math.cos(a1) * 520, -40 + Math.sin(a1) * 520);
      g.closePath();
      g.fillStyle = i % 2 ? C.cream : C.red;
      g.fill();
    }
    // fabric shading: a darker wash toward the valance, light near the peak
    var gr = g.createLinearGradient(0, -20, 0, VY);
    gr.addColorStop(0, 'rgba(255,255,255,.28)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(120,30,60,.22)');
    g.fillStyle = gr;
    g.fillRect(-10, -60, 420, VY + 60);
    g.restore();
    // valance: scalloped skirt of the roof, with a soft shadow on the sawdust
    for (i = -1; i < 18; i++) {
      x = i * SW;
      g.beginPath();
      g.moveTo(x + 2, VY - 8);
      g.lineTo(x + SW + 2, VY - 8);
      g.lineTo(x + SW + 2, VY + 3);
      g.arc(x + SW / 2 + 2, VY + 3, SW / 2, 0, Math.PI);
      g.closePath();
      g.fillStyle = 'rgba(90,30,60,.25)';
      g.fill();
    }
    for (i = -1; i < 18; i++) {
      x = i * SW;
      g.beginPath();
      g.moveTo(x, VY - 10);
      g.lineTo(x + SW, VY - 10);
      g.lineTo(x + SW, VY);
      g.arc(x + SW / 2, VY, SW / 2, 0, Math.PI);
      g.closePath();
      g.fillStyle = i % 2 ? C.cream : C.red;
      g.fill();
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.stroke();
      // a little pennant hanging from each point of the skirt
      var tx = x + SW;
      poly([[tx - 3.2, VY], [tx + 3.2, VY], [tx, VY + 9]], i % 2 ? C.gold : C.sky, INK, 1.2);
    }
    g.strokeStyle = C.gold;
    g.lineWidth = 2.4;
    line(-10, VY - 10, 410, VY - 10);
    g.strokeStyle = INK;
    g.lineWidth = 1;
    line(-10, VY - 11.5, 410, VY - 11.5);
    // halftone: dots swell toward the edges
    var cls = [[], [], []];
    for (y = 0; y < 722; y += 5.5)
      for (x = (y / 5.5) % 2 ? 2.75 : 0; x < 400; x += 5.5) {
        var e = Math.max(Math.abs(x - 200) / 200, Math.abs(y - 380) / 380);
        e = Math.max(0, (e - 0.45) / 0.55);
        if (e > 0.08) cls[e < 0.4 ? 0 : e < 0.7 ? 1 : 2].push([x, y]);
      }
    for (k = 0; k < 3; k++) {
      g.fillStyle = 'rgba(120,40,60,' + (0.14 + k * 0.05) + ')';
      g.beginPath();
      for (x = 0; x < cls[k].length; x++) {
        g.moveTo(cls[k][x][0] + 0.6 + k * 0.5, cls[k][x][1]);
        g.arc(cls[k][x][0], cls[k][x][1], 0.6 + k * 0.5, 0, TAU);
      }
      g.fill();
    }
    // wall shadows on the floor
    tablePath(g);
    g.strokeStyle = 'rgba(60,20,50,.09)';
    g.lineJoin = 'round';
    for (k = 0; k < 4; k++) {
      g.lineWidth = 8 + k * 7;
      g.stroke();
    }
    g.restore();
  }

  // the sawdust ring round the Ringmaster, with its striped curb
  function ringFloor(g) {
    var r = sim.ring,
      R = 44,
      k,
      n = 24;
    disc(r.x + 2, r.y + 5, R + 3, 'rgba(90,30,60,.28)');
    disc(r.x, r.y, R + 3.2, INK);
    for (k = 0; k < n; k++) {
      g.beginPath();
      g.arc(r.x, r.y, R - 1.5, (k * TAU) / n, ((k + 1) * TAU) / n + 0.02);
      g.strokeStyle = k % 2 ? C.cream : C.red;
      g.lineWidth = 6;
      g.stroke();
    }
    disc(r.x, r.y, R - 4.6, INK);
    disc(r.x, r.y, R - 5.8, '#e9b645');
    g.strokeStyle = 'rgba(160,100,20,.35)';
    g.lineWidth = 1;
    g.setLineDash([2, 3]);
    ring(r.x, r.y, R - 11, 'rgba(160,100,20,.35)', 1);
    ring(r.x, r.y, R - 18, 'rgba(160,100,20,.3)', 1);
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,243,200,.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(r.x, r.y, R - 7, 3.3, 4.6);
    g.stroke();
  }

  // printed stars and the show's name on the floor
  function floorArt(g) {
    var i;
    g.save();
    tablePath(g);
    g.clip();
    var st = [
      [92, 214, 7],
      [310, 218, 6],
      [58, 440, 6],
      [344, 436, 7],
      [150, 540, 6],
      [250, 548, 7],
      [200, 590, 5],
      [150, 368, 5],
      [236, 398, 5]
    ];
    for (i = 0; i < st.length; i++) star5(g, st[i][0], st[i][1], st[i][2], st[i][2] * 0.46, i % 2 ? 'rgba(255,243,214,.8)' : 'rgba(226,59,46,.5)', 'rgba(43,22,56,.5)', 1.2, i * 0.3);
    txt(g, 'BIG TOP', 180, 396, 17, FD, C.cream, INK, 4, 'center', 100);
    g.restore();
  }

  // Juggler lane: a harlequin mat, a hole, two posts for the Turnstile
  function jugFloor(g) {
    var j = sim.juggler,
      t = sim.turnstile,
      P = [[10, 372], [100, 372], [70, 262], [10, 244]],
      i;
    poly(P, C.tealD, INK, 2.4);
    g.save();
    poly(P, null, null);
    g.clip();
    g.strokeStyle = C.cream;
    g.globalAlpha = 0.75;
    g.lineWidth = 2;
    for (i = -300; i < 300; i += 18) {
      line(i, 240, i + 260, 500);
      line(i + 260, 240, i, 500);
    }
    g.globalAlpha = 1;
    g.fillStyle = C.pink;
    g.beginPath();
    for (i = 0; i < 6; i++) {
      var dx = 16 + i * 18,
        dy = 262 + (i % 2) * 18;
      g.moveTo(dx, dy - 5);
      g.lineTo(dx + 4, dy);
      g.lineTo(dx, dy + 5);
      g.lineTo(dx - 4, dy);
      g.closePath();
    }
    g.fill();
    g.restore();
    poly(P, null, INK, 2.4);
    // the hole
    disc(j.x, j.y + 2, j.r + 4, 'rgba(43,22,56,.3)');
    disc(j.x, j.y, j.r + 3, INK);
    ring(j.x, j.y, j.r + 0.6, C.gold, 2.6);
    disc(j.x, j.y, j.r - 1.8, INK);
    disc(j.x, j.y + 1.5, j.r - 4, '#120a1c');
    // posts for the turnstile
    cyl(t.x - t.w - 1, t.y, 4.4, 8, C.redD, C.cream);
    cyl(t.x + t.w + 1, t.y, 4.4, 8, C.redD, C.cream);
  }

  // Cannon scoop: blue platform, gold-rimmed hole, red wheels
  function scoopFloor(g) {
    var c = sim.cannon,
      P = [[252, 352], [262, 290], [312, 276], [324, 352]],
      x,
      y;
    poly(P, C.blueD, INK, 2.4);
    g.save();
    poly(P, null, null);
    g.clip();
    g.fillStyle = 'rgba(255,243,214,.5)';
    g.beginPath();
    for (y = 280; y < 356; y += 7)
      for (x = 250 + ((y / 7) % 2 ? 3.5 : 0); x < 330; x += 7) {
        g.moveTo(x + 1.2, y);
        g.arc(x, y, 1.2, 0, TAU);
      }
    g.fill();
    g.restore();
    poly(P, null, INK, 2.4);
    disc(c.x, c.y + 2, c.r + 5, 'rgba(43,22,56,.35)');
    disc(c.x, c.y, c.r + 4, INK);
    ring(c.x, c.y, c.r + 1, C.gold, 2.8);
    disc(c.x, c.y, c.r - 1.6, INK);
    disc(c.x, c.y + 1.5, c.r - 3.5, '#120a1c');
    cyl(c.x - 21, c.y + 10, 7, 5, C.redD, C.red);
    disc(c.x - 21, c.y + 5, 2.6, C.gold);
    cyl(c.x + 21, c.y + 10, 7, 5, C.redD, C.red);
    disc(c.x + 21, c.y + 5, 2.6, C.gold);
    chevron(g, 287, 344, -1.5708, 5, C.cream, INK);
    chevron(g, 287, 337, -1.5708, 4, C.cream, INK);
  }

  // Trapeze mouth: a striped apron, two striped poles and a swag of pennants
  function trapMouth(g) {
    var r = sim.ramp,
      A = [[r.ex0 - 2, r.ey + 18], [r.ex1 + 2, r.ey + 18], [r.path[0].x + 14, r.ey - 2], [r.path[0].x - 14, r.ey - 2]],
      y,
      i;
    poly(A, C.cream, INK, 2.4);
    g.save();
    poly(A, null, null);
    g.clip();
    for (y = r.ey - 2, i = 0; y < r.ey + 20; y += 5, i++) {
      g.fillStyle = i % 2 ? C.cream : C.red;
      g.fillRect(90, y, 90, 5);
    }
    g.restore();
    poly(A, null, INK, 2.4);
    chevron(g, r.path[0].x, r.ey + 9, -1.5708, 5, C.gold, INK);
    cyl(r.ex0 + 3, r.ey + 6, 5, 18, C.redD, C.cream);
    cyl(r.ex1 - 3, r.ey + 6, 5, 18, C.redD, C.cream);
    lift(r.ex0 + 3, r.ey + 6, 17);
    var ax = LX,
      ay = LY;
    lift(r.ex1 - 3, r.ey + 6, 17);
    var bx = LX,
      by = LY,
      mx = (ax + bx) / 2,
      my = (ay + by) / 2 + 9;
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(mx, my + 3, bx, by);
    g.stroke();
    g.strokeStyle = C.gold;
    g.lineWidth = 1.4;
    g.stroke();
    for (i = 1; i < 6; i++) {
      var t = i / 6,
        qx = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx,
        qy = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * (my + 3) + t * t * by;
      poly([[qx - 3.4, qy], [qx + 3.4, qy], [qx, qy + 8]], [C.pink, C.sky, C.gold][i % 3], INK, 1.2);
    }
  }

  function lampSocket(g, x, y, letter, rr) {
    rr = rr || 9.3;
    disc(x, y + 1.5, rr + 0.5, 'rgba(43,22,56,.3)');
    disc(x, y, rr, INK);
    disc(x, y, rr - 1.2, C.blueD);
    disc(x, y, rr - 2.4, INK);
    disc(x, y, rr - 3.3, '#4a2a5e');
    spaced(g, letter, x, y + 0.5, rr * 0.9, 0, 'rgba(255,243,214,.4)');
  }
  function lampPos(i) {
    return { x: 125 + i * 30, y: 466 - 16 * Math.sin((Math.PI * i) / 5) };
  }
  // the CIRCUS marquee: a blue band behind six lamps, a tag under each
  function marquee(g) {
    var i,
      p,
      t;
    function band(w, col) {
      g.beginPath();
      for (i = -3; i <= 28; i++) {
        t = i / 5.6 - 0.28;
        g.lineTo(125 + 150 * t, 466 - 16 * Math.sin(Math.PI * t));
      }
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.stroke();
    }
    band(30, 'rgba(90,30,60,.25)');
    band(28, INK);
    band(24.5, C.blue);
    band(20, C.blueD);
    for (i = 0; i < 6; i++) {
      p = lampPos(i);
      lampSocket(g, p.x, p.y, 'CIRCUS'.charAt(i), 10);
      g.font = '700 8px ' + FB;
      pill(p.x - 11.5, p.y + 14.5, 23, 11, INK);
      pill(p.x - 10.4, p.y + 15.6, 20.8, 8.8, C.cream);
      spaced(g, ACT_TAGS[i], p.x, p.y + 20.3, 8, 0.4, C.redD);
    }
  }

  function lanePanels(g) {
    var i,
      L = sim.topLanes,
      cx;
    for (i = 0; i < 3; i++) {
      cx = (L[i].x0 + L[i].x1) / 2;
      rrect(g, L[i].x0 + 3.5, 88, L[i].x1 - L[i].x0 - 7, 34, 6);
      g.fillStyle = C.blue;
      g.fill();
      g.lineWidth = 2.2;
      g.strokeStyle = INK;
      g.stroke();
      rrect(g, L[i].x0 + 6.5, 91, L[i].x1 - L[i].x0 - 13, 28, 4);
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(255,243,214,.6)';
      g.stroke();
      lampSocket(g, cx, L[i].y, 'BIG'.charAt(i), 12);
      chevron(g, cx, 94, 1.5708, 2.6, 'rgba(255,243,214,.8)', null);
    }
  }

  /* ---------- the shooter lane and the High Striker ---------- */
  function strikerY(c) {
    return 626 - c * 290;
  }
  function shooterLane(g) {
    var y,
      sd = sim.strikerDef;
    g.save();
    tablePath(g);
    g.clip();
    var gr = g.createLinearGradient(360, 0, 390, 0);
    gr.addColorStop(0, '#3a2150');
    gr.addColorStop(0.5, '#5b3a6e');
    gr.addColorStop(1, '#3a2150');
    g.fillStyle = gr;
    g.fillRect(361, 226, 29, 500);
    g.strokeStyle = 'rgba(255,243,214,.12)';
    g.lineWidth = 1.2;
    for (y = 240; y < 720; y += 14) line(361, y, 390, y);
    g.restore();
    // the tower: a cream column with a dark slot, ticks, and the gold bell band
    var tx = 365,
      tw = 20,
      ty0 = 322,
      ty1 = 640,
      bt = strikerY(sd.hi),
      bb = strikerY(sd.lo);
    rrect(g, tx + 1.5, ty0 + 2.5, tw, ty1 - ty0, 5);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fill();
    rrect(g, tx, ty0, tw, ty1 - ty0, 5);
    g.fillStyle = C.cream;
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = INK;
    rrect(g, 372, ty0 + 12, 6, ty1 - ty0 - 22, 3);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.2;
    for (y = ty1 - 14; y > ty0 + 14; y -= 14.5) {
      line(tx + 2.5, y, 370, y);
      line(380, y, tx + tw - 2.5, y);
    }
    g.save();
    rrect(g, tx, ty0, tw, ty1 - ty0, 5);
    g.clip();
    g.fillStyle = C.gold;
    g.fillRect(tx, bt, tw, bb - bt);
    g.fillStyle = 'rgba(226,59,46,.8)';
    g.fillRect(tx, bt, tw, 3);
    g.fillRect(tx, bb - 3, tw, 3);
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 2;
    line(tx, bt, tx + tw, bt);
    line(tx, bb, tx + tw, bb);
    g.fillStyle = INK;
    rrect(g, 372, bt, 6, bb - bt, 3);
    g.fill();
    g.save();
    g.translate(367.4, (bt + bb) / 2);
    g.rotate(-1.5708);
    spaced(g, 'RING THE BELL', 0, 0, 7.5, 0.5, INK);
    g.restore();
    // the base plate
    rrect(g, 362, 630, 26, 24, 5);
    g.fillStyle = C.red;
    g.fill();
    g.lineWidth = 2.2;
    g.strokeStyle = INK;
    g.stroke();
    spaced(g, 'HIGH', 375, 638.5, 8.5, 0.5, C.cream, INK, 1.8);
    spaced(g, 'STRIKER', 375, 647.5, 8.5, 0.2, C.cream, INK, 1.8);
  }

  /* ---------- dead zones, the drain, slings, gates ---------- */
  function dead(g) {
    var k,
      x,
      y;
    g.save();
    tablePath(g);
    g.clip();
    var zones = [
      [[36, 579], [116, 638], [126, 656], [126, 730], [36, 730]],
      [[334, 579], [254, 638], [244, 656], [244, 730], [334, 730]]
    ];
    for (k = 0; k < 2; k++) {
      g.save();
      poly(zones[k], '#3a2150', null);
      g.clip();
      for (y = 560; y < 730; y += 13) {
        g.fillStyle = y % 26 === 0 ? '#4b2c66' : '#2f1a42';
        g.fillRect(0, y, 400, 7);
      }
      g.fillStyle = 'rgba(255,243,214,.2)';
      g.beginPath();
      for (y = 570; y < 730; y += 9)
        for (x = 30 + ((y / 9) % 2 ? 4.5 : 0); x < 340; x += 9) {
          g.moveTo(x + 1.1, y);
          g.arc(x, y, 1.1, 0, TAU);
        }
      g.fill();
      g.restore();
      poly(zones[k], null, INK, 2.4);
    }
    var gr = g.createLinearGradient(0, 648, 0, 720);
    gr.addColorStop(0, 'rgba(43,22,56,0)');
    gr.addColorStop(0.45, 'rgba(43,22,56,.55)');
    gr.addColorStop(1, 'rgba(25,10,36,.95)');
    g.fillStyle = gr;
    g.fillRect(124, 646, 122, 80);
    g.restore();
  }

  function slingFace(k, col, f) {
    var P = k ? [[310, 490], [265, 590]] : [[60, 490], [105, 590]];
    lift(P[0][0], P[0][1], 8);
    var ax = LX,
      ay = LY;
    lift(P[1][0], P[1][1], 8);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.4;
    line(ax, ay, LX, LY);
    ctx.strokeStyle = col;
    ctx.lineWidth = 5.4;
    line(ax, ay, LX, LY);
    ctx.strokeStyle = f ? C.cream : C.gold;
    ctx.lineWidth = 1.8;
    line(ax, ay - 1, LX, LY - 1);
    disc(ax, ay, 2.6, C.cream);
    disc(LX, LY, 2.6, C.cream);
  }
  function sling(g, k) {
    var m = k ? -1 : 1,
      cx = k ? 310 : 60,
      P = [
        [cx, 490],
        [cx, 560],
        [k ? 265 : 105, 590]
      ],
      q,
      i;
    var sh = [];
    P.forEach(function (p) {
      sh.push([p[0] + 2, p[1] + 4]);
    });
    poly(sh, 'rgba(43,22,56,.3)', null);
    q = extrude(P, 8, C.blueD, C.blue, 3);
    ctx.save();
    poly(q, null, null);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,243,214,.3)';
    ctx.lineWidth = 1.2;
    for (i = -80; i < 90; i += 9) line(cx + m * 2, 520 + i - 12, cx + m * 50, 580 + i - 12);
    ctx.restore();
    poly(q, null, INK, 2);
    star5(g, cx + m * 17, 538, 8, 3.6, C.gold, INK, 1.4, 0);
    slingFace(k, C.red, false);
  }

  function gate(s) {
    var mx = (s.x1 + s.x2) / 2,
      my = (s.y1 + s.y2) / 2,
      a,
      b;
    lift(s.x1, s.y1, 7);
    a = [LX, LY];
    lift(s.x2, s.y2, 7);
    b = [LX, LY];
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(43,22,56,.3)';
    ctx.lineWidth = 3;
    line(s.x1 + 1, s.y1 + 3, s.x2 + 1, s.y2 + 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    line(s.x1, s.y1, a[0], a[1]);
    line(s.x2, s.y2, b[0], b[1]);
    ctx.lineWidth = 4;
    line(a[0], a[1], b[0], b[1]);
    ctx.strokeStyle = '#d6e3ef';
    ctx.lineWidth = 2;
    line(a[0], a[1], b[0], b[1]);
    disc(a[0], a[1], 2.6, C.gold);
    disc(b[0], b[1], 2.6, C.gold);
    chevron(ctx, mx + s.nx * 10, my + s.ny * 10, Math.atan2(s.ny, s.nx), 4, C.cream, INK);
  }

  /* ---------- printed labels ---------- */
  function labels(g) {
    var r = sim.ramp,
      i;
    label(g, 'TRAPEZE', (r.ex0 + r.ex1) / 2, r.ey + 34, 10);
    arrow(g, (r.ex0 + r.ex1) / 2, r.ey + 58, -1.5708, 20, 7, C.pink, INK);
    label(g, 'JUGGLER', 70, 398, 10);
    arrow(g, 55, 414, -1.5708, 20, 7, C.teal, INK);
    label(g, 'CANNON', 287, 368, 10);
    label(g, 'BALLOONS', 200, 350, 9);
    label(g, 'MIDWAY', 200, 134, 9);
    for (i = 0; i < 2; i++) {
      var px = i ? 322 : 48;
      disc(px, 542, 5.4, INK);
      disc(px, 542, 4, '#4a2a5e');
    }
    // net posts
    for (i = 0; i < 2; i++) {
      var nx0 = i ? 337 : 12,
        nx1 = i ? 358 : 33;
      cyl(nx0, 520, 2.6, 6, C.redD, C.gold);
      cyl(nx1, 520, 2.6, 6, C.redD, C.gold);
      cyl(nx0, 590, 2.6, 6, C.redD, C.gold);
      cyl(nx1, 590, 2.6, 6, C.redD, C.gold);
    }
  }

  function buildStatic(g) {
    sprites();
    ctx = g;
    var i,
      segs = sim.segs,
      s;
    g.save();
    surround(g);
    floor(g);
    ringFloor(g);
    floorArt(g);
    jugFloor(g);
    scoopFloor(g);
    trapMouth(g);
    shooterLane(g);
    dead(g);
    lanePanels(g);
    marquee(g);
    labels(g);
    var outer = [],
      guides = [],
      cannonW = [],
      bigW = [],
      gates = [];
    for (i = 0; i < segs.length; i++) {
      s = segs[i];
      if (s.oneWay) gates.push(s);
      else if (s.id === 'sling') continue;
      else if (s.id === 'scoop' || s.id === 'scoopCap') cannonW.push(s);
      else if (s.id === 'divider') bigW.push(s);
      else if (s.arc || (s.y2 - s.y1 > 400 && (s.x1 === 10 || s.x1 === 390)) || (s.x1 === 360 && s.x2 === 360)) outer.push(s);
      else if (s.y1 === 708 && s.y2 === 708) continue;
      else guides.push(s);
    }
    sling(g, 0);
    sling(g, 1);
    var gd = [];
    for (i = 0; i < guides.length; i++) {
      s = guides[i];
      if ((s.x1 === 60 && s.x2 === 60) || (s.x1 === 60 && s.x2 === 105) || (s.x1 === 310 && s.x2 === 310) || (s.x1 === 310 && s.x2 === 265)) continue;
      gd.push(s);
    }
    rails(bigW, 9, 4, C.gold, C.goldD);
    rails(gd, 10, 6, C.teal, C.tealD);
    rails(cannonW, 10, 6, C.red, C.redD);
    rails(outer, 11, 8, C.blue, C.blueD);
    for (i = 0; i < gates.length; i++) gate(gates[i]);
    // the plunger seat
    g.fillStyle = INK;
    g.fillRect(360, 706, 30, 14);
    g.fillStyle = '#5b3a6e';
    g.fillRect(362, 708, 26, 12);
    g.restore();
  }

  /* ---------- sprites that need the sim (carousel disc, safety net) ---------- */
  function buildSprites() {
    var cd = sim.carousel,
      S = 3,
      r = cd.r,
      sz = Math.ceil((r + 5) * 2),
      c = mk(sz * S, sz * S),
      g = c.getContext('2d'),
      i,
      a;
    g.scale(S, S);
    g.translate(sz / 2, sz / 2);
    ctx = g;
    disc(0, 0, r + 3.2, INK);
    disc(0, 0, r + 1.6, C.gold);
    disc(0, 0, r - 1.8, INK);
    for (i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r - 2.6, (i * TAU) / 12, ((i + 1) * TAU) / 12);
      g.closePath();
      g.fillStyle = i % 2 ? C.cream : C.red;
      g.fill();
      g.lineWidth = 0.9;
      g.strokeStyle = INK;
      g.stroke();
    }
    for (i = 0; i < 14; i++) {
      a = (i * TAU) / 14;
      disc(Math.cos(a) * (r - 0.1), Math.sin(a) * (r - 0.1), 1.25, i % 2 ? C.red : C.cream);
    }
    for (i = 0; i < 6; i++) {
      a = (i * TAU) / 6 + 0.26;
      star5(g, Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64, 5.4, 2.4, i % 2 ? C.sky : C.gold, INK, 0.9, a + 1.5708);
    }
    disc(0, 0, 6.4, INK);
    disc(0, 0, 5.2, C.gold);
    star5(g, 0, 0, 3.6, 1.6, C.red, INK, 0.7, 0);
    carSpr = c;
    // the Safety Net: a bright and a dim mesh, 22 x 66
    var nets = [];
    for (var k = 0; k < 2; k++) {
      c = mk(22 * S, 66 * S);
      g = c.getContext('2d');
      g.scale(S, S);
      ctx = g;
      g.beginPath();
      g.rect(0, 0, 22, 66);
      g.clip();
      if (k === 0) {
        g.fillStyle = 'rgba(255,243,214,.3)';
        g.fillRect(0, 0, 22, 66);
      }
      for (i = 0; i < 2; i++) {
        var pass = i;
        g.strokeStyle = k === 0 ? (pass ? C.cream : INK) : pass ? '#a18bb8' : 'rgba(43,22,56,.6)';
        g.lineWidth = k === 0 ? (pass ? 1.1 : 2.6) : pass ? 0.8 : 1.8;
        g.beginPath();
        for (a = -70; a < 90; a += 7) {
          g.moveTo(a, 0);
          g.lineTo(a + 70, 66);
          g.moveTo(a + 70, 0);
          g.lineTo(a, 66);
        }
        g.stroke();
      }
      g.strokeStyle = k === 0 ? C.gold : '#7d5fa0';
      g.lineWidth = 2;
      g.strokeRect(1, 1, 20, 64);
      nets.push(c);
    }
    netSpr = nets;
  }

  /* ---------- moving state and particles ---------- */
  function decay(dt) {
    var k,
      i,
      v;
    for (k in fl) {
      v = fl[k];
      if (v instanceof Array) {
        for (i = 0; i < v.length; i++) v[i] = Math.max(0, v[i] - dt * (k === 'back' ? 1.3 : k === 'lane' ? 1.8 : k === 'net' ? 2.4 : 3));
      } else fl[k] = Math.max(0, v - dt * (k === 'bell' ? 1.1 : k === 'wiz' ? 0.6 : k === 'prize' ? 0.7 : k === 'fire' ? 2.4 : 2.5));
    }
    for (i = fx.length - 1; i >= 0; i--) {
      var d = fx[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.k === 1) d.vy += 130 * dt;
      if (d.age >= d.life) fx.splice(i, 1);
    }
    for (i = pops.length - 1; i >= 0; i--) {
      pops[i].age += dt;
      if (pops[i].age >= 0.45) pops.splice(i, 1);
    }
  }
  function puff(x, y, n, col, spread, rise) {
    var i;
    if (calm()) return;
    for (i = 0; i < n && fx.length < 150; i++)
      fx.push({
        k: 0,
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.5,
        vx: (Math.random() - 0.5) * 24,
        vy: -(rise || 8) * (0.4 + Math.random()),
        age: 0,
        life: 0.6 + Math.random() * 0.6,
        r: 3 + Math.random() * 4,
        col: col,
        rot: 0
      });
  }
  var CONF = [C.red, C.gold, C.sky, C.pink, C.teal, C.cream];
  function confetti(x, y, n, spread, up) {
    var i;
    if (calm()) return;
    for (i = 0; i < n && fx.length < 150; i++)
      fx.push({
        k: 1,
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.4,
        vx: (Math.random() - 0.5) * 90,
        vy: -(up || 60) * (0.4 + Math.random()),
        age: 0,
        life: 0.8 + Math.random() * 0.7,
        r: 2 + Math.random() * 1.6,
        col: CONF[(Math.random() * CONF.length) | 0],
        rot: Math.random() * 6
      });
  }
  function drawFx() {
    var i,
      d,
      t;
    for (i = 0; i < fx.length; i++) {
      d = fx[i];
      t = d.age / d.life;
      if (d.k === 1) {
        ctx.globalAlpha = Math.min(1, (1 - t) * 1.6);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot + d.age * 7);
        ctx.fillStyle = d.col;
        ctx.fillRect(-d.r, -d.r * 0.5, d.r * 2, d.r);
        ctx.restore();
      } else {
        ctx.globalAlpha = (1 - t) * 0.65;
        disc(d.x, d.y, d.r * (0.8 + t * 1.6), d.col);
      }
    }
    ctx.globalAlpha = 1;
    // balloon pops: a spiky flash and a ring
    for (i = 0; i < pops.length; i++) {
      d = pops[i];
      t = d.age / 0.45;
      ctx.globalAlpha = 1 - t;
      burst(ctx, d.x, d.y, 10 + t * 20, 5 + t * 8, 9, d.col, t, INK);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- table-wide light effects ---------- */
  function drawOverlays(g, now) {
    var s = sim.st,
      cm = calm(),
      i;
    if (s.mode === 'juggling') {
      g.save();
      tablePath(g);
      g.fillStyle = 'rgba(45,95,208,' + (cm ? 0.12 : 0.09 + 0.04 * Math.sin(now / 240)) + ')';
      g.fill();
      g.restore();
    }
    if (s.mode === 'wizard') {
      g.save();
      tablePath(g);
      g.fillStyle = cm ? 'rgba(255,210,63,.16)' : Math.floor(now / 220) % 2 ? 'rgba(255,111,163,.16)' : 'rgba(255,210,63,.16)';
      g.fill();
      g.restore();
      if (!cm && Math.random() < 0.6) confetti(20 + Math.random() * 340, 40 + Math.random() * 120, 1, 6, -20);
    }
    if (s.spot > 0) {
      g.save();
      tablePath(g);
      g.clip();
      for (i = 0; i < 3; i++) {
        var ax = 70 + i * 130,
          sw = cm ? (i - 1) * 0.16 : Math.sin(now / 760 + i * 2.1) * 0.34,
          a0 = 1.5708 + sw - 0.13,
          a1 = 1.5708 + sw + 0.13;
        g.beginPath();
        g.moveTo(ax, -40);
        g.lineTo(ax + Math.cos(a0) * 900, -40 + Math.sin(a0) * 900);
        g.lineTo(ax + Math.cos(a1) * 900, -40 + Math.sin(a1) * 900);
        g.closePath();
        g.fillStyle = 'rgba(255,248,200,' + (0.2 + 0.08 * (fl.spot > 0 && !cm ? 1 : 0)) + ')';
        g.fill();
      }
      g.restore();
    }
  }

  /* ---------- lamps ---------- */
  function lampOn(g, x, y, rr, letter, col, f) {
    disc(x, y, rr + 4, 'rgba(255,210,63,.22)');
    disc(x, y, rr + 2, 'rgba(255,210,63,.3)');
    disc(x, y, rr, col);
    disc(x - rr * 0.3, y - rr * 0.34, rr * 0.28, 'rgba(255,255,255,.75)');
    spaced(g, letter, x, y + 0.7, rr * 1.05, 0, INK);
    if (f > 0.02 && !calm()) {
      ring(x, y, rr + 2 + (1 - f) * 9, C.cream, 2.2);
    }
  }
  function drawLamps(g, now) {
    var i,
      s = sim.st,
      cm = calm(),
      p,
      L = sim.topLanes,
      f;
    // the six CIRCUS lamps
    for (i = 0; i < 6; i++) {
      p = lampPos(i);
      var on = s.letters[i],
        ph = s.wizLit && !cm ? 0.5 + 0.5 * Math.sin(now / 150 + i * 1.1) : 0;
      if (on) {
        lampOn(g, p.x, p.y, 8.3 + ph * 1.2, 'CIRCUS'.charAt(i), s.wizLit && ph > 0.5 ? C.pink : C.gold, cm ? 0 : fl.letter[i]);
        pill(p.x - 10.4, p.y + 15.6, 20.8, 8.8, C.gold);
        spaced(g, ACT_TAGS[i], p.x, p.y + 20.3, 8, 0.4, INK);
      } else if (s.wizLit) {
        lampOn(g, p.x, p.y, 8.3, 'CIRCUS'.charAt(i), C.gold, 0);
      }
    }
    // the BIG lanes
    for (i = 0; i < 3; i++) {
      var cx = (L[i].x0 + L[i].x1) / 2;
      f = L[i].t > 0 ? L[i].t / 0.6 : 0;
      if (s.big[i]) lampOn(g, cx, L[i].y, 9.4, 'BIG'.charAt(i), C.gold, 0);
      if (f > 0.02 && !cm) {
        g.globalAlpha = f * 0.8;
        disc(cx, L[i].y, 11.6, C.cream);
        g.globalAlpha = 1;
        ring(cx, L[i].y, 12 + (1 - f) * 7, C.cream, 2);
      }
    }
    // inlane rollover lamps
    for (i = 0; i < 2; i++) {
      f = sim.lanes[i + 1].t > 0 ? sim.lanes[i + 1].t / 0.6 : 0;
      if (f > 0.02) {
        disc(i ? 322 : 48, 542, 4, C.gold);
        if (!cm) ring(i ? 322 : 48, 542, 6 + (1 - f) * 8, C.cream, 1.6);
      }
    }
    // extra ball lamp at the Juggler
    var ex = s.extraLit || fl.extra > 0.02,
      ep = s.extraLit && !cm ? 0.5 + 0.5 * Math.sin(now / 190) : 1;
    disc(76, 338, 9.4, INK);
    disc(76, 338, 7.8, ex ? C.gold : '#4a2a5e');
    if (ex) {
      star5(g, 76, 338, 6 + ep * 1.6, 2.8, C.cream, INK, 1, 0);
      if (!cm) ring(76, 338, 10 + (1 - ep) * 4, C.gold, 1.6);
    } else spaced(g, 'EB', 76, 338.5, 8, 0, 'rgba(255,243,214,.5)');
  }

  /* ---------- the Safety Nets and the High Striker ---------- */
  function drawNets(g, now) {
    var s = sim.st,
      n = sim.net,
      k,
      f,
      x0,
      yo;
    for (k = 0; k < 2; k++) {
      x0 = (k ? n.xr : n.xl) - 11;
      f = fl.net[k];
      yo = calm() ? 0 : -Math.sin(f * 3.14) * 6;
      g.save();
      g.translate(0, yo);
      g.drawImage(s.net ? netSpr[0] : netSpr[1], x0, n.y1 + 2, 22, 66);
      g.restore();
      var lf = sim.lanes[k ? 3 : 0].t > 0 ? sim.lanes[k ? 3 : 0].t / 0.6 : 0;
      if ((f > 0.02 || lf > 0.02) && !calm()) {
        g.globalAlpha = Math.max(f, lf) * 0.55;
        g.fillStyle = C.gold;
        g.fillRect(x0, n.y1 + 2 + yo, 22, 66);
        g.globalAlpha = 1;
      }
    }
  }
  function drawStriker(g, now) {
    var s = sim.st,
      sd = sim.strikerDef,
      c = env.charge ? env.charge() : 0,
      py = strikerY(c),
      inBand = c >= sd.lo && c <= sd.hi,
      cm = calm();
    if (s.skill) {
      g.strokeStyle = C.gold;
      g.globalAlpha = cm ? 0.9 : 0.5 + 0.4 * Math.sin(now / 160);
      g.lineWidth = 3;
      rrect(g, 363, 320, 24, 322, 6);
      g.stroke();
      g.globalAlpha = 1;
    }
    if (c > 0.01) {
      g.fillStyle = inBand ? C.gold : C.red;
      g.fillRect(373, py, 4, strikerY(0) - py);
    }
    // the puck
    rrect(g, 367, py - 5, 16, 11, 3);
    g.fillStyle = INK;
    g.fill();
    rrect(g, 368.5, py - 3.5, 13, 8, 2);
    g.fillStyle = inBand ? C.gold : C.pink;
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)';
    g.fillRect(370, py - 2.6, 9, 1.6);
    // the bell
    var sw = fl.bell > 0 && !cm ? Math.sin(now / 38) * 0.5 * fl.bell : 0;
    if (fl.bell > 0) {
      g.globalAlpha = fl.bell;
      burst(g, 375, 312, 20 + (1 - fl.bell) * 8, 10, 8, C.gold, now / 400, null);
      g.globalAlpha = 1;
    }
    g.save();
    g.translate(375, 304);
    g.rotate(sw);
    g.beginPath();
    g.moveTo(-8, 13);
    g.bezierCurveTo(-8, 7, -6.5, 0, 0, 0);
    g.bezierCurveTo(6.5, 0, 8, 7, 8, 13);
    g.closePath();
    g.fillStyle = fl.bell > 0.3 ? C.cream : C.gold;
    g.fill();
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.stroke();
    disc(0, 14.5, 2.8, INK);
    disc(0, 14.5, 1.6, C.goldD);
    g.fillStyle = INK;
    g.fillRect(-1.1, -3, 2.2, 4);
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 8, 4.4, 3.5, 4.5);
    g.stroke();
    g.restore();
  }

  /* ---------- the drums, the carousel, the balloons ---------- */
  function drawDrums(g, now) {
    var i,
      B = sim.bumpers,
      cm = calm();
    for (i = 0; i < B.length; i++) shad(B[i].x + 3, B[i].y + 8, B[i].r + 7, B[i].r * 0.62, 0.42);
    for (i = 0; i < B.length; i++) {
      var b = B[i],
        f = cm ? 0 : fl.bumper[i],
        z = 12 + f * 7,
        x = b.x,
        y = b.y,
        r = b.r,
        j;
      disc(x, y + 1, r + 3, INK);
      for (j = 0; j <= 4; j++) disc(x, y - (12 * j) / 4, r, j % 2 ? C.redD : '#b8281c');
      // lacing: a zig-zag of cream cord down the side
      g.strokeStyle = C.cream;
      g.lineWidth = 1.5;
      g.lineJoin = 'round';
      g.beginPath();
      for (j = 0; j <= 8; j++) {
        var qa = 0.5 + (j * (Math.PI - 1)) / 8;
        g.lineTo(x + Math.cos(qa) * (r - 0.5), y + Math.sin(qa) * (r - 0.5) * 0.45 - (j % 2 ? 1 : 8));
      }
      g.stroke();
      disc(x, y - z, r + 1.6, INK);
      disc(x, y - z, r - 0.4, f > 0.05 ? mixCol('#ffd23f', '#ffffff', Math.min(1, f)) : C.sky);
      ring(x, y - z, r - 2.4, f > 0.05 ? C.gold : C.skyD, 2.4);
      disc(x, y - z, r * 0.58, f > 0.05 ? '#fff6cf' : C.cream);
      star5(g, x, y - z, r * 0.42, r * 0.2, f > 0.05 ? C.red : C.gold, INK, 1.2, 0);
      disc(x - 4.5, y - z - 5, r * 0.18, 'rgba(255,255,255,.7)');
      if (f > 0.05) {
        g.globalAlpha = f;
        ring(x, y - z, r + 3 + (1 - f) * 14, C.gold, 3);
        g.globalAlpha = 1;
      }
    }
  }
  function drawCarousel(g, now) {
    var c = sim.carousel;
    g.save();
    g.translate(c.x, c.y);
    g.rotate(c.a);
    g.drawImage(carSpr, -(c.r + 5), -(c.r + 5), (c.r + 5) * 2, (c.r + 5) * 2);
    g.restore();
    if (c.av > sim.carDef.turn * 1.6 && !calm()) {
      g.globalAlpha = Math.min(0.7, (c.av / sim.carDef.turn - 1.6) * 0.25);
      ring(c.x, c.y, c.r + 5, C.cream, 2);
      g.globalAlpha = 1;
    }
  }
  function drawBalloons(g, now) {
    var i,
      B = sim.balloons,
      cm = calm(),
      b;
    for (i = 0; i < B.length; i++) {
      b = B[i];
      if (b.off) continue;
      var born = fl.back[i],
        sc = cm ? 1 : born > 0 ? Math.min(1.12, (1 - born) * 1.5) : 1,
        bob = cm ? 0 : Math.sin(now / 520 + i * 2.1) * 1.6,
        cx = b.x,
        cy = b.y - 13 + bob,
        col = BAL_COL[i];
      shad(b.x + 2, b.y + 5, 10 * sc, 5 * sc, 0.4);
      g.save();
      g.translate(cx, b.y + 4);
      g.scale(sc, sc);
      g.translate(-cx, -(b.y + 4));
      // weight and string
      disc(b.x, b.y + 4, 3.2, INK);
      disc(b.x, b.y + 4, 1.8, C.cream);
      g.strokeStyle = INK;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(b.x, b.y + 4);
      g.quadraticCurveTo(b.x + 5, b.y - 3, b.x + (cm ? 0 : Math.sin(now / 400 + i) * 2), cy + 12);
      g.stroke();
      // body: dark base, lighter face shifted up-left, ink outline, highlight
      g.beginPath();
      g.ellipse(cx, cy, 11, 12.6, 0, 0, TAU);
      g.fillStyle = col[1];
      g.fill();
      g.beginPath();
      g.ellipse(cx - 1.3, cy - 1.3, 9.2, 11, 0, 0, TAU);
      g.fillStyle = col[0];
      g.fill();
      g.beginPath();
      g.ellipse(cx, cy, 11, 12.6, 0, 0, TAU);
      g.lineWidth = 2.2;
      g.strokeStyle = INK;
      g.stroke();
      poly([[cx - 2.6, cy + 15.4], [cx + 2.6, cy + 15.4], [cx, cy + 11.6]], col[1], INK, 1.4);
      g.beginPath();
      g.ellipse(cx - 4.2, cy - 5.4, 2.6, 4, 0.5, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fill();
      g.restore();
    }
  }

  /* ---------- the Ringmaster ---------- */
  function drawHat(g, rot, dx, dy, sc) {
    g.save();
    g.translate(dx, dy);
    g.rotate(rot);
    g.scale(sc, sc);
    g.beginPath();
    g.ellipse(0, 0, 12.4, 4.4, 0, 0, TAU);
    g.fillStyle = '#3b2150';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    poly([[-7.6, -0.5], [-7, -16], [7, -16], [7.6, -0.5]], '#3b2150', INK, 2);
    g.beginPath();
    g.ellipse(0, -16, 7, 2.6, 0, 0, TAU);
    g.fillStyle = '#5b3a6e';
    g.fill();
    g.stroke();
    poly([[-7.5, -5], [7.5, -5], [7.7, -0.7], [-7.7, -0.7]], C.gold, INK, 1.2);
    star5(g, 0, -2.8, 2.6, 1.2, C.red, null, 0, 0);
    g.restore();
  }
  function drawRingmaster(g, now, dt) {
    var r = sim.ring,
      s = sim.st,
      cm = calm(),
      tgt = s.ringUp ? 1 : 0,
      cx = r.x,
      cy = r.y,
      k,
      i,
      stp = dt * 3.2;
    if (cm) ringK = tgt;
    else if (tgt > ringK) ringK = Math.min(tgt, ringK + stp);
    else ringK = Math.max(tgt, ringK - stp);
    k = ringK;
    // the trapdoor
    disc(cx, cy, 20.8, INK);
    if (k < 0.03) {
      disc(cx, cy, 19.2, C.blue);
      g.save();
      g.beginPath();
      g.arc(cx, cy, 19.2, 0, TAU);
      g.clip();
      g.strokeStyle = C.blueD;
      g.lineWidth = 1.4;
      for (i = -3; i <= 3; i++) line(cx + i * 6, cy - 20, cx + i * 6, cy + 20);
      g.restore();
      g.strokeStyle = INK;
      g.lineWidth = 1.8;
      line(cx, cy - 19, cx, cy + 19);
      for (i = 0; i < 8; i++) disc(cx + Math.cos((i * TAU) / 8 + 0.4) * 16, cy + Math.sin((i * TAU) / 8 + 0.4) * 16, 1.4, C.gold);
      star5(g, cx, cy, 9.5, 4.2, C.gold, INK, 1.6, 0);
    } else {
      disc(cx, cy, 19.2, '#120a1c');
      for (i = -1; i <= 1; i += 2) {
        g.save();
        g.translate(cx + i * 19, cy);
        g.scale(Math.max(0.1, 1 - k), 1);
        g.beginPath();
        g.arc(-i * 19, 0, 19, i > 0 ? -1.5708 : 1.5708, i > 0 ? 1.5708 : 4.7124);
        g.closePath();
        g.fillStyle = C.blue;
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = INK;
        g.stroke();
        g.restore();
      }
    }
    if (fl.ringHit > 0.02 && !cm) {
      g.globalAlpha = fl.ringHit;
      ring(cx, cy, 24 + (1 - fl.ringHit) * 12, C.gold, 3.4);
      g.globalAlpha = 1;
    }
    if (k < 0.04) return;
    // the figure, rising from the floor
    var hits = s.ringHits,
      wob = cm ? 0 : Math.sin(now / 36) * 3 * fl.ringHit;
    shad(cx + 3, cy + 8, 20 * k, 8 * k, 0.4);
    g.save();
    g.translate(cx + wob, cy + 6);
    g.scale(k, k);
    // coat
    cyl(0, 0, 13, 15, C.redD, C.red);
    poly([[-5.5, -13.5], [5.5, -13.5], [0, -4]], C.cream, INK, 1.4);
    disc(0, -9, 1.5, C.gold);
    disc(0, -5.6, 1.5, C.gold);
    // arms with white gloves, waving a little
    var wv = cm ? 0 : Math.sin(now / 240) * 2;
    cyl(-15.5, -4, 4.2, 9, C.redD, C.red);
    disc(-15.5, -14 + wv, 3.8, INK);
    disc(-15.5, -14 + wv, 2.8, C.cream);
    cyl(15.5, -4, 4.2, 9, C.redD, C.red);
    disc(15.5, -14 - wv, 3.8, INK);
    disc(15.5, -14 - wv, 2.8, C.cream);
    // bow tie and head
    poly([[-5, -16.5], [0, -14.8], [-5, -13]], C.pink, INK, 1.2);
    poly([[5, -16.5], [0, -14.8], [5, -13]], C.pink, INK, 1.2);
    disc(0, -25, 10.2, INK);
    disc(0, -25, 8.8, C.skin);
    disc(-5.4, -23.4, 2.2, 'rgba(255,111,163,.65)');
    disc(5.4, -23.4, 2.2, 'rgba(255,111,163,.65)');
    disc(-3.1, -26.4, 1.3, INK);
    disc(3.1, -26.4, 1.3, INK);
    disc(0, -23.4, 2, C.pink);
    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -21.2);
    g.quadraticCurveTo(-5, -20.6, -8, -23.4);
    g.moveTo(0, -21.2);
    g.quadraticCurveTo(5, -20.6, 8, -23.4);
    g.stroke();
    if (hits === 0) drawHat(g, 0, 0, -31, 1);
    else if (hits === 1) drawHat(g, 0.5, 4, -30, 1);
    else {
      // the hat has been knocked off; a few tufts of hair stand up
      g.strokeStyle = INK;
      g.lineWidth = 4.2;
      g.beginPath();
      g.moveTo(-5, -32.5);
      g.lineTo(-6.5, -39);
      g.moveTo(0, -33.4);
      g.lineTo(0.5, -41);
      g.moveTo(5, -32.5);
      g.lineTo(7, -39);
      g.stroke();
      g.strokeStyle = C.orange;
      g.lineWidth = 2.2;
      g.stroke();
      drawHat(g, 1.3, 20, 6, 0.8);
    }
    // hits so far, as lamps over his head
    var need = sim.ringDef.need;
    for (i = 0; i < need; i++) {
      var px = (i - (need - 1) / 2) * 11;
      disc(px, -52, 4.6, INK);
      disc(px, -52, 3.3, i < hits ? C.gold : '#4a2a5e');
    }
    g.restore();
  }

  /* ---------- the Cannon, the Hoops, the flames ---------- */
  function hoopAt(pos) {
    var H = sim.hoops,
      i0 = pos >= 2 ? 1 : Math.floor(pos),
      f = pos - i0;
    return { x: H[i0].x + (H[i0 + 1].x - H[i0].x) * f, y: H[i0].y + (H[i0 + 1].y - H[i0].y) * f };
  }
  function drawCannon(g, now, dt) {
    var s = sim.st,
      cn = sim.cannon,
      loaded = !!s.cannon,
      tg = loaded ? hoopAt(s.cannon.pos) : sim.hoops[s.flame],
      ang = Math.atan2(tg.y - cn.y, tg.x - cn.x),
      cm = calm();
    if (loaded || cm) cannonA = ang;
    else cannonA += (ang - cannonA) * Math.min(1, dt * 6);
    var len = 34 - fl.fire * 9,
      ex = cn.x + Math.cos(cannonA) * len,
      ey = cn.y + Math.sin(cannonA) * len;
    if (loaded) {
      // aim line and a ring round the hole
      g.save();
      g.strokeStyle = 'rgba(255,243,214,.9)';
      g.lineWidth = 1.8;
      g.setLineDash([4, 5]);
      g.lineDashOffset = cm ? 0 : -now / 50;
      g.beginPath();
      g.moveTo(ex, ey - 9);
      g.lineTo(tg.x, tg.y);
      g.stroke();
      g.restore();
      ring(cn.x, cn.y - 5, 23 + (cm ? 0 : 2 * Math.sin(now / 90)), C.gold, 3);
    }
    tube(g, cn.x, cn.y, ex, ey, 10, 7.4, 9, C.blueD, C.blue, C.gold, C.gold);
    // muzzle ring
    if (fl.fire > 0.02 && !cm) {
      g.globalAlpha = Math.min(1, fl.fire * 1.5);
      burst(g, ex + Math.cos(cannonA) * 6, ey - 9 + Math.sin(cannonA) * 6, 10 + fl.fire * 16, 5, 8, C.gold, now / 90, INK);
      star4(ex + Math.cos(cannonA) * 6, ey - 9 + Math.sin(cannonA) * 6, 9 + fl.fire * 10, C.cream);
      g.globalAlpha = 1;
    }
  }
  // is Hoop i flaming right now (the flaming one, or all three in the Ring of Fire)
  function hoopFire(i) {
    return i === sim.st.flame || sim.st.tonight === 'fire';
  }
  // the word that stands for what a ball through Hoop i gives: FIRE, JACKPOT (Grand Finale) or the prize word
  function hoopWord(i) {
    var s = sim.st;
    if (hoopFire(i)) return 'FIRE';
    if (s.wiz) return 'JACKPOT';
    return HP_WORD[s.hoopPrize[i]] || '';
  }
  // a small picture of a Hoop prize, centred on x,y, about 9 units across
  function prizeIcon(g, kind, x, y) {
    g.save();
    g.translate(x, y);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (kind === 'saver') poly([[-4.2, -4], [4.2, -4], [4.2, 1], [0, 5], [-4.2, 1]], C.teal, INK, 1.3);
    else if (kind === 'balloon') {
      g.strokeStyle = INK;
      g.lineWidth = 1;
      line(0, 3.4, 0.8, 5.4);
      g.beginPath();
      g.ellipse(0, -0.8, 3.5, 4.2, 0, 0, TAU);
      g.fillStyle = C.pink;
      g.fill();
      g.lineWidth = 1.3;
      g.stroke();
    } else if (kind === 'lock') {
      g.strokeStyle = INK;
      g.lineWidth = 1.7;
      g.beginPath();
      g.arc(0, -1.2, 2.5, Math.PI, TAU);
      g.stroke();
      g.fillStyle = C.gold;
      g.fillRect(-3.6, -1, 7.2, 5.4);
      g.lineWidth = 1.2;
      g.strokeRect(-3.6, -1, 7.2, 5.4);
    } else if (kind === 'spot') star5(g, 0, 0.4, 5, 2.3, C.gold, INK, 1.2, 0);
    else if (kind === 'net') {
      g.strokeStyle = C.tealD;
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(0, -1.5, 4.4, 0, Math.PI);
      g.moveTo(-4.4, -1.5);
      g.lineTo(4.4, -1.5);
      g.moveTo(-2.2, -1.5);
      g.lineTo(-1.6, 2.8);
      g.moveTo(0, -1.5);
      g.lineTo(0, 2.9);
      g.moveTo(2.2, -1.5);
      g.lineTo(1.6, 2.8);
      g.stroke();
    }
    g.restore();
  }
  // icon plus word on a small cream plate (gold when the barrel points at it), centred on x,y
  function prizeChip(g, kind, x, y, hot) {
    var w = 42,
      h = 14;
    rrect(g, x - w / 2 - 1.3, y - h / 2 - 1.3, w + 2.6, h + 2.6, 5);
    g.fillStyle = INK;
    g.fill();
    rrect(g, x - w / 2, y - h / 2, w, h, 4);
    g.fillStyle = hot ? C.gold : C.cream;
    g.fill();
    prizeIcon(g, kind, x - w / 2 + 7, y);
    txt(g, HP_WORD[kind], x + 7, y + 0.6, 12.5, FB, INK, null, 0, 'center', w - 19, '700');
  }
  function drawHoops(g, now) {
    var H = sim.hoops,
      s = sim.st,
      cm = calm(),
      i,
      j,
      k,
      zc = 17,
      R = 12.5,
      h,
      cx,
      cy,
      fire,
      f;
    for (i = 0; i < 3; i++) {
      h = H[i];
      cx = h.x + (200 - h.x) * zc * KX;
      cy = h.y - zc;
      fire = hoopFire(i);
      shad(h.x + 3, h.y + 9, 15, 6, 0.4);
      g.lineCap = 'round';
      g.strokeStyle = INK;
      g.lineWidth = 5;
      line(h.x, h.y + 8, cx, cy + R);
      g.strokeStyle = C.cream;
      g.lineWidth = 2.6;
      line(h.x, h.y + 8, cx, cy + R);
      cyl(h.x, h.y + 8, 4.6, 3, C.redD, C.gold);
      // the ring: ink under, then gold and red segments
      ring(cx, cy, R, INK, 7);
      for (j = 0; j < 12; j++) {
        g.beginPath();
        g.arc(cx, cy, R, (j * TAU) / 12, ((j + 1) * TAU) / 12 + 0.03);
        g.strokeStyle = j % 2 ? C.red : C.gold;
        g.lineWidth = 4.2;
        g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(cx, cy, R - 1, 3.4, 4.5);
      g.stroke();
      if (fire) {
        disc(cx, cy, R - 2.2, 'rgba(255,138,31,' + (cm ? 0.34 : 0.28 + 0.08 * Math.sin(now / 80)) + ')');
        for (k = 0; k < 9; k++) {
          var a = -Math.PI + ((k + 0.5) * Math.PI) / 9,
            hh = cm ? 12 : 10 + 5 * Math.sin(now / 105 + k * 1.9 + i) + (k === 4 ? 3 : 0);
          g.save();
          g.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
          g.rotate(a + 1.5708);
          g.lineWidth = 1.4;
          g.strokeStyle = INK;
          flame(g, 0, 1, 4.3, hh, C.red);
          g.beginPath();
          g.moveTo(-4.3, 1);
          g.quadraticCurveTo(-4.7, 1 - hh * 0.5, 0.65, 1 - hh);
          g.quadraticCurveTo(4.7, 1 - hh * 0.45, 4.3, 1);
          g.stroke();
          flame(g, 0, 1, 3, hh * 0.72, C.orange);
          flame(g, 0, 1, 1.7, hh * 0.46, C.gold);
          g.restore();
        }
      }
      if (s.cannon && s.cannon.aim === i) {
        g.globalAlpha = cm ? 0.9 : 0.55 + 0.4 * Math.sin(now / 90);
        ring(cx, cy, R + 5.5, C.cream, 2.2);
        g.globalAlpha = 1;
      }
      // the prize this Hoop gives, as a labelled chip above it (none on a flaming Hoop or in the Grand Finale)
      if (!fire && !s.wiz && s.hoopPrize[i]) prizeChip(g, s.hoopPrize[i], cx + (i - 1) * 3, cy - R - 15, !!s.cannon && s.cannon.aim === i);
      // flown through for the Hat Trick: a small top hat on the ring
      if (s.hat[i]) {
        disc(cx + R * 0.85, cy + R * 0.85 + 1, 5.6, INK);
        disc(cx + R * 0.85, cy + R * 0.85 + 1, 4.4, C.cream);
        drawHat(g, 0, cx + R * 0.85, cy + R * 0.85 + 4, 0.5);
      }
      f = fl.hoop[i];
      if (f > 0.02) {
        g.globalAlpha = f;
        if (!cm) ring(cx, cy, R + 3 + (1 - f) * 16, C.cream, 3);
        star4(cx, cy, 8 + f * 12, C.gold);
        g.globalAlpha = 1;
      }
    }
  }

  /* ---------- the Juggler: pins, turnstile ---------- */
  function drawPin(g, x, y, rot, col, lit) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.lineJoin = 'round';
    g.lineWidth = 1.8;
    g.strokeStyle = lit ? INK : 'rgba(255,243,214,.55)';
    g.fillStyle = lit ? col : 'rgba(43,22,56,.55)';
    g.beginPath();
    g.ellipse(0, 1.8, 4.6, 6.6, 0, 0, TAU);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, -7.8, 3.1, 0, TAU);
    g.fill();
    g.stroke();
    if (lit) {
      g.strokeStyle = C.cream;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-4, 0);
      g.lineTo(4, 0);
      g.moveTo(-3.8, 4);
      g.lineTo(3.8, 4);
      g.stroke();
    }
    g.restore();
  }
  function drawJuggler(g, now) {
    var s = sim.st,
      cm = calm(),
      i,
      P = [[41, 289, -0.5], [55, 281, 0], [69, 289, 0.5]],
      jug = s.mode === 'juggling',
      lit;
    for (i = 0; i < 3; i++) {
      lit = jug || i < s.locks;
      var sp = lit && !cm ? now / (jug ? 170 : 420) + i * 2 : P[i][2],
        by = lit && !cm ? Math.sin(now / 300 + i * 2.1) * 2.4 : 0;
      drawPin(g, P[i][0], P[i][1] + by, sp, PIN_COL[i], lit);
    }
    if (fl.lock > 0.02) {
      g.globalAlpha = fl.lock;
      ring(sim.juggler.x, sim.juggler.y, 20 + (1 - fl.lock) * 14, C.gold, 3);
      g.globalAlpha = 1;
    }
    drawTurnstile(g);
  }
  function drawTurnstile(g) {
    var s = sim.turnstile,
      c = Math.cos(s.a),
      sn = Math.sin(s.a),
      L = 8,
      za = 9,
      y1 = s.y + L * c,
      y2 = s.y - L * c,
      z1 = za + L * sn,
      z2 = za - L * sn,
      ax,
      ay,
      bx,
      by;
    shad(s.x, s.y + 1, s.w + 3, 3 + L * Math.abs(c) * 0.8, 0.4);
    g.strokeStyle = INK;
    g.lineWidth = 3;
    lift(s.x - s.w, s.y, za);
    line(s.x - s.w, s.y, LX, LY);
    lift(s.x + s.w, s.y, za);
    line(s.x + s.w, s.y, LX, LY);
    g.strokeStyle = C.creamD;
    g.lineWidth = 1.4;
    lift(s.x - s.w, s.y, za);
    line(s.x - s.w, s.y, LX, LY);
    lift(s.x + s.w, s.y, za);
    line(s.x + s.w, s.y, LX, LY);
    lift(s.x - s.w, y1, z1);
    ax = LX;
    ay = LY;
    lift(s.x + s.w, y1, z1);
    bx = LX;
    by = LY;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    lift(s.x + s.w, y2, z2);
    g.lineTo(LX, LY);
    lift(s.x - s.w, y2, z2);
    g.lineTo(LX, LY);
    g.closePath();
    g.fillStyle = sn >= 0 ? C.red : C.cream;
    g.globalAlpha = 0.65 + 0.35 * Math.abs(c);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.stroke();
    // stripes across the paddle
    g.lineWidth = 2.6;
    var q;
    for (q = 1; q < 7; q += 2) {
      var xx = s.x - s.w + (q * 2 * s.w) / 7;
      g.strokeStyle = sn >= 0 ? C.cream : C.red;
      lift(xx, y1, z1);
      ax = LX;
      ay = LY;
      lift(xx, y2, z2);
      line(ax, ay, LX, LY);
    }
    lift(s.x - s.w, s.y, za);
    disc(LX, LY, 3.2, C.gold);
    ring(LX, LY, 3.2, INK, 1.2);
    lift(s.x + s.w, s.y, za);
    disc(LX, LY, 3.2, C.gold);
    ring(LX, LY, 3.2, INK, 1.2);
  }

  /* ---------- flippers, plunger, balls ---------- */
  function drawFlippers(g) {
    var i,
      F = sim.flippers;
    for (i = 0; i < F.length; i++) {
      var f = F[i],
        tp = sim.tip(f);
      tube(g, f.px, f.py, tp.x, tp.y, 7.4, 4.6, 6, C.redD, C.red, null, C.gold);
    }
  }
  function drawPlunger(g, now) {
    var c = env && env.charge ? env.charge() : 0,
      ty = 702 + c * 10,
      x = sim.lane.x,
      i,
      n = 6;
    g.save();
    g.beginPath();
    g.rect(361, 700, 29, 20);
    g.clip();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x, ty + 4);
    for (i = 0; i < n; i++) g.lineTo(x + (i % 2 ? -6 : 6), ty + 4 + ((721 - ty - 4) * (i + 1)) / (n + 1));
    g.lineTo(x, 721);
    g.strokeStyle = INK;
    g.lineWidth = 3.4;
    g.stroke();
    g.strokeStyle = '#d6dde8';
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = INK;
    g.fillRect(x - 12, ty - 1, 24, 8);
    g.fillStyle = c > 0.7 ? C.gold : C.red;
    g.fillRect(x - 10, ty, 20, 5);
    g.fillStyle = 'rgba(255,243,214,.6)';
    g.fillRect(x - 10, ty, 20, 1.4);
    g.restore();
  }
  function drawBall(b) {
    var held = !!b.hole,
      z = held ? (b.hole === sim.cannon ? 9 : 2) : b.h * ZR + 5,
      sc = held ? 0.9 : 1;
    if (b.h > 0.02) shad(b.x + 3 + b.h * 8, b.y + 4 + b.h * 15, 11 + b.h * 6, 7 + b.h * 4, 0.45 - 0.14 * b.h);
    else shad(b.x + 2, b.y + 3.5, 11, 8, 0.45);
    lift(b.x, b.y, z);
    ctx.drawImage(ballSpr, LX - 11.5 * sc, LY - 12.6 * sc, 23 * sc, 25.2 * sc);
  }
  // a cannonball in the air: bigger as it climbs, a shadow on the floor, a trail of smoke
  function drawFly(b, dt) {
    var f = b.fly,
      hp = sim.hoops[f.i],
      u = Math.min(1, f.t / sim.cannonDef.flight),
      gy = f.y0 + (hp.y - f.y0) * u,
      z = b.h * ZR + 8,
      sc = 1 + 0.5 * b.h;
    shad(b.x + 3, gy + 5, 9 + b.h * 6, 5 + b.h * 3, 0.5 - 0.2 * b.h);
    lift(b.x, b.y, z);
    if (!calm() && dt > 0) {
      puff(LX, LY + 4, 1, 'rgba(255,243,214,.85)', 4, 3);
      puff(LX, LY + 4, 1, 'rgba(255,138,31,.7)', 4, 3);
    }
    ctx.drawImage(ballSpr, LX - 11.5 * sc, LY - 12.6 * sc, 23 * sc, 25.2 * sc);
  }

  /* ---------- the Trapeze: a ramp, then a high wire with two swinging bars ---------- */
  function drawWire(g, now) {
    var r = sim.ramp,
      S = wire,
      n = S.length,
      i,
      P = [],
      cu = r.crest,
      hw = 9.5,
      pass,
      sh = [
        [16, 0.1],
        [10, 0.13]
      ];
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (i = 0; i < n; i++) g.lineTo(S[i].x + 2 + S[i].h * 9, S[i].y + 3 + S[i].h * 14);
      g.strokeStyle = 'rgba(60,20,70,' + sh[pass][1] + ')';
      g.lineWidth = sh[pass][0];
      g.stroke();
    }
    for (i = 0; i < n; i++) {
      lift(S[i].x, S[i].y, S[i].h * ZR);
      P.push({ x: LX, y: LY, u: S[i].u, h: S[i].h, gx: S[i].x, gy: S[i].y });
    }
    // striped poles holding the wire up
    for (i = 0; i < n; i += 7) {
      if (P[i].h < 0.45) continue;
      g.strokeStyle = INK;
      g.lineWidth = 4.6;
      line(P[i].gx, P[i].gy, P[i].x, P[i].y + 2);
      g.strokeStyle = C.red;
      g.lineWidth = 2.8;
      line(P[i].gx, P[i].gy, P[i].x, P[i].y + 2);
      g.strokeStyle = C.cream;
      g.lineWidth = 2.8;
      g.setLineDash([3, 4]);
      line(P[i].gx, P[i].gy, P[i].x, P[i].y + 2);
      g.setLineDash([]);
      disc(P[i].gx, P[i].gy, 3.6, INK);
      disc(P[i].gx, P[i].gy, 2.2, C.gold);
    }
    function nrm(k) {
      var a = P[Math.max(0, k - 1)],
        b = P[Math.min(n - 1, k + 1)],
        dx = b.x - a.x,
        dy = b.y - a.y,
        l = Math.sqrt(dx * dx + dy * dy) || 1;
      return [-dy / l, dx / l];
    }
    var m = 0;
    while (m < n - 1 && P[m].u <= cu + 0.001) m++;
    var Lp = [],
      Rp = [],
      N;
    for (i = 0; i < n; i++) {
      N = nrm(i);
      Lp.push([P[i].x + N[0] * hw, P[i].y + N[1] * hw]);
      Rp.push([P[i].x - N[0] * hw, P[i].y - N[1] * hw]);
    }
    // the climbing part: a striped board
    g.beginPath();
    for (i = 0; i <= m; i++) g.lineTo(Lp[i][0], Lp[i][1] + 4);
    for (i = m; i >= 0; i--) g.lineTo(Rp[i][0], Rp[i][1] + 4);
    g.closePath();
    g.fillStyle = '#4a2a5e';
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.stroke();
    for (i = 0; i < m; i++) {
      poly([Lp[i], Lp[i + 1], Rp[i + 1], Rp[i]], i % 2 ? C.cream : C.red, INK, 1.1);
    }
    // the wire part: two cables with gold rungs
    g.beginPath();
    for (i = m; i < n; i++) g.lineTo(P[i].x, P[i].y + 1);
    g.strokeStyle = 'rgba(43,22,56,.35)';
    g.lineWidth = 4;
    g.stroke();
    for (i = m; i < n; i += 2) {
      g.strokeStyle = INK;
      g.lineWidth = 3;
      line(Lp[i][0] * 0.8 + P[i].x * 0.2, Lp[i][1] * 0.8 + P[i].y * 0.2 + 2, Rp[i][0] * 0.8 + P[i].x * 0.2, Rp[i][1] * 0.8 + P[i].y * 0.2 + 2);
      g.strokeStyle = C.gold;
      g.lineWidth = 1.5;
      line(Lp[i][0] * 0.8 + P[i].x * 0.2, Lp[i][1] * 0.8 + P[i].y * 0.2 + 2, Rp[i][0] * 0.8 + P[i].x * 0.2, Rp[i][1] * 0.8 + P[i].y * 0.2 + 2);
    }
    function cable(A) {
      g.beginPath();
      for (i = m; i < n; i++) g.lineTo(A[i][0], A[i][1] - 1.5);
      g.strokeStyle = INK;
      g.lineWidth = 4.6;
      g.stroke();
      g.strokeStyle = C.cream;
      g.lineWidth = 2.6;
      g.stroke();
    }
    cable(Lp);
    cable(Rp);
    // two trapeze bars hanging near the top of the hairpin
    var bars = [5.35, 6.55],
      q,
      bi;
    for (q = 0; q < 2; q++) {
      bi = 0;
      for (i = 0; i < n; i++) if (Math.abs(P[i].u - bars[q]) < Math.abs(P[bi].u - bars[q])) bi = i;
      var bx0 = P[bi].x,
        by0 = P[bi].y,
        swx = calm() ? 0 : Math.sin(now / 640 + q * 1.9) * 3.4;
      g.lineCap = 'round';
      g.strokeStyle = INK;
      g.lineWidth = 3.4;
      line(bx0 - 7, by0, bx0 - 8 + swx, by0 + 17);
      line(bx0 + 7, by0, bx0 + 8 + swx, by0 + 17);
      g.strokeStyle = C.cream;
      g.lineWidth = 1.5;
      line(bx0 - 7, by0, bx0 - 8 + swx, by0 + 17);
      line(bx0 + 7, by0, bx0 + 8 + swx, by0 + 17);
      g.strokeStyle = INK;
      g.lineWidth = 5.2;
      line(bx0 - 10 + swx, by0 + 17, bx0 + 10 + swx, by0 + 17);
      g.strokeStyle = C.gold;
      g.lineWidth = 3;
      line(bx0 - 10 + swx, by0 + 17, bx0 + 10 + swx, by0 + 17);
      disc(bx0 - 10 + swx, by0 + 17, 2.4, C.pink);
      disc(bx0 + 10 + swx, by0 + 17, 2.4, C.pink);
    }
    var rid = false;
    for (i = 0; i < sim.balls.length; i++) if (sim.balls[i].rp === 0) rid = true;
    if ((rid || fl.ramp > 0.05) && !calm()) {
      g.globalAlpha = 0.3 + 0.15 * Math.sin(now / 120);
      g.beginPath();
      for (i = 0; i < n; i++) g.lineTo(P[i].x, P[i].y);
      g.strokeStyle = C.gold;
      g.lineWidth = 2;
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  /* ---------- tags and cues drawn on the table ---------- */
  function drawTags(g, now) {
    var s = sim.st,
      cm = calm(),
      w,
      al,
      t,
      cc;
    if (s.save > 0) {
      w = 78;
      al = cm ? 1 : 0.8 + 0.2 * Math.sin(now / 200);
      g.globalAlpha = al;
      pill(185 - w / 2, 702, w, 15, INK);
      pill(185 - w / 2 + 1.5, 703.5, w - 3, 12, C.teal);
      txt(g, 'BALL SAVER', 185, 710, 11, FB, C.cream, INK, 0, 'center', w - 8, '700');
      g.globalAlpha = 1;
    }
    var tg = null,
      col = C.gold,
      tc = INK;
    if (s.wiz) {
      tg = 'GRAND FINALE x3 ' + Math.ceil(Math.max(0, s.wiz.t)) + 's';
      col = C.pink;
    } else if (s.mode === 'juggling') {
      tg = 'JUGGLING ACT x2';
      col = C.sky;
    } else if (s.spot > 0) {
      tg = 'SPOTLIGHT x2 ' + Math.ceil(s.spot) + 's';
    }
    if (tg) {
      w = 112;
      pill(185 - w / 2 - 1.5, 599.5, w + 3, 19, INK);
      pill(185 - w / 2, 601, w, 16, col);
      txt(g, tg, 185, 609, 12, FB, tc, null, 0, 'center', w - 10, '700');
    }
    if (s.cannon) {
      var fr = Math.max(0, 1 - s.cannon.t / sim.cannonDef.aim),
        on = cm || Math.floor(now / 170) % 2 === 0;
      pill(278 - 52, 381, 104, 20, INK);
      pill(278 - 50.5, 382.5, 101, 17, on ? C.red : C.gold);
      txt(g, 'PRESS TO FIRE', 278, 391.2, 12, FD, on ? C.cream : INK, null, 0, 'center', 94);
      g.fillStyle = INK;
      g.fillRect(228, 404, 100, 5);
      g.fillStyle = C.gold;
      g.fillRect(229, 405, 98 * fr, 3);
    } else if (s.wizLit && !s.wiz) {
      cc = cm ? 0 : Math.sin(now / 140) * 3;
      arrow(g, 280, 400 + cc, -1.5708, 20, 8, C.pink, INK);
      pill(280 - 36, 410, 72, 15, INK);
      pill(280 - 34.6, 411.4, 69.2, 12.2, C.pink);
      txt(g, 'FINALE', 280, 417.6, 11, FD, INK, null, 0, 'center', 60);
    }
  }

  // a small gold "x5" style tag with an ink edge, centred on x,y
  function cueTag(g, s, x, y, w) {
    pill(x - w / 2 - 1.5, y - 8.5, w + 3, 17, INK);
    pill(x - w / 2, y - 7, w, 14, C.gold);
    txt(g, s, x, y + 0.6, 12, FD, INK, null, 0, 'center', w - 6);
  }
  // Tonight's Act, on the table: cheap strokes and tags only (no glow filters, no gradients)
  function drawActCues(g, now) {
    var s = sim.st,
      cm = calm(),
      k = s.tonight,
      pu = cm ? 1 : 0.65 + 0.35 * Math.sin(now / 140),
      i,
      B,
      c;
    if (!k) return;
    if (k === 'drums') {
      B = sim.bumpers;
      g.globalAlpha = pu;
      for (i = 0; i < B.length; i++) {
        ring(B[i].x, B[i].y - 12, B[i].r + 6, C.gold, 3);
        cueTag(g, 'x' + sim.actDef.drums, B[i].x, B[i].y - 40, 30);
      }
      c = sim.carousel;
      ring(c.x, c.y, c.r + 7, C.gold, 3);
      cueTag(g, 'x' + sim.actDef.drums, c.x, c.y - c.r - 12, 30);
      g.globalAlpha = 1;
    } else if (k === 'wire') {
      var S = wire,
        n = S.length;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      for (i = 0; i < n; i++) {
        lift(S[i].x, S[i].y, S[i].h * ZR);
        g.lineTo(LX, LY);
      }
      g.strokeStyle = 'rgba(255,210,63,' + (0.55 + 0.35 * pu) + ')';
      g.lineWidth = 3;
      g.stroke();
      cueTag(g, 'CATCH', 146, 288, 50);
    } else if (k === 'lion') {
      if (s.ringUp) cueTag(g, 'HITS x2', sim.ring.x, sim.ring.y + 34, 56);
    }
  }

  function draw(g, now, dt) {
    ctx = g;
    sprites();
    var s = sim.st,
      i,
      b;
    dt = dt || 0;
    decay(dt);
    drawOverlays(g, now);
    // faint "lit" colour on the sling faces
    for (i = 0; i < 2; i++) if (fl.sling[i] > 0.02) slingFace(i, C.gold, true);
    drawLamps(g, now);
    drawNets(g, now);
    drawStriker(g, now);
    drawCarousel(g, now);
    drawHoops(g, now);
    drawDrums(g, now);
    drawRingmaster(g, now, dt);
    drawBalloons(g, now);
    drawJuggler(g, now);
    drawCannon(g, now, dt);
    drawFlippers(g);
    drawPlunger(g, now);
    drawTags(g, now);
    for (i = 0; i < sim.balls.length; i++) {
      b = sim.balls[i];
      if (b.rp !== 0 && !b.fly) drawBall(b);
    }
    drawWire(g, now);
    drawActCues(g, now);
    for (i = 0; i < sim.balls.length; i++) {
      b = sim.balls[i];
      if (b.rp === 0 && !b.fly) drawBall(b);
    }
    for (i = 0; i < sim.balls.length; i++) {
      b = sim.balls[i];
      if (b.fly) drawFly(b, dt);
    }
    drawFx();
  }

  /* ---------- the backglass strip ---------- */
  function bunting(g, x0, x1, y, sag, n, sz) {
    var i,
      t,
      px,
      py,
      cols = [C.red, C.gold, C.sky, C.pink, C.teal, C.cream];
    g.strokeStyle = INK;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x0, y);
    g.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y);
    g.stroke();
    for (i = 0; i < n; i++) {
      t = (i + 0.5) / n;
      px = x0 + (x1 - x0) * t;
      py = y + sag * 2 * t * (1 - t) * 2;
      poly([[px - sz * 0.6, py], [px + sz * 0.6, py], [px, py + sz * 1.2]], cols[i % cols.length], INK, 1.1);
    }
  }
  function backdrop(g, w, h, now) {
    var i,
      x,
      y,
      ax = w * 0.5,
      ay = -h * 0.9;
    g.fillStyle = C.cream;
    g.fillRect(0, 0, w, h);
    for (i = 0; i < 44; i++) {
      var a0 = (i * Math.PI) / 44,
        a1 = ((i + 1) * Math.PI) / 44;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(ax + Math.cos(a0) * 700, ay + Math.sin(a0) * 700);
      g.lineTo(ax + Math.cos(a1) * 700, ay + Math.sin(a1) * 700);
      g.closePath();
      g.fillStyle = i % 2 ? C.cream : C.red;
      g.fill();
    }
    g.fillStyle = 'rgba(120,40,60,.13)';
    g.beginPath();
    for (y = 3; y < h; y += 5)
      for (x = (y / 5) % 2 ? 4 : 1.5; x < w; x += 5) {
        g.moveTo(x + 1, y);
        g.arc(x, y, 1, 0, TAU);
      }
    g.fill();
    bunting(g, -4, w + 4, 2, 5, Math.round(w / 15), 7);
  }
  function lettersPanel(g, x, y, w, h, now) {
    var s = sim.st,
      cm = calm(),
      i,
      rr = Math.min(10.5, (w - 14) / 12.6),
      step = (w - 2 * rr - 10) / 5;
    g.save();
    rrect(g, x + 2, y + 3, w - 4, h - 6, 7);
    g.fillStyle = 'rgba(43,22,56,.86)';
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.stroke();
    g.strokeStyle = 'rgba(255,243,214,.35)';
    g.lineWidth = 1;
    rrect(g, x + 5.5, y + 6.5, w - 11, h - 13, 4.5);
    g.stroke();
    for (i = 0; i < 6; i++) {
      var lx = x + 5 + rr + 2.5 + i * step,
        ly = y + h * 0.4,
        on = s.letters[i],
        pu = s.wizLit && !cm ? 0.5 + 0.5 * Math.sin(now / 150 + i * 1.1) : 0;
      disc(lx, ly, rr + 1.6, INK);
      if (on || s.wizLit) {
        disc(lx, ly, rr + 3.5, 'rgba(255,210,63,.25)');
        disc(lx, ly, rr + pu * 1.3, s.wizLit && pu > 0.5 ? C.pink : C.gold);
        disc(lx - rr * 0.3, ly - rr * 0.34, rr * 0.26, 'rgba(255,255,255,.75)');
        txt(g, 'CIRCUS'.charAt(i), lx, ly + 0.8, rr * 1.3, FD, INK, null, 0, 'center');
      } else {
        disc(lx, ly, rr, '#4a2a5e');
        ring(lx, ly, rr - 1.2, 'rgba(255,243,214,.4)', 1);
        txt(g, 'CIRCUS'.charAt(i), lx, ly + 0.8, rr * 1.3, FD, 'rgba(255,243,214,.6)', null, 0, 'center');
      }
      if (fl.letter[i] > 0.02 && !cm) {
        g.globalAlpha = fl.letter[i];
        ring(lx, ly, rr + 2 + (1 - fl.letter[i]) * 8, C.cream, 2);
        g.globalAlpha = 1;
      }
      spaced(g, ACT_TAGS[i], lx, y + h * 0.82, Math.min(9, h * 0.16), 0.5, on ? C.gold : 'rgba(255,243,214,.6)');
    }
    g.restore();
  }
  function bannerPlate(g, x, y, w, h, b) {
    var k = b.k,
      cm = calm(),
      pin = cm ? 1 : Math.min(1, k / 0.1),
      pout = cm ? 1 : Math.min(1, (1 - k) / 0.1),
      e = 1 - Math.pow(1 - pin, 3),
      sc = 0.7 + 0.3 * e,
      off = (1 - e) * w * 0.4;
    g.save();
    g.globalAlpha = Math.min(1, pin * 1.4) * Math.min(1, pout * 1.2);
    g.translate(x + w / 2 + off, y + h / 2);
    g.scale(sc, sc);
    g.translate(-w / 2, -h / 2);
    rrect(g, 3, 3.5, w, h, 8);
    g.fillStyle = 'rgba(43,22,56,.55)';
    g.fill();
    rrect(g, 0, 0, w, h, 8);
    g.fillStyle = b.col || C.gold;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(0, 0, w, h * 0.38);
    g.fillStyle = 'rgba(43,22,56,.1)';
    var xx,
      yy;
    g.beginPath();
    for (yy = h * 0.5; yy < h; yy += 4.5)
      for (xx = (yy / 4.5) % 2 ? 3 : 0.8; xx < w; xx += 4.5) {
        g.moveTo(xx + 1, yy);
        g.arc(xx, yy, 1, 0, TAU);
      }
    g.fill();
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    rrect(g, 0, 0, w, h, 8);
    g.stroke();
    var dark = lum(b.col || C.gold) > 0.5,
      tc = dark ? INK : C.cream,
      hasSub = !!b.sub;
    var ts = Math.min(h * (hasSub ? 0.42 : 0.55), 26);
    txt(g, b.title || '', w / 2, hasSub ? h * 0.37 : h * 0.52, ts, FD, tc, dark ? null : INK, dark ? 0 : 3, 'center', w - 18);
    if (hasSub) txt(g, b.sub, w / 2, h * 0.76, Math.min(h * 0.24, 15), FB, tc, dark ? null : INK, dark ? 0 : 2.4, 'center', w - 20, '700');
    g.restore();
  }
  // the three Hoops side by side, the one the barrel points at lit: LEFT / MIDDLE / RIGHT order, prize word in each
  function aimRow(g, x, y, w, size, aim) {
    var i,
      cw = w / 3,
      cx;
    for (i = 0; i < 3; i++) {
      cx = x + cw * (i + 0.5);
      if (i === aim) {
        rrect(g, cx - cw / 2 + 2, y - size * 0.62, cw - 4, size * 1.24, size * 0.4);
        g.fillStyle = C.gold;
        g.fill();
      }
      txt(g, hoopWord(i), cx, y + 0.6, size * 0.9, FB, i === aim ? INK : C.cream, null, 0, 'center', cw - 8, '700');
    }
  }
  // Tonight's Act badge: name and seconds left on the first line, what it does on the second, a thin clock under it
  function tonightBadge(g, x, y, w, h, now) {
    var s = sim.st,
      k = s.tonight,
      cm = calm(),
      left = Math.max(0, s.tonightT),
      low = left < 5 && !cm && Math.floor(now / 250) % 2;
    g.save();
    g.translate(x, y);
    rrect(g, 0, 0, w, h, 7);
    g.fillStyle = INK;
    g.fill();
    rrect(g, 2, 2, w - 4, h - 4, 5.5);
    g.fillStyle = low ? C.cream : ACT_COL[k];
    g.fill();
    g.fillStyle = 'rgba(43,22,56,.35)';
    g.fillRect(5, h - 6, w - 10, 3);
    g.fillStyle = C.cream;
    g.fillRect(5, h - 6, (w - 10) * Math.min(1, left / sim.actDef.t), 3);
    txt(g, "TONIGHT: " + ACT_NAME[k], 8, h * 0.3, Math.min(h * 0.3, 14), FD, INK, null, 0, 'left', w * 0.7);
    txt(g, Math.ceil(left) + 's', w - 8, h * 0.3, Math.min(h * 0.32, 15), FD, INK, null, 0, 'right', w * 0.2);
    txt(g, ACT_DOES[k], 8, h * 0.62, Math.min(h * 0.26, 12.5), FB, INK, null, 0, 'left', w - 16, '700');
    g.restore();
  }
  function statusPlate(g, x, y, w, h, now) {
    var s = sim.st,
      cm = calm(),
      need = sim.ringDef.need,
      title,
      sub,
      tc = C.cream,
      bg = 'rgba(43,22,56,.88)',
      timer = null,
      locks = 'LOCKS ' + s.locks + '/' + sim.jugDef.need,
      pops = 0,
      i;
    for (i = 0; i < 3; i++) if (s.balloons[i]) pops++;
    if (s.cannon) {
      title = 'AIM: ' + hoopWord(s.cannon.aim);
      sub = null;
      tc = C.gold;
      bg = cm || Math.floor(now / 170) % 2 ? '#a02218' : '#7a1a12';
      timer = Math.max(0, sim.cannonDef.aim - s.cannon.t);
    } else if (s.mode === 'wizard') {
      title = 'GRAND FINALE x3';
      sub = 'SUPER JACKPOTS: ' + (s.wiz ? s.wiz.jack : 0);
      tc = C.gold;
      bg = cm ? '#8a1f4a' : 'rgba(' + (120 + Math.round(40 * Math.sin(now / 110))) + ',30,80,.94)';
      timer = Math.max(0, s.wiz ? s.wiz.t : 0);
    } else if (s.mode === 'juggling') {
      title = 'JUGGLING ACT';
      sub = 'RAMPS AND HOOPS PAY JACKPOTS';
      tc = C.gold;
      bg = '#1d3f94';
    } else if (s.wizLit) {
      title = 'FINALE IS LIT: CANNON';
      sub = 'LOAD THE CANNON FOR THE GRAND FINALE';
      tc = C.gold;
      bg = '#8a1f12';
    } else if (s.spot > 0) {
      title = 'SPOTLIGHT x2';
      sub = s.ringUp ? 'RINGMASTER: ' + (need - s.ringHits) + ' HITS LEFT' : 'ALL SCORES x2';
      tc = C.gold;
      bg = 'rgba(120,80,10,.92)';
      timer = s.spot;
    } else if (s.ringUp) {
      title = 'HIT THE RINGMASTER';
      sub = need - s.ringHits + (need - s.ringHits === 1 ? ' HIT LEFT  ' : ' HITS LEFT  ') + locks;
      tc = C.gold;
    } else {
      title = pops < 3 ? 'POP THE BALLOONS' : 'FINISH EVERY ACT';
      sub = 'BALLOONS ' + pops + '/3  ' + locks + '  LETTERS ' + s.lit + '/6';
    }
    g.save();
    g.translate(x, y);
    rrect(g, 0, 0, w, h, 8);
    g.fillStyle = bg;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.strokeStyle = 'rgba(255,243,214,.35)';
    g.lineWidth = 1;
    rrect(g, 3.5, 3.5, w - 7, h - 7, 5.5);
    g.stroke();
    var tw = timer !== null ? w * 0.68 : w - 18;
    var cx = timer !== null ? w * 0.36 : w / 2;
    txt(g, title, cx, h * 0.37, Math.min(h * 0.38, 21), FD, tc, INK, 3, 'center', tw);
    if (sub !== null) txt(g, sub, cx, h * 0.76, Math.min(h * 0.25, 15), FB, C.cream, null, 0, 'center', tw, '700');
    else aimRow(g, cx - tw / 2, h * 0.76, tw, Math.min(h * 0.25, 15), s.cannon.aim);
    if (timer !== null) {
      var tt = s.cannon ? timer.toFixed(1) : Math.ceil(timer) + 's';
      txt(g, tt, w * 0.85, h * 0.5, Math.min(h * 0.5, 28), FD, timer < 10 && !cm && Math.floor(now / 250) % 2 ? C.red : C.cream, INK, 3.4, 'center', w * 0.26);
    }
    g.restore();
  }
  function drawDisplay(g, w, h, now, dt) {
    var b = env.banner(),
      lw = Math.round(w * 0.4);
    ctx = g;
    g.save();
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    backdrop(g, w, h, now);
    lettersPanel(g, 0, 0, lw, h, now);
    var px = lw + 3,
      py = 5,
      pw = w - px - 5,
      ph = h - 10,
      bh = sim.st.tonight ? Math.min(38, Math.round(ph * 0.32)) : 0;
    if (bh) {
      tonightBadge(g, px, py + ph - bh, pw, bh, now);
      ph -= bh + 3;
    }
    if (b) bannerPlate(g, px, py, pw, ph, b);
    else statusPlate(g, px, py, pw, ph, now);
    g.restore();
  }

  /* ---------- the 30 px strip in the score rail ---------- */
  function drawHud(g, w, h, now) {
    var s = sim.st,
      cm = calm(),
      i,
      need = sim.ringDef.need,
      jn = sim.jugDef.need;
    ctx = g;
    g.save();
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.textBaseline = 'middle';
    // C I R C U S
    for (i = 0; i < 6; i++) {
      var cx = 12 + i * 22.5,
        cy = 15,
        on = s.letters[i],
        pu = s.wizLit && !cm ? 0.5 + 0.5 * Math.sin(now / 150 + i) : 0;
      disc(cx, cy, 10.5, INK);
      disc(cx, cy, 8.6, on || s.wizLit ? (pu > 0.5 ? C.pink : C.gold) : '#4a2a5e');
      if (!on && !s.wizLit) ring(cx, cy, 7.4, 'rgba(255,243,214,.5)', 1);
      else disc(cx - 2.6, cy - 3, 2.2, 'rgba(255,255,255,.7)');
      txt(g, 'CIRCUS'.charAt(i), cx, cy + 0.6, 11, FD, on || s.wizLit ? INK : 'rgba(255,243,214,.7)', null, 0, 'center');
      if (fl.letter[i] > 0.02 && !cm) {
        g.globalAlpha = fl.letter[i];
        ring(cx, cy, 11 + (1 - fl.letter[i]) * 6, C.cream, 2);
        g.globalAlpha = 1;
      }
    }
    // lock pips (juggling pins)
    var lx = 152;
    for (i = 0; i < jn; i++) {
      g.save();
      g.translate(lx + 6 + i * 13, 15);
      g.scale(0.82, 0.82);
      drawPin(g, 0, 0, 0.35, PIN_COL[i % 3], i < s.locks || s.mode === 'juggling');
      g.restore();
    }
    // Ringmaster hit pips
    var mx = lx + jn * 13 + 14;
    g.save();
    g.translate(mx + 7, 20);
    drawHat(g, 0, 0, 0, 0.62);
    g.restore();
    for (i = 0; i < need; i++) {
      var px = mx + 20 + i * 11.5,
        hit = i < s.ringHits && s.ringUp;
      disc(px, 15, 5.2, INK);
      disc(px, 15, 3.8, hit ? C.gold : s.ringUp ? C.red : '#4a2a5e');
      if (!hit && !s.ringUp) ring(px, 15, 3.8, 'rgba(255,243,214,.5)', 0.9);
    }
    // Hat Trick: a top hat and one dot for each Hoop flown through so far
    var hx = mx + 20 + need * 11.5 + 4;
    ring(hx + 7, 15, 6, INK, 5);
    ring(hx + 7, 15, 6, C.gold, 3);
    ring(hx + 7, 15, 6, C.red, 1.2);
    for (i = 0; i < 3; i++) {
      disc(hx + 22 + i * 10, 15, 4.6, INK);
      disc(hx + 22 + i * 10, 15, 3.3, s.hat[i] ? C.gold : '#4a2a5e');
      if (!s.hat[i]) ring(hx + 22 + i * 10, 15, 3.3, 'rgba(255,243,214,.5)', 0.9);
    }
    // timers and extra ball
    var rx0 = hx + 22 + 3 * 10 + 2,
      rw = w - 4 - rx0,
      two = s.extraLit || s.extra > 0,
      y1 = two ? 9 : 15,
      tg = null;
    if (s.wiz) tg = 'FINALE ' + Math.ceil(Math.max(0, s.wiz.t)) + 's';
    else if (s.spot > 0) tg = 'SPOT ' + Math.ceil(s.spot) + 's';
    else if (s.mode === 'juggling') tg = 'JUGGLING';
    else if (s.wizLit) tg = 'FINALE LIT';
    else if (s.mult > 1) tg = 'BONUS x' + s.mult;
    else tg = 'ACTS ' + s.acts;
    if (rw > 24) txt(g, tg, rx0 + rw, y1, 13, FB, s.wizLit || s.wiz ? C.gold : C.cream, INK, 2.8, 'right', rw, '700');
    if (two && rw > 24) {
      var tx = s.extra > 0 ? '+1 BALL' : 'EXTRA BALL LIT',
        ew = Math.min(rw, s.extra > 0 ? 52 : 92),
        lit = cm ? 1 : 0.75 + 0.25 * Math.sin(now / 170);
      g.globalAlpha = lit;
      pill(w - 4 - ew, 16.5, ew, 12, INK);
      pill(w - 4 - ew + 1.4, 17.9, ew - 2.8, 9.2, s.extra > 0 ? C.teal : C.gold);
      g.globalAlpha = 1;
      txt(g, tx, w - 4 - ew / 2, 22.6, 10, FB, INK, null, 0, 'center', ew - 8, '700');
    }
    g.restore();
  }

  /* ---------- the cover picture ---------- */
  function splashTent(g, cx, base, bw, bh, c1, c2) {
    var i,
      n = 8,
      sw = bw / n,
      x0 = cx - bw / 2,
      top = base - bh * 0.4,
      apex = base - bh;
    // walls
    for (i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? c2 : c1;
      g.fillRect(x0 + i * sw, top, sw + 0.4, base - top);
    }
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.strokeRect(x0, top, bw, base - top);
    // roof: radiating stripes
    g.save();
    g.beginPath();
    g.moveTo(x0 - 5, top);
    g.lineTo(cx, apex);
    g.lineTo(x0 + bw + 5, top);
    g.closePath();
    g.clip();
    for (i = 0; i < 10; i++) {
      var b0 = x0 - 5 + ((bw + 10) * i) / 10,
        b1 = x0 - 5 + ((bw + 10) * (i + 1)) / 10;
      g.beginPath();
      g.moveTo(cx, apex);
      g.lineTo(b0, top + 2);
      g.lineTo(b1, top + 2);
      g.closePath();
      g.fillStyle = i % 2 ? c2 : c1;
      g.fill();
    }
    g.restore();
    poly([[x0 - 5, top], [cx, apex], [x0 + bw + 5, top]], null, INK, 2.2);
    // scalloped skirt
    for (i = 0; i < n + 1; i++) {
      g.beginPath();
      g.arc(x0 - 5 + ((bw + 10) * (i + 0.5)) / (n + 1), top, (bw + 10) / (n + 1) / 2, 0, Math.PI);
      g.closePath();
      g.fillStyle = i % 2 ? c2 : c1;
      g.fill();
      g.lineWidth = 1.8;
      g.strokeStyle = INK;
      g.stroke();
    }
    // door
    poly([[cx - bw * 0.1, base], [cx - bw * 0.1, base - bh * 0.2], [cx, base - bh * 0.27], [cx + bw * 0.1, base - bh * 0.2], [cx + bw * 0.1, base]], INK, null);
    // pole and pennant
    g.strokeStyle = INK;
    g.lineWidth = 2;
    line(cx, apex, cx, apex - 12);
    poly([[cx, apex - 12], [cx + 13, apex - 8], [cx, apex - 4]], C.gold, INK, 1.4);
  }
  function drawSplash(g, w, h) {
    var i,
      x,
      y,
      gr = g.createLinearGradient(0, 0, 0, h),
      gy = h * 0.82;
    ctx = g;
    sprites();
    g.save();
    rrect(g, 0, 0, w, h, 10);
    g.clip();
    gr.addColorStop(0, '#58b7e8');
    gr.addColorStop(0.55, '#a8dcf3');
    gr.addColorStop(1, '#fff3d6');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    var sx = w * 0.46,
      sy = gy;
    for (i = 0; i < 16; i++) {
      var a = (i * TAU) / 16;
      g.beginPath();
      g.moveTo(sx, sy);
      g.arc(sx, sy, w, a, a + TAU / 32);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (i = 0; i < 3; i++) {
      var cx = w * (0.12 + i * 0.33),
        cy = h * (0.22 + (i % 2) * 0.1);
      g.beginPath();
      g.ellipse(cx, cy, 20, 6, 0, 0, TAU);
      g.ellipse(cx + 11, cy - 4, 11, 5.5, 0, 0, TAU);
      g.fill();
    }
    // sawdust ground
    g.fillStyle = C.saw;
    g.fillRect(0, gy, w, h - gy);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    line(0, gy, w, gy);
    g.fillStyle = 'rgba(190,128,30,.45)';
    for (i = 0; i < 70; i++) g.fillRect(rnd(i + 900) * w, gy + 3 + rnd(i + 901) * (h - gy - 5), 2, 1.2);
    // tents
    splashTent(g, w * 0.14, gy, 56, 54, C.blue, C.cream);
    splashTent(g, w * 0.4, gy, 118, 90, C.red, C.cream);
    // cannon, with a dotted path to the burning hoop
    var cax = w * 0.8,
      cay = gy - 4,
      hx = w * 0.62,
      hy = h * 0.3,
      an = Math.atan2(hy - (cay - 8), hx - cax),
      tipx = cax + Math.cos(an) * 30,
      tipy = cay - 8 + Math.sin(an) * 30;
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.setLineDash([2, 5]);
    g.beginPath();
    g.moveTo(tipx, tipy);
    g.quadraticCurveTo((tipx + hx) / 2 + 4, Math.min(tipy, hy) - 14, hx, hy);
    g.stroke();
    g.setLineDash([]);
    // the hoop, on fire
    g.save();
    g.translate(hx, hy);
    g.beginPath();
    g.arc(0, 0, 15, 0, TAU);
    g.strokeStyle = INK;
    g.lineWidth = 7.4;
    g.stroke();
    for (i = 0; i < 12; i++) {
      g.beginPath();
      g.arc(0, 0, 15, (i * TAU) / 12, ((i + 1) * TAU) / 12 + 0.03);
      g.strokeStyle = i % 2 ? C.red : C.gold;
      g.lineWidth = 4.6;
      g.stroke();
    }
    for (i = 0; i < 9; i++) {
      var fa = -Math.PI + ((i + 0.5) * Math.PI) / 9,
        fh = 12 + (i % 3) * 3 + (i === 4 ? 4 : 0);
      g.save();
      g.translate(Math.cos(fa) * 15, Math.sin(fa) * 15);
      g.rotate(fa + 1.5708);
      g.lineWidth = 1.5;
      flame(g, 0, 1, 4.6, fh, C.red);
      g.beginPath();
      g.moveTo(-4.6, 1);
      g.quadraticCurveTo(-5, 1 - fh * 0.5, 0.7, 1 - fh);
      g.quadraticCurveTo(5, 1 - fh * 0.45, 4.6, 1);
      g.stroke();
      flame(g, 0, 1, 3.2, fh * 0.72, C.orange);
      flame(g, 0, 1, 1.8, fh * 0.46, C.gold);
      g.restore();
    }
    g.restore();
    // the cannon itself
    tube(g, cax, cay - 8, tipx, tipy, 10, 7.4, 9, C.blueD, C.blue, C.gold, C.gold);
    cyl(cax - 1, cay + 2, 9, 4, C.redD, C.red);
    disc(cax - 1, cay - 2, 3.4, C.gold);
    burst(g, tipx + Math.cos(an) * 5, tipy - 9 + Math.sin(an) * 5, 11, 5, 8, C.gold, 0.3, INK);
    // the ball in flight
    g.drawImage(ballSprOrMake(), (tipx + hx) / 2 - 8 + 6, Math.min(tipy, hy) - 10, 16, 17.5);
    // balloons on the right
    var bp = [[w * 0.93, h * 0.3], [w * 0.97, h * 0.5], [w * 0.89, h * 0.52]];
    for (i = 0; i < 3; i++) {
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      line(bp[i][0], bp[i][1] + 12, w * 0.93, gy - 4);
      g.beginPath();
      g.ellipse(bp[i][0], bp[i][1], 10, 11.6, 0, 0, TAU);
      g.fillStyle = BAL_COL[i][0];
      g.fill();
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      g.ellipse(bp[i][0] - 3.6, bp[i][1] - 4.4, 2.2, 3.4, 0.5, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fill();
    }
    // bunting across the top and stars
    bunting(g, -4, w * 0.62, 3, 7, 9, 8);
    bunting(g, w * 0.62, w + 4, 3, 7, 6, 8);
    var ss = [[w * 0.07, h * 0.4, 5], [w * 0.28, h * 0.12, 4], [w * 0.55, h * 0.1, 5], [w * 0.74, h * 0.55, 4]];
    for (i = 0; i < ss.length; i++) star5(g, ss[i][0], ss[i][1], ss[i][2] + 2, ss[i][2] * 0.45, C.gold, INK, 1.2, i);
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    rrect(g, 1, 1, w - 2, h - 2, 10);
    g.stroke();
    g.restore();
  }
  function ballSprOrMake() {
    sprites();
    return ballSpr;
  }

  /* ---------- reactions to events ---------- */
  function aw() {
    return sim.awards;
  }
  function say(t, s, c) {
    env.say(t, s, c);
  }
  function tick(f, v) {
    env.beep(f, 0.03, 'square', v || 0.03);
  }
  var DRUM_WORDS = ['BOOM', 'RAT-A-TAT', 'TUM', 'BOP'];

  function init(e) {
    env = e;
    sim = e.sim;
    sprites();
    buildSprites();
    wire = sample(sim.ramp.path, 6);
    fx.length = 0;
    pops.length = 0;
    ringK = sim.st.ringUp ? 1 : 0;
    cannonA = Math.atan2(sim.hoops[1].y - sim.cannon.y, sim.hoops[1].x - sim.cannon.x);
  }

  var TABLE = {
  id: 'bigtop',
  title: 'Big Top',
  recKey: 'bigTopRecords',
  ink: INK,
  meta: function (st) {
    return [
      { label: 'Circus', value: st.lit + '/6', lit: st.wizLit || st.mode === 'wizard' },
      { label: 'Locks', value: st.locks + '/3', lit: st.mode === 'juggling' }
    ];
  },
  summary: function (st) {
    return 'Acts ' + st.acts + ' · Shows ' + st.shows + ' · Catches ' + st.catches + ' · Hat Tricks ' + st.hats;
  },
  stats: [
    {
      key: 'acts',
      label: 'Most acts in a game',
      get: function (st) {
        return st.acts;
      }
    },
    {
      key: 'ramps',
      label: 'Most Trapeze ramps',
      get: function (st) {
        return st.ramps;
      }
    },
    {
      key: 'hoops',
      label: 'Most Hoops',
      get: function (st) {
        return st.hoops;
      }
    },
    {
      key: 'beaten',
      label: 'Most Ringmaster defeats',
      get: function (st) {
        return st.beaten;
      }
    },
    {
      key: 'juggles',
      label: 'Most Juggling Acts',
      get: function (st) {
        return st.juggles;
      }
    },
    {
      key: 'wizards',
      label: 'Most Grand Finales',
      get: function (st) {
        return st.wizards;
      }
    }
  ],
  init: init,
  buildStatic: buildStatic,
  draw: draw,
  drawDisplay: drawDisplay,
  drawHud: drawHud,
  drawSplash: drawSplash,
  onEvent: {
    sling: function (e) {
      fl.sling[e.x < 200 ? 0 : 1] = 1;
    },
    bumper: function (e) {
      fl.bumper[e.v] = 1;
      env.pop(DRUM_WORDS[(Math.random() * DRUM_WORDS.length) | 0], e.x, e.y - 34, C.cream);
      env.beep(200 + e.v * 70, 0.09, 'square', 0.09, 480 + e.v * 70);
      confetti(e.x, e.y - 8, 2, 16, 40);
    },
    carousel: function (e) {
      fl.carousel = 1;
      env.pop('CAROUSEL ' + money(aw().carousel), e.x, e.y - 40, C.pink);
      env.tune([[660, 0.07], [880, 0.07], [1100, 0.1, 1320]]);
    },
    balloon: function (e) {
      pops.push({ x: e.x, y: e.y - 13, col: BAL_COL[e.v][0], age: 0 });
      confetti(e.x, e.y - 13, 8, 14, 70);
      env.pop('POP! ' + money(aw().balloon), e.x, e.y - 30, BAL_COL[e.v][0]);
      env.beep(1000 + e.v * 160, 0.07, 'square', 0.1, 300);
    },
    balloonsBack: function (e) {
      fl.back[0] = fl.back[1] = fl.back[2] = 1;
      env.beep(520, 0.18, 'sine', 0.06, 900);
    },
    ringUp: function (e) {
      if (sim.st.tonight !== 'lion') say('THE RINGMASTER APPEARS', 'HIT HIM ' + sim.ringDef.need + ' TIMES', C.red);
      env.tune([[330, 0.1], [392, 0.1], [494, 0.1], [659, 0.25, 784]]);
      puff(sim.ring.x, sim.ring.y, 6, 'rgba(255,243,214,.8)', 30, 14);
    },
    ringHit: function (e) {
      fl.ringHit = 1;
      if (e.v > 0) env.pop(e.v + (e.v === 1 ? ' MORE' : ' MORE'), e.x, e.y - 58, C.gold);
      else env.pop(money(aw().ring), e.x, e.y - 58, C.gold);
      env.beep(180, 0.12, 'square', 0.1, 90);
      confetti(e.x, e.y - 20, 3, 20, 50);
    },
    ringBeaten: function (e) {
      say('RINGMASTER BEATEN', 'DEFEATED ' + e.v + (e.v === 1 ? ' TIME' : ' TIMES') + '  ' + money(aw().beaten) + '  SPIN THE PRIZE WHEEL', C.gold);
      env.pop(money(aw().beaten), sim.ring.x, sim.ring.y - 66, C.gold);
      confetti(sim.ring.x, sim.ring.y - 20, 18, 40, 90);
      env.shake(5);
      env.tune([[523, 0.08], [659, 0.08], [784, 0.08], [1046, 0.08], [1318, 0.28, 1760]]);
    },
    ringDown: function (e) {
      puff(sim.ring.x, sim.ring.y, 5, 'rgba(255,243,214,.7)', 26, 10);
      env.beep(400, 0.25, 'triangle', 0.07, 120);
    },
    prize: function (e) {
      var w = PRIZE_WORDS[e.v] || ['PRIZE!', ''];
      fl.prize = 1;
      say(w[0], e.v === 'points' ? money(aw().prizePoints) : w[1], C.pink);
      env.tune([[784, 0.08], [988, 0.08], [1175, 0.08], [1568, 0.2, 1976]]);
    },
    lock: function (e) {
      fl.lock = 1;
      say('JUGGLER LOCK ' + e.v + '/' + sim.jugDef.need, 'BALL LOCKED  ' + money(aw().lock * e.v), C.teal);
      env.pop(money(aw().lock * e.v), e.x, e.y - 30, C.teal);
      env.tune([[440, 0.08], [587, 0.08], [740, 0.16, 880]]);
    },
    jugglingStart: function (e) {
      say('JUGGLING ACT', '2 MORE BALLS: RAMPS AND HOOPS PAY JACKPOTS', C.sky);
      env.shake(6);
      env.tune([[392, 0.1], [523, 0.1], [659, 0.1], [784, 0.1], [1046, 0.3, 1318]]);
    },
    jackpot: function (e) {
      say('JACKPOT', money(aw().jackpot), C.gold);
      env.pop('JACKPOT', e.x, e.y - 24, C.gold);
      confetti(e.x, e.y, 8, 24, 60);
      env.shake(4);
      env.tune([[784, 0.08], [988, 0.08], [1175, 0.2, 1568]]);
    },
    superJackpot: function (e) {
      say('SUPER JACKPOT', money(aw().superJackpot), C.pink);
      env.pop('SUPER JACKPOT', e.x, e.y - 30, C.gold);
      confetti(e.x, e.y, 14, 40, 90);
      env.shake(8);
      env.tune([[523, 0.07], [784, 0.07], [1046, 0.07], [1568, 0.25, 2093]]);
    },
    loaded: function (e) {
      fl.loaded = 1;
      say('PRESS TO FIRE', sim.st.wiz ? 'EVERY HOOP IS A SUPER JACKPOT' : sim.st.tonight === 'fire' ? 'EVERY HOOP IS FLAMING' : 'PICK A HOOP: EACH SHOWS ITS PRIZE', C.red);
      env.beep(300, 0.12, 'square', 0.08, 600);
    },
    fire: function (e) {
      var hp = sim.hoops[e.v],
        cn = sim.cannon,
        an = Math.atan2(hp.y - cn.y, hp.x - cn.x),
        tx = cn.x + Math.cos(an) * 40,
        ty = cn.y + Math.sin(an) * 40 - 9;
      cannonA = an;
      fl.fire = 1;
      puff(tx, ty, 5, 'rgba(240,230,222,.9)', 12, 18);
      puff(tx, ty, 4, 'rgba(130,110,125,.85)', 14, 12);
      env.shake(6);
      env.beep(90, 0.3, 'sawtooth', 0.13, 40);
      env.beep(600, 0.1, 'square', 0.06, 150);
    },
    hoop: function (e) {
      fl.hoop[e.v] = 1;
      env.pop('HOOP ' + money(aw().hoop), e.x, e.y - 32, C.cream);
      confetti(e.x, e.y - 16, 6, 16, 60);
      env.tune([[660, 0.07], [880, 0.07], [1100, 0.12, 1320]]);
    },
    hoopPrize: function (e) {
      var w = HP_SAYS[e.v] || ['HOOP PRIZE', ''];
      fl.prize = 1;
      env.pop(HP_WORD[e.v] || 'PRIZE', e.x, e.y + 28, C.gold);
      if (e.v === 'saver') say(w[0], w[1], C.teal);
      env.tune([[880, 0.06], [1175, 0.06], [1480, 0.1, 1760]]);
    },
    hatTrick: function (e) {
      say('HAT TRICK!', 'ALL THREE HOOPS  ' + money(aw().hatTrick) + '  PRIZE WHEEL', C.pink);
      env.pop('HAT TRICK ' + money(aw().hatTrick), 200, 140, C.gold);
      confetti(200, 70, 16, 60, 80);
      env.shake(5);
      env.tune([[523, 0.07], [659, 0.07], [784, 0.07], [1046, 0.07], [1318, 0.22, 1760]]);
    },
    tonightStart: function (e) {
      var k = e.v,
        i,
        b;
      say(ACT_NAME[k] || "TONIGHT'S ACT", (ACT_DOES[k] || '') + '', ACT_COL[k] || C.gold);
      if (k === 'lion') {
        for (i = 0; i < 3; i++) {
          b = sim.balloons[i];
          pops.push({ x: b.x, y: b.y - 13, col: BAL_COL[i][0], age: 0 });
          puff(b.x, b.y - 13, 3, 'rgba(255,243,214,.8)', 18, 14);
        }
        env.tune([[220, 0.12], [196, 0.12], [165, 0.2, 110]]);
      } else if (k === 'drums') {
        env.tune([[196, 0.08], [196, 0.08], [196, 0.08], [262, 0.2]]);
      } else if (k === 'wire') env.tune([[880, 0.06], [988, 0.06], [1175, 0.06], [1480, 0.18, 1760]]);
      else env.tune([[330, 0.1], [440, 0.1], [587, 0.1], [784, 0.2, 988]]);
    },
    tonightEnd: function (e) {
      env.pop((ACT_NAME[e.v] || 'ACT') + ' OVER', 200, 460, C.cream);
      env.beep(420, 0.2, 'triangle', 0.06, 220);
    },
    flaming: function (e) {
      fl.hoop[e.v] = 1;
      say('FLAMING HOOP', money(aw().flaming) + '  THE FIRE MOVES ON', C.orange);
      env.pop('FLAMING HOOP', e.x, e.y - 32, C.gold);
      confetti(e.x, e.y - 16, 14, 24, 90);
      puff(e.x, e.y - 16, 4, 'rgba(255,138,31,.8)', 16, 20);
      env.shake(5);
      env.tune([[523, 0.07], [784, 0.07], [1046, 0.07], [1318, 0.2, 1760]]);
    },
    trapeze: function (e) {
      fl.ramp = 1;
      env.pop('TRAPEZE ' + money(aw().ramp), e.x, e.y - 22, C.pink);
      env.tune([[500, 0.08], [750, 0.1, 1000]]);
    },
    catch: function (e) {
      say('CATCH! x' + e.v, 'TRAPEZE CHAIN  ' + money(aw().catch * (e.v - 1)), C.pink);
      env.pop('CATCH ' + money(aw().catch * (e.v - 1)), e.x, e.y - 40, C.gold);
      confetti(e.x, e.y, 8, 24, 60);
      env.tune([[659, 0.08], [784, 0.08], [988, 0.08], [1319, 0.22, 1568]]);
    },
    spotStart: function (e) {
      fl.spot = 1;
      say('SPOTLIGHT', 'ALL SCORES x2 FOR ' + sim.spotDef.t + ' SECONDS', C.gold);
      env.tune([[880, 0.07], [1175, 0.07], [1480, 0.07], [1760, 0.2, 2200]]);
    },
    spotEnd: function (e) {
      env.pop('SPOTLIGHT OVER', 200, 380, C.gold);
      env.beep(500, 0.25, 'triangle', 0.08, 220);
    },
    letter: function (e) {
      var p = lampPos(e.v),
        n = e.x;
      fl.letter[e.v] = 1;
      say('CIRCUS: ' + 'CIRCUS'.charAt(e.v) + ' LIT', ACT_NAMES[e.v] + ' ACT DONE  ' + n + ' OF 6 LETTERS', C.gold);
      env.pop('CIRCUS'.charAt(e.v) + '  ' + money(aw().letter * n), p.x, p.y - 22, C.gold);
      env.beep(700 + e.v * 110, 0.1, 'triangle', 0.09, 900 + e.v * 110);
      if (n >= 6) {
        say('CIRCUS COMPLETE', money(aw().show) + '  THE SHOW IS READY', C.pink);
      }
    },
    wizardLit: function (e) {
      say('GRAND FINALE IS LIT', 'LOAD THE CANNON', C.red);
      env.beep(220, 0.5, 'sawtooth', 0.08, 660);
    },
    wizardStart: function (e) {
      fl.wiz = 1;
      say('GRAND FINALE!', sim.wizDef.t + ' SECONDS  ALL SCORES x3', C.pink);
      env.shake(8);
      confetti(200, 120, 20, 300, 60);
      env.tune([[392, 0.12], [523, 0.12], [659, 0.12], [784, 0.12], [1046, 0.4, 1568]]);
    },
    wizardEnd: function (e) {
      say('FINALE OVER', e.v + (e.v === 1 ? ' SUPER JACKPOT' : ' SUPER JACKPOTS'), C.sky);
      env.beep(400, 0.4, 'triangle', 0.09, 120);
    },
    topLane: function (e) {
      fl.top[e.v] = 1;
      tick(900 + e.v * 120, 0.03);
    },
    bigLetter: function (e) {
      var l = sim.topLanes[e.v];
      env.pop('BIG'.charAt(e.v) + ' ' + money(aw().topLane), (l.x0 + l.x1) / 2, 78, C.gold);
      env.beep(800 + e.v * 160, 0.1, 'triangle', 0.09, 1000 + e.v * 160);
    },
    bigDone: function (e) {
      say('BIG!', 'ALL THREE LANES  ' + money(aw().big), C.gold);
      env.pop('BIG ' + money(aw().big), 200, 70, C.gold);
      env.tune([[784, 0.08], [988, 0.08], [1175, 0.08], [1568, 0.25, 1976]]);
    },
    mult: function (e) {
      fl.mult = 1;
      say('BONUS x' + e.v, 'END OF BALL BONUS MULTIPLIER', C.sky);
      env.tune([[523, 0.08], [659, 0.08], [880, 0.2, 1100]]);
    },
    lane: function (e) {
      tick(1100 + e.v * 90, 0.03);
    },
    net: function (e) {
      fl.net[e.v ? 1 : 0] = 1;
      say('SAFETY NET', 'BALL THROWN BACK INTO PLAY', C.teal);
      env.pop('SAVED', e.x, e.y - 20, C.teal);
      env.beep(180, 0.25, 'sine', 0.1, 900);
    },
    netLit: function (e) {
      env.pop('NET LIT', 185, 540, C.teal);
      env.beep(520, 0.1, 'triangle', 0.06, 780);
    },
    extraLit: function (e) {
      fl.extra = 1;
      say('EXTRA BALL LIT', 'THE JUGGLER COLLECTS IT', C.gold);
      env.tune([[659, 0.1], [880, 0.1], [1175, 0.2, 1480]]);
    },
    extraBall: function (e) {
      say('EXTRA BALL!', 'SHOOT AGAIN', C.gold);
      env.shake(6);
      env.tune([[523, 0.08], [659, 0.08], [784, 0.08], [1046, 0.08], [1318, 0.3, 1760]]);
    },
    skill: function (e) {
      fl.bell = 1;
      say('DING!', 'SKILL SHOT  ' + money(aw().skill), C.gold);
      env.pop('DING!', 375, 290, C.gold);
      env.tune([[1318, 0.07], [1760, 0.12, 2093], [1318, 0.2]]);
    },
    bonus: function (e) {
      say('BONUS +' + e.v, 'END OF BALL: LETTERS, ACTS, BIGS', C.sky);
      env.beep(660, 0.35, 'triangle', 0.1, 1760);
    },
    spin: function (e) {
      if (fl.spin > 0) return;
      fl.spin = 0.12;
      tick(1500, 0.025);
    },
    hole: function (e) {
      env.beep(140, 0.12, 'sine', 0.1, 70);
    },
    kickout: function (e) {
      env.beep(260, 0.12, 'square', 0.07, 520);
      puff(e.x, e.y, 3, 'rgba(255,243,214,.8)', 14, 12);
    },
    ramp: function (e) {
      if (e.v === 0) env.beep(420, 0.18, 'triangle', 0.06, 900);
      else env.beep(300, 0.1, 'sine', 0.05, 500);
    },
    rampFail: function (e) {
      env.pop(e.v === 0 ? 'SLIPPED BACK' : 'TOO SLOW', e.x, e.y + 14, C.cream);
      env.beep(300, 0.2, 'sawtooth', 0.07, 100);
    },
    mbend: function (e) {
      env.pop('BACK TO ONE BALL', 200, 400, C.cream);
      env.beep(500, 0.25, 'triangle', 0.08, 250);
    }
  }
  };
  return TABLE;
})();
