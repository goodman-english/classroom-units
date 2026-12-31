/* The dragon maze: a game of its own that app.js puts into the page. A small spaceman runs to one of four gates; dragons (or patrol robots) run after him.
   It never knows the right answer: onGate(i) tells app.js which gate was reached, and state() brings back what the teacher's page says about it.
   Nothing moves before the player does. Being caught only sends the spaceman back to the middle, and every second time one dragon goes home, so nobody gets stuck: the language decides the score, not the fingers.
   way: 'steer' (arrow keys, swipe, buttons), 'step' (one press = as far as the next crossing), 'letter' (choose a gate, he runs there alone and is never caught). */
window.DragonMaze = (() => {
'use strict';
const R = Math.random, pickOne = a => a[Math.floor(R() * a.length)], esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mix = a => { a = [...a]; for (let i = a.length; i--;) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const calm = () => document.documentElement.classList.contains('calm');
const LOOKS = {
 planet: { foe: 'Dragons', one: 'dragon', floor: '#F2CE93', speck: '#DDB071', top: '#2F9A93', hi: '#55BDB0', side: '#14555B', deco: ['#FF8A5C', '#FFD15C', '#8BE0C4'], cry: '#5B3FD6', sky: '#0B3440' },
 station: { foe: 'Patrol robots', one: 'robot', floor: '#E4EAF2', speck: '#C6D1E0', top: '#46669A', hi: '#6E8DBF', side: '#24395E', deco: ['#F0A04B', '#9CC4F2', '#F4F7FC'], cry: '#0B8F8A', sky: '#1B2B45' }
};
const FOE = { planet: [['#C2255C','#FF9DB8','#7A0F36'], ['#6B35C4','#C9A8FF','#3D1880'], ['#2D7D2F','#B4E08A','#164A1C']], station: [['#D9541E','#FFD3B0','#7E2B08'], ['#2F3E57','#AFC1DD','#141E30'], ['#0B7F7A','#A6E6E0','#044440']] };
const W = 15, H = 11, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], START = [7, 5], GATE = [[1, 1], [13, 1], [1, 9], [13, 9]], GC = ['#2456C7', '#B8380A', '#8D2FA0', '#00705D'], IDS = ['a', 'b', 'c', 'd'], NEST = [[7, 1], [7, 9], [1, 5]];
// loops everywhere; the four gates are the only dead ends
const isGate = (x, y) => GATE.findIndex(g => g[0] === x && g[1] === y);
function makeMaze() {
  const m = Array.from({ length: H }, () => Array(W).fill(1)), inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  const seen = new Set([START + '']), st = [START]; m[START[1]][START[0]] = 0;
  while (st.length) {
    const [x, y] = st[st.length - 1], o = mix([0, 1, 2, 3]).find(d => { const a = x + 2 * DX[d], b = y + 2 * DY[d]; return inside(a, b) && !seen.has([a, b] + '') && isGate(a, b) < 0; });
    if (o == null) { st.pop(); continue; }
    const a = x + 2 * DX[o], b = y + 2 * DY[o]; m[y + DY[o]][x + DX[o]] = 0; m[b][a] = 0; seen.add([a, b] + ''); st.push([a, b]);
  }
  const open = (x, y) => [0, 1, 2, 3].filter(d => !m[y + DY[d]][x + DX[d]]), shut = (x, y) => mix([0, 1, 2, 3]).filter(d => m[y + DY[d]][x + DX[d]] && inside(x + 2 * DX[d], y + 2 * DY[d]) && isGate(x + 2 * DX[d], y + 2 * DY[d]) < 0);
  for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) if (isGate(x, y) < 0) { let need = open(x, y).length < 2 ? 1 : R() < .22 ? 1 : 0; for (const d of shut(x, y)) if (need-- > 0) m[y + DY[d]][x + DX[d]] = 0; }
  for (const [x, y] of GATE) { m[y][x] = 0; const d = pickOne([0, 1, 2, 3].filter(d => inside(x + 2 * DX[d], y + 2 * DY[d]))); m[y + DY[d]][x + DX[d]] = 0; }
  return m;
}
/* ---------- drawing ---------- */
const TAU = Math.PI * 2;
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const blob = (c, x, y, rx, ry, f, a) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, a || 0, 0, TAU); c.fill(); };
function spaceman(c, x, y, s, d, k, moving) {      // s = one cell
  c.save(); c.translate(x, y); blob(c, 0, s * .36, s * .27, s * .09, 'rgba(0,0,0,.25)'); if (d === 3) c.scale(-1, 1);
  const side = d === 1 || d === 3, w = moving ? Math.sin(k * 13) * .11 : 0, u = s; c.translate(0, moving ? -Math.abs(Math.sin(k * 13)) * u * .05 : 0);
  const rr = (a, b, w_, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(a * u, b * u, w_ * u, h * u, r * u); c.fill(); }, O = '#22303A';
  rr(-.19 + w, .17, .16, .2, .06, O); rr(.03 - w, .17, .16, .2, .06, O); rr(-.17 + w, .16, .12, .17, .05, '#fff'); rr(.05 - w, .16, .12, .17, .05, '#E7ECEF');
  if (d !== 0) { if (side) { rr(-.33, -.1, .2, .3, .06, O); rr(-.31, -.08, .16, .26, .05, '#F2643D'); } }
  rr(-.23, -.08, .46, .33, .11, O); rr(-.2, -.06, .4, .28, .09, '#fff'); if (d === 0) { rr(-.15, -.05, .3, .26, .06, O); rr(-.12, -.03, .24, .22, .05, '#F2643D'); } else { rr(side ? 0 : -.1, .06, .2, .1, .03, '#F2643D'); }
  disc(c, 0, -.19 * u, .265 * u, O); disc(c, 0, -.19 * u, .235 * u, '#fff');
  if (d !== 0) { const vx = side ? .07 : 0; blob(c, vx * u, -.18 * u, .165 * u, .14 * u, O); blob(c, vx * u, -.18 * u, .145 * u, .12 * u, '#2F6FB5'); blob(c, (vx - .05) * u, -.23 * u, .05 * u, .03 * u, 'rgba(255,255,255,.85)', -.5); }
  c.strokeStyle = O; c.lineWidth = .035 * u; c.beginPath(); c.moveTo(.12 * u, -.4 * u); c.lineTo(.17 * u, -.5 * u); c.stroke(); disc(c, .17 * u, -.51 * u, .045 * u, '#F2643D'); c.restore();
}
function dragon(c, pts, s, col, k, asleep) {      // pts: head first, then the places it has just left
  const at = l => { let i = 1, r = l; while (i < pts.length) { const a = pts[i - 1], b = pts[i], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (n >= r && n) return [a[0] + (b[0] - a[0]) * r / n, a[1] + (b[1] - a[1]) * r / n]; r -= n; i++; } return pts[pts.length - 1]; };
  const [hx, hy] = pts[0], nk = at(.3), ang = Math.atan2(hy - nk[1], hx - nk[0]) || 0, S = 9;
  c.save();
  for (let i = S; i > 0; i--) { const [x, y] = at(i * .155), r = s * (.235 - i * .019); blob(c, x * s, y * s + s * .2, r * 1.1, r * .5, 'rgba(0,0,0,.18)'); }
  for (let i = S; i > 0; i--) { const [x, y] = at(i * .155), r = s * (.235 - i * .019), wob = calm() ? 0 : Math.sin(k * 6 - i * .7) * s * .02; disc(c, x * s, y * s + wob, r + s * .025, col[2]); disc(c, x * s, y * s + wob, r, i % 2 ? col[0] : col[1]); }
  const [bx, by] = at(.42), fl = asleep || calm() ? .3 : Math.sin(k * 11) * .5; c.save(); c.translate(bx * s, by * s); c.rotate(ang);
  for (const m of [-1, 1]) { c.save(); c.scale(1, m); c.rotate(-.25 + fl * .35); c.fillStyle = col[1]; c.strokeStyle = col[2]; c.lineWidth = s * .03; c.beginPath(); c.moveTo(.06 * s, -.1 * s); c.quadraticCurveTo(-.02 * s, -.5 * s, -.38 * s, -.5 * s); c.quadraticCurveTo(-.22 * s, -.38 * s, -.3 * s, -.27 * s); c.quadraticCurveTo(-.12 * s, -.27 * s, -.14 * s, -.08 * s); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  c.restore(); c.translate(hx * s, hy * s); c.rotate(ang); if (Math.abs(ang) > Math.PI / 2) c.scale(1, -1);
  c.fillStyle = '#FFF3D0'; c.strokeStyle = col[2]; c.lineWidth = s * .025; for (const o of [-.16, .02]) { c.beginPath(); c.moveTo((o - .06) * s, -.2 * s); c.quadraticCurveTo((o - .2) * s, -.36 * s, (o - .28) * s, -.43 * s); c.quadraticCurveTo((o - .02) * s, -.4 * s, (o + .06) * s, -.2 * s); c.fill(); c.stroke(); }
  blob(c, 0, 0, .3 * s, .265 * s, col[2]); blob(c, .22 * s, .06 * s, .2 * s, .165 * s, col[2]); blob(c, 0, 0, .27 * s, .235 * s, col[0]); blob(c, .22 * s, .06 * s, .17 * s, .135 * s, col[1]);
  disc(c, .31 * s, 0, .025 * s, col[2]);
  if (asleep) { c.strokeStyle = '#fff'; c.lineWidth = .04 * s; c.beginPath(); c.arc(.05 * s, -.08 * s, .08 * s, .2, Math.PI - .2); c.stroke(); } else { disc(c, .05 * s, -.09 * s, .105 * s, '#fff'); disc(c, .085 * s, -.085 * s, .055 * s, '#1B1420'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(.2 * s, .16 * s); c.lineTo(.24 * s, .25 * s); c.lineTo(.28 * s, .15 * s); c.fill(); }
  c.restore();
}
function robot(c, x, y, s, col, k, asleep, d) {
  c.save(); c.translate(x * s, y * s); blob(c, 0, .36 * s, .26 * s, .08 * s, 'rgba(0,0,0,.22)');
  if (!asleep) { c.save(); c.rotate(Math.atan2(DY[d], DX[d])); const g = c.createLinearGradient(0, 0, 1.15 * s, 0); g.addColorStop(0, col[0] + '88'); g.addColorStop(1, col[0] + '00'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(1.15 * s, -.36 * s); c.lineTo(1.15 * s, .36 * s); c.fill(); c.restore(); c.translate(0, calm() ? 0 : Math.sin(k * 5) * .03 * s); }
  c.fillStyle = col[2]; c.beginPath(); c.roundRect(-.42 * s, -.07 * s, .84 * s, .2 * s, .08 * s); c.fill(); disc(c, 0, 0, .33 * s, col[2]); disc(c, 0, 0, .3 * s, col[0]); blob(c, -.09 * s, -.16 * s, .1 * s, .05 * s, 'rgba(255,255,255,.5)', -.5);
  c.fillStyle = '#101A2B'; c.beginPath(); c.roundRect(-.22 * s, -.1 * s, .44 * s, .2 * s, .1 * s); c.fill(); const e = asleep ? 0 : DX[d] * .07; for (const o of [-.09, .09]) blob(c, (o + e) * s, 0, .045 * s, (asleep ? .012 : .055) * s, col[1]);
  c.strokeStyle = col[2]; c.lineWidth = .04 * s; c.beginPath(); c.moveTo(0, -.31 * s); c.lineTo(0, -.42 * s); c.stroke(); disc(c, 0, -.44 * s, .05 * s, asleep ? '#889' : col[1]); c.restore();
}
function crystal(c, x, y, s, col) { c.save(); c.translate(x, y); disc(c, 0, 0, s * .36, 'rgba(255,255,255,.55)'); const P = (p, f) => { c.fillStyle = f; c.beginPath(); p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a * s, b * s)); c.fill(); }; P([[0, -.3], [.18, -.08], [0, .28], [-.18, -.08]], col); P([[0, -.3], [.18, -.08], [0, -.04]], '#ffffff88'); P([[0, -.3], [-.18, -.08], [0, -.04]], '#ffffff44'); c.restore(); }
function paintMaze(m, w, h, s, dpr, look) {      // the part that stands still
  const cv = document.createElement('canvas'); cv.width = w * s * dpr; cv.height = h * s * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr); c.fillStyle = look.floor; c.fillRect(0, 0, w * s, h * s);
  for (let i = 0; i < w * h * 2.2; i++) blob(c, R() * w * s, R() * h * s, s * (.02 + R() * .05), s * (.015 + R() * .025), look.speck);
  const wall = (x, y) => m[y] && m[y][x] === 1, up = s * .2, r = s * .24;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (wall(x, y) && !wall(x, y + 1)) { c.fillStyle = 'rgba(60,30,0,.2)'; c.fillRect(x * s, (y + 1) * s, s, s * .16); }
  const layer = (dy, f, inset) => { c.fillStyle = f; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (wall(x, y)) { const L = wall(x - 1, y), T = wall(x, y - 1), Q = wall(x + 1, y), B = wall(x, y + 1), i = inset, q = (a, b, e) => a || b ? 0 : r - i; c.beginPath(); c.roundRect(x * s + (L ? -.5 : i), y * s + (T ? -.5 : i) + dy, s - (L ? -.5 : i) - (Q ? -.5 : i), s - (T ? -.5 : i) - (B ? -.5 : i), [q(L, T), q(T, Q), q(Q, B), q(B, L)]); c.fill(); } };
  layer(0, look.side, 0); layer(-up, look.hi, 0); layer(-up + s * .05, look.top, s * .05);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (wall(x, y) && R() < .3) { const X = (x + .3 + R() * .4) * s, Y = (y + .22 + R() * .3) * s, f = pickOne(look.deco); if (look === LOOKS.planet) { if (R() < .5) { for (const a of [-.5, 0, .5]) { c.save(); c.translate(X, Y); c.rotate(a); blob(c, 0, -.09 * s, .045 * s, .12 * s, f); c.restore(); } } else for (let k = 0; k < 3; k++) disc(c, X + (R() - .5) * .4 * s, Y + (R() - .5) * .25 * s, s * (.03 + R() * .035), look.hi); } else { c.fillStyle = f; c.fillRect(X - .14 * s, Y - .03 * s, .28 * s, .06 * s); } }
  return cv;
}

