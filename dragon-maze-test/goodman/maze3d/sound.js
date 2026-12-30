/* All the sound of the maze. The music is composed and played here, note by note, so there is no licence and nothing to load.
   It listens to the game: calm while the player thinks, drums when the spaceman runs, tense when a dragon is near, dreamy while the dragons sleep. */
window.GameSound = (() => {
'use strict';
const hz = m => 440 * 2 ** ((m - 69) / 12), R = Math.random, MIN = .0001;
/* a song: tempo, eight bars of chords (root, notes of the chord), a tune in sixteenths (0 = rest, n = steps above the root of the key) */
const SONGS = {
  core: { bpm: 132, key: 43, ch: [[0, 0, 3, 7, 10], [1, 0, 4, 7, 10], [0, 0, 3, 7, 10], [6, 0, 3, 6, 10], [0, 0, 3, 7, 12], [-4, 0, 4, 7, 11], [1, 0, 4, 7, 10], [7, 0, 4, 7, 10]], bass: 'x.xxx.x.x.xxx.ox', arp: [0, 3, 1, 3, 2, 3, 1, 2], wave: 'square', tune: '12...7.8.7......|13...12.10......|12..15..19..18..|15......12......|7...10..12..15..|14......11......|13..12..10..8...|7.......11......' },
  deck: { bpm: 122, key: 45, ch: [[0, 0, 3, 7, 10], [0, 0, 3, 7, 10], [-4, 0, 4, 7, 11], [-2, 0, 4, 7, 9], [0, 0, 3, 7, 10], [3, 0, 4, 7, 11], [5, 0, 3, 7, 10], [7, 0, 4, 7, 10]], bass: 'x.xx..x.x.xx..xo', arp: [0, 2, 1, 3, 2, 1, 0, 3], wave: 'sawtooth', tune: '7...5.3.0.......|3...5.7.10......|12..10..8...7...|5.......2.......|7...5.3.0...3...|7...10..12......|15..12..8...5...|11......7.......' },
  alien: { bpm: 128, key: 40, ch: [[0, 0, 3, 7, 12], [1, 0, 4, 7, 11], [0, 0, 3, 7, 12], [-2, 0, 3, 7, 10], [0, 0, 3, 7, 12], [1, 0, 4, 7, 11], [5, 0, 3, 7, 10], [1, 0, 4, 7, 11]], bass: 'x..x..x.x..x..xx', arp: [0, 1, 2, 3, 2, 3, 1, 2], wave: 'square', tune: '12..13..12..7...|8.......5.......|12..15..13..12..|10......7.......|12..13..12..7...|13......8.......|17..15..12..8...|13..10..8.......' },
  liner: { bpm: 112, key: 50, ch: [[0, 0, 4, 7, 11], [-3, 0, 3, 7, 10], [-7, 0, 4, 7, 11], [-5, 0, 4, 7, 9], [0, 0, 4, 7, 11], [4, 0, 3, 7, 10], [-7, 0, 4, 7, 11], [-5, 0, 5, 7, 10]], bass: 'x...x.x.x...x..x', arp: [0, 2, 3, 1, 2, 0, 3, 2], wave: 'triangle', tune: '7.....4.2.......|4.....7.12......|9.....7.5.......|7...............|11....7.4.......|7.....11..14....|12....9.5.......|7.......2.......' },
  round: { bpm: 116, key: 48, ch: [[0, 0, 3, 7, 9], [5, 0, 4, 7, 10], [0, 0, 3, 7, 9], [5, 0, 4, 7, 10], [-4, 0, 4, 7, 11], [-2, 0, 4, 7, 9], [0, 0, 3, 7, 9], [7, 0, 4, 7, 10]], bass: 'x..o..x.x.o.x.xo', arp: [3, 1, 2, 0, 3, 2, 1, 2], wave: 'square', tune: '7.7.9...12..9...|7.......5.3.....|7.7.9...12..15..|14......12......|15..12..8...7...|10......5.......|7.7.9...12......|11......7.......' }
};
function create(ctx) {
  const now = () => ctx.currentTime, G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .18; lim.connect(ctx.destination);
  const master = G(.85, lim), mBus = G(.55, master), fBus = G(.9, master), hush = G(1, mBus), tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 900; tone.Q.value = .4; tone.connect(hush);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
  const room = ctx.createConvolver(); { const n = Math.floor(ctx.sampleRate * 1.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * (1 - i / n) ** 3.2; } room.buffer = b; } const wetM = G(.16, room), wetF = G(.22, room); room.connect(master);
  const echo = ctx.createDelay(1), back = G(.32, echo), eOut = G(.5, hush); echo.delayTime.value = .36; echo.connect(back); echo.connect(eOut);
  hush.connect(wetM); fBus.connect(wetF);
  // the long steel corridor: footsteps and dragons go through it, and come back twice
  const hall = G(1, fBus), hd = ctx.createDelay(1), hb = ctx.createGain(), hl = ctx.createBiquadFilter(), hw = G(.5, fBus), hr = G(.5, room); hd.delayTime.value = .17; hb.gain.value = .42; hl.type = 'lowpass'; hl.frequency.value = 1900; hall.connect(hd); hd.connect(hl); hl.connect(hb).connect(hd); hl.connect(hw); hall.connect(hr); hl.connect(hr);
  const place = (v, pan) => { const g = ctx.createGain(); g.gain.value = v; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(hall); } else g.connect(hall); return g; };
  let mOn = true, fOn = true; const live = new Set();
  /* one note */
  function note(to, type, f, t, d, v, o = {}) {
    const s = ctx.createOscillator(), g = ctx.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || d)); if (o.det) s.detune.value = o.det; const a = o.a || .006;
    g.gain.setValueAtTime(MIN, t); g.gain.linearRampToValueAtTime(v, t + a); if (o.hold) g.gain.setValueAtTime(v, t + Math.max(a, d * o.hold)); g.gain.exponentialRampToValueAtTime(MIN, t + d); let end = g;
    if (o.lp) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = o.q || 1; l.frequency.setValueAtTime(o.lp, t); if (o.lpTo) l.frequency.exponentialRampToValueAtTime(o.lpTo, t + d); g.connect(l); end = l; }
    s.connect(g); end.connect(to); if (o.echo) { const e = ctx.createGain(); e.gain.value = o.echo; end.connect(e).connect(echo); } s.start(t); s.stop(t + d + .03); return s;
  }
  function hiss(to, t, d, v, type, f, o = {}) {
    const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.Q.value = o.q || .8; l.frequency.setValueAtTime(f, t); if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(MIN, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .003)); g.gain.exponentialRampToValueAtTime(MIN, t + d); s.connect(l).connect(g).connect(to); s.start(t, R()); s.stop(t + d + .03); return g;
  }
  const kick = (to, t, v) => { note(to, 'sine', 150, t, .24, v, { to: 44, glide: .09, a: .002 }); hiss(to, t, .02, v * .25, 'highpass', 2500); }, snare = (to, t, v) => { hiss(to, t, .17, v, 'bandpass', 1900, { q: .6 }); note(to, 'triangle', 210, t, .1, v * .6, { to: 150 }); }, hat = (to, t, v, d = .04) => hiss(to, t, d, v, 'highpass', 7500);

  /* ---- the band ---- */
  let song = SONGS.deck, tune = [], playing = false, step = 0, next = 0, timer = 0, S = { mode: 'menu', run: 0, danger: 0, sleep: false, crowd: 2 }, level = { run: 0, danger: 0 };
  function bar16(n, t, len) {      // everything that sounds on sixteenth n
    const q = n % 16, bar = Math.floor(n / 16) % 8, turn = Math.floor(n / 128), c = song.ch[bar], root = song.key + c[0], cs = c.slice(1), menu = S.mode === 'menu', r = menu ? .55 : level.run, dg = menu ? 0 : level.danger, sl = S.sleep && !menu, to = tone;
    if (q === 0) cs.forEach((x, i) => { for (const det of [-7, 7]) note(to, 'sawtooth', hz(root + 12 + x), t, len * 16.5, .034, { a: .25, hold: .8, det: det + i, lp: 700 + dg * 900, lpTo: 1300 + dg * 1200 }); });
    const b = song.bass[q]; if (b !== '.' && !sl) note(to, 'sawtooth', hz(root - 12 + (b === 'o' ? 12 : 0)), t, len * 1.7, .19 + .05 * r, { lp: 420 + 900 * r + 700 * dg, lpTo: 180, q: 5 });
    if (!sl || q % 2 === 0) { const x = cs[song.arp[q % 8]], up = sl ? 36 : 24; note(to, sl ? 'triangle' : song.wave, hz(root + up + x), t, len * (sl ? 3 : 1.3), (sl ? .11 : song.wave === 'triangle' ? .1 : .04) * (.45 + .55 * r) * (q % 4 ? .75 : 1), { echo: .35 }); }
    if (r > .3 && !sl) {
      if (menu ? q % 8 === 0 : q % 4 === 0) kick(hush, t, .5 * r); if (q % 8 === 4) snare(hush, t, .2 * r); if (q % 2 === 0 || dg > .5) hat(hush, t, (q % 4 === 2 ? .12 : .06) * r, q % 8 === 6 ? .09 : .035); if (bar === 7 && q >= 12) snare(hush, t, .1 * r + (q - 12) * .03);
    }
    if ((menu || (turn % 2 === 1 && r > .3)) && !sl) { const m = tune[bar][q]; if (m != null) note(to, 'square', hz(song.key + 24 + m), t, len * 3.4, .055, { echo: .5, lp: 2600, a: .012, hold: .4 }); }
    if (dg > .3 && !sl) { if (q % 4 === 0) note(hush, 'sawtooth', hz(song.key + (q % 8 ? 13 : 12)), t, len * 2.6, .085 * dg, { lp: 900 + 1600 * dg, q: 4 }); if (dg > .65 && (q % 4 === 3 || q % 16 === 6)) note(hush, 'sine', 120, t, .16, .3 * dg, { to: 65 }); }
  }
  function pump(until) {
    const k = 1 - Math.exp(-.5); while (next < until) { if (step % 4 === 0) { level.run += ((S.run ? 1 : .15) - level.run) * (S.run ? .7 : .3); level.danger += (S.danger - level.danger) * k; tone.frequency.setTargetAtTime(S.mode === 'menu' ? 3200 : S.sleep ? 1800 : 900 + 3600 * level.run + 3500 * level.danger, Math.max(now(), next - .02), .15); }
      const bpm = song.bpm * (1 + (S.mode === 'menu' ? -.06 : .012 * (S.crowd - 2) + .05 * Math.round(level.danger * 2) / 2)), len = 60 / bpm / 4; if (mOn) bar16(step, next, len); step++; next += len; }
  }
  function start(look) { song = SONGS[look] || SONGS.deck; tune = song.tune.split('|').map(b => { const o = []; for (let i = 0; i < b.length;) { const m = /^\d+/.exec(b.slice(i)); if (m) { o[i] = +m[0]; i += m[0].length; } else i++; } return o; }); echo.delayTime.value = 60 / song.bpm * .75; step = 0; next = now() + .06; level = { run: .15, danger: 0 }; if (!playing) { playing = true; hush.gain.cancelScheduledValues(now()); hush.gain.setTargetAtTime(1, now(), .1); if (!(window.OfflineAudioContext && ctx instanceof OfflineAudioContext)) timer = setInterval(() => { if (ctx.state === 'running') { if (next < now() - .3) next = now() + .05; pump(now() + .22); } }, 55); } }
  function stop(fade = .4) { playing = false; clearInterval(timer); hush.gain.setTargetAtTime(0, now(), fade / 3); }
  const duck = (d, to = .35) => { if (!playing) return; const g = hush.gain, t = now(); g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .03); g.setTargetAtTime(1, t + d, .25); };

  /* ---- effects ---- */
  function growl(t, d, v, f = 1, to = fBus) {      // a dragon: a rough low voice through a throat, with breath
    const out = G(v, to), th = ctx.createBiquadFilter(), th2 = ctx.createBiquadFilter(), am = ctx.createGain(), lfo = ctx.createOscillator(), dep = ctx.createGain(); th.type = 'bandpass'; th.Q.value = 1.4; th.frequency.setValueAtTime(320 * f, t); th.frequency.linearRampToValueAtTime(850 * f, t + d * .35); th.frequency.exponentialRampToValueAtTime(240 * f, t + d); th2.type = 'lowpass'; th2.frequency.value = 2600;
    am.gain.value = .6; lfo.type = 'sawtooth'; lfo.frequency.setValueAtTime(34, t); lfo.frequency.linearRampToValueAtTime(21, t + d); dep.gain.value = .5; lfo.connect(dep).connect(am.gain); lfo.start(t); lfo.stop(t + d + .1); am.connect(th).connect(th2).connect(out); const low = G(.5, th2); am.connect(low);
    for (const [m, det] of [[1, 0], [1.5, 13], [.5, -9]]) { const o = note(am, 'sawtooth', 78 * f * m, t, d, .5, { a: d * .14, hold: .55, det }); o.frequency.linearRampToValueAtTime(128 * f * m, t + d * .3); o.frequency.exponentialRampToValueAtTime(52 * f * m, t + d); } hiss(am, t, d, .8, 'bandpass', 700 * f, { q: .7, a: d * .2, to: 300 * f });
  }
  const tr = () => (song.key - 45 + 18) % 12 - 6;      // fanfares in the key of the music
  const brass = (m, t, d, v = .16) => { m += tr(); for (const det of [-8, 8]) note(fBus, 'sawtooth', hz(m), t, d, v * .5, { a: .02, hold: .7, det, lp: 3400, lpTo: 1400 }); note(fBus, 'square', hz(m - 12), t, d, v * .22, { a: .02, hold: .7, lp: 1500 }); }, bell = (f, t, d, v) => { note(fBus, 'sine', f, t, d, v); note(fBus, 'sine', f * 2.76, t, d * .5, v * .3); };
  /* a voice inside a helmet: a buzzing throat through three moving formants. Each shape: seconds, pitch, first, second and third formant at the start, middle and end */
  const CRY = [{ d: .72, p: [300, 410, 150], f: [[760, 1180, 2500], [800, 1150, 2350], [470, 1180, 1650]] }, { d: .55, p: [340, 440, 190], f: [[820, 1250, 2550], [760, 1080, 2450], [420, 820, 2300]] }, { d: .8, p: [250, 370, 130], f: [[640, 1120, 2400], [780, 1160, 2300], [450, 1150, 1600]] }]; let cry = 0;
  function aargh(t, v) {
    const c = CRY[cry++ % CRY.length], d = c.d, k = .94 + R() * .14, src = G(1, G(0, fBus)), out = G(v, fBus), env = ctx.createGain(); env.gain.setValueAtTime(MIN, t); env.gain.linearRampToValueAtTime(1, t + .03); env.gain.setValueAtTime(1, t + d * .55); env.gain.exponentialRampToValueAtTime(MIN, t + d); env.connect(out);
    for (const [ty, m, g] of [['sawtooth', 1, .5], ['square', 1.004, .18]]) { const o = ctx.createOscillator(), a = G(g, src), w = ctx.createOscillator(), wd = ctx.createGain(); o.type = ty; o.frequency.setValueAtTime(c.p[0] * k * m, t); o.frequency.exponentialRampToValueAtTime(c.p[1] * k * m, t + d * .22); o.frequency.exponentialRampToValueAtTime(c.p[2] * k * m, t + d); w.type = 'triangle'; w.frequency.value = 27; wd.gain.setValueAtTime(3, t); wd.gain.linearRampToValueAtTime(26, t + d * .8); w.connect(wd).connect(o.frequency); o.connect(a); o.start(t); w.start(t); o.stop(t + d + .05); w.stop(t + d + .05); }
    hiss(src, t + d * .3, d * .7, .25, 'bandpass', 1500, { q: .5, a: d * .3 });
    [[1, 7], [.62, 9], [.3, 10]].forEach(([g, q], i) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(c.f[0][i], t); b.frequency.linearRampToValueAtTime(c.f[1][i], t + d * .4); b.frequency.linearRampToValueAtTime(c.f[2][i], t + d * .9); src.connect(b).connect(G(g * 2.4, env)); });
  }
  let foot = 0, clap = null; const REC = {}, pick = { roar: 0, cry: 0 };      // recordings; without them the sounds made here are used
  function rec(kind, n, t, v, to = fBus, rate = 1) { const l = REC[kind]; if (!l || !l.length) return false; const s = ctx.createBufferSource(), g = G(v, to); s.buffer = l[n % l.length]; s.playbackRate.value = rate; s.connect(g); s.start(t); return true; }
  const vary = () => .95 + R() * .1, roar = (t, v, rate = 1) => rec('roar', pick.roar, t, v, fBus, rate * vary()) || growl(t, 1.25, v), ouch = t => rec('cry', pick.cry, t, .75, fBus, vary()) || aargh(t, 1);
  const side = (pan, v) => { const g = G(v, fBus), p = ctx.createStereoPanner && ctx.createStereoPanner(); if (!p) return g; const i = G(v, p); p.pan.value = pan; p.connect(fBus); p.connect(room); return i; };
  const saws = (m, t, d, v, o) => { for (const [det, pan] of [[-13, -.7], [-5, .4], [4, -.3], [12, .7]]) { const f = hz(m + tr()); note(side(pan, 1), 'sawtooth', f, t, d, v, { ...o, det, to: o.to ? f * o.to : 0 }); } };      // one wide note: four voices, slightly apart
  const FX = {
    inhale: (t, v, d = 1) => { duck(d, .5); const o = place(v * .6, 0); hiss(o, t, d, .7, 'bandpass', 280, { q: 1.6, a: d * .85, to: 2600 }); note(o, 'sawtooth', 46, t, d, .5, { a: d * .7, lp: 300, lpTo: 900, to: 96 }); rec('snarl', 1, t, v * .3, o, .8); },
    flame: (t, v) => { duck(1, .35); const o = G(v * 2.4, fBus); hiss(o, t, 1.05, .75, 'lowpass', 1500, { a: .03, to: 420 }); hiss(o, t, .95, .4, 'bandpass', 2600, { q: .6, a: .05, to: 900 }); note(o, 'sawtooth', 58, t, .9, .35, { a: .03, lp: 260, to: 40 }); for (let i = 0; i < 16; i++) hiss(o, t + .06 + i * .055 + R() * .03, .03, .25 + R() * .35, 'bandpass', 700 + R() * 2400, { q: 2 }); hiss(room, t, .3, .3, 'lowpass', 1200); },      // a flamethrower: a wide rush, a low burn, crackle
    gate: t => { hiss(fBus, t + .02, .7, .5, 'lowpass', 420, { a: .1, to: 130 }); note(fBus, 'sawtooth', 62, t + .02, .68, .3, { a: .06, hold: .8, lp: 300, to: 40 }); hiss(fBus, t, .3, .12, 'highpass', 3800, { a: .03 }); note(fBus, 'sine', 90, t + .7, .3, .7, { to: 36, a: .002 }); hiss(fBus, t + .7, .07, .4, 'lowpass', 1500); for (let i = 0; i < 9; i++) FX.run(t + .78 + i * .165); },      // the wall sinks into the floor, a thud, and he walks out
    run: t => { foot ^= 1; const o = G(.5, fBus), f = foot ? 1 : .88; hiss(o, t, .035, .5, 'bandpass', 2300 * f, { q: 1.2 }); note(o, 'sine', 165 * f, t, .11, .42, { to: 70 }); note(o, 'triangle', 412 * f, t, .16, .12); note(o, 'sine', 1090 * f, t, .2, .06); hiss(o, t + .045, .03, .22, 'bandpass', 3400 * f, { q: 1.5 }); },      // boot on a steel plate
    wing: (t, v, pan) => { const o = place(v, pan); hiss(o, t, .26, .55, 'bandpass', 260, { q: .9, a: .09, to: 620 }); hiss(o, t + .2, .16, .3, 'bandpass', 520, { q: .9, a: .04, to: 200 }); note(o, 'sawtooth', 52, t, .34, .34, { a: .08, to: 41, lp: 240 }); hiss(o, t + .1, .04, .22, 'bandpass', 4200, { q: 4 }); hiss(o, t + .16, .04, .18, 'bandpass', 3600, { q: 4 }); },      // wings, a low rumble, claws
    snarl: (t, v, pan) => { duck(.5, .55); const o = place(1, pan); if (!rec('snarl', R() * 4 | 0, t, v * .75, o, vary())) growl(t, .62, v, 1.05 + R() * .35, o); },
    step: t => note(fBus, 'triangle', 420, t, .09, .3, { to: 620 }),
    go: t => {      // the opening flight, 4.4 seconds: a deep swell, glassy runs left and right, the air rushing by, then the ship opens up below
      duck(2.3, .12); const T = 2.25, c = [45, 52, 57, 60, 64, 71];
      note(fBus, 'sine', 38, t, T + .1, .26, { a: 1.2, hold: .9, to: 62 }); c.slice(0, 5).forEach((m, i) => saws(m, t + .05 * i, T, .021, { a: 1.5, hold: .95, lp: 160, lpTo: 4200, q: 3 }));
      for (let n = 0; n < 24; n++) { const u = n / 24, o = side(Math.sin(n * 1.9) * .8, .05 + .11 * u); note(o, 'triangle', hz(c[(n * 5) % 6] + 24 + tr() + (n % 7 === 6 ? 12 : 0)), t + T * (1 - (1 - u) ** 1.35), .32, .55, { a: .004 }); }
      hiss(side(-.6, 1), t + .3, T - .3, .1, 'bandpass', 300, { q: 1.4, a: 1.7, to: 5200 }); hiss(side(.6, 1), t + .9, T - .9, .1, 'bandpass', 500, { q: 1.4, a: 1.2, to: 7500 });
      note(fBus, 'sine', 120, t + T, 1.5, .55, { a: .003, to: 34, glide: .5 }); hiss(room, t + T, .5, .5, 'lowpass', 2600, { to: 120 }); [33, 45, 52, 57, 64, 69, 76].forEach(m => saws(m, t + T, 2.1, .029, { a: .012, hold: .1, lp: 5200, lpTo: 260, q: 1.5 })); [93, 88, 100, 95, 105].forEach((m, i) => note(side(i % 2 ? .7 : -.7, .06), 'sine', hz(m + tr()), t + T + .12 + i * .13, 1.1, .6, { a: .01 })); },
    roar: t => { duck(2, .45); roar(t, .65); },
    alarm: t => { duck(1.7); for (let i = 0; i < 2; i++) { const b = t + i * .62; for (const m of [50, 57, 63]) saws(m, b, .55, .05, { a: .03, hold: .55, lp: 900, lpTo: 3200, q: 4, to: 1.12 }); note(fBus, 'sine', 70, b, .5, .45, { a: .01, to: 42 }); hiss(side(i ? .5 : -.5, 1), b, .5, .07, 'bandpass', 900, { q: 2, a: .2, to: 3600 }); } roar(t + .75, .65, 1.06); },
    caught: t => { duck(1.4, .1); rec('snarl', R() * 4 | 0, t, .3, fBus, 1.1) || growl(t, .42, .5, 1.25); kick(fBus, t, .7); hiss(fBus, t, .22, .35, 'lowpass', 1800, { to: 200 }); ouch(t + .12); note(fBus, 'square', 520, t + .75, .5, .07, { to: 80, lp: 2000 }); },
    cry: t => { duck(1.2, .3); ouch(t); },
    gem: t => { duck(1.6, .3); note(fBus, 'sine', 900, t, .5, .1, { to: 3200, a: .02 }); hiss(fBus, t, .5, .06, 'highpass', 6500, { a: .2 }); [95, 90, 87, 83, 78, 75, 71].forEach((m, i) => { note(hall, 'sine', hz(m + tr()), t + .3 + i * .13, .9, .13, { a: .02 }); note(hall, 'sine', hz(m + tr()) * 1.006, t + .3 + i * .13, .9, .08, { a: .02 }); }); for (const a of [1.15, 2.2]) { hiss(fBus, t + a, .7, .22, 'bandpass', 240, { q: 2.5, a: .4, to: 420 }); note(fBus, 'sawtooth', 58, t + a, .7, .22, { a: .4, lp: 260 }); } },      // glass, a falling lullaby, and two snores
    wake: t => rec('snarl', 0, t, .4) || growl(t, .55, .5, .9),
    door: t => { duck(.4, .6); hiss(fBus, t, .5, .8, 'bandpass', 400, { q: 1.6, a: .16, to: 3800 }); note(fBus, 'sine', 180, t, .5, .3, { to: 1250, a: .05 }); note(fBus, 'sine', 1250, t + .22, .4, .1, { to: 320, a: .03 }); },
    no: t => { duck(.8, .4); hiss(fBus, t, .3, .35, 'lowpass', 900, { to: 150 }); note(fBus, 'square', 98, t, .16, .2, { lp: 900, hold: .8 }); note(fBus, 'square', 82, t + .2, .34, .2, { lp: 800, hold: .7 }); [523, 789, 1187].forEach(f => note(fBus, 'sine', f, t, .35, .05)); },
    ok: t => { duck(1.3, .25); [[69, 73, 76], [69, 73, 76], [74, 78, 81], [76, 81, 85]].forEach((c, i) => c.forEach(m => brass(m, t + [0, .12, .24, .42][i], [.1, .1, .16, .85][i], .12))); kick(fBus, t, .5); kick(fBus, t + .42, .7); hiss(fBus, t + .42, 1.1, .12, 'highpass', 4200); [88, 93, 97].forEach((m, i) => bell(hz(m + tr()), t + .5 + i * .07, .6, .06)); },
    win: t => { const T = .15; [[0, 57, 64, 69], [2, 57, 64, 69], [3, 57, 64, 69], [4, 57, 66, 74, 78], [8, 59, 68, 76, 80], [12, 57, 69, 76, 81, 85]].forEach(([n, ...c], i, l) => c.forEach(m => brass(m, t + n * T, i === l.length - 1 ? 2.4 : i < 3 ? .13 : .52, .1))); for (const n of [0, 2, 3, 4, 8, 12]) kick(fBus, t + n * T, .6); for (const n of [9, 10, 10.5, 11, 11.5]) snare(fBus, t + n * T, .16 + (n - 9) * .05); hiss(fBus, t + 12 * T, 2.4, .2, 'highpass', 3800); [81, 85, 88, 93, 97, 100].forEach((m, i) => bell(hz(m + tr()), t + 12.6 * T + i * .09, .9, .07)); cheer(t + 12 * T, 1); },
    fine: t => { [[0, 60, 64, 67], [3, 62, 65, 69], [6, 64, 67, 72]].forEach(([n, ...c], i) => c.forEach(m => brass(m, t + n * .13, i === 2 ? 1.4 : .35, .1))); kick(fBus, t + .78, .5); [84, 88, 91].forEach((m, i) => bell(hz(m + tr()), t + .9 + i * .1, .7, .06)); cheer(t + .8, .5); }
  };
  function cheer(t, v) { if (!clap) return; const s = ctx.createBufferSource(), g = G(v * .75, fBus); s.buffer = clap; g.gain.setTargetAtTime(0, t + 3.6, .5); s.connect(g); s.start(t); s.stop(t + 6); }
  function fx(k, v, pan) { if (fOn && FX[k] && ctx.state !== 'closed') FX[k](now() + .004, v, pan); }
  return { start, stop, fx, pump, FX, set: o => Object.assign(S, o), applause: b => { clap = b; }, record: (k, i, b) => { (REC[k] = REC[k] || [])[i] = b; }, choose: (k, i) => { pick[k] = i; }, music: on => { mOn = on; hush.gain.cancelScheduledValues(now()); hush.gain.setTargetAtTime(on && playing ? 1 : 0, now(), .08); }, effects: on => { fOn = on; }, get playing() { return playing; } };
}
return { create, SONGS };
})();
