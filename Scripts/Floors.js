'use strict';
/* The tower opens its floors; a tap lights a floor and opens its plans. */
const Floors = {
  amount: 0, lit: -1, timer: 0, on: false,
  tower: null, mask: new Image(),

  start() {
    const mask = Loader.add('Images/Tower Mask.webp', 5);
    mask.ready.then(() => { this.mask.onload = () => { this.tower.drawn = ''; this.tower.draw(); }; this.mask.src = mask.url; });
    this.tower = new FrameSet({ canvas: $('tower'), folder: 'Tower', name: 'Frame', count: 60, scene: 5, after: (c, w, h) => {   // cuts the tower out of its background
      if (!this.mask.naturalWidth) return;
      c.globalCompositeOperation = 'destination-in'; c.drawImage(this.mask, 0, 0, w, h); c.globalCompositeOperation = 'source-over';
    } });
    $('floors').innerHTML = '<defs><filter id="softGlow" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="16"/></filter><filter id="softCap" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="6"/></filter>'
      + '<linearGradient id="sides" gradientUnits="userSpaceOnUse" x1="1626" x2="2498"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".07" stop-color="#fff"/><stop offset=".93" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<linearGradient id="ends" gradientUnits="userSpaceOnUse" x1="1566" x2="2558"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".0605" stop-color="#fff"/><stop offset=".121" stop-color="#fff" stop-opacity="0"/><stop offset=".879" stop-color="#fff" stop-opacity="0"/><stop offset=".9395" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<mask id="sidesMask" maskUnits="userSpaceOnUse" x="0" y="0" width="4096" height="2286"><rect width="4096" height="2286" fill="url(#sides)"/></mask><mask id="endsMask" maskUnits="userSpaceOnUse" x="0" y="0" width="4096" height="2286"><rect width="4096" height="2286" fill="url(#ends)"/></mask></defs><g></g>';
    $('floors').addEventListener('click', e => { if (this.on) this.tap(e.clientX - Page.left, e.clientY - Page.top); });
  },

  layout() {
    const { k, left } = Cards.end, t = TOWER_IN_SUNSET;
    place($('tower'), left + t.x * k, t.y * k, t.width * k, t.height * k);
    $('floors').setAttribute('viewBox', `${-left / k} 0 ${W / k} ${H / k}`);
    const d = k * 1.024 * Math.min(1.25, devicePixelRatio || 1);
    this.tower.size(Math.round(t.pixelsX * d), Math.round(t.pixelsY * d), true);
  },

  /* one floor edge: goes down to the corner of the tower, then up again */
  corner(n) { const [a, b, c, d] = FLOOR_EDGES[n]; const x = (d - b) / (a - c); return [x, a * x + b]; },
  edge(n, x) { const [a, b, c, d] = FLOOR_EDGES[n]; return x < this.corner(n)[0] ? a * x + b : c * x + d; },

  tap(px, py) {
    const { k, left } = Cards.end, x = (px - left) / k, y = py / k;
    if (x < FLOOR_LEFT || x > FLOOR_RIGHT) return;
    for (let floor = 0; floor < FLOOR_EDGES.length / 2; floor++)
      if (y >= this.edge(2 * floor, x) && y <= this.edge(2 * floor + 1, x)) {
        this.light(floor); clearTimeout(this.timer); this.timer = setTimeout(() => Plans.ask(), 260); return;
      }
  },
  light(floor) {
    const group = $('floors').lastChild;
    this.lit = floor;
    if (floor < 0) { group.innerHTML = ''; return; }
    const a = 2 * floor, b = a + 1, at = (n, x) => [x, this.edge(n, x)], L = FLOOR_LEFT, R = FLOOR_RIGHT, out = 60;
    const points = list => list.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
    const line = (n, side, x) => side ? FLOOR_EDGES[n][2] * x + FLOOR_EDGES[n][3] : FLOOR_EDGES[n][0] * x + FLOOR_EDGES[n][1];
    const tip = side => { const x = side ? R + out : L - out; return [x, line(a, side, x) * .4 + line(b, side, x) * .6]; };
    const all = [at(a, L), this.corner(a), at(a, R), at(b, R), this.corner(b), at(b, L)];
    const face = (id, p, q, r, s) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${(p[0] + q[0]) / 2}" y1="${(p[1] + q[1]) / 2}" x2="${(s[0] + r[0]) / 2}" y2="${(s[1] + r[1]) / 2}"><stop offset="0" stop-color="#fff4e0" stop-opacity=".42"/><stop offset="1" stop-color="#fff4e0" stop-opacity=".68"/></linearGradient><polygon points="${points([p, q, r, s])}" fill="url(#${id})"/>`;
    group.innerHTML = `<g class="lit"><polygon points="${points(all)}" fill="none" stroke="#ffbe6e" stroke-width="16" stroke-linejoin="round" opacity=".95" filter="url(#softGlow)" mask="url(#sidesMask)"/>`
      + `<g mask="url(#sidesMask)">${face('faceL', all[0], all[1], all[4], all[5])}${face('faceR', all[1], all[2], all[3], all[4])}</g>`
      + `<g mask="url(#endsMask)"><polygon points="${points([all[0], all[1], all[2], tip(1), all[3], all[4], all[5], tip(0)])}" fill="#fff4e0" fill-opacity=".55" filter="url(#softCap)"/></g></g>`;
  },

  draw(open, settled, dt) {
    const goal = open ? 1 : 0;
    if (this.amount !== goal) this.amount = clamp(this.amount + (goal ? 1 : -1) * dt / .8);
    const v = this.amount, on = v >= 1 && settled && !Plans.busy;
    fade($('tower'), part(v, 0, .12));
    if (v > 0) this.tower.seek(v);
    fade($('capFloors'), part(v, .6, 1) * (1 - part(Plans.amount, 0, .15)));
    style($('floors'), 'visibility', v > .6 ? 'visible' : 'hidden');
    if (on !== this.on) {
      this.on = on; $('floors').classList.toggle('on', on);
      if (!on) { clearTimeout(this.timer); this.light(-1); $('floorHint').textContent = FLOOR_HINT; Plans.forget(); }
    }
  }
};
