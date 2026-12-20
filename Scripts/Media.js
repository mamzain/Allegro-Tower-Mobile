'use strict';
/* Shared helpers, numbered frames played as a move, and video clips. */
const $ = id => document.getElementById(id);
const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
const part = (t, from, to) => clamp((t - from) / (to - from));
const mix = (a, b, k) => a + (b - a) * k;
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const two = n => String(n).padStart(2, '0');
function add(parent, tag, className = '', html = '') {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}
/* writes a style only when it changed */
function style(e, name, value) { const seen = e._style || (e._style = {}); if (seen[name] !== value) { seen[name] = value; e.style[name] = value; } }
function fade(e, opacity) { opacity = Math.round(opacity * 1000) / 1000; style(e, 'opacity', opacity); style(e, 'visibility', opacity > 0 ? 'visible' : 'hidden'); }
function place(e, left, top, width, height) { style(e, 'left', left + 'px'); style(e, 'top', top + 'px'); style(e, 'width', width + 'px'); style(e, 'height', height + 'px'); }

/* Passes frames to the helper that opens them beside the page; gives nothing back when that is not possible. */
const Opener = {
  worker: null, waiting: new Map(), id: 0,
  start() {
    if (!ONLINE || !window.Worker) return;
    const answer = (id, frame) => { const done = this.waiting.get(id); this.waiting.delete(id); if (done) done(frame); };
    this.worker = new Worker('Scripts/Frame%20Worker.js');
    this.worker.onmessage = e => answer(e.data.id, e.data.frame);
    this.worker.onerror = () => { this.worker = null; for (const id of [...this.waiting.keys()]) answer(id); };
  },
  open(blob, size) {
    if (!this.worker) return null;
    return new Promise(done => { this.waiting.set(++this.id, done); this.worker.postMessage({ id: this.id, blob, size }); });
  }
};
Opener.start();

/* A numbered row of pictures drawn on a canvas. Only the frames that can be needed soon are kept open:
   closed - none (the canvas keeps showing the last one)
   near   - a few around the current one
   sparse - every second, plus the near ones
   all    - every frame, for moves too fast to open frames on the way */
