/* PLACEHOLDER: replaced by the art worker's file */
var CanyonArt = {
  id: 'canyon',
  title: 'Fossil Canyon',
  recKey: 'fossilCanyonRecords',
  ink: '#2a1a12',
  meta: function (st) {
    return [{ label: 'Bones', value: st.bones + '/5', lit: false }];
  },
  summary: function (st) {
    return 'Bones ' + st.bones + '  Loops ' + st.loops;
  },
  stats: [
    {
      key: 'bones',
      label: 'Most bones in a game',
      get: function (st) {
        return st.bones + 5 * st.skeletons;
      }
    }
  ],
  init: function (env) {
    this.env = env;
    this.sim = env.sim;
  },
  buildStatic: function (g) {
    g.fillStyle = '#e2b66a';
    g.fillRect(0, this.sim.top - 28, 400, 748 - this.sim.top);
    g.strokeStyle = '#2a1a12';
    g.lineWidth = 3;
    this.sim.segs.forEach(function (s) {
      g.beginPath();
      g.moveTo(s.x1, s.y1);
      g.lineTo(s.x2, s.y2);
      g.stroke();
    });
  },
  draw: function (g, now, dt) {
    var sim = this.sim;
    g.fillStyle = '#c9772e';
    (sim.circles || []).forEach(function (c) {
      g.beginPath();
      g.arc(c.x, c.y, c.r, 0, 6.3);
      g.fill();
    });
    g.strokeStyle = '#d9482b';
    g.lineWidth = 8;
    g.lineCap = 'round';
    sim.flippers.forEach(function (f) {
      var a = sim.tip ? sim.tip(f) : { x: f.px + f.side * f.len, y: f.py };
      g.beginPath();
      g.moveTo(f.px, f.py);
      g.lineTo(a.x, a.y);
      g.stroke();
    });
    g.fillStyle = '#fff';
    sim.balls.forEach(function (b) {
      g.beginPath();
      g.arc(b.x, b.y, 9, 0, 6.3);
      g.fill();
      g.stroke();
    });
  },
  drawDisplay: function (g, w, h) {
    g.fillStyle = '#2f7fb8';
    g.fillRect(0, 0, w, h);
    var b = this.env.banner();
    g.fillStyle = '#ffcf3a';
    g.font = '20px sans-serif';
    g.textAlign = 'center';
    g.fillText(b ? b.title : 'FOSSIL CANYON', w / 2, h / 2);
  },
  drawHud: function (g, w, h) {
    g.fillStyle = '#ffcf3a';
    g.fillRect(0, 10, (w * this.sim.st.bones) / 5, 10);
  },
  drawSplash: function (g, w, h) {
    g.fillStyle = '#e2b66a';
    g.fillRect(0, 0, w, h);
  },
  onEvent: {}
};
