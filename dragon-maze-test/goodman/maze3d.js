/* The dragon maze in real 3D: the same game as maze.js, drawn with three.js (maze3d/ship.min.js), with music and recorded sounds of its own.
   It takes the place of window.DragonMaze and keeps its promise: it never knows the right answer. on.gate(i) tells app.js which gate was reached, state() brings back what the teacher's page says.
   The heavy files are fetched only when a maze is really opened. No 3D on the device, or a file that doesn't arrive: the flat maze of maze.js is played instead.
   Drawing: tools/maze3d/ship.js (build line in its first comment). Rules: nothing moves before the player does; being caught or burnt never touches the score of the lesson. */
(() => {
'use strict';
const flat = window.DragonMaze, FLAT = ['planet', 'station'], VER = ((document.currentScript || {}).src || '').split('?')[1] || '';
const R = Math.random, pickOne = a => a[Math.floor(R() * a.length)], esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mix = a => { a = [...a]; for (let i = a.length; i--;) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const calm = () => document.documentElement.classList.contains('calm'), over = x => (x + W) % W;      // over: out through one side door, in through the other
const LOOKS = { deck: 'Engine deck', round: 'Round station', liner: 'White liner', alien: 'Alien ship', core: 'Dragon core' }, GARDENS = { spring: 'Spring garden', rose: 'Rose garden', autumn: 'Autumn garden', snow: 'Winter garden', night: 'Garden by night' }, JOURNEY = { trip: Object.keys(LOOKS), gardens: Object.keys(GARDENS) }, NAMES = { ...LOOKS, ...GARDENS }, green = look => look === 'gardens' || !!GARDENS[look];
/* the two worlds: the same game, other words. In the garden the first guard, the captain, does what the red dragon does: with a crossbow (adult) or a net (child-safe) */
const SHIP = { who: 'the spaceman', foes: 'dragons', wait: 'The dragons are waiting for you.', gem: 'A crystal! The dragons are asleep for a moment.', hot: 'The red dragon can breathe fire now!', how: 'When it stops and glows, get out of its way.', burnt: 'Too hot!', more: n => 'One more dragon has got in: ' + n + ' now!' };
const COURT = { who: 'the outlaw', foes: 'guards', wait: 'The guards are waiting for you.', gem: 'A harp! Its music has put the guards to sleep for a moment.', more: n => 'One more guard has come into the garden: ' + n + ' now!' };
const NET = { ...COURT, hot: 'The captain in red can throw his net now!', how: 'When he stops and swings it, get out of his way.', burnt: 'Caught in the net!' }, BOLT = { ...COURT, hot: 'The captain in red can shoot his crossbow now!', how: 'When he stops and takes aim, get out of his way.', burnt: 'That was close!' };
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
let W, H, MID, START, GATE, NEST;
/* 7 by 5 squares; from the third level on 9 by 7 (Sándor, 31 Dec 2026) */
function dims(big) { W = big ? 19 : 15; H = big ? 15 : 11; MID = (H - 1) / 2; const c = (W - 1) / 2; START = [c, MID]; GATE = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]]; NEST = big ? [[9, 1], [9, 13], [15, 5], [3, 9], [3, 5], [15, 9]] : [[7, 1], [7, 9], [11, 3], [3, 7], [3, 3], [11, 7]]; }
dims(false);
const isGate = (x, y) => GATE.findIndex(g => g[0] === x && g[1] === y);
function makeMaze(open7, big) {      // open7: with an opening flight there is a straight corridor from the spaceman to the red dragon
  dims(big);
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
  if (open7) for (let y = 2; y < MID; y++) m[y][START[0]] = 0; m[MID][0] = m[MID][W - 1] = 0; return m;
}
const pos = o => { let x = o.x + (o.nx - o.x) * o.t; if (Math.abs(o.nx - o.x) > 1) { const g = o.nx > o.x ? -1 : 1; x = o.t < .5 ? o.x + g * o.t : o.nx - g * (1 - o.t); } return [x, o.y + (o.ny - o.y) * o.t]; };      // through a side door: out on one side, in on the other, never across the maze
const inside = b => b[0] > .6 && b[0] < W - 1.6, idle = o => o.x === o.nx && o.y === o.ny;
const mover = (x, y) => ({ x, y, nx: x, ny: y, t: 0, d: 2, trail: [] });

/* ---------- the heavy files, one drawing board and one sound machine for the whole page ---------- */
let loading = null, board = null, broken = false;
const script = f => new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'maze3d/' + f + (VER ? '?' + VER : ''); e.onload = ok; e.onerror = () => no(new Error(f)); document.head.appendChild(e); });
const can3d = () => { if (broken) return false; if (can3d.v === undefined) try { const g = document.createElement('canvas').getContext('webgl2'); can3d.v = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { can3d.v = false; } return can3d.v; };
const load = () => loading || (loading = Promise.all(['ship.min.js', 'sound.js', 'samples.js'].map(script)).then(() => { const cv = document.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('aria-label', 'The maze'); board = { cv, ship: window.Ship.create(cv, calm()) }; }).catch(e => { broken = true; console.warn('3D maze', e); throw e; }));
let ac = null, snd = null, playing = null;
function wake() {      // a browser allows sound only after a tap or a key
  if (!window.GameSound) return; if (!ac) try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); snd = window.GameSound.create(ac); const dec = b => ac.decodeAudioData(b); fetch('looks/applause.mp3').then(r => r.arrayBuffer()).then(dec).then(snd.applause).catch(() => { });
    for (const [k, l] of Object.entries(window.SAMPLES || {})) l.forEach((x, i) => dec(Uint8Array.from(atob(x), c => c.charCodeAt(0)).buffer).then(b => snd.record(k, i, b)).catch(() => { }));
  } catch (e) { ac = snd = null; }
  if (ac && ac.state !== 'running' && !document.hidden) ac.resume();
}
for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, () => { if (playing) wake(); }, true);
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : playing && ac.resume(); });
const quiet = () => { playing = null; if (snd && snd.playing) snd.stop(.3); };