const ARROW = ['M3 17h18L12 3z', 'M7 3v18l14-9z', 'M3 7h18l-9 14z', 'M17 3v18L3 12z'], NAME = ['Up', 'Right', 'Down', 'Left'];
const way4 = (x, y) => Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);

/* on: { gate(i), next(), sound(kind) }; frozen: the teacher's view of a student's page, which shows the gates but moves nothing */
function create(on, frozen) {
  const el = document.createElement('div'); el.className = 'dm';
  el.innerHTML = '<div class="dmq" aria-live="polite"></div><div class="dmb"><button type="button" class="dma" data-i="0"></button><button type="button" class="dma" data-i="1"></button><canvas tabindex="0" aria-label="The maze"></canvas><button type="button" class="dma" data-i="2"></button><button type="button" class="dma" data-i="3"></button></div><p class="dmh" aria-live="polite"></p><div class="dmp">' + [3, 0, 2, 1].map(d => '<button type="button" data-k="' + d + '" aria-label="' + NAME[d] + '"><svg viewBox="0 0 24 24"><path d="' + ARROW[d] + '"/></svg></button>').join('') + '</div>';
  const $ = s => el.querySelector(s), cvs = $('canvas'), cards = [...el.querySelectorAll('.dma')];
  const set = { way: 'steer', look: 'planet', speed: 0, foes: 2 }; let look = LOOKS.planet, G = null, cell = 40, still = null, qid = null, running = false, last = 0, seen = '';
  const free = (x, y, foe) => G.m[y] && G.m[y][x] === 0 && (isGate(x, y) < 0 || (!foe && !G.locked[isGate(x, y)]));
function dist(tx, ty, block) {      // steps from every cell to the target
  const D = Array.from({ length: H }, () => Array(W).fill(99)), q = [[tx, ty]]; D[ty][tx] = 0;
  for (const [x, y] of q) for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (free(a, b) && D[b][a] === 99 && !(block && block(a, b))) { D[b][a] = D[y][x] + 1; q.push([a, b]); } }
  return D;
}


