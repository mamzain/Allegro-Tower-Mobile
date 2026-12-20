'use strict';
/* Downloads every file once, the scene on screen first, then the next ones.
   Scenes: 1 aerial, 2 bird move, 3 street views, 4 sunset, 5 floors, 6 plans, 7.0-7.7 interiors, 8-13 chapters.
   Order inside a scene: 0 blurred stand-in, 1 needed to show the scene, 2-4 makes it finer. */
const ONLINE = location.protocol.startsWith('http');
const SAFARI = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  || (/safari/i.test(navigator.userAgent) && !/chrome|android/i.test(navigator.userAgent));

const Loader = {
  files: new Map(), scene: 1, started: false, active: 0, planned: false,
  moving: () => false,   // set by Page.js: true while a transition plays

  add(path, scene, order = 1) {
    let file = this.files.get(path);
    if (!file) {
      file = { path, scene, order, state: 'waiting', tries: 0, from: 0, part: 0, url: '', blob: null };
      file.ready = new Promise(done => { file.done = done; });
      this.files.set(path, file);
      this.plan();
    }
    return file;
  },

  /* Safari only plays a video from its own address, so there the browser fetches videos itself. */
  addVideo(path, scene, order) {
    return SAFARI ? { url: encodeURI(path), ready: Promise.resolve() } : this.add(path, scene, order);
  },

  plan() {
    if (this.planned) return;
    this.planned = true;
    setTimeout(() => { this.planned = false; this.pump(); });
  },

  pump() {
    const now = performance.now(), moving = this.moving();
    while (this.active < 6) {
      let best = null, bestScore = Infinity;
      for (const file of this.files.values()) {
        if (file.state !== 'waiting' || file.from > now) continue;
        if (!this.started && !(file.scene === 1 && file.order === 1)) continue;        // until the page opens: only what the opening shows
        const away = file.scene - this.scene;
        if (moving && file.order > 0 && Math.abs(away) > 1.5) continue;
        const score = file.order === 0 ? -99 + Math.abs(away) : (away >= 0 ? away * 1.2 : 3 - away * 1.5) + file.order;
        if (score < bestScore) { bestScore = score; best = file; }
      }
      if (!best || (this.active >= 4 && Math.abs(best.scene - this.scene) >= .5)) return;   // 4 at once, 6 for the scene on screen
      this.fetch(best);
    }
  },

  fetch(file) {
    file.state = 'loading'; this.active++;
    const work = ONLINE ? this.receive(file) : Promise.resolve(null);                  // opened from disk: used directly
    work.then(blob => {
      file.blob = blob; file.url = blob ? URL.createObjectURL(blob) : encodeURI(file.path);
      file.state = 'ready'; file.done();
    }, () => {
      file.part = 0; file.state = ++file.tries < 3 ? 'waiting' : 'failed';
      file.from = performance.now() + 800 * file.tries;
      if (file.state === 'failed' && file.failed) file.failed();
    }).then(() => { this.active--; this.plan(); });
  },

  /* given up only when nothing arrives for 20 s, so a slow line still gets every file */
  async receive(file) {
    const stop = new AbortController(); let timer = 0;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 20000); };
    try {
      alive();
      const answer = await fetch(encodeURI(file.path), { signal: stop.signal });
      if (!answer.ok) throw new Error(answer.status);
      const size = +answer.headers.get('content-length'), type = answer.headers.get('content-type') || '', reader = answer.body.getReader(), parts = [];
      for (let got = 0; ;) {
        const { done, value } = await reader.read(); if (done) break;
        parts.push(value); got += value.length; file.part = size ? Math.min(.99, got / size) : 0; alive();
      }
      return new Blob(parts, { type });
    } finally { clearTimeout(timer); }
  },

  /* called a few times a second with the scene on screen */
  follow(scene) {
    if (scene !== this.scene) { this.scene = scene; this.retry(scene); }
    this.pump();
  },
  retry(scene) {
    for (const file of this.files.values())
      if (file.state === 'failed' && (scene === undefined || Math.abs(file.scene - scene) < .6)) { file.state = 'waiting'; file.tries = 0; file.from = 0; }
  },

  /* 0 to 1: how much of what this scene needs has arrived */
  progress(scene) {
    let all = 0, done = 0;
    for (const file of this.files.values())
      if (file.order === 1 && Math.abs(file.scene - scene) < .05) { all++; done += file.state === 'ready' ? 1 : file.part; }
    return all ? done / all : 1;
  }
};
addEventListener('online', () => { Loader.retry(); Loader.pump(); });
setInterval(() => { if (Loader.started) Loader.retry(Loader.scene); }, 10000);

/* Shows a picture; until it has arrived, its tiny blurred stand-in. */
function showPicture(img, path, scene, order = 1) {
  if (img.dataset.path === path) return;
  img.dataset.path = path;
  const file = Loader.add(path, scene, order), mine = () => img.dataset.path === path;
  if (file.url) { img.src = file.url; return; }
  const small = Loader.add('Images/Stand-Ins/' + path.split('/').pop(), scene, 0);
  small.ready.then(() => { if (mine() && !file.url) img.src = small.url; });
  file.ready.then(() => {
    const real = new Image(); real.src = file.url;
    real.decode().catch(() => {}).then(() => { if (mine()) img.src = file.url; });
  });
}
function dropPicture(img) { delete img.dataset.path; img.removeAttribute('src'); }
