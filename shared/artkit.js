/* Shared drawing helpers for the table art files (tables/<id>/art.js). Only helpers that depend on nothing but their
   arguments live here: no canvas context, palette or per-table state. Defines one global, PinArt. Load it before the
   table's art.js; each art file binds the names it uses with `var rnd = PinArt.rnd, ...` at the top of its closure. */
var PinArt = (function () {
  'use strict';
  function rnd(n) {
    n = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function mk(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function lum(hex) {
    var n = parseInt(hex.charAt(0) === '#' ? hex.slice(1) : hex, 16);
    if (isNaN(n) || hex.length < 7) return 0.6;
    return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
  }
  function tablePath(g) {
    g.beginPath();
    g.moveTo(10, 720);
    g.lineTo(10, 190);
    g.arc(200, 190, 190, Math.PI, 0);
    g.lineTo(390, 720);
    g.closePath();
  }
  // polyline samples along a {x,y,h} path every ~step units, h interpolated, u = index along the points
  function sample(P, step) {
    var out = [],
      i,
      j,
      n,
      a,
      b,
      d;
    for (i = 0; i < P.length - 1; i++) {
      a = P[i];
      b = P[i + 1];
      d = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
      n = Math.max(1, Math.round(d / step));
      for (j = 0; j < n; j++) {
        var t = j / n;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, h: a.h + (b.h - a.h) * t, u: i + t });
      }
    }
    b = P[P.length - 1];
    out.push({ x: b.x, y: b.y, h: b.h, u: P.length - 1 });
    return out;
  }
  function arrow(g, x, y, ang, len, w, fill, ink) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(len / 2, 0);
    g.lineTo(len / 2 - w * 0.9, -w);
    g.lineTo(len / 2 - w * 0.9, -w * 0.42);
    g.lineTo(-len / 2, -w * 0.42);
    g.lineTo(-len / 2, w * 0.42);
    g.lineTo(len / 2 - w * 0.9, w * 0.42);
    g.lineTo(len / 2 - w * 0.9, w);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = 1.8;
    g.strokeStyle = ink;
    g.stroke();
    g.restore();
  }
  function chevron(g, x, y, ang, s, fill, ink) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-s, -s * 1.1);
    g.lineTo(s * 0.7, 0);
    g.lineTo(-s, s * 1.1);
    if (ink) {
      g.strokeStyle = ink;
      g.lineWidth = s * 0.9 + 2;
      g.stroke();
    }
    g.strokeStyle = fill;
    g.lineWidth = s * 0.9;
    g.stroke();
    g.restore();
  }
  function mixCol(a, b, t) {
    var A = parseInt(a.slice(1), 16),
      B = parseInt(b.slice(1), 16),
      r = Math.round(((A >> 16) & 255) * (1 - t) + ((B >> 16) & 255) * t),
      g = Math.round(((A >> 8) & 255) * (1 - t) + ((B >> 8) & 255) * t),
      bl = Math.round((A & 255) * (1 - t) + (B & 255) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r);
    g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h);
    g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r);
    g.arcTo(x, y, x + r, y, r);
    g.closePath();
  }
  return {
    rnd: rnd,
    mk: mk,
    lum: lum,
    tablePath: tablePath,
    sample: sample,
    arrow: arrow,
    chevron: chevron,
    mixCol: mixCol,
    rrect: rrect
  };
})();