const mover = (x, y) => ({ x, y, nx: x, ny: y, t: 0, d: 2, trail: [] });
const pos = o => [o.x + (o.nx - o.x) * o.t, o.y + (o.ny - o.y) * o.t], idle = o => o.x === o.nx && o.y === o.ny;
const awake = () => set.way === 'steer' ? G.on : !idle(G.p) || G.path.length > 0;
const foes = () => look.foe.toLowerCase();
function home() { G.p = mover(...START); G.path = []; G.want = null; G.run = G.on = false; G.stop = 0; G.sleep = 0; G.foes = NEST.slice(0, Math.max(0, set.foes - Math.floor((G.caught || 0) / 2))).map(([x, y], i) => Object.assign(mover(x, y), { i })); }
function hint(t) { $('.dmh').textContent = t || (frozen ? 'Here you see the gates the student chooses, not the way through the maze.' : { steer: 'Choose a gate, then steer the spaceman there. The ' + foes() + ' wake up when you move.', step: 'Left, right, up or down: one press takes the spaceman to the next crossing.', letter: 'Choose the right answer and watch the spaceman run.' }[set.way]); }
function paintCards() {
  cards.forEach((e, i) => { const no = G.locked[i], ok = G.won === i; e.className = 'dma g' + i + (no ? ' no' : ok ? ' ok' : ''); e.innerHTML = '<i>' + 'ABCD'[i] + '</i><span><b>' + esc(G.words[i]) + '</b>' + (no && G.means[i] ? '<small>' + esc(G.means[i]) + '</small>' : '') + '</span>'; e.tabIndex = set.way === 'letter' && !no && !frozen ? 0 : -1; });
}
function arrive(g) {      // the answer goes to app.js; until it is marked, everybody waits
  const p = G.p; G.path = []; G.want = null; G.run = G.on = false; p.nx = p.x; p.ny = p.y; p.t = 0; G.asked = g; hint('Checking \u2026'); on.gate(g);
}
function shutGate(g) {      // a wrong gate shuts, and the spaceman steps back out
  const p = G.p; if (isGate(p.x, p.y) === g) {
    const d = [0, 1, 2, 3].find(d => free(p.x + DX[d], p.y + DY[d])); p.x = p.nx = p.x + DX[d]; p.y = p.ny = p.y + DY[d]; p.t = 0; p.d = d;
    for (const f of G.foes) if (Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < 4) Object.assign(f, mover(...NEST[f.i]), { i: f.i });
  }
}
/* everything app.js knows: o = { id, clue (html), words, wrong: { word: meaning }, right: word or null, pending, last, way, look, speed, foes } */
function state(o) {
  const key = JSON.stringify(o); if (key === seen && el.isConnected && running) return; seen = key;
  const other = qid !== o.id, was = set.look; set.way = o.way; set.speed = o.speed; set.look = LOOKS[o.look] ? o.look : 'planet'; look = LOOKS[set.look]; el.dataset.way = set.way;
  if (other) {
    qid = o.id; G = { m: makeMaze(), words: o.words, locked: [0, 0, 0, 0], means: {}, won: -1, asked: -1, gem: null }; set.foes = o.foes; home();
    const D = dist(...START), spots = []; for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) if (isGate(x, y) < 0 && D[y][x] > 4 && !NEST.some(n => n + '' === [x, y] + '')) spots.push([x, y]);
    if (set.way !== 'letter') G.gem = pickOne(spots); $('.dmq').innerHTML = o.clue; $('.dmq').classList.toggle('pic', /<img/.test(o.clue)); $('.dmq').querySelectorAll('img').forEach(i => { if (!i.complete) i.onload = fit; });
    hint();
  } else if (set.foes !== o.foes) { set.foes = o.foes; home(); hint(); }
  if (set.way === 'letter') G.gem = null; else if (G.p && G.path.length && set.way === 'steer') G.path = [];
  let shut = -1; o.words.forEach((w, i) => { if (w in o.wrong) { G.means[i] = o.wrong[w]; if (!G.locked[i]) { G.locked[i] = 1; shut = i; shutGate(i); } } });
  if (shut >= 0) { G.asked = -1; hint('Not ' + 'ABCD'[shut] + (G.means[shut] ? '. Its own meaning is on the card' : '') + '. Try another gate.'); }
  if (o.right !== null && G.won < 0) { G.won = o.words.indexOf(o.right); G.asked = -1; hint(Object.keys(o.wrong).length ? 'Right!' : 'Right, first time!'); if (!frozen) { G.stop = 1.7; G.then = on.next; } }
  if (o.pending && G.asked < 0) G.asked = o.words.indexOf(o.pending); else if (!o.pending && G.asked >= 0) { G.asked = -1; home(); hint(); }
  paintCards(); if (other || shut >= 0 || was !== set.look) fit(); start();
}
function push(d) {
  if (frozen || !G || G.stop || G.won >= 0 || G.asked >= 0 || set.way === 'letter') return; const p = G.p;
  if (set.way === 'steer') { if (!idle(p) && d === (p.d + 2) % 4) { [p.x, p.nx] = [p.nx, p.x]; [p.y, p.ny] = [p.ny, p.y]; p.t = 1 - p.t; p.d = d; G.want = null; } else if (!idle(p) || free(p.x + DX[d], p.y + DY[d])) { G.want = d; G.on = true; } return; }
  if (!idle(p) || !free(p.x + DX[d], p.y + DY[d])) return;      // step by step: along the corridor to the next crossing
  let x = p.x, y = p.y, k = d; const path = [];
  for (let n = 0; n < 40; n++) { x += DX[k]; y += DY[k]; path.push([x, y]); if (isGate(x, y) >= 0) break; const o = [0, 1, 2, 3].filter(e => e !== (k + 2) % 4 && free(x + DX[e], y + DY[e])); if (o.length !== 1) break; k = o[0]; }
  G.path = path; on.sound('step');
}
function call(i) {
  if (frozen || !G || G.stop || G.won >= 0 || G.asked >= 0 || set.way !== 'letter' || !idle(G.p) || G.path.length || G.locked[i]) return;
  const [gx, gy] = GATE[i], near = (x, y) => G.foes.some(f => (f.x === x && f.y === y) || (f.nx === x && f.ny === y)) || (isGate(x, y) >= 0 && isGate(x, y) !== i);
  let D = dist(gx, gy, near), { x, y } = G.p; if (D[y][x] === 99) D = dist(gx, gy, (a, b) => isGate(a, b) >= 0 && isGate(a, b) !== i);
  const path = []; while (D[y][x]) { const d = [0, 1, 2, 3].find(d => D[y + DY[d]] && D[y + DY[d]][x + DX[d]] === D[y][x] - 1); x += DX[d]; y += DY[d]; path.push([x, y]); } G.path = path;
}
function advance(o, dist_, choose) {      // moves by dist_ cells; choose() gives the next direction or null
  while (dist_ > 0) {
    if (idle(o)) { const d = choose(o); if (d == null) return; o.d = d; o.nx = o.x + DX[d]; o.ny = o.y + DY[d]; o.t = 0; }
    const s = Math.min(dist_, 1 - o.t); o.t += s; dist_ -= s;
    if (o.t >= .9999) { o.x = o.nx; o.y = o.ny; o.t = 0; if (o.on && o.on()) return; }
  }
}
function playerDir(p) {
  if (set.way === 'steer') { if (G.want != null && free(p.x + DX[G.want], p.y + DY[G.want])) { const d = G.want; G.want = null; G.run = true; return d; } return G.run && free(p.x + DX[p.d], p.y + DY[p.d]) ? p.d : null; }
  const c = G.path.shift(); return c ? [0, 1, 2, 3].find(d => p.x + DX[d] === c[0] && p.y + DY[d] === c[1]) : null;
}
function foeDir(f) {
  const p = G.p, safe = set.way === 'letter', on = (x, y) => safe && (G.path.some(c => c[0] === x && c[1] === y) || Math.abs(x - p.nx) + Math.abs(y - p.ny) < 2);
  if (safe && G.path.some(c => c[0] === f.x && c[1] === f.y)) {      // it stands in the way of a spaceman who runs by himself: it gets out quickly
    const E = dist(p.nx, p.ny), a = [0, 1, 2, 3].filter(d => free(f.x + DX[d], f.y + DY[d], true) && E[f.y + DY[d]][f.x + DX[d]] > 1), off = a.filter(d => !on(f.x + DX[d], f.y + DY[d])); f.fast = true;
    return (off.length ? off : a).sort((q, w) => E[f.y + DY[w]][f.x + DX[w]] - E[f.y + DY[q]][f.x + DX[q]])[0] ?? null;
  }
  f.fast = false;
  let o = [0, 1, 2, 3].filter(d => free(f.x + DX[d], f.y + DY[d], true) && !on(f.x + DX[d], f.y + DY[d])); if (!o.length) return null;
  if (o.length > 1) o = o.filter(d => d !== (f.d + 2) % 4);
  if (R() > [[.6, .35, .25], [.72, .5, .4], [.85, .6, .45]][set.speed][f.i]) return pickOne(o);      // the first hunts, the others wander more
  const D = dist(p.nx, p.ny); return o.reduce((a, b) => D[f.y + DY[b]][f.x + DX[b]] < D[f.y + DY[a]][f.x + DX[a]] ? b : a);
}