const ARROW = ['M3 17h18L12 3z', 'M7 3v18l14-9z', 'M3 7h18l-9 14z', 'M17 3v18L3 12z'], NAME = ['Up', 'Right', 'Down', 'Left'], way4 = (x, y) => Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);

/* on: { gate(i), next(), sound(kind) }; frozen: the teacher's view of a student's page, which shows the gates but moves nothing */
function create3d(on, frozen) {
  const el = document.createElement('div'); el.className = 'dm dm3';
  el.innerHTML = '<div class="dmbar"><span>Points <b class="dmpts">0</b></span><button type="button" class="gsnd dmview" title="Key: V">View: above</button><button type="button" class="gsnd dmmus">Music: on</button></div><div class="dmq" aria-live="polite"></div><div class="dmb"><button type="button" class="dma" data-i="0"></button><button type="button" class="dma" data-i="1"></button><div class="dmbox"><canvas class="dmmini" width="300" height="220" hidden aria-hidden="true"></canvas><div class="dmsay" role="status" hidden></div></div><button type="button" class="dma" data-i="2"></button><button type="button" class="dma" data-i="3"></button></div><p class="dmh" aria-live="polite"></p><div class="dmp">' + [3, 0, 2, 1].map(d => '<button type="button" data-k="' + d + '" aria-label="' + NAME[d] + '"><svg viewBox="0 0 24 24"><path d="' + ARROW[d] + '"/></svg></button>').join('') + '</div>';
  const $ = s => el.querySelector(s), box = $('.dmbox'), cards = [...el.querySelectorAll('.dma')];
  const set = { way: 'steer', look: 'trip', speed: 0, foes: 0, fire: 'late', music: 'ask', cast: 'kid', at: 0, of: 1, snd: true }; let G = null, ship = null, qid = null, alt = null, running = false, last = 0, seen = '', wants = null, close = false, intro = 0, introLen = 1, steps = 0, roared = false;
  const fx = (k, v, pan) => { if (snd && !frozen) try { snd.fx(k, v, pan); } catch (e) { console.warn(e); } };      // a sound must never stop the game
  const mus = () => set.music === 'on' || (set.music === 'ask' && localStorage.getItem('gcu:mus') !== '0'), level = () => Math.min(4, Math.floor(set.at * 5 / set.of)), crowd = () => set.foes || Math.min(6, 2 + Math.floor(set.at * 5 / set.of));      // 'more and more': two at the start, up to six
  const kid = () => set.cast !== 'adult', say_ = () => !G || !green(G.look) ? SHIP : kid() ? NET : BOLT;      // child-safe unless the lesson says adult
  function noise() { $('.dmmus').hidden = set.music !== 'ask' || frozen; $('.dmmus').textContent = 'Music: ' + (mus() ? 'on' : 'off'); if (!snd || frozen) return; snd.effects(set.snd); snd.music(set.snd && mus()); }
const free = (x, y, foe) => !(foe && (x === 0 || x === W - 1)) && G.m[y] && G.m[y][x] === 0 && (isGate(x, y) < 0 || (!foe && !G.locked[isGate(x, y)]));
function dist(tx, ty, block) {      // steps from every cell to the target
  const D = Array.from({ length: H }, () => Array(W).fill(999)), q = [[tx, ty]]; D[ty][tx] = 0;
  for (const [x, y] of q) for (let d = 0; d < 4; d++) { const a = over(x + DX[d]), b = y + DY[d]; if (free(a, b) && D[b][a] === 999 && !(block && block(a, b))) { D[b][a] = D[y][x] + 1; q.push([a, b]); } }
  return D;
}
function score(n) { G.pts = Math.max(0, G.pts + n); const e = $('.dmpts'); e.textContent = G.pts; e.classList.remove('up', 'down'); void e.offsetWidth; e.classList.add(n > 0 ? 'up' : 'down'); }
function home() { G.p = mover(...START); G.path = []; G.want = null; G.run = false; G.started = false; G.stop = 0; G.sleep = 0; G.foes = NEST.slice(0, Math.max(0, crowd() - (G.m === G.hitMaze ? Math.floor(G.hits / 2) : 0))).map(([x, y], i) => Object.assign(mover(x, y), { i, cool: 1.5 })); }
function hint(t) { $('.dmh').textContent = t || (frozen ? 'Here you see the gates the student chooses, not the way through the maze.' : { steer: `Choose a gate, then steer ${say_().who} there. The ${say_().foes} wake up when you move.`, step: `Left, right, up or down: one press takes ${say_().who} to the next crossing.`, letter: `Choose the right answer and watch ${say_().who} run.` }[set.way]); }
function paintCards() {
  cards.forEach((e, i) => { const no = G.locked[i], ok = G.won === i; e.className = 'dma g' + i + (no ? ' no' : ok ? ' ok' : ''); e.innerHTML = '<i>' + 'ABCD'[i] + '</i><span><b>' + esc(G.words[i]) + '</b>' + (no && G.means[i] ? '<small>' + esc(G.means[i]) + '</small>' : '') + '</span>'; e.tabIndex = set.way === 'letter' && !no && !frozen ? 0 : -1; });
}
/* the big message over the maze. After three seconds it becomes a small strip at the edge, so the maze is free to plan; the strip stays until the player moves */
function say(head, more) { const s = $('.dmsay'); s.hidden = !head; clearTimeout(say.t); s.className = 'dmsay'; if (head) say.t = setTimeout(() => { s.className = 'dmsay small'; }, 3000); if (head) s.innerHTML = `<b>${esc(head)}</b>${more[0] ? `<span>${esc(more[0])}</span>` : ''}<em>${esc(more[1])}</em>`; }
const how = () => ({ steer: matchMedia('(pointer:coarse)').matches ? 'Swipe or press an arrow to go on.' : 'Press an arrow key to go on.', step: 'Which way now? Press an arrow.', letter: 'Choose another answer.' })[set.way];
function arrive(g) {      // the answer goes to app.js; until it is marked, everybody waits
  const p = G.p; G.path = []; G.want = null; G.run = false; p.nx = p.x; p.ny = p.y; p.t = 0; G.asked = g; hint('Checking \u2026'); on.gate(g);
}
function shutGate(g) {      // a wrong gate shuts, and the spaceman steps back out
  const p = G.p; if (isGate(p.x, p.y) !== g) return;
  const d = [0, 1, 2, 3].find(d => free(p.x + DX[d], p.y + DY[d])); p.x = p.nx = p.x + DX[d]; p.y = p.ny = p.y + DY[d]; p.t = 0; p.d = d;
  for (const f of G.foes) if (Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < 4) Object.assign(f, mover(...NEST[f.i]), { i: f.i, fire: null, cool: 1.5 });
}
/* everything app.js knows: o = { id, clue (html), words, wrong: { word: meaning }, right: word or null, pending, way, look, speed, foes, fire, music, snd, at, of } */
function state(o) {
  if (alt) return alt.state(plain(o));
  if (!board) { wants = o; if (!G) hint('Loading the maze \u2026'); load().then(() => { if (wants) { const w = wants; wants = null; state(w); } }).catch(() => { if (alt || !wants) return; alt = flat.create(on, frozen); el.className = 'dmalt'; el.replaceChildren(alt.el); state(wants); }); return; }
  if (G) dims(G.big); if (!ship) ship = board.ship; if (board.cv.parentNode !== box) { board.cv.className = ''; box.prepend(board.cv); heroRun++; if (G) { ship.build(G.m, G.look, kid()); seen = ''; } } if (ship.still) ship.still(calm());
  const now = NAMES[o.look] ? o.look : (JOURNEY[o.look] || JOURNEY.trip)[Math.min(4, Math.floor((o.at || 0) * 5 / (o.of || 1)))], gm = el.closest('.gm'); if (gm) gm.dataset.ml = now;
  const key = JSON.stringify(o); if (key === seen && el.isConnected && running) return; const first = !seen; seen = key;
  const other = qid !== o.id, foes = set.foes, wasKid = kid(); Object.assign(set, { way: o.way, look: o.look, speed: o.speed, foes: o.foes || 0, fire: o.fire || 'late', music: o.music || 'ask', cast: o.cast || 'kid', at: o.at || 0, of: o.of || 1, snd: o.snd !== false }); el.dataset.way = set.way;
  if (!frozen) { playing = el; wake(); } noise(); if (snd && !frozen && snd.cast) snd.cast(kid());
  if (other) {
    const was = G, big = level() > 1, grown = !!was && big && !was.big; qid = o.id; G = { m: makeMaze(!was || was.look !== now || grown, big), big, look: now, words: o.words, locked: [0, 0, 0, 0], means: {}, won: -1, asked: -1, gem: null, pts: was ? was.pts : 0, caught: was ? was.caught : 0, told: was && was.told, ...helpers }; G.crowd = crowd(); home(); say();
    ship.build(G.m, now, kid()); const fresh = was && was.look !== now, more = was && G.crowd > was.crowd; if (snd && !frozen && (!was || fresh || !snd.playing)) { snd.set({ mode: 'play', run: 0, danger: 0, sleep: false }); snd.start(now); }
    roared = !!was; if (!was) { if (!Object.keys(o.wrong).length && !set.at) { fly(4.4); fx('go'); } } else if (more || fresh || grown) { fly(3); fx(more ? 'alarm' : 'go'); }
    const D = dist(...START), spots = []; for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) if (isGate(x, y) < 0 && D[y][x] > 4 && !NEST.some(n => n + '' === [x, y] + '')) spots.push([x, y]);
    if (set.way !== 'letter') G.gem = pickOne(spots); $('.dmq').innerHTML = o.clue; $('.dmq').classList.toggle('pic', /<img/.test(o.clue)); $('.dmq').querySelectorAll('img').forEach(i => { if (!i.complete) i.onload = fit; }); $('.dmpts').textContent = G.pts;
    hint(); const hot = !G.told && mayBurn({ i: 0 }), title = fresh ? 'Level ' + (level() + 1) + ': ' + NAMES[now] : grown ? 'A bigger maze!' : ''; if (hot) G.told = true;
    if ((fresh || hot || grown) && !frozen) { G.wait = true; const w = say_(); say(title || w.hot, [hot ? (title ? w.hot + ' ' : '') + w.how : more ? w.more(G.crowd) : grown && fresh ? 'The maze is bigger now.' : '', how()]); }
  } else { if (foes !== set.foes) { home(); hint(); } if (G.look !== now || wasKid !== kid()) { G.look = now; ship.build(G.m, now, kid()); hint(); if (snd && snd.playing) snd.start(now); } }
  if (set.way === 'letter') G.gem = null; else if (G.path.length && set.way === 'steer') G.path = [];
  let shut = -1; o.words.forEach((w, i) => { if (w in o.wrong) { G.means[i] = o.wrong[w]; if (!G.locked[i]) { G.locked[i] = 1; shut = i; shutGate(i); } } });
  if (shut >= 0) { const asked = G.asked >= 0; G.asked = -1; hint('Not ' + 'ABCD'[shut] + (G.means[shut] ? '. Its own meaning is on the card' : '') + '. Try another gate.'); if (!frozen) { if (asked) fx('no'); G.wait = true; say('Not ' + 'ABCD'[shut] + '. That gate is shut now.', [set.way === 'letter' ? '' : say_().wait, how()]); } }
  if (o.right !== null && G.won < 0) { const one = !Object.keys(o.wrong).length; G.won = o.words.indexOf(o.right); G.asked = -1; intro = 0; say(); if (!frozen) { score(one ? 100 : 40); fx('ok'); fx('gate'); G.stop = 2.5; G.then = on.next; } hint((one ? 'Right, first time!' : 'Right!') + ' The way out is open.'); }
  if (o.pending && G.asked < 0) G.asked = o.words.indexOf(o.pending); else if (!o.pending && G.asked >= 0) { G.asked = -1; home(); hint(); }
  paintCards(); if (other || shut >= 0 || first) fit(); start();
}

