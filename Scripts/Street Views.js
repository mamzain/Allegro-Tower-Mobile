'use strict';
/* The three street view cards, a card opened full screen, and the move from day to sunset.
   Every card is a full-screen picture seen through an arch-shaped window. Only the window moves, so the picture never shifts. */
const Cards = {
  list: [], opened: -1, openAmount: 0, openGoal: 0, sunsetAt: -1e9, restFrom: 0, rested: false, useStill: false,
  clip: null,

  start() {
    const back = $('viewsBack'), views = $('views');
    CARDS.forEach((card, i) => {
      const blurred = add(back, 'img'); blurred.alt = '';
      Loader.add(`Images/${card.file} Blurred.webp`, 3).ready.then(() => { blurred.src = Loader.add(`Images/${card.file} Blurred.webp`, 3).url; });
      const e = add(views, 'div', 'card', '<img draggable="false"><i></i>'), img = e.firstChild;
      img.alt = card.title;
      showPicture(img, `Images/${card.file}.webp`, 3);
      const ring = add(views, 'div', 'ring'), text = add(views, 'div', 'cardText', `<h2>${card.title}</h2><p>${card.text}</p><span class="chip">&#8599; Tap to open</span>`);
      const dot = add($('dots'), 'button', '', '<i></i>'); dot.type = 'button'; dot.setAttribute('aria-label', card.title);
      dot.onclick = () => { if (this.live) Page.goTo(CARD + i); };
      e.onclick = () => { if (!this.live) return; if (Math.abs(Page.card * 2 - i) < .05) this.openCard(i); else Page.goTo(CARD + i); };
      this.list.push({ e, img, shade: e.lastChild, ring, text, dot, blurred });
    });
    add(back, 'div', 'viewsShade');
    this.fullText = add($('app'), 'div', 'fullText', '<div class="pill"><b>&#8249;</b> Swipe Up to Go Back</div><div class="words"><h1></h1><p></p></div>');
    this.fullText.remove();
    showPicture($('sunsetPicture'), 'Images/Image 2-Full Screen.webp', 4);
    this.clip = new Clip($('sunsetBox'), 'CAM-Building Sunset Street View - Web', 4, 1, { loop: true });
  },

  layout() {
    this.row = { left: 12, top: H * .12, height: H * .71, wide: (W - 36) * .78, thin: (W - 36) * .11 };
    CARDS.forEach((card, i) => {                                       // the picture covers the whole screen
      const w = Math.max(W, H * card.ratio), h = w / card.ratio;
      card.box = { left: (W - w) / 2, top: (H - h) / 2, width: w, height: h };
      place(this.list[i].img, card.box.left, card.box.top, w, h);
      place(this.list[i].text, 0, 0, this.row.wide, this.row.height);
    });
    // where the sunset picture sits at the end of the move
    const s = SUNSET_SHOT, k = Math.max(W / s.wide, H / s.high);
    this.end = { k, left: Math.min(0, Math.max(W - s.wide * k, W / 2 - s.centre * k)) };
    place($('sunsetBox'), this.end.left + s.left * k, 0, s.width * k, s.high * k);
  },

  /* the window of each card; the row always fills the width, so no measuring is needed */
  windows(position, spread) {
    const r = this.row; let left = r.left;
    return CARDS.map((_, i) => {
      const near = clamp(1 - Math.abs(i - position)), width = mix(r.thin, r.wide, near) * mix(spread, 1, near), box = { left, top: r.top, width, height: r.height, near };
      left += width + 6;
      return box;
    });
  },
  cut(box, radius) { return `inset(${box.top.toFixed(2)}px ${(W - box.left - box.width).toFixed(2)}px ${(H - box.top - box.height).toFixed(2)}px ${box.left.toFixed(2)}px round ${radius.toFixed(2)}px ${radius.toFixed(2)}px 0px 0px)`; },

  /* the cards take taps from just before they land until they start to leave */
  get live() { return Page.t > .9885 && Page.sunset < .02 && this.opened < 0; },
  openCard(i) {
    if (this.opened >= 0) return;
    this.opened = i; this.openGoal = 1;
    this.fullText.querySelector('h1').textContent = CARDS[i].title; this.fullText.querySelector('p').textContent = CARDS[i].text;
    this.list[i].e.appendChild(this.fullText); this.list[i].e.classList.add('open');
  },
  closeCard() { this.openGoal = 0; },

  /* the sunset rests at least a second and until its video has started, but never longer than 4 s */
  resting() { const d = performance.now() - this.sunsetAt; return d < SUNSET_REST_MS || (d < 4000 && !this.rested && !this.clip.refused); },

  media(near, playing, atCards) {
    if (near) this.clip.attach(); else { this.clip.detach(); this.useStill = true; }
    if (atCards) { this.restFrom = 0; this.rested = false; this.clip.rewind(); this.useStill = !this.clip.shown; return; }
    if (this.clip.shown >= 1 && this.covered && !this.restFrom) this.restFrom = performance.now();      // the second counts from when the video is really on screen
    if (this.restFrom && performance.now() - this.restFrom >= SUNSET_REST_MS) this.rested = true;
    if (this.rested && playing) this.clip.play(); else this.clip.pause();
  },

  /* u: front view to first card. position: which card, 0 to 2. x: last card to sunset. */
  draw(u, position, x, dt) {
    const t = u < .65 ? .64 + .2 * part(u, .5, .65) : .84 + .16 * part(u, .65, 1);
    const all = ease(part(t, .64, .84)), grow = ease(part(t, .66, .86)), spread = ease(part(t, .86, .96)), ready = part(t, .93, .98);
    if (this.openAmount !== this.openGoal) this.openAmount = clamp(this.openAmount + Math.sign(this.openGoal - this.openAmount) * dt / .75);
    if (!this.openGoal && !this.openAmount && this.opened >= 0) { this.list[this.opened].e.classList.remove('open'); this.fullText.remove(); this.opened = -1; }

    const boxes = this.windows(position, spread), out = ease(part(x, 0, .33)) * W * .8, leave = 1 - part(x, 0, .12), sunsetCovers = this.covered && (this.clip.shown >= 1 || this.useStill);
    const gone = sunsetCovers || x >= .6;
    fade($('viewsBack'), gone ? 0 : all);
    fade($('dots'), gone ? 0 : all * ready * leave);
    this.list.forEach((card, i) => {
      let box = boxes[i], radius = box.width / 2, shown = all;
      const last = i === CARDS.length - 1, edge = box.near * part(grow, .8, 1);
      if (i === 0) {                                                    // the first card is also the arch that closes around the front view
        shown = part(u, 0, .12);
        const k = ease(part(u, .12, .55)), w = H * .8;
        if (k < 1) { box = { left: mix((W - w) / 2, box.left, k), top: mix(0, box.top, k), width: mix(w, box.width, k), height: mix(H, box.height, k), near: 1 }; radius *= k; }
        card.light = Math.sin(Math.PI * part(u, .1, .6)) * (u < 1 ? 1 : 0);
        this.glow(card.ring, card.light);
      }
      if (last && x > 0) {                                              // the last card opens to the whole screen and lines up with the sunset picture
        const k = ease(part(x, 0, .5));
        box = { left: mix(box.left, 0, k), top: mix(box.top, 0, k), width: mix(box.width, W, k), height: mix(box.height, H, k), near: 1 }; radius *= 1 - k;
        this.line(card.img, 1 - (1 - k) * (1 - ease(part(x, .66, 1))));
      } else if (last) style(card.img, 'transform', 'none');
      if (i === this.opened) {
        const k = ease(this.openAmount);
        box = { left: mix(box.left, 0, k), top: mix(box.top, 0, k), width: mix(box.width, W, k), height: mix(box.height, H, k), near: 1 }; radius *= 1 - k;
      }
      fade(card.e, (last ? sunsetCovers : gone) ? 0 : shown);
      style(card.e, 'clipPath', this.cut(box, radius));
      style(card.e, 'transform', !last && out ? `translate3d(${-out}px,0,0)` : 'none');
      style(card.shade, 'opacity', (1 - box.near).toFixed(3));
      place(card.ring, box.left, box.top, box.width, box.height);
      style(card.ring, 'borderRadius', `${radius}px ${radius}px 0 0`);
      fade(card.ring, card.light > .01 ? shown : i === this.opened ? 0 : edge * all * (1 - part(x, 0, .04)));
      style(card.text, 'transform', `translate3d(${(box.left + box.width / 2 - this.row.wide / 2).toFixed(2)}px,${this.row.top}px,0)`);
      card.text.classList.toggle('on', Math.abs(i - position) < .02 && ready >= 1 && x < .02 && this.opened < 0);
      card.dot.classList.toggle('on', i === Math.round(position));
      fade(card.blurred, clamp(1 - Math.abs(i - position)));
    });

    const sun = ease(part(x, .5, .91));
    this.covered = sun >= 1;
    if (x > 0) this.line($('sunsetBox'), 1 - (1 - ease(part(x, 0, .5))) * (1 - ease(part(x, .66, 1))), true);
    fade($('sunset'), sun);
    fade($('sunsetPicture'), this.useStill || this.clip.refused ? 1 : 0);
    if (this.clip.video) fade(this.clip.video, this.clip.shown);
  },
  glow(ring, amount) {
    style(ring, 'boxShadow', amount > .01 ? `0 0 0 1px rgba(255,240,215,${(.7 * amount).toFixed(3)}),0 0 ${(10 + 34 * amount).toFixed(1)}px rgba(255,190,110,${(.55 * amount).toFixed(3)}),0 0 ${(40 + 60 * amount).toFixed(1)}px rgba(255,150,60,${(.28 * amount).toFixed(3)})` : '');
    style(ring, 'borderColor', amount > .01 ? 'transparent' : '');
  },
  /* moves the day picture (or the sunset over it) from its place in the card (k 0) to its place in the sunset view (k 1) */
  line(e, k, sunset) {
    const d = DAY_TO_SUNSET, s = SUNSET_SHOT, box = CARDS[2].box, size = box.width / d.size, end = this.end;
    const a = mix(size / d.scaleX, end.k, k), b = mix(size / d.scaleY, end.k, k);
    const left = mix(box.left - d.x * size / d.scaleX, end.left, k), top = mix(box.top - d.y * size / d.scaleY, 0, k);
    if (sunset) style(e, 'transform', `translate3d(${(left + s.left * a - end.left - s.left * end.k).toFixed(2)}px,${top.toFixed(2)}px,0) scale(${(a / end.k).toFixed(5)},${(b / end.k).toFixed(5)})`);
    else style(e, 'transform', `translate3d(${(left + a * d.x - box.left).toFixed(2)}px,${(top + b * d.y - box.top).toFixed(2)}px,0) scale(${(a * d.scaleX / size).toFixed(5)},${(b * d.scaleY / size).toFixed(5)})`);
  }
};