function tick(dt) {
  if (frozen) return;
  if (G.stop) { G.stop -= dt; if (G.stop <= 0) { G.stop = 0; const t = G.then; G.then = null; if (t) t(); } return; }
  if (G.asked >= 0 || G.won >= 0) return;
  const p = G.p, v = [2.7, 3.8, 5][set.speed]; if (!awake() && G.want == null) return;
  p.on = () => { const g = isGate(p.x, p.y); if (g >= 0) { arrive(g); return true; } if (G.gem && G.gem[0] === p.x && G.gem[1] === p.y) { G.gem = null; G.sleep = 6; on.sound('gem'); hint('A crystal! The ' + foes() + ' are asleep for a moment.'); } };
  advance(p, v * dt, playerDir); if (G.asked >= 0 || G.stop) return;
  if (G.sleep > 0) { G.sleep -= dt; if (G.sleep <= 0) hint(); return; }
  for (const f of G.foes) {
    advance(f, v * [.38, .5, .62][set.speed] * (f.fast ? 5 : 1) * dt, foeDir); const a = pos(f), b = pos(p);
    if (set.way !== 'letter' && Math.hypot(a[0] - b[0], a[1] - b[1]) < .62) { G.caught = (G.caught || 0) + 1; on.sound('caught'); G.stop = 1.2; G.hit = true; hint('Caught! Back to the middle. Your score is safe.'); G.then = () => { G.hit = false; const n = G.foes.length; home(); hint(G.foes.length < n ? 'One ' + look.one + ' has gone home. ' + (G.foes.length ? 'Try again!' : 'The way is free!') : ''); }; return; }
  }
}
function fit() {
  if (!G || !el.isConnected) return; const b = $('.dmb'), up = getComputedStyle(b).gridTemplateAreas.includes('"m m"'), st = getComputedStyle(b), gap = parseFloat(st.rowGap) || 0; cvs.style.width = cvs.style.height = '10px';
  const tall = (i, j) => Math.max(cards[i].offsetHeight, cards[j].offsetHeight), h = b.clientHeight - (up ? tall(0, 1) + tall(2, 3) + 2 * gap + 2 : 0), w = up ? b.clientWidth : b.clientWidth - 2 * 16 - 2 * Math.min(290, b.clientWidth * .21);
  cell = Math.max(12, Math.min(h / H, w / W)); const zoom = b.getBoundingClientRect().width / (b.offsetWidth || 1) || 1, dpr = Math.min(3, (devicePixelRatio || 1) * zoom); cvs.style.width = W * cell + 'px'; cvs.style.height = H * cell + 'px'; cvs.width = W * cell * dpr; cvs.height = H * cell * dpr; still = paintMaze(G.m, W, H, cell, dpr, look); if (frozen) draw(0);
}
function draw(k) {
  const cv = cvs, c = cv.getContext('2d'), s = cell, dpr = cv.width / (W * s); if (!still) return; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(still, 0, 0, cv.width, cv.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  GATE.forEach(([x, y], i) => { const X = (x + .5) * s, Y = (y + .5) * s, no = G.locked[i], g = no ? '#7C8386' : GC[i]; if (G.won === i) disc(c, X, Y, s * (.62 + (calm() ? 0 : Math.sin(k * 8) * .08)), 'rgba(95,208,138,.75)'); disc(c, X, Y, s * .49, '#fff'); disc(c, X, Y, s * .43, g); c.fillStyle = '#fff'; c.font = `800 ${s * .62}px "Baloo 2",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (no) { c.strokeStyle = '#fff'; c.lineWidth = s * .1; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - s * .17, Y - s * .17); c.lineTo(X + s * .17, Y + s * .17); c.moveTo(X + s * .17, Y - s * .17); c.lineTo(X - s * .17, Y + s * .17); c.stroke(); } else c.fillText('ABCD'[i], X, Y + s * .05); });
  if (G.gem) crystal(c, (G.gem[0] + .5) * s, (G.gem[1] + .5) * s + (calm() ? 0 : Math.sin(k * 3) * s * .04), s, look.cry);
  const p = G.p, [px, py] = pos(p), resting = idle(p) && !G.path.length;
  if (set.way === 'step' && resting && !G.stop) for (let d = 0; d < 4; d++) if (free(p.x + DX[d], p.y + DY[d])) { c.save(); c.translate((p.x + .5 + DX[d] * .86) * s, (p.y + .5 + DY[d] * .86) * s); c.rotate(d * Math.PI / 2); c.fillStyle = '#17313A'; c.beginPath(); c.moveTo(0, -.24 * s); c.lineTo(.26 * s, .18 * s); c.lineTo(-.26 * s, .18 * s); c.fill(); c.restore(); }
  const nap = G.sleep > 0 || (!awake() && !G.hit);
  const foes = () => G.foes.forEach(f => { const [x, y] = pos(f), h = [x + .5, y + .5], col = FOE[set.look][f.i], T = f.trail; if (!T.length || Math.hypot(T[0][0] - h[0], T[0][1] - h[1]) > .04) T.unshift(h); if (T.length > 60) T.pop(); if (set.look === 'planet') { const pts = T.length > 24 ? [h, ...T] : [h, ...T, ...Array.from({ length: 10 }, (_, i) => { const l = T[T.length - 1], a = i * .75; return [l[0] - Math.sin(a) * .1 * i * .28, l[1] + i * .034 * (1 + Math.cos(a) * .2)]; })]; dragon(c, pts, s, col, k + f.i, nap); } else robot(c, ...h, s, col, k + f.i, nap, f.d); if (nap && G.sleep > 0) { c.fillStyle = '#17313A'; c.font = `800 ${s * .4}px "Baloo 2",sans-serif`; c.fillText('Zz', (h[0] + .35) * s, (h[1] - .45) * s); } });
  foes(); const shake = G.hit && !calm() ? Math.sin(k * 50) * s * .05 : 0; spaceman(c, (px + .5) * s + shake, (py + .5) * s, s * 1.06, p.d, k, !idle(p) && !G.stop);
}

function frame(now) {
  if (!el.isConnected) { running = false; return; }
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; tick(dt); if (!el.isConnected) { running = false; return; } draw(now / 1000); if (frozen) { running = false; return; } requestAnimationFrame(frame);
}
function start() { if (!running) { running = true; requestAnimationFrame(frame); } }
el.addEventListener('click', e => { const a = e.target.closest('.dma'); if (a) call(+a.dataset.i); });
el.querySelectorAll('.dmp button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); push(+b.dataset.k); }); b.addEventListener('click', e => { if (!e.detail) push(+b.dataset.k); }); });
let from = null; const at = e => { const r = cvs.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
cvs.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY, 0]; try { cvs.setPointerCapture(e.pointerId); } catch (x) { } });
cvs.addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (Math.hypot(x, y) > 22) { push(way4(x, y)); from = [e.clientX, e.clientY, 1]; } });      // a swipe
cvs.addEventListener('pointercancel', () => { from = null; });
cvs.addEventListener('pointerup', e => { if (from && !from[2] && G) { const [x, y] = at(e), g = GATE.findIndex(q => Math.hypot(q[0] + .5 - x, q[1] + .5 - y) < .9), p = pos(G.p); if (set.way === 'letter') { if (g >= 0) call(g); } else push(way4(x - p[0] - .5, y - p[1] - .5)); } from = null; });
if (!frozen) document.addEventListener('keydown', e => {
  if (!el.isConnected || !G || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key]; if (d != null && set.way !== 'letter') { e.preventDefault(); if (!e.repeat || set.way === 'steer') push(d); return; }
  const l = e.key.length === 1 ? 'abcd'.indexOf(e.key.toLowerCase()) : -1; if (l >= 0) call(l);
});
new ResizeObserver(() => fit()).observe($('.dmb')); if (document.fonts) document.fonts.ready.then(fit);
return { el, state, push, call, dist, tick, get G() { return G; }, set };
}

/* the picture behind the opening: the same figures, large, on the run */
function hero(cv, name) {
  const look = LOOKS[name] || LOOKS.planet; let st = null, key = '';
  const go = now => {
    if (!cv.isConnected) return; const k = now / 1000, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return void requestAnimationFrame(go);
    const s = Math.max(46, Math.min(h / 7, w / 5)), rows = Math.ceil(h / s), n = Math.ceil(w / s) + 1, lane = 1, low = rows - 2;
    if (key !== w + 'x' + h) { key = w + 'x' + h; cv.width = w * dpr; cv.height = h * dpr; st = paintMaze(Array.from({ length: rows }, (_, y) => Array.from({ length: n }, (_, x) => y === lane || y === low || (y > lane && y < low && x % 6 === 4) ? 0 : 1)), n, rows, s, dpr, look); }
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(st, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const far = w / s, x = calm() ? far * .72 : (k * 1.1) % (far + 6) - .5, y = lane + .55;
    [0, 1].forEach(i => { const X = x - 1.75 - i * 1.9; if (name === 'station') robot(c, X, y, s, FOE.station[i], k + i, false, 1); else dragon(c, Array.from({ length: 40 }, (_, j) => [X - j * .06, y + Math.sin(k * 5 - j * .16) * .09]), s, FOE.planet[i], k + i); });
    spaceman(c, x * s, y * s, s * 1.05, 1, k, !calm()); if (!calm()) requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}
return { create, hero, makeMaze };
})();