/* ---------- moving ---------- */
function push(d) {
  if (G) dims(G.big);
  if (frozen || !G || G.asked >= 0 || G.won >= 0 || G.stop || set.way === 'letter') return; if (intro) { intro = Math.min(intro, .3); if (set.way === 'step') return; } const p = G.p;
  if (set.way === 'steer') { if (!idle(p) && d === (p.d + 2) % 4) { [p.x, p.nx] = [p.nx, p.x]; [p.y, p.ny] = [p.ny, p.y]; p.t = 1 - p.t; p.d = d; G.want = null; } else if (!idle(p) || free(over(p.x + DX[d]), p.y + DY[d])) G.want = d; return; }
  if (!idle(p) || !free(over(p.x + DX[d]), p.y + DY[d])) return;      // step by step: along the corridor to the next crossing
  let x = p.x, y = p.y, k = d; const path = [];
  for (let n = 0; n < 40; n++) { x = over(x + DX[k]); y += DY[k]; path.push([x, y]); if (isGate(x, y) >= 0) break; const o = [0, 1, 2, 3].filter(e => e !== (k + 2) % 4 && free(over(x + DX[e]), y + DY[e])); if (o.length !== 1) break; k = o[0]; }
  G.path = path; fx('step');
}
function call(i) {
  if (G) dims(G.big);
  if (G && intro) intro = Math.min(intro, .3); if (frozen || !G || G.stop || G.asked >= 0 || G.won >= 0 || set.way !== 'letter' || !idle(G.p) || G.path.length || G.locked[i]) return;
  const [gx, gy] = GATE[i], near = (x, y) => G.foes.some(f => (f.x === x && f.y === y) || (f.nx === x && f.ny === y)) || (isGate(x, y) >= 0 && isGate(x, y) !== i);
  let D = dist(gx, gy, near), { x, y } = G.p; if (D[y][x] === 999) D = dist(gx, gy, (a, b) => isGate(a, b) >= 0 && isGate(a, b) !== i);
  const path = []; while (D[y][x]) { const d = [0, 1, 2, 3].find(d => D[y + DY[d]] && D[y + DY[d]][over(x + DX[d])] === D[y][x] - 1); x = over(x + DX[d]); y += DY[d]; path.push([x, y]); } G.path = path;
}
function advance(o, dist_, choose) {      // moves by dist_ cells; choose() gives the next direction or null
  while (dist_ > 0) {
    if (idle(o)) { const d = choose(o); if (d == null) return; o.d = d; o.nx = over(o.x + DX[d]); o.ny = o.y + DY[d]; o.t = 0; }
    const s = Math.min(dist_, 1 - o.t); o.t += s; dist_ -= s;
    if (o.t >= .9999) { o.x = o.nx; o.y = o.ny; o.t = 0; if (o.on && o.on()) return; }
  }
}
function playerDir(p) {
  if (set.way === 'steer') { if (G.want != null && free(over(p.x + DX[G.want]), p.y + DY[G.want])) { const d = G.want; G.want = null; G.run = true; return d; } return G.run && free(over(p.x + DX[p.d]), p.y + DY[p.d]) ? p.d : null; }
  const c = G.path.shift(); return c ? [0, 1, 2, 3].find(d => over(p.x + DX[d]) === c[0] && p.y + DY[d] === c[1]) : null;
}
function foeDir(f) {
  if (aimFire(f)) return null;
  const p = G.p, safe = set.way === 'letter', on = (x, y) => safe && (G.path.some(c => c[0] === x && c[1] === y) || Math.abs(x - p.nx) + Math.abs(y - p.ny) < 2);
  if (safe && G.path.some(c => c[0] === f.x && c[1] === f.y)) {      // it stands in the way of a spaceman who runs by himself: it gets out quickly
    const E = dist(p.nx, p.ny), a = [0, 1, 2, 3].filter(d => free(f.x + DX[d], f.y + DY[d], true) && E[f.y + DY[d]][f.x + DX[d]] > 1), off = a.filter(d => !on(f.x + DX[d], f.y + DY[d])); f.fast = true;
    return (off.length ? off : a).sort((q, w) => E[f.y + DY[w]][f.x + DX[w]] - E[f.y + DY[q]][f.x + DX[q]])[0] ?? null;
  }
  f.fast = false;
  if (!safe) {      // whoever sees the spaceman goes for him: three squares along a corridor, or two squares round a corner
    const D = dist(p.nx, p.ny, (x, y) => x === 0 || x === W - 1), n = D[f.y][f.x], straight = (f.x === p.nx || f.y === p.ny) && n === Math.abs(f.x - p.nx) + Math.abs(f.y - p.ny);
    if (n > 0 && n <= (straight ? 6 : 4)) { const d = [0, 1, 2, 3].find(d => free(f.x + DX[d], f.y + DY[d], true) && D[f.y + DY[d]][f.x + DX[d]] === n - 1); if (d != null) return d; }
  }
  let o = [0, 1, 2, 3].filter(d => free(f.x + DX[d], f.y + DY[d], true) && !on(f.x + DX[d], f.y + DY[d])); if (!o.length) return null;
  if (o.length > 1) o = o.filter(d => d !== (f.d + 2) % 4);
  if (R() > [[.6, .35, .25], [.72, .5, .4], [.85, .6, .45]][set.speed][Math.min(2, f.i)]) return pickOne(o);      // the first hunts, the others wander more
  const D = dist(p.nx, p.ny, (x, y) => x === 0 || x === W - 1); return o.reduce((a, b) => D[f.y + DY[b]][f.x + DX[b]] < D[f.y + DY[a]][f.x + DX[a]] ? b : a);
}
function caught(burnt) { G.caught++; score(-10); G.hits = G.m === G.hitMaze ? G.hits + 1 : 1; G.hitMaze = G.m; fx('caught'); G.stop = 1.2; G.hit = burnt && green(G.look) && kid() ? 'net' : true; hint((burnt ? say_().burnt : 'Caught!') + ' Ten points lost, but your score is safe.'); G.then = () => { const n = G.foes.length; G.hit = false; home(); hint(G.foes.length < n ? (G.foes.length ? 'One of them has gone home. Try again!' : 'They have all gone home. The way is free!') : ''); G.wait = true; say(burnt ? say_().burnt + ' Back to the start!' : 'Back to the start!', ['', how()]); }; }
/* the red dragon's fire: it stops, glows for a second (the floor shows where), then breathes along the corridor. Two squares are four steps of the grid */
const HOT = [() => [1.5, 1.2, 1][set.speed], () => .8], mayBurn = f => f.i === 0 && set.way !== 'letter' && (set.fire === 'start' || (set.fire === 'late' && set.at >= Math.round(set.of * .6)));
function aimFire(f) {
  if (f.fast || f.cool > 0 || !mayBurn(f)) return false; const p = G.p;
  const D = dist(p.nx, p.ny, (x, y) => x === 0 || x === W - 1), here = D[f.y][f.x]; if (here > 7) return false; let best = null;
  for (let d = 0; d < 4; d++) { const c = []; let x = f.x, y = f.y; while (c.length < 4 && free(x + DX[d], y + DY[d], true)) c.push([x += DX[d], y += DY[d]]); if (c.length < 2) continue; if (c.some(([a, b]) => a === p.nx && b === p.ny)) { best = [d, c]; break; } if (D[c[0][1]][c[0][0]] < here) best = [d, c]; }      // straight at the spaceman, or down the corridor he would come from
  if (best) { const w = HOT[0](); f.fire = { d: best[0], c: best[1], ph: 0, t: 0, warm: w }; f.d = best[0]; fx('inhale', .9, w); return true; }
  return false;
}
function burn(f, dt) {      // true when it has caught the spaceman
  const h = f.fire; h.t += dt; if (h.t >= HOT[h.ph]()) { h.t = 0; if (h.ph++) { f.fire = null; f.cool = 8; return false; } fx('flame', .9, 0); }
  const b = pos(G.p); return inside(b) && h.ph === 1 && h.t > .12 && h.c.some(([x, y]) => Math.hypot(x - b[0], y - b[1]) < .6);
}
function tick(dt) {
  if (frozen) return;
  if (G.stop) { G.stop -= dt; if (G.stop <= 0) { G.stop = 0; const t = G.then; G.then = null; if (t) t(); } return; }
  if (G.asked >= 0 || G.won >= 0) return;
  const p = G.p, v = [2.7, 3.8, 5][set.speed], was = idle(p) && !G.path.length && G.want == null;
  if (was && (set.way !== 'steer' || !G.awake())) return;
  p.on = () => { const g = isGate(p.x, p.y); if (g >= 0) { arrive(g); return true; } if (G.gem && G.gem[0] === p.x && G.gem[1] === p.y) { G.gem = null; G.sleep = 6; for (const f of G.foes) f.fire = null; score(20); fx('gem'); hint(say_().gem); } };
  advance(p, v * dt, playerDir); if (G.stop || !G || G.asked >= 0) return;
  if (G.sleep > 0) { G.sleep -= dt; if (G.sleep <= 0) hint(); return; }
  for (const f of G.foes) {
    f.cool = (f.cool || 0) - dt; if (f.fire) { if (burn(f, dt)) { caught(true); return; } if (f.fire && inside(pos(p)) && Math.hypot(pos(f)[0] - pos(p)[0], pos(f)[1] - pos(p)[1]) < .62) { caught(); return; } continue; }
    advance(f, v * [.33, .49, .62][set.speed] * (f.i === 0 ? 1.28 : 1) * (f.fast ? 5 : 1) * dt, foeDir); const a = pos(f), b = pos(p);
    if (set.way !== 'letter' && inside(b) && Math.hypot(a[0] - b[0], a[1] - b[1]) < .62) { caught(); return; }
  }
}

