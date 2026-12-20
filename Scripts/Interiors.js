'use strict';
/* Eight interiors, six video chapters and the ending.
   level: 0-7 interiors, 8-13 chapters, 14 ending. */
const ENDING = INTERIORS.length + CHAPTERS.length;
const pause = ms => new Promise(done => setTimeout(done, ms));

const Interiors = {
  open: false, level: 0, busy: false, steppedAt: 0, slides: [], ticks: [], chapters: [], playing: null, awaiting: null, heading: null, endingTimers: [],

  start() {
    INTERIORS.forEach((room, i) => {
      const path = `Images/Interiors/${room.file}.webp`;
      Loader.add(path, 7 + i * .1); Loader.add(`Images/Stand-Ins/${room.file}.webp`, 7 + i * .1, 0);
      const e = add($('slides'), 'div', 'slide', `<img alt="${room.room.replace('&', '&amp;')}"><div class="words"><small>${room.room.replace('&', '&amp;')}</small><p>${room.text}</p></div>`);
      this.slides.push({ e, img: e.firstChild, path });
      this.ticks.push(add($('ticks'), 'i'));
    });
    CHAPTERS.forEach((data, c) => {
      const scene = 8 + c, box = add($('chapters'), 'div', 'chapter'), rest = add(box, 'div', 'rest'), still = data.still ? add(rest, 'img') : null, poster = data.poster ? add(rest, 'img') : null;
      if (still) { still.alt = ''; Loader.add(`Images/${data.still}.webp`, scene); }
      if (poster) { poster.alt = ''; const small = Loader.add(`Images/Stand-Ins/${data.loop}.webp`, scene, 0); small.ready.then(() => { poster.src = small.url; }); }
      this.chapters.push({
        data, scene, box, rest, still, poster,
        text: add($('interiors'), 'div', 'chapterText' + (data.dark ? ' dark' : ''), `<p>${data.text}</p>`),
        move: new Clip(box, data.move, scene, 1, { before: rest }),
        loop: data.loop ? new Clip(rest, data.loop, scene, 2, { loop: true }) : null,
        back: new Clip(box, data.move + ' Reverse', scene, 4)
      });
    });
    $('backToPlans').onclick = () => { if (!this.busy) this.close(); };
    this.endingWords();
  },

  layout() { for (const c of this.chapters) { this.fit(c.still, c.data.stillCut, STILL_SHOT, c.data.view); this.fit(c.poster, c.data.loopCut, VIDEO_SHOT, c.data.view); if (c.loop) this.fit(c.loop.video, c.data.loopCut, VIDEO_SHOT, c.data.view); } },
  /* shows the right part of a wide shot of which the phone file holds only a slice */
  fit(e, cut, shot, view) {
    if (!e) return;
    const k = Math.max(H / shot.high, W / cut.width), seen = W / k, share = cut.width - seen < 1 ? .5 : clamp(((shot.wide - seen) * view / 100 - cut.left) / (cut.width - seen));
    place(e, 0, (H - shot.high * k) / 2, cut.width * k, shot.high * k);
    style(e, 'transform', `translate3d(${(-(cut.width - seen) * k * share).toFixed(2)}px,0,0)`);
  },

  show() {
    if (this.open) return;
    this.open = true; this.level = 0; this.steppedAt = performance.now();
    $('interiors').classList.add('on'); this.prepare(); this.drawSlides();
  },
  close() { this.open = false; this.steppedAt = performance.now(); $('interiors').classList.remove('on'); this.drawSlides(); setTimeout(() => { if (!this.open) this.prepare(); }, 1000); },
  drawSlides() {
    this.slides.forEach((s, i) => s.e.classList.toggle('on', this.open && i === Math.min(this.level, 7)));
    this.ticks.forEach((t, i) => t.classList.toggle('on', i === this.level));
    $('counter').textContent = `${two(Math.min(this.level, 7) + 1)} / ${two(INTERIORS.length)}`;
  },

  /* keeps only the pictures and clips of this level and its direct neighbours */
  prepare() {
    const here = this.open ? this.level : -9, at = Math.min(here, ENDING - 1) - 8;
    this.slides.forEach((s, i) => {
      if (Math.abs(i - here) <= 1 && this.open || (i === 0 && Plans.busy)) showPicture(s.img, s.path, 7 + i * .1); else dropPicture(s.img);
    });
    this.chapters.forEach((c, i) => {
      const need = { move: i === at + 1 && at >= -2, loop: (i === at || i === at - 1) || (i === 0 && at >= -2 && at < 0), back: i === at };
      if (c.loop && i !== at) c.loop.pause();                                  // covered by the chapter on top of it
      for (const name of ['move', 'loop', 'back']) { const clip = c[name]; if (clip) need[name] ? this.attach(c, name) : clip.detach(); }
      if (c.still) { if (Math.abs(i - at) <= 1) showPicture(c.still, `Images/${c.data.still}.webp`, c.scene); else dropPicture(c.still); }
    });
  },
  attach(c, name) {
    const clip = c[name]; if (clip.video) return;
    clip.attach();
    if (name === 'loop') { const v = clip.video; this.fit(v, c.data.loopCut, VIDEO_SHOT, c.data.view); 
      if (c.poster) c.poster.style.opacity = 1;
      clip.firstPicture.then(() => {
        if (clip.video !== v) return;
        v.classList.add('on');
        if (c.poster) setTimeout(() => { if (clip.video === v) c.poster.style.opacity = 0; }, c.rest.classList.contains('on') ? 300 : 0);
      });
    }
    else this.fit(clip.video, c.data.moveCut, VIDEO_SHOT, name === 'move' ? this.viewBefore(c) : c.data.view);
  },
  viewBefore(c) { const i = this.chapters.indexOf(c); return i ? CHAPTERS[i - 1].view : c.data.view; },

  /* one swipe: 1 forward, -1 back */
  step(direction) {
    const rest = this.level >= 8 && this.level < ENDING ? CHAPTERS[this.level - 8].rest : 1100;
    if (!this.open || this.busy || performance.now() - this.steppedAt < rest) return;
    const next = this.level + direction;
    if (next < 0) { this.close(); return; }
    if (next > ENDING) return;
    if (this.level === ENDING) { this.hideEnding(); return; }
    if (next === ENDING) { this.showEnding(); return; }
    if (direction > 0 && next >= 8) { this.forward(next - 8); return; }
    if (direction < 0 && this.level >= 8) { this.backward(this.level - 8); return; }
    this.arrive(next); this.drawSlides();
  },
  arrive(level) { this.level = level; this.heading = null; this.busy = false; this.steppedAt = performance.now(); this.prepare(); },

  /* plays a move to its end; the next sentence appears 0.4 s before */
  async play(c, clip, from, to, text, under) {
    this.awaiting = clip;                                                   // not here yet: the percent bar shows; after 8 s the story goes on without it
    await Promise.race([clip.visible, pause(8000)]);
    this.awaiting = null;
    if (!clip.shownAt || clip.refused) { text.classList.add('on'); return; }
    const v = clip.video, ended = new Promise(done => { v.onended = done; });
    v.currentTime = 0; v.classList.add('on'); clip.play();
    if (under && under.loop) setTimeout(() => under.loop.pause(), 350);      // the move covers it now
    this.playing = { clip, cut: c.data.moveCut, from, to, text };
    await Promise.race([ended, pause((v.duration || 2) * 1000 + 4000)]);
    this.playing = null; text.classList.add('on');
  },
  async forward(i) {
    const c = this.chapters[i], before = this.chapters[i - 1];
    this.busy = true; this.heading = 8 + i;
    if (before) before.text.classList.remove('on'); else $('interiors').classList.add('away');
    if (before) before.back.detach();                                       // never more than four videos at once
    if (i > 1 && this.chapters[i - 2].loop) this.chapters[i - 2].loop.detach();
    this.attach(c, 'move'); if (c.loop) { this.attach(c, 'loop'); c.loop.rewind(); }
    await this.play(c, c.move, this.viewBefore(c), c.data.view, c.text, before);
    const rest = () => { c.rest.classList.add('on'); setTimeout(() => { if (c.move.video) c.move.video.classList.remove('on'); }, 300); };
    if (c.still) { await c.still.decode().catch(() => {}); rest(); }
    else { await Promise.race([c.loop.visible, pause(1500)]); rest(); }   // the last picture of the move stays until the loop runs; a late loop fades in over its poster
    if (c.loop) c.loop.play();
    this.level = 8 + i; this.steppedAt = performance.now();
    await pause(350);
    this.arrive(8 + i); this.steppedAt -= 350;
  },
  async backward(i) {
    const c = this.chapters[i], before = this.chapters[i - 1];
    this.busy = true;
    c.text.classList.remove('on');
    if (before && before.loop) before.loop.rewind();
    this.attach(c, 'back');
    await this.play(c, c.back, c.data.view, this.viewBefore(c), before ? before.text : { classList: { add() {} } }, c);
    c.rest.classList.remove('on');
    if (c.move.video) c.move.video.classList.remove('on');
    if (before) { if (before.loop) before.loop.play(); }
    else { $('interiors').classList.remove('away'); if (c.back.video) { c.back.video.classList.replace('on', 'off'); await pause(500); } }
    this.arrive(7 + i); this.drawSlides();
  },

  /* ---------- Welcome to Allegro ---------- */
  endingWords() {
    const word = 'ALLEGRO', middle = (word.length - 1) / 2;
    $('ending').lastChild.innerHTML = `<div class="top">Welcome to</div><div class="name">${[...word].map((letter, i) => `<span style="--from:${((i - middle) * .7).toFixed(2)}em">${letter}</span>`).join('')}</div><div class="line"></div>`;
  },
  showEnding() {
    const e = $('ending'); this.endingTimers.forEach(clearTimeout);
    if (e.classList.contains('played')) { e.classList.remove('played'); this.endingWords(); }
    this.chapters.at(-1).text.classList.add('out');
    void e.offsetWidth; e.classList.add('on', 'played');
    this.level = ENDING; this.steppedAt = performance.now();
  },
  hideEnding() {
    const e = $('ending'); e.classList.remove('on');
    this.level = ENDING - 1; this.steppedAt = performance.now();
    this.endingTimers = [
      setTimeout(() => this.chapters.at(-1).text.classList.remove('out'), 750),
      setTimeout(() => { e.classList.remove('played'); this.endingWords(); }, 800)
    ];
  },

  draw() {
    const p = this.playing; if (!p || !p.clip.video) return;
    const v = p.clip.video, k = v.duration ? clamp(v.currentTime / v.duration) : 0;
    this.fit(v, p.cut, VIDEO_SHOT, mix(p.from, p.to, ease(k)));
    if (v.duration && v.duration - v.currentTime <= .4) p.text.classList.add('on');
  },
  /* the clip the visitor is waiting for, if any */
  get late() {
    const c = this.chapters[this.level - 8];
    return this.awaiting || (c && c.poster && c.loop.video && !c.loop.shownAt && !c.loop.refused ? c.loop : null);
  },
  get scene() { return this.heading ? this.heading : this.level < 8 ? 7 + this.level * .1 : Math.min(this.level, ENDING - 1); }
};
