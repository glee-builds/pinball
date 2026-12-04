/* Fossil Canyon: all the art for the table (canvas 2D, no image files). Defines one global, CanyonArt, the TABLE object
   described in the contract at the top of shared/shell.js. Every coordinate comes from the sim object (env.sim).
   A daytime dino dig in a desert canyon: sand floor with strata, red rock walls, bone white, turquoise and a hot sun. */
var CanyonArt = (function () {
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
  var INK = '#2a1a12';
  var FD = '"Bungee","Arial Black",sans-serif';
  var FB = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  var C = {
    sand: '#e2b66a',
    sandL: '#efcd8a',
    sandD: '#c98f4a',
    terra: '#c9772e',
    terraD: '#8a4a24',
    red: '#d9482b',
    redD: '#8a2a18',
    cream: '#fbf0d6',
    teal: '#3aa7a0',
    sky: '#2f7fb8',
    yel: '#ffcf3a',
    bone: '#f4ead2',
    boneD: '#cdbb92',
    cact: '#5d9b4a',
    rock: '#2b1a10',
    rock2: '#3d2416',
    wood: '#b8804a',
    woodD: '#7a4a24'
  };
  var ZR = 34,
    KX = 0.002,
    TAU = 6.2832;
  var env = null,
    sim = null,
    ctx = null,
    LX = 0,
    LY = 0,
    shSpr = null,
    ballSpr = null,
    bridge = null,
    loopS = null;
  var fl = {
    bumper: [0, 0, 0],
    layer: [0, 0, 0],
    lane: [0, 0, 0, 0],
    dino: [0, 0, 0, 0],
    skull: 0,
    pit: 0,
    geyser: 0,
    gold: 0,
    wiz: 0,
    ptero: 0,
    pteroIn: 0,
    bonePop: 0,
    kick: 0,
    spin: 0,
    loop: 0,
    ramp: 0,
    save: 0,
    tail: 0,
    egg: 0,
    mult: 0,
    nest: 0,
    hatch: 0
  };
  var dust = [];
  var lastSpinBeep = 0;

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
  function sprites() {
    if (shSpr) return;
    var c = mk(32, 32),
      g = c.getContext('2d'),
      gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(40,18,6,.75)');
    gr.addColorStop(0.6, 'rgba(40,18,6,.32)');
    gr.addColorStop(1, 'rgba(40,18,6,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    shSpr = c;
    c = mk(64, 64);
    g = c.getContext('2d');
    gr = g.createRadialGradient(23, 20, 2, 32, 32, 31);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.35, '#e8eef0');
    gr.addColorStop(0.78, '#98a5ab');
    gr.addColorStop(1, '#35434c');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(32, 32, 30, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(21, 19, 6, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fill();
    g.fillStyle = 'rgba(226,150,70,.35)';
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
  function sxMul() {
    var s = sim.st;
    return s.mult * (s.mb ? 2 : 1) * (s.gold > 0 ? 2 : 1) * (s.wiz ? 3 : 1);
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
    ctx.strokeStyle = 'rgba(40,18,6,.3)';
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
    ctx.strokeStyle = 'rgba(255,240,205,.5)';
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

  /* ---------- flat floor art ---------- */
  function ammonite(g, x, y, r, rot) {
    var i,
      a,
      rr;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = 'rgba(247,226,170,.55)';
    g.strokeStyle = 'rgba(122,66,30,.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.stroke();
    g.beginPath();
    for (i = 0; i <= 90; i++) {
      a = i * 0.14;
      rr = (r * 0.92 * i) / 90;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.stroke();
    g.lineWidth = 1.1;
    for (i = 0; i < 20; i++) {
      a = i * 0.32 + 0.5;
      rr = r * (0.28 + 0.62 * ((i * 0.32 * 0.14) / 0.14 / 6.4 + 0.12));
      if (rr > r * 0.98) rr = r * 0.98;
      g.beginPath();
      g.moveTo(Math.cos(a) * rr * 0.8, Math.sin(a) * rr * 0.8);
      g.lineTo(Math.cos(a) * rr * 1.08, Math.sin(a) * rr * 1.08);
      g.stroke();
    }
    g.restore();
  }
  function trilobite(g, x, y, s, rot) {
    var i;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(s, s);
    g.fillStyle = 'rgba(247,226,170,.55)';
    g.strokeStyle = 'rgba(122,66,30,.8)';
    g.lineWidth = 1.5 / s;
    g.beginPath();
    g.ellipse(0, -9, 9, 6, 0, Math.PI, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-8, -9);
    g.quadraticCurveTo(-9, 10, 0, 16);
    g.quadraticCurveTo(9, 10, 8, -9);
    g.closePath();
    g.fill();
    g.stroke();
    for (i = 0; i < 6; i++) line(-8 + i * 0.2, -6 + i * 3.2, 8 - i * 0.2, -6 + i * 3.2);
    line(0, -9, 0, 14);
    g.beginPath();
    g.arc(-3.5, -10, 1.3, 0, TAU);
    g.arc(3.5, -10, 1.3, 0, TAU);
    g.fill();
    g.restore();
  }
  function fish(g, x, y, s, rot) {
    var i;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(s, s);
    g.strokeStyle = 'rgba(122,66,30,.8)';
    g.fillStyle = 'rgba(247,226,170,.55)';
    g.lineWidth = 1.5 / s;
    g.lineCap = 'round';
    line(-22, 0, 16, 0);
    for (i = 0; i < 8; i++) {
      line(-16 + i * 4, 0, -14 + i * 4, -6 + Math.abs(i - 3.5) * 0.7);
      line(-16 + i * 4, 0, -14 + i * 4, 6 - Math.abs(i - 3.5) * 0.7);
    }
    g.beginPath();
    g.moveTo(16, -5);
    g.quadraticCurveTo(26, -3, 28, 0);
    g.quadraticCurveTo(26, 3, 16, 5);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(22, -1, 1.2, 0, TAU);
    g.stroke();
    g.beginPath();
    g.moveTo(-22, 0);
    g.lineTo(-30, -8);
    g.lineTo(-28, 0);
    g.lineTo(-30, 8);
    g.closePath();
    g.stroke();
    g.restore();
  }
  function footprint(g, x, y, s, rot, a) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(s, s);
    g.globalAlpha = a;
    g.fillStyle = 'rgba(150,88,40,.55)';
    g.strokeStyle = 'rgba(100,54,24,.6)';
    g.lineWidth = 1.2 / s;
    g.beginPath();
    g.ellipse(0, 5, 5, 6.5, 0, 0, TAU);
    g.fill();
    g.stroke();
    var k,
      t = [
        [-7, -4, -0.4],
        [0, -8, 0],
        [7, -4, 0.4]
      ];
    for (k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(t[k][0], t[k][1], 2.8, 5.2, t[k][2], 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(t[k][0] + t[k][2] * 7, t[k][1] - 4.5);
      g.lineTo(t[k][0] + t[k][2] * 10, t[k][1] - 9);
      g.lineTo(t[k][0] + t[k][2] * 7 + 2, t[k][1] - 4);
      g.closePath();
      g.fillStyle = 'rgba(100,54,24,.65)';
      g.fill();
      g.fillStyle = 'rgba(150,88,40,.55)';
    }
    g.globalAlpha = 1;
    g.restore();
  }
  function cactus(g, x, y, s) {
    var i;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = 'rgba(70,30,8,.28)';
    g.beginPath();
    g.ellipse(5, 6, 15, 10, 0, 0, TAU);
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = 2.2;
    g.strokeStyle = INK;
    // arms (seen from above and a little in front)
    g.fillStyle = C.cact;
    for (i = -1; i <= 1; i += 2) {
      g.beginPath();
      g.moveTo(i * 4, 2);
      g.lineTo(i * 12, 0);
      g.lineTo(i * 14, -9);
      g.lineWidth = 6;
      g.strokeStyle = INK;
      g.lineCap = 'round';
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = C.cact;
      g.stroke();
    }
    g.lineWidth = 2.2;
    g.strokeStyle = INK;
    g.beginPath();
    g.ellipse(0, 0, 6.5, 10, 0, 0, TAU);
    g.fillStyle = C.cact;
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(30,70,30,.7)';
    g.lineWidth = 1;
    line(-2.4, -8, -2.4, 8);
    line(2.4, -8, 2.4, 8);
    g.fillStyle = C.yel;
    g.beginPath();
    g.arc(0, -10, 2.4, 0, TAU);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.stroke();
    g.restore();
  }
  function bonePiece(g, x, y, len, rot, al) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.globalAlpha = al;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(122,66,30,.85)';
    g.lineWidth = 4.6;
    line(-len / 2, 0, len / 2, 0);
    g.strokeStyle = '#f7e9c4';
    g.lineWidth = 2.8;
    line(-len / 2, 0, len / 2, 0);
    var k;
    for (k = -1; k <= 1; k += 2) {
      disc(k * len / 2, -2, 2.6, '#f7e9c4');
      disc(k * len / 2, 2, 2.6, '#f7e9c4');
    }
    g.globalAlpha = 1;
    g.restore();
  }
  // printed label: small cream plate, dark letters
  function label(g, s, x, y, size) {
    g.font = '700 ' + size + 'px ' + FB;
    var w = g.measureText(s).width + s.length * 0.9 + 10;
    g.globalAlpha = 0.9;
    pill(x - w / 2, y - size * 0.62, w, size * 1.24, C.cream);
    g.globalAlpha = 1;
    g.strokeStyle = INK;
    g.lineWidth = 1.4;
    g.beginPath();
    var r = size * 0.62;
    g.moveTo(x - w / 2 + r, y - r);
    g.arc(x + w / 2 - r, y, r, -1.5708, 1.5708);
    g.arc(x - w / 2 + r, y, r, 1.5708, 4.7124);
    g.closePath();
    g.stroke();
    spaced(g, s, x, y + 0.5, size, 0.9, '#6a2f12');
  }

  /* ---------- the surround: dark canyon wall ---------- */
  function surround(g) {
    var y,
      k,
      x,
      cols = ['#2b1a10', '#35200f', '#3d2416', '#2f1c11', '#46291a', '#33200f'];
    g.fillStyle = C.rock;
    g.fillRect(-60, -110, 520, 880);
    y = -110;
    k = 0;
    while (y < 770) {
      var hh = 12 + rnd(k + 1) * 24,
        dy = (rnd(k + 9) - 0.5) * 12;
      g.fillStyle = cols[k % cols.length];
      g.beginPath();
      g.moveTo(-60, y);
      for (x = -60; x <= 460; x += 40) g.lineTo(x, y + Math.sin(x * 0.02 + k) * 3 + dy * (x / 460));
      g.lineTo(460, y + hh + dy);
      for (x = 460; x >= -60; x -= 40) g.lineTo(x, y + hh + Math.sin(x * 0.02 + k + 1) * 3 + dy * (x / 460));
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(150,84,44,.35)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-60, y + 1);
      for (x = -60; x <= 460; x += 40) g.lineTo(x, y + 1 + Math.sin(x * 0.02 + k) * 3 + dy * (x / 460));
      g.stroke();
      y += hh;
      k++;
    }
    // chunky stones with ink outlines, mostly in the top corners and along the arc
    var i,
      a,
      rr;
    for (i = 0; i < 34; i++) {
      a = Math.PI + (Math.PI * (i + rnd(i + 40) * 0.6)) / 33;
      rr = 206 + rnd(i + 5) * 30;
      var sx = 200 + Math.cos(a) * rr,
        sy = 190 + Math.sin(a) * rr,
        sw = 13 + rnd(i + 11) * 16;
      stone(g, sx, sy, sw, 8 + rnd(i + 3) * 8, i);
    }
    // halftone dots, thicker towards the corners
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath();
    for (y = -100; y < 760; y += 7)
      for (x = -50 + ((y / 7) % 2 ? 3.5 : 0); x < 450; x += 7) {
        g.moveTo(x + 1.3, y);
        g.arc(x, y, 1.3, 0, TAU);
      }
    g.fill();
  }
  function stone(g, x, y, w, h, i) {
    var cols = ['#5a3420', '#4b2b1a', '#6a3b22', '#55301d'];
    var pts = [];
    var k;
    for (k = 0; k < 7; k++) {
      var a = (k / 7) * TAU,
        r = 0.8 + rnd(i * 7 + k) * 0.35;
      pts.push([x + Math.cos(a) * w * r * 0.6, y + Math.sin(a) * h * r * 0.6]);
    }
    poly(pts, cols[i % 4], INK, 2);
    g.strokeStyle = 'rgba(214,150,96,.35)';
    g.lineWidth = 1;
    line(x - w * 0.35, y - h * 0.25, x + w * 0.15, y - h * 0.35);
  }

  function floor(g) {
    var x,
      y,
      k;
    g.save();
    tablePath(g);
    g.clip();
    g.fillStyle = C.sand;
    g.fillRect(0, -10, 400, 740);
    // strata bands: wavy strips, alternating warm and light
    var bc = ['#e2b66a', '#dba95a', '#ebc57f', '#d4a055', '#e6bd74', '#dcae5f'];
    y = -20;
    k = 0;
    var prev = [];
    function curve(yy, kk) {
      var out = [];
      for (x = -10; x <= 410; x += 14) out.push(yy + Math.sin(x * 0.021 + kk * 1.9) * 5 + Math.sin(x * 0.07 + kk) * 1.8 + (x - 200) * 0.012 * ((kk % 3) - 1));
      return out;
    }
    prev = curve(y, 0);
    while (y < 740) {
      var h = 30 + rnd(k + 20) * 44;
      y += h;
      k++;
      var cur = curve(y, k);
      g.fillStyle = bc[k % bc.length];
      g.beginPath();
      for (x = 0; x < prev.length; x++) g.lineTo(-10 + x * 14, prev[x]);
      for (x = cur.length - 1; x >= 0; x--) g.lineTo(-10 + x * 14, cur[x]);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(130,66,24,.38)';
      g.lineWidth = 1.3;
      g.beginPath();
      for (x = 0; x < cur.length; x++) g.lineTo(-10 + x * 14, cur[x]);
      g.stroke();
      g.strokeStyle = 'rgba(255,236,184,.45)';
      g.lineWidth = 1;
      g.beginPath();
      for (x = 0; x < cur.length; x++) g.lineTo(-10 + x * 14, cur[x] + 2.2);
      g.stroke();
      prev = cur;
    }
    // light pool in the middle, dusty edges
    var gr = g.createRadialGradient(200, 330, 30, 200, 380, 420);
    gr.addColorStop(0, 'rgba(255,236,170,.26)');
    gr.addColorStop(0.55, 'rgba(255,236,170,0)');
    gr.addColorStop(1, 'rgba(140,60,16,.26)');
    g.fillStyle = gr;
    g.fillRect(0, -10, 400, 740);
    // sparse pebbles
    for (k = 0; k < 70; k++) {
      var px = 20 + rnd(k + 70) * 360,
        py = 40 + rnd(k + 71) * 640,
        pr = 0.9 + rnd(k + 72) * 1.6;
      g.fillStyle = 'rgba(120,64,26,.45)';
      g.beginPath();
      g.ellipse(px, py, pr * 1.4, pr, 0.3, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,236,180,.5)';
      g.beginPath();
      g.ellipse(px - 0.5, py - 0.7, pr * 0.8, pr * 0.5, 0.3, 0, TAU);
      g.fill();
    }
    // halftone: dots swell toward the edges
    var cls = [[], [], []];
    for (y = 0; y < 722; y += 5.5)
      for (x = ((y / 5.5) % 2 ? 2.75 : 0); x < 400; x += 5.5) {
        var e = Math.max(Math.abs(x - 200) / 200, Math.abs(y - 360) / 380);
        e = Math.max(0, (e - 0.42) / 0.58);
        if (e > 0.08) cls[e < 0.4 ? 0 : e < 0.7 ? 1 : 2].push([x, y]);
      }
    for (k = 0; k < 3; k++) {
      g.fillStyle = 'rgba(138,74,30,' + (0.2 + k * 0.05) + ')';
      g.beginPath();
      for (x = 0; x < cls[k].length; x++) {
        g.moveTo(cls[k][x][0] + 0.6 + k * 0.5, cls[k][x][1]);
        g.arc(cls[k][x][0], cls[k][x][1], 0.6 + k * 0.5, 0, TAU);
      }
      g.fill();
    }
    // wall shadows on the floor
    tablePath(g);
    g.strokeStyle = 'rgba(60,24,6,.09)';
    g.lineJoin = 'round';
    for (k = 0; k < 4; k++) {
      g.lineWidth = 8 + k * 7;
      g.stroke();
    }
    g.restore();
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

  function loopTrack(g) {
    var P = sim.loop.path,
      i,
      S = sample(P, 6),
      acc = 0,
      next = 28;
    g.save();
    tablePath(g);
    g.clip();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // mouth apron
    poly([[12, 388], [78, 388], [58, 352], [22, 352]], 'rgba(58,167,160,.5)', 'rgba(42,26,18,.5)', 1.6);
    function trace() {
      g.beginPath();
      g.moveTo(P[0].x, P[0].y);
      for (i = 1; i < P.length; i++) g.lineTo(P[i].x, P[i].y);
    }
    trace();
    g.strokeStyle = 'rgba(42,26,18,.5)';
    g.lineWidth = 25;
    g.stroke();
    trace();
    g.strokeStyle = 'rgba(64,176,168,.62)';
    g.lineWidth = 22;
    g.stroke();
    trace();
    g.strokeStyle = 'rgba(255,244,214,.55)';
    g.lineWidth = 1.5;
    g.setLineDash([7, 8]);
    g.stroke();
    g.setLineDash([]);
    // chevrons along the ride
    for (i = 1; i < S.length; i++) {
      var dx = S[i].x - S[i - 1].x,
        dy = S[i].y - S[i - 1].y,
        d = Math.sqrt(dx * dx + dy * dy);
      acc += d;
      if (acc >= next) {
        next += 46;
        chevron(g, S[i].x, S[i].y, Math.atan2(dy, dx), 5.5, 'rgba(251,240,214,.95)', INK);
      }
    }
    g.restore();
  }

  function trench(g) {
    var R = sim.rockLane,
      i,
      a0 = R.a0,
      a1 = R.a1,
      b0 = R.b0,
      b1 = R.b1;
    // soft lip around the dug area
    g.save();
    var gr = g.createLinearGradient(a0.x, a0.y, a1.x, a1.y);
    gr.addColorStop(0, '#a45a2a');
    gr.addColorStop(1, '#6a3216');
    poly([[a0.x, a0.y], [a1.x, a1.y], [b1.x, b1.y], [b0.x, b0.y]], gr, null);
    g.clip();
    // strata stripes across the trench
    var ex = a1.x - a0.x,
      ey = a1.y - a0.y,
      L = Math.sqrt(ex * ex + ey * ey);
    for (i = 0; i < L; i += 9) {
      var t = i / L;
      g.strokeStyle = i % 18 === 0 ? 'rgba(255,214,150,.2)' : 'rgba(40,16,4,.22)';
      g.lineWidth = 2;
      line(a0.x + ex * t, a0.y + ey * t, b0.x + (b1.x - b0.x) * t, b0.y + (b1.y - b0.y) * t);
    }
    // inner shadow along both walls
    g.lineWidth = 9;
    g.strokeStyle = 'rgba(30,10,2,.4)';
    line(a0.x, a0.y, a1.x, a1.y);
    line(b0.x, b0.y, b1.x, b1.y);
    g.lineWidth = 16;
    g.strokeStyle = 'rgba(30,10,2,.16)';
    line(a0.x, a0.y, a1.x, a1.y);
    line(b0.x, b0.y, b1.x, b1.y);
    // rubble and a few dots
    for (i = 0; i < 26; i++) {
      var u = rnd(i + 200),
        v = rnd(i + 230);
      var px = a0.x + ex * u + (b0.x - a0.x) * v,
        py = a0.y + ey * u + (b0.y - a0.y) * v;
      disc(px, py, 0.8 + rnd(i) * 1.2, 'rgba(255,224,170,.35)');
    }
    g.restore();
  }

  function shooterLane(g) {
    var y;
    g.save();
    tablePath(g);
    g.clip();
    var gr = g.createLinearGradient(360, 0, 390, 0);
    gr.addColorStop(0, '#6e4024');
    gr.addColorStop(0.5, '#8a5a32');
    gr.addColorStop(1, '#6e4024');
    g.fillStyle = gr;
    g.fillRect(361, 226, 29, 500);
    g.strokeStyle = 'rgba(40,18,6,.5)';
    g.lineWidth = 1.3;
    for (y = 240; y < 720; y += 14) line(361, y, 390, y);
    g.strokeStyle = 'rgba(255,220,160,.22)';
    for (y = 241.5; y < 720; y += 14) line(361, y, 390, y);
    for (y = 330; y < 690; y += 62) chevron(g, 375, y, -1.5708, 6, 'rgba(251,240,214,.8)', INK);
    g.restore();
  }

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
      poly(zones[k], '#3d2416', null);
      g.clip();
      for (y = 560; y < 730; y += 13) {
        g.fillStyle = y % 26 === 0 ? '#4b2c1a' : '#33200f';
        g.fillRect(0, y, 400, 7);
      }
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      for (y = 570; y < 730; y += 7)
        for (x = 30 + ((y / 7) % 2 ? 3.5 : 0); x < 340; x += 7) {
          g.moveTo(x + 1.2, y);
          g.arc(x, y, 1.2, 0, TAU);
        }
      g.fill();
      g.restore();
      poly(zones[k], null, INK, 2.4);
    }
    // the drain: a shaded chasm between the flippers
    var gr = g.createLinearGradient(0, 648, 0, 720);
    gr.addColorStop(0, 'rgba(43,26,16,0)');
    gr.addColorStop(0.45, 'rgba(43,26,16,.55)');
    gr.addColorStop(1, 'rgba(30,16,8,.95)');
    g.fillStyle = gr;
    g.fillRect(124, 646, 122, 80);
    g.restore();
  }

  function sling(g, k) {
    // k 0 left, 1 right: raised triangular plate with a rubber face
    var m = k ? -1 : 1,
      cx = k ? 310 : 60,
      P = [
        [cx, 490],
        [cx, 560],
        [k ? 265 : 105, 590]
      ],
      q;
    var sh = [];
    P.forEach(function (p) {
      sh.push([p[0] + 2, p[1] + 4]);
    });
    poly(sh, 'rgba(40,18,6,.3)', null);
    q = extrude(P, 8, '#7a3d1d', '#d58a46', 3);
    ctx.save();
    poly(q, null, null);
    ctx.clip();
    ctx.strokeStyle = 'rgba(122,58,24,.45)';
    ctx.lineWidth = 1.2;
    var i;
    for (i = -80; i < 90; i += 9) line(cx + m * 2, 520 + i - 12, cx + m * 50, 580 + i - 12 + 0);
    ctx.restore();
    poly(q, null, INK, 2);
    // fossil spot on the plate: a little bone
    bonePiece(ctx, cx + m * 20, 548 - 8, 18, m * -0.9 - 0.2, 0.9);
    // the rubber face
    lift(P[0][0], P[0][1], 8);
    var ax = LX,
      ay = LY;
    lift(P[2][0], P[2][1], 8);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.4;
    line(ax, ay, LX, LY);
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 5.4;
    line(ax, ay, LX, LY);
    ctx.strokeStyle = C.yel;
    ctx.lineWidth = 1.8;
    line(ax, ay - 1, LX, LY - 1);
    disc(ax, ay, 2.6, C.cream);
    disc(LX, LY, 2.6, C.cream);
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
    ctx.strokeStyle = 'rgba(40,18,6,.3)';
    ctx.lineWidth = 3;
    line(s.x1 + 1, s.y1 + 3, s.x2 + 1, s.y2 + 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    line(s.x1, s.y1, a[0], a[1]);
    line(s.x2, s.y2, b[0], b[1]);
    ctx.lineWidth = 4;
    line(a[0], a[1], b[0], b[1]);
    ctx.strokeStyle = '#d6e3df';
    ctx.lineWidth = 2;
    line(a[0], a[1], b[0], b[1]);
    disc(a[0], a[1], 2.6, C.teal);
    disc(b[0], b[1], 2.6, C.teal);
    chevron(ctx, mx + s.nx * 10, my + s.ny * 10, Math.atan2(s.ny, s.nx), 4, C.cream, INK);
  }

  function rampMouth(g) {
    var r = sim.ramp;
    // wooden landing apron under the start of the Rope Bridge
    poly([[r.ex0 - 2, r.ey + 18], [r.ex1 + 2, r.ey + 18], [r.path[0].x + 14, r.ey - 2], [r.path[0].x - 14, r.ey - 2]], '#a8703c', INK, 2.4);
    var x;
    g.save();
    poly([[r.ex0 - 2, r.ey + 18], [r.ex1 + 2, r.ey + 18], [r.path[0].x + 14, r.ey - 2], [r.path[0].x - 14, r.ey - 2]], null, null);
    g.clip();
    g.strokeStyle = 'rgba(70,36,14,.7)';
    g.lineWidth = 1.2;
    for (x = r.ey - 2; x < r.ey + 20; x += 5) line(200, x, 340, x);
    g.restore();
    chevron(g, 286, r.ey + 9, -1.5708, 5, C.cream, INK);
    chevron(g, 286, r.ey + 3, -1.5708, 4, C.cream, INK);
  }
  function rampPosts(g) {
    var r = sim.ramp;
    // two stout stumps and a sagging rope: the mouth of the bridge
    cyl(r.ex0 + 3, r.ey + 6, 6.2, 17, '#7a4a24', '#c89560');
    cyl(r.ex1 - 3, r.ey + 6, 6.2, 17, '#7a4a24', '#c89560');
    lift(r.ex0 + 3, r.ey + 6, 14);
    var ax = LX,
      ay = LY;
    lift(r.ex1 - 3, r.ey + 6, 14);
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 4.4;
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo((ax + LX) / 2, ay + 9, LX, LY);
    g.stroke();
    g.strokeStyle = '#d9b56a';
    g.lineWidth = 2.6;
    g.stroke();
    g.strokeStyle = '#9a7236';
    g.setLineDash([2, 3]);
    g.stroke();
    g.setLineDash([]);
  }

  function lampSocket(g, x, y, letter) {
    disc(x, y + 1.5, 9.8, 'rgba(40,18,6,.3)');
    disc(x, y, 9.3, INK);
    disc(x, y, 8.1, C.terra);
    disc(x, y, 6.9, INK);
    disc(x, y, 6, '#4a2a18');
    spaced(g, letter, x, y + 0.5, 8, 0, 'rgba(251,240,214,.4)');
  }
  function lampPos(i) {
    var l = sim.lanes[i];
    return { x: (l.x0 + l.x1) / 2 + (i === 0 ? 2 : i === 3 ? -1.5 : 0), y: l.y - (i === 0 || i === 3 ? 16 : 17) };
  }

  /* ---------- printed fossils and labels ---------- */
  function floorArt(g) {
    g.save();
    tablePath(g);
    g.clip();
    ammonite(g, 206, 418, 17, 0.4);
    trilobite(g, 104, 436, 0.95, -0.5);
    fish(g, 292, 410, 0.8, -0.35);
    footprint(g, 222, 482, 0.9, 0.12, 0.8);
    footprint(g, 195, 514, 0.9, -0.1, 0.75);
    footprint(g, 222, 546, 0.9, 0.12, 0.7);
    footprint(g, 197, 576, 0.9, -0.1, 0.6);
    footprint(g, 222, 606, 0.9, 0.1, 0.45);
    bonePiece(g, 318, 365, 20, 0.6, 0.65);
    bonePiece(g, 82, 260, 16, -0.4, 0.6);
    bonePiece(g, 172, 372, 14, 1.2, 0.5);
    // dig-site ring around Old Rex
    var s = sim.skull;
    g.strokeStyle = 'rgba(122,66,30,.45)';
    g.lineWidth = 1.4;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.arc(s.x, s.y + 20, 46, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    cactus(g, 98, 292, 0.95);
    cactus(g, 190, 390, 0.8);
    cactus(g, 94, 215, 0.85);
    cactus(g, 312, 262, 0.75);
    g.restore();
  }

  function label2(g, a, b, x, y, size) {
    g.font = '700 ' + size + 'px ' + FB;
    var w = g.measureText(a).width + a.length * 0.9 + 10,
      h = size * 2.3;
    g.globalAlpha = 0.9;
    rrect(g, x - w / 2, y - h / 2, w, h, 6);
    g.fillStyle = C.cream;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = INK;
    g.lineWidth = 1.4;
    g.stroke();
    spaced(g, a, x, y - size * 0.55, size, 0.9, '#6a2f12');
    spaced(g, b, x, y + size * 0.58, size, 0.9, '#6a2f12');
  }
  function labels(g) {
    var s = sim.skull,
      r = sim.ramp,
      pit = sim.pit,
      lp = sim.loop,
      i;
    label2(g, 'CANYON', 'LOOP', 80, 416, 10);
    arrow(g, 50, 374, -1.5708, 24, 8, C.cream, INK);
    label(g, 'ROCK LAYERS', 146, 462, 10);
    arrow(g, 150, 488, -1.64, 20, 7, C.terra, INK);
    label(g, 'DIG PIT', pit.x - 2, 262, 10);
    label(g, 'OLD REX', s.x - 12, s.y + 84, 11);
    arrow(g, s.x - 12, s.y + 106, -1.5708, 18, 7, C.red, INK);
    label(g, 'ROPE BRIDGE', (r.ex0 + r.ex1) / 2, r.ey + 36, 10);
    arrow(g, 286, r.ey + 62, -1.5708, 20, 8, C.yel, INK);
    spaced(g, 'KICK', 24.5, 523, 7, 0.1, '#6a2f12');
    label(g, 'GEYSER', 185, 712, 8);
    for (i = 0; i < 4; i++) {
      var p = lampPos(i);
      lampSocket(g, p.x, p.y, 'DINO'.charAt(i));
    }
  }

  function geyserBase(g) {
    var v = sim.geyser;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.beginPath();
    g.ellipse(v.x + 1, v.y + 4, 24, 10, 0, 0, TAU);
    g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(v.x, v.y, 22, 9.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#8a4a24';
    g.beginPath();
    g.ellipse(v.x, v.y - 1, 20, 8, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#12090a';
    g.beginPath();
    g.ellipse(v.x, v.y, 14, 5.2, 0, 0, TAU);
    g.fill();
    g.restore();
  }

  function sign(g) {
    var cx = 200,
      cy = -30,
      w = 176,
      h = 26;
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    line(cx - 62, cy - h / 2, cx - 70, cy - 46);
    line(cx + 62, cy - h / 2, cx + 70, cy - 46);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(cx - w / 2 + 3, cy - h / 2 + 4, w, h);
    g.fillStyle = INK;
    g.fillRect(cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6);
    g.fillStyle = '#b8804a';
    g.fillRect(cx - w / 2, cy - h / 2, w, h);
    g.strokeStyle = 'rgba(70,36,14,.6)';
    g.lineWidth = 1;
    line(cx - w / 2, cy - 4, cx + w / 2, cy - 4);
    line(cx - w / 2, cy + 5, cx + w / 2, cy + 5);
    disc(cx - w / 2 + 6, cy - 7, 1.8, INK);
    disc(cx + w / 2 - 6, cy - 7, 1.8, INK);
    disc(cx - w / 2 + 6, cy + 8, 1.8, INK);
    disc(cx + w / 2 - 6, cy + 8, 1.8, INK);
    txt(g, 'FOSSIL CANYON', cx, cy + 1, 15, FD, C.cream, INK, 3.4, 'center', w - 26);
    g.restore();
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
    loopTrack(g);
    trench(g);
    shooterLane(g);
    dead(g);
    floorArt(g);
    geyserBase(g);
    rampMouth(g);
    labels(g);
    // rails, grouped by look
    var outer = [],
      guides = [],
      lane = [],
      gates = [],
      slings = [];
    for (i = 0; i < segs.length; i++) {
      s = segs[i];
      if (s.drop !== undefined) continue;
      if (s.oneWay) gates.push(s);
      else if (s.id === 'sling') slings.push(s);
      else if (s.id === 'laneWall') lane.push(s);
      else if (s.arc || (s.y2 - s.y1 > 400 && (s.x1 === 10 || s.x1 === 390)) || (s.x1 === 360 && s.x2 === 360)) outer.push(s);
      else if (s.y1 === 708 && s.y2 === 708) continue;
      else guides.push(s);
    }
    // sling plates first (their edges are drawn as part of the plate)
    sling(g, 0);
    sling(g, 1);
    var gd = [];
    for (i = 0; i < guides.length; i++) {
      s = guides[i];
      // skip the two plain triangle edges of each sling: the plate covers them
      if ((s.x1 === 60 && s.x2 === 60) || (s.x1 === 60 && s.x2 === 105) || (s.x1 === 310 && s.x2 === 310) || (s.x1 === 310 && s.x2 === 265)) continue;
      gd.push(s);
    }
    rails(lane, 8, 5, '#a8552a', '#5a2a14');
    rails(gd, 10, 6, C.terra, '#6e3419');
    rails(outer, 11, 8, C.red, '#7a2314');
    for (i = 0; i < gates.length; i++) gate(gates[i]);
    rampPosts(g);
    // the plunger seat
    g.fillStyle = INK;
    g.fillRect(360, 706, 30, 14);
    g.fillStyle = '#5a3a22';
    g.fillRect(362, 708, 26, 12);
    sign(g);
    g.restore();
  }

  /* ---------- dynamic layer ---------- */
  function decay(dt) {
    var k,
      i;
    for (k in fl) {
      if (fl[k] instanceof Array) for (i = 0; i < fl[k].length; i++) fl[k][i] = Math.max(0, fl[k][i] - dt * (k === 'layer' ? 2.2 : k === 'lane' ? 1.8 : 3.5));
      else fl[k] = Math.max(0, fl[k] - dt * (k === 'geyser' ? 0.9 : k === 'bonePop' || k === 'hatch' ? 0.8 : k === 'gold' || k === 'wiz' ? 0.6 : k === 'skull' ? 2.2 : 2.5));
    }
    for (i = dust.length - 1; i >= 0; i--) {
      var d = dust[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.age >= d.life) dust.splice(i, 1);
    }
  }
  function puff(x, y, n, col, spread, rise) {
    var i;
    if (calm()) return;
    for (i = 0; i < n && dust.length < 90; i++)
      dust.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.5,
        vx: (Math.random() - 0.5) * 24,
        vy: -(rise || 8) * (0.4 + Math.random()),
        age: 0,
        life: 0.6 + Math.random() * 0.6,
        r: 3 + Math.random() * 4,
        col: col
      });
  }
  function drawDust() {
    var i,
      d,
      t;
    for (i = 0; i < dust.length; i++) {
      d = dust[i];
      t = d.age / d.life;
      ctx.globalAlpha = (1 - t) * 0.6;
      disc(d.x, d.y, d.r * (0.8 + t * 1.6), d.col);
    }
    ctx.globalAlpha = 1;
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

  function drawOverlays(g, now) {
    var s = sim.st,
      cm = calm();
    if (s.gold > 0) {
      g.save();
      tablePath(g);
      g.fillStyle = 'rgba(255,200,48,' + (cm ? 0.11 : 0.09 + 0.04 * Math.sin(now / 260)) + ')';
      g.fill();
      g.restore();
    }
    if (s.wiz) {
      g.save();
      tablePath(g);
      g.fillStyle = 'rgba(217,72,43,' + (cm ? 0.24 : 0.16 + 0.09 * Math.sin(now / 90)) + ')';
      g.fill();
      var vg = g.createRadialGradient(200, 380, 120, 200, 380, 420);
      vg.addColorStop(0, 'rgba(120,20,6,0)');
      vg.addColorStop(1, 'rgba(120,20,6,' + (cm ? 0.3 : 0.25) + ')');
      g.fillStyle = vg;
      g.fill();
      g.restore();
      if (!cm && Math.random() < 0.7) puff(20 + Math.random() * 340, 120 + Math.random() * 560, 1, 'rgba(176,120,68,.8)', 6, 14);
    }
  }
  function drawSparkles(now) {
    var s = sim.st,
      i,
      cm = calm();
    if (!(s.gold > 0)) return;
    for (i = 0; i < 16; i++) {
      var x = 30 + rnd(i + 300) * 300,
        y = 60 + rnd(i + 320) * 580,
        ph = cm ? 0.8 : Math.max(0, Math.sin(now / 340 + i * 2.3));
      if (cm && i > 7) continue;
      star4(x, y, 3 + 6 * ph, 'rgba(255,236,150,' + (0.4 + 0.6 * ph) + ')');
    }
  }

  function drawLamps(g, now) {
    var i,
      s = sim.st,
      cm = calm();
    for (i = 0; i < 4; i++) {
      var p = lampPos(i),
        on = s.dino[i],
        f = fl.dino[i];
      if (on) {
        var gl = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 17);
        gl.addColorStop(0, 'rgba(255,214,70,.65)');
        gl.addColorStop(1, 'rgba(255,214,70,0)');
        g.fillStyle = gl;
        g.fillRect(p.x - 20, p.y - 20, 40, 40);
        disc(p.x, p.y, 6.4, C.yel);
        disc(p.x - 1.8, p.y - 2.2, 2.1, 'rgba(255,255,255,.7)');
        spaced(g, 'DINO'.charAt(i), p.x, p.y + 0.8, 9, 0, INK);
      } else {
        spaced(g, 'DINO'.charAt(i), p.x, p.y + 0.5, 8, 0, 'rgba(251,240,214,.55)');
      }
      if (fl.lane[i] > 0.02 && !cm) {
        g.strokeStyle = C.cream;
        g.globalAlpha = fl.lane[i];
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, 11 + (1 - fl.lane[i]) * 8, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      }
      if (f > 0.02 && !cm) {
        g.strokeStyle = C.yel;
        g.globalAlpha = f;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(p.x, p.y, 11 + (1 - f) * 14, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    // kickback arrow in the left outlane
    var k = sim.kickback,
      on2 = s.kick,
      kx = k.x,
      ky = 545;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(9, -1);
    ctx.lineTo(4, -1);
    ctx.lineTo(4, 11);
    ctx.lineTo(-4, 11);
    ctx.lineTo(-4, -1);
    ctx.lineTo(-9, -1);
    ctx.closePath();
    ctx.fillStyle = on2 ? C.yel : 'rgba(74,42,24,.75)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (on2 && !cm) {
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(now / 160);
      ctx.fillStyle = C.cream;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawGeyser(g, now) {
    var v = sim.geyser,
      on = sim.st.geyser,
      cm = calm(),
      i,
      ph;
    if (on) {
      g.fillStyle = 'rgba(120,230,220,' + (cm ? 0.55 : 0.4 + 0.2 * Math.sin(now / 200)) + ')';
      g.beginPath();
      g.ellipse(v.x, v.y, 12.5, 4.6, 0, 0, TAU);
      g.fill();
      g.strokeStyle = C.teal;
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(v.x, v.y - 1, 19.5, 7.6, 0, 0, TAU);
      g.stroke();
      for (i = 0; i < 5; i++) {
        ph = cm ? 0.1 + i * 0.17 : (now / 1700 + i / 5) % 1;
        g.globalAlpha = (1 - ph) * 0.6;
        disc(v.x + Math.sin(i * 2.1 + now / 600) * (2 + ph * 6), v.y - 4 - ph * 30, 3.5 + ph * 8, C.cream);
      }
      g.globalAlpha = 1;
    }
    if (fl.geyser > 0.02 && !cm) {
      var t = 1 - fl.geyser;
      for (i = 0; i < 11; i++) {
        var fr = i / 10,
          hh = Math.min(1, t * 3.2 + 0.15);
        g.globalAlpha = Math.min(1, fl.geyser * 1.4) * (0.85 - fr * 0.4);
        disc(v.x + Math.sin(i * 1.7 + now / 90) * 3.2 * fr, v.y - 4 - fr * 170 * hh, 6 + fr * 11, i % 3 ? C.cream : '#b8efe9');
      }
      g.globalAlpha = fl.geyser;
      g.strokeStyle = C.cream;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(v.x, v.y, 14 + t * 30, 5 + t * 10, 0, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  var LAYER_TOP = ['#eeb35a', '#cf7c34', '#c0452a'],
    LAYER_SIDE = ['#a8661c', '#7a3d1d', '#6a1f12'];
  function drawLayers(g, now) {
    var L = sim.layers,
      i,
      cm = calm(),
      s = sim.st;
    for (i = 0; i < 3; i++) {
      var l = L[i],
        dx = l.x2 - l.x1,
        dy = l.y2 - l.y1,
        len = Math.sqrt(dx * dx + dy * dy),
        ux = dx / len,
        uy = dy / len,
        nx = uy,
        ny = -ux,
        t = 4.5,
        z = l.down ? (cm ? 0 : 13 * fl.layer[i]) : 13,
        F1 = [l.x1 - nx * t, l.y1 - ny * t],
        F2 = [l.x2 - nx * t, l.y2 - ny * t],
        B2 = [l.x2 + nx * t, l.y2 + ny * t],
        B1 = [l.x1 + nx * t, l.y1 + ny * t];
      if (z < 0.6) {
        // flat: a sunk outline and rubble
        poly([F1, F2, B2, B1], 'rgba(40,16,4,.3)', 'rgba(42,26,18,.75)', 1.6);
        var k;
        for (k = 0; k < 5; k++) {
          var q = rnd(i * 9 + k + 50);
          disc(l.x1 + dx * (0.1 + 0.8 * q) + nx * (rnd(i * 9 + k + 60) - 0.5) * 5, l.y1 + dy * (0.1 + 0.8 * q) + ny * (rnd(i * 9 + k + 60) - 0.5) * 5, 1.6 + rnd(k + i) * 1.4, LAYER_TOP[i]);
        }
        continue;
      }
      poly([[F1[0] + 2, F1[1] + 4], [F2[0] + 2, F2[1] + 4], [B2[0] + 3, B2[1] + 5], [B1[0] + 3, B1[1] + 5]], 'rgba(40,16,4,.35)', null);
      lift(F1[0], F1[1], z);
      var a1 = [LX, LY];
      lift(F2[0], F2[1], z);
      var a2 = [LX, LY];
      lift(B2[0], B2[1], z);
      var b2 = [LX, LY];
      lift(B1[0], B1[1], z);
      var b1 = [LX, LY];
      // front face, right end face, then the lit top
      poly([F1, F2, a2, a1], LAYER_SIDE[i], INK, 2.2);
      poly([F2, B2, b2, a2], LAYER_SIDE[i], INK, 2);
      poly([a1, a2, b2, b1], LAYER_TOP[i], INK, 2.2);
      g.strokeStyle = 'rgba(255,240,205,.45)';
      g.lineWidth = 1.2;
      line((a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2, (a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2);
      g.strokeStyle = 'rgba(40,16,4,.5)';
      g.lineWidth = 1.1;
      line(a1[0] + (a2[0] - a1[0]) * 0.3, a1[1] + (a2[1] - a1[1]) * 0.3 - 0.3, a1[0] + (a2[0] - a1[0]) * 0.3 + 3, a1[1] + (a2[1] - a1[1]) * 0.3 + 4);
      line(F1[0] + (F2[0] - F1[0]) * 0.65, F1[1] + (F2[1] - F1[1]) * 0.65 - z * 0.2, F1[0] + (F2[0] - F1[0]) * 0.65 + 3, F1[1] + (F2[1] - F1[1]) * 0.65 - z * 0.7);
    }
    // chevrons running up the trench to the pit once the layers are down
    if (s.pitLit || s.wizLit) {
      var R = sim.rockLane,
        ex = (R.a1.x + R.b1.x) / 2 - (R.a0.x + R.b0.x) / 2,
        ey = (R.a1.y + R.b1.y) / 2 - (R.a0.y + R.b0.y) / 2,
        mx = (R.a0.x + R.b0.x) / 2,
        my = (R.a0.y + R.b0.y) / 2,
        ang = Math.atan2(ey, ex);
      for (i = 0; i < 4; i++) {
        var ph = cm ? 0.15 + i * 0.2 : (now / 1500 + i / 4) % 1,
          pp = 0.08 + ph * 0.72;
        g.globalAlpha = cm ? 0.9 : Math.sin(ph * Math.PI);
        chevron(g, mx + ex * pp, my + ey * pp, ang, 5, s.wizLit ? C.red : C.yel, INK);
      }
      g.globalAlpha = 1;
    }
  }

  function drawPit(g, now) {
    var p = sim.pit,
      s = sim.st,
      lit = s.pitLit || s.wizLit,
      cm = calm(),
      pu = cm ? 1 : 0.5 + 0.5 * Math.sin(now / 170),
      i,
      col = s.wizLit ? C.red : C.yel;
    if (lit) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(cm ? 0 : now / 2400);
      g.beginPath();
      for (i = 0; i < 20; i++) {
        var a = (i * Math.PI) / 10,
          rr = i % 2 ? p.r + 6 : p.r + 20 + 3 * pu;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.globalAlpha = 0.35 + 0.22 * pu;
      g.fillStyle = col;
      g.fill();
      g.globalAlpha = 1;
      g.restore();
    }
    disc(p.x + 1, p.y + 3, p.r + 8, 'rgba(40,16,4,.3)');
    disc(p.x, p.y, p.r + 6, INK);
    disc(p.x, p.y, p.r + 4, lit ? col : '#8a4a24');
    // bits of bone around the rim
    for (i = 0; i < 8; i++) {
      var a2 = i * 0.785 + 0.3;
      disc(p.x + Math.cos(a2) * (p.r + 4.5), p.y + Math.sin(a2) * (p.r + 4.5), 1.9, lit ? C.cream : '#d8b878');
    }
    disc(p.x, p.y, p.r, INK);
    disc(p.x, p.y, p.r - 2, '#0c0605');
    g.fillStyle = 'rgba(120,60,24,.55)';
    g.beginPath();
    g.ellipse(p.x, p.y + p.r - 5, p.r - 5, 2.4, 0, 0, Math.PI);
    g.fill();
    if (lit) {
      var gl = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r - 1);
      gl.addColorStop(0, 'rgba(255,230,120,' + (0.5 + 0.35 * pu) + ')');
      gl.addColorStop(1, 'rgba(255,170,40,' + 0.1 * pu + ')');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(p.x, p.y, p.r - 2, 0, TAU);
      g.fill();
      // a bone bobbing over the hole
      lift(p.x, p.y, 22 + (cm ? 0 : Math.sin(now / 260) * 2.5));
      bonePiece(g, LX, LY - 2, 13, -0.5, 1);
    }
    if (fl.pit > 0.02 && !cm) {
      g.globalAlpha = fl.pit;
      g.strokeStyle = C.cream;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(p.x, p.y, p.r + 3 + (1 - fl.pit) * 20, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  function drawRex(g, now) {
    var k = sim.skull,
      s = sim.st,
      cm = calm(),
      rage = s.mode === 'rampage' || s.mode === 'wizard',
      aw = rage ? 1 : Math.min(1, s.rexHits / Math.max(1, s.rexNeed)),
      jx = rage && !cm ? Math.sin(now / 23) * 1.5 : 0,
      jy = rage && !cm ? Math.cos(now / 19) * 1.1 : 0,
      x = k.x + jx,
      y = k.y + jy,
      sf = cm ? 0 : fl.skull,
      flash = cm ? 0 : fl.skull,
      i;
    // glow when he is waking
    if (aw > 0) {
      var gl = g.createRadialGradient(x, y + 10, 10, x, y + 10, 62);
      gl.addColorStop(0, rage ? 'rgba(217,72,43,' + (0.35 + (cm ? 0 : 0.15 * Math.sin(now / 110))) + ')' : 'rgba(255,190,60,' + 0.32 * aw + ')');
      gl.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gl;
      g.fillRect(x - 64, y - 54, 128, 140);
    }
    shad(x + 3, y + 28, 36, 40, 0.38);
    // lower jaw (floor art), snout, teeth
    poly([[x - 28, y + 40], [x - 24, y + 57], [x - 12, y + 62], [x + 12, y + 62], [x + 24, y + 57], [x + 28, y + 40]], C.boneD, INK, 2.2);
    g.strokeStyle = 'rgba(42,26,18,.5)';
    g.lineWidth = 1;
    line(x, y + 50, x, y + 61);
    for (i = -2; i <= 2; i++) poly([[x + i * 8 - 2.4, y + 52], [x + i * 8 + 2.4, y + 52], [x + i * 8, y + 48]], C.cream, INK, 1);
    var gr = g.createLinearGradient(x - 28, 0, x + 28, 0);
    gr.addColorStop(0, '#f7eed6');
    gr.addColorStop(0.55, C.bone);
    gr.addColorStop(1, '#d6c49a');
    poly([[x - 22, y + 2], [x + 22, y + 2], [x + 27, y + 36], [x + 24, y + 45], [x - 24, y + 45], [x - 27, y + 36]], gr, INK, 2.4);
    for (i = -3; i <= 3; i++) {
      var tw = i === 0 ? 3.6 : 3.2,
        tx = x + i * 6.8,
        big = Math.abs(i) < 2 ? 12 : 9;
      poly([[tx - tw, y + 44], [tx + tw, y + 44], [tx + (i > 0 ? 0.6 : i < 0 ? -0.6 : 0), y + 44 + big]], C.cream, INK, 1.4);
    }
    // nostrils and snout ridges
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(x - 8, y + 36, 3.2, 2.1, 0.4, 0, TAU);
    g.ellipse(x + 8, y + 36, 3.2, 2.1, -0.4, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(122,96,56,.7)';
    g.lineWidth = 1.2;
    line(x - 4, y + 12, x - 8, y + 30);
    line(x + 4, y + 12, x + 8, y + 30);
    // the cranium: a raised dome over the collision circle
    var z = 10 + sf * 5,
      r = k.r;
    disc(x, y + 1, r + 3, INK);
    g.fillStyle = '#cbb98c';
    for (i = 0; i <= 4; i++) {
      g.beginPath();
      g.arc(x, y - (z * i) / 4, r, 0, TAU);
      g.fill();
    }
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(x, y - z, r, 0, TAU);
    g.stroke();
    var cy = y - z,
      dg = g.createRadialGradient(x - 8, cy - 10, 2, x, cy, r);
    dg.addColorStop(0, '#fffaf0');
    dg.addColorStop(0.6, C.bone);
    dg.addColorStop(1, '#cdbb92');
    g.beginPath();
    g.arc(x, cy, r - 0.5, 0, TAU);
    g.fillStyle = dg;
    g.fill();
    // sagittal ridge and cracks
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(122,96,56,.8)';
    g.lineWidth = 1.6;
    line(x - 3, cy - 20, x - 4, cy - 2);
    line(x + 3, cy - 20, x + 4, cy - 2);
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(x + 10, cy - 17);
    g.lineTo(x + 14, cy - 11);
    g.lineTo(x + 11, cy - 6);
    g.stroke();
    // brow ridges and eyes
    var ec = rage ? '#ff3a1c' : mixCol('#7a5a24', '#ffb02e', aw);
    for (i = -1; i <= 1; i += 2) {
      var ex = x + i * 11.5,
        ey = cy + 5;
      g.save();
      g.beginPath();
      g.ellipse(ex, ey, 7.6, 6.2, i * 0.15, 0, TAU);
      g.fillStyle = INK;
      g.fill();
      g.clip();
      var eg = g.createRadialGradient(ex, ey, 0, ex, ey, 6.5);
      eg.addColorStop(0, '#fff6c8');
      eg.addColorStop(0.35, ec);
      eg.addColorStop(1, rage ? '#6a0e08' : '#2a1608');
      g.fillStyle = eg;
      g.globalAlpha = 0.25 + 0.75 * Math.min(1, aw * 1.4 + (rage ? 1 : 0) + flash);
      g.beginPath();
      g.arc(ex, ey + 0.5, 5.2, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      // eyelid: sleepy when Old Rex is calm
      var lid = rage ? 0.12 : 0.62 - aw * 0.5;
      g.fillStyle = '#b9a67a';
      g.fillRect(ex - 9, ey - 8, 18, 4 + lid * 11);
      g.restore();
      g.strokeStyle = INK;
      g.lineWidth = 3;
      line(ex - i * 9, ey - (rage ? 9 : 5.5), ex + i * 7, ey - (rage ? 3.2 : 5.2));
      g.strokeStyle = 'rgba(244,234,210,.6)';
      g.lineWidth = 0.8;
      line(ex - i * 9, ey - (rage ? 10.2 : 6.6), ex + i * 7, ey - (rage ? 4.4 : 6.4));
    }
    if (flash > 0.05) {
      g.globalAlpha = flash * 0.55;
      disc(x, cy, r - 0.5, '#ffffff');
      g.globalAlpha = 1;
      if (!cm) {
        g.strokeStyle = C.cream;
        g.lineWidth = 3;
        g.globalAlpha = flash;
        g.beginPath();
        g.arc(x, y, r + 4 + (1 - flash) * 22, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    if (fl.tail > 0.05 && !cm) {
      g.globalAlpha = fl.tail;
      g.strokeStyle = C.yel;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, r + 8, 0.3, 2.8);
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  function drawBumpers(g, now) {
    var i,
      B = sim.bumpers,
      s = sim.st,
      cm = calm();
    for (i = 0; i < B.length; i++) {
      var b = B[i];
      shad(b.x + 3, b.y + 8, b.r + 7, b.r * 0.62, 0.42);
    }
    for (i = 0; i < B.length; i++) {
      var b2 = B[i],
        f = cm ? 0 : fl.bumper[i],
        z = 12 + (cm ? 0 : f * 7),
        x = b2.x,
        y = b2.y,
        r = b2.r,
        j;
      disc(x, y + 1, r + 3, INK);
      for (j = 0; j <= 4; j++) disc(x, y - (12 * j) / 4, r, j % 2 ? '#8a4a24' : '#7a3d1d');
      // strata stripes on the side
      g.strokeStyle = 'rgba(255,200,130,.28)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(x, y - 4, r - 0.5, 0.35, Math.PI - 0.35);
      g.stroke();
      disc(x, y - z, r + 1.6, INK);
      var top = f > 0.05 ? mixCol('#e0954a', '#ffd95a', Math.min(1, f * 1.3)) : '#e0954a';
      disc(x, y - z, r - 0.4, top);
      disc(x, y - z, r * 0.64, f > 0.05 ? '#fff0b0' : '#eeb066');
      disc(x - 3, y - z - 3, r * 0.3, 'rgba(255,248,220,.55)');
      // cracks and a stone facet
      g.strokeStyle = 'rgba(100,46,18,.7)';
      g.lineWidth = 1.4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - r * 0.9, y - z + 3 + i);
      g.lineTo(x - r * 0.45, y - z + 1);
      g.lineTo(x - r * 0.3, y - z + 6);
      g.moveTo(x + r * 0.35, y - z - r * 0.8);
      g.lineTo(x + r * 0.5, y - z - r * 0.3);
      g.lineTo(x + r * 0.85, y - z - r * 0.2);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(x, y - z, r * 0.64, 0, TAU);
      g.stroke();
      if (f > 0.05 && !cm) {
        g.strokeStyle = C.yel;
        g.globalAlpha = f;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y - z, r + 3 + (1 - f) * 14, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      }
      if (s.skill) {
        g.strokeStyle = C.yel;
        g.globalAlpha = cm ? 1 : 0.55 + 0.45 * Math.sin(now / 130);
        g.lineWidth = 3;
        g.setLineDash([5, 4]);
        g.beginPath();
        g.arc(x, y - 6, r + 6, 0, TAU);
        g.stroke();
        g.setLineDash([]);
        g.globalAlpha = 1;
        star4(x, y - z - r - 10, 5.5, C.yel);
      }
    }
  }

  function drawDrill(g, now) {
    var s = sim.drill,
      sp = sim.spinners[0],
      c = Math.cos(sp.a),
      sn = Math.sin(sp.a),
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
    g.strokeStyle = 'rgba(42,26,18,.85)';
    g.lineWidth = 3;
    lift(s.x - s.w, s.y, za);
    line(s.x - s.w, s.y, LX, LY);
    lift(s.x + s.w, s.y, za);
    line(s.x + s.w, s.y, LX, LY);
    g.strokeStyle = C.boneD;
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
    g.fillStyle = sn >= 0 ? C.yel : C.terra;
    g.globalAlpha = 0.6 + 0.4 * Math.abs(c);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.stroke();
    // drill stripes
    g.strokeStyle = INK;
    g.lineWidth = 1.3;
    lift(s.x - s.w, (y1 + y2) / 2, (z1 + z2) / 2);
    ax = LX;
    ay = LY;
    lift(s.x + s.w, (y1 + y2) / 2, (z1 + z2) / 2);
    g.setLineDash([4, 4]);
    line(ax, ay, LX, LY);
    g.setLineDash([]);
    lift(s.x - s.w, s.y, za);
    disc(LX, LY, 3, C.cream);
    g.strokeStyle = INK;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(LX, LY, 3, 0, TAU);
    g.stroke();
    lift(s.x + s.w, s.y, za);
    disc(LX, LY, 3, C.cream);
    g.beginPath();
    g.arc(LX, LY, 3, 0, TAU);
    g.stroke();
  }

  function bat(g, px, py, tx, ty, r0, r1, z) {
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
    hull(0, '#28120a', null);
    g.restore();
    g.globalAlpha = 1;
    hull(0, INK, INK, 3.2);
    for (j = 1; j <= n; j++) hull((z * j) / n, j < n ? '#a98d5e' : null, j < n ? INK : null, 0.6);
    hull(z, INK, INK, 2.6);
    g.save();
    g.translate(0, 0);
    // lit top, tapered, a little smaller than the footprint
    g.beginPath();
    g.arc(px, py - z, r0 - 1.4, th + 1.5708, th + 4.7124);
    g.arc(tx, ty - z, r1 - 1.4, th - 1.5708, th + 1.5708);
    g.closePath();
    var gr = g.createLinearGradient(px, py - z - r0, px, py - z + r0);
    gr.addColorStop(0, '#fffaf0');
    gr.addColorStop(0.5, '#f4ead2');
    gr.addColorStop(1, '#d4c29a');
    g.fillStyle = gr;
    g.fill();
    g.clip();
    // joints like a bone
    g.strokeStyle = 'rgba(138,100,52,.55)';
    g.lineWidth = 1.2;
    var d = Math.sqrt((tx - px) * (tx - px) + (ty - py) * (ty - py));
    for (j = 1; j <= 2; j++) {
      var fx = px + ((tx - px) * j) / 3,
        fy = py + ((ty - py) * j) / 3 - z;
      line(fx - Math.sin(th) * r0, fy + Math.cos(th) * r0, fx + Math.sin(th) * r0, fy - Math.cos(th) * r0);
    }
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 1.4;
    line(px + Math.cos(th) * 3 + Math.sin(th) * r0 * 0.45, py - z - Math.cos(th) * r0 * 0.45 + Math.sin(th) * 0, tx - Math.cos(th) * 4 + Math.sin(th) * r1 * 0.4, ty - z - Math.cos(th) * r1 * 0.4);
    g.restore();
    disc(px, py - z, 4.6, INK);
    disc(px, py - z, 3.3, C.terra);
    disc(px - 0.6, py - z - 0.8, 1.2, C.cream);
  }
  function drawFlippers(g) {
    var i,
      F = sim.flippers;
    for (i = 0; i < F.length; i++) {
      var f = F[i],
        tp = sim.tip(f),
        sm = f.upper ? 0.82 : 1;
      bat(g, f.px, f.py, tp.x, tp.y, 7.4 * sm, 4.6 * sm, 6);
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
    g.strokeStyle = '#d6dde0';
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = INK;
    g.fillRect(x - 12, ty - 1, 24, 8);
    g.fillStyle = c > 0.7 ? C.yel : C.terra;
    g.fillRect(x - 10, ty, 20, 5);
    g.fillStyle = 'rgba(255,240,205,.6)';
    g.fillRect(x - 10, ty, 20, 1.4);
    g.restore();
  }

  function drawBall(b) {
    var held = !!b.hole,
      z = held ? 2 : b.h * ZR + 5,
      sc = held ? 0.86 : 1;
    if (b.h > 0.02) shad(b.x + 3 + b.h * 8, b.y + 4 + b.h * 15, 11 + b.h * 6, 7 + b.h * 4, 0.45 - 0.14 * b.h);
    else shad(b.x + 2, b.y + 3.5, 11, 8, 0.45);
    lift(b.x, b.y, z);
    ctx.drawImage(ballSpr, LX - 11.5 * sc, LY - 12.6 * sc, 23 * sc, 25.2 * sc);
  }

  /* the Rope Bridge: planks up to the crest, then a rope chute down the left side */
  function drawBridge(g, now) {
    var r = sim.ramp,
      S = bridge,
      n = S.length,
      i,
      P = [],
      cu = r.crest,
      hw = 11;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // soft shadow on the floor, drifting away from the wire as it climbs
    var pass,
      sh = [
        [16, 0.1],
        [10, 0.13]
      ];
    for (pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (i = 0; i < n; i++) g.lineTo(S[i].x + 2 + S[i].h * 9, S[i].y + 3 + S[i].h * 14);
      g.strokeStyle = 'rgba(50,20,4,' + sh[pass][1] + ')';
      g.lineWidth = sh[pass][0];
      g.stroke();
    }
    for (i = 0; i < n; i++) {
      lift(S[i].x, S[i].y, S[i].h * ZR);
      P.push({ x: LX, y: LY, u: S[i].u, h: S[i].h, gx: S[i].x, gy: S[i].y });
    }
    // stakes holding the bridge up
    for (i = 0; i < n; i += 7) {
      if (P[i].h < 0.45) continue;
      g.strokeStyle = INK;
      g.lineWidth = 3.8;
      line(P[i].gx, P[i].gy, P[i].x, P[i].y + 2);
      g.strokeStyle = '#8a5a30';
      g.lineWidth = 2;
      line(P[i].gx, P[i].gy, P[i].x, P[i].y + 2);
      disc(P[i].gx, P[i].gy, 3.2, INK);
      disc(P[i].gx, P[i].gy, 1.8, '#c89560');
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
    for (i = 0; i <= m; i++) {
      N = nrm(i);
      Lp.push([P[i].x + N[0] * hw, P[i].y + N[1] * hw]);
      Rp.push([P[i].x - N[0] * hw, P[i].y - N[1] * hw]);
    }
    function deck(dy, fill, stroke) {
      g.beginPath();
      for (i = 0; i <= m; i++) g.lineTo(Lp[i][0], Lp[i][1] + dy);
      for (i = m; i >= 0; i--) g.lineTo(Rp[i][0], Rp[i][1] + dy);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = 2.4;
        g.stroke();
      }
    }
    deck(4, '#5a3418', INK);
    deck(0, '#c08a52', INK);
    // planks
    for (i = 1; i < m; i++) {
      g.strokeStyle = i % 2 ? 'rgba(70,36,14,.8)' : 'rgba(255,226,170,.35)';
      g.lineWidth = 1.2;
      line(Lp[i][0], Lp[i][1], Rp[i][0], Rp[i][1]);
    }
    // the rope chute after the crest, with rungs
    var ropeL = [],
      ropeR = [];
    for (i = m; i < n; i++) {
      N = nrm(i);
      ropeL.push([P[i].x + N[0] * 8, P[i].y + N[1] * 8 - 2]);
      ropeR.push([P[i].x - N[0] * 8, P[i].y - N[1] * 8 - 2]);
    }
    // the cable the ball rides on, under it
    g.beginPath();
    for (i = m; i < n; i++) g.lineTo(P[i].x, P[i].y + 1);
    g.strokeStyle = 'rgba(40,18,6,.35)';
    g.lineWidth = 4;
    g.stroke();
    for (i = 0; i < ropeL.length; i += 2) {
      g.strokeStyle = INK;
      g.lineWidth = 3;
      line(ropeL[i][0], ropeL[i][1] + 2, ropeR[i][0], ropeR[i][1] + 2);
      g.strokeStyle = '#a07a40';
      g.lineWidth = 1.5;
      line(ropeL[i][0], ropeL[i][1] + 2, ropeR[i][0], ropeR[i][1] + 2);
    }
    function rope(pts) {
      g.beginPath();
      for (i = 0; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.strokeStyle = INK;
      g.lineWidth = 4.8;
      g.stroke();
      g.strokeStyle = '#dcb86e';
      g.lineWidth = 3;
      g.stroke();
      g.strokeStyle = '#9a7236';
      g.lineWidth = 3;
      g.setLineDash([2, 3.5]);
      g.stroke();
      g.setLineDash([]);
    }
    rope(ropeL);
    rope(ropeR);
    // deck-side hand ropes on the planks, held up by short posts
    var hl = [],
      hr = [];
    for (i = 0; i <= m; i++) {
      hl.push([Lp[i][0], Lp[i][1] - 5]);
      hr.push([Rp[i][0], Rp[i][1] - 5]);
    }
    for (i = 0; i <= m; i += 3) {
      g.strokeStyle = INK;
      g.lineWidth = 3.4;
      line(Lp[i][0], Lp[i][1], hl[i][0], hl[i][1]);
      line(Rp[i][0], Rp[i][1], hr[i][0], hr[i][1]);
      g.strokeStyle = '#8a5a30';
      g.lineWidth = 1.8;
      line(Lp[i][0], Lp[i][1], hl[i][0], hl[i][1]);
      line(Rp[i][0], Rp[i][1], hr[i][0], hr[i][1]);
    }
    rope(hl);
    rope(hr);
    // lit planks under a ball: a faint moving glow when a ball rides
    var rid = false;
    for (i = 0; i < sim.balls.length; i++) if (sim.balls[i].rp === 0) rid = true;
    if (rid && !calm()) {
      g.globalAlpha = 0.25 + 0.15 * Math.sin(now / 120);
      g.beginPath();
      for (i = 0; i < n; i++) g.lineTo(P[i].x, P[i].y);
      g.strokeStyle = C.yel;
      g.lineWidth = 2;
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  function drawLoopChase(g, now) {
    var any = false,
      i;
    for (i = 0; i < sim.balls.length; i++) if (sim.balls[i].rp === 1) any = true;
    if (!any && fl.loop <= 0.02) return;
    var S = loopS,
      d = calm() ? 0 : (now / 14) % 46,
      acc = 0,
      next = d;
    g.globalAlpha = any ? 1 : fl.loop;
    for (i = 1; i < S.length; i++) {
      var dx = S[i].x - S[i - 1].x,
        dy = S[i].y - S[i - 1].y;
      acc += Math.sqrt(dx * dx + dy * dy);
      if (acc >= next) {
        next += 46;
        chevron(g, S[i].x, S[i].y, Math.atan2(dy, dx), 6, C.yel, INK);
      }
    }
    g.globalAlpha = 1;
  }

  // a ptero seen from above, head toward the player; flap runs 0..2pi
  function drawPtero(g, x, y, sc, flap, tilt, body, wing, ink) {
    var s,
      a = Math.sin(flap),
      span = 27 * (0.62 + 0.38 * Math.cos(a * 0.9)),
      tipY = -5 - a * 12;
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(sc, sc);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (s = -1; s <= 1; s += 2) {
      g.beginPath();
      g.moveTo(s * 3, -5);
      g.lineTo(s * (4 + span), tipY);
      g.quadraticCurveTo(s * (span * 0.78), tipY + 9, s * (span * 0.55), tipY + 11 + a * 2);
      g.quadraticCurveTo(s * (span * 0.34), tipY + 13 + a * 3, s * (span * 0.22), 9);
      g.lineTo(s * 4, 9);
      g.closePath();
      g.fillStyle = wing;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = ink;
      g.stroke();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(255,240,205,.6)';
      line(s * 4, -4, s * (4 + span), tipY);
      line(s * span * 0.55, tipY + 3, s * span * 0.52, tipY + 10);
    }
    // tail kite, body, head, beak, crest
    poly([[0, -12], [-3.2, -17], [0, -23], [3.2, -17]], body, ink, 1.6);
    g.beginPath();
    g.ellipse(0, 0, 6, 10.5, 0, 0, TAU);
    g.fillStyle = body;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = ink;
    g.stroke();
    poly([[-2.8, 14], [2.8, 14], [0, 28]], '#e8b56a', ink, 1.8);
    g.beginPath();
    g.ellipse(0, 11, 4.8, 4.4, 0, 0, TAU);
    g.fillStyle = body;
    g.fill();
    g.stroke();
    poly([[-2.6, 8], [2.6, 8], [0, -6]], '#d9482b', ink, 1.4);
    disc(-2.3, 11, 1.2, ink);
    disc(2.3, 11, 1.2, ink);
    g.restore();
  }

  function drawPteroShadow(g) {
    var p = sim.ptero;
    if (p.off) return;
    shad(p.x + 8, p.y + 30, 24, 8, 0.28);
  }
  function drawPteroBody(g, now) {
    var p = sim.ptero,
      cm = calm();
    if (p.off) {
      // an empty nest mark where it will be back
      g.globalAlpha = 0.3;
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.ellipse(p.x, p.y + 6, 9, 5, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.ellipse(p.x, p.y + 3, 3.6, 4.6, 0, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
      return;
    }
    lift(p.x, p.y, 28);
    var pop = cm ? 0 : fl.pteroIn,
      flap = cm ? 0.6 : now / 95;
    drawPtero(g, LX, LY, 1 + pop * 0.3, flap, p.dir * 0.18, '#c9772e', '#3aa7a0', INK);
  }

  function drawTags(g, now) {
    var s = sim.st,
      cm = calm(),
      v = sim.geyser;
    if (s.save > 0) {
      var w = 78,
        al = cm ? 1 : 0.8 + 0.2 * Math.sin(now / 200);
      g.globalAlpha = al;
      pill(v.x - w / 2, 702, w, 15, INK);
      pill(v.x - w / 2 + 1.5, 703.5, w - 3, 12, C.teal);
      txt(g, 'BALL SAVER', v.x, 710, 11, FB, C.cream, INK, 0, 'center', w - 8, '700');
      g.globalAlpha = 1;
    }
    if (s.gold > 0) {
      var tg = 'GOLD RUSH x2 ' + Math.ceil(s.gold) + 's',
        tw = 104;
      pill(v.x - tw / 2 - 1.5, 599.5, tw + 3, 19, INK);
      pill(v.x - tw / 2, 601, tw, 16, C.yel);
      txt(g, tg, v.x, 609, 12, FB, INK, null, 0, 'center', tw - 10, '700');
    }
    if (s.weather) {
      var wt = weatherText(s, true),
        ww = 128;
      pill(v.x - ww / 2 - 1.5, 623.5, ww + 3, 19, INK);
      pill(v.x - ww / 2, 625, ww, 16, WEATHER[s.weather].col);
      txt(g, wt, v.x, 633, 12, FB, C.cream, null, 0, 'center', ww - 10, '700');
    }
  }

  /* ---------- the open dig's shot, weather and the nest ---------- */
  var WEATHER = {
    storm: { name: 'SANDSTORM', col: '#b8651f' },
    flood: { name: 'FLASH FLOOD', col: '#2f7fb8' },
    meteor: { name: 'METEOR SHOWER', col: '#b32d1a' }
  };
  function weatherText(s, long) {
    var w = WEATHER[s.weather];
    if (!w) return '';
    return w.name + (long && s.weather === 'storm' ? ' x' + sim.weatherDef.storm : '') + ' ' + Math.ceil(s.weatherT) + 's';
  }
  // what the open dig asks for: {title, sub, bar, pips: [fill colours or null], kind}
  function digView() {
    var s = sim.st,
      d = sim.digs[s.bones],
      name,
      v = { title: '', sub: '', bar: null, pips: [], kind: '' },
      i;
    if (!d) return v;
    name = sim.bones[s.bones].toUpperCase();
    v.kind = d.kind;
    if (d.kind === 'loop') {
      v.title = name + ': ' + d.need + ' CANYON LOOPS';
      for (i = 0; i < d.need; i++) v.pips.push(i < s.dig ? C.teal : null);
    } else if (d.kind === 'rex') {
      v.title = name + ': HIT OLD REX';
      for (i = 0; i < d.need; i++) v.pips.push(i < s.dig ? C.yel : null);
    } else if (d.kind === 'ptero') {
      v.title = name + ': HIT THE PTERO';
      v.bar = { n: Math.min(s.dig, d.need), of: d.need, text: 'OR ' + d.need + ' BOULDER HITS: ' + Math.min(s.dig, d.need) + '/' + d.need };
    } else if (d.kind === 'layers' && !s.pitLit) {
      v.title = name + ': BREAK THE ROCK LAYERS';
      for (i = 0; i < 3; i++) v.pips.push(s.layers[i] ? LAYER_TOP[i] : null);
      v.sub = 'THEN DROP IN THE DIG PIT';
    } else {
      v.title = name + ': DROP IN THE DIG PIT';
      v.sub = d.kind === 'pit' ? 'THE ROCK LAYERS FALL ON THEIR OWN' : 'THE ROCK LAYERS ARE DOWN';
    }
    return v;
  }
  function ring(g, x, y, r, pu, w) {
    g.lineWidth = w + 2.5;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(x, y, r + pu * 3, 0, TAU);
    g.stroke();
    g.lineWidth = w;
    g.strokeStyle = C.yel;
    g.beginPath();
    g.arc(x, y, r + pu * 3, 0, TAU);
    g.stroke();
  }
  // makes the open dig's shot easy to find: an arrow or a ring that pulses (steady in calm mode)
  function drawTargets(g, now) {
    var s = sim.st,
      d = sim.digs[s.bones],
      cm = calm(),
      pu = cm ? 1 : 0.5 + 0.5 * Math.sin(now / 190),
      bob = cm ? 0 : Math.sin(now / 190) * 4,
      i,
      L,
      ang,
      ux,
      uy;
    if (!d || s.wiz || s.wizLit) return;
    g.globalAlpha = cm ? 1 : 0.7 + 0.3 * pu;
    if (d.kind === 'loop') {
      arrow(g, 45, 342 - bob, -1.5708, 30, 10, C.yel, INK);
    } else if (d.kind === 'rex') {
      ring(g, sim.skull.x, sim.skull.y, sim.skull.r + 9, pu, 2.5);
    } else if (d.kind === 'ptero') {
      if (!sim.ptero.off) ring(g, sim.ptero.x, sim.ptero.y, sim.ptero.r + 8, pu, 2.5);
      for (i = 0; i < sim.bumpers.length; i++) ring(g, sim.bumpers[i].x, sim.bumpers[i].y, sim.bumpers[i].r + 6, pu, 1.8);
    } else if (d.kind === 'layers' && !s.pitLit) {
      L = sim.rockLane;
      ang = Math.atan2(L.a1.y - L.a0.y, L.a1.x - L.a0.x);
      ux = Math.cos(ang);
      uy = Math.sin(ang);
      arrow(g, (L.a0.x + L.b0.x) / 2 + ux * (13 + bob), (L.a0.y + L.b0.y) / 2 + uy * (13 + bob), ang, 28, 9, C.yel, INK);
    }
    g.globalAlpha = 1;
  }
  // light, cheap effects: a few strokes each, no gradients
  function drawWeather(g, now) {
    var s = sim.st,
      cm = calm(),
      i,
      x,
      y,
      ph,
      v;
    if (!s.weather) return;
    if (s.weather === 'storm') {
      if (cm) return;
      g.strokeStyle = 'rgba(150,84,36,.6)';
      g.lineWidth = 2;
      g.beginPath();
      for (i = 0; i < 14; i++) {
        x = ((rnd(i + 500) * 520 + now * (0.12 + rnd(i + 540) * 0.1)) % 520) - 60;
        y = 30 + rnd(i + 520) * 650 + Math.sin(now / 500 + i) * 6;
        g.moveTo(x, y);
        g.lineTo(x + 26 + rnd(i + 560) * 22, y + 3);
      }
      g.stroke();
    } else if (s.weather === 'flood') {
      v = sim.geyser;
      g.strokeStyle = '#56b4f0';
      g.lineWidth = 2.6;
      for (i = 0; i < 3; i++) {
        ph = cm ? 0.3 + i * 0.25 : (now / 1800 + i / 3) % 1;
        g.globalAlpha = cm ? 0.6 : 1 - ph;
        g.beginPath();
        g.ellipse(v.x, v.y, 22 + ph * 34, 8 + ph * 13, 0, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
    } else if (s.weather === 'meteor') {
      if (cm) return;
      for (i = 0; i < 4; i++) {
        ph = (now / 1500 + i * 0.26) % 1;
        x = 70 + rnd(i + 600) * 260 + ph * 60;
        y = ph * 700 - 20;
        g.strokeStyle = 'rgba(42,26,18,.55)';
        g.lineWidth = 5;
        line(x - 30, y - 50, x, y);
        g.strokeStyle = '#ff9a3c';
        g.lineWidth = 2.6;
        line(x - 30, y - 50, x, y);
        disc(x, y, 4, '#fff1b8');
      }
    }
  }
  // the nest in the 30 px strip: NEST and one egg slot per egg; a hatchling hops out when one hatches
  function hudNest(g, x, y, now) {
    var s = sim.st,
      need = sim.nestDef.need,
      i,
      ex,
      on,
      hp = fl.hatch;
    txt(g, 'NEST', x, y, 12, FB, C.cream, INK, 2.6, 'left', 30, '700');
    for (i = 0; i < need; i++) {
      ex = x + 36 + i * 11;
      on = i < s.nest;
      g.beginPath();
      g.ellipse(ex, y, 4.4, 5.8, 0, 0, TAU);
      g.fillStyle = on ? C.cream : 'rgba(0,0,0,.4)';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = on ? INK : 'rgba(251,240,214,.6)';
      if (!on) g.setLineDash([2, 2]);
      g.stroke();
      g.setLineDash([]);
    }
    if (hp > 0.02 && !calm()) {
      // the little hatchling, hopping up over the nest as it fades
      var u = 1 - hp;
      g.globalAlpha = Math.min(1, hp * 1.6);
      disc(x + 47, y - 3 - Math.sin(u * 3.1416) * 6, 6.5, C.yel);
      g.lineWidth = 1.5;
      g.strokeStyle = INK;
      g.beginPath();
      g.arc(x + 47, y - 3 - Math.sin(u * 3.1416) * 6, 6.5, 0, TAU);
      g.stroke();
      disc(x + 45, y - 4.5 - Math.sin(u * 3.1416) * 6, 1.1, INK);
      disc(x + 49, y - 4.5 - Math.sin(u * 3.1416) * 6, 1.1, INK);
      g.globalAlpha = 1;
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
    drawLamps(g, now);
    drawGeyser(g, now);
    drawLayers(g, now);
    drawPit(g, now);
    drawRex(g, now);
    drawPteroShadow(g);
    drawBumpers(g, now);
    drawDrill(g, now);
    drawFlippers(g);
    drawPlunger(g, now);
    drawTags(g, now);
    drawTargets(g, now);
    for (i = 0; i < sim.balls.length; i++) {
      b = sim.balls[i];
      if (b.rp !== 0) drawBall(b);
    }
    drawLoopChase(g, now);
    drawBridge(g, now);
    for (i = 0; i < sim.balls.length; i++) {
      b = sim.balls[i];
      if (b.rp === 0) drawBall(b);
    }
    drawPteroBody(g, now);
    drawDust();
    drawWeather(g, now);
    drawSparkles(now);
  }

  /* ---------- the backglass strip ---------- */
  function mesa(g, x, base, w, h, col, edge) {
    // flat topped rock with steps
    var st = h * 0.28;
    g.beginPath();
    g.moveTo(x - w * 0.5, base);
    g.lineTo(x - w * 0.46, base - st);
    g.lineTo(x - w * 0.36, base - st);
    g.lineTo(x - w * 0.32, base - h);
    g.lineTo(x + w * 0.3, base - h);
    g.lineTo(x + w * 0.35, base - st * 1.5);
    g.lineTo(x + w * 0.46, base - st * 1.5);
    g.lineTo(x + w * 0.5, base);
    g.closePath();
    g.fillStyle = col;
    g.fill();
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    g.strokeStyle = edge;
    g.stroke();
    g.strokeStyle = 'rgba(42,26,18,.25)';
    g.lineWidth = 1;
    line(x - w * 0.42, base - st * 0.6, x + w * 0.42, base - st * 0.6);
    line(x - w * 0.3, base - h * 0.62, x + w * 0.3, base - h * 0.62);
  }
  function panorama(g, w, h, now) {
    var cm = calm(),
      i,
      gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2f7fb8');
    gr.addColorStop(0.5, '#7cc0d8');
    gr.addColorStop(0.85, '#f7d98c');
    gr.addColorStop(1, '#f2b45a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // sun with rays
    var sx = w * 0.62,
      sy = h * 0.72,
      sr = h * 0.3;
    g.save();
    g.translate(sx, sy);
    g.rotate(cm ? 0 : now / 14000);
    g.fillStyle = 'rgba(255,236,150,.22)';
    for (i = 0; i < 14; i++) {
      var a = (i * TAU) / 14;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, w, a, a + TAU / 28);
      g.closePath();
      g.fill();
    }
    g.restore();
    disc(sx, sy, sr + 3, 'rgba(255,230,120,.4)');
    disc(sx, sy, sr, C.yel);
    // soft clouds
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (i = 0; i < 3; i++) {
      var cx = ((i * w) / 3 + (cm ? 40 : now / 600) * (0.5 + i * 0.2) + 30) % (w + 80) - 40,
        cy = h * (0.2 + i * 0.12);
      g.beginPath();
      g.ellipse(cx, cy, 16, 4.2, 0, 0, TAU);
      g.ellipse(cx + 8, cy - 3, 9, 4, 0, 0, TAU);
      g.fill();
    }
    // mesas: far, then near
    mesa(g, w * 0.46, h * 0.86, w * 0.16, h * 0.46, '#d98c52', 'rgba(42,26,18,.6)');
    mesa(g, w * 0.82, h * 0.86, w * 0.2, h * 0.58, '#d98c52', 'rgba(42,26,18,.6)');
    mesa(g, w * 0.97, h * 0.86, w * 0.16, h * 0.4, '#c0623a', INK);
    mesa(g, w * 0.64, h * 0.92, w * 0.18, h * 0.32, '#b5522b', INK);
    mesa(g, w * 0.36, h * 0.94, w * 0.14, h * 0.26, '#b5522b', INK);
    g.fillStyle = '#e2b66a';
    g.fillRect(0, h * 0.86, w, h * 0.14);
    g.strokeStyle = INK;
    g.lineWidth = 1.5;
    line(0, h * 0.86, w, h * 0.86);
    // halftone on the sky
    g.fillStyle = 'rgba(20,50,90,.14)';
    g.beginPath();
    var x,
      y;
    for (y = 3; y < h * 0.4; y += 5)
      for (x = (y / 5) % 2 ? 4 : 1.5; x < w; x += 5) {
        g.moveTo(x + 1, y);
        g.arc(x, y, 1, 0, TAU);
      }
    g.fill();
    // a ptero crossing far away
    var px = cm ? w * 0.72 : ((now / 40) % (w + 60)) - 30;
    drawPtero(g, px, h * 0.3, 0.32, cm ? 0.5 : now / 160, -1.57 * 0 + 0.1, '#2a1a12', '#2a1a12', '#2a1a12');
  }

  // five bones of one small skeleton, side view facing right, in a 100 x 56 box
  function bonePath(g, pts, w, ghost) {
    var i;
    g.beginPath();
    for (i = 0; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (ghost) {
      g.strokeStyle = 'rgba(251,240,214,.8)';
      g.lineWidth = 1.3;
      g.setLineDash([1.6, 2.4]);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.strokeStyle = INK;
      g.lineWidth = w + 2;
      g.stroke();
      g.strokeStyle = C.bone;
      g.lineWidth = w;
      g.stroke();
    }
  }
  function vert(g, x, y, rx, ry, ghost) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (ghost) {
      g.strokeStyle = 'rgba(251,240,214,.55)';
      g.lineWidth = 1;
      g.setLineDash([1.4, 2]);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.fillStyle = C.bone;
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 1.3;
      g.stroke();
    }
  }
  function boneTail(g, gh) {
    var i,
      t;
    for (i = 0; i < 9; i++) {
      t = i / 8;
      var x = (1 - t) * (1 - t) * 40 + 2 * (1 - t) * t * 20 + t * t * 2,
        y = (1 - t) * (1 - t) * 24 + 2 * (1 - t) * t * 36 + t * t * 44;
      vert(g, x, y, 3.8 - t * 2.6, 3.2 - t * 2, gh);
    }
    // hip
    bonePath(g, [[36, 20], [43, 19], [46, 25]], 3.2, gh);
  }
  function boneLegs(g, gh) {
    bonePath(g, [[42, 26], [51, 37], [44, 49]], 3.4, gh);
    bonePath(g, [[44, 49], [56, 53]], 2.8, gh);
    bonePath(g, [[48, 27], [57, 36], [51, 48]], 2.4, gh && true);
    bonePath(g, [[51, 48], [61, 51]], 2.2, gh);
  }
  function boneRibs(g, gh) {
    var i;
    bonePath(g, [[46, 21], [58, 19], [70, 17]], 2.8, gh);
    for (i = 0; i < 5; i++) {
      var x = 49 + i * 5;
      bonePath(g, [[x, 21 - i * 0.5], [x + 3, 28 - Math.abs(i - 2) * 1.2], [x + 1, 33 - Math.abs(i - 2) * 2.2]], 2.2, gh);
    }
  }
  function boneArms(g, gh) {
    bonePath(g, [[69, 24], [73, 31], [79, 33]], 2.8, gh);
    bonePath(g, [[79, 33], [83, 35]], 1.6, gh);
    bonePath(g, [[79, 33], [82, 31]], 1.6, gh);
  }
  function boneSkull(g, gh) {
    vert(g, 70, 17, 3, 2.6, gh);
    vert(g, 75, 15, 3, 2.6, gh);
    vert(g, 80, 13, 3, 2.6, gh);
    var sk = [[83, 10], [89, 4], [98, 5], [100, 11], [99, 16], [90, 17], [85, 19], [83, 15]];
    g.beginPath();
    for (var i = 0; i < sk.length; i++) g.lineTo(sk[i][0], sk[i][1]);
    g.closePath();
    if (gh) {
      g.strokeStyle = 'rgba(251,240,214,.55)';
      g.lineWidth = 1.1;
      g.setLineDash([1.6, 2.4]);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.fillStyle = C.bone;
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 1.5;
      g.lineJoin = 'round';
      g.stroke();
      // jaw and teeth, eye
      poly([[85, 19], [99, 17.5], [96, 22.5], [87, 23]], C.bone, INK, 1.3);
      g.fillStyle = INK;
      g.beginPath();
      g.arc(89, 9, 2.2, 0, TAU);
      g.fill();
      g.fillStyle = C.cream;
      for (i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(91 + i * 2.4, 17);
        g.lineTo(93 + i * 2.4, 17);
        g.lineTo(92 + i * 2.4, 20);
        g.fill();
      }
    }
  }
  var BONE_FN = [boneTail, boneLegs, boneRibs, boneArms, boneSkull],
    BONE_C = [
      [20, 36],
      [48, 40],
      [58, 26],
      [76, 30],
      [91, 13]
    ];
  function skeletonPanel(g, x, y, w, h, now) {
    var s = sim.st,
      cm = calm(),
      k,
      sc = Math.min((w - 12) / 100, (h - 16) / 56);
    g.save();
    rrect(g, x + 2, y + 3, w - 4, h - 6, 6);
    g.fillStyle = 'rgba(42,26,18,.5)';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    // dirt layer under the bones
    g.save();
    rrect(g, x + 2, y + 3, w - 4, h - 6, 6);
    g.clip();
    g.fillStyle = 'rgba(150,84,44,.55)';
    g.fillRect(x, y + h - 9, w, 9);
    g.restore();
    var ox = x + (w - 100 * sc) / 2,
      oy = y + (h - 56 * sc) / 2 - 1;
    for (k = 0; k < 5; k++) {
      var have = k < s.bones,
        newest = have && k === s.bones - 1 && fl.bonePop > 0.02,
        pop = cm ? 0 : fl.bonePop;
      g.save();
      g.translate(ox, oy);
      g.scale(sc, sc);
      if (newest && !cm) {
        // the newest bone pops in: overshoot then settle, with a flash
        var u = 1 - fl.bonePop,
          bs = 1 + 0.7 * Math.sin(Math.min(1, u * 2.2) * Math.PI) * (1 - u),
          bc = BONE_C[k];
        g.translate(bc[0], bc[1]);
        g.scale(bs, bs);
        g.translate(-bc[0], -bc[1]);
        g.globalAlpha = 0.35;
        star4(bc[0], bc[1], 16 * pop + 4, C.yel);
        g.globalAlpha = 1;
      }
      BONE_FN[k](g, !have);
      g.restore();
    }
    if (s.wizLit || s.wiz) {
      g.globalAlpha = cm ? 0.8 : 0.5 + 0.4 * Math.sin(now / 150);
      star4(x + w - 12, y + 12, 6, C.yel);
      g.globalAlpha = 1;
    }
    if (s.weather) {
      // weather chip along the bottom: its name and the seconds left, so it never relies on colour
      var wt = weatherText(s, false),
        ww = Math.min(w - 12, 112);
      pill(x + (w - ww) / 2 - 1.5, y + h - 21.5, ww + 3, 17, INK);
      pill(x + (w - ww) / 2, y + h - 20, ww, 14, WEATHER[s.weather].col);
      txt(g, wt, x + w / 2, y + h - 12.8, 11, FB, C.cream, null, 0, 'center', ww - 8, '700');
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
    g.fillStyle = 'rgba(42,26,18,.55)';
    g.fill();
    rrect(g, 0, 0, w, h, 8);
    g.fillStyle = b.col || C.yel;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(0, 0, w, h * 0.38);
    g.fillStyle = 'rgba(42,26,18,.1)';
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
    var dark = lum(b.col || C.yel) > 0.5,
      tc = dark ? INK : C.cream,
      hasSub = !!b.sub;
    var ts = Math.min(h * (hasSub ? 0.42 : 0.55), 26);
    txt(g, b.title || '', w / 2, hasSub ? h * 0.37 : h * 0.52, ts, FD, tc, dark ? null : INK, dark ? 0 : 3, 'center', w - 18);
    if (hasSub) txt(g, b.sub, w / 2, h * 0.76, Math.min(h * 0.24, 15), FB, tc, dark ? null : INK, dark ? 0 : 2.4, 'center', w - 20, '700');
    g.restore();
  }
  function statusPlate(g, x, y, w, h, now) {
    var s = sim.st,
      cm = calm(),
      col = 'rgba(42,26,18,.74)',
      i;
    g.save();
    g.translate(x, y);
    rrect(g, 0, 0, w, h, 8);
    if (s.mode === 'wizard') col = cm ? '#8a1f12' : 'rgba(' + (120 + Math.round(40 * Math.sin(now / 110))) + ',30,18,.92)';
    else if (s.mode === 'rampage') col = '#8a1f12';
    else if (s.wizLit) col = '#8a1f12';
    g.fillStyle = col;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.strokeStyle = 'rgba(251,240,214,.35)';
    g.lineWidth = 1;
    rrect(g, 3.5, 3.5, w - 7, h - 7, 5.5);
    g.stroke();
    if (s.mode === 'wizard') {
      var t = Math.max(0, s.wiz ? s.wiz.t : 0);
      txt(g, 'STAMPEDE', w * 0.33, h * 0.38, Math.min(h * 0.4, 24), FD, C.yel, INK, 3, 'center', w * 0.56);
      txt(g, 'SUPER JACKPOTS: ' + (s.wiz ? s.wiz.jack : 0), w * 0.33, h * 0.76, Math.min(h * 0.24, 15), FB, C.cream, null, 0, 'center', w * 0.58, '700');
      txt(g, Math.ceil(t) + 's', w * 0.82, h * 0.5, Math.min(h * 0.55, 32), FD, t < 10 && !cm && Math.floor(now / 250) % 2 ? C.red : C.cream, INK, 3.4, 'center', w * 0.28);
    } else if (s.mode === 'rampage') {
      txt(g, 'REX RAMPAGE', w / 2, h * 0.38, Math.min(h * 0.42, 25), FD, C.yel, INK, 3, 'center', w - 20);
      txt(g, 'JACKPOTS: BRIDGE, LOOP, REX', w / 2, h * 0.76, Math.min(h * 0.26, 16), FB, C.cream, null, 0, 'center', w - 20, '700');
    } else {
      var dv = digView(),
        n = dv.pips.length;
      if (s.wizLit) {
        txt(g, 'STAMPEDE IS LIT: DIG PIT', w / 2, h * 0.36, Math.min(h * 0.36, 20), FD, C.yel, INK, 3, 'center', w - 18);
        txt(g, 'FIND THE LAST BONES', w / 2, h * 0.76, Math.min(h * 0.24, 15), FB, C.cream, null, 0, 'center', w - 20, '700');
      } else {
        var two = dv.title.length > 22,
          cut = dv.title.indexOf(': ') + 1;
        if (two) {
          // a long title goes on two lines: the bone, then what to do
          txt(g, dv.title.slice(0, cut), w / 2, h * 0.2, Math.min(h * 0.2, 17), FD, C.yel, INK, 3, 'center', w - 18);
          txt(g, dv.title.slice(cut + 1), w / 2, h * 0.4, Math.min(h * 0.22, 19), FD, C.yel, INK, 3, 'center', w - 18);
        } else txt(g, dv.title, w / 2, h * 0.34, Math.min(h * 0.32, 18), FD, C.yel, INK, 3, 'center', w - 18);
        if (n) {
          // one pip for each step still to do on the open dig
          for (i = 0; i < n; i++) {
            var px = w / 2 + (i - (n - 1) / 2) * 26,
              py = h * (dv.sub ? 0.64 : 0.74);
            rrect(g, px - 10, py - 5.5, 20, 11, 4);
            g.fillStyle = dv.pips[i] || 'rgba(0,0,0,.4)';
            g.fill();
            g.lineWidth = 1.8;
            g.strokeStyle = dv.pips[i] ? INK : 'rgba(251,240,214,.6)';
            if (!dv.pips[i]) g.setLineDash([2, 2]);
            g.stroke();
            g.setLineDash([]);
          }
        }
        if (dv.bar) {
          var bw = Math.min(w - 40, 190),
            bx = (w - bw) / 2,
            by = h * 0.74 - 8;
          rrect(g, bx, by, bw, 16, 8);
          g.fillStyle = 'rgba(0,0,0,.45)';
          g.fill();
          g.save();
          rrect(g, bx, by, bw, 16, 8);
          g.clip();
          g.fillStyle = C.yel;
          g.fillRect(bx, by, bw * (dv.bar.n / dv.bar.of), 16);
          g.restore();
          rrect(g, bx, by, bw, 16, 8);
          g.lineWidth = 1.8;
          g.strokeStyle = INK;
          g.stroke();
          txt(g, dv.bar.text, w / 2, by + 8.5, 12, FB, C.cream, INK, 3, 'center', bw - 12, '700');
        }
        if (dv.sub) txt(g, dv.sub, w / 2, h * (n ? 0.88 : 0.72), Math.min(h * 0.22, 14), FB, C.cream, null, 0, 'center', w - 20, '700');
      }
    }
    g.restore();
  }
  function drawDisplay(g, w, h, now, dt) {
    var b = env.banner(),
      lw = Math.round(w * 0.34);
    ctx = g;
    g.save();
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    panorama(g, w, h, now);
    skeletonPanel(g, 0, 0, lw, h, now);
    var px = lw + 3,
      py = 5,
      pw = w - px - 5,
      ph = h - 10;
    if (b) bannerPlate(g, px, py, pw, ph, b);
    else statusPlate(g, px, py, pw, ph, now);
    g.restore();
  }

  /* ---------- the 30 px strip in the score rail ---------- */
  function skullIcon(g, x, y, s) {
    // tiny front-on skull
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.beginPath();
    g.arc(0, -1, 6.4, Math.PI, 0);
    g.lineTo(5, 3);
    g.lineTo(3.6, 7);
    g.lineTo(-3.6, 7);
    g.lineTo(-5, 3);
    g.closePath();
    g.fillStyle = C.bone;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(-2.6, 0, 1.7, 0, TAU);
    g.arc(2.6, 0, 1.7, 0, TAU);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 0.9;
    line(-1.6, 4, -1.6, 7);
    line(0, 4, 0, 7);
    line(1.6, 4, 1.6, 7);
    g.restore();
  }
  function drawHud(g, w, h, now) {
    var s = sim.st,
      cm = calm(),
      i;
    ctx = g;
    g.save();
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.textBaseline = 'middle';
    // D I N O
    for (i = 0; i < 4; i++) {
      var cx = 12 + i * 23,
        cy = 15,
        on = s.dino[i];
      disc(cx, cy, 10.5, INK);
      disc(cx, cy, 8.6, on ? C.yel : '#4a2a18');
      if (!on) {
        g.strokeStyle = 'rgba(251,240,214,.5)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, 7.4, 0, TAU);
        g.stroke();
      } else disc(cx - 2.6, cy - 3, 2.2, 'rgba(255,255,255,.7)');
      txt(g, 'DINO'.charAt(i), cx, cy + 0.6, 11, FD, on ? INK : 'rgba(251,240,214,.7)', null, 0, 'center');
      if (fl.dino[i] > 0.02 && !cm) {
        g.globalAlpha = fl.dino[i];
        g.strokeStyle = C.cream;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cy, 11 + (1 - fl.dino[i]) * 6, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    // Rex pips
    var mx = 102,
      n = Math.max(1, s.rexNeed | 0);
    skullIcon(g, mx + 7, 14, 1.05);
    for (i = 0; i < n; i++) {
      var on2 = i < s.rexHits,
        px = mx + 21 + i * 11.5,
        rage = s.mode === 'rampage' || s.mode === 'wizard';
      disc(px, 15, 5.2, INK);
      disc(px, 15, 3.8, rage ? C.red : on2 ? C.yel : '#4a2a18');
      if (!on2 && !rage) {
        g.strokeStyle = 'rgba(251,240,214,.5)';
        g.lineWidth = 0.9;
        g.beginPath();
        g.arc(px, 15, 3.8, 0, TAU);
        g.stroke();
      }
    }
    // loops toward gold, gold timer, extra ball
    var rx0 = mx + 21 + n * 11.5 + 8,
      rw = w - 4 - rx0 - 78,
      two = s.extraLit || s.extra > 0,
      y1 = two ? 9 : 15;
    if (rw > 30) {
      if (s.gold > 0) {
        var bw = Math.max(20, rw - 36),
          fr = Math.max(0, Math.min(1, s.gold / (sim.goldDef ? sim.goldDef.t : 20)));
        txt(g, 'GOLD', rx0, y1, 11, FB, C.yel, INK, 2.6, 'left', 32, '700');
        rrect(g, rx0 + 34, y1 - 4.5, bw - 6 > 10 ? bw - 6 : 10, 9, 4.5);
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fill();
        g.lineWidth = 1.6;
        g.strokeStyle = INK;
        g.stroke();
        g.save();
        rrect(g, rx0 + 34, y1 - 4.5, bw - 6 > 10 ? bw - 6 : 10, 9, 4.5);
        g.clip();
        g.fillStyle = C.yel;
        g.fillRect(rx0 + 34, y1 - 5, (bw - 6 > 10 ? bw - 6 : 10) * fr, 10);
        g.restore();
        txt(g, Math.ceil(s.gold) + 's', rx0 + rw, y1, 11, FB, C.cream, INK, 2.4, 'right', 30, '700');
      } else {
        txt(g, 'LOOPS ' + (s.loops % 3) + '/3 TO GOLD', rx0 + rw, y1, 13, FB, C.cream, INK, 2.8, 'right', rw, '700');
      }
      if (two) {
        var tx = s.extra > 0 ? '+1 BALL' : 'EXTRA BALL LIT',
          ew = Math.min(rw, s.extra > 0 ? 52 : 92),
          lit = cm ? 1 : 0.75 + 0.25 * Math.sin(now / 170);
        g.globalAlpha = lit;
        pill(w - 4 - ew, 16.5, ew, 12, INK);
        pill(w - 4 - ew + 1.4, 17.9, ew - 2.8, 9.2, s.extra > 0 ? C.cact : C.yel);
        g.globalAlpha = 1;
        txt(g, tx, w - 4 - ew / 2, 22.6, 10, FB, INK, null, 0, 'center', ew - 8, '700');
      }
    }
    if (w > 250) hudNest(g, w - 72, y1, now);
    g.restore();
  }

  /* ---------- the cover picture ---------- */
  function burst(g, x, y, ro, ri, n, fill, rot) {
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
    g.lineWidth = 2.4;
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.stroke();
  }
  function splashSkull(g, x, y, s) {
    // big T-rex skull in profile facing left, local box about 140 x 80
    var i;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // gaping mouth: lower jaw first
    poly([[16, 50], [30, 66], [90, 70], [124, 58], [128, 44], [100, 46]], '#e6d6ad', INK, 3);
    for (i = 0; i < 6; i++) poly([[26 + i * 13, 53 + i * 1.6], [32 + i * 13, 53 + i * 1.6], [29 + i * 13, 44 + i * 1.2]], C.cream, INK, 1.6);
    // dark mouth
    poly([[10, 40], [100, 46], [124, 48], [100, 52], [30, 52]], '#4a1409', null);
    // skull
    var sk = [[140, 30], [136, 14], [118, 4], [96, 2], [88, 10], [60, 12], [30, 18], [8, 24], [2, 34], [8, 42], [100, 47], [132, 44]];
    poly(sk, C.bone, INK, 3.2);
    var gr = g.createLinearGradient(0, 0, 0, 50);
    gr.addColorStop(0, 'rgba(255,255,255,.55)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(140,110,60,.3)');
    poly(sk, gr, null);
    // upper teeth
    for (i = 0; i < 9; i++) poly([[12 + i * 10.5, 41.5 + i * 0.5], [19 + i * 10.5, 42 + i * 0.5], [15.5 + i * 10.5, 53 + (i % 3 === 0 ? 3 : 0) + i * 0.4]], C.cream, INK, 1.8);
    // eye, window, nostril, cracks
    g.beginPath();
    g.ellipse(94, 22, 9.5, 11, -0.2, 0, TAU);
    g.fillStyle = INK;
    g.fill();
    g.beginPath();
    g.arc(95, 24, 5.4, 0, TAU);
    g.fillStyle = '#ffb02e';
    g.fill();
    disc(96, 23, 2, '#ffffff');
    g.strokeStyle = INK;
    g.lineWidth = 3.4;
    line(80, 8, 108, 20);
    poly([[50, 20], [76, 22], [62, 36]], '#5a3a22', INK, 2);
    g.beginPath();
    g.ellipse(16, 28, 3.2, 2.2, 0.5, 0, TAU);
    g.fillStyle = INK;
    g.fill();
    g.strokeStyle = 'rgba(122,96,56,.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(112, 10);
    g.lineTo(118, 20);
    g.lineTo(112, 26);
    g.lineTo(120, 34);
    g.stroke();
    g.restore();
  }
  function pickShovel(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // shovel: handle and blade
    g.save();
    g.rotate(0.62);
    g.strokeStyle = INK;
    g.lineWidth = 7.6;
    line(0, -30, 0, 22);
    g.strokeStyle = '#b8804a';
    g.lineWidth = 4.4;
    line(0, -30, 0, 22);
    poly([[-6, -33], [6, -33], [7, -28], [-7, -28]], '#7a4a24', INK, 1.8);
    poly([[-9, 20], [9, 20], [10, 36], [0, 44], [-10, 36]], '#a9b6ba', INK, 2.4);
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 1.4;
    line(-4, 24, -5, 36);
    g.restore();
    // pick: handle and curved head
    g.save();
    g.rotate(-0.62);
    g.strokeStyle = INK;
    g.lineWidth = 7.6;
    line(0, -30, 0, 36);
    g.strokeStyle = '#b8804a';
    g.lineWidth = 4.4;
    line(0, -30, 0, 36);
    g.beginPath();
    g.moveTo(-30, -24);
    g.quadraticCurveTo(0, -40, 30, -24);
    g.quadraticCurveTo(0, -31, -30, -24);
    g.closePath();
    g.fillStyle = '#a9b6ba';
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
    g.restore();
  }
  function drawSplash(g, w, h) {
    var i,
      x,
      y,
      gr = g.createLinearGradient(0, 0, 0, h);
    ctx = g;
    g.save();
    rrect(g, 0, 0, w, h, 10);
    g.clip();
    gr.addColorStop(0, '#2f7fb8');
    gr.addColorStop(0.35, '#8fb8c8');
    gr.addColorStop(0.62, '#f3a54a');
    gr.addColorStop(0.85, '#ffd36a');
    gr.addColorStop(1, '#f2b45a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // sunburst behind the skull
    var sx = w * 0.6,
      sy = h * 0.72;
    for (i = 0; i < 18; i++) {
      var a = (i * TAU) / 18;
      g.beginPath();
      g.moveTo(sx, sy);
      g.arc(sx, sy, w, a, a + TAU / 36);
      g.closePath();
      g.fillStyle = 'rgba(255,240,170,.3)';
      g.fill();
    }
    disc(sx, sy, h * 0.38, 'rgba(255,230,120,.5)');
    disc(sx, sy, h * 0.3, C.yel);
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(sx, sy, h * 0.3, 0, TAU);
    g.stroke();
    // halftone sky
    g.fillStyle = 'rgba(20,50,90,.16)';
    g.beginPath();
    for (y = 3; y < h * 0.42; y += 5)
      for (x = (y / 5) % 2 ? 4 : 1.5; x < w; x += 5) {
        g.moveTo(x + 1.1, y);
        g.arc(x, y, 1.1, 0, TAU);
      }
    g.fill();
    // far mesas
    mesa(g, w * 0.4, h * 0.8, w * 0.2, h * 0.4, '#d98c52', 'rgba(42,26,18,.7)');
    mesa(g, w * 0.88, h * 0.8, w * 0.24, h * 0.5, '#d98c52', 'rgba(42,26,18,.7)');
    // canyon walls
    var wl = [[0, 0], [w * 0.16, 0], [w * 0.2, h * 0.14], [w * 0.14, h * 0.26], [w * 0.2, h * 0.44], [w * 0.13, h * 0.62], [w * 0.2, h * 0.8], [w * 0.26, h], [0, h]];
    poly(wl, '#a8461f', INK, 3);
    var wr = [[w, 0], [w * 0.88, 0], [w * 0.9, h * 0.2], [w * 0.84, h * 0.36], [w * 0.9, h * 0.52], [w * 0.82, h * 0.72], [w * 0.78, h], [w, h]];
    poly(wr, '#a8461f', INK, 3);
    g.save();
    poly(wl, null, null);
    g.clip();
    for (i = 0; i < 9; i++) {
      g.strokeStyle = i % 2 ? 'rgba(42,26,18,.35)' : 'rgba(255,200,130,.3)';
      g.lineWidth = 1.6;
      line(0, i * 14 + 6, w * 0.3, i * 14 - 2);
    }
    g.restore();
    g.save();
    poly(wr, null, null);
    g.clip();
    for (i = 0; i < 9; i++) {
      g.strokeStyle = i % 2 ? 'rgba(42,26,18,.35)' : 'rgba(255,200,130,.3)';
      g.lineWidth = 1.6;
      line(w * 0.7, i * 14 - 2, w, i * 14 + 6);
    }
    g.restore();
    // desert floor and the rock the skull rises from
    g.beginPath();
    g.moveTo(0, h * 0.9);
    g.quadraticCurveTo(w * 0.5, h * 0.78, w, h * 0.9);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    g.fillStyle = '#e2b66a';
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.stroke();
    // the skull, half buried
    g.save();
    splashSkull(g, w * 0.36, h * 0.15, 1.06);
    g.restore();
    var mound = [[w * 0.3, h * 0.96], [w * 0.34, h * 0.78], [w * 0.42, h * 0.72], [w * 0.52, h * 0.76], [w * 0.6, h * 0.7], [w * 0.68, h * 0.8], [w * 0.74, h * 0.96]];
    poly(mound, '#c9772e', INK, 3);
    for (i = 0; i < 6; i++) {
      g.strokeStyle = 'rgba(42,26,18,.4)';
      g.lineWidth = 1.4;
      line(w * 0.32 + i * 9, h * (0.82 + (i % 3) * 0.05), w * 0.36 + i * 9, h * (0.9 + (i % 2) * 0.04));
    }
    for (i = 0; i < 7; i++) disc(w * 0.28 + i * 24, h * 0.96 + (i % 2) * 2, 3.5 + (i % 3), '#8a4a24');
    // cactus on the right wall top
    var cac = function (cx, cy, k) {
      g.lineCap = 'round';
      g.strokeStyle = INK;
      g.lineWidth = 8 * k;
      line(cx, cy, cx, cy - 22 * k);
      line(cx, cy - 8 * k, cx - 7 * k, cy - 8 * k);
      line(cx - 7 * k, cy - 8 * k, cx - 7 * k, cy - 16 * k);
      g.strokeStyle = C.cact;
      g.lineWidth = 5 * k;
      line(cx, cy, cx, cy - 22 * k);
      line(cx, cy - 8 * k, cx - 7 * k, cy - 8 * k);
      line(cx - 7 * k, cy - 8 * k, cx - 7 * k, cy - 16 * k);
    };
    cac(w * 0.9, h * 0.56, 0.9);
    // the crack: ground cracks and a comic burst
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(w * 0.24, h * 0.95);
    g.lineTo(w * 0.2, h * 0.88);
    g.lineTo(w * 0.24, h * 0.84);
    g.lineTo(w * 0.19, h * 0.78);
    g.stroke();
    burst(g, w * 0.17, h * 0.34, 36, 22, 11, C.yel, 0.2);
    g.save();
    g.translate(w * 0.17, h * 0.34);
    g.rotate(-0.14);
    txt(g, 'CRACK!', 0, 1, 19, FD, C.red, INK, 4, 'center', 56);
    g.restore();
    // pick and shovel, crossed
    pickShovel(g, w * 0.12, h * 0.7, 0.72);
    // ptero silhouette
    drawPtero(g, w * 0.82, h * 0.2, 0.95, 0.9, -0.5, '#2a1a12', '#3a2418', INK);
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    rrect(g, 1, 1, w - 2, h - 2, 10);
    g.stroke();
  }

  /* ---------- reactions to events ---------- */
  function lampXY(i) {
    return lampPos(i);
  }
  function aw() {
    return sim.awards;
  }
  function say(t, s, c) {
    env.say(t, s, c);
  }
  function tick(f, v) {
    env.beep(f, 0.03, 'square', v || 0.03);
  }
  var EGG_WORDS = {
    points: ['EGG: BONUS POINTS', '+5000'],
    saver: ['EGG: BALL SAVER', '12 SECONDS'],
    gold: ['EGG: GOLD RUSH', 'ALL SCORES x2'],
    layer: ['EGG: ROCK LAYER FALLS', 'ONE LESS TO BREAK'],
    kick: ['EGG: KICKBACK RELIT', 'LEFT OUTLANE'],
    extra: ['EGG: EXTRA BALL LIT', 'DIG PIT COLLECTS IT']
  };
  var BUMP_WORDS = ['BONK', 'THUD', 'CRUNCH', 'WHAM'];

  function init(e) {
    env = e;
    sim = e.sim;
    sprites();
    bridge = sample(sim.ramp.path, 6);
    loopS = sample(sim.loop.path, 6);
    dust.length = 0;
  }

  var TABLE = {
  id: 'canyon',
  title: 'Fossil Canyon',
  recKey: 'fossilCanyonRecords',
  ink: INK,
  meta: function (st) {
    return [
      { label: 'Bones', value: st.bones + '/5', lit: st.pitLit || st.wizLit },
      { label: 'Rex', value: st.rexNeed - st.rexHits, lit: st.mode === 'rampage' }
    ];
  },
  summary: function (st) {
    return 'Bones ' + (st.bones + 5 * st.skeletons) + ' \u00b7 Loops ' + st.loops + ' \u00b7 Rampages ' + st.rampages + (st.hatches ? ' \u00b7 Hatched ' + st.hatches : '');
  },
  stats: [
    {
      key: 'bones',
      label: 'Most bones in a game',
      get: function (st) {
        return st.bones + 5 * st.skeletons;
      }
    },
    {
      key: 'loops',
      label: 'Most Canyon Loops',
      get: function (st) {
        return st.loops;
      }
    },
    {
      key: 'ramps',
      label: 'Most Rope Bridge crossings',
      get: function (st) {
        return st.ramps;
      }
    },
    {
      key: 'rampages',
      label: 'Most Rex Rampages',
      get: function (st) {
        return st.rampages;
      }
    },
    {
      key: 'jackpots',
      label: 'Most jackpots',
      get: function (st) {
        return st.jackpots;
      }
    },
    {
      key: 'hatches',
      label: 'Most hatchlings',
      get: function (st) {
        return st.hatches;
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
    bumper: function (e) {
      fl.bumper[e.v] = 1;
      env.pop(BUMP_WORDS[(Math.random() * BUMP_WORDS.length) | 0], e.x, e.y - 34, C.cream);
      env.beep(240 + e.v * 60, 0.09, 'square', 0.09, 520 + e.v * 60);
      puff(e.x, e.y + 6, 3, 'rgba(176,120,68,.8)', 24, 8);
    },
    layer: function (e) {
      fl.layer[e.v] = 1;
      puff(e.x, e.y, 6, 'rgba(176,120,68,.85)', 30, 12);
      env.pop(money(aw().layer), e.x, e.y - 22, C.cream);
      env.beep(150, 0.18, 'sawtooth', 0.09, 70);
    },
    layersDown: function (e) {
      var dk = sim.digs[sim.st.bones],
        mine = dk && (dk.kind === 'layers' || dk.kind === 'pit');
      say('ROCK LAYERS BROKEN', mine ? 'DROP IN THE DIG PIT' : 'DIG PIT PAYS A CACHE: ' + money(aw().cache), C.yel);
      env.tune([[523, 0.1], [659, 0.1], [784, 0.2, 1046]]);
    },
    layersUp: function (e) {
      var i;
      for (i = 0; i < 3; i++) puff(sim.layers[i].x, sim.layers[i].y, 3, 'rgba(176,120,68,.8)', 26, 10);
      env.beep(120, 0.2, 'triangle', 0.06, 200);
    },
    pit: function (e) {
      fl.pit = 1;
      if (e.v === 'bone') env.pop('BONE!', e.x, e.y - 24, C.yel);
      else if (e.v === 'extra') env.pop('EXTRA BALL', e.x, e.y - 24, C.yel);
      else if (e.v === 'cache') env.pop('CACHE ' + money(aw().cache), e.x, e.y - 24, C.yel);
      else if (e.v === 'empty') env.pop(money(aw().pit), e.x, e.y - 24, C.cream);
      env.beep(180, 0.2, 'triangle', 0.1, 90);
    },
    bone: function (e) {
      var names = sim.bones,
        n = e.v;
      fl.bonePop = 1;
      say(names[n - 1].toUpperCase() + ' FOUND', 'BONE ' + n + ' OF ' + names.length, C.bone);
      env.tune([[392, 0.1], [523, 0.1], [659, 0.1], [n > 4 ? 1046 : 784, 0.25]]);
    },
    skeleton: function (e) {
      say('SKELETON COMPLETE', 'ALL FIVE BONES: +' + Math.round(aw().skeleton * sxMul()), C.yel);
      env.shake(5);
      env.tune([[523, 0.12], [659, 0.12], [784, 0.12], [1046, 0.12], [1318, 0.3, 1760]]);
    },
    wizardLit: function (e) {
      say('STAMPEDE IS LIT', 'DROP IN THE DIG PIT', C.red);
      env.beep(220, 0.5, 'sawtooth', 0.08, 660);
    },
    wizardStart: function (e) {
      fl.wiz = 1;
      say('STAMPEDE!', '40 SECONDS  SUPER JACKPOTS  x3', C.red);
      env.shake(8);
      env.tune([[110, 0.2, 90], [147, 0.2, 120], [110, 0.2, 90], [196, 0.4, 330]]);
      var i;
      for (i = 0; i < 8; i++) puff(30 + i * 45, 640, 3, 'rgba(176,120,68,.85)', 30, 20);
    },
    wizardEnd: function (e) {
      say('STAMPEDE OVER', e.v + (e.v === 1 ? ' SUPER JACKPOT' : ' SUPER JACKPOTS'), C.terra);
      env.beep(400, 0.4, 'triangle', 0.09, 120);
    },
    dig: function (e) {
      var d = sim.digs[sim.st.bones],
        k = d ? d.kind : '',
        what = k === 'loop' ? 'LOOP' : k === 'rex' ? 'REX HIT' : 'BOULDER HIT';
      // a ptero dig counts Boulder hits: only call out every few, so the pops do not pile up
      if (k === 'ptero' && e.v % 3 !== 0 && e.v > 3) {
        env.beep(300, 0.05, 'square', 0.05, 380);
        return;
      }
      env.pop(e.v + ' MORE ' + what + (e.v === 1 ? '' : 'S'), e.x, e.y + (k === 'rex' ? 30 : -42), C.yel);
      env.beep(520, 0.07, 'triangle', 0.07, 700);
    },
    digOpen: function (e) {
      var d = sim.digs[e.v],
        names = {
          loop: 'RIDE THE CANYON LOOP ' + (d ? d.need : 2) + ' TIMES',
          rex: 'HIT OLD REX ' + (d ? d.need : 3) + ' TIMES',
          ptero: 'HIT THE PTERO, OR THE BOULDERS ' + (d ? d.need : 12) + ' TIMES',
          layers: 'BREAK THE ROCK LAYERS, THEN THE DIG PIT',
          pit: 'DROP IN THE DIG PIT'
        };
      if (!d || sim.st.wiz) return;
      say('NEXT DIG: ' + sim.bones[e.v].toUpperCase(), names[d.kind], C.sand);
    },
    weatherStart: function (e) {
      var wd = sim.weatherDef,
        subs = {
          storm: 'BOULDERS AND SLINGS x' + wd.storm,
          flood: 'THE GEYSER STAYS LIT',
          meteor: 'ONE HIT DROPS ALL ROCK LAYERS'
        },
        w = WEATHER[e.v];
      if (!w) return;
      say(w.name, subs[e.v] + ' FOR ' + wd.t + 'S', w.col);
      if (e.v === 'storm') env.beep(300, 0.4, 'sawtooth', 0.05, 120);
      else if (e.v === 'flood') env.tune([[400, 0.1, 500], [500, 0.1, 620], [620, 0.2, 800]]);
      else env.tune([[1200, 0.1, 400], [900, 0.1, 300], [600, 0.2, 150]]);
    },
    weatherEnd: function (e) {
      var w = WEATHER[e.v];
      if (!w) return;
      env.pop(w.name + ' OVER', 200, 380, C.terra);
      env.beep(420, 0.2, 'triangle', 0.06, 260);
    },
    nest: function (e) {
      fl.nest = 1;
      if (e.v < sim.nestDef.need) env.pop('NEST ' + e.v + '/' + sim.nestDef.need, e.x, e.y + 26, C.cream);
      env.beep(900, 0.07, 'sine', 0.07, 1100);
    },
    hatch: function (e) {
      fl.hatch = 1;
      say('HATCHED!', 'HATCHLING ' + e.v + '  ' + money(aw().hatch) + '  BALL SAVER ' + sim.nestDef.save + 'S', C.yel);
      env.pop('HATCHLING!', sim.ptero.x, sim.ptero.y + 28, C.yel);
      puff(sim.ptero.x, sim.ptero.y, 5, 'rgba(255,240,180,.8)', 24, 14);
      env.tune([[784, 0.08], [988, 0.08], [1319, 0.08], [1568, 0.2, 1976]]);
    },
    skull: function (e) {
      fl.skull = 1;
      if (e.v > 0) env.pop(e.v + ' MORE', e.x, e.y - 40, C.bone);
      else if (!sim.st.wiz) env.pop(money(aw().skull), e.x, e.y - 40, C.cream);
      env.beep(110, 0.14, 'square', 0.1, 60);
      puff(e.x, e.y + 10, 4, 'rgba(226,200,150,.8)', 30, 10);
    },
    tailWhip: function (e) {
      fl.tail = 1;
      env.shake(4);
      env.pop('TAIL WHIP ' + money(aw().tailWhip), e.x, e.y - 58, C.yel);
      env.tune([[660, 0.06, 1320], [990, 0.12, 440]]);
    },
    rampageStart: function (e) {
      say('REX RAMPAGE', 'JACKPOTS: BRIDGE, LOOP, REX', C.red);
      env.shake(7);
      env.tune([[196, 0.15, 150], [147, 0.15], [196, 0.15], [294, 0.35, 440]]);
    },
    jackpot: function (e) {
      say('JACKPOT', money(aw().jackpot), C.yel);
      env.pop('JACKPOT', e.x, e.y - 24, C.yel);
      env.shake(4);
      env.tune([[784, 0.08], [988, 0.08], [1175, 0.2, 1568]]);
    },
    superJackpot: function (e) {
      say('SUPER JACKPOT', money(aw().superJackpot), C.red);
      env.pop('SUPER JACKPOT', e.x, e.y - 60, C.yel);
      env.shake(8);
      env.tune([[523, 0.07], [784, 0.07], [1046, 0.07], [1568, 0.25, 2093]]);
    },
    loop: function (e) {
      fl.loop = 1;
      env.pop('LOOP ' + e.v + '  ' + money(aw().loop), e.x, e.y - 18, C.teal);
      env.tune([[600, 0.08], [900, 0.1, 1200]]);
    },
    goldStart: function (e) {
      fl.gold = 1;
      say('GOLD RUSH', 'ALL SCORES x2 FOR 20 SECONDS', C.yel);
      env.tune([[880, 0.07], [1175, 0.07], [1480, 0.07], [1760, 0.2, 2200]]);
    },
    goldEnd: function (e) {
      env.pop('GOLD RUSH OVER', 200, 380, C.terra);
      env.beep(500, 0.25, 'triangle', 0.08, 220);
    },
    mult: function (e) {
      fl.mult = 1;
      say('BRIDGE BONUS x' + e.v, 'END OF BALL BONUS MULTIPLIER', C.sky);
      env.tune([[523, 0.08], [659, 0.08], [880, 0.2, 1100]]);
    },
    combo2: function (e) {
      say('EXPEDITION', 'LOOP + BRIDGE  ' + money(aw().expedition), C.teal);
      env.pop('EXPEDITION', e.x, e.y - 34, C.teal);
      env.tune([[659, 0.08], [784, 0.08], [988, 0.08], [1319, 0.22, 1568]]);
    },
    ptero: function (e) {
      fl.ptero = 1;
      env.pop(money(aw().ptero), e.x, e.y + 24, C.cream);
      puff(e.x, e.y, 4, 'rgba(255,255,255,.8)', 20, 14);
      env.beep(1400, 0.15, 'sawtooth', 0.07, 500);
    },
    egg: function (e) {
      fl.egg = 1;
      var w = EGG_WORDS[e.v] || ['EGG!', ''];
      say(w[0], w[1], C.bone);
      env.tune([[784, 0.08], [1046, 0.12, 1318]]);
    },
    pteroBack: function (e) {
      fl.pteroIn = 1;
      env.beep(900, 0.08, 'triangle', 0.04, 1300);
    },
    geyser: function (e) {
      fl.geyser = 1;
      env.pop('GEYSER!', e.x, e.y - 40, C.teal);
      env.shake(5);
      env.beep(160, 0.5, 'sawtooth', 0.09, 900);
    },
    geyserLit: function (e) {
      env.pop('GEYSER LIT', sim.geyser.x, sim.geyser.y - 24, C.teal);
      env.beep(440, 0.12, 'triangle', 0.06, 660);
    },
    lane: function (e) {
      fl.lane[e.v] = 1;
      tick(1100 + e.v * 90, 0.03);
    },
    dinoLetter: function (e) {
      var p = lampXY(e.v);
      fl.dino[e.v] = 1;
      env.pop('DINO'.charAt(e.v), p.x, p.y - 16, C.yel);
      env.beep(700 + e.v * 120, 0.1, 'triangle', 0.09, 900 + e.v * 120);
    },
    dinoDone: function (e) {
      say('DINO!', 'BALL SAVER + KICKBACK', C.teal);
      env.tune([[784, 0.08], [988, 0.08], [1175, 0.08], [1568, 0.25, 1976]]);
    },
    kickback: function (e) {
      fl.kick = 1;
      env.pop('KICKBACK!', 70, e.y - 24, C.yel);
      env.shake(4);
      env.beep(200, 0.2, 'sawtooth', 0.1, 900);
    },
    kickLit: function (e) {
      env.pop('KICKBACK LIT', 60, 505, C.yel);
      env.beep(520, 0.1, 'triangle', 0.06, 780);
    },
    extraLit: function (e) {
      say('EXTRA BALL LIT', 'DIG PIT COLLECTS IT', C.yel);
      env.tune([[659, 0.1], [880, 0.1], [1175, 0.2, 1480]]);
    },
    extraBall: function (e) {
      say('EXTRA BALL!', 'SHOOT AGAIN', C.yel);
      env.shake(6);
      env.tune([[523, 0.08], [659, 0.08], [784, 0.08], [1046, 0.08], [1318, 0.3, 1760]]);
    },
    skill: function (e) {
      say('SKILL SHOT', money(aw().skill), C.yel);
      env.tune([[880, 0.07], [1318, 0.12, 1760]]);
    },
    bonus: function (e) {
      say('BONUS +' + e.v, 'END OF BALL: BONES, LOOPS, BRIDGES, DINO', C.sky);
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
      puff(e.x, e.y, 3, 'rgba(176,120,68,.8)', 14, 12);
    },
    ramp: function (e) {
      if (e.v === 0) {
        fl.ramp = 1;
        env.pop('BRIDGE ' + money(aw().ramp), e.x, e.y - 20, C.sky);
        env.tune([[500, 0.08], [750, 0.1, 1000]]);
      }
    },
    rampFail: function (e) {
      env.pop(e.v === 0 ? 'SLIPPED BACK' : 'TOO SLOW', e.x, e.y + 14, C.cream);
      env.beep(300, 0.2, 'sawtooth', 0.07, 100);
    },
    mbend: function (e) {
      env.pop('BACK TO ONE BALL', 200, 400, C.bone);
      env.beep(500, 0.25, 'triangle', 0.08, 250);
    }
  }
  };
  return TABLE;
})();