function listen(dt) {      // what the music needs to know
  if (!snd) return; const p = G.p, run = !idle(p) && !G.stop && !intro; let near = 9; if (set.way !== 'letter') for (const f of G.foes) { const a = pos(f); near = Math.min(near, Math.hypot(a[0] - p.nx, a[1] - p.ny)); }
  snd.set({ mode: 'play', run: run || (set.way === 'step' && G.caught + G.pts > 0), danger: G.sleep > 0 || !G.started && set.way === 'steer' ? 0 : Math.max(0, Math.min(1, (6.5 - near) / 4.5)), sleep: G.sleep > 0, crowd: G.foes.length });
  if (run) { steps -= dt; if (steps <= 0) { steps = [.21, .17, .14][set.speed]; fx('run'); } if (Math.abs(p.nx - p.x) > 1 && !p.away) { p.away = true; fx('door'); } } else steps = 0; if (Math.abs(p.nx - p.x) <= 1) p.away = false;
  if (run || G.started) for (const f of G.foes) {      // you hear them before you see them
    if (G.sleep > 0 || idle(f)) continue; const a = pos(f), d = Math.hypot(a[0] - p.nx, a[1] - p.ny), pan = Math.max(-.85, Math.min(.85, (a[0] - p.nx) / 6)); f.beat = (f.beat || Math.random() * .5) - dt;
    if (f.beat <= 0) { f.beat = .5 + Math.random() * .12; if (d < 7.5) fx('wing', .15 + .85 * (1 - d / 7.5) ** 1.5, pan); }
    if (d < 3.2 && !(G.quiet > 0) && set.way !== 'letter') { G.quiet = 3.5 + Math.random() * 2; fx('snarl', .55, pan); }
  }
  G.quiet = (G.quiet || 0) - dt;
  if (intro > 0 && intro < .9 && !roared && !G.newcomer) { roared = true; fx('roar'); }
}
/* ---------- drawing: maze3d/ship.min.js does it ---------- */
function fit() {
  if (!G || !ship || !el.isConnected || board.cv.parentNode !== box) return; const b = $('.dmb'), st = getComputedStyle(b), up = st.gridTemplateAreas.includes('"m m"'), gap = parseFloat(st.rowGap) || 0; box.style.width = box.style.height = board.cv.style.width = board.cv.style.height = '10px';
  const tall = (i, j) => Math.max(cards[i].offsetHeight, cards[j].offsetHeight), h = b.clientHeight - (up ? tall(0, 1) + tall(2, 3) + 2 * gap + 2 : 0), w = up ? b.clientWidth : b.clientWidth - 2 * 16 - 2 * Math.min(290, b.clientWidth * .21), ww = Math.max(180, Math.min(w, h * 1.42)), hh = Math.max(120, Math.min(h, ww / (up ? 1.2 : 1.25)));
  box.style.width = ww + 'px'; box.style.height = hh + 'px'; ship.fit(ww, hh); if (frozen) { for (let i = 0; i < 4; i++) draw(0, .4); }
}
function draw(k, dt) {
  const p = G.p, resting = idle(p) && !G.path.length; G.nap = G.sleep > 0 || (!G.moved() && !G.hit); if (G.wait && !resting) { G.wait = false; say(); } G.ways = (set.way === 'step' || (G.wait && set.way === 'steer')) && resting && !G.stop && !intro ? [0, 1, 2, 3].filter(d => free(over(p.x + DX[d]), p.y + DY[d])) : null;
  if (intro > 0) { intro = Math.max(0, intro - dt / introLen); if (!intro) hint(); } ship.draw(G, k, dt, { close, intro, hit: G.hit || false }); $('.dmmini').hidden = !close; if (close) ship.mini($('.dmmini'), G);
}
function fly(sec) { if (calm() || frozen) return; intro = 1; introLen = sec; }
const helpers = { awake() { return this.moved(); }, moved() { return set.way === 'steer' ? this.started : !idle(this.p) || this.path.length > 0; } };
function frame(now) {
  if (!el.isConnected || board.cv.parentNode !== box) { running = false; if (playing === el) quiet(); return; }
  dims(G.big); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (frozen) { draw(0, .4); running = false; return; }
  if (!G.stop && (G.want != null || !idle(G.p))) G.started = true; if (G.stop || (idle(G.p) && !G.run && G.want == null && !G.path.length)) G.started = false;
  if (intro < .35) tick(dt); listen(dt); draw(now / 1000, dt); requestAnimationFrame(frame);
}
function start() { if (!running) { running = true; requestAnimationFrame(frame); } }
const camera = () => { close = !close; $('.dmview').textContent = close ? 'View: close' : 'View: above'; if (frozen) start(); };
el.addEventListener('click', e => { const a = e.target.closest('.dma'); if (a && !alt) return call(+a.dataset.i); if (e.target.closest('.dmview')) { camera(); board && board.cv.focus({ preventScroll: true }); } if (e.target.closest('.dmmus')) { localStorage.setItem('gcu:mus', mus() ? '0' : '1'); wake(); noise(); board && board.cv.focus({ preventScroll: true }); } });
el.querySelectorAll('.dmp button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); push(+b.dataset.k); }); b.addEventListener('click', e => { if (!e.detail) push(+b.dataset.k); }); });
let from = null;
box.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY, 0]; try { box.setPointerCapture(e.pointerId); } catch (x) { } });
box.addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (Math.hypot(x, y) > 22) { push(way4(x, y)); from = [e.clientX, e.clientY, 1]; } });      // a swipe
box.addEventListener('pointercancel', () => { from = null; });
box.addEventListener('pointerup', e => { if (from && !from[2] && G && ship) { if (intro) { intro = Math.min(intro, .3); from = null; return; } dims(G.big); const q = ship.pick(e.clientX, e.clientY); if (q) { const g = GATE.findIndex(t => Math.hypot(t[0] - q[0], t[1] - q[1]) < 1), p = pos(G.p); if (set.way === 'letter') { if (g >= 0) call(g); } else push(way4(q[0] - p[0], q[1] - p[1])); } } from = null; });
if (!frozen) document.addEventListener('keydown', e => {
  if (alt || !el.isConnected || !G || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key]; if (d != null && set.way !== 'letter') { e.preventDefault(); if (!e.repeat || set.way === 'steer') push(d); return; }
  const k = e.key.toLowerCase(); if (k === 'v') return camera(); const l = k.length === 1 ? 'abcd'.indexOf(k) : -1; if (l >= 0) call(l);
});
new ResizeObserver(() => fit()).observe($('.dmb')); if (document.fonts) document.fonts.ready.then(fit);
return { el, state, push, call, dist, tick, get G() { return G; }, get ship() { return ship; }, get snd() { return snd; }, get alt() { return alt; }, intro: v => { intro = v; }, set };
}

