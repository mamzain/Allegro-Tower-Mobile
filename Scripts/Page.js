'use strict';
/* Where you are in the story, the finger, and the one drawing loop. */
let W = 0, H = 0;

const Page = {
  left: 0, top: 0, pos: 0, goal: 0, run: null, opening: false,          // pos: screens from the top. goal: the step being moved to
  logo: 0, t: 0, card: 0, sunset: 0,                                    // smoothed positions: they follow pos softly
  finger: null, draggedAt: -1e9, opened: false, last: 0, sceneAt: 0, lateFrom: 0, scene: 1,
  get holdsCard() { return !!this.finger && this.finger.card; },
  get moving() { return !!this.run; },
  at(step) { return !this.run && Math.abs(this.pos - STEPS[step]) < .05; },
  nearest(pos) { let k = 0; STEPS.forEach((s, i) => { if (Math.abs(s - pos) < Math.abs(STEPS[k] - pos)) k = i; }); return k; },

  /* ---------- moving ---------- */
  moveTo(step, ms, curve) {
    this.goal = step; this.opening = false;
    this.run = { from: this.pos, to: STEPS[step], ms, curve, start: performance.now() };
  },
  goTo(step) {                                                          // street views, sunset, floors
    step = clamp(step, FRONT, FLOORS);
    if (this.run && this.goal === step) return;                         // already on the way
    this.goal = step;
    const to = STEPS[step], away = Math.abs(to - this.pos), both = (a, b) => Math.min(to, this.pos) >= STEPS[a] - .003 && Math.max(to, this.pos) <= STEPS[b] + .003;
    if (away < .003) return;
    if (both(LAST_CARD, SUNSET)) this.moveTo(step, CARDS_TO_SUNSET_MS * Math.min(1, away / 2), k => k);
    else this.moveTo(step, both(FRONT, CARD) ? FRONT_TO_CARDS_MS : away <= 2 ? 2 * clamp(350 + away * 120, 350, 450) : 2 * Math.min(2200, 450 + (away - 2) * 140), k => 1 - Math.pow(1 - k, 2.6));
  },
  openingStep(direction, from) {                                        // logo to front view: one swipe, one step, each at its own pace
    const on = this.opening && this.run;
    let k = from;
    if (k === undefined) {
      if (on) k = this.goal;
      else { k = 0; for (let i = 0; i <= FRONT; i++) if (STEPS[i] <= this.pos + .007) k = i; if (direction < 0 && this.pos - STEPS[k] > .007) k++; }
    }
    const next = clamp(k + direction, 0, FRONT);
    if (Math.abs(STEPS[next] - this.pos) < .003 || (on && next === this.goal)) return;
    const low = Math.min(this.pos, STEPS[next]), high = Math.max(this.pos, STEPS[next]), along = on && (STEPS[this.goal] - this.pos) * direction > 0;
    let ms = 0;
    for (let i = 0; i < FRONT; i++) ms += OPENING_MS[i] * Math.max(0, Math.min(high, STEPS[i + 1]) - Math.max(low, STEPS[i])) / (STEPS[i + 1] - STEPS[i]);
    this.moveTo(next, Math.max(250, along ? ms * 1.15 : ms), k => 1 - (1 - k) * (1 - k));
    this.opening = true;
  },
  advance(now) {
    const r = this.run; if (!r) return;
    const k = clamp((now - r.start) / r.ms);
    this.pos = r.from + (r.to - r.from) * r.curve(k);
    if (k < 1) return;
    this.run = null; this.opening = false;
    if (this.goal === SUNSET) Cards.sunsetAt = now;
  },

  /* ---------- the finger ---------- */
  zone() { return Cards.openGoal ? 'card' : Interiors.open ? 'interiors' : Plans.busy ? 'plans' : 'page'; },
  letGo() { this.finger = null; },
  dragged() { this.draggedAt = performance.now(); },
  down(e) {
    if ((e.pointerType === 'mouse' && e.button) || !this.opened || Zoom.on || Plans.pinch) return;
    const zone = this.zone(), early = this.pos < STEPS[FRONT] - .007;
    this.finger = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, at: e.timeStamp, zone, early, axis: '', far: 0, speed: 0, card: false, panned: false,
      step: this.run ? this.goal : this.nearest(this.pos) };             // where it rests, or is on its way to: a running move carries on under the finger
    if (zone === 'plans' && Plans.onPage && !Plans.zoomed && Plans.cardAt(e.clientY)) { this.finger.card = true; Plans.finish(); }
  },
  move(e) {
    const f = this.finger; if (!f || e.pointerId !== f.id) return;
    const now = e.timeStamp, dx = e.clientX - f.x0, dy = e.clientY - f.y0, stepX = e.clientX - f.x, stepY = e.clientY - f.y;
    f.far = Math.max(f.far, Math.abs(dx), Math.abs(dy));
    if (!f.axis && f.far > 8) f.axis = f.card && Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    f.speed = f.speed * .5 - (f.axis === 'x' ? stepX : stepY) / Math.max(1, now - f.at) * .5;
    f.x = e.clientX; f.y = e.clientY; f.at = now;
    if (f.zone === 'plans') {
      if (f.card && f.axis === 'x') Plans.drag(dx);
      else if (Plans.zoomed && f.far > 4) { Plans.pan(Plans.panX + stepX, Plans.panY + stepY); f.panned = true; }
    }
  },
  up(e) {
    const f = this.finger; if (!f || e.pointerId !== f.id) return;
    this.finger = null;
    if (f.far < 8) return;
    this.dragged();
    const speed = e.timeStamp - f.at > 120 ? 0 : f.speed, dx = f.x - f.x0, dy = f.y - f.y0, swipe = f.axis === 'y' && Math.abs(dy) >= 40 ? (dy < 0 ? 1 : -1) : 0;
    if (f.zone === 'card') { if (swipe > 0) Cards.closeCard(); return; }
    if (f.zone === 'interiors') { if (swipe) Interiors.step(swipe); return; }
    if (f.zone === 'plans') {
      if (f.card && f.axis === 'x') Plans.release(dx, speed);
      else if (!f.panned && !Plans.zoomed && swipe > 0 && Plans.onPage) Interiors.show();       // back to the floors only with the button
      return;
    }
    // the story: one swipe, one scene, on release
    const d = dy < 0 ? 1 : -1;
    if (Math.abs(dy) < 30 || Math.abs(dx) > Math.abs(dy)) return;         // too short, or sideways
    if (f.early || this.opening || this.pos < STEPS[FRONT] - .007) this.openingStep(d);
    else if (f.step === FRONT && d < 0) this.openingStep(-1, FRONT);
    else if (!(f.step === SUNSET && d > 0 && (this.run || Cards.resting()))) this.goTo(f.step + d);      // every swipe stops on the sunset, which rests before the floors
  },
  /* a mouse wheel or the arrow keys do what a swipe does */
  swipe(direction) {
    const zone = this.zone();
    if (!this.opened || Zoom.on || this.run) return;
    if (zone === 'card') { if (direction > 0) Cards.closeCard(); }
    else if (zone === 'interiors') Interiors.step(direction);
    else if (zone === 'plans') { if (direction > 0 && Plans.onPage) Interiors.show(); }
    else if (this.pos < STEPS[FRONT] - .007 || (direction < 0 && this.at(FRONT))) this.openingStep(direction);
    else if (!(this.at(SUNSET) && direction > 0 && Cards.resting())) this.goTo(this.nearest(this.pos) + direction);
  },

  listen() {
    const app = $('app');
    app.addEventListener('pointerdown', e => this.down(e), true);
    addEventListener('pointermove', e => this.move(e), true);
    addEventListener('pointerup', e => this.up(e), true); addEventListener('pointercancel', e => this.up(e), true);
    addEventListener('click', e => { if (performance.now() - this.draggedAt < 350) { e.stopPropagation(); e.preventDefault(); } }, true);   // the end of a swipe is not a tap
    for (const name of ['gesturestart', 'dragstart']) addEventListener(name, e => e.preventDefault());
    addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (Zoom.on) Zoom.close(); else if (Cards.openGoal) Cards.closeCard(); else if (Interiors.open && !Interiors.busy && Interiors.level < 8) Interiors.close(); else if (Plans.onPage) Plans.goal = 0; return; }
      const d = ['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key) ? 1 : ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0;
      if (d && !e.repeat && e.target.tagName !== 'BUTTON') { e.preventDefault(); this.swipe(d); }
    });
    let wheeled = 0; addEventListener('wheel', e => { const now = performance.now(); if (Math.abs(e.deltaY) > 4 && now - wheeled > 250) this.swipe(Math.sign(e.deltaY)); wheeled = now; }, { passive: true });
    let timer = 0; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => this.layout(), 150); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    document.fonts.ready.then(() => this.layout()); document.fonts.addEventListener('loadingdone', () => this.layout());
  },
  /* back from another app: a phone pauses every video meanwhile */
  wake() {
    const clips = [Opening.sunrise, Opening.daytime, Opening.street, Cards.clip, ...Interiors.chapters.flatMap(c => [c.move, c.loop, c.back])];
    for (const clip of clips) if (clip && clip.video && clip.video.src && clip.video.paused && !clip.video.ended && (clip.wanted || !clip.shownAt)) clip.start();
  },

  layout() {
    const box = $('app').getBoundingClientRect();
    W = box.width; H = box.height; this.left = box.left; this.top = box.top;
    $('app').style.setProperty('--w', W / 100 + 'px'); $('app').style.setProperty('--h', H / 100 + 'px');
    Opening.layout(); Cards.layout(); Floors.layout(); Plans.layout(); Interiors.layout(); if (Zoom.on) Zoom.fit();
  },

  /* ---------- what is kept open, and what loads next ---------- */
  manage(now) {
    const to = this.run ? STEPS[this.goal] : this.pos, u = part(this.t, FRONT_AT, 1), inside = Interiors.open, stage = !inside;
    Opening.media(this.t, u, this.moving);
    Cards.media(stage && Math.max(to, this.pos) > 11.5, !Plans.busy && !inside, this.sunset < .001);
    const goal = this.run ? this.goal : this.nearest(this.pos);
    // frames opened for a move stay until it is over, and nothing is opened for the next one meanwhile
    const still = Floors.amount === 1 && !this.run;
    Floors.tower.hold(!stage || Plans.busy ? 'closed' : goal === SUNSET || (goal === FLOORS && !still) ? 'all' : goal === FLOORS ? 'sparse' : Floors.amount > 0 ? 'near' : 'closed');
    Plans.frames.hold(inside ? 'closed' : Plans.goal ? (Plans.amount < 1 ? 'all' : 'sparse') : Plans.busy ? 'sparse' : goal === FLOORS && still ? 'all' : 'closed');
    if (now - this.sceneAt < 250) return;
    this.sceneAt = now;
    this.scene = inside ? Interiors.scene : Plans.busy || Plans.asked ? 6 : [1, 1, 1, 1, 2, 3, 3, 3, 4, 5][goal];
    Loader.follow(this.scene);
    const clip = inside && Interiors.late, done = clip ? Math.min(.99, clip.arrived) : Loader.progress(this.scene), late = this.opened && done < 1 && !Plans.asked;
    if (!late) this.lateFrom = 0; else if (!this.lateFrom) this.lateFrom = now;
    const show = late && now - this.lateFrom > 400;
    $('late').classList.toggle('on', show);
    if (show) { const percent = Math.round(done * 100); $('late').querySelector('b').style.width = percent + '%'; $('late').lastChild.textContent = `Loading ${percent}%`; }
  },

  draw(now) {
    const dt = Math.min(.05, (now - this.last) / 1000), soft = rate => 1 - Math.pow(1 - rate, dt * 60);   // same speed on every phone, however many pictures it draws
    this.last = now;
    this.advance(now);
    const follow = (name, goal, rate, close) => { this[name] += (goal - this[name]) * soft(rate); if (Math.abs(goal - this[name]) < close) this[name] = goal; };
    const p = this.pos, free = this.run ? .5 : .22;
    follow('logo', clamp(p / 2), .2, .0005);
    follow('t', clamp((p - 2) / 8), .15, .00005);
    follow('card', this.t > .97 ? clamp((p - 10) / 2) : 0, free, .0002);
    follow('sunset', this.card > .98 ? clamp((p - 12) / 2) : 0, free, .0002);
    this.manage(now);

    if (!Interiors.open || now - Interiors.steppedAt < 1100) {
      const behind = Plans.amount > (Plans.goal ? .15 : .5), u = part(this.t, FRONT_AT, 1);
      $('app').classList.toggle('inside', behind);                      // the plans cover everything behind them
      if (!behind) {
        Opening.draw(this.logo, this.t, u);
        Cards.draw(u, this.card * 2, this.sunset, dt);
        const floorGoal = this.run ? STEPS[this.goal] : p;
        Floors.draw(floorGoal > 14.5, p > 14.98, dt);
        caption('capSunset', part(this.sunset, .88, 1) * (1 - part(Floors.amount, 0, .6)));
      } else Floors.draw(true, true, 0);
      Plans.draw(now, dt);
    }
    if (Interiors.open) Interiors.draw();
    $('swipe').classList.toggle('on', this.opened && !this.run && !this.finger && this.zone() === 'page' && this.nearest(p) < FLOORS);
    requestAnimationFrame(next => this.draw(next));
  },

  /* A phone stalls the first time it shows a glow or a blur. So the outline, a lit floor and the plans are drawn once, almost invisibly, behind the loading screen. */
  async warm() {
    const frame = () => new Promise(done => requestAnimationFrame(done));
    Floors.light(0); document.body.classList.add('warm');
    await Outline.warm(); await frame(); await frame(); await pause(60);
    document.body.classList.remove('warm'); Floors.light(-1);
  },

  /* ---------- the loading screen: counts the files the first scene needs ---------- */
  load() {
    const start = performance.now(); let shown = 0, warmed = 0;
    const tick = now => {
      let real = .15 * ($('logo').complete ? 1 : 0) + .15 * Outline.loaded / 3 + .7 * Loader.progress(1);
      if (real > .999 || now - start > 8000) real = 1;                   // a very slow line: open anyway, the rest follows
      if (!warmed && (Outline.loaded === 3 || real === 1)) { warmed = 1; this.warm().then(() => { warmed = 2; }); }      // while the first files still arrive
      const goal = Math.min(real, clamp(now / 2000), warmed === 2 ? 1 : .92);
      shown += (goal - shown) * .08; if (goal >= 1 && shown > .995) shown = 1;
      $('loadingBar').style.width = shown * 100 + '%'; $('loadingPercent').textContent = Math.round(shown * 100);
      if (shown < 1) { requestAnimationFrame(tick); return; }
      Loader.started = true; Loader.pump();
      pause(350).then(() => { document.body.classList.remove('loading'); this.opened = true; this.last = performance.now(); requestAnimationFrame(next => this.draw(next)); });
    };
    requestAnimationFrame(tick);
  }
};

Loader.moving = () => Page.moving || Interiors.busy || (Plans.busy && Plans.page < 1);
Opening.start(); Cards.start(); Floors.start(); Plans.start(); Interiors.start(); Zoom.listen();
Page.layout(); Page.listen(); Opening.sunrise.attach(); Page.load();