class FrameSet {
  constructor({ canvas, folder, name, count, scene, blend = false, standIns = [], after = null }) {
    Object.assign(this, { canvas, count, blend, after, context: canvas.getContext('2d'), keep: 'closed', at: 0, direction: 0, drawn: '', open: new Map(), opening: new Set(), resize: null, round: 0, small: [] });
    this.files = Array.from({ length: count }, (_, i) => Loader.add(`Frames/${folder}/${name} ${two(i)}.webp`, scene, FrameSet.order(i, count)));
    for (const file of this.files) file.ready.then(() => this.fill());
    standIns.forEach((file, k) => {
      const small = Loader.add('Images/Stand-Ins/' + file, scene, 0);
      small.ready.then(() => { const img = new Image(); img.onload = () => { this.small[k] = img; this.draw(); }; img.src = small.url; });
    });
  }
  /* 8 evenly spread frames first, then every 4th, every 2nd, all */
  static order(i, count) {
    for (let k = 0; k < 8; k++) if (Math.round(k * (count - 1) / 7) === i) return 1;
    return i % 4 === 0 ? 2 : i % 2 === 0 ? 3 : 4;
  }
  size(width, height, resize = false) {
    if (this.round && Math.abs(width / this.canvas.width - 1) < .15) return;                // the address bar came or went: the frames in hand stay sharp enough
    this.canvas.width = width; this.canvas.height = height;
    this.resize = resize ? { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' } : null;
    this.round++; this.opening.clear();
    for (const frame of this.open.values()) frame.close();
    this.open.clear(); this.drawn = ''; this.fill();
  }
  hold(keep) { if (keep !== this.keep) { this.keep = keep; this.fill(); } }
  seek(position) {   // 0 to 1
    const at = clamp(position) * (this.count - 1);
    if (at === this.at) { this.direction = 0; return; }
    this.direction = Math.sign(at - this.at);
    const moved = Math.round(at) !== Math.round(this.at);
    this.at = at;
    if (moved) this.fill();
    this.draw();
  }
  wanted() {
    const here = Math.round(this.at), list = new Set(), ready = i => this.files[i] && this.files[i].state === 'ready';
    const take = i => { if (ready(i)) list.add(i); };
    if (this.keep === 'closed' && this.drawn) return list;
    let low = here, high = here;                                   // while frames are still arriving: the nearest one on each side
    while (low >= 0 && !ready(low)) low--;
    while (high < this.count && !ready(high)) high++;
    take(low); take(high);
    if (this.keep === 'closed') return list;
    const ahead = this.direction ? 5 : 3, behind = this.direction ? 1 : 3, d = this.direction || 1;
    for (let i = 0; i <= ahead; i++) { take(here + d * i); if (i && i <= behind) take(here - d * i); }
    if (this.keep !== 'near')
      for (const step of [6, 2, 1]) if (step > 1 || this.keep === 'all') for (let i = 0; i < this.count; i += step) take(i);
    return list;
  }
  fill() {
    const list = this.wanted(), round = this.round;
    for (const [i, frame] of this.open) if (!list.has(i)) { frame.close(); this.open.delete(i); }
    for (const i of list) {
      if (this.opening.size >= 4) return;
      if (this.open.has(i) || this.opening.has(i)) continue;
      this.opening.add(i);
      this.decode(this.files[i]).then(frame => {
        if (round !== this.round) { frame.close(); return; }
        this.opening.delete(i);
        if (this.wanted().has(i)) { this.open.set(i, frame); this.draw(); } else frame.close();
        this.fill();
      }, () => { if (round === this.round) { this.opening.delete(i); this.files[i].state = 'failed'; } });
    }
  }
  async decode(file) {
    const frame = file.blob && await Opener.open(file.blob, this.resize);
    if (frame) return frame;
    const source = new Image(); source.src = file.url; await source.decode();     // no helper (or opened from disk): on the page itself
    return this.resize ? createImageBitmap(source, this.resize) : createImageBitmap(source);
  }
  ready(order = 1) { return this.files.every((file, i) => FrameSet.order(i, this.count) > order || this.open.has(i)); }
  draw() {
    const low = Math.floor(this.at), k = this.at - low, exact = this.blend ? low : Math.round(this.at);
    let frame = this.open.get(exact), number = exact;
    for (let d = 1; !frame && d < this.count; d++) for (const i of [exact - d, exact + d]) if (!frame && this.open.has(i)) { frame = this.open.get(i); number = i; }
    const between = this.blend && number === low && k > .04 && this.open.has(low + 1) ? Math.round(k * 12) : 0;
    if (!frame) {
      if (this.drawn && this.drawn[0] !== 's') return;
      const k = this.at < this.count / 2 ? 0 : 1;
      frame = this.small[k] || this.small[1 - k]; number = 's' + k;
      if (!frame) return;
    }
    const key = number + ':' + between;
    if (key === this.drawn) return;
    const c = this.context, { width, height } = this.canvas;
    c.globalCompositeOperation = 'copy'; c.drawImage(frame, 0, 0, width, height); c.globalCompositeOperation = 'source-over';
    if (between) { c.globalAlpha = between / 12; c.drawImage(this.open.get(low + 1), 0, 0, width, height); c.globalAlpha = 1; }
    if (this.after) this.after(c, width, height);
    this.drawn = key;
    if (this.keep === 'closed') queueMicrotask(() => this.fill());
  }
}

/* One silent video. It exists only between attach() and detach(), so the phone never holds more than a few.
   It starts once by itself right after attaching, because an iPhone only downloads a video that plays, and then waits on its first frame. */
class Clip {
  constructor(parent, file, scene, order, { loop = false, before = null } = {}) {
    Object.assign(this, { parent, path: `Videos/${file}.mp4`, scene, order, loop, before, video: null, shownAt: 0, wanted: false, refused: false });
    if (!SAFARI) Loader.add(this.path, scene, order);
  }
  attach() {
    if (this.video) return;
    const v = this.video = document.createElement('video');
    v.muted = v.playsInline = true; v.loop = this.loop; v.preload = 'auto';
    for (const name of ['muted', 'playsinline', 'aria-hidden']) v.setAttribute(name, name === 'aria-hidden' ? 'true' : '');
    this.shownAt = 0; this.refused = false;
    this.visible = new Promise(done => { this.tell = done; });              // stop waiting: its first picture is there, or it will not come for now
    this.firstPicture = new Promise(done => { this.pictured = done; });     // only when the picture is really there, however late
    this.parent.insertBefore(v, this.before);
    const file = Loader.addVideo(this.path, this.scene, this.order);
    file.failed = () => { if (this.video === v) this.tell(); };             // could not be downloaded: the story goes on too
    if (file.state === 'failed') file.failed();
    file.ready.then(() => {
      if (this.video !== v) return;
      v.addEventListener('error', () => { if (this.video === v) this.refuse(); });
      v.src = file.url; this.start();
    });
  }
  detach() {
    const v = this.video;
    if (!v) return;
    this.video = null; this.wanted = false; this.shownAt = 0;
    v.pause(); v.onended = null; v.removeAttribute('src'); v.load(); v.remove();   // gives the memory back at once
  }
  start() {
    const v = this.video;
    if (!this.shownAt) {
      const drawn = () => {
        if (this.video !== v || this.shownAt) return;
        this.shownAt = performance.now();
        if (!this.wanted) this.rewind();
        this.tell(); this.pictured();
      };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(drawn);
      v.addEventListener('timeupdate', function once() { if (v.currentTime > 0) { v.removeEventListener('timeupdate', once); drawn(); } });
    }
    v.play().catch(e => { if (this.video === v && e.name === 'NotAllowedError') this.refuse(); });   // Low Power Mode: the still stays
  }
  refuse() { this.refused = true; this.tell(); if (this.video && this.video.onended) this.video.onended(); }   // the story goes on without it, at once
  /* 0 to 1: how much of it has arrived */
  get arrived() {
    const v = this.video, file = Loader.files.get(this.path);
    if (file) return file.state === 'ready' ? 1 : file.part;
    return v && v.duration && v.buffered.length ? clamp(v.buffered.end(0) / v.duration) : 0;
  }
  play() { if (this.wanted && this.video && !this.video.paused) return; this.wanted = true; if (this.video && this.video.src && !this.refused) this.start(); }
  pause() { if (!this.wanted) return; this.wanted = false; if (this.shownAt) this.video.pause(); }
  rewind() { this.wanted = false; if (!this.video || !this.shownAt) return; if (!this.video.paused) this.video.pause(); if (this.video.currentTime > 0) this.video.currentTime = 0; }
  get shown() { return this.shownAt && !this.refused ? ease(clamp((performance.now() - this.shownAt) / 400)) : 0; }   // fades in once its first picture is really there
}
