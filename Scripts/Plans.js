'use strict';
/* The plans page: the move into the floor, the floor in 3D, the sliding apartment cards and the full-screen plan. */
const Plans = {
  goal: 0, amount: 0, page: 0,            // amount: the move into the floor. page: the texts and the 3D plan fading in
  asked: 0, frames: null, flats: [], now: -1, auto: true, offset: 0, step: 400, slide: null, restFrom: 0,
  zoom: 1, panX: 0, panY: 0, breathe: true, breath: 0, breathNow: 1, pinch: null, spring: null,
  get busy() { return this.goal > 0 || this.amount > 0; },
  get onPage() { return this.goal === 1 && this.page >= 1 && !Interiors.open; },

  start() {
    this.frames = new FrameSet({ canvas: $('planCanvas'), folder: 'Plan', name: 'Plan', count: 42, scene: 6, standIns: ['Plan 41.webp', 'Plan 41.webp'] });
    showPicture($('plan3dPicture'), 'Images/3D Plan-Keyed.webp', 6);
    APARTMENTS.forEach((a, i) => { Loader.add(`Images/Plans/${a.number}.webp`, 6, i ? 2 : 1); Loader.add(`Images/Stand-Ins/${a.number}.webp`, 6, 0); });
    const inside = Loader.add('Images/Step Inside.webp', 6);
    inside.ready.then(() => { $('stepInside').firstChild.style.backgroundImage = `url("${inside.url}")`; });

    const shapes = $('planShapes');
    shapes.innerHTML = '<defs><filter id="flatGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="20"/></filter><filter id="flatSoft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter></defs><g></g>'
      + APARTMENTS.map((a, i) => `<polygon class="touch" data-i="${i}" points="${a.shape}"/>`).join('');
    shapes.addEventListener('click', e => { if (e.target.dataset.i) this.pick(+e.target.dataset.i); });

    for (let i = 0; i < 3; i++) {
      const e = add($('flats'), 'div', 'flat', `<div class="info"><small>${LEVEL}</small><h2></h2><span class="type"></span><ul></ul><div class="total"><span>Total area</span><b></b></div></div><div class="plan"><small></small><div class="paper" role="button" aria-label="Open the plan full screen"><img alt="2D plan of the apartment"></div></div>`);
      e.querySelector('.paper').onclick = () => { if (e === this.flats[1] && this.page > .9) Zoom.show(this.now); };
      this.flats.push(e);
    }
    this.reset();
    $('stepInside').onclick = () => Interiors.show();
    $('backToFloors').onclick = () => { this.goal = 0; };
    this.pinching();
  },

  layout() {
    const w = Math.round(W * .75), h = Math.round(H * .75), fw = Math.min(1100, Math.max(w, Math.round(h * 720 / 1072))), fh = Math.round(fw * 1072 / 720);
    place($('planCanvas'), (W - fw / .75) / 2, 0, fw / .75, fh / .75);
    this.frames.size(fw, fh, true);

    // plan, card and button are centred together below the Back button; on a short screen the plan gives way, so the button always fits
    const tight = H < 620; $('plans').classList.toggle('tight', tight); $('plans').classList.toggle('narrow', W <= 340);
    const p = PLAN_3D, cardW = W - 56, inner = cardW - 42, infoW = inner * .54, now = this.now;
    this.fill(this.flats[1], 0);                                          // apartment 01 has the most rooms: if it fits, all fit
    for (const flat of this.flats) { flat.style.width = cardW + 'px'; flat.children[0].style.width = infoW + 'px'; flat.children[1].style.width = inner - infoW + 'px'; flat.children[1].style.left = 28 + infoW + 'px'; }
    const cardH = Math.max(this.flats[1].children[0].offsetHeight, this.flats[1].children[1].offsetHeight) + (tight ? 20 : 32);
    this.fill(this.flats[1], now);
    const top1 = $('backToFloors').offsetTop + (tight ? 46 : 52), air = tight ? 18 : 40, lead = tight ? 14 : 24;
    const rest = air + cardH + lead + $('stepInside').offsetHeight, space = H - top1 - 12 - rest;
    const room = Math.min(W * .98 / 2011, H * .4 / 1394, Math.max(.05, space / 1394)), k = Math.min(room, W * .91 / p.tiltedWidth);      // 91% of the width: room for the breathing and the sway
    const planH = 1394 * room, top = top1 + Math.max(0, (space - planH) / 2), centreY = top + (p.y - 36) * room;
    const own = p.pixels / Math.min(devicePixelRatio || 1, 3) / p.width;      // the 3D plan keeps its full sharpness for zooming in, and no more
    this.base = { scale: k / own, depth: p.depth * k * 2, x: W / 2 - p.x * own, y: centreY - p.y * own };
    const e = $('plan3d');
    e.style.width = p.width * own + 'px'; e.style.height = p.height * own + 'px'; e.style.transformOrigin = `${p.x * own}px ${p.y * own}px`;
    $('flats').style.top = top + planH + air + 'px';
    for (const flat of this.flats) flat.style.height = cardH + 'px';
    this.step = cardW + 10; this.shift(this.slide ? this.offset : 0);
    $('stepInside').style.top = top + planH + air + cardH + lead + 'px'; $('stepInside').style.left = 16 + cardW / 2 + 'px';
  },

  /* ---------- opening and closing ---------- */
  ask() {
    if (this.busy || !Floors.on || this.asked) return;
    if (this.frames.ready()) { this.enter(); return; }
    this.asked = performance.now();
  },
  forget() { this.asked = 0; },
  enter() {
    this.asked = 0; this.goal = 1; this.reset(); this.restFrom += 1200;
    this.zoom = 1; this.panX = this.panY = 0; this.breathe = true;
    Interiors.prepare();                                                    // the first room is ready before Step Inside
  },
  waiting() {                                                             // a floor was tapped before its frames were opened: at most 5 s
    if (!this.asked) return;
    if (this.frames.ready() || performance.now() - this.asked > 5000) { this.enter(); return; }
    $('floorHint').textContent = `Opening the plans ${Math.round(Loader.progress(6) * 100)}%`;
  },

  /* ---------- apartment cards: previous, current, next ---------- */
  fill(flat, i) {
    const a = APARTMENTS[i], type = TYPES[a.type], name = 'Apartment ' + two(a.number), q = s => flat.querySelector(s);
    if (flat.dataset.i === String(i)) return;
    flat.dataset.i = i;
    q('h2').textContent = name; q('.type').textContent = type.name; q('.plan small').textContent = name;
    q('ul').innerHTML = type.rooms.map(([room, size]) => `<li><b>${size.toFixed(1)} m&sup2;</b><span>${room}</span><i></i></li>`).join('');
    q('.total b').textContent = type.rooms.reduce((sum, room) => sum + room[1], 0).toFixed(1) + ' m²';
    showPicture(q('img'), `Images/Plans/${a.number}.webp`, 6, i ? 2 : 1);
  },
  highlight(i) {
    const shape = APARTMENTS[i].shape;
    $('planShapes').querySelector('g').innerHTML = `<g class="lit"><polygon points="${shape}" fill="none" stroke="#ffbe6e" stroke-width="26" stroke-linejoin="round" opacity=".95" filter="url(#flatGlow)"/><polygon points="${shape}" fill="rgba(255,240,215,.46)" filter="url(#flatSoft)"/></g>`;
  },
  shift(offset) {
    this.offset = offset;
    this.flats.forEach((flat, k) => style(flat, 'transform', `translate3d(${(offset + (k - 1) * this.step).toFixed(2)}px,0,0)`));
    style(this.flats[0], 'opacity', offset > 0 ? 1 : 0);                  // the previous card only shows while sliding back
    style(this.flats[1], 'opacity', 1); style(this.flats[2], 'opacity', 1);
  },
  reset() { this.slide = null; this.auto = true; this.settle(0); },
  settle(i) {
    const n = APARTMENTS.length;
    if (i !== this.now) { this.now = i; this.highlight(i); }
    this.fill(this.flats[0], (i + n - 1) % n); this.fill(this.flats[1], i); this.fill(this.flats[2], (i + 1) % n);
    this.shift(0); this.restFrom = performance.now();
  },
  move(to, ms, soft, done) { this.slide = { from: this.offset, to, ms, soft, done, start: performance.now() }; },
  go(direction, target, ms) {                                             // the card on that side takes the apartment that arrives
    const n = APARTMENTS.length, i = target === undefined ? (this.now + direction + n) % n : target;
    this.fill(this.flats[1 + direction], i); this.highlight(i);
    this.move(-direction * this.step, ms || 950, !ms, () => {
      if (direction > 0) this.flats.push(this.flats.shift()); else this.flats.unshift(this.flats.pop());
      this.now = i; this.settle(i);
    });
  },
  finish() { const s = this.slide; if (!s) return; this.slide = null; if (s.done) s.done(); else this.shift(0); },
  pick(i) {
    this.auto = false; this.finish();
    const n = APARTMENTS.length;
    if (i !== this.now) this.go((i - this.now + n) % n <= n / 2 ? 1 : -1, i, 520);
  },
  drag(dx) { this.auto = false; if (!this.slide) this.shift(dx); },
  release(dx, speed) {
    if (this.slide) return;
    if (Math.abs(dx) > this.step * .22 || Math.abs(speed) > .35) this.go((Math.abs(speed) > .35 ? speed > 0 : dx < 0) ? 1 : -1, undefined, 480);
    else this.move(0, 260, false);
  },
  cardAt(y) { const r = $('flats').getBoundingClientRect(); return y >= r.top && y <= r.top + this.flats[1].offsetHeight; },

  /* ---------- two fingers zoom the 3D plan where it sits; it springs back when pinched out ---------- */
  pinching() {
    const read = e => { const [a, b] = e.touches; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    addEventListener('touchstart', e => {
      if (e.touches.length !== 2 || !this.onPage || Zoom.on) return;
      this.zoom *= this.breathNow; this.breathNow = 1; this.breath = 0; this.breathe = false;        // the breath becomes part of the zoom, so nothing jumps
      this.pinch = { ...read(e), zoom: this.zoom, panX: this.panX, panY: this.panY }; this.spring = null;
      Page.letGo(); if (!this.slide && this.offset) this.move(0, 200, true);
    }, { capture: true, passive: true });
    addEventListener('touchmove', e => {
      const p = this.pinch; if (!p || e.touches.length < 2) return;
      const q = read(e); this.zoom = clamp(p.zoom * q.d / p.d, 1, 3.5); this.pan(p.panX + q.x - p.x, p.panY + q.y - p.y);
    }, { capture: true, passive: true });
    const end = e => {
      if (!this.pinch || e.touches.length > 1) return;
      this.pinch = null; Page.dragged();
      if (this.zoom < 1.08) this.spring = { start: performance.now(), zoom: this.zoom, panX: this.panX, panY: this.panY };
    };
    addEventListener('touchend', end, { capture: true, passive: true }); addEventListener('touchcancel', end, { capture: true, passive: true });
  },
  pan(x, y) { const mx = (this.zoom - 1) * W * .55, my = (this.zoom - 1) * H * .3; this.panX = clamp(x, -mx, mx); this.panY = clamp(y, -my, my); },
  get zoomed() { return this.zoom > 1.07; },

  draw(now, dt) {
    this.waiting();
    if (this.amount !== this.goal) this.amount = clamp(this.amount + (this.goal ? 1 : -1) * dt / .8);
    this.page = this.goal === 1 && this.amount >= .72 ? Math.min(1, this.page + dt / .8) : Math.max(0, this.page - dt / .25);
    fade($('plans'), part(this.amount, 0, .12));
    $('plans').classList.toggle('on', this.amount > .9 && this.goal === 1);
    style($('planPage'), 'visibility', this.page > 0 && this.amount > 0 ? 'visible' : 'hidden');
    const texts = ease(part(this.page, .4, 1));
    fade($('backToFloors'), texts);
    if (!this.amount) return;
    this.frames.seek(this.amount);
    if (!this.page) return;

    if (this.slide) {
      const s = this.slide, k = clamp((now - s.start) / s.ms);
      this.shift(s.from + (s.to - s.from) * (s.soft ? ease(k) : 1 - Math.pow(1 - k, 3)));
      if (k >= 1) this.finish();
    }
    if (this.spring) {
      const s = this.spring, k = clamp((now - s.start) / 280), e = 1 - Math.pow(1 - k, 3);
      this.zoom = mix(s.zoom, 1, e); this.panX = s.panX * (1 - e); this.panY = s.panY * (1 - e);
      if (k >= 1) this.spring = null;
    }
    // the plan sways slowly, and breathes until the first pinch to show that it can be zoomed
    const b = this.base, calm = Math.max(0, 1 - Math.max(0, this.zoom - 1.06) * 4), t = now / 1000;
    const swayY = 2.4 * Math.sin(t * 2 * Math.PI / 10) * calm, swayX = 1.2 * Math.sin(t * 2 * Math.PI / 14 + 1) * calm;
    this.breath += ((this.breathe && this.zoom <= 1.001 ? 1 : 0) - this.breath) * (1 - Math.pow(.95, dt * 60));
    this.breathNow = 1 + .025 * (1 - Math.cos(t * 2 * Math.PI / 4)) * this.breath;
    style($('plan3d'), 'transform', `translate3d(${(b.x + this.panX).toFixed(2)}px,${(b.y + this.panY).toFixed(2)}px,0) perspective(${b.depth.toFixed(1)}px) rotateX(${(PLAN_3D.tiltX + swayX).toFixed(3)}deg) rotateY(${(PLAN_3D.tiltY + swayY).toFixed(3)}deg) scale(${(b.scale * this.zoom * this.breathNow).toFixed(5)})`);
    style($('plan3d'), 'opacity', ease(part(this.page, 0, .7)));
    style($('planDim'), 'opacity', ease(this.page));
    const aside = 1 - part(this.zoom, 1.07, 1.3);                          // zoomed in: the card steps aside so the plan can be studied
    fade($('flats'), texts * aside); fade($('stepInside'), texts * aside);
    $('planPage').classList.toggle('on', this.page > .8);
    if (Interiors.open || Zoom.on || this.zoomed || Page.holdsCard) this.restFrom = now;
    else if (this.auto && this.page >= 1 && this.goal === 1 && !this.slide && now - this.restFrom > 2000) this.go(1);      // each apartment rests 2 s
  }
};

/* ---------- the 2D plan, full screen ---------- */
const Zoom = {
  on: false, scale: 1, x: 0, y: 0, w: 0, h: 0, top: 64, fingers: new Map(), start: null, several: false, tap: { time: 0, x: 0, y: 0 },
  show(i) {
    if (this.on) return;
    const a = APARTMENTS[i], img = $('zoomPicture');
    $('zoomTitle').innerHTML = `Apartment ${two(a.number)}<span>${TYPES[a.type].name}</span>`;
    img.src = Plans.flats[1].querySelector('img').src;
    const sharp = new Image(); sharp.onload = () => { if (this.on && Plans.now === i) img.src = sharp.src; }; sharp.src = encodeURI(`Images/Plans Zoom/${a.number}.webp`);
    this.on = true; this.fingers.clear(); this.start = null;
    $('zoom').classList.add('on'); $('zoom').setAttribute('aria-hidden', 'false');
    $('zoomHint').style.opacity = 1; setTimeout(() => { $('zoomHint').style.opacity = 0; }, 3500);
    this.fit();
    history.pushState({ zoom: true }, '');                                 // the phone's Back button closes the plan, not the page
  },
  close() { if (!this.on) return; if (history.state && history.state.zoom) history.back(); this.hide(); },
  hide() {
    if (!this.on) return;
    this.on = false; $('zoom').classList.remove('on'); $('zoom').setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!this.on) $('zoomPicture').removeAttribute('src'); }, 300);
  },
  fit() {
    const img = $('zoomPicture'), ratio = img.naturalWidth ? img.naturalWidth / img.naturalHeight : 1461 / 1567;
    this.w = Math.min(W - 28, (H - this.top - 26) * ratio); this.h = this.w / ratio;
    img.style.width = this.w + 'px'; img.style.height = this.h + 'px'; this.scale = 1; this.apply();
  },
  apply() {
    const w = this.w * this.scale, h = this.h * this.scale, room = H - this.top;
    this.x = w <= W ? (W - w) / 2 : clamp(this.x, W - w, 0);
    this.y = h <= room ? this.top + (room - h) / 2 : clamp(this.y, H - h, this.top);
    $('zoomPicture').style.transform = `translate(${this.x}px,${this.y}px) scale(${this.scale})`;
  },
  /* zooms around a point: the point that was under the fingers at the start stays under them */
  to(scale, x, y, from = { scale: this.scale, x: this.x, y: this.y, cx: x, cy: y }) {
    this.scale = clamp(scale, 1, 5);
    const grown = this.scale / from.scale;
    this.x = x - (from.cx - from.x) * grown; this.y = y - (from.cy - from.y) * grown;
    this.apply();
  },
  pair() { const [a, b] = [...this.fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; },
  listen() {
    const e0 = $('zoom'), at = e => ({ x: e.clientX - Page.left, y: e.clientY - Page.top });
    e0.addEventListener('pointerdown', e => {
      if (e.target.closest('#zoomClose')) return;
      e0.setPointerCapture(e.pointerId);
      const p = at(e); this.fingers.set(e.pointerId, { ...p, x0: p.x, y0: p.y });
      if (this.fingers.size === 2) { this.several = true; this.start = { ...this.pair(), scale: this.scale, x: this.x, y: this.y }; }
    });
    e0.addEventListener('pointermove', e => {
      const f = this.fingers.get(e.pointerId); if (!f) return;
      const { x, y } = at(e), dx = x - f.x, dy = y - f.y; f.x = x; f.y = y;
      if (this.fingers.size >= 2 && this.start) { const p = this.pair(); this.to(this.start.scale * p.d / this.start.d, p.cx, p.cy, this.start); }
      else if (this.scale > 1.001) { this.x += dx; this.y += dy; this.apply(); }
    });
    const up = e => {
      const f = this.fingers.get(e.pointerId); if (!f) return;
      this.fingers.delete(e.pointerId); this.start = null;
      const single = !this.fingers.size && !this.several; if (!this.fingers.size) this.several = false;
      if (!single || e.type !== 'pointerup' || Math.hypot(f.x - f.x0, f.y - f.y0) >= 10) return;
      const now = performance.now(), t = this.tap;
      if (now - t.time < 320 && Math.hypot(f.x - t.x, f.y - t.y) < 36) { t.time = 0; this.to(this.scale > 1.05 ? 1 : 2.6, f.x, f.y); }
      else this.tap = { time: now, x: f.x, y: f.y };
    };
    e0.addEventListener('pointerup', up); e0.addEventListener('pointercancel', up);
    $('zoomClose').onclick = () => this.close();
    addEventListener('popstate', () => this.hide());
    $('zoomPicture').addEventListener('load', () => { if (this.on && this.scale === 1) this.fit(); });
  }
};
