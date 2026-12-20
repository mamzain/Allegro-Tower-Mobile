'use strict';
/* Logo, outline drawing, sunrise, aerial move, bird move and the front view.
   t runs 0 to 1 from the outline to the first street view card. */
const AERIAL_DONE = .6, FRONT_AT = .825;

const Opening = {
  aerial: new FrameSet({ canvas: $('aerialCanvas'), folder: 'Aerial', name: 'Frame', count: 62, scene: 1, blend: true }),
  bird: new FrameSet({ canvas: $('birdCanvas'), folder: 'Bird', name: 'Frame', count: 62, scene: 2, blend: true, standIns: ['Bird Frame 00.webp', 'Bird Frame 61.webp'] }),
  sunrise: new Clip($('aerialBox'), 'CAM-Aerial Sunrise - Web', 1, 2, { loop: true }),
  daytime: new Clip($('birdBox'), 'CAM-Bird Daytime - Web', 2, 2, { loop: true }),
  street: new Clip($('frontBox'), 'CAM-Street View Front - Web', 2, 2, { loop: true }),

  start() {
    this.aerial.size(738, 1080); this.bird.size(820, 1096);
    this.aerial.hold('near');
    showPicture($('frontPicture'), 'Images/Image 9-Day 16-9.webp', 2);
    Outline.start();
  },

  /* measured once per screen size */
  layout() {
    const a = AERIAL_SHOT, b = BIRD_SHOT;
    const k = Math.max(W / a.width, H / a.high), spare = a.width * k - W, view = a.high * W / H;
    const share = clamp(((a.wide - view) * .55 - a.left) / (a.width - view));       // which part of the aerial picture shows: 55% of the wide shot
    this.aerialLeft = -spare * share;
    place($('aerialBox'), this.aerialLeft, 0, a.width * k, a.high * k);

    // the bird move starts exactly where the aerial move ends: size, height and sideways place are matched
    const birdW = Math.max(W, H * b.wide / b.high), left = (W - birdW) / 2, s = birdW / b.wide;
    const sa = Math.max(W / a.wide, H / a.high), offset = (W - a.wide * sa) * .55;
    const scale = sa * BIRD_MATCH.scale / s, side = sa * BIRD_MATCH.x + offset - left;
    const drift = (scale - 1) * (W / 2 - left) + side;
    this.slide = Math.max(-(spare * (1 - share) - 1), Math.min(spare * share - 1, -drift));   // done by the aerial picture, as far as it has spare width
    this.match = { scale, x: side + this.slide, y: sa * BIRD_MATCH.y };
    for (const box of [$('birdBox'), $('frontBox')]) place(box, left + b.left * s, 0, b.width * s, b.high * s);
    $('birdBox').style.transformOrigin = -b.left * s + 'px 0';
    Outline.layout();
  },

  /* which clips exist now; t and u follow the page position */
  media(t, u, moving) {
    const move = part(t, AERIAL_DONE, FRONT_AT), use = (clip, on, play) => { if (on) { clip.attach(); play ? clip.play() : clip.pause(); } else clip.detach(); };
    use(this.sunrise, t < .36, t < .34);
    use(this.daytime, Loader.started && t > .28 && t < .72, t > .48 && t < .68);
    use(this.street, t > .58 && u < .45, move > .8 && u < .35);
    this.aerial.hold(t < .66 ? 'near' : 'closed');
    this.bird.hold(t > .34 && u < .2 ? 'near' : 'closed');
  },

  draw(logo, t, u) {
    const gone = 1 - ease(part(logo, .25, .55));
    fade($('loading'), gone); fade($('logo'), gone);
    fade($('mark'), part(logo, .6, .9));
    caption('capOutline', part(logo, .55, .85) * (1 - part(t, .03, .12)));
    Outline.draw(ease(part(logo, .45, .95)), 1 - ease(part(t, .12, .28)));

    const move = part(t, AERIAL_DONE, FRONT_AT), early = this.daytime.shown * part(t, .596, .6);
    fade($('aerial'), move < .9 ? ease(part(t, .04, .18)) : 0);
    this.aerial.seek(part(t, .3, .6));
    style($('aerialBox'), 'transform', `translate3d(${(this.slide * smoother(part(t, .32, .575))).toFixed(2)}px,0,0)`);
    if (this.sunrise.video) fade(this.sunrise.video, this.sunrise.shown * (1 - part(t, .3, .335)));
    caption('capSunrise', part(t, .22, .3) * (1 - part(t, .305, .335)));
    caption('capAerial', part(t, .345, .395) * (1 - part(t, .605, .64)));
    caption('capFront', part(move, .5, .6) * (1 - part(u, .05, .2)));

    fade($('bird'), u < .8 ? Math.max(part(move, 0, .04), early) : 0);
    if (!(move > 0 || early > 0) || u >= .8) return;
    this.bird.seek(move);
    const k = 1 - smoother(part(move, 0, .9)), m = this.match, leave = 1 - part(u, .12, .3), still = part(move, .97, 1) * leave;
    style($('birdBox'), 'transform', `translate3d(${(m.x * k).toFixed(2)}px,${(m.y * k).toFixed(2)}px,0) scale(${mix(1, m.scale, k).toFixed(5)})`);
    fade($('birdBox'), leave);
    fade($('birdDim'), 1 - ease(part(move, 0, .5)));
    if (this.daytime.video) fade(this.daytime.video, this.daytime.shown * (1 - part(move, 0, .12)));
    fade($('frontBox'), still);
    if (this.street.video) fade(this.street.video, this.street.shown);
  }
};