/* the picture behind the opening: the first maze, slowly turning, with a few dragons */
let heroRun = 0;
function hero3d(cv, name, child) {
  const me = ++heroRun, look = NAMES[name] ? name : (JOURNEY[name] || JOURNEY.trip)[0], gm = cv.closest('.gm'); if (gm) gm.dataset.ml = look;
  load().then(() => {
    if (me !== heroRun || !cv.isConnected) return; const c = board.cv, ship = board.ship; c.className = 'dmhero'; c.style.width = c.style.height = ''; cv.replaceWith(c); if (ship.still) ship.still(calm());
    const m = makeMaze(), demo = { m, p: mover(...START), foes: NEST.slice(0, 5).map(([x, y], i) => Object.assign(mover(x, y), { i })), locked: [0, 0, 0, 0], won: -1, nap: true }; ship.build(m, look, child); let key = '', last = 0;
    const go = now => { if (me !== heroRun || !c.isConnected) return; const w = c.parentNode.clientWidth, h = c.parentNode.clientHeight, dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (w && h) { if (key !== w + 'x' + h) { key = w + 'x' + h; ship.fit(w, h); } ship.draw(demo, now / 1000, dt, { hero: w / h > 2 ? 34 : 50, low: true }); } if (!calm() || !dt) requestAnimationFrame(go); };
    requestAnimationFrame(go);
  }).catch(() => { if (cv.isConnected) flat.hero(cv, 'planet'); });
}
const plain = o => ({ ...o, look: FLAT.includes(o.look) ? o.look : 'planet', foes: o.foes ? Math.min(3, o.foes) : 2 });
const is3d = look => !FLAT.includes(look) && can3d();
window.DragonMaze = {
  FLAT, LOOKS, GARDENS, green, flat, is3d, makeMaze,
  create(on, frozen, look) {
    if (is3d(look)) return create3d(on, frozen); const g = flat.create(on, frozen); if (FLAT.includes(look)) return g;
    return Object.assign(Object.create(g), { el: g.el, state: o => g.state(plain(o)) });      // no 3D on this device
  },
  hero: (cv, look, cast) => is3d(look) ? hero3d(cv, look, cast !== 'adult') : flat.hero(cv, FLAT.includes(look) ? look : 'planet'),
  end: good => { if (snd) { snd.stop(.2); try { snd.fx(good ? 'win' : 'fine'); } catch (e) { } } }
};
})();