/* The tower drawn from the ground up by a wave of light. Its three pictures (line, glow, wide glow) are finished files. */
const Outline = {
  pad: 40, box: null, pictures: [], spare: document.createElement('canvas'), drawn: '', loaded: 0,
  start() {
    this.pictures = ['Outline', 'Outline Glow', 'Outline Halo'].map(name => {
      const img = new Image(); img.onload = () => { this.loaded++; this.drawn = ''; }; const file = Loader.add(`Images/${name}.webp`, 1); file.ready.then(() => { img.src = file.url; }); return img;
    });
  },
  layout() {
    const h = Math.min(H * .56, W * .8 * 1665 / 944), w = h * 944 / 1665, p = this.pad * w / 268;
    this.box = { w, h, p }; this.drawn = '';
    place($('outline'), W / 2 - w / 2 - p, H * .7 - h - p, w + 2 * p, h + 2 * p);
  },
  /* behind the loading screen: opens the three pictures and draws once, so the first swipe starts at once */
  warm() { this.draw(.9, 1); fade($('outline'), 0); return createImageBitmap($('outline')).then(copy => copy.close(), () => {}); },
  draw(k, opacity) {
    fade($('outline'), k > 0 ? opacity : 0);
    const { w, h, p } = this.box, d = Math.min(devicePixelRatio || 1, 2.5), show = k > 0 && opacity > 0, canvas = $('outline');
    if (!show) { if (canvas.width > 1 && k > 0) { canvas.width = canvas.height = this.spare.width = this.spare.height = 1; this.drawn = ''; } return; }   // out of sight: gives its memory back
    const key = k.toFixed(4);
    if (key === this.drawn || this.loaded < 3) return;
    this.drawn = key;
    const width = Math.round((w + 2 * p) * d), height = Math.round((h + 2 * p) * d), [line, glow, halo] = this.pictures, c = canvas.getContext('2d');
    if (canvas.width !== width) { canvas.width = this.spare.width = width; canvas.height = this.spare.height = height; }
    c.clearRect(0, 0, width, height);
    const pad = p * d, lw = w * d, lh = h * d, x = width / 2, y = pad + lh * .97, reach = lh * 1.03;
    if (k >= 1) { c.drawImage(line, pad, pad, lw, lh); return; }
    const through = (picture, stops, whole) => {                        // a picture seen through a round wave
      const s = this.spare.getContext('2d'), g = s.createRadialGradient(x, y, 0, x, y, reach);
      s.globalCompositeOperation = 'copy';
      whole ? s.drawImage(picture, 0, 0, width, height) : s.drawImage(picture, pad, pad, lw, lh);
      for (const [at, alpha] of stops) g.addColorStop(clamp(at), `rgba(255,255,255,${alpha})`);
      s.globalCompositeOperation = 'destination-in'; s.fillStyle = g; s.fillRect(0, 0, width, height);
      return this.spare;
    };
    c.drawImage(through(line, [[0, 1], [k, 1], [k + .002, 0], [1, 0]]), 0, 0);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 1 - part(k, .86, 1);
    const wave = through(glow, [[0, 0], [k - .1, 0], [k, 1], [k + .02, 0], [1, 0]], true);
    c.drawImage(wave, 0, 0); c.drawImage(wave, 0, 0);
    const settle = part(k, .78, 1) * (1 - part(k, .88, 1));
    if (settle > 0) {
      c.globalAlpha = .55 * settle; c.drawImage(halo, 0, 0, width, height);
      c.globalAlpha = .4 * settle; c.drawImage(glow, 0, 0, width, height);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
};

function caption(id, opacity) { const e = $(id); fade(e, opacity); style(e, 'transform', `translate3d(0,${(18 * (1 - opacity)).toFixed(2)}px,0)`); }
