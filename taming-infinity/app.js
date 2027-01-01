/* Live lesson: one script for both pages. Copy of the Taming Infinity engine (pages v28), extended by the lesson generator.
   New here: stage types goals, check, choice, order, focus, task; the lesson record; two looks; local try-out without relays.
   ROLE 'student' : shows the stage the teacher has opened, sends every keystroke, never holds an answer key.
   ROLE 'teacher' : holds the key (decrypted from the teacher link), mirrors the student's typing, marks, reveals.
   The two pages talk through three public relays at once; every message is encrypted with a key that exists
   only in the two links, and each message is a full snapshot, so a lost message or a reload repairs itself. */
(async function () {
  'use strict';
  const ROLE = window.ROLE;
  // the version of these files (the ?v=N of this script). The teacher page tells it to the student page, and a student page
  // that runs older files loads the new ones by itself, once.
  const VER = (() => { try { return +new URL(document.currentScript.src).searchParams.get('v') || 0; } catch (e) { return 0; } })();
  // the page to share (share.html): what the students see, for a shared window or a projector. It never has the answers: it only shows what the
  // teacher page sends it. PANEL: the teacher page in a small window of its own beside it
  const BOARD = window.BOARD === true;
  const H = new URLSearchParams((() => {
    if (!BOARD) return location.hash.slice(1);
    let h = location.hash.slice(1);      // the address bar is in the shared picture too: the teacher's key leaves it at once
    try { if (h) { sessionStorage.setItem('gcu:board', h); history.replaceState(null, '', location.pathname); } else h = sessionStorage.getItem('gcu:board') || ''; } catch (e) { }
    return h;
  })());
  const PANEL = ROLE === 'teacher' && H.get('panel') === '1';
  // home.html: the student works alone, without the teacher. Every task is open, the page marks a task after Submit, and the result goes to the
  // Practice log of the course, through the Course Tests app. It talks to no relay and keeps its answers apart from the lesson's
  const HOME = ROLE === 'student' && window.HOMEWORK === true, kHome = H.get('h');
  if (PANEL) document.body.classList.add('panel');
  const Q = new URLSearchParams(location.search);
  const room = H.get('r'), kRoom = H.get('k'), kTeach = H.get('t');
  // the teacher's "Student view" is this very page in a frame with the size of the student's screen. It gets everything from the teacher page,
  // sends nothing, saves nothing, makes no sound and can't be clicked. MV: what the student's own page says about itself
  const lowScreen = h => document.documentElement.classList.toggle('low', h <= 800);      // a low laptop screen gets smaller cards; Student view goes by the student's screen, not by its own frame
  const MIRROR = ROLE === 'student' && H.get('mirror') === '1' && window.parent !== window && !BOARD, MV = { z: 1, snd: true, exp: true, cal: false, mov: true, sy: 0 };
  if (!MIRROR) { lowScreen(innerHeight); window.addEventListener('resize', () => lowScreen(innerHeight)); }
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');
  if (!room || !kRoom || (ROLE === 'teacher' && !kTeach) || (HOME && !kHome)) {
    app.innerHTML = '<div class="gate"><h1>This link is not complete</h1><p>Please open the full link your teacher sent you.</p></div>'; return;
  }

  /* ---------- encryption ---------- */
  const ub = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const bu = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  const impKey = k => crypto.subtle.importKey('raw', ub(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const roomKey = await impKey(kRoom);
  async function seal(obj, key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key || roomKey, new TextEncoder().encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return bu(out);
  }
  async function open(b64, key) {
    const raw = ub(b64);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key || roomKey, raw.slice(12));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  if (ROLE === 'teacher') {
    try { window.UNIT = await open(window.UNIT_ENC, await impKey(kTeach)); }
    catch (e) { app.innerHTML = '<div class="gate"><h1>The teacher link is not valid</h1><p>Open the teacher link from the file “links (keep private)”.</p></div>'; return; }
  }
  if (ROLE === 'student' && !window.UNIT && window.UNIT_ENC) {      // exam papers: the student's file is locked with the key in the student's link
    try { window.UNIT = await open(window.UNIT_ENC, HOME ? await impKey(kHome) : roomKey); }
    catch (e) { app.innerHTML = '<div class="gate"><h1>This link is not complete</h1><p>Please ask your teacher to send the link again.</p></div>'; return; }
  }
  const UNIT = window.UNIT;
  const stageById = id => UNIT.stages.find(s => s.id === id);
  const NUM = Object.fromEntries(UNIT.stages.filter(s => s.type !== 'cover').map((s, i) => [s.id, i + 1])), NUMS = Object.keys(NUM).length;      // the serial number of every exercise, the same on every page
  const numB = st => NUM[st.id] ? '<b class="sn" aria-label="Exercise ' + NUM[st.id] + '">' + NUM[st.id] + '</b>' : '', cntOf = st => st && NUM[st.id] ? NUM[st.id] + ' / ' + NUMS : st ? 'Cover' : '\u2013 / ' + NUMS;
  document.title = UNIT.title;
  const BRAND = UNIT.look === 'goodman' ? 'goodman' : 'neutral', ICON = BRAND === 'goodman' ? 'goodman-icon-web.png' : '';
  document.body.classList.add('brand-' + BRAND);
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // try-out on one computer: the two tabs talk directly, nothing goes online

  /* ---------- storage ---------- */
  const LS = 'gcu:' + room + ':' + (BOARD ? 'board' : HOME ? 'home' + (H.get('try') ? 'try' : '') : ROLE);
  const load = (k, d) => { if (MIRROR) return d; try { return JSON.parse(localStorage.getItem(LS + ':' + k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { if (MIRROR || (BOARD && k !== 'B')) return; if (k === 'T') v.savedAt = Date.now(); try { localStorage.setItem(LS + ':' + k, JSON.stringify(v)); } catch (e) { } };

  /* ---------- state ---------- */
  // teacher's own state (what the student is allowed to see)
  const T = load('T', { stage: null, ended: {}, reopen: {}, adj: {}, tr: {}, focus: 0, video: { part: null, playing: false, t: 0, full: false, free: false }, ww: 0, wwScore: '', started: 0 });
  // student's own state
  const S = BOARD ? { ans: {}, sub: {}, seen: {}, joined: true } : load('S', { ans: {}, sub: {}, seen: {}, joined: false });
  if (ROLE === 'student' && !BOARD && !MIRROR && !S.sid) { S.old = !!S.joined; S.sid = Math.random().toString(36).slice(2, 10); save('S', S); }      // which student this is: every device has its own number
  const B = BOARD ? load('B', { ans: {}, wipe: 0 }) : null, BSH = { sid: false, key: false };      // the shared page: what the teacher fills in on it, and what it shows
  // several students: what belongs to one student (corrected marks, what the teacher heard, finished games) is kept for each of them in T.P;
  // T.adj, T.crit, T.gmHist and T.wwScore always mean the chosen student. '*' = everyone
  const P0 = () => ({ adj: {}, crit: {}, gmHist: {}, wwScore: '' });
  function tSetup() {
    T.gm = T.gm || {}; T.used = T.used || {}; T.stat = T.stat || {}; T.rec = T.rec || {}; T.names = T.names || {}; T.order = T.order || []; T.gone = T.gone || {};
    if (!T.P) { const o = P0(); for (const k of Object.keys(o)) if (Object.prototype.propertyIsEnumerable.call(T, k) && T[k]) o[k] = T[k]; T.P = { first: o }; }
    for (const k of Object.keys(P0())) Object.defineProperty(T, k, { configurable: true, enumerable: false, get: () => pOf(cur)[k], set: v => { pOf(cur)[k] = v; } });
  }
  const pOf = sid => T.P[sid] = T.P[sid] || P0();
  S.gm = S.gm || {};
  const blank = () => ({ ans: {}, sub: {}, gm: {}, at: 0, view: null, vid: null, tr: [] });
  let cur = T.cur || 'first'; tSetup();
  let RS = ROLE === 'teacher' ? load('RS', null) : {}; if (!RS) { const r = load('R', null); RS = r ? { first: r } : {}; }      // teacher: the last snapshot from every student
  const AT = {};                                                 // when each of them was heard last
  let R = RS[cur] || blank();                                    // the chosen student
  let G = { stage: null, ended: {}, reopen: {}, marks: {}, keys: {}, tr: {}, video: {}, focus: 0, at: 0 }; // student: last snapshot from the teacher
  let gAt = 0, rAt = 0;       // local arrival times
  // the lesson plan (teacher only): the steps of today's lesson with their planned minutes. Stages before the first of them are finished work
  const PLAN = ROLE === 'teacher' && UNIT.plan || null, DONE = new Set();
  if (PLAN) { let at = 0; for (const p of PLAN.steps) { p.a = at; at += p.min; p.b = at; if (p.id) p.nav = stageById(p.id).nav; } PLAN.total = at; const first = PLAN.steps.find(p => p.id).id; for (const s of UNIT.stages) { if (s.id === first) break; if (s.type !== 'cover') DONE.add(s.id); } }
  // the steps the red line moves through: the lesson plan's, or simply the tasks with their planned minutes
  const STEPS = ROLE !== 'teacher' ? [] : PLAN ? PLAN.steps : UNIT.stages.filter(s => s.type !== 'cover').map(s => ({ id: s.id, nav: s.nav, min: s.min || 5 }));
  if (!PLAN) { let at = 0; for (const p of STEPS) { p.a = at; at += p.min; p.b = at; } }
  const firstView = () => T.started && T.stage && stageById(T.stage) ? T.stage : UNIT.stages[0].id;      // a lesson that is going on opens where it was; every new one opens on the cover
  let viewId = firstView();   // teacher: stage on the teacher's screen
  let viewAs = false;                           // teacher: "see it as the student does"

  /* ---------- teacher: several students ---------- */
  const roster = () => Object.keys(RS).filter(k => !T.gone[k] && (RS[k].joined || Object.keys(RS[k].ans || {}).length)).sort((x, y) => (T.order.indexOf(x) + 1 || 999) - (T.order.indexOf(y) + 1 || 999));
  const onl = k => Date.now() - (AT[k] || 0) < 9000;
  const nameOf = k => T.names[k] || (RS[k] || {}).name || (roster().length > 1 ? 'Student ' + ((T.nums || {})[k] || roster().indexOf(k) + 1) : 'Student');
  // a student without a name keeps the same number, also after "Clear all answers" or when somebody else is taken off the list
  function numFor(sid) { const N = T.nums = T.nums || {}, used = Object.keys(RS).filter(k => k !== sid && !T.gone[k]).map(k => N[k]); if (N[sid] && !used.includes(N[sid])) return; let n = 1; while (used.includes(n)) n++; N[sid] = n; }
  const many = () => cur === '*' || roster().length > 1;
  const allR = () => { const L = roster(); return { ...blank(), joined: true, ver: VER, view: T.stage, at: Math.max(0, ...L.map(k => RS[k].at || 0)) }; };
  function use(sid) { cur = sid; if (sid === '*') { R = allR(); rAt = Math.max(0, ...roster().map(k => AT[k] || 0)); T.P['*'] = P0(); } else { R = RS[sid] || blank(); rAt = AT[sid] || 0; } }
  function as(sid, fn) { const c = cur, r = R, a = rAt; use(sid); try { return fn(); } finally { cur = c; R = r; rAt = a; } }
  function choose(sid) { use(sid); T.cur = sid; lateAt = oldAt = 0; mir.last = ''; tPop = null; if (sid === '*') viewAs = false; if (T.show && T.show.sid && T.show.sid !== sid) T.show.sid = null; commit(); }
  // one student: that one. Two or more: "Everyone", until the teacher taps a name
  function settle() { const L = roster(); let c = cur; if (L.length > 1 && T.lone !== false) { T.lone = false; c = '*'; } else if (L.length < 2) { T.lone = true; if (!L.includes(cur)) c = L[0] || 'first'; } else if (cur !== '*' && !L.includes(cur)) c = '*'; if (c !== cur) { T.cur = c; use(c); mir.last = ''; if (c === '*') viewAs = false; return true; } use(cur); return false; }

  /* ---------- network: three relays, same encrypted snapshot on each ---------- */
  const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  // t: teacher to students. s: students to the teacher, each with an address of their own. b: teacher to the shared page. c: shared page to the teacher
  const TP = x => 'gcu1/' + room + '/' + x;
  const topicOut = BOARD ? TP('c') : ROLE === 'teacher' ? TP('t') : TP('s/' + (S.sid || 'x'));
  const topicsIn = BOARD ? [TP('b')] : ROLE === 'teacher' ? [TP('s'), TP('s/+'), TP('c')] : [TP('t')];
  const wanted = t => topicsIn.includes(t) || (ROLE === 'teacher' && (t === topicOut || t.startsWith(TP('s/'))));
  const net = { c: [], up: RELAYS.map(() => false), heard: RELAYS.map(() => 0), src: {}, lastOut: 0, away: 0 };
  // a steady clock. Browsers slow the timers of a page that is in the background down to one a minute, so the other side would think
  // that this page has gone; a small worker keeps the time instead
  function steady(fn, ms) {
    try { const u = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), ' + ms + ')'], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = fn; w.onerror = () => { w.terminate(); setInterval(fn, ms); }; }
    catch (e) { setInterval(fn, ms); }
  }
  // only one teacher page may lead: if the teacher link is open twice, the page opened last leads and the other one goes quiet
  const INST = Math.random().toString(36).slice(2); let born = Date.now(), passive = false;
  // a teacher page that opens first asks whether another one is leading (on this computer or on a phone) and takes the lesson over from it as it stands
  let waiting = ROLE === 'teacher', wT = 0;
  function askLead() { waiting = true; clearTimeout(wT); wT = setTimeout(() => { waiting = false; push(0); }, LOCAL ? 250 : 1800); sendMsg({ type: 'who' }); }
  // the shared page is often on this very computer: a direct line, beside the relays
  const near = !LOCAL && !MIRROR && window.BroadcastChannel ? new BroadcastChannel('gcu-near:' + room) : null;
  if (near) near.onmessage = async e => { const d = e.data || {}; if (!wanted(d.t) || !(BOARD || d.t === TP('c'))) return; try { netIn(await open(d.body)); } catch (x) { } };
  function netStart() {
    if (HOME) return; if (MIRROR) { mirrorStart(); return; }
    if (LOCAL) {
      const ch = new BroadcastChannel('live-lesson:' + room);
      net.c = [{ publish: (t, body) => ch.postMessage({ t, body }) }]; net.up = [true];
      ch.onmessage = async e => { const d = e.data || {}; if (wanted(d.t)) { let m; try { m = await open(d.body); } catch (x) { return; } netIn(m); } };
      paintStatus(); if (waiting) askLead(); else push(); return;
    }
    RELAYS.forEach((u, i) => link(i)); if (waiting) { clearTimeout(wT); wT = setTimeout(() => { waiting = false; push(0); }, 6000); }
    // a phone that was asleep or changed from wifi to mobile data holds dead connections that still look open: open new ones at once
    const back = () => { if (document.visibilityState === 'visible') { net.away = 0; relink(5000); push(0); } };
    document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', e => { if (e.persisted) back(); });
    window.addEventListener('online', () => relink(0));
  }
  function link(i) {
    let c; const old = net.c[i]; net.up[i] = false; net.heard[i] = Date.now();
    if (old) try { old.end(true); } catch (e) { }
    try { c = mqtt.connect(RELAYS[i], { clientId: 'gcu_' + Math.random().toString(36).slice(2, 12), keepalive: 20, reconnectPeriod: 2500, connectTimeout: 9000, clean: true }); } catch (e) { return; }
    net.c[i] = c; const mine = () => net.c[i] === c;
    // every page also listens to its own messages: the echo proves that the connection is alive
    c.on('connect', () => { if (!mine()) return; net.up[i] = true; net.heard[i] = Date.now(); c.subscribe([...topicsIn, topicOut], () => { if (waiting) askLead(); else push(0); }); paintStatus(); });
    c.on('close', () => { if (mine()) { net.up[i] = false; paintStatus(); } });
    c.on('error', () => { });
    c.on('message', async (t, payload) => {
      if (!mine()) return; net.heard[i] = Date.now();
      let m; try { m = await open(payload.toString()); } catch (e) { return; }
      netIn(m);
    });
  }
  function relink(ms) { if (!LOCAL && !MIRROR && !HOME) RELAYS.forEach((u, i) => { if (Date.now() - net.heard[i] > ms) link(i); }); }      // silent for too long: a fresh connection
  function netIn(m) {
    if (!m || !m.n) return;
    if (ROLE === 'teacher' && m.type !== 's' && m.type !== 'c') {
      if (!m.inst || m.inst === INST) return;
      if (m.type === 'hand') { if (m.to === INST) handIn(m); return; }
      if (m.type === 'who' && m.born > born && !passive && !waiting) handOver(m.inst);
      else if (m.type !== 'who' && m.born > born && !passive) { passive = true; paintStatus(); }
      return;
    }
    if (ROLE === 'student' && (m.type === 's' || m.type === 'c' || m.type === 'who' || m.type === 'hand' || (m.type === 'b') !== BOARD)) return;
    const q = m.type === 's' ? 's' + (m.sid || '') : m.type === 'c' ? 'c' : 't', src = net.src[q] = net.src[q] || { n: 0, at: 0 };
    if (m.n <= src.n && Date.now() - src.at < 10000) return;      // older than what we have; after ten silent seconds anything is news (another device, another clock)
    src.n = m.n; src.at = Date.now(); receive(m);
  }
  async function handOver(to) { const box = await seal({ T, RS }, await impKey(kTeach)); await sendMsg({ type: 'hand', to, box }); passive = true; paintStatus(); }
  async function handIn(m) {
    if (!waiting) return; let d; try { d = await open(m.box, await impKey(kTeach)); } catch (e) { return; }
    if ((d.T.savedAt || 0) >= (T.savedAt || 0)) {
      Object.keys(T).forEach(k => delete T[k]); Object.assign(T, d.T); RS = d.RS || {}; cur = T.cur || 'first'; tSetup(); use(cur); viewId = firstView();
      save('T', T); save('RS', RS);
    }
    clearTimeout(wT); waiting = false; push(0); paint();
  }
  async function sendMsg(obj, to) {
    if (passive || MIRROR || HOME || (waiting && obj.type !== 'who')) return;
    if (ROLE === 'teacher') { obj.inst = INST; obj.born = born; }
    obj.n = net.lastOut = Math.max(Date.now(), net.lastOut + 1);
    const body = await seal(obj), t = to || topicOut;
    net.c.forEach((c, i) => { if (c && net.up[i]) { try { c.publish(t, body); } catch (e) { } } });
    if (near && (BOARD || t === TP('b'))) near.postMessage({ t, body });
  }
  let pushTimer = 0;
  function push(soon) { clearTimeout(pushTimer); pushTimer = setTimeout(() => { if (BOARD) return void sendMsg({ type: 'c' }); if (ROLE === 'student') return void sendMsg(studentSnap()); cdSeal().then(() => { sendMsg(teacherSnap()); if (boardOn(40000)) sendMsg(boardSnap(), TP('b')); }); }, soon === undefined ? 50 : soon); }
  steady(() => { relink(12000); push(0); }, 3500);   // heartbeat: also repairs anything that was lost
  document.addEventListener('visibilitychange', () => { if (ROLE === 'student' && !BOARD && document.visibilityState === 'hidden') sendMsg(studentSnap()); });
  // the same student page open in two tabs of one browser is one student: the tabs share their answers, or a forgotten old tab would keep sending its own, older ones over the new ones
  if (ROLE === 'student' && !BOARD && !MIRROR) window.addEventListener('storage', e => {
    if (e.key !== LS + ':S' || !e.newValue) return; let d; try { d = JSON.parse(e.newValue); } catch (x) { return; } if (!d || !d.ans || d.sid !== S.sid) return;
    const before = sig(); Object.keys(S).forEach(k => delete S[k]); Object.assign(S, d); if (before !== sig()) paint(); else fillAll(); push(0);
  });

  /* ---------- marking (teacher only: the student page has no key) ---------- */
  const norm = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[.,;:!?]+$/g, '').replace(/\s+/g, ' ').trim();
  function orderRun(st, a) {
    const L = Object.keys(st.keys).filter(f => +a[f]).sort((x, y) => a[x] - a[y]); let best = [], top = -1;
    const hit = run => run.length * 100 + run.filter(f => a[f] === st.keys[f][0]).length;     // of two runs of the same length, the one with more steps at the right number
    const go = (i, run) => { if (run.length + L.length - i < best.length) return; if (i === L.length) { if (hit(run) > top) { best = run; top = hit(run); } return; } if (!run.length || +st.keys[L[i]][0] > +st.keys[run[run.length - 1]][0]) go(i + 1, [...run, L[i]]); go(i + 1, run); };
    go(0, []); return new Set(best.length > 1 || L.length === 1 && a[L[0]] === st.keys[L[0]][0] ? best : []);
  }
  // type 'two': one, two or three gaps in a line, one mark for the line; the gaps are f + a, b, c
  const parts = (st, f) => 'abc'.slice(0, ((st.items.find(x => x.id === f) || {}).text || '').split('{}').length - 1 || 2).split('').map(c => f + c);
  function mark(st) {
    const a = R.ans[st.id] || {}, out = { f: {}, got: 0, max: 0 }, each = st.marksEach || 1;
    const run = st.type === 'order' ? orderRun(st, a) : null;
    for (const [f, accepted] of Object.entries(st.keys || {})) {
      const said = st.type === 'two' ? parts(st, f).map(p => norm(a[p])).join(' \u2026 ') : a[f];      // one mark: every gap of the line must be right
      const ok = run ? run.has(f) : accepted.concat(((T.acc || {})[st.id] || {})[f] || []).map(norm).includes(norm(said));      // T.acc: typed answers the teacher accepted in the lesson
      let pts = ok ? each : 0;
      const adj = (T.adj[st.id] || {})[f]; if (adj !== undefined) pts = adj;
      out.f[f] = pts; out.got += pts; out.max += each;
    }
    return out;
  }
  const marked = st => st.keys && st.type !== 'lead';
  const OPEN = ['lead', 'claims', 'writing', 'goals', 'check', 'task', 'model'], EXAM = ['gaps', 'mcq', 'kwt', 'choice', 'order', 'focus', 'bank', 'two', 'lines'];   // sent and changeable / marked against a key
  function teacherSnap() {
    const o = { type: 't', ver: VER, stage: T.stage, ended: T.ended, reopen: T.reopen, focus: T.focus, video: T.video, marks: {}, keys: {}, trOn: Object.keys(T.tr).filter(k => T.tr[k]), ww: null, per: {}, wipe: T.wipe || 0, point: T.point || null, opts: T.opts || {}, play: Object.keys(T.play || {}).filter(k => T.play[k]), pic: T.pic || null, m3: m3Out() };
    for (const st of UNIT.stages) {
      if (st.keys && T.ended[st.id]) { o.keys[st.id] = {}; for (const [f, acc] of Object.entries(st.keys)) o.keys[st.id][f] = acc[0]; }
    }
    o.rules = {}; for (const st of UNIT.stages) if (st.rule && T.ended[st.id]) o.rules[st.id] = st.rule;
    o.gm = {}; let wwOn = false;
    for (const st of UNIT.stages) if (isGame(st)) { o.gm[st.id] = gmVerdict(st, null); if (o.gm[st.id].fmt === 'ww') wwOn = true; }
    for (const k of Object.keys(RS)) if (onl(k) || k === cur) as(k, () => {      // each student's own marks and game results
      const q = o.per[k] = { marks: {}, gm: {} };
      for (const st of UNIT.stages) { if (marked(st) && (R.sub[st.id] || T.ended[st.id])) q.marks[st.id] = mark(st); if (isGame(st) && (R.gm || {})[st.id]) q.gm[st.id] = gmVerdict(st, R.gm[st.id]); }
    });
    for (const [k, box] of cdBoxes()) (o.per[k] = o.per[k] || { marks: {}, gm: {} }).cd = box;
    const g = (UNIT.wordwall.games || [])[T.ww]; if (g && wwOn) o.ww = { url: g.url, embed: g.embed !== false };
    return o;
  }
  // what one student's page takes from the common message
  const mine = (m, sid) => { const q = (m.per || {})[sid]; if (m.per) { m.cd = q && q.cd || null; m.marks = q ? q.marks : {}; m.gm = { ...m.gm, ...(q ? q.gm : {}) }; delete m.per; } return m; };
  /* ---------- the 3D model of a "model" stage (model3d.js): one view for everybody ----------
     Teacher, students and the shared page each draw their own copy. What travels is a few numbers (rank, age, group, the camera), counted by n:
     the higher number is the newer view, and when two people move at once the teacher's wins. "Show the cuts" is the teacher's alone */
  const M3 = { m: null, wait: false, t: 0 }, m3Box = () => ROLE === 'teacher' ? T : S, m3At = id => ((m3Box().m3 || {})[id]) || null;
  function m3Out() { const id = ROLE === 'teacher' ? T.stage : G.stage, s = m3At(id); return s ? { id, s, lock: ROLE === 'teacher' && !!T.m3lock } : null; }
  function m3In(m, board) {      // a view that came from the other side; true when it is newer than ours and was taken
    const st = m && m.s && stageById(m.id); if (!st || st.type !== 'model') return false; const was = m3At(m.id), a = +m.s.n || 0, b = was ? was.n : 0, t = ROLE === 'teacher';
    if (t ? a <= b || m.id !== T.stage || (T.m3lock && !board) : a < b && !m.lock) return false;
    const s = {}; for (const k of ['rank', 'group', 'sel', 'sel2']) if (typeof m.s[k] === 'string') s[k] = m.s[k].slice(0, 80); for (const k of ['age', 'yaw', 'pit', 'zoom']) if (Number.isFinite(m.s[k])) s[k] = m.s[k]; s.floors = m.s.floors === true;
    s.shown = m.s.shown === true; if (t && !board) s.shown = !!(was && was.shown && was.group === s.group); s.n = a; (m3Box().m3 = m3Box().m3 || {})[m.id] = s; return true;
  }
  function m3Load() {      // the drawing code is large, so it is fetched when a lesson with a model opens, not before
    if (M3.wait || M3.m) return; M3.wait = true; const get = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f + '?v=' + VER; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    get('three.min.js').then(() => get('model3d.js')).then(() => { M3.m = window.Model3D(UNIT.tree, { change: m3Change, ans: m3Ans, filled: () => setTimeout(m3Fill, 0) }); M3.wait = false; fillAll(); }).catch(() => { setTimeout(() => { M3.wait = false; }, 4000); });
  }
  if (UNIT.tree) setTimeout(m3Load, 600);
  const m3Fill = () => { const root = $('.stage', app), st = root && stageById(root.dataset.stage); if (st && st.type === 'model') fillAll(); };
  function m3Change(s, soon) {
    if (MIRROR) return; const id = ROLE === 'teacher' ? viewId : G.stage, was = m3At(id); s.n = Math.max(was ? was.n : 0, 0) + 1; (m3Box().m3 = m3Box().m3 || {})[id] = s;
    const go = () => { M3.t = 0; M3.at = Date.now(); if (ROLE === 'teacher') save('T', T); else if (!BOARD) save('S', S); if (BOARD) sendMsg({ type: 'c', cmd: 'm3', m3: { id, s: m3At(id) } }); else push(0); };
    if (!soon) { clearTimeout(M3.t); go(); } else if (!M3.t) M3.t = setTimeout(go, Math.max(0, 260 - (Date.now() - (M3.at || 0))));      // while somebody is turning it: four times a second at most
  }
  function m3Ans(p) { if (ROLE === 'teacher' || MIRROR) return; const id = G.stage, a = (S.ans[id] = S.ans[id] || {}); if (S.sub[id] || G.ended[id]) return; for (const [k, v] of Object.entries(p)) if (v) a[k] = v; else delete a[k]; if (BOARD) save('B', B); else save('S', S); push(0); fillAll(); }
  function m3Paint(root, st) {
    const box = $('[data-m3]', root); if (!box) return; if (!M3.m) { if (!box.firstChild) box.innerHTML = '<p class="wait">The 3D model is loading \u2026</p>'; m3Load(); return; }
    if (box.firstChild !== M3.m.el) { box.textContent = ''; box.appendChild(M3.m.el); }
    const t = ROLE === 'teacher', lock = !t && !BOARD && !!(G.m3 && G.m3.lock);
    M3.m.show({ id: st.id, view: st.view, nodes: st.nodes, state: m3At(st.id) || st.first || {}, ans: t ? cur === '*' ? {} : R.ans[st.id] || {} : S.ans[st.id] || {}, mode: t ? 'teacher' : 'student', may: !MIRROR && !lock, reveal: t || BOARD || HOME, locked: t || MIRROR || !!S.sub[st.id] || !!G.ended[st.id] });
  }
  function m3Readable(st, a) {      // for the lesson record: the notes, the guesses and the links, in words
    const o = {}, sets = Object.keys((UNIT.tree || {}).sets || {}), name = k => ((st.nodes || []).find(n => n[0] === k) || [k, k])[1]; for (const f of st.fields || []) if (a[f.id]) o[f.label] = a[f.id];
    for (const [f, v] of Object.entries(a)) { const g = f.match(/^g(\d)$/); if (g && v) o['Guess, ' + sets[g[1]]] = v + (v === '1' ? ' cut' : ' cuts'); }
    for (const k of String(a.links || '').split('|').filter(Boolean)) { const [x, y] = k.split('>'); o[name(x) + ' \u2192 ' + name(y)] = String(a[k] || '').trim() || '(no words yet)'; } return o;
  }
  /* ---------- teacher: the page to share ---------- */
  let boardAt = 0, cmdAt = 0;
  const boardOn = ms => Date.now() - boardAt < (ms || 9000);
  const shown = () => { const w = T.show; return w && T.stage && w.id === T.stage ? w : { sid: null, key: false }; };      // a new task always starts with nothing shown
  function showOn(o) { T.show = { id: T.stage, ...shown(), ...o }; T.show.id = T.stage; commit(); }
  function boardSnap() {      // nothing goes to the shared page that the teacher has not switched on for the present task
    const w = shown(), st = stageById(T.stage), r = w.sid && RS[w.sid], sn = teacherSnap(), out = !!(r && (r.sub[w.id] || T.ended[w.id]));
    const t = { stage: T.stage, closed: !!T.closed, ended: {}, reopen: {}, marks: {}, keys: {}, rules: {}, gm: {}, ww: null, video: sn.video, point: sn.point, opts: sn.opts, wipe: sn.wipe, trOn: sn.trOn, pic: sn.pic, m3: sn.m3, focus: 0 };
    if (w.key && st && st.keys) { t.keys[w.id] = {}; for (const [f, acc] of Object.entries(st.keys)) t.keys[w.id][f] = acc[0]; if (st.rule) t.rules[w.id] = st.rule; }
    if (r && out && st.keys) t.marks[w.id] = as(w.sid, () => mark(st));
    const tr = {}; if (st && T.tr[st.id] && st.transcriptPart) tr[st.id] = UNIT.transcripts[st.transcriptPart];
    if (st && st.type === 'cards') t.cdb = cdBoard(st);
    return { type: 'b', t, tr, s: r ? { ans: { [w.id]: r.ans[w.id] || {} }, sub: out ? { [w.id]: true } : {} } : null, key: !!w.key };
  }
  function boardGo(d) {      // the arrows on the shared page: teacher and students move together
    const i = UNIT.stages.findIndex(x => x.id === T.stage) + d, x = UNIT.stages[Math.max(0, i)]; if (!x || x.id === T.stage) return;
    finishing = false; notesOpen = false; T.pic = null; T.closed = 0; T.stage = viewId = x.id; clockOn(); commit();
  }
  const kindOf = st => st.keys && marked(st);
  // teacher: everyone's answers to the task on the teacher's page, side by side
  // a typed answer that isn't on the list: the teacher can accept it. It counts for every student who gives the same answer
  const TYPED = ['gaps', 'two', 'kwt'], canAcc = st => TYPED.includes(st.type) && !(T.opts || {})[st.id];
  const accHtml = (st, f, v) => canAcc(st) && v ? '<button type="button" class="acc" data-acc="' + esc(f) + '" data-w="' + esc(v) + '" title="Counts this answer as right">Accept</button>' : '';
  function accPaint(root, st, marks) {
    if (!canAcc(st)) return; const a = R.ans[st.id] || {};
    $$('.key[data-k]', root).forEach(k => {
      const f = k.dataset.k, P = st.type === 'two' ? parts(st, f).map(p => String(a[p] || '').trim()) : [String(a[f] || '').trim()], v = P.every(Boolean) ? P.join(' \u2026 ') : '', got = v && (((T.acc || {})[st.id] || {})[f] || []).some(w => norm(w) === norm(v));
      const h = !marks || !v || marks.f[f] === undefined ? '' : got ? '<button type="button" class="acc un" data-unacc="' + esc(f) + '" data-w="' + esc(v) + '" title="Takes it back">\u2713 Accepted</button>' : marks.f[f] === 0 ? accHtml(st, f, v) : '';
      let b = k.nextElementSibling; if (!b || !b.classList.contains('accs')) { if (!h) return; b = document.createElement('span'); b.className = 'accs'; k.after(b); }
      if (b._h !== h) { b._h = h; b.innerHTML = h; }
    });
  }
  if (ROLE === 'teacher') document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-acc],[data-unacc]'); if (!b) return; const st = stageById(viewId), f = b.dataset.acc || b.dataset.unacc, L = ((T.acc = T.acc || {})[st.id] = T.acc[st.id] || {}), was = (L[f] || []).filter(w => norm(w) !== norm(b.dataset.w));
    L[f] = b.dataset.acc ? [...was, b.dataset.w] : was; if (!L[f].length) delete L[f]; if (T.adj[st.id]) delete T.adj[st.id][f]; commit();
  });
  const stateOf = k => { const r = RS[k]; return !onl(k) ? 'not connected' : r.hid ? 'away' : !T.stage || r.view === T.stage ? '' : 'on another task'; };
  function groupHtml(st) {
    if (st.type === 'cards') return '';      // the cards show who has which role and how far everybody is
    const L = roster(); if (!L.length) return '';
    const head = k => { const m = kindOf(st) ? as(k, () => mark(st)) : null, w = stateOf(k), sent = RS[k].sub[st.id]; const mm = chkLive ? m : null; return '<button type="button" class="gname" data-stu="' + esc(k) + '" title="See this student\u2019s page"><i class="dot' + (onl(k) ? ' on' : '') + '"></i>' + esc(nameOf(k)) + '</button><small>' + (mm ? mm.got + '/' + mm.max : '') + (sent ? ' <b class="gsent">sent</b>' : '') + (w ? ' <em>' + w + '</em>' : '') + '</small>'; };
    if (kindOf(st)) {
      const say = (f, v) => { if (st.type === 'two') return v; if (st.type === 'choice' || st.type === 'focus') { const i = v ? 'ABCD'.indexOf(v) : -1; return i < 0 ? '' : (st.letters || 'ABCD')[i]; } return v; }, ms = L.map(k => as(k, () => RS[k].sub[st.id] || !chkLive ? mark(st) : liveMarks(st)));
      // violet = chosen. Green or red only with "Check live" on, or in a row the teacher opened with Show
      const cell = (k, i, f, acc) => {
        const a = RS[k].ans[st.id] || {}, v = st.type === 'two' ? parts(st, f).map(p => a[p]).filter(Boolean).join(' \u2026 ') : a[f], see = chkLive || SH.s.has(f), x = ms[i].f[f], hue = ok => !see || ok === undefined ? 'pk' : ok ? 'ok' : 'no';
        if (st.type === 'lines') {
          const inc = v ? v !== '\u2713' : !!((((RS[k].ui || {}).xw || {})[st.id] || {})[f]); if (!v && !inc) return '">';
          return 'pills"><span class="vp ' + hue(inc === !acc.includes('\u2713')) + '">\u201c' + (inc ? 'Incorrect' : 'Correct') + '\u201d</span>' + (!inc ? '' : v ? '<b class="vw ' + hue(x > 0) + '">' + esc(v) + '</b>' : '<i class="vw">word?</i>');
        }
        const c = v ? hue(x === undefined ? undefined : x > 0) : ''; return c + '">' + esc(say(f, v || '')) + (c === 'no' ? accHtml(st, f, v) : '');
      };
      return '<table class="gtab' + (L.length > 4 ? ' lots' : '') + '"><thead><tr><th></th><th>Key</th>' + L.map(k => '<th>' + head(k) + '</th>').join('') + '</tr></thead><tbody>' + Object.entries(st.keys).map(([f, acc]) => '<tr data-row="' + esc(f) + '"><td class="n1">' + esc((st.items || []).find(x => x.id === f && st.type === 'order') ? st.items.find(x => x.id === f).text : f) + '</td><td class="gkey">' + (T.ended[st.id] || SH.s.has(f) ? esc(say(f, acc[0])) : '<button type="button" class="gshow" data-gkey="' + esc(f) + '">Show</button>') + '</td>' +
        L.map((k, i) => '<td class="' + cell(k, i, f, acc) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    }
    return '<ul class="glist">' + L.map(k => {
      let x = '';
      if (isGame(st)) as(k, () => { const s = gmLive(st), D = s ? gmDerive(st, s, gmVerdict(st, s)) : null, h = Object.values((T.gmHist || {})[st.id] || {}); x = !D ? 'has not opened the game yet' : s.go === false ? 'has not pressed Start yet' : D.right + ' right, ' + D.wrong + ' wrong of ' + D.N + (D.pts === undefined ? '' : ' \u00b7 ' + D.pts + (D.fmt === 'bet' ? ' in chips' : ' points')) + (D.done ? ' \u00b7 finished' : ''); if (h.length > 1) x += ' \u00b7 ' + h.length + ' rounds'; });
      else if (hasAns(st)) x = Object.entries(readable(st, RS[k].ans[st.id] || {})).filter(([, v]) => String(v || '').trim()).map(([l, v]) => '<b>' + esc(l === 'w' ? 'Text' : l) + ':</b> ' + esc(v)).join('<br>');
      return '<li>' + head(k) + (x ? '<p>' + (isGame(st) ? esc(x) : x) + '</p>' : hasAns(st) ? '<p class="nope">nothing yet</p>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  const hasAns = st => [...OPEN, ...EXAM].includes(st.type);
  function barHtml() {      // the students, and what is on the shared page
    const L = roster(), st = stageById(T.stage), w = shown(), on = boardOn(); let h = '';
    if (L.length > 1) h += '<div class="stus" role="group" aria-label="Students"><button type="button" class="chip' + (cur === '*' ? ' on' : '') + '" data-stu="*">Everyone</button>' + L.map(k => '<button type="button" class="chip' + (cur === k ? ' on' : '') + '" data-stu="' + esc(k) + '"><i class="dot' + (onl(k) ? ' on' : '') + '"></i>' + esc(nameOf(k)) + (st && RS[k].sub[st.id] ? ' \u2713' : '') + '</button>').join('') + (cur !== '*' && !onl(cur) ? '<button type="button" class="chip out" id="stuOut" title="Takes this student off the list. If the page is opened again, the student comes back.">Remove ' + esc(nameOf(cur)) + '</button>' : '') + (cur !== '*' && !RS[cur].name ? '<input id="stuName" maxlength="24" placeholder="Name this student" value="' + esc(T.names[cur] || '') + '">' : '') + '</div>';
    if (L.length === 1 && !PANEL) h += '<p class="stu1">When a second student joins, a table with everybody\u2019s answers appears here.</p>';
    if (on || PANEL) {
      const play = st && isGame(st), vid = st && st.type === 'video', can = on && st && hasAns(st) && !play;
      h += '<div class="brd' + (w.sid || w.key ? ' live' : '') + '"><b>Shared page:</b> ' + (!on ? '<span class="off">not open</span>' : '<span>' + (!st ? 'cover' : play ? 'a short message (the game is on the students\u2019 own pages)' : vid ? 'the video, with sound' : st.type === 'cards' ? (cdOf(st).reveal ? 'the revealed cards' : 'the title and the time, no card') : w.sid || w.key ? 'shows ' + [w.sid ? esc(nameOf(w.sid)) + '\u2019s work' : '', w.key ? 'the answers' : ''].filter(Boolean).join(' and ') : 'only the task') + '</span>') +
        (can ? '<span class="brb">' + (cur !== '*' && L.includes(cur) ? '<button type="button" class="chip' + (w.sid === cur ? ' on' : '') + '" data-show1="sid">' + (w.sid === cur ? 'Hide' : 'Show') + ' ' + esc(nameOf(cur)) + '\u2019s work</button>' : '') + (st.keys && marked(st) ? '<button type="button" class="chip' + (w.key ? ' on' : '') + '" data-show1="key">' + (w.key ? 'Hide' : 'Show') + ' answers</button>' : '') + '</span>' : '') + '</div>';
    }
    return h;
  }
  function barFill() {
    const b = $('#stubar'); if (!b) return; const h = barHtml(); if (b._h !== h) { b._h = h; b.innerHTML = h; b.hidden = !h; }
    const g = $('#group'), st = stageById(viewId); if (g) { const x = cur === '*' ? groupHtml(st) : ''; if (g._h !== x) { g._h = x; g.innerHTML = x; g.hidden = !x; } }
  }
  if (ROLE === 'teacher') document.addEventListener('click', e => {
    const gk = e.target.closest && e.target.closest('[data-gkey]'); if (gk) { SH.s.add(gk.dataset.gkey); fillAll(); return; }
    const c = e.target.closest && e.target.closest('[data-stu],[data-show1],#stuOut'); if (!c || c.disabled) return;
    if (c.id === 'stuOut') { T.gone[cur] = 1; T.show = null; settle(); commit(); }
    else if (c.dataset.stu) choose(c.dataset.stu);
    else if (c.dataset.show1 === 'key') showOn({ key: !shown().key });
    else showOn({ sid: shown().sid === cur ? null : cur });
  });

  if (ROLE === 'teacher') document.addEventListener('change', e => { if (e.target.id !== 'stuName') return; const v = e.target.value.trim(); if (v) T.names[cur] = v; else delete T.names[cur]; commit(); });

  function studentSnap() {
    return { type: 's', pk: cdPub, sid: S.sid, name: S.name || '', old: !!S.old, ver: VER, hid: document.visibilityState === 'hidden', ans: S.ans, sub: S.sub, gm: S.gm, m3: m3Out(), joined: S.joined, view: G.stage, vid: vidReport(), tr: Object.keys(G.tr), ph: phReport(),
      ui: { w: document.documentElement.clientWidth, h: innerHeight, sy: Math.round(scrollY), z: +document.documentElement.style.getPropertyValue('--z') || 1, fit: fitMem.k, snd: sndOn(), cal: CALM.matches, mov: moveOn(), exp: localStorage.getItem(LS + ':exp') || '', full: canFull(), fs: isFull(), xw: S.xw || {}, tap: tapping(), pic: !!$('#bigpic') } };
  }
  const phReport = () => ph ? { k: ph.k, id: ph.id, ms: ph.ms, key: ph.k + ph.at, el: Date.now() - ph.at, bon: bon ? { cards: bon.cards, pos: bon.pos, down: !!bon.down, won: bon.won, look: bon.look, risk: bon.risk, cap: ($('.gbon .gcap', app) || {}).textContent || '' } : null } : null;
  if (ROLE === 'student' && !MIRROR && !BOARD) { let sT = 0; const tell = () => { clearTimeout(sT); sT = setTimeout(() => push(0), 250); }; window.addEventListener('scroll', tell, { passive: true }); window.addEventListener('resize', tell); }
  function mirrorStart() {
    document.body.classList.add('mirror'); net.up = [true];
    ['click', 'pointerdown', 'keydown', 'input', 'dragstart'].forEach(n => document.addEventListener(n, e => { e.preventDefault(); e.stopImmediatePropagation(); }, true));
    window.addEventListener('message', e => {
      if (e.source !== window.parent || e.origin !== location.origin || !e.data || !e.data.mir) return; if (e.data.back) { mirFree(false); mirFollow(); return; } const { t, s, tr, vh } = e.data, before = sig(); ['--uvh', '--usvh'].forEach(n => document.documentElement.style.setProperty(n, vh / 100 + 'px')); lowScreen(vh);
      Object.assign(MV, s.ui || {}); document.documentElement.style.setProperty('--z', MV.z); const zp = $('.zp'); if (zp) zp.textContent = Math.round(MV.z * 100) + '%'; calmSet();
      S.xw = MV.xw || {}; S.ans = s.ans || {}; S.sub = s.sub || {}; S.gm = s.gm || {}; S.joined = !!s.joined; S.seen = { ...(t.reopen || {}) }; S.wipeSeen = t.wipe; S.focusSeen = t.focus; S.m3 = {}; G = t; m3In(t.m3); G.tr = tr; gAt = Date.now(); CD.card = e.data.card || null;
      const p = s.ph; if (!p) { if (ph) phStop(); } else if (!ph || ph.key !== p.key) { phStop(); if (p.ms - p.el > 0 || p.k === 'bonus') { ph = { k: p.k, id: p.id, ms: p.ms, at: Date.now() - p.el, key: p.key }; if (p.k !== 'bonus') phT = setTimeout(phEnd, p.ms - p.el); } }
      if (ph && p && p.bon) bon = { ...p.bon, T: [] };
      const moved = before !== sig(); if (moved) paint(); else fillAll(); gmRefresh();
      if (ph && bon) $$('.gbon .gcd', app).forEach((c, i) => { bonPut(c, bon.pos[i]); c.classList.toggle('down', bon.down && bon.won !== i); c.classList.toggle('won', bon.won === i); const m = $('.gbon .gcap', app); if (m && bon.cap) m.textContent = bon.cap; });
      if (moved) mirFree(false); if (!MV.free && Math.abs(scrollY - MV.sy) > 4 && MV.sy !== mirSy) mirFollow();
      paintStatus();
    });
    window.addEventListener('scroll', () => { if (Date.now() - mirAt > 900 && !MV.free && Math.abs(scrollY - Math.min(MV.sy, document.documentElement.scrollHeight - innerHeight)) > 12) mirFree(true); }, { passive: true });
    window.parent.postMessage('mirror-ready', location.origin);
  }
  let mirSy = -1, mirAt = 0;
  function mirFollow() { mirSy = MV.sy; mirAt = Date.now(); window.scrollTo({ top: MV.sy, behavior: 'smooth' }); }
  function mirFree(on) { if (!!MV.free === on) return; MV.free = on; if (!on) { mirSy = -1; mirAt = Date.now(); } window.parent.postMessage(on ? 'mirror-free' : 'mirror-follows', location.origin); }      // the teacher is looking round: the student's page stays where it is
  // teacher: keeps the frame in its place. It stands outside #app, because a frame that is moved or drawn again would load again
  const mir = { ready: false, last: '', h: 0, vh: 760 }; let mirShape = '', mirBig = false;
  const viewGoal = l => Math.round(l.getBoundingClientRect().top + scrollY - $('.top').offsetHeight - 8);
  function viewTop() { const l = $('.asStudent', app); if (l) { mir.goal = viewGoal(l); mir.at = Date.now(); window.scrollTo({ top: mir.goal, behavior: 'smooth' }); } }      // Student view just under the bar: then it fills the window
  if (ROLE === 'teacher') { window.addEventListener('message', e => { const f = $('#mirror iframe'); if (f && e.source === f.contentWindow && e.origin === location.origin && /^mirror-/.test(e.data)) { if (e.data === 'mirror-ready') { mir.ready = true; mir.last = ''; } mir.free = e.data === 'mirror-free'; mirrorPaint(); paintStatus(); } }); let rzT = 0; window.addEventListener('resize', () => { mirrorPaint(); clearTimeout(rzT); rzT = setTimeout(() => { const l = $('.asStudent', app); if (l && !mirBig && Math.abs(l.getBoundingClientRect().top - $('.top').offsetHeight) < 320) viewTop(); }, 250); }); }
  function mirrorPaint() {
    let m = $('#mirror'); const slot = viewAs && !finishing ? $('#mirslot') : null;
    if (!slot) { if (m) m.remove(); mir.ready = mir.free = false; return; }
    if (!m) { m = document.createElement('div'); m.id = 'mirror'; m.innerHTML = '<iframe title="The student\u2019s screen" tabindex="-1"></iframe>'; mir.ready = false; document.body.appendChild(m); $('iframe', m).src = 'index.html?mirror#r=' + encodeURIComponent(room) + '&k=' + encodeURIComponent(kRoom) + '&mirror=1'; }
    // the shape of the student's screen, as large as this window allows. Without a student (or with an old page that doesn't say) the teacher chooses
    const live = Date.now() - rAt < 9000 && R.ui, u = live ? R.ui : mirShape === 'phone' ? { w: 412, h: 839 } : mirShape === 'computer' ? { w: 1366, h: 700 } : R.ui || { w: 1366, h: 700 };
    const w = Math.max(280, Math.min(2600, u.w)), h = Math.max(300, Math.min(2000, u.h)), phone = Math.min(w, h) < 500, b = phone ? 12 : 8, Z = +document.documentElement.style.getPropertyValue('--z') || 1, f = $('iframe', m);
    const sh = $('.shp:not(.big)', app); if (sh) { sh.hidden = !!live; $$('button', sh).forEach(x => x.classList.toggle('on', (x.dataset.shape === 'phone') === phone)); }
    const red = slot.parentNode, cs = getComputedStyle(red), edge = 2 * (parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth)); if (!phone) red.style.maxWidth = '';
    const wide = red.parentNode.getBoundingClientRect().width - 2 * (parseFloat(getComputedStyle(red.parentNode).paddingLeft) || 0) * Z - edge * Z, box = red.getBoundingClientRect();
    let r = slot.getBoundingClientRect(); const room1 = Math.max(320, innerHeight - $('.top').offsetHeight - (r.top - box.top) - 17 * Z - 20);
    const full = phone ? wide : r.width, fit = Math.min((full - 2 * b) / w, Math.max(.45, (room1 - 2 * b) / h)), k = mirBig ? Math.min((full - 2 * b) / w, fit * 1.5) : fit, W = Math.round(w * k) + 2 * b, Ht = phone ? Math.round(h * k) + 2 * b : Math.max(Math.round(h * k) + 2 * b, Math.floor(room1 * (mirBig ? 1.5 : 1))), tall = Math.round((Ht - 2 * b) / k);
    if (phone) { red.style.maxWidth = Math.max(W / Z, 420) + edge + 'px'; r = slot.getBoundingClientRect(); }
    if (mir.goal !== undefined && Math.abs(viewGoal(red) - mir.goal) > 2 && (Math.abs(scrollY - mir.goal) < 30 || Date.now() - mir.at < 900)) setTimeout(viewTop, 0);      // the lines above it have changed: stay with Student view
    mir.h = Ht / Z; slot.style.height = mir.h + 'px'; m.className = phone ? 'phone' : ''; m.style.cssText = 'left:' + (r.left + scrollX + (r.width - W) / 2) + 'px;top:' + (r.top + scrollY) + 'px;width:' + W + 'px;height:' + Ht + 'px';
    f.style.cssText = 'width:' + w + 'px;height:' + tall + 'px;transform:scale(' + k + ')'; mir.vh = h;
    let fo = $('.fold', m); if (!fo) { fo = document.createElement('div'); fo.className = 'fold'; fo.innerHTML = '<span>The student\u2019s screen ends here</span>'; m.appendChild(fo); } let off = 0; try { off = live ? Math.max(0, (u.sy || 0) - f.contentWindow.scrollY) : 0; } catch (e) { } fo.hidden = (tall - h - off) * k < 40; fo.style.top = (h + off) * k + 'px'; fo.style.display = fo.hidden ? 'none' : '';
    let bk = $('.mback', m); if (!bk) { bk = document.createElement('button'); bk.type = 'button'; bk.className = 'mback'; bk.textContent = 'Back to what the student sees now'; bk.onclick = () => f.contentWindow.postMessage({ mir: 1, back: 1 }, location.origin); m.appendChild(bk); } bk.style.display = mir.free ? '' : 'none'; if (mir.free) fo.style.display = 'none';
    if (mir.ready) { const d = { mir: 1, card: cdFor(cur), vh: mir.vh, t: mine(teacherSnap(), cur), s: R, tr: {} }; Object.keys(T.tr).filter(x => T.tr[x]).forEach(x => { d.tr[x] = UNIT.transcripts[stageById(x).transcriptPart]; }); const j = JSON.stringify(d); if (j !== mir.last) { mir.last = j; f.contentWindow.postMessage(JSON.parse(j), location.origin); } }
  }
  /* an answer given, or a task sent, outside the visible part of the teacher page: a small button at the edge says so. A click goes there; the page never moves by itself */
  let news = null;
  function newsFrom(sid, was, now) {
    const st = stageById(viewId); if (!st || !EXAM.includes(st.type) || viewAs || finishing || PANEL || T.wipe > Date.now() - 6000) return;
    const a = (was.ans || {})[st.id] || {}, b = now.ans[st.id] || {}, x = ((was.ui || {}).xw || {})[st.id] || {}, y = ((now.ui || {}).xw || {})[st.id] || {}, f = Object.keys(b).find(k => b[k] && b[k] !== a[k]) || Object.keys(y).find(k => y[k] && !x[k]);
    if (now.sub[st.id] && !(was.sub || {})[st.id]) news = { id: st.id, sid, sent: 1 }; else if (f) news = { id: st.id, sid, f }; else return; setTimeout(newsPaint, 60);
  }
  function newsAt() {
    const m = $('.tmain'); if (!news || !m || news.id !== viewId || viewAs || finishing) return null;
    if (news.sent) return cur === '*' ? $('.gtab thead', m) : $('[data-foot]', m);
    const f = CSS.escape(news.f); return cur === '*' ? $('.gtab [data-row="' + f + '"]', m) || $('.gtab [data-row="' + CSS.escape(news.f.replace(/[a-z]$/, '')) + '"]', m) : ['[data-xl="' + f + '"]', '[data-bg="' + f + '"]', '[data-ord="' + f + '"]', 'input[data-f="' + f + '"]', '[data-show="' + f + '"]', '[data-f="' + f + '"].sel', '[data-f="' + f + '"]'].map(q => $(q, m)).find(e => e && e.getClientRects().length) || null;
  }
  function newsPaint() {
    let b = $('#news'); const e = newsAt(); if (!e) { if (b) b.remove(); if (news && news.id !== viewId) news = null; return; }
    const r = e.getBoundingClientRect(), top = ($('.top') || $('header')).getBoundingClientRect().bottom, up = r.bottom < top + 8, down = r.top > innerHeight - 24 - (document.body.classList.contains('hasaud') && $('#audbar') ? $('#audbar').offsetHeight : 0);
    if (!up && !down) { news = null; if (b) b.remove(); return; }
    const st = stageById(viewId), n = news.f ? (news.f.match(/^\d+/) || [''])[0] : '', who = many() ? nameOf(news.sid) + ': ' : '', w = news.sent ? 'sent' : (st.type === 'lines' ? 'line ' : 'number ') + n + ' answered', t = (up ? '\u2191 ' : '\u2193 ') + (news.sent || n ? who + (who ? w : w[0].toUpperCase() + w.slice(1)) : who + 'new answer');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'news'; b.className = 'btn'; b.onclick = () => { const x = newsAt(); news = null; b.remove(); if (x) x.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }; document.body.appendChild(b); }
    b.classList.toggle('up', up); if (b.textContent !== t) b.textContent = t;
  }
  if (ROLE === 'teacher') { window.addEventListener('scroll', newsPaint, { passive: true, capture: true }); setInterval(newsPaint, 700); }
  let lastTrSent = 0, rsT = 0;
  if (ROLE === 'teacher') window.addEventListener('pagehide', () => save('RS', RS));
  function receive(m) {
    if (ROLE === 'teacher' && m.type === 's') {
      const sid = m.sid || 'first', was = RS[sid] || blank(), hadSub = JSON.stringify(was.sub), hadGm = JSON.stringify(was.gm || {}), hadName = nameOf(sid), listed = roster().length;
      const gap = !AT[sid] || Date.now() - AT[sid] > 5000;
      if (m.old && !RS[sid] && RS.first && JSON.stringify(RS.first.ans) === JSON.stringify(m.ans || {})) { T.P[sid] = T.P.first || P0(); delete RS.first; delete T.P.first; if (cur === 'first') { cur = T.cur = sid; } }      // the one student of a room from before there were numbers
      const now = RS[sid] = { pk: m.pk || null, name: String(m.name || '').slice(0, 24), sid, ver: m.ver, hid: !!m.hid, ph: m.ph || null, ui: m.ui || was.ui, ans: m.ans || {}, sub: m.sub || {}, gm: m.gm || {}, joined: m.joined, view: m.view, vid: m.vid, tr: m.tr || [], at: Date.now() };
      AT[sid] = Date.now(); delete T.gone[sid]; if (!T.order.includes(sid)) T.order.push(sid); numFor(sid); settle(); clearTimeout(rsT); rsT = setTimeout(() => save('RS', RS), 300);
      if (sid === cur || cur === '*') newsFrom(sid, was, now); if (m3In(m.m3)) { save('T', T); push(120); }
      // transcripts travel only when switched on, and are re-sent if the student lost them
      const missing = Object.keys(T.tr).filter(k => T.tr[k] && !now.tr.includes(k));
      if (missing.length && Date.now() - lastTrSent > 3000) { lastTrSent = Date.now(); const tr = {}; missing.forEach(k => tr[k] = UNIT.transcripts[stageById(k).transcriptPart]); sendMsg({ type: 'tr', tr }); }
      const gmMoved = hadGm !== JSON.stringify(now.gm), gmNews = gmMoved && as(sid, gmRecord);
      if (gmMoved || gap) push(0);      // the verdict goes back at once; a student who comes back gets the present task at once
      if (hadSub !== JSON.stringify(now.sub) || gmNews || listed !== roster().length || hadName !== nameOf(sid)) { push(); paint(); } else fillAll();
      paintStatus();
    }
    if (ROLE === 'teacher' && m.type === 'c') {
      const news = !boardOn(); boardAt = Date.now(); if (news) { push(0); paintStatus(); } barFill();
      if (m.cmd === 'go' && m.id !== cmdAt) { cmdAt = m.id; boardGo(m.d > 0 ? 1 : -1); }
      if (m.cmd === 'm3' && m3In(m.m3, true)) { save('T', T); push(120); fillAll(); }
    }
    if (BOARD && m.type === 'b') { boardIn(m); return; }
    if (ROLE === 'student' && m.type === 'tr') { Object.assign(G.tr, m.tr); paint(); }
    if (ROLE === 'student' && m.type === 't') {
if (m.ver && VER && m.ver > VER) {      // older files: load the new ones, up to three times, twenty seconds apart
        let u = {}; try { u = JSON.parse(sessionStorage.getItem('gcu:upd')) || {}; } catch (e) { } if (u.v !== m.ver) u = { v: m.ver, n: 0, at: 0 };
        if (u.n < 3 && Date.now() - u.at > 20000) { let kept = false; try { sessionStorage.setItem('gcu:upd', JSON.stringify({ v: m.ver, n: u.n + 1, at: Date.now() })); kept = true; } catch (e) { } if (kept) { location.replace(location.pathname + '?u=' + m.ver + '-' + (u.n + 1) + location.hash); return; } }
      }
      const before = sig();
      const tr = G.tr; G = mine(m, S.sid); m3In(G.m3); cdIn(G.cd); G.tr = {}; (m.trOn || []).forEach(k => { if (tr[k]) G.tr[k] = tr[k]; });
      const back = Date.now() - gAt > 5000; gAt = Date.now(); if (back) push(0);
      let wiped = false;
      if (G.wipe && G.wipe !== S.wipeSeen) { S.wipeSeen = G.wipe; S.xw = {}; S.ans = {}; S.sub = {}; S.seen = {}; S.gm = {}; S.m3 = {}; m3In(G.m3); save('S', S); wiped = true; const ap = $('#app'); if (ap) ap.innerHTML = ''; push(); }
      // "Resume task" on the teacher's side unlocks a submitted task
      for (const [id, n] of Object.entries(G.reopen || {})) if ((S.seen[id] || 0) < n) { S.seen[id] = n; S.sub[id] = false; save('S', S); push(); }
      if (G.focus && G.focus !== S.focusSeen) { S.focusSeen = G.focus; save('S', S); flash(); }
      if (wiped || before !== sig()) paint(); else fillAll();
      paintStatus();
    }
  }
  function boardIn(m) {
    const before = sig() + JSON.stringify(BSH), t = m.t; if (t.wipe && t.wipe !== B.wipe) { B.ans = {}; B.wipe = t.wipe; save('B', B); }
    if (t.wipe !== (G.wipe || 0)) S.m3 = {}; G = t; m3In(t.m3); G.tr = m.tr || {}; G.video = { ...t.video, own: true, free: false }; gAt = Date.now(); BSH.sid = !!m.s; BSH.key = m.key; S.ans = m.s ? m.s.ans : B.ans; S.sub = m.s ? m.s.sub : {};
    if (before !== sig() + JSON.stringify(BSH)) paint(); else fillAll(); paintStatus();
  }
  const sig = () => ROLE === 'student'
    ? JSON.stringify([G.stage, G.ended, G.keys, G.marks, Object.keys(G.tr), G.ww, S.joined, S.sub, Object.keys(G.rules || {}), (G.video || {}).free, (G.video || {}).part, (G.video || {}).own])
    : '';

  /* ---------- moving pictures: each one is drawn live on a canvas, frame by frame ---------- */
  const TAU = Math.PI * 2;
  function artBg(c, w, h, a, b) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); c.globalCompositeOperation = 'source-over'; c.fillStyle = g; c.fillRect(0, 0, w, h); }
  function artStars(c, w, h, t, nn) { for (let i = 0; i < nn; i++) { const x = (i * 97.13 % 1) * w, y = (i * 53.71 % 1) * h, tw = .35 + .65 * Math.abs(Math.sin(t * (.6 + i % 5 * .23) + i)); c.fillStyle = 'rgba(255,255,255,' + (.55 * tw).toFixed(3) + ')'; c.beginPath(); c.arc(x, y, .5 + (i % 3) * .45, 0, TAU); c.fill(); } }
  const ANIM = {
    // a closed string: waves run round the loop and meet themselves again; the number of waves changes every few seconds
    loop(c, w, h, t) {
      artBg(c, w, h, '#0A0E2A', '#24124F'); artStars(c, w, h, t, 46);
      const cx = w / 2, cy = h / 2, R = Math.min(w * .3, h * .36), tilt = .6 + .12 * Math.sin(t * .31), rot = t * .16;
      const per = 7, ph = t % per, nW = 3 + Math.floor(t / per) % 4, blend = Math.min(1, ph / 1.1) * Math.min(1, (per - ph) / 1.1), A = R * .2 * (.25 + .75 * blend);
      c.save(); c.translate(cx, cy); c.rotate(.22 * Math.sin(t * .21));
      c.setLineDash([3, 6]); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, 0, R, R * tilt, 0, 0, TAU); c.stroke(); c.setLineDash([]);
      const P = [], M = 240;
      for (let i = 0; i <= M; i++) { const th = i / M * TAU, r = R + A * Math.sin(nW * th - t * 3.4) + A * .3 * Math.sin((nW + 2) * th + t * 4.3), z = A * Math.cos(nW * th - t * 3.4); P.push([r * Math.cos(th + rot), r * Math.sin(th + rot) * tilt - z * .45]); }
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
      for (const [lw, al] of [[16, .05], [9, .12], [4.5, .45], [1.8, 1]]) for (let i = 0; i < M; i += 4) {
        c.strokeStyle = 'hsla(' + ((190 + 130 * Math.sin(i / M * TAU + t * .7)) | 0) + ',96%,' + (lw < 2 ? 82 : 62) + '%,' + al + ')'; c.lineWidth = lw;
        c.beginPath(); c.moveTo(P[i][0], P[i][1]); for (let j = 1; j <= 4; j++) c.lineTo(P[i + j][0], P[i + j][1]); c.stroke();
      }
      for (let k = 0; k < nW; k++) {     // sparks riding the crests
        const th = (t * 3.4 + Math.PI / 2 + TAU * k) / nW, i = (((Math.round(th / TAU * M) % M) + M) % M), g = c.createRadialGradient(P[i][0], P[i][1], 0, P[i][0], P[i][1], 11);
        g.addColorStop(0, 'rgba(255,236,170,.95)'); g.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = g; c.beginPath(); c.arc(P[i][0], P[i][1], 11, 0, TAU); c.fill();
      }
      c.restore(); c.globalCompositeOperation = 'source-over';
    },
    // two plates in empty space: outside, waves of every length; between the plates only the waves that fit
    casimir(c, w, h, t) {
      artBg(c, w, h, '#051423', '#0E2B4A'); artStars(c, w, h, t, 24);
      const sq = 4 * Math.sin(t * .9), a = w * .4 + sq, b = w * .6 - sq, top = h * .1, bot = h * .9;
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      const wave = (x0, x1, y, lam, amp, phase, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let x = x0; x <= x1; x += 2) { const yy = y + amp * Math.sin((x - x0) / lam * TAU + phase); x === x0 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke(); };
      for (let k = 0; k < 8; k++) {      // restless waves outside, all sizes
        const y = top + (bot - top) * (k + .5) / 8, lam = 14 + (k * 37 % 11) * 6, sp = 1.5 + (k % 4) * .9, col = 'hsla(' + (18 + k * 9) + ',95%,62%,';
        wave(0, a - 12, y, lam, 6, -t * sp, col + '.25)', 5); wave(0, a - 12, y, lam, 6, -t * sp, col + '.9)', 1.6);
        wave(b + 12, w, y, lam * 1.13, 6, t * sp + k, col + '.25)', 5); wave(b + 12, w, y, lam * 1.13, 6, t * sp + k, col + '.9)', 1.6);
      }
      for (let m = 1; m <= 3; m++) {     // standing waves that fit exactly between the plates
        const y = top + (bot - top) * (m - .5) / 3, osc = Math.cos(t * (1.6 + m * .7));
        for (const s of [1, -1]) { c.strokeStyle = 'rgba(90,230,255,' + (s > 0 ? .95 : .25) + ')'; c.lineWidth = s > 0 ? 2.2 : 1.2; c.beginPath(); for (let x = a + 6; x <= b - 6; x += 2) { const yy = y + s * 13 * osc * Math.sin((x - a - 6) / (b - a - 12) * Math.PI * m); x === a + 6 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke(); }
      }
      c.globalCompositeOperation = 'source-over';
      for (const x of [a - 5, b - 5]) {   // the plates
        const g = c.createLinearGradient(x, 0, x + 10, 0); g.addColorStop(0, '#8E9BAB'); g.addColorStop(.45, '#F4F7FA'); g.addColorStop(1, '#6F7C8C');
        c.shadowColor = 'rgba(140,220,255,.7)'; c.shadowBlur = 14; c.fillStyle = g; c.beginPath(); c.roundRect(x, top, 10, bot - top, 4); c.fill(); c.shadowBlur = 0;
      }
      const pulse = .45 + .55 * Math.abs(Math.sin(t * .9)), ar = (x, dir) => { c.strokeStyle = 'rgba(255,214,102,' + pulse + ')'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - dir * 26, h / 2); c.lineTo(x, h / 2); c.moveTo(x - dir * 9, h / 2 - 7); c.lineTo(x, h / 2); c.lineTo(x - dir * 9, h / 2 + 7); c.stroke(); };
      ar(a - 14, 1); ar(b + 14, -1);
    },
    // one sum settles (halves filling a bar), the other runs away (a staircase climbing out of the picture)
    series(c, w, h, t) {
      artBg(c, w, h, '#1B1038', '#0E2A47');
      const per = 9, ph = t % per, fade = Math.min(1, (per - ph) / .8), ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
      c.globalAlpha = fade;
      const x0 = w * .05, L = w * .43, y = h * .36, bh = Math.max(26, h * .24), cols = ['#19C3B1', '#39D98A', '#B5E655', '#FFD84D', '#FFA64D', '#FF7A6B', '#F564A9'];
      c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.roundRect(x0, y, L, bh, 7); c.fill();
      let x = x0; const lab = ['½', '¼', '⅛'];
      for (let k = 0; k < 7; k++) {
        const full = L / Math.pow(2, k + 1), g = ease((ph - .4 - k * .75) / .6), ww = full * g;
        if (ww > .2) { c.fillStyle = cols[k]; c.shadowColor = cols[k]; c.shadowBlur = 10; c.beginPath(); c.roundRect(x, y, Math.max(1, ww - 1.5), bh, k ? 3 : [7, 3, 3, 7]); c.fill(); c.shadowBlur = 0;
          if (k < 3 && g > .7) { c.fillStyle = '#10243A'; c.font = '800 ' + (k ? 15 : 18) + 'px Montserrat,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab[k], x + full / 2, y + bh / 2 + 1); } }
        x += full;
      }
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x0 + L + 3, y - 12); c.lineTo(x0 + L + 3, y + bh + 12); c.stroke(); c.setLineDash([]);
      const sx = w * .56, cw = (w * .4) / 8, u = h * .135, base = h * .92;   // the staircase
      for (let j = 1; j <= 8; j++) {
        const g = ease((ph - .4 - (j - 1) * .7) / .55); if (g <= 0) continue;
        for (let b = 0; b < j; b++) { const yy = base - (b + 1) * u * g; if (yy + u < -4) break; c.fillStyle = 'hsl(' + (348 - j * 12 + b * 5) + ',88%,' + (62 - b * 2) + '%)'; c.beginPath(); c.roundRect(sx + (j - 1) * cw + 1, yy + 1, cw - 2, u * g - 2, 3); c.fill(); }
      }
      const up = .4 + .6 * Math.abs(Math.sin(t * 2)); c.strokeStyle = 'rgba(255,255,255,' + up + ')'; c.lineWidth = 2.5; c.beginPath(); const ax = sx + 7.5 * cw; c.moveTo(ax, h * .2); c.lineTo(ax, h * .05); c.moveTo(ax - 6, h * .11); c.lineTo(ax, h * .05); c.lineTo(ax + 6, h * .11); if (ph > 6) c.stroke();
      c.globalAlpha = 1;
    }
  };
  // a space telescope that unfolds: five thin layers spread out below, eighteen gold mirrors swing into place above
  const HEX = []; for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2 && (q || r)) HEX.push([q, r]);
  const ez = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function webbScene(c, w, h, t, cx, cy, S, per) {
    artBg(c, w, h, '#050817', '#1A0F33'); c.globalCompositeOperation = 'lighter';
    [[.78, .3, .55, '255,120,70', .3], [.55, .85, .6, '60,120,220', .26], [.95, .75, .45, '230,70,130', .22], [.2, .2, .5, '40,150,170', .16], [.68, .55, .3, '255,200,120', .18]].forEach(([x, y, r, col, al], i) => {
      const X = w * (x + .02 * Math.sin(t * .09 + i)), Y = h * (y + .03 * Math.cos(t * .07 + i * 2)), Q = Math.max(w, h) * r, g = c.createRadialGradient(X, Y, 0, X, Y, Q);
      g.addColorStop(0, 'rgba(' + col + ',' + al + ')'); g.addColorStop(.45, 'rgba(' + col + ',' + al * .3 + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    c.globalCompositeOperation = 'source-over'; artStars(c, w, h, t, w > 600 ? 150 : 60);
    for (let i = 0; i < 5; i++) { const x = (.13 + i * .213) % 1 * w, y = (.21 + i * .377) % 1 * h, L = S * (.18 + .07 * Math.sin(t * .8 + i)); c.strokeStyle = 'rgba(255,240,215,.55)'; c.lineWidth = 1; c.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + Math.PI / 6; c.moveTo(x - L * Math.cos(a), y - L * Math.sin(a)); c.lineTo(x + L * Math.cos(a), y + L * Math.sin(a)); } c.stroke(); }
    const ph = per ? t % per : 99, shut = per ? ez((ph - per + 1.6) / 1.4) : 0, open = (a, d) => ez((ph - a) / d) * (1 - shut);
    c.save(); c.translate(cx, cy + S * .06 * Math.sin(t * .5)); c.rotate(-.07 + .025 * Math.sin(t * .33));
    // the sunshield, seen from slightly above: long pointed layers, one under the other
    const LW = S * 4.1, base = S * 2.35;
    for (let i = 4; i >= 0; i--) {
      const o = open(1 + i * .45, 1.8), W = LW * (.16 + .84 * o) * (1 + i * .035), H = S * (.18 + .5 * o), y = base + i * S * .2 * (.25 + .75 * o), g = c.createLinearGradient(-W, y, W, y);
      const v = i * 9; g.addColorStop(0, 'rgb(' + (150 - v) + ',' + (105 - v) + ',' + (170 - v) + ')'); g.addColorStop(.3 + .12 * Math.sin(t * .6 + i), 'rgb(' + (252 - v) + ',' + (215 - v) + ',' + (225 - v) + ')'); g.addColorStop(.62, 'rgb(' + (205 - v) + ',' + (150 - v) + ',' + (185 - v) + ')'); g.addColorStop(1, 'rgb(' + (110 - v) + ',' + (80 - v) + ',' + (150 - v) + ')');
      c.fillStyle = g; c.shadowColor = 'rgba(0,0,10,.55)'; c.shadowBlur = S * .25; c.beginPath(); c.moveTo(-W, y); c.quadraticCurveTo(-W * .45, y - H * .9, -W * .22, y - H); c.lineTo(W * .22, y - H); c.quadraticCurveTo(W * .45, y - H * .9, W, y); c.quadraticCurveTo(W * .4, y + H * .55, W * .2, y + H * .62); c.lineTo(-W * .2, y + H * .62); c.quadraticCurveTo(-W * .4, y + H * .55, -W, y); c.fill(); c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,245,250,.5)'; c.lineWidth = Math.max(.7, S * .018); c.stroke();
    }
    // the tower and the mirror
    c.fillStyle = '#20243A'; c.beginPath(); c.moveTo(-S * .5, base - S * .35); c.lineTo(-S * .28, S * 1.2); c.lineTo(S * .28, S * 1.2); c.lineTo(S * .5, base - S * .35); c.fill();
    const a = S * .56, wing = open(4.6, 1.8), dx = a * 1.5, dy = a * Math.sqrt(3);
    const hex = (x, y, r, sx) => { c.beginPath(); for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3; c[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(an) * sx, y + r * Math.sin(an)); } c.closePath(); };
    HEX.forEach(([q, r], i) => {
      const side = Math.abs(q) === 2, sx = side ? .12 + .88 * wing : 1, x0 = Math.sign(q) * dx * 1.5, x = side ? x0 + (q * dx - x0) * sx : q * dx, y = (r + q / 2) * dy;
      const li = .5 + .5 * Math.sin(t * .9 - x / S * .9 - y / S * .6), g = c.createLinearGradient(x - a, y - a, x + a, y + a);
      g.addColorStop(0, 'hsl(' + (44 + li * 6) + ',95%,' + (58 + li * 24) + '%)'); g.addColorStop(.5, 'hsl(38,88%,' + (44 + li * 12) + '%)'); g.addColorStop(1, 'hsl(28,82%,' + (28 + li * 10) + '%)');
      c.fillStyle = '#2A1606'; hex(x, y, a, sx); c.fill(); c.fillStyle = g; hex(x, y, a * .945, sx); c.fill(); c.strokeStyle = 'rgba(255,240,190,' + (.25 + li * .5) + ')'; c.lineWidth = Math.max(.6, S * .02); c.stroke();
    });
    c.fillStyle = '#11131F'; hex(0, 0, a * .9, 1); c.fill(); c.fillStyle = '#2C3150'; c.beginPath(); c.arc(0, 0, a * .4, 0, TAU); c.fill();
    const arm = open(3.4, 1.6), tip = [S * .15, -S * .35 * arm]; c.strokeStyle = 'rgba(190,200,225,.85)'; c.lineWidth = Math.max(1, S * .045); c.lineCap = 'round';
    if (arm > .05) { c.beginPath(); [[-1.5 * S, 1.75 * S], [1.5 * S, 1.75 * S], [0, -2.35 * S]].forEach(([x, y]) => { c.moveTo(x, y); c.lineTo(tip[0] + (x - tip[0]) * (1 - arm), tip[1] + (y - tip[1]) * (1 - arm)); }); c.stroke(); c.fillStyle = '#F3C65B'; hex(tip[0], tip[1], a * .3 * arm, 1); c.fill(); }
    c.restore();
  }
  ANIM.webb = (c, w, h, t) => webbScene(c, w, h, t, w * .5, h * .4, Math.min(w / 9.4, h / 6.2), 11);
  ANIM.webbcover = (c, w, h, t) => w < h ? webbScene(c, w, h, t, w * .5, h * .27, Math.min(w / 9.2, h / 11), 0) : webbScene(c, w, h, t, w * .68, h * .37, Math.min(w / 14, h / 6.6), 0);
  // light runs along a chain; the middle link breaks, everything stops, then the light finds another way round
  ANIM.planb = (c, w, h, t) => {
    artBg(c, w, h, '#10193F', '#3B1650'); const per = 9, ph = t % per, broken = ph > 2.4 && ph < 8.4, via = ez((ph - 3.9) / 1.1) * (1 - ez((ph - 8.2) / .6)), y = h * .62, X = i => w * (.1 + i * .2), R = Math.min(w * .062, h * .1);
    c.globalCompositeOperation = 'lighter'; [[.25, .3, '80,200,255'], [.8, .75, '255,90,150']].forEach(([x, yy, col], i) => { const g = c.createRadialGradient(w * x, h * yy, 0, w * x, h * yy, w * .5); g.addColorStop(0, 'rgba(' + col + ',' + (.17 + .04 * Math.sin(t + i)) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    c.lineCap = 'round'; const top = h * .2, arc = u => { const v = 1 - u; return [v * v * v * X(1) + 3 * v * v * u * X(1.25) + 3 * v * u * u * X(2.75) + u * u * u * X(3), v * v * v * y + 3 * v * v * u * top * .55 + 3 * v * u * u * top * .55 + u * u * u * y]; };
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(0), y); c.lineTo(X(4), y); c.stroke();
    if (via > 0) { for (const [lw, al] of [[14, .12], [5, .9]]) { c.strokeStyle = 'rgba(110,255,190,' + al * via + ')'; c.lineWidth = lw; c.beginPath(); for (let k = 0; k <= 40 * via; k++) { const p = arc(k / 40); c[k ? 'lineTo' : 'moveTo'](p[0], p[1]); } c.stroke(); } }
    const path = u => { const s = u * 4; if (via > .98 && s > 1 && s < 3) return arc((s - 1) / 2); return [w * (.1 + u * .8), y]; };
    for (let k = 0; k < 14; k++) { const u = (t * .16 + k / 14) % 1, lim = broken && via < .98 ? .47 : 1; if (u > lim) continue; const p = path(u), g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 13); g.addColorStop(0, 'rgba(255,240,170,1)'); g.addColorStop(.35, 'rgba(255,190,80,.6)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], 13, 0, TAU); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 5; i++) {
      const bad = i === 2 && broken, lit = !broken || i < 2 || via > .98 && i !== 2, sh = bad && ph < 3.4 ? 3 * Math.sin(t * 50) : 0, x = X(i) + sh, g = c.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R);
      const [a, b] = bad ? ['#FF9AA5', '#B3123B'] : lit ? ['#BFF6FF', '#1786C9'] : ['#8E93B8', '#3A3F66']; g.addColorStop(0, a); g.addColorStop(1, b); c.shadowColor = bad ? 'rgba(255,60,100,.9)' : lit ? 'rgba(90,210,255,.8)' : 'transparent'; c.shadowBlur = 18; c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.shadowBlur = 0;
      if (bad) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, R * .16); const q = R * .36; c.beginPath(); c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q); c.stroke(); }
    }
  };

  const drift = (i, t, sp, span) => (((i * 0.6180339 % 1) * span + t * sp) % span + span) % span;
  // devices can ask pages to keep still; the player may switch the movement of the games back on
  const CALM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const moveOn = () => MIRROR ? MV.mov : !CALM.matches || localStorage.getItem('gcu:move') === '1';
  const calmSet = () => document.documentElement.classList.toggle('calm', !moveOn());
  calmSet();
  // W: how the round stands, so that the picture can grow with it (a lamp, a star, a balloon, a lit window for each right answer)
  let W = { id: '', n: 12, ok: 0, at: 0, q: 0, pts: 100, ph: '', phAt: 0, ms: 1, still: Infinity };
  function worldSet(id, D, s, grow) {
    const ok = grow || W.id !== id ? D.got : W.ok, was = W;
    W = { id, n: D.N, ok, was: was.id === id ? was.ok : ok, at: was.id === id && was.ok !== ok ? Date.now() : was.id === id ? was.at : 0, q: s.ack || s.log.length, pts: D.pts === undefined ? 100 : D.pts, ph: ph ? ph.k : '', phAt: ph ? ph.at : 0, ms: ph ? ph.ms : 1, still: was.still };
  }
  const ago = t0 => moveOn() ? (Date.now() - t0) / 1000 : 1e3, clamp01 = x => Math.max(0, Math.min(1, x)), eased = x => 1 - Math.pow(1 - clamp01(x), 3);
  const grown = i => i < W.was ? 1 : i < W.ok ? eased((ago(W.at) - .25 - (W.ph === 'end' ? (i - W.was) * .08 : 0)) / .9) : 0;
  const glow = (c, x, y, r, rgb, al) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + al + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const slot = (i, n, w) => w < 620 ? w * (.07 + .86 * (i + .5) / n) : w * (.2 + .6 * (i + .5) / n);
  const layer = {};      // still parts of a picture are drawn once and kept
  const kept = (key, w, h, draw) => { const k = key + Math.round(w) + 'x' + Math.round(h); if (layer[key] && layer[key].k === k) return layer[key].cv; const cv = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d); const c = cv.getContext('2d'); c.scale(d, d); draw(c); layer[key] = { k, cv }; return cv; };

  /* The lamps of the library: hanging brass lamps made in 3D (tools/lamps-library.py), the twins of the two table lamps in the picture. One lamp for each question, lit by a right answer.
     looks/lamps-library.webp: left unlit, right lit, 220 px each; the shade is 206 px wide, its chain repeats every 33 px. The lamps hang in the free strip above the question, never behind words. */
  let lampImg = null; const lampAt = { k: '', top: 0, from: 0, t: 0 };
  function lampRoom(c, w, h) {
    const k = Math.round(w) + 'x' + Math.round(h), cv = c.canvas, gm = cv.parentElement, q = gm && !gm.classList.contains('ph') ? gm.querySelector('.gq .gdef,.gband,.gmatch') : null, now = Date.now();
    if (q && (lampAt.k !== k || now - lampAt.t > 300)) {
      const r = cv.getBoundingClientRect(), f = h / (r.height || 1), low = [...gm.querySelectorAll('.gmh,.gmi')].reduce((m, e) => { const b = e.getBoundingClientRect(); return b.height > 4 ? Math.max(m, b.bottom) : m; }, r.top);
      Object.assign(lampAt, { k, t: now, top: (q.getBoundingClientRect().top - r.top) * f, from: (low - r.top) * f });
    }
    return lampAt.k === k && lampAt.top ? lampAt : { top: h * .3, from: h * .07 };
  }
  ANIM.fxlibrary = (c, w, h, t) => {      // golden dust in the lamp light; a lamp lights up for every right answer
    c.clearRect(0, 0, w, h); const wide = w >= 620;
    if (!lampImg) { lampImg = new Image(); lampImg.src = 'looks/lamps-library.webp'; }
    const im = lampImg, room = lampRoom(c, w, h), sp = w * (wide ? .6 : .86) / W.n, free = room.top - room.from - (wide ? 14 : 6), two = free > sp * 1.5;
    if (im.complete && im.naturalWidth) for (let pass = 0; pass < 2; pass++) for (let i = 0; i < W.n; i++) {
      const near = i % 2; if (near !== pass) continue;      // every second lamp hangs further back: smaller, higher and drawn first
      const s = two ? Math.min(104, sp * (near ? 1.32 : 1.08)) : Math.min(sp * .9, Math.max(16, free * 1.2)), z = s / 206, tall = 146 * z, slack = Math.max(0, free - tall);
      const x = slot(i, W.n, w), y = room.top - (wide ? 14 : 6) - tall - (two ? slack * (near ? .3 * Math.abs(Math.sin(i * 1.9 + .4)) : .52 + .4 * Math.abs(Math.sin(i * 2.3 + 1))) : slack * .3 * (near ? 0 : 1)), g = grown(i), fl = .96 + .04 * Math.sin(t * 5 + i * 3);
      c.save(); c.translate(x, 0); c.rotate(Math.sin(t * .55 + i * 1.7) * .006); c.imageSmoothingQuality = 'high';
      const lamp = off => { c.drawImage(im, off, 189, 220, 171, -110 * z, y - z, 220 * z, 171 * z); for (let u = y; u > -33 * z; u -= 33 * z) c.drawImage(im, off + 85, 157, 50, 33, -25 * z, u - 33 * z, 50 * z, 33 * z + .4); };
      c.globalAlpha = 1; lamp(0);
      if (g) {
        c.globalAlpha = g; lamp(220); c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
        const by = y + 128 * z, up = i >= W.was ? Math.sin(Math.PI * clamp01(ago(W.at) / 1.4)) : 0;
        glow(c, 0, by, s * (.95 + .9 * up) * fl, '255,176,84', .42 * g); glow(c, 0, by, s * .3 * fl, '255,226,170', .7 * g);
        c.globalCompositeOperation = 'source-over';
      }
      c.restore();
    }
    c.globalCompositeOperation = 'lighter';
    const m = W.ph && W.ph !== 'lock' && W.ph !== 'bonus' ? 60 : 34;
    for (let i = 0; i < m; i++) { const x = (i * 0.37 % 1) * w + 18 * Math.sin(t * .4 + i), y = h - drift(i, t, 9 + i % 5 * 4, h + 20), r = 1 + (i % 4) * .7; glow(c, x, y, r * 4, '255,214,130', .25 + .5 * Math.abs(Math.sin(t * .8 + i * 1.7))); }
    c.globalCompositeOperation = 'source-over';
  };
  ANIM.fxnight = (c, w, h, t) => {        // twinkling stars; every right answer adds a star to a constellation of your own
    c.clearRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) { const x = (i * 0.731 % 1) * w, y = (i * 0.419 % 1) * h * .7, al = .15 + .75 * Math.pow(Math.abs(Math.sin(t * (.5 + i % 7 * .17) + i)), 3); c.fillStyle = 'rgba(255,255,255,' + al + ')'; c.beginPath(); c.arc(x, y, .7 + (i % 3) * .5, 0, TAU); c.fill(); }
    const P = i => [slot(i, W.n, w), h * (.3 - .17 * Math.sin(i * 1.05 + .4) + .07 * Math.sin(i * 2.7))];
    for (let i = 0; i < W.ok; i++) { const g = grown(i), [x, y] = P(i); if (i) { const [a, b] = P(i - 1); c.strokeStyle = 'rgba(160,215,255,' + .6 * g + ')'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a, b); c.lineTo(a + (x - a) * g, b + (y - b) * g); c.stroke(); } }
    for (let i = 0; i < W.n; i++) { const g = grown(i), [x, y] = P(i); if (!g) { c.fillStyle = 'rgba(180,200,255,.28)'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); continue; } const pu = i >= W.was ? 1 + 1.6 * Math.sin(Math.PI * clamp01(ago(W.at) / 1.4)) : 1; glow(c, x, y, 17 * pu, '255,226,150', .7 * g); c.fillStyle = '#fff'; c.beginPath(); for (let k = 0; k < 8; k++) { const R = (k % 2 ? 2 : 7) * g * (.9 + .1 * Math.sin(t * 3 + i)) * Math.min(1.4, pu), a = k * Math.PI / 4; c.lineTo(x + R * Math.sin(a), y - R * Math.cos(a)); } c.fill(); }
    const busy = W.ph === 'open' || W.ph === 'end', per = busy ? 1.1 : W.ph === 'between' ? 2.2 : 8;
    for (let m = 0; m < (busy ? 3 : 1); m++) { const u = t + m * .43, pf = u % per, k = Math.floor(u / per) + m * 5; if (pf < 1.1) { const p = pf / 1.1, x0 = w * (.1 + (k * .37 % 1) * .6), y0 = h * (.06 + (k * .61 % 1) * .3), x = x0 + p * w * .28, y = y0 + p * h * .16, g = c.createLinearGradient(x - 70, y - 40, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,' + (1 - p) + ')'); c.strokeStyle = g; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 70, y - 40); c.lineTo(x, y); c.stroke(); } }
    c.globalCompositeOperation = 'source-over';
  };
  const BAL = ['#E5486D', '#5B4BDB', '#F2A93B', '#1FA7A0', '#FF7A5C', '#2E86E6'];
  ANIM.fxdaylight = (c, w, h, t) => {     // the sun breathes, light seeds drift; every right answer sends a paper balloon up
    c.clearRect(0, 0, w, h);
    glow(c, w * .08, h * .56, h * (.5 + .05 * Math.sin(t * .7)), '255,236,160', .5);
    for (let i = 0; i < W.ok; i++) {
      const g = grown(i), wide = w >= 620, x = slot(i, W.n, w) + 6 * Math.sin(t * .5 + i * 1.7), y = h * (1.1 - g * (1.1 - (.13 + .19 * Math.abs(Math.sin(i * 1.9 + 1))))) + 5 * Math.sin(t * .8 + i), r = Math.min(wide ? 26 : 13, w / W.n * .46), col = BAL[i % 6];
      c.save(); c.translate(x, y); c.fillStyle = 'rgba(20,40,80,.16)'; c.beginPath(); c.arc(4, 5, r, 0, TAU); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, Math.PI * .85, Math.PI * .15); c.lineTo(r * .28, r * 1.25); c.lineTo(-r * .28, r * 1.25); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(0, r * .05, r * .42, r * 1.05, 0, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(0, r * .05, r * .16, r * 1.02, 0, 0, TAU); c.fill();
      c.strokeStyle = '#7A5230'; c.lineWidth = 1; c.beginPath(); c.moveTo(-r * .24, r * 1.25); c.lineTo(-r * .18, r * 1.6); c.moveTo(r * .24, r * 1.25); c.lineTo(r * .18, r * 1.6); c.stroke(); c.fillStyle = '#A9713F'; c.fillRect(-r * .22, r * 1.6, r * .44, r * .32); c.restore();
    }
    for (let i = 0; i < 16; i++) { const x = drift(i, t, 12 + i % 4 * 6, w + 40) - 20, y = (i * 0.29 % 1) * h + 14 * Math.sin(t * .6 + i * 2), r = 2 + i % 3; c.fillStyle = 'rgba(255,255,255,' + (.45 + .3 * Math.sin(t + i)) + ')'; c.beginPath(); c.ellipse(x, y, r * 1.6, r * .7, t * .5 + i, 0, TAU); c.fill(); }
  };
  // the television studio: our own stage in midnight violet and gold, with sweeping lights and a frame of running bulbs
  // everything that moves here stands still while the player thinks or reads (W.still: from when), and runs only in between (Sándor, 31 Dec 2026). It slows down and starts again softly
  const RUN = { t: 0, v: 3, step: 0, sweep: 0, turn: 0 };
  ANIM.fxstudio = (c, w, h, t) => {
    const hot = W.ph && W.ph !== 'lock' && W.ph !== 'bonus', dim = W.ph === 'lock', cx = w / 2, cy = h * .46;
    if (moveOn()) { const dt = Math.max(0, Math.min(.1, t - RUN.t)); RUN.t = t; RUN.v += ((Date.now() >= W.still ? 0 : W.fast ? 13 : hot || dim ? 9 : 3) - RUN.v) * Math.min(1, dt * 7); if (RUN.v < .05) RUN.v = 0; RUN.step += RUN.v * dt; RUN.sweep += RUN.v * .19 * dt; RUN.turn += RUN.v * .018 * dt; }
    c.drawImage(kept('studio', w, h, k => {
      const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#150833'); g.addColorStop(.6, '#43106B'); g.addColorStop(1, '#1A0A38'); k.fillStyle = g; k.fillRect(0, 0, w, h);
      const f = k.createRadialGradient(cx, h * 1.02, 10, cx, h * 1.02, w * .7); f.addColorStop(0, '#FF9A5C'); f.addColorStop(.35, '#A32C86'); f.addColorStop(1, 'rgba(40,10,80,0)'); k.fillStyle = f; k.beginPath(); k.ellipse(cx, h * 1.02, w * .75, h * .2, 0, 0, TAU); k.fill();
      const cw = Math.max(16, w * .035); [[0, 1], [w, -1]].forEach(([x, s]) => { for (let i = 0; i < 4; i++) { const a = x + s * i * cw * .8, tp = h * (.1 + i * .11), q = k.createLinearGradient(a, 0, a + s * cw, 0); q.addColorStop(0, '#FFD873'); q.addColorStop(.5, '#B87416'); q.addColorStop(1, '#5B2A66'); k.fillStyle = q; k.globalAlpha = .75 - i * .13; k.fillRect(Math.min(a, a + s * cw * .7), tp, cw * .7, h - tp); } }); k.globalAlpha = 1;
      const n = Math.max(6, Math.round(w / 110)), sw = w / n; for (let i = 0; i < n; i++) { const x = (i + .5) * sw, q = k.createLinearGradient(x - sw / 2, 0, x + sw / 2, 0); q.addColorStop(0, '#6E0F33'); q.addColorStop(.5, '#D9345F'); q.addColorStop(1, '#6E0F33'); k.fillStyle = q; k.beginPath(); k.ellipse(x, 0, sw * .56, Math.min(46, h * .085), 0, 0, Math.PI); k.fill(); k.strokeStyle = '#FFD873'; k.lineWidth = 2.5; k.stroke(); }
    }), 0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    c.save(); c.translate(cx, cy); c.rotate(RUN.turn); for (let i = 0; i < 18; i++) { c.rotate(TAU / 18); c.fillStyle = 'rgba(255,190,110,' + (hot ? .085 : .04) + ')'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -w * .08); c.lineTo(w, w * .08); c.fill(); } c.restore();
    [['255,216,115', .16], ['255,96,150', .38], ['120,190,255', .62], ['255,216,115', .84]].forEach(([rgb, px], i) => {
      const x = w * px, a = dim ? (cx - x) / (h * .55) : Math.sin(RUN.sweep + i * 1.9) * .5, L = h * 1.15, sp = .13, g = c.createLinearGradient(x, 0, x + Math.sin(a) * L, L); g.addColorStop(0, 'rgba(' + rgb + ',' + (hot ? .5 : dim ? .42 : .2) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - 4, 0); c.lineTo(x + Math.sin(a - sp) * L, L * Math.cos(a - sp)); c.lineTo(x + Math.sin(a + sp) * L, L * Math.cos(a + sp)); c.lineTo(x + 4, 0); c.fill();
    });
    c.globalCompositeOperation = 'source-over';
    // the first two seconds of the opening: a red velvet curtain with three round lights that come on one after the other, meet in the middle, and the curtain flies open
    const o = W.ph === 'open' && moveOn() ? ago(W.phAt) : 9;
    if (o < 2.3) {
      const p = clamp01((o - 1.35) / .85), open = p * p * (3 - 2 * p), half = w / 2 + 2, wide = half * (1 - open);
      const cv = kept('curtain', half, h, k => { const n = Math.max(5, Math.round(half / 62)), q = half / n; for (let i = 0; i < n; i++) { const g = k.createLinearGradient(i * q, 0, (i + 1) * q, 0); g.addColorStop(0, '#4A0720'); g.addColorStop(.45, '#C2264E'); g.addColorStop(.6, '#D93A62'); g.addColorStop(1, '#4A0720'); k.fillStyle = g; k.fillRect(i * q, 0, q + 1, h); } const v = k.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(10,0,20,.55)'); v.addColorStop(.35, 'rgba(10,0,20,0)'); v.addColorStop(1, 'rgba(10,0,20,.45)'); k.fillStyle = v; k.fillRect(0, 0, half, h); k.fillStyle = '#FFC94A'; k.fillRect(0, h * .93, half, h * .022); for (let x = 0; x < half; x += 9) { k.fillStyle = x % 2 ? '#E0A02E' : '#FFD873'; k.fillRect(x, h * .952, 5, h * .03); } });
      c.drawImage(cv, 0, 0, Math.max(1, wide), h); c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(cv, 0, 0, Math.max(1, wide), h); c.restore();
      const dark = .72 * (1 - clamp01((o - 1.35) / .4)), R = Math.min(w * .2, h * .3); if (dark > 0) { c.fillStyle = 'rgba(8,2,24,' + dark + ')'; c.fillRect(0, 0, w, h); }
      c.globalCompositeOperation = 'lighter';
      [[.2, .62, 0, '255,216,115'], [.8, .58, .36, '255,130,170'], [.5, .3, .64, '150,205,255']].forEach(([x, y, t0, rgb], i) => { const on = clamp01((o - t0) / .1) * (1 - clamp01((o - 1.6) / .5)); if (!on) return; const m = eased((o - .95) / .5), dim = 1 - .62 * m, X = w * (x + (.5 - x) * m) + Math.sin(o * 3 + i * 2) * w * .05 * (1 - m), Y = h * (y + (.46 - y) * m); glow(c, X, Y, R * (1 + m * .7 + (1 - clamp01((o - t0) / .25)) * .5), rgb, .62 * on * dim); const q = c.createLinearGradient(w * (.2 + i * .3), 0, X, Y); q.addColorStop(0, 'rgba(' + rgb + ',' + .3 * on * dim + ')'); q.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = q; c.beginPath(); c.moveTo(w * (.2 + i * .3) - 5, 0); c.lineTo(X - R * .8, Y); c.lineTo(X + R * .8, Y); c.lineTo(w * (.2 + i * .3) + 5, 0); c.fill(); });
      const fl = o < 1.42 ? 0 : Math.max(0, 1 - (o - 1.42) / .55); if (fl) glow(c, cx, cy, Math.max(w, h) * .6, '255,214,130', .5 * fl);
      c.globalCompositeOperation = 'source-over';
    }
    const m = 11, per = 2 * (w + h - 4 * m), nb = Math.round(per / 30), step = Math.floor(RUN.step);
    for (let i = 0; i < nb; i++) { let d = i / nb * per, x, y; if (d < w - 2 * m) { x = m + d; y = m; } else if ((d -= w - 2 * m) < h - 2 * m) { x = w - m; y = m + d; } else if ((d -= h - 2 * m) < w - 2 * m) { x = w - m - d; y = h - m; } else { x = m; y = h - m - (d - (w - 2 * m)); } const on = (i + step) % 3 !== 0; if (on) glow(c, x, y, 11, '255,205,110', .5); c.fillStyle = on ? '#FFF3C4' : '#8A5A1E'; c.beginPath(); c.arc(x, y, 3.4, 0, TAU); c.fill(); }
    if (hot && moveOn() && o > 1.4) for (let i = 0; i < 26; i++) { const p = ((ago(W.phAt) * .55 + i * .137) % 1), a = i * 2.4, R = p * Math.max(w, h) * .55; c.fillStyle = 'rgba(' + ['255,226,140', '255,120,170', '150,210,255'][i % 3] + ',' + (1 - p) + ')'; c.beginPath(); for (let k = 0; k < 8; k++) { const q = (k % 2 ? 1.8 : 6), b = k * Math.PI / 4 + t; c.lineTo(cx + Math.cos(a) * R + q * Math.cos(b), cy + Math.sin(a) * R * .8 + q * Math.sin(b)); } c.fill(); }
  };
  // the comic: our own hero is a flying pencil. One window of the city lights up for every right answer
  function pencil(c, x, y, z, rot, t) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(z, z); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#141414';
    const f = Math.sin(t * 9) * 7; c.fillStyle = '#E8293B'; c.beginPath(); c.moveTo(18, -14); c.quadraticCurveTo(-40, -34 + f, -104, -10 - f); c.quadraticCurveTo(-84, 4 + f, -100, 26 + f); c.quadraticCurveTo(-40, 22 - f, 16, 14); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#FFB03A'; c.beginPath(); c.rect(-46, -15, 92, 30); c.fill(); c.stroke(); c.fillStyle = '#FFCF6B'; c.fillRect(-44, -13, 88, 9);
    c.fillStyle = '#C9D2DC'; c.beginPath(); c.rect(-58, -16, 13, 32); c.fill(); c.stroke(); c.fillStyle = '#FF8FA6'; c.beginPath(); c.moveTo(-58, -15); c.lineTo(-68, -15); c.quadraticCurveTo(-78, 0, -68, 15); c.lineTo(-58, 15); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#FFE3B8'; c.beginPath(); c.moveTo(46, -15); c.lineTo(82, 0); c.lineTo(46, 15); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#141414'; c.beginPath(); c.moveTo(70, -5); c.lineTo(82, 0); c.lineTo(70, 5); c.closePath(); c.fill();
    c.fillStyle = '#2456D6'; c.beginPath(); c.moveTo(6, -15); c.lineTo(44, -15); c.lineTo(44, 1); c.quadraticCurveTo(25, 9, 6, 1); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; [17, 34].forEach(e => { c.beginPath(); c.ellipse(e, -6, 6, 5, 0, 0, TAU); c.fill(); }); c.fillStyle = '#141414'; [20, 37].forEach(e => { c.beginPath(); c.arc(e, -5, 2.4, 0, TAU); c.fill(); });
    c.lineWidth = 3; c.beginPath(); c.arc(27, 6, 6, .2, Math.PI - .3); c.stroke(); c.restore();
  }
  const INK = [['#FFD93D', '#FF9F1C'], ['#6BD5FF', '#2A7DE1'], ['#FF9A8B', '#F2545B'], ['#A6F0B8', '#2BB673']];
  ANIM.fxcomic = (c, w, h, t) => {
    const q = W.ph === 'bonus' ? 1 : W.q % 4, [A, B] = INK[q], hot = W.ph === 'open' || W.ph === 'between' || W.ph === 'end', cx = w * .5, cy = h * .5, Z = Math.min(1.25, Math.max(.62, w / 900));
    c.drawImage(kept('comic' + q, w, h, k => {
      k.fillStyle = A; k.fillRect(0, 0, w, h); k.save(); k.translate(cx, cy); for (let i = 0; i < 14; i++) { k.rotate(TAU / 14); k.fillStyle = B; k.globalAlpha = .5; k.beginPath(); k.moveTo(0, 0); k.lineTo(w * 1.2, -w * .13); k.lineTo(w * 1.2, w * .13); k.fill(); } k.restore(); k.globalAlpha = 1;
      const s = 11; k.fillStyle = 'rgba(200,30,60,.4)'; for (let y = 0; y < h; y += s) for (let x = (y / s) % 2 * s / 2; x < w; x += s) { const e = Math.hypot((x - cx) / w, (y - cy) / h), r = (e - .3) * 9; if (r > .5) { k.beginPath(); k.arc(x, y, Math.min(4.6, r), 0, TAU); k.fill(); } }
    }), 0, 0, w, h);
    const lines = hot && moveOn() ? 34 : 0; c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < lines; i++) { const a = i * 2.399 + Math.floor(t * 12) * .7, r0 = Math.min(w, h) * (.55 + (i * .37 % 1) * .25); c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a - .012) * w, cy + Math.sin(a - .012) * w); c.lineTo(cx + Math.cos(a + .012) * w, cy + Math.sin(a + .012) * w); c.fill(); }
    const n = W.n, bw = w / n; for (let i = 0; i < n; i++) { const bh = h * (.09 + .1 * Math.abs(Math.sin(i * 2.1 + 1))), x = i * bw, g = grown(i); c.fillStyle = '#17203F'; c.fillRect(x, h - bh, bw + 1, bh); if (i % 3 === 1) { c.beginPath(); c.moveTo(x + bw * .3, h - bh); c.lineTo(x + bw / 2, h - bh - h * .035); c.lineTo(x + bw * .7, h - bh); c.fill(); }
      const ww = bw * .2, wh = h * .02; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { c.fillStyle = g ? 'rgba(255,225,77,' + g + ')' : 'rgba(110,130,190,.35)'; c.fillRect(x + bw * (.22 + a * .36), h - bh + h * .022 + b * wh * 1.8, ww, wh); } }
    if (hot && moveOn()) { const p = clamp01(ago(W.phAt) / (W.ms / 1000) * 1.05), L = W.ph === 'between'; if (L && q % 2) { c.save(); c.translate(w, 0); c.scale(-1, 1); } pencil(c, -120 + p * (w + 260), h * (L ? .24 : .2) + Math.sin(p * 7) * h * .05, Z * (L ? 1 : 1.2), -.14 + Math.sin(p * 7) * .12, t); if (L && q % 2) c.restore(); }
    else pencil(c, w - 78 * Z, h * .9 - 26 * Z + Math.sin(t * 2) * 4, Z * .62, -.5, moveOn() ? t * .4 : 0);
  };
  // the card table: midnight felt with fine gold lines; the tokens at the edge grow and shrink with the points
  function suit(c, i, x, y, z, rot) { c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(z, z); c.fill(suit.p[i] = suit.p[i] || new Path2D(SUITS[i])); c.restore(); } suit.p = [];
  ANIM.fxcards = (c, w, h, t) => {
    c.drawImage(kept('cards', w, h, k => {
      const g = k.createRadialGradient(w / 2, h * .42, 20, w / 2, h * .42, Math.max(w, h) * .74); g.addColorStop(0, '#2A8F5C'); g.addColorStop(.55, '#1B7146'); g.addColorStop(1, '#0C4229'); k.fillStyle = g; k.fillRect(0, 0, w, h);      // green felt, nothing else
      let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; k.lineWidth = 1;
      for (let i = 0; i < Math.min(26000, w * h / 26); i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, l = 2 + rnd() * 3; k.strokeStyle = i % 2 ? 'rgba(210,255,215,.10)' : 'rgba(0,25,10,.17)'; k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); k.stroke(); }
    }), 0, 0, w, h);
    const hot = W.ph === 'open' || W.ph === 'end'; for (let i = 0; i < (hot ? 34 : 0); i++) { const x = (i * .618 % 1) * w + 16 * Math.sin(t * .4 + i), y = h - drift(i, t, (hot ? 46 : 11) + i % 5 * 5, h + 60) + 30; c.fillStyle = i % 4 === 1 || i % 4 === 2 ? 'rgba(255,120,130,' + (hot ? .5 : .2) + ')' : 'rgba(255,232,180,' + (hot ? .45 : .17) + ')'; suit(c, i % 4, x, y, .7 + i % 3 * .35, Math.sin(t * .7 + i) * .5); }
  };
  ANIM.fxcover = (c, w, h, t) => {       // slow motes of light: gold and turquoise, or the colours and the number that suit the cover's photo
    const mo = (coverStage() || {}).motes, rgb = mo && mo.colors.map(x => [1, 3, 5].map(k => parseInt(x.slice(k, k + 2), 16)).join() + ',');
    c.clearRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (mo && mo.n || 44); i++) {
      const x = drift(i, t, 5 + i % 5 * 3, w + 40) - 20, y = h - drift(i * 7 + 3, t, 3 + i % 4 * 2.5, h + 40) + 20, r = (1.2 + (i % 4) * .8) * (mo && mo.size || 1), al = (mo ? .3 : .18) + .5 * Math.pow(Math.abs(Math.sin(t * (.4 + i % 5 * .13) + i * 1.9)), 2);
      const g = c.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, 'rgba(' + (rgb ? rgb[i % rgb.length] : i % 3 ? '255,214,130,' : '140,235,240,') + al + ')'); g.addColorStop(1, rgb ? 'rgba(' + rgb[i % rgb.length] + '0)' : 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  };
  ANIM.fxcasino = (c, w, h, t) => {      // warm lamp light drifting over the felt, and now and then a glint
    c.clearRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
      const x = drift(i, t, 4 + i % 4 * 2.5, w + 120) - 60, y = (i * 0.413 % 1) * h * .9 + 12 * Math.sin(t * .35 + i * 1.3), r = 14 + (i % 5) * 9, al = .05 + .09 * Math.pow(Math.abs(Math.sin(t * (.3 + i % 4 * .11) + i * 2.1)), 2);
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, (i % 4 ? 'rgba(255,205,120,' : 'rgba(255,140,170,') + al + ')'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    for (let i = 0; i < 9; i++) {
      const ph = (t * .45 + i * .61) % 3.2; if (ph > .7) continue;
      const k = Math.floor((t * .45 + i * .61) / 3.2), x = ((i * .37 + k * .23) % 1) * w, y = ((i * .71 + k * .57) % 1) * h, a = Math.sin(ph / .7 * Math.PI), L = 2 + 4.5 * a;
      c.strokeStyle = 'rgba(255,240,200,' + (.55 * a) + ')'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - L, y); c.lineTo(x + L, y); c.moveTo(x, y - L); c.lineTo(x, y + L); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  };
  const stillArt = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function artFrame(ts) {
    $$('canvas[data-art]').forEach(cv => {
      const f = ANIM[cv.dataset.art], cw = cv.clientWidth, ch = cv.clientHeight; if (!f || !cw || !ch) return;
      const r = cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const still = cv.classList.contains('gfx') ? !moveOn() : stillArt; if (still && cv._done === W.at + W.ph) return; cv._done = W.at + W.ph;
      const dpr = Math.min(2, window.devicePixelRatio || 1), Wp = Math.round(cw * dpr), Hh = Math.round(ch * dpr);
      if (cv.width !== Wp || cv.height !== Hh) { cv.width = Wp; cv.height = Hh; }
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      try { f(c, cw, ch, still ? 3.2 : ts / 1000); } catch (e) { }
    });
    requestAnimationFrame(artFrame);
  }
  requestAnimationFrame(artFrame);

  /* ---------- building a stage ---------- */
  // mode: 'student' (editable), 'teacher' (mirror with key), 'preview' (teacher looking at the student page)
  function gapHtml(n, mode, wide) {
    return '<span class="g"><b class="n">' + esc(n) + '</b><input data-f="' + esc(n) + '" class="' + (wide ? 'wide' : '') + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '><span class="key" data-k="' + esc(n) + '"></span></span>';
  }
  const exHtml = (n, w) => '<span class="g ex"><b class="n">' + esc(n) + '</b><span class="exw">' + esc(w) + '</span></span>';
  /* A comma (or a full stop, a closing bracket, a quotation mark) never starts a line: whatever touches a gap stays on the gap's line.
     Every sentence with a gap goes through glue(): textWithGaps for {5}, oneGap for ___ */
  const PRE = '((?:&quot;|&#39;|[(\\[\u201c\u2018\u201e$\u00a3\u20ac])*)', POST = '((?:&quot;|&#39;|[.,;:!?)\\]\u201d\u2019%\u2026\u2013\u2014-])*)';
  const glue = (a, gap, b) => a || b ? '<span class="nb">' + a + gap + b + '</span>' : gap;
  const snug = s => s.replace(/(___|\})[ \u00a0]+(?=[,;:!?)]|\.(?!\.))/g, '$1');      // and no space between a gap and its comma or full stop
  const oneGap = (html, gap) => snug(html).replace(new RegExp(PRE + '___' + POST), (m, a, b) => glue(a, gap, b));
  function textWithGaps(text, mode, gapFn) {
    return snug(esc(text)).replace(new RegExp(PRE + '\\{(\\d+)(?::([^}]*))?\\}' + POST, 'g'), (m, a, n, w, b) => glue(a, w ? exHtml(n, w) : gapFn(n), b));
  }
  const RATE = ['Not yet', 'With help', 'Mostly', 'Easily'], CAN = ['not yet', 'with help', 'well'];
  const rich = t => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const fieldsHtml = (st, ro) => (st.fields || []).map(f => '<label class="fld"><b>' + esc(f.label) + '</b><textarea rows="' + (f.rows || 2) + '" data-f="' + f.id + '"' + ro + '></textarea></label>').join('');
  const goalsStage = () => UNIT.stages.find(x => x.type === 'goals');
  function bodyHtml(st, mode) {
    let h = '';
    if (st.type === 'lead') {
      // an item: a short answer, a tall box (long), bullet points to speak from (bullets), ideas to put in order of priority (rank: no right order,
      // no marks) and questions to talk about without a box (ask)
      h += st.items.map(it => '<div class="lead-item">' + (it.rank || !it.id ? '<p class="llab">' + esc(it.label) + '</p>' : '<label>' + esc(it.label) + '</label>') + (it.hint ? '<p class="lhint">' + esc(it.hint) + '</p>' : '') + (it.rank
        ? '<ol class="ord">' + it.rank.map((x, i) => '<li><button type="button" class="ordb" data-rk="' + it.id + '" data-i="' + (i + 1) + '"' + (mode !== 'student' ? ' disabled' : '') + '><b class="ordn"></b><span>' + esc(x) + '</span></button></li>').join('') + '</ol>'
        : !it.id ? '' : it.long || it.bullets
        ? '<textarea data-f="' + it.id + '" rows="' + (it.bullets ? 5 : 3) + '"' + (it.bullets ? ' data-bul' + (mode === 'student' ? ' placeholder="\u2022 a few key words on each line"' : '') : '') + (mode !== 'student' ? ' readonly' : '') + '></textarea>'
        : '<input data-f="' + it.id + '" class="mid" autocomplete="off"' + (mode !== 'student' ? ' readonly' : '') + '><span class="key" data-k="' + it.id + '"></span>') + (it.ask ? '<ul class="lask">' + it.ask.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</div>').join('');
    }
    if (st.type === 'gaps' && st.layout === 'list') {
      h += '<ol class="lines">' + st.lines.map(line => {
        const m = line.match(/^\{(\d+)(?::([^}]*))?\}\s*(.*)$/), n = m[1], ex = m[2];
        return '<li class="' + (ex ? 'exline' : '') + '"><b class="n">' + n + '</b><span>' + oneGap(esc(m[3]), ex ? '<span class="exw">' + esc(ex) + '</span>' : '<input data-f="' + n + '" class="mid" autocomplete="off" autocapitalize="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '><span class="key" data-k="' + n + '"></span>') + '</span>' + (!ex && st.choices && st.choices[n] ? '<div class="chips">' + st.choices[n].map((w, i) => '<button type="button" class="opt" data-pick="' + n + '" data-w="' + esc(w) + '"><i>' + 'ABC'[i] + '</i> ' + esc(w) + '</button>').join('') + '</div>' : '') + '</li>';
      }).join('') + '</ol>';
    }
    if (st.type === 'gaps' && st.layout === 'text' && !st.passage) h += '<p class="txt">' + textWithGaps(st.text, mode, n => gapHtml(n, mode)) + '</p>';
    if (st.type === 'bank') {      // a text with gaps and one list of letters for all of them (sentence parts, headings, missing sentences)
      const it = L => st.bank.find(b => b[0] === L);
      h += '<div class="duo bank"><p class="txt">' + textWithGaps(st.text, mode, n => '<span class="g"><b class="n">' + n + '</b><span class="bgap" data-bg="' + n + '"' + (mode === 'student' ? ' role="button" tabindex="0" aria-label="Gap ' + n + '"' : '') + '></span><span class="key" data-kb="' + n + '"></span></span>') + '</p><div class="blist"><p class="bhint">' + (mode === 'student' ? 'Tap a gap, then choose a letter.' : 'The letters') + '<button type="button" class="bclose" data-bclose aria-label="Close the list">\u2715</button></p>' +
        st.bank.map(([L, w]) => '<button type="button" class="opt" data-bl="' + L + '"' + (mode === 'student' ? '' : ' disabled') + '><i>' + L + '</i> <span>' + esc(w) + '</span></button>').join('') + '</div></div>';
    }
    if (st.type === 'two') h += '<ol class="lines two">' + st.items.map(it => { let k = 0; return '<li class="' + (it.ex ? 'exline' : '') + '"><b class="n">' + it.id + '</b><span>' + snug(esc(it.text)).replace(new RegExp(PRE + '\\{([^}]*)\\}' + POST, 'g'), (m, pre, w, post) => glue(pre, w ? '<span class="exw">' + w + '</span>' : '<input data-f="' + it.id + 'abc'[k++] + '" class="mid" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '>', post)) + (it.ex ? '' : ' <span class="key" data-k="' + it.id + '"></span>') + '</span></li>'; }).join('') + '</ol>';
    if (st.type === 'lines') h += '<ol class="lines xw">' + st.items.map(it => '<li class="' + (it.ex ? 'exline' : '') + '"' + (it.ex ? '' : ' data-xl="' + it.id + '"') + '><b class="n">' + esc(it.id) + '</b><span>' + (it.ex ? esc(it.text) + (it.ans ? ' <span class="exw">' + (it.ans === '\u2713' ? '\u2713 Correct' : '\u2717 Incorrect: ' + esc(it.ans)) + '</span>' : '') : it.words.map(([a, w, z]) => '<span class="nb">' + esc(a) + '<button type="button" class="wd" data-f="' + it.id + '" data-v="' + esc(w) + '">' + esc(w) + '</button>' + esc(z) + '</span>').join(' ') + ' <span class="xb"><button type="button" class="xbt" data-f="' + it.id + '" data-v="\u2713">\u2713 Correct</button><button type="button" class="xbt" data-x="' + it.id + '" data-v="\u2717">\u2717 Incorrect</button><span class="xsay" hidden></span></span> <span class="key" data-k="' + it.id + '"></span>') + '</span></li>').join('') + '</ol>';
    if (st.type === 'mcq') {
      h += '<p class="txt">' + textWithGaps(st.text, mode, n => '<span class="g"><b class="n">' + n + '</b><span class="pick" data-show="' + n + '">&nbsp;</span>' + (n === '0' ? '' : '<span class="key" data-kw="' + n + '"></span>') + '</span>') + '</p>' + '<p class="pophint">' + (mode === 'teacher' ? 'Click a gap to see its four options, then an option to see if it is right.' : 'Click a gap to see its four options.') + '</p>' + '<div class="opts' + (mode === 'student' ? ' pop' : ' tlist') + '">';
      for (const [n, opts] of Object.entries(st.options)) {
        h += '<div class="optrow' + (n === '0' ? ' exline' : '') + '" data-row="' + n + '"><b class="n">' + n + '</b>' + opts.map((o, i) => {
          const L = 'ABCD'[i];
          return '<button type="button" class="opt' + (n === '0' && i === 0 ? ' sel' : '') + '"' + (n === '0' ? ' disabled' : ' data-f="' + n + '" data-v="' + L + '" data-w="' + esc(o) + '"') + '><i>' + L + '</i> ' + esc(o) + '</button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    }
    if (st.type === 'kwt') {
      h += '<ol class="kwt">' + st.items.map(it => '<li class="' + (it.example ? 'exline' : '') + '"><b class="n">' + it.id + '</b><div><p>' + esc(it.first) + '</p><p><span class="cap">' + esc(it.word) + '</span></p><p class="second">' + esc(it.before) + ' ' + ((a, gap) => { const m = a.match(new RegExp('^\\s*(?=[.,;:!?)\u2026])' + POST + '(.*)$', 's')); return m ? glue('', gap, m[1]) + m[2] : gap + ' ' + a; })(esc(it.after),
        it.example ? '<span class="exw">' + esc(it.example) + '</span>' : '<input data-f="' + it.id + '" class="wide" autocomplete="off" autocapitalize="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '><span class="key" data-k="' + it.id + '"></span>') +
        (mode === 'teacher' && !it.example ? ' <span class="adj" data-adj="' + it.id + '"><button type="button" data-d="-1" title="one mark less">−</button><b></b><button type="button" data-d="1" title="one mark more">+</button></span>' : '') + '</p></div></li>').join('') + '</ol>';
    }
    if (st.type === 'claims') {
      h += '<ol class="claims">' + st.items.map(it => '<li><p>' + esc(it.text) + '</p><div class="side"><button type="button" class="opt" data-f="' + it.id + 'c" data-v="yes">Convinced</button><button type="button" class="opt" data-f="' + it.id + 'c" data-v="no">Not convinced</button></div><input data-f="' + it.id + 'r" class="full" placeholder="Because …" autocomplete="off"' + (mode !== 'student' ? ' readonly' : '') + '></li>').join('') + '</ol>';
    }
    if (st.type === 'writing') {
      h += '<div class="texts">' + st.texts.map(t => '<div class="tcard"><h4>' + esc(t.h) + '</h4><p>' + esc(t.p) + '</p></div>').join('') + '</div>' +
        '<textarea data-f="w" rows="7" class="essay" placeholder="Write here …"' + (mode !== 'student' ? ' readonly' : '') + '></textarea><p class="wc"><b data-wc>0</b> words · aim for ' + st.min_words + '–' + st.max_words + '</p>';
    }
    const dis = mode !== 'student' ? ' disabled' : '', ro = mode !== 'student' ? ' readonly' : '';
    if (st.type === 'goals' || st.type === 'check') {
      h += '<ol class="goals">' + (UNIT.goals || []).map((g, i) => '<li><p><b class="n">' + (i + 1) + '</b> <span>' + esc(g.text) + '</span></p><div class="rate">' +
        RATE.map((r, k) => '<button type="button" class="opt" data-f="' + g.id + '" data-v="' + (k + 1) + '"' + dis + '>' + r + '</button>').join('') + '</div>' +
        (st.type === 'check' ? '<p class="was" data-was="' + g.id + '"></p>' + (mode === 'teacher' ? '<p class="crit"><span>Your view:</span> ' + CAN.map((c, k) => '<button type="button" class="cbtn" data-crit="' + g.id + '" data-c="' + k + '">' + c + '</button>').join('') + '</p>' : '') : '') + '</li>').join('') + '</ol>';
    }
    if (st.type === 'focus') h += '<ul class="exs">' + st.examples.map(x => '<li>' + rich(x) + '</li>').join('') + '</ul>';
    if (st.passage) h += '<div class="duo read"><div class="txt pass">' + esc(st.passage) + '</div><div class="rq">';
    if (st.passage && st.type === 'gaps') h += '<p class="txt">' + textWithGaps(st.text, mode, n => gapHtml(n, mode)) + '</p>';      // a summary of the text beside it
    if (st.type === 'choice' || st.type === 'focus') {
      h += '<ol class="qs">' + (st.example ? '<li class="exline"><p><b class="n">0</b> <span>' + esc(st.example.q) + '</span></p><p class="exa"><span class="exw">' + esc(st.example.a) + '</span></p></li>' : '') + st.items.map(it => '<li><p><b class="n">' + it.id + '</b> <span>' + esc(it.q) + '</span></p><div class="qopts' + (it.options.every(o => o.length < 22) ? ' short' : '') + '">' + it.options.map((o, i) =>
        '<button type="button" class="opt" data-f="' + it.id + '" data-v="' + 'ABCD'[i] + '"' + dis + '><i>' + (st.letters || 'ABCD')[i] + '</i> <span>' + esc(o) + '</span></button>').join('') + '</div></li>').join('') + '</ol>';
      if (st.type === 'focus') h += '<div data-rule></div>';
    }
    if (st.passage) h += '</div></div>' + (mode === 'student' ? '<button type="button" class="btn pri jump" data-jump>Text \u21C5 ' + (st.type === 'gaps' ? 'Summary' : 'Statements') + '</button>' : '');
    if (st.type === 'order') h += '<ol class="ord">' + st.items.map(it => '<li><button type="button" class="ordb" data-ord="' + it.id + '"' + dis + '><b class="ordn" data-on="' + it.id + '"></b><span>' + esc(it.text) + '</span></button><span class="key" data-k="' + it.id + '"></span></li>').join('') + '</ol>';
    if (st.type === 'task') {
      h += '<div class="task"><div class="tleft">';
      if (st.choose) h += '<h3>' + esc(st.choose.label) + '</h3><div class="qopts">' + st.choose.options.map((o, i) => '<button type="button" class="opt" data-f="' + st.choose.id + '" data-v="' + 'ABCD'[i] + '"' + dis + '><i>' + 'ABCD'[i] + '</i> <span>' + esc(o) + '</span></button>').join('') + '</div>';
      if (st.table) {
        const t = st.table, lab = (r, c) => esc(t.head[c] + ' (' + r + ')'); h += '<h3>Your plan</h3><div class="risk">';
        for (let r = 1; r <= t.rows; r++) h += '<div class="rrow"><b class="n">' + r + '</b><label>' + esc(t.head[0]) + '<textarea rows="2" aria-label="' + lab(r, 0) + '" data-f="' + t.id + r + 'a"' + ro + '></textarea></label><div class="lev"><span>' + esc(t.head[1]) + '</span><span class="levb">' + t.levels.map(l => '<button type="button" class="opt" data-f="' + t.id + r + 'b" data-v="' + esc(l) + '"' + dis + '>' + esc(l) + '</button>').join('') + '</span></div><label>' + esc(t.head[2]) + '<textarea rows="2" aria-label="' + lab(r, 2) + '" data-f="' + t.id + r + 'c"' + ro + '></textarea></label></div>';
        h += '</div>';
      }
      h += fieldsHtml(st, ro) + '</div><aside class="phr"><h3>Useful phrases</h3>' + Object.entries(st.phrases || {}).map(([k, v]) => '<h4>' + esc(k) + '</h4><ul>' + v.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>').join('') + '</aside></div>';
      if (mode === 'teacher') h += '<div class="critbox"><h3>What you heard (only you see this)</h3>' + st.criteria.map((c, i) => '<p class="crit"><span>' + esc(c) + '</span> ' + CAN.map((x, k) => '<button type="button" class="cbtn" data-crit="' + i + '" data-c="' + k + '">' + x + '</button>').join('') + '</p>').join('') + '</div>';
    }
    if (st.type === 'check') h += fieldsHtml(st, ro) + (st.homework ? '<div class="home"><h3>Homework</h3><p>' + esc(st.homework) + '</p></div>' : '');
    if (st.type === 'cards') h += '<div data-cards></div>';
    if (st.type === 'model') h += '<div data-m3></div>' + (st.ask ? '<ul class="lask m3ask">' + st.ask.map(x => '<li>' + rich(x) + '</li>').join('') + '</ul>' : '') + fieldsHtml(st, ro);
    if (isGame(st)) h += '<div data-gm></div><div data-ww></div>';
    return h;
  }
  const coverStage = () => UNIT.stages.find(x => x.type === 'cover');
  function coverHtml(cv, extra) {       // the front cover of the Unit: painted picture, moving light, the title set by the page
    return '<div class="cvr' + (cv.credit ? ' cvphoto' : '') + '">' + (cv.img ? '<div class="cvimg" style="background-image:url(\'' + esc(cv.img) + '\')"></div>' : '') + '<canvas class="cvfx" data-art="' + esc(ANIM[cv.fx] ? cv.fx : 'fxcover') + '" aria-hidden="true"></canvas>' +
      '<div class="cvtxt"><p class="cvk">' + (UNIT.sample ? 'Sample lesson \u00b7 ' : '') + esc(UNIT.level) + ' \u00b7 ' + UNIT.minutes + ' minutes</p><h1>' + esc(UNIT.title) + '</h1><p class="cvs">' + esc(UNIT.subtitle) + '</p>' + (extra || '') + '</div>' + (ICON ? '<img class="cvlogo" src="' + ICON + '" alt="">' : '') +
      (cv.sound && !MIRROR && !PANEL ? '<button type="button" class="cvsnd" data-cvs title="' + esc(cv.sound.what || '') + '"></button>' : '') +
      (cv.credit ? '<p class="cvcr">' + esc(cv.credit) + ' <a target="_blank" rel="noopener" href="' + esc(cv.source) + '">' + esc(cv.sourceName) + '</a>, ' + (cv.licenceUrl ? '<a target="_blank" rel="noopener" href="' + esc(cv.licenceUrl) + '">' + esc(cv.licence) + '</a>' : esc(cv.licence)) + '</p>' : '') + '</div>';
  }
  // the sound of the cover: once, about 12 seconds. A browser plays nothing before the first tap, so it starts with the button, or with the student's "Join the lesson".
  // Stopping it also switches it off for the next time on this device; playing it switches it on again
  let cvA = null, cvT = 0; const CVS = 'gcu:coversound', cvOn = () => !!cvA && !cvA.paused && !cvA.ended && !cvT;
  function cvPaint() {
    const b = $('[data-cvs]', app), cv = coverStage(); if (!b) { cvStop(); return; }
    if (!cvA) { cvA = new Audio(cv.sound.src); cvA.preload = 'auto'; ['play', 'pause', 'ended'].forEach(n => cvA.addEventListener(n, cvPaint)); cvA.addEventListener('error', () => { const x = $('[data-cvs]', app); if (x) x.hidden = true; }); }
    b.hidden = !!cvA.error; const t = cvOn() ? '\u25A0 Stop the sound' : '\u266A Play the sound'; if (b.textContent !== t) b.textContent = t; b.classList.toggle('on', cvOn());
  }
  function cvPlay() { if (!cvA) return; clearInterval(cvT); cvT = 0; cvA.volume = 1; cvA.currentTime = 0; cvA.play().catch(() => { }); }
  function cvStop() {      // fades out in under a second, also when the lesson moves on from the cover (an iPhone ignores the fading and simply stops)
    if (!cvOn()) return; cvT = setInterval(() => { const v = cvA.volume - .08; if (v > 0 && cvA.volume > v) { cvA.volume = v; if (cvA.volume <= v + .01) return; } clearInterval(cvT); cvT = 0; cvA.pause(); cvPaint(); }, 50); cvPaint();
  }
  document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return;
    if (t.closest('[data-cvs]')) { const on = cvOn(); localStorage.setItem(CVS, on ? '0' : '1'); if (on) cvStop(); else cvPlay(); }
    else if (t.closest('#join') && ROLE === 'student' && !HOME && (coverStage() || {}).sound && coverStage().sound.join !== false && localStorage.getItem(CVS) !== '0') cvPlay(); }, true);
  // a short start before the task: a picture and a few questions to talk about. Everyone sees it
  function leadHtml(st) {
    const l = st.lead; if (!l) return '';
    return '<div class="leadin">' + (l.img ? '<figure><button type="button" class="zoomb" data-zoom aria-label="Enlarge the picture">\u2922 Enlarge</button><img data-zoom src="' + esc(l.img) + '" alt="' + esc(l.alt || '') + '"><figcaption>' + esc(l.credit) + ' <a target="_blank" rel="noopener" href="' + esc(l.source) + '">' + esc(l.sourceName) + '</a>, ' + (l.licenceUrl ? '<a target="_blank" rel="noopener" href="' + esc(l.licenceUrl) + '">' + esc(l.licence) + '</a>' : esc(l.licence)) + '</figcaption></figure>' : '') +
      '<div><h3>' + esc(l.title) + '</h3><ul>' + l.questions.map(q => '<li>' + esc(q) + '</li>').join('') + '</ul></div></div>';
  }
  function stageHtml(st, mode) {
    if (st.type === 'cover') return '<section class="stage cover" data-stage="' + st.id + '">' + coverHtml(st) + '<div class="foot" data-foot hidden></div><div data-tr hidden></div></section>';
    return '<section class="stage" data-stage="' + st.id + '"><header class="sh"><div><p class="kick">' + numB(st) + esc(st.model || UNIT.title) + '</p><h2>' + esc(st.title) + '</h2><p class="instr">' + esc(st.instr || '') + '</p></div>' +
      (st.art && ANIM[st.art] ? '<figure class="art"><canvas data-art="' + esc(st.art) + '" role="img" aria-label="' + esc(st.artCaption || '') + '"></canvas>' + (st.artCaption ? '<figcaption>' + esc(st.artCaption) + '</figcaption>' : '') + '</figure>' : '') + '</header>' + (st.audio ? '<div class="apl" data-apl><button type="button" class="btn pri big" data-play>\u25B6 Play audio</button><span></span></div>' : '') + leadHtml(st) + '<div class="body">' + bodyHtml(st, mode) + '</div><div class="foot" data-foot></div><div data-tr></div></section>';
  }
  const tapping = () => MIRROR ? !!MV.tap : matchMedia('(pointer: coarse)').matches;      // "tap" on a phone or tablet, "click" on a computer
  const rankOf = v => String(v || '').split(',').filter(Boolean);      // a ranking is kept as the numbers of the ideas, the most important first: "3,1,2"
  // put the answers, the marks and (when allowed) the key into a built stage
  function fill(root, st, mode, ans, marks, keys, locked) {
    if (!root) return;
    ans = ans || {};
    $$('input[data-f],textarea[data-f]', root).forEach(el => {
      const f = el.dataset.f, v = ans[f] || '', mf = st.type === 'two' ? f.slice(0, -1) : f;
      if (!(mode === 'student' && document.activeElement === el) && el.value !== v) el.value = v;
      if (mode === 'student') el.readOnly = !!locked;
      el.classList.toggle('ok', !!marks && marks.f[mf] > 0); el.classList.toggle('no', !!marks && marks.f[mf] === 0);
    });
    $$('button[data-f]', root).forEach(b => {
      const f = b.dataset.f; b.classList.toggle('sel', ans[f] === b.dataset.v);
      b.disabled = mode !== 'student' || !!locked;
      const isSel = ans[f] === b.dataset.v;
      b.classList.toggle('ok', !!marks && isSel && marks.f[f] > 0); b.classList.toggle('no', !!marks && isSel && marks.f[f] === 0);
      b.classList.toggle('right', !!keys && [].concat(keys[f])[0] === b.dataset.v);
    });
    $$('[data-show]', root).forEach(sp => { const b = $('button[data-f="' + sp.dataset.show + '"].sel', root); sp.textContent = b ? b.dataset.w : '\u00a0'; sp.classList.toggle('full', !!b); const mk = marks ? marks.f[sp.dataset.show] : undefined; sp.classList.toggle('ok', mk > 0); sp.classList.toggle('no', mk === 0); });
    if (st.type === 'bank') {
      const say = L => { const b = st.bank.find(x => x[0] === L); return b ? b[1] : ''; }, used = new Set([...Object.values(ans), (st.text.match(/\{0:([A-Z]):/) || [])[1]].filter(Boolean));
      $$('[data-bg]', root).forEach(b => { const f = b.dataset.bg, L = ans[f] || '', want = L ? '<i>' + esc(L) + '</i> ' + esc(say(L)) : '&nbsp;'; if (b.dataset.on !== L || !b.innerHTML) { b.dataset.on = L; b.innerHTML = want; } b.classList.toggle('shut', mode !== 'student' || !!locked); b.classList.toggle('full', !!L); b.classList.toggle('ok', !!marks && marks.f[f] > 0); b.classList.toggle('no', !!marks && marks.f[f] === 0); });
      $$('[data-bl]', root).forEach(b => { b.classList.toggle('used', used.has(b.dataset.bl)); b.disabled = mode !== 'student' || !!locked; });
      $$('[data-kb]', root).forEach(k => { const v = keys && keys[k.dataset.kb], L = v && (Array.isArray(v) ? v[0] : v); k.textContent = L ? (marks && marks.f[k.dataset.kb] > 0 ? L : L + ' ' + say(L)) : ''; });
      if (locked) $$('.bgap.on,.bank.open', root).forEach(x => x.classList.remove('on', 'open'));
    }
    $$('.opts.pop', root).forEach(o => { const all = !!keys; o.classList.toggle('all', all); if (all) { $$('.optrow.open', o).forEach(r => r.classList.remove('open')); $$('.gapsp', root).forEach(x => x.remove()); } });
    if (st.type === 'lines') $$('[data-xl]', root).forEach(li => {      // Correct = the tick; Incorrect opens the line, and the student picks the extra word
      const id = li.dataset.xl, v = ans[id] || '', word = v && v !== '\u2713' ? v : '', xo = (mode === 'student' ? S.xw : mode === 'teacher' ? (R.ui || {}).xw : null) || {}, on = !!word || (!v && !!(xo[st.id] || {})[id]), bx = $('[data-x]', li), say = $('.xsay', li);
      li.classList.toggle('xopen', on); bx.classList.toggle('sel', on);
      // the choice "Incorrect" has its own mark: it can be right while the word is wrong. The student's page has no key until the task ends, so there only a full mark colours it
      const kx = mode === 'teacher' ? (st.keys || {})[id] : (keys || {})[id], good = !marks || !on ? null : kx ? ![].concat(kx).includes('\u2713') : marks.f[id] > 0 ? true : null; bx.classList.toggle('ok', good === true); bx.classList.toggle('no', good === false);
      bx.disabled = mode !== 'student' || !!locked; if (mode === 'student') $$('.wd', li).forEach(w => { w.disabled = !on || !!locked; });
      const txt = word ? 'Extra word: ' + word : on && mode === 'teacher' ? 'word?' : on && !locked ? (tapping() ? 'Tap the extra word' : 'Click the extra word') : ''; say.hidden = !txt; say.classList.toggle('got', !!word); say.classList.toggle('ok', !!word && !!marks && marks.f[id] > 0); say.classList.toggle('no', !!word && !!marks && marks.f[id] === 0); if (say.textContent !== txt) say.textContent = txt;
    });
    const optsOn = !!((ROLE === 'teacher' ? T.opts : G.opts) || {})[st.id];
    root.classList.toggle('withopts', optsOn);
    if (st.instrOpts) { const ins = $('.instr', root); if (ins) ins.textContent = optsOn ? st.instrOpts : st.instr; }
    $$('[data-pick]', root).forEach(b => { b.classList.toggle('sel', ans[b.dataset.pick] === b.dataset.w); b.disabled = !!locked; });
    if (optsOn && mode === 'student') $$('input[data-f]', root).forEach(el => { el.readOnly = true; });
    $$('[data-kw]', root).forEach(k => { const v = keys && keys[k.dataset.kw], L = v && (Array.isArray(v) ? v[0] : v), w = L && st.options && st.options[k.dataset.kw] && st.options[k.dataset.kw]['ABCD'.indexOf(L)]; k.textContent = w ? L + ' ' + w : ''; });
    $$('[data-k]', root).forEach(k => { const v = keys && keys[k.dataset.k]; k.textContent = !v ? '' : st.type === 'lines' ? ([].concat(v)[0] === '\u2713' ? 'correct' : [].concat(v)[0]) : Array.isArray(v) ? v.join(' / ') : v; });
    $$('[data-adj]', root).forEach(a => { $('b', a).textContent = marks && marks.f[a.dataset.adj] !== undefined ? marks.f[a.dataset.adj] + '/' + (st.marksEach || 1) : '–'; });
    $$('[data-rk]', root).forEach(b => { const n = rankOf(ans[b.dataset.rk]).indexOf(b.dataset.i) + 1; b.disabled = mode !== 'student' || !!locked; $('.ordn', b).textContent = n || ''; b.classList.toggle('sel', n > 0); b.setAttribute('aria-pressed', n > 0); });
    $$('[data-ord]', root).forEach(b => { const f = b.dataset.ord, v = ans[f] || ''; b.disabled = mode !== 'student' || !!locked; $('.ordn', b).textContent = v; b.classList.toggle('sel', !!v); b.classList.toggle('ok', !!marks && marks.f[f] > 0); b.classList.toggle('no', !!marks && marks.f[f] === 0); });
    $$('[data-was]', root).forEach(p => { const gs = goalsStage(), a = gs && (((ROLE === 'teacher' ? R.ans : S.ans) || {})[gs.id] || {})[p.dataset.was]; p.textContent = a ? (HOME ? 'At the start: ' : 'Before the lesson: ') + RATE[a - 1] : ''; });
    $$('[data-crit]', root).forEach(b => b.classList.toggle('sel', String(((T.crit || {})[st.id] || {})[b.dataset.crit]) === b.dataset.c));
    const rb = $('[data-rule]', root);
    if (rb) { const rule = mode === 'teacher' ? st.rule : mode === 'preview' ? (T.ended[st.id] ? st.rule : null) : (G.rules || {})[st.id], want = rule ? mode + rule.length : ''; if (rb.dataset.on !== want) { rb.dataset.on = want; const ul = rule ? '<ul>' + rule.map(x => '<li>' + rich(x) + '</li>').join('') + '</ul>' : ''; rb.innerHTML = !rule ? '' : mode === 'teacher' ? '<details class="rule"><summary>The rules (the student sees them after End task)</summary>' + ul + '</details>' : '<div class="rule"><h3>The rules</h3>' + ul + '</div>'; } }
    const wc = $('[data-wc]', root); if (wc) wc.textContent = (String(ans.w || '').trim().match(/\S+/g) || []).length;
  }

  /* ---------- the video (each side plays its own copy; the teacher's player leads) ---------- */
  let player = null, ytReady = false, ytWanted = false, blocked = false;
  const dock = document.createElement('div'); dock.className = 'vdock'; dock.innerHTML = '<div class="vtools" hidden></div><div class="vframe"><div id="ytp"></div><div class="vshield" hidden></div></div><div class="vbar"></div>';
  const segsOf = part => { const p = UNIT.video.parts[part]; return (ROLE === 'teacher' ? T.video.full : (G.video || {}).full) && p.full ? p.full : p.segments; };
  function ytLoad() {
    if (ytWanted || !UNIT.video.id) return; ytWanted = true;
    window.onYouTubeIframeAPIReady = () => {
      // YouTube's script copies the whole page address into the player's address ("forigin"). Our keys stand after the #, so they leave the
      // address bar while the player is made, and come back straight after it (F5 and a copied link go on working)
      const h = location.hash, bar = x => history.replaceState(history.state, '', location.pathname + location.search + x);
      if (h) try { bar(''); } catch (e) { }
      if (h && location.hash) return;      // the keys can't be hidden: better no video than keys sent out
      try { player = new YT.Player('ytp', {
        videoId: UNIT.video.id, width: '100%', height: '100%',
        playerVars: { controls: ROLE === 'teacher' || HOME ? 1 : 0, disablekb: ROLE === 'teacher' || HOME ? 0 : 1, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, fs: HOME ? 1 : 0 },
        events: { onReady: () => { ytReady = true; if (Q.get('mute') || PANEL) player.mute(); }, onStateChange: () => { if (ROLE === 'teacher') videoTick(true); } }
      }); } finally { if (h) bar(h); }
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  const pt = () => { try { return player.getCurrentTime() || 0; } catch (e) { return 0; } };
  const ps = () => { try { return player.getPlayerState(); } catch (e) { return -1; } };
  const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function vidReport() { return player && ytReady ? { s: ps(), t: Math.round(pt()), blocked } : null; }
  let lastVidPush = 0;
  const hv = { part: '', t: 0, end: false, bar: '' };      // homework mode: the student's own player. It opens each part at its beginning, skips what the unit leaves out and stops at the end of the part; the student may still go anywhere
  function homeVideo() {
    const st = stageById(G.stage), on = st && st.type === 'video'; if (!on) { if (ytReady && ps() === 1) player.pauseVideo(); return; }
    const segs = segsOf(st.part), a = segs[0][0], z = segs[segs.length - 1][1];
    if (ytReady && hv.part !== st.part) { hv.part = st.part; hv.t = a; hv.end = false; player.cueVideoById({ videoId: UNIT.video.id, startSeconds: a }); }
    if (ytReady && ps() === 1) {
      const t = pt(), i = segs.findIndex(([x, y]) => hv.t >= x - 0.5 && hv.t < y && t >= y && t - hv.t < 2.5);      // the end of a piece was reached by playing, not by a jump
      if (i >= 0 && segs[i + 1]) { player.seekTo(segs[i + 1][0], true); hv.t = segs[i + 1][0]; } else { if (i >= 0) { player.pauseVideo(); hv.end = true; } else if (t < z - 1) hv.end = false; hv.t = t; }
    }
    const h = '<span>' + (!ytReady ? 'The video is loading \u2026' : hv.end ? '\u2713 This part is finished' : 'This part: ' + mmss(a) + '\u2013' + mmss(z)) + '</span>' + (ytReady ? '<button type="button" class="btn" id="hvB">\u21ba From the beginning of this part</button>' : '') + '<a class="lk" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=' + encodeURIComponent(UNIT.video.id) + '&amp;t=' + Math.floor(a) + 's">Open on YouTube</a>';
    if (h !== hv.bar) { hv.bar = h; $('.vbar', dock).innerHTML = h; const b = $('#hvB', dock); if (b) b.onclick = () => { hv.t = a; hv.end = false; player.seekTo(a, true); player.playVideo(); }; }
  }
  function videoTick(changed) {
    if (HOME) { homeVideo(); return; }
    if (!ytReady) return;
    if (ROLE === 'teacher') {
      const st = stageById(viewId);
      if (!st || st.type !== 'video' || viewAs) { if (ps() === 1) player.pauseVideo(); if (T.video.playing) { T.video.playing = false; push(); } return; }
      const segs = segsOf(st.part), t = pt(), last = segs[segs.length - 1];
      if (T.video.part !== st.part) { T.video.part = st.part; T.video.playing = false; T.video.t = segs[0][0]; player.cueVideoById({ videoId: UNIT.video.id, startSeconds: segs[0][0] }); save('T', T); push(); return; }
      if (ps() === 1) {
        const inSeg = segs.find(([a, b]) => t >= a - 0.4 && t < b);
        if (!inSeg) {
          const next = segs.find(([a]) => a > t);
          if (t >= last[1]) { player.pauseVideo(); player.seekTo(last[1] - 0.05, true); }
          else player.seekTo(next ? next[0] : segs[0][0], true);
        }
      }
      const playing = ps() === 1;
      if (changed || playing !== T.video.playing || (playing && Date.now() - lastVidPush > 2000)) {
        T.video.playing = playing; T.video.t = pt(); lastVidPush = Date.now(); save('T', T); push(0);
      }
      const done = t >= last[1] - 0.3; if (done && !(T.vdone || {})[st.part]) { (T.vdone = T.vdone || {})[st.part] = 1; save('T', T); }
      $('.vbar', dock).innerHTML = '<span>' + (playing ? 'Playing' : done ? 'This part is finished' : 'Paused') + ' · ' + mmss(t) + '</span><span class="stu-v">' + studentVideoLine() + '</span>';
    } else {
      const v = G.video || {}, st = stageById(G.stage);
      const shield = $('.vshield', dock); shield.hidden = !!v.free;
      if (!st || st.type !== 'video' || !v.own) { if (ps() === 1) player.pauseVideo(); return; }
      if (v.free) { $('.vbar', dock).textContent = 'You control the video.'; return; }
      if (v.part !== st.part) return;
      const segs = segsOf(st.part);
      if (v.playing) {
        let target = v.t + (Date.now() - gAt) / 1000;
        const inSeg = segs.find(([a, b]) => target >= a && target < b);
        if (!inSeg) { const next = segs.find(([a]) => a > target); target = next ? next[0] : segs[segs.length - 1][1] - 0.05; }
        if (Math.abs(pt() - target) > 1.5) player.seekTo(target, true);
        if (ps() !== 1) { player.playVideo(); blockedCheck(); }
      } else {
        if (ps() === 1) player.pauseVideo();
        if (Math.abs(pt() - v.t) > 1.2 && ps() !== -1 && ps() !== 5) player.seekTo(v.t, true);
        else if ((ps() === -1 || ps() === 5) && Math.abs(pt() - v.t) > 1.2) player.cueVideoById({ videoId: UNIT.video.id, startSeconds: v.t });
      }
      $('.vbar', dock).innerHTML = blocked ? '<button type="button" class="btn pri" id="unblock">Tap here to hear the video</button>' : '<span>' + (v.playing ? 'Playing' : 'Your teacher will start the video') + '</span>';
      const ub2 = $('#unblock', dock); if (ub2) ub2.onclick = () => { blocked = false; player.playVideo(); };
    }
  }
  let blockT = 0;
  function blockedCheck() { clearTimeout(blockT); blockT = setTimeout(() => { if ((G.video || {}).playing && ps() !== 1 && ps() !== 3) { blocked = true; push(); } else if (blocked) { blocked = false; push(); } }, 2500); }
  setInterval(() => videoTick(false), 300);
  function studentVideoLine() {
    if (boardOn() || PANEL || !UNIT.video.id) return ''; if (!T.video.own) return 'Share this tab with sound in the call: the student watches your screen';
    if (!R.vid) return 'Student video: not loaded yet';
    if (R.vid.blocked) return 'Student video: waiting for the student to tap';
    return 'Student video: ' + ({ 1: 'playing', 2: 'paused', 3: 'loading', 0: 'ended', 5: 'ready', '-1': 'ready' }[R.vid.s] || 'ready') + ' · ' + mmss(R.vid.t);
  }
  // the player stays in one fixed place on the page (moving a video frame would reload it); it is only shown or hidden
  $('#videoHost').appendChild(dock); dock.hidden = true;
  function showVideo(on) { dock.hidden = !on; if (on && MIRROR) $('#ytp').innerHTML = '<p class="mvid">The student\u2019s own copy of the video plays here.</p>'; else if (on) ytLoad(); }

  /* ---------- own games: Quiz, Find the match, Match up, Spin the wheel ----------
     One set of pairs feeds every format; the teacher picks the format. The student page has the words and the
     definitions as two unrelated lists and never the pairing: every answer travels to the teacher page, which marks
     it and sends back right or wrong. Nothing is decided on the student's side. */
  const isGame = st => !!st && (st.type === 'game' || st.type === 'wordwall');
  const GF = {
    quiz: ['Quiz', 'Choose the expression that matches the definition.'],
    show: ['Game show', 'Choose before the bonus bar runs out. Quick answers and three in a row earn extra points.'],
    bet: ['Win or lose', 'You start with 100 in chips. Bet on each answer: a right answer wins your bet, a wrong one loses it.'],
    find: ['Find the match', 'Tap the expression that matches the definition. Three wrong answers end the game.'],
    match: ['Match up', 'Put each expression in the box beside its definition: tap an expression, then tap a box. Then press Send.'],
    wheel: ['Spin the wheel', 'Spin the wheel, then choose the expression that matches the definition.'],
    maze: ['Maze chase', 'Take the spaceman to the gate with the right answer, and don\u2019t get caught. Nothing moves until you do.'],
    roulette: ['Roulette', 'Spin the wheel. The ball picks a number: choose the expression that matches its clue.']
  };
  // casino looks (the roulette table) are for adult students only: a Unit switches them on with "casinoLooks": true in content.json
  const CASINO = UNIT.casinoLooks === true;
  // Win or lose is played with chips and stakes, so it is for adults only: "adult": true in the outline. Anything else (a child, a group with a
  // child, not known) switches it off. The chips have no value outside the game. The files are public: never put an age in them.
  const CARDS = UNIT.adult === true;
  const fmtOk = f => !!GF[f] && (f !== 'roulette' || CASINO) && (f !== 'bet' || CARDS) && (f !== 'maze' || !!window.DragonMaze);
  const isWh = f => f === 'wheel' || f === 'roulette', isQ = f => f === 'quiz' || f === 'show' || f === 'bet', isShow = f => f === 'show' || f === 'bet';
  const LOOKS = { daylight: 'Paper landscape', library: 'Magic library', night: 'Night sky', plain: 'Plain', studio: 'TV studio', comic: 'Retro comic', cards: 'Playing cards', planet: 'Dragon planet (flat)', station: 'Space station (flat)', trip: 'A new look on every level', deck: 'Engine deck', round: 'Round station', liner: 'White liner', alien: 'Alien ship', core: 'Dragon core', gardens: 'A new garden on every level', ...((window.DragonMaze || {}).GARDENS || {}) };
  const mzGreen = look => !!(window.DragonMaze && window.DragonMaze.green && window.DragonMaze.green(look)), SPACE = ['Space dragons', GF.maze[1]], GARDEN = ['Palace garden', 'Take the outlaw to the gate with the right answer, and don\u2019t let the palace guards catch you. Nothing moves until you do.'], gfOf = r => GF[r.fmt][0] + (r.fmt !== 'maze' ? '' : ' (' + (r.garden ? GARDEN : SPACE)[0] + ')'), gf = (fmt, look) => fmt !== 'maze' || look === 'station' ? GF[fmt] : mzGreen(look) ? GARDEN : SPACE;      // Maze chase is one format; its two worlds are Space dragons and Palace garden (Sándor, 31 Dec 2026). The flat space station has robots, no dragons: there the title is the name of the format
  const MAZE = { way: { steer: 'The student steers', step: 'Step by step', letter: 'Choose the gate only' }, speed: ['Slow', 'Normal', 'Fast'], foes: { 0: 'More and more', 1: '1', 2: '2', 3: '3', 4: '4' }, fire: { late: 'Near the end', off: 'Never', start: 'From the start' }, music: { ask: 'The student decides', on: 'On', off: 'Off' }, cast: { auto: UNIT.adult === true ? 'Adult (this course)' : 'Child-safe (this course)', kid: 'Child-safe', adult: 'Adult' } };      // the dragon maze (maze3d.js; maze.js is the flat one): how it is played
  const FLATMZ = ['planet', 'station'], mzFlat = look => FLATMZ.includes(look), mz3 = look => !mzFlat(look) && !!window.DragonMaze.is3d && window.DragonMaze.is3d(look);
  const looksFor = fmt => (fmt === 'show' ? ['studio', 'comic'] : fmt === 'bet' ? ['cards'] : fmt === 'maze' ? [...(window.DragonMaze.LOOKS ? ['trip', ...Object.keys(window.DragonMaze.LOOKS)] : []), ...FLATMZ, ...(window.DragonMaze.GARDENS ? ['gardens', ...Object.keys(window.DragonMaze.GARDENS)] : [])] : ['daylight', 'library', 'night', 'plain', 'studio', 'comic']).filter(k => k !== 'cards' || CARDS);
  const lookOf = (fmt, look) => fmt === 'wheel' ? 'plain' : fmt === 'roulette' ? 'casino' : looksFor(fmt).includes(look) ? look : looksFor(fmt)[0];
  // explanations, one switch for every game with one question at a time: 'always', 'wrong' (only after a wrong answer), 'never', 'stu' (the student chooses). Until somebody changes it:
  // the game show lets the student choose, Win or lose and the quiz explain after a wrong answer (the quiz: Sándor, 31 Dec 2026), the wheels always
  const EXD = fmt => fmt === 'bet' || fmt === 'quiz' ? 'wrong' : 'always';
  const gmCfg = st => { const c = ((HOME ? S.hg : T.gm) || {})[st.id] || {}; let fmt = st.game ? (c.fmt || 'quiz') : 'ww'; if (fmt === 'roulette' && !CASINO) fmt = 'wheel'; if (fmt === 'bet' && !CARDS) fmt = 'show'; const look = lookOf(fmt, c.look); return { fmt, n: c.n || 1, look, bonus: c.bonus === false ? false : c.bonus === 'good' ? 'good' : 'full', vis: !st.game || !st.game.vis || c.vis === 'off' ? 'off' : c.vis === 'all' ? 'all' : 'one', ex: !st.optionSets ? 'never' : HOME ? 'stu' : ['always', 'wrong', 'never', 'stu'].includes(c.ex) ? c.ex : fmt === 'show' ? 'stu' : EXD(fmt), ...(fmt === 'maze' ? { way: MAZE.way[c.way] ? c.way : 'steer', speed: MAZE.speed[c.speed] ? +c.speed : 0, foes: MAZE.foes[c.foes] && !(mzFlat(look) && (+c.foes < 1 || +c.foes > 3)) ? +c.foes : mzFlat(look) ? 2 : 0, fire: MAZE.fire[c.fire] ? c.fire : 'late', music: MAZE.music[c.music] ? c.music : 'ask', castSet: MAZE.cast[c.cast] ? c.cast : 'auto', cast: c.cast === 'adult' || c.cast === 'kid' ? c.cast : UNIT.adult === true ? 'adult' : 'kid' } : {}) }; };   // the wheel is always on the Plain look
  const gmKey = st => st._k || (st._k = st.game.defs.map(d => st.pairs.find(p => p[1] === d)[0]));   // teacher only
  const gmId = s => s.key + ':' + s.u;
  function gmNew(key, N, plain) {
    const order = [...Array(N).keys()];
    if (!plain) for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return { key, u: plain ? '0' : Math.random().toString(36).slice(2, 8), order, log: [], ack: 0, place: {}, sent: false, cur: null, rot: 0, landed: true, at: 0, go: !!plain, help: {}, bet: null, t0: null };   // go: false until the student presses Start
  }
  // the teacher can play a game alone ("Play it yourself"): the round lives only on this page; it is not sent, not saved and not in the record
  let trial = null, gmSent = null;
  // teacher: does the student's page really show what was sent? '' = yes
  let lateAt = 0, oldAt = 0;
  function lag() {
    if (!T.stage || cur === '*') return ''; const st = stageById(T.stage), c = st && isGame(st) ? gmCfg(st) : null;
    if (Date.now() - rAt > 9000) return R.at && Date.now() - R.at < 3 * 3600e3 ? 'lost' : 'none';
    if (VER && (R.ver || 0) < VER) { if (!oldAt) oldAt = Date.now(); if (Date.now() - oldAt > 8000) return 'old'; } else oldAt = 0;      // it should have loaded the new version by itself by now
    if (R.hid) return 'away'; if (!R.joined) return 'join';
    const ok = R.view === T.stage && (!c || c.fmt === 'ww' || ((R.gm || {})[T.stage] || {}).key === c.fmt + ':' + c.n);
    if (ok) { lateAt = 0; return ''; } if (!lateAt) lateAt = Date.now(); return Date.now() - lateAt < 2000 ? '' : 'late';
  }
  const LAG = { lost: 'The student is not connected', none: 'No student is connected yet', away: 'The student has left this page', join: 'The student has not pressed Join yet', late: 'The student does not see this task yet', old: 'The student\u2019s page is an older version' };
  function lagHtml(k) {
    const ago = Math.round((Date.now() - R.at) / 1000);
    return '<b>' + LAG[k] + '</b><span>' + ({ lost: 'Last seen ' + (ago < 90 ? 'less than two minutes' : Math.round(ago / 60) + ' minutes') + ' ago. The student\u2019s screen may show an older task. It catches up by itself when the connection is back.', none: 'What you open waits here until a student joins.', away: 'Another app or tab is open, or the phone screen is off. The task appears when the student comes back.', join: 'The task appears as soon as the student presses Join.', late: 'Sending it again \u2026', old: 'It looks different from what you see here. Ask the student to reload the page once; nothing is lost.' })[k] + '</span>';
  }
  const trialOn = st => ROLE === 'teacher' && !viewAs && !!trial && trial.id === st.id && gmCfg(st).fmt !== 'ww', player1 = () => ROLE === 'student' || !!trial;
  const gmSeen = st => HOME ? gmVerdict(st, S.gm[st.id], true) : ROLE === 'student' ? (G.gm || {})[st.id] : trial && trial.id === st.id ? gmVerdict(st, trial.s, true) : null;     // what the player's page knows: right and wrong so far
  const gmRound = st => ROLE === 'student' ? S.gm[st.id] : trial && trial.id === st.id ? trial.s : null;
  const gmKeep = () => { if (HOME) homeRounds(); if (ROLE === 'student') { save('S', S); push(0); } };
  const gmMode = st => ROLE === 'student' ? 'student' : viewAs ? 'preview' : trialOn(st) ? 'trial' : 'teacher';
  function gmEnsure(st, vd) {    // student: a fresh round whenever the teacher changes the game or restarts it
    const key = vd.fmt + ':' + vd.n; let s = gmRound(st);
    if (ROLE === 'teacher') { if (!s || s.key !== key) { s = trial.s = gmNew(key, st.game.defs.length); gmSel = null; } return s; }
    if (!s || s.key !== key) { s = S.gm[st.id] = gmNew(key, st.game.defs.length); gmSel = null; save('S', S); push(0); }
    return s;
  }
  // where a round stands, worked out from the student's moves and the teacher's verdicts (used on both pages)
  const SPEED = 20000;      // the bonus bar: twenty seconds
  function gmDerive(st, s, vd) {
    const N = st.game.defs.length, fmt = s.key.split(':')[0], mine = !!vd && vd.id === gmId(s);
    const v = mine && vd.v ? vd.v.slice(0, s.log.length) : [];
    const o = { fmt, N, v, res: {}, tries: {}, right: 0, wrong: 0, pending: s.log.length > v.length, max: N, done: false, lives: 3, cur: null, left: [], placed: 0 };
    s.log.forEach(([d, w], i) => { (o.tries[d] = o.tries[d] || []).push([w, i < v.length ? v[i] : -1]); });
    if (isQ(fmt) || isWh(fmt)) {
      v.forEach((x, i) => { o.res[s.log[i][0]] = x; x ? o.right++ : o.wrong++; });
      o.done = v.length >= N; o.cur = isQ(fmt) ? (s.ack < N ? s.order[s.ack] : null) : (s.landed ? s.cur : null);
    } else if (fmt === 'find') {
      const q = s.order.slice();
      v.forEach((x, i) => { const d = s.log[i][0], at = q.indexOf(d); if (at < 0) return; if (x) { o.res[d] = 1; o.right++; q.splice(at, 1); } else { o.wrong++; o.lives--; q.push(q.splice(at, 1)[0]); } });
      o.lives = Math.max(0, o.lives); o.done = !q.length || o.lives <= 0; o.cur = o.done ? null : q[0]; o.left = q;
    } else if (fmt === 'maze') {      // the first gate decides the score; a wrong gate shuts, and the student goes on to the right one
      const open = {}; v.forEach((x, i) => { const d = s.log[i][0]; if (o.res[d] === undefined) { o.res[d] = x; x ? o.right++ : o.wrong++; } if (x) open[d] = 1; });
      o.done = Object.keys(open).length >= N; o.cur = s.ack < N ? s.order[s.ack] : null;
    } else if (fmt === 'match') {
      const mk = mine && vd.mk; o.placed = Object.keys(s.place).length;
      if (mk) { for (let d = 0; d < N; d++) { o.res[d] = mk[d] ? 1 : 0; mk[d] ? o.right++ : o.wrong++; } o.done = !!s.sent; }
      o.pending = !!s.sent && !mk;
    }
    o.got = o.right;
    if (fmt === 'show') {          // 100 for a right answer, up to 50 for speed, 50 more from the third right answer in a row.
      // Double points, x2 and x3 work both ways, and equally: right +200 or +300, wrong \u2212200 or \u2212300 (Sándor, 31 Dec 2026). Speed and three in a row come on top and are never multiplied, so the numbers on the card are exact. The points never go below nought
      const bonusAt = n => (s.extra || []).forEach(x => { const [k, at] = Array.isArray(x) ? x : [x, 0]; if (at === n) o.pts = Math.max(0, o.pts + ((BONUS[k] || [])[2] || 0)); });
      o.pts = 0; let run = 0; bonusAt(0);
      v.forEach((x, i) => { const [, , ms, mul, risk] = s.log[i]; run = x ? run + 1 : 0; const speed = x ? Math.round(50 * Math.max(0, 1 - (ms || 0) / SPEED)) : 0, streak = x && run >= 3 ? 50 : 0, m = mul || 1; o.last = { x, speed, streak, mul: m, tot: x ? 100 * m + speed + streak : risk ? -Math.min(o.pts, 100 * m) : 0 }; o.pts += o.last.tot; bonusAt(i + 1); });
    } else if (fmt === 'bet') {    // everybody starts with 100 points; nobody is ever out: at nought the house lends 20
      o.pts = 100; v.forEach((x, i) => { const st0 = Math.min(o.pts, s.log[i][2] || 10); o.pts += x ? st0 : -st0; o.last = { x, stake: st0, lent: o.pts <= 0 }; if (o.pts <= 0) o.pts = 20; });
    }
    return o;
  }
  // teacher: mark the student's moves. Only right/wrong travels, plus the answer to an item that is already closed.
  function gmWhy(st, K, o, d, w) {      // Find the match and Match up: what the wrong choice means and why the right one wins, only for the list at the end
    const q = (st.optionSets || {})[K[d]], x = w && q && q.wrong.find(y => y[0] === w), i = K.indexOf(w), m = x ? x[2] : i >= 0 ? st.game.defs[i] : '';
    if (m) ((o.mw = o.mw || {})[d] = o.mw[d] || {})[w] = m; if (q && q.why) (o.y = o.y || {})[d] = q.why;
  }
  function gmVerdict(st, s, own) {
    const c = gmCfg(st), o = { fmt: c.fmt, n: c.n, look: c.look, bonus: c.bonus, vis: c.vis, ex: c.ex, ...(c.fmt === 'maze' ? { way: c.way, speed: c.speed, foes: c.foes, fire: c.fire, music: c.music, cast: c.cast } : {}) };
    if (c.fmt === 'ww' || !st.game) return o;
    const K = gmKey(st), ended = !own && !!T.ended[st.id];
    if (s && s.key === c.fmt + ':' + c.n) {
      o.id = gmId(s); o.k = {};
      o.v = s.log.map(([d, w]) => K[d] === w ? 1 : 0);
      if (c.fmt === 'match') { if (s.sent || ended) { o.mk = {}; K.forEach((w, d) => { o.mk[d] = s.place[d] === w ? 1 : 0; if (!o.mk[d]) { o.k[d] = w; if (s.place[d]) gmWhy(st, K, o, d, s.place[d]); else gmWhy(st, K, o, d); } }); } }
      else {
        s.log.forEach(([d], i) => { if ((c.fmt !== 'find' && c.fmt !== 'maze') || o.v[i]) o.k[d] = K[d]; });
        if (c.fmt !== 'find' && st.optionSets) {     // what the wrong choice means, why the best one wins, and the two options that "50:50" takes away
          s.log.forEach(([d, w], i) => { const q = st.optionSets[K[d]]; if (!q) return; const x = q.wrong.find(y => y[0] === w); if (!o.v[i] && x) { (o.m = o.m || {})[d] = x[2]; if (c.fmt === 'maze') ((o.mw = o.mw || {})[d] = o.mw[d] || {})[w] = x[2]; } if (q.why && (c.fmt !== 'maze' || o.v[i])) (o.y = o.y || {})[d] = q.why; const vi = (st.visual || {})[K[d]]; if (vi && c.fmt === 'show') (o.vi = o.vi || {})[d] = vi.idea; });
          const d = (s.help || {}).cut; if (d !== undefined && st.optionSets[K[d]]) o.cut = { [d]: st.optionSets[K[d]].wrong.filter((y, i) => i !== ((s.help.r || 0) % 3)).map(y => y[0]) };
        }
        if (c.fmt === 'find' && (ended || gmDerive(st, s, o).done)) { s.log.forEach(([d, w], i) => { if (!o.v[i]) gmWhy(st, K, o, d, w); }); K.forEach((w, d) => { o.k[d] = w; }); }
      }
    }
    if (ended) { o.k = {}; K.forEach((w, d) => { o.k[d] = w; }); }
    return o;
  }
  const gmLive = st => { const c = gmCfg(st), s = (R.gm || {})[st.id]; return st.game && c.fmt !== 'ww' && s && s.key === c.fmt + ':' + c.n ? s : null; };
  const gmAnswers = (st, s, D) => { const K = gmKey(st); return st.game.defs.map((d, i) => ({ def: d, key: K[i], his: D.fmt === 'match' ? (s.place[i] || '') : (D.tries[i] || []).map(t => t[0]).join(' \u2192 ') })); };
  // teacher: keep every finished round, so the score is saved without typing
  function gmRecord() {
    let news = false;
    for (const st of UNIT.stages) {
      const s = gmLive(st); if (!s) continue;
      const D = gmDerive(st, s, gmVerdict(st, s)); if (!D.done) continue;
      const h = (T.gmHist = T.gmHist || {})[st.id] = T.gmHist[st.id] || {};
      if (!h[gmId(s)]) { h[gmId(s)] = { fmt: D.fmt, ...(D.fmt === 'maze' && mzGreen(gmCfg(st).look) ? { garden: 1 } : {}), got: D.got, max: D.max, wrong: D.wrong, ...(D.pts === undefined ? {} : { points: D.pts }), at: Date.now(), answers: gmAnswers(st, s, D) }; news = true; }
    }
    if (news) save('T', T);
    return news;
  }
  const hhmm = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  // soft tones made here (no sound files); they only ever follow the student's own click
  let actx = null, gmSel = null, gmDrag = null, landT = 0, autoT = 0, finFor = '';
  const SND = HOME ? LS + ':snd' : 'gcu:snd';      // homework keeps its own settings, sound too
  const sndOn = () => !MIRROR && !BOARD && localStorage.getItem(SND) !== '0';
  /* the sounds of the games, all made here from tones and noise. bus(): one channel that can be faded out at once */
  let mbus = null, nbuf = null;
  function bus() {
    if (!actx) return null; if (actx.state === 'suspended') actx.resume();
    if (!mbus) { const cp = actx.createDynamicsCompressor(); mbus = actx.createGain(); mbus.gain.value = 1; mbus.connect(cp); cp.connect(actx.destination); }
    return mbus;
  }
  // real applause with a few cheers (public domain recordings, see looks/applause licence.txt); until it is loaded, the claps made from noise
  const CLAP = 'looks/applause.mp3'; let clapAb = null, clapBuf = null, clapEl = null, clapT = 0;
  function clapLoad() {
    if (clapEl || !player1()) return;
    try { clapEl = new Audio(CLAP); clapEl.preload = 'auto'; } catch (e) { return; }
    if (/^http/.test(location.protocol)) fetch(CLAP).then(x => x.ok ? x.arrayBuffer() : null).then(b => { clapAb = b; if (b && actx) return clapDec(); }).catch(() => { });
  }
  function clapDec() { return clapBuf ? Promise.resolve(clapBuf) : actx.decodeAudioData(clapAb.slice(0)).then(b => (clapBuf = b)); }
  function clapPlay(at, d, v, out) {
    const len = Math.min(4.5, d + 1), vol = Math.min(1, v * 5);
    if (clapAb) {
      clapDec().then(b => { const n = actx.createBufferSource(), g = actx.createGain(), a = Math.max(at, actx.currentTime); n.buffer = b; g.gain.setValueAtTime(vol, a); g.gain.setValueAtTime(vol, a + len * .55); g.gain.linearRampToValueAtTime(.0001, a + len); n.connect(g); g.connect(out); n.start(a); n.stop(a + len + .05); }).catch(() => { clapAb = null; });
      return true;
    }
    if (/^http/.test(location.protocol) || !clapEl || clapEl.error || clapEl.readyState < 2) return false;
    clearTimeout(clapT); clapT = setTimeout(() => { try { clapEl.currentTime = 0; clapEl.volume = vol; const q = clapEl.play(); if (q && q.catch) q.catch(() => { }); clapT = setTimeout(() => clapEl.pause(), len * 1000); } catch (e) { } }, Math.max(0, (at - actx.currentTime) * 1000));
    return true;
  }
  function hush() { clearTimeout(clapT); try { if (clapEl) clapEl.pause(); } catch (e) { } if (!mbus) return; const b = mbus; mbus = null; try { b.gain.setTargetAtTime(0, actx.currentTime, .07); setTimeout(() => b.disconnect(), 700); } catch (e) { } }
  function play(fn) {
    if (!player1() || !sndOn()) return; const out = bus(); if (!out) return;
    if (!nbuf) { nbuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const T0 = actx.currentTime + .03;
    const env = (g, t, d, v, a) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (a || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + d); };
    const n = (f, t, d, v, type, o) => { o = o || {}; const os = actx.createOscillator(), g = actx.createGain(), a = T0 + t; os.type = type || 'sine'; os.frequency.setValueAtTime(f, a); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, a + (o.in || d)); env(g, a, d, v, o.a); let last = os; if (o.lp) { const l = actx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(o.lp, a); l.frequency.exponentialRampToValueAtTime(Math.max(200, o.lp * .35), a + d); os.connect(l); last = l; } last.connect(g); g.connect(out); os.start(a); os.stop(a + d + .05); };
    const z = (t, d, v, type, f, to, q, att) => { const b = actx.createBufferSource(), l = actx.createBiquadFilter(), g = actx.createGain(), a = T0 + t; b.buffer = nbuf; b.loop = true; l.type = type; l.Q.value = q || .8; l.frequency.setValueAtTime(f, a); if (to) l.frequency.exponentialRampToValueAtTime(to, a + d); env(g, a, d, v, att); b.connect(l); l.connect(g); g.connect(out); b.start(a, Math.random()); b.stop(a + d + .05); };
    const S = { n, z,
      bell: (f, t, d, v) => { n(f, t, d, v); n(f * 2, t, d * .5, v * .3); n(f * 3.01, t, d * .28, v * .12); },
      brass: (fs, t, d, v) => fs.forEach(f => { n(f, t, d, v, 'sawtooth', { lp: 2600, a: .025 }); n(f * 1.006, t, d, v * .7, 'sawtooth', { lp: 2200, a: .03 }); }),
      drum: (t, v) => { n(150, t, .28, v, 'sine', { to: 48, in: .12 }); z(t, .07, v * .5, 'lowpass', 900); },
      snare: (t, v) => { z(t, .13, v, 'highpass', 1400); n(210, t, .08, v * .5, 'triangle'); },
      crash: (t, v, d) => z(t, d || 1.3, v, 'highpass', 5200, 3000, .5),
      claps: (t, d, v) => { if (clapPlay(T0 + t, d, v, out)) return; for (let k = 0; k < d * 42; k++) { const u = Math.random(); z(t + u * d, .035 + Math.random() * .03, v * (.4 + Math.random() * .6) * Math.min(1, 2.4 * (1 - u) + .15), 'bandpass', 900 + Math.random() * 1500, 0, 1.6, .003); } },
      whoosh: (t, d, v) => z(t, d, v, 'bandpass', 350, 2600, 1.1, d * .55) };
    try { fn(S); } catch (e) { }
  }
  // a riffle shuffle made of short puffs of noise: two halves run into each other faster and faster, then the pack is pushed together
  const riffle = (S, t) => { let a = t; for (let i = 0; i < 26; i++) { a += .034 - i * .0008; S.z(a, .022, .10 + (i % 3) * .035, 'bandpass', 2100 + (i * 733 % 1500), 0, .9, .002); } S.z(a + .05, .17, .2, 'bandpass', 1500, 600, .8, .03); S.n(170, a + .2, .06, .16, 'sine', { to: 90 }); };
  const THEME = {
    studio(S) {      // seven seconds in one piece. The first two: the curtain is down, a fanfare calls and a drum beat falls with every light; at 2.0 the curtain is open and the band walks up, three stabs, a bright chord, applause
      [[0, 294, .3], [.36, 294, .12], [.5, 294, .12], [.64, 392, .4], [1.06, 294, .16], [1.24, 392, .16], [1.42, 494, .62]].forEach(([t, f, d]) => { S.brass([f, f * 1.26, f * 1.5], t, d, .062); if (d > .14) S.n(f / 2, t, d, .09, 'sawtooth', { lp: 900, a: .02 }); });
      [0, .64, 1.42].forEach((t, i) => { S.n([98, 98, 73][i], t, .6, .42, 'sine', { to: 60, in: .3 }); S.z(t, .09, .16, 'lowpass', 700); }); S.crash(1.42, .11, 1.1); S.whoosh(1.15, .85, .15); [1568, 1976, 2349, 3136].forEach((f, i) => S.bell(f, 1.6 + i * .08, .6, .035));
      const go = 2, A = S; S = { n: (f, t, ...a) => A.n(f, t + go, ...a), z: (t, ...a) => A.z(t + go, ...a), bell: (f, t, ...a) => A.bell(f, t + go, ...a), brass: (f, t, ...a) => A.brass(f, t + go, ...a), snare: (t, ...a) => A.snare(t + go, ...a), drum: (t, ...a) => A.drum(t + go, ...a), crash: (t, ...a) => A.crash(t + go, ...a), claps: (t, ...a) => A.claps(t + go, ...a) };
      const b = .2; [131, 147, 165, 175, 196, 175, 165, 147, 131, 147, 165, 196].forEach((f, i) => S.n(f, i * b, .2, .2, 'triangle')); for (let i = 0; i < 12; i++) S.z(i * b, .04, i % 2 ? .05 : .09, 'highpass', 7000);
      [[330, 392, 523], [349, 440, 587], [392, 494, 659]].forEach((c, i) => { S.brass(c, [.8, 1.4, 2][i], .17, .05); S.snare([.8, 1.4, 2][i], .16); });
      S.brass([262, 330, 392, 523, 659], 2.4, 1.5, .05); S.drum(2.4, .4); S.crash(2.4, .12, 1.6); [1047, 1319, 1568, 2093].forEach((f, i) => S.bell(f, 2.5 + i * .09, .7, .05)); S.claps(2.7, 1.9, .16);
    },
    comic(S) {       // drums, a rising line and a heroic chord
      [0, .15, .3, .6, .75, .9].forEach(t => S.drum(t, .4)); [.45, 1.05].forEach(t => S.snare(t, .22));
      [196, 233, 294, 349, 392, 466].forEach((f, i) => S.brass([f], 1.2 + i * .13, .15, .08)); S.brass([233, 294, 349, 466, 587], 2.05, 1.7, .05); S.drum(2.05, .5); S.crash(2.05, .16, 1.6); S.n(300, 2.7, .7, .05, 'square', { to: 1500, lp: 3000 }); S.whoosh(2.7, 1, .16); S.drum(3.6, .3);
    },
    cards(S) {       // the cards are shuffled, a soft chord, and the view moves in
      riffle(S, 0); [466, 587, 698, 880].forEach((f, i) => S.bell(f, .95 + i * .05, 1.1, .05)); S.n(117, .95, .9, .16, 'triangle', { a: .02 }); S.whoosh(1.25, .85, .16);
    }
  };
  // how long the sound of an answer lasts in "Find the match", in milliseconds: the next clue comes when it ends. To change the pause, change it here;
  // the applause is cut to the same length there (elsewhere the player presses "Next", so it runs on)
  const ANSWER = { studio: { ok: 1500, no: 1150 }, comic: { ok: 1550, no: 1450 }, other: { ok: 1000, no: 700 } }, answerMs = (look, ok) => (ANSWER[look] || ANSWER.other)[ok ? 'ok' : 'no'];
  function sfx(kind, look, good, short) {
    const up = { library: [440, 554, 659, 880], night: [587, 880, 1175, 1480], daylight: [523, 659, 784, 1047], studio: [784, 988, 1175, 1568], cards: [587, 740, 880, 1175] }[look] || [523, 659, 784, 1047];
    play(S => {
      if (kind === 'pick') { S.n(1180, 0, .07, .11, 'triangle', { to: 880 }); S.z(0, .025, .1, 'highpass', 3000); S.n(590, .035, .1, .07, 'triangle'); return; }      // an option is tapped
      if (kind === 'think') {      // television studio: the lights come to rest with a soft click when question and options stand, then a very soft pulse while the player thinks. With the fast clock (good = true), in every look, it ticks
        const t0 = SWIM / 1000;
        if (good) { for (let t = t0; t < SPEED / 2000; t += .25) { const k = Math.round((t - t0) * 4); S.n(k % 2 ? 1250 : 1560, t, .045, .06, 'triangle'); if (k % 4 === 0) S.n(110, t, .2, .1, 'triangle', { a: .01 }); } return; }
        if (look !== 'studio') return; S.n(620, t0, .09, .06, 'triangle', { to: 420 }); S.z(t0, .03, .05, 'highpass', 2600);
        for (let i = 0; t0 + .8 + i < SPEED / 1000; i++) { const f = [147, 175, 220, 175][i % 4], t = t0 + .8 + i; S.n(f, t, .7, .034, 'triangle', { a: .06 }); S.n(f * 2, t, .5, .012, 'sine', { a: .06 }); } return;
      }
      if (kind === 'lock') { if (look === 'studio') return;      // no sound here: the drum roll sounded like a distant helicopter (Sándor, 30 Dec 2026)
        if (look === 'comic') { S.n(180, 0, 1.15, .09, 'square', { to: 760, lp: 2200, a: .1 }); [0, .3, .6, .9].forEach(t => S.drum(t, .28)); } else { S.z(0, .16, .16, 'bandpass', 1800, 900, 1); [.35, .7, 1.05].forEach(t => S.n(98, t, .16, .22, 'sine', { to: 70 })); } }
      else if (kind === 'ok') {
        if (look === 'studio') { up.forEach((f, i) => S.bell(f, i * .07, .5, .12)); S.brass([392, 494, 587, 784], .3, .5, .045); S.crash(.3, .1, .9); S.claps(.25, short ? ANSWER.studio.ok / 1000 - 1.25 : 1.5, .17); }
        else if (look === 'comic') { S.drum(0, .55); S.z(0, .44, .3, 'bandpass', 900, 300, .7); S.n(320, .05, .6, .1, 'square', { to: 1280, lp: 3600 }); S.drum(.44, .4); S.brass([349, 440, 523, 698], .44, 1.08, .05); }
        else if (look === 'cards') { for (let k = 0; k < 7; k++) { const f = 2300 + (k * 733 % 900); S.n(f, k * .06, .16, .07, 'triangle'); S.n(f * 1.48, k * .06, .1, .035); } S.brass([294, 370, 440], .16, .16, .06); S.brass([294, 370, 440, 587], .36, .85, .05); up.forEach((f, i) => S.bell(f, .36 + i * .07, .7, .08)); }
        else { up.slice(0, 3).forEach((f, i) => S.bell(f, i * .09, .7, .14)); }
      }
      else if (kind === 'no') {
        if (look === 'cards') { [[294, 0, .26], [277, .28, .26], [262, .56, .3], [220, .88, .75]].forEach(([f, t, d]) => { S.n(f, t, d, .13, 'triangle', { a: .02, lp: 1400 }); S.n(f / 2, t, d, .08, 'triangle', { a: .02 }); }); }
        else if (look === 'studio') { S.brass([233], 0, .24, .09); S.brass([220], .26, .24, .09); S.n(208, .52, .6, .11, 'sawtooth', { to: 165, lp: 1300, a: .03 }); }
        else if (look === 'comic') { S.n(420, 0, 1.1, .14, 'triangle', { to: 85 }); S.z(.84, .32, .3, 'lowpass', 700); S.drum(.88, .45); S.z(1.1, .34, .12, 'lowpass', 420); }
        else { S.n(262, 0, .24, .13, 'triangle'); S.n(208, .17, .4, .13, 'triangle'); }
      }
      else if (kind === 'caught') { S.n(420, 0, .5, .11, 'sawtooth', { to: 70, lp: 1500 }); S.drum(.4, .5); }      // the maze: caught, a crystal, one step
      else if (kind === 'gem') { [880, 1175, 1568].forEach((f, i) => S.bell(f, i * .07, .45, .09)); }
      else if (kind === 'step') { S.n(300, 0, .05, .05, 'triangle'); }
      else if (kind === 'between') {
        if (look === 'cards') return riffle(S, .05);
        S.whoosh(0, .75, look === 'studio' ? .09 : .2);
        if (look === 'studio') { [523, 659, 784, 1047, 880, 1047, 1319].forEach((f, i) => S.bell(f, .1 + i * .222, .45, .032 + (i === 6 ? .012 : 0))); }      // soft chimes, one for every second step of the running lights (9 steps a second)
        else if (look === 'comic') { S.drum(.6, .42); S.brass([233, 349], .62, .25, .06); S.snare(1, .16); }
        
        else up.forEach((f, i) => S.bell(f, .35 + i * .12, .9, .085));
      }
      else if (kind === 'deal') { [0, 1, 2, 3].forEach(i => { S.z(i * .14, .2, .2, 'bandpass', 2600, 900, .9, .1); S.z(.2 + i * .14, .04, .2, 'lowpass', 1300); S.n(140, .2 + i * .14, .05, .12, 'sine', { to: 80 }); }); }      // each card slides across the felt and lands
      else if (kind === 'flip') { [0, 1, 2, 3].forEach(i => S.z(i * .13, .07, .22, 'bandpass', 1900, 800, 1)); }
      else if (kind === 'slide') S.z(0, .24, .16, 'bandpass', 700, 1700, 1, .08);
      else if (kind === 'token') { [0, .06, .13].forEach((t, i) => { S.n(2500 + i * 370, t, .1, .09, 'triangle'); S.z(t, .03, .1, 'highpass', 4000); }); }
      else if (kind === 'stack') { for (let i = 0; i < 6; i++) { S.n(2200 + (i * 613 % 700), i * .045, .07, .08, 'triangle'); S.z(i * .045, .025, .12, 'highpass', 3600); } }      // a pile set down on the table
      else if (kind === 'pay') { for (let i = 0; i < 14; i++) { const t = .55 + i * .055 + (i % 3) * .008; S.n(2300 + (i * 733 % 900), t, .08, .075, 'triangle'); S.z(t, .025, .12, 'highpass', 3800); } }      // the house pays out
      else if (kind === 'rake') { S.z(.45, .7, .16, 'bandpass', 1500, 500, .8, .12); for (let i = 0; i < 9; i++) S.n(1700 + (i * 433 % 500), .5 + i * .065, .06, .05, 'triangle'); }      // the chips are swept away
      else if (kind === 'land') { S.bell(784, 0, .3, .13); S.bell(1175, .09, .5, .13); }
      else if (kind === 'end') {
        if (look === 'studio' || look === 'comic') { [[392, 523], [440, 587], [494, 659]].forEach((c, i) => { S.brass(c, i * .18, .16, .06); S.snare(i * .18, .15); }); S.brass([262, 392, 523, 659, 784], .56, 1.8, .045); S.crash(.56, .15, 1.8); S.drum(.56, .5); }
        else up.concat(up.map(f => f * 1.5)).forEach((f, i) => S.bell(f, i * .1, 1.4, .08));
        if (good) S.claps(.7, 2.4, .17); up.forEach((f, i) => S.bell(f * 2, 1 + i * .1, .9, .05));
      }
    });
  }
  // a few seconds of music made here (no sound files), one piece for each painted look; it follows the student's own tap on Start
  // the short score of a painted look: a real recording (Pixabay, see "game looks\scores from Pixabay"); if it cannot play, the tones below
  const SCORES = { daylight: 'looks/score-daylight.mp3', library: 'looks/score-library.mp3', night: 'looks/score-night.mp3' }, scoreEl = {};
  const scoreAb = {};      // the same recording as raw sound: it plays through the page's own sound channel, which phones don't hold back
  function scoreLoad(look) {
    if (!player1() || !SCORES[look] || scoreEl[look]) return;
    try { const a = new Audio(SCORES[look]); a.preload = 'auto'; a.volume = .8; scoreEl[look] = a; } catch (e) { }
    if (/^http/.test(location.protocol)) fetch(SCORES[look]).then(x => x.ok ? x.arrayBuffer() : null).then(b => { if (b) scoreAb[look] = b; }).catch(() => { });
  }
  function scoreStop() { hush(); for (const a of Object.values(scoreEl)) try { a.pause(); } catch (e) { } }
  function score(look) {
    if (!player1() || !sndOn()) return;
    if (THEME[look]) return play(THEME[look]);
    scoreLoad(look); const a = scoreEl[look]; if (!a) return scoreSynth(look);
    const plain = () => { try { a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => scoreSynth(look)); } catch (e) { scoreSynth(look); } };
    scoreStop(); const out = bus(), ab = scoreAb[look]; if (!ab || !out) return plain();
    actx.decodeAudioData(ab.slice(0)).then(b => { if (!ph || ph.k !== 'open') return; const n = actx.createBufferSource(), g = actx.createGain(); n.buffer = b; g.gain.value = .85; n.connect(g); g.connect(out); n.start(); }).catch(plain);
  }
  function scoreSynth(look) {
    if (!player1() || !sndOn() || !actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime + .05, out = actx.createGain(), dl = actx.createDelay(1), fb = actx.createGain(), lp = actx.createBiquadFilter(), wet = actx.createGain();
      out.gain.value = .9; dl.delayTime.value = .29; fb.gain.value = .36; lp.type = 'lowpass'; lp.frequency.value = 2600; wet.gain.value = .5;
      out.connect(actx.destination); out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(actx.destination);
      const nt = (f, t, d, vol, type, att) => {
        const os = actx.createOscillator(), g = actx.createGain(), a = t0 + t;
        os.type = type || 'sine'; os.frequency.value = f;
        g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + (att || .012)); g.gain.exponentialRampToValueAtTime(.0001, a + d);
        os.connect(g); g.connect(out); os.start(a); os.stop(a + d + .05);
      };
      const bell = (f, t, d, v) => { nt(f, t, d, v); nt(f * 2, t, d * .55, v * .3); nt(f * 3.01, t, d * .3, v * .12); };
      if (look === 'daylight') {           // bright and playful: a run up the scale that lands on a chord
        [[523, 0], [659, .16], [784, .32], [880, .48], [784, .64], [1047, .8], [1319, 1.04], [1175, 1.36], [1047, 1.6], [784, 1.84]].forEach(([f, t]) => bell(f, t, .42, .1));
        [[131, 0, .9], [196, 1.04, .9], [131, 2.2, 1.5]].forEach(([f, t, d]) => nt(f, t, d, .1, 'triangle', .03));
        [523, 659, 784, 1047].forEach((f, i) => bell(f, 2.2 + i * .035, 1.5, .075));
      } else if (look === 'library') {     // a slow, slightly mysterious waltz on soft bells
        [[440, 0], [659, .3], [523, .6], [494, .9], [698, 1.2], [587, 1.5], [415, 1.8], [659, 2.1], [494, 2.4]].forEach(([f, t]) => bell(f, t, .95, .085));
        [[110, 0, 1], [147, .9, 1], [165, 1.8, 1], [110, 2.7, 1.8]].forEach(([f, t, d]) => nt(f, t, d, .11, 'triangle', .12));
        [440, 523, 659, 880].forEach((f, i) => bell(f, 2.7 + i * .06, 1.8, .07));
      } else if (look === 'casino') {      // a small lounge flourish on soft bells: a walk up a ninth chord and a bright ending
        [[262, 0], [330, .2], [392, .4], [494, .6], [587, .8], [784, 1.1], [988, 1.35]].forEach(([f, t]) => bell(f, t, .7, .085));
        [[98, 0, .7], [123, .4, .7], [147, .8, .7], [98, 1.35, 1.9]].forEach(([f, t, d]) => nt(f, t, d, .11, 'triangle', .04));
        [392, 494, 587, 740, 988].forEach((f, i) => bell(f, 1.7 + i * .05, 1.7, .06));
      } else if (look === 'night') {       // wide and calm: a chord that opens slowly, with a few high sparks
        [[147, 0], [220, .3], [370, .6], [659, .9]].forEach(([f, t]) => nt(f, t, 3.4 - t, .075, 'sine', .9));
        [[988, 1.2], [1480, 1.7], [1319, 2.2], [1760, 2.7]].forEach(([f, t]) => bell(f, t, 1.1, .04));
      }
    } catch (e) { }
  }
  function wheelTicks() {                // the clicks of the wheel as it slows down
    if (!player1() || !sndOn() || !actx) return;
    try {
      const t0 = actx.currentTime, N = 34, T = 3.35;
      for (let k = 1; k <= N; k++) {
        const a = t0 + T * (1 - Math.cbrt(1 - k / (N + .6))), os = actx.createOscillator(), g = actx.createGain();
        os.type = 'square'; os.frequency.value = 1500; g.gain.setValueAtTime(.035, a); g.gain.exponentialRampToValueAtTime(.0001, a + .028);
        os.connect(g); g.connect(actx.destination); os.start(a); os.stop(a + .04);
      }
    } catch (e) { }
  }
  function wheelSvg(st, s, D) {
    const N = D.N, defs = st.game.defs, PAL = ['#1FA7A0', '#E5486D', '#5B4BDB', '#F2A93B', '#2E86E6', '#8E5BD9'], seg = 360 / N, rad = a => a * Math.PI / 180;
    const pt2 = (a, r) => (r * Math.sin(rad(a))).toFixed(2) + ' ' + (-r * Math.cos(rad(a))).toFixed(2);
    const fs = N <= 8 ? 11 : N <= 10 ? 10 : N <= 12 ? 9 : N <= 16 ? 7.6 : 6.6, lh = fs * 1.14, cw = fs * .5, r1 = 192, tn = Math.tan(rad(seg / 2));
    const startAt = y => Math.max(42, (Math.abs(y) + fs * .62) / tn + 4), cap = y => Math.max(6, Math.floor((r1 - startAt(y)) / cw));
    const wrap = txt => {                 // one, two or three lines, each as long as the slice allows at that place
      for (let L = 1; L <= 3; L++) {
        const ys = L === 1 ? [0] : L === 2 ? [-lh / 2, lh / 2] : [-lh, 0, lh], lines = ys.map(() => ''), words = txt.split(' '); let i = 0, w = 0;
        for (; w < words.length; w++) { while (i < L && (lines[i] ? lines[i] + ' ' + words[w] : words[w]).length > cap(ys[i])) i++; if (i >= L) break; lines[i] = lines[i] ? lines[i] + ' ' + words[w] : words[w]; }
        if (w >= words.length || L === 3) { if (w < words.length) lines[L - 1] = lines[L - 1].slice(0, cap(ys[L - 1]) - 1).replace(/\s+\S*$/, '') + '\u2026'; return lines.map((t, k) => [t, ys[k]]).filter(x => x[0]); }
      }
    };
    let lamps = ''; for (let i = 0; i < 32; i++) lamps += '<circle class="gwlamp' + (i % 2 ? ' b' : '') + '" cx="' + pt2(i * 11.25, 209).replace(' ', '" cy="') + '" r="3.4"/>';
    const hit = s.cur !== null && s.landed ? s.cur : null;
    let h = '<svg viewBox="-224 -224 448 448" role="img" aria-label="Wheel with ' + N + ' clues"><defs><radialGradient id="gwg" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></radialGradient><linearGradient id="gwr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE29A"/><stop offset=".5" stop-color="#C98B1E"/><stop offset="1" stop-color="#FFD772"/></linearGradient></defs><circle r="221" fill="url(#gwr)"/><circle r="201" fill="#22160A"/>' + lamps + '<g class="gwrot' + (hit !== null ? ' landed' : '') + '" style="transform:rotate(' + s.rot + 'deg)">';
    for (let j = 0; j < N; j++) {
      const a0 = j * seg, a1 = (j + 1) * seg, d = s.order[j], r = D.res[d], used = r !== undefined, mid = (a0 + a1) / 2;
      h += '<g class="gws' + (d === hit ? ' hit' : '') + (used ? ' used' : '') + '"><path d="M0 0L' + pt2(a0, 197) + 'A197 197 0 0 1 ' + pt2(a1, 197) + 'Z" fill="' + (used ? (r ? '#CFE9D8' : '#F3D3CE') : PAL[j === N - 1 && j % 6 === 0 ? 3 : j % 6]) + '" stroke="#fff" stroke-width="1.6"/>' +
        '<g transform="rotate(' + (mid - 90).toFixed(2) + ')" font-family="\'Segoe UI\',Roboto,Arial,sans-serif" font-weight="700" font-size="' + fs + '" fill="' + (used ? (r ? '#1F6B3E' : '#8E2A20') : '#fff') + '">' +
        wrap(defs[d]).map(([t, y]) => '<text x="' + startAt(y).toFixed(1) + '" y="' + y.toFixed(1) + '" dominant-baseline="central">' + esc(t) + '</text>').join('') +
        (used ? '<text x="30" y="0" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="800">' + (r ? '\u2713' : '\u2717') + '</text>' : '') + '</g></g>';
    }
    return h + '</g><circle r="197" fill="url(#gwg)" pointer-events="none"/><circle r="20" fill="url(#gwr)"/><circle r="12" fill="#fff"/></svg>';
  }
  // ---------- the moments between the questions ----------
  // ph: what the player's page is showing instead of a question: 'open' (the picture and its title), 'lock' (the answer is in, hold your breath),
  // 'between' (on to the next question), 'end' (the finale). It lives on this page only and never decides anything.
  let ph = null, phT = 0, bon = null;
  function phStop() { clearTimeout(phT); if (ph) push(0); ph = null; if (bon) bon.T.forEach(clearTimeout); bon = null; }
  function phEnd() { phStop(); gmRefresh(); }
  function phSet(k, id, ms) { clearTimeout(phT); ph = { k, id, at: Date.now(), ms }; phT = setTimeout(phEnd, ms); push(0); }
  const SUITS = ['M0 -10C6 -4 11 0 11 5C11 9 6 11 2 7C2 10 3 12 5 13H-5C-3 12 -2 10 -2 7C-6 11 -11 9 -11 5C-11 0 -6 -4 0 -10Z', 'M0 12C-8 4 -12 1 -12 -4C-12 -11 -3 -12 0 -5C3 -12 12 -11 12 -4C12 1 8 4 0 12Z', 'M0 -13L9 0L0 13L-9 0Z', 'M-1.5 5C-3 8 -8 9 -10.5 5C-12.500 1 -9 -3 -5.500 -2C-8 -6 -5 -12 0 -12C5 -12 8 -6 5.500 -2C9 -3 12.500 1 10.500 5C8 9 3 8 1.500 5C1.500 9 3 12 5 13H-5C-3 12 -1.500 9 -1.500 5Z'];
  // The cards are drawn as pictures. Phone browsers in dark mode repaint white areas and dark letters, some of them whatever the page asks for,
  // but they leave photos alone. What counts as a photo is guessed from the number of colours, and a white card has few. So each picture has a
  // strip of many colours on its right, which is cut off on the page (.gfw). The word also stays in the button as text, for screen readers.
  const SUIT = [1, 0, 2, 3], CW = 480, CH = 672, STRIP = 160, facePics = {};      // one suit for each card, in all four corners: hearts, spades, diamonds, clubs
  function cardPic(key, draw) {
    if (!facePics[key]) { const c = document.createElement('canvas'); c.width = CW + STRIP; c.height = CH; const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, CW + STRIP, CH); g.save(); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); draw(g); g.restore(); for (let y = 0; y < CH / 16; y++) for (let x = 1; x < STRIP / 16; x++) { const n = y * 10 + x; g.fillStyle = 'rgb(' + [n * 37 % 256, n * 83 % 256, n * 149 % 256] + ')'; g.fillRect(CW + x * 16, y * 16, 16, 16); } facePics[key] = c.toDataURL('image/png'); }
    return facePics[key];
  }
  const facePic = (w, i) => cardPic(i + w, g => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, CW, CH); g.fillStyle = i % 2 ? '#1B2230' : '#C8203F';
    [[66, 70, 1], [CW - 66, 70, 1], [66, CH - 70, -1], [CW - 66, CH - 70, -1]].forEach(([x, y, up]) => { g.save(); g.translate(x, y); g.scale(2.7, 2.7 * up); g.fill(new Path2D(SUITS[SUIT[i]])); g.restore(); });
    if (!w) return;
    const parts = w.match(/\S*?-+\s*|\S+\s*/g) || [w], font = px => g.font = '400 ' + px + 'px Georgia,"Noto Serif","Times New Roman",serif', wide = t => g.measureText(t.trim()).width;
    const lines = max => parts.reduce((l, x) => { if (l.length && wide(l[l.length - 1] + x) <= max) l[l.length - 1] += x; else l.push(x); return l; }, []);
    let px = 104, max = CW * .85, l; for (; px > 40; px -= 2) { font(px); l = lines(max); if (l.every(x => wide(x) <= max) && l.length * px * 1.14 <= (l.length > 2 ? 330 : 300) && (l.length < 4 || px <= 72)) break; }
    for (const n = l.length; max > 80; max -= 8) { const q = lines(max); if (q.length > n || q.some(x => wide(x) > max)) break; l = q; }      // lines of about the same length
    g.fillStyle = '#15181F'; g.textAlign = 'center'; g.textBaseline = 'middle'; l.forEach((x, k) => g.fillText(x.trim(), CW / 2, CH / 2 + (k - (l.length - 1) / 2) * px * 1.14));
  });
  const backPic = () => cardPic('back', g => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, CW, CH); g.save(); g.beginPath(); g.rect(26, 26, CW - 52, CH - 52); g.clip(); g.fillStyle = '#8E1F3F'; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = 'rgba(255,226,150,.42)'; g.lineWidth = 4; for (let x = -CH; x < CW + CH; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + CH, CH); g.moveTo(x, 0); g.lineTo(x - CH, CH); g.stroke(); } g.restore();
    [[84, '#F3D58A'], [75, '#8E1F3F'], [48, '#F3D58A']].forEach(([q, c]) => { g.fillStyle = c; g.beginPath(); g.arc(CW / 2, CH / 2, q, 0, TAU); g.fill(); });
  });
  const faceImg = (w, i) => '<span class="gfw" aria-hidden="true"><img class="gface" alt="" draggable="false" src="' + facePic(w, i) + '"></span>';
  const suitSvg = i => '<svg class="su su' + i + '" viewBox="-14 -14 28 28" aria-hidden="true"><path d="' + SUITS[i] + '"/></svg>';
  const burstSvg = fill => { let p = ''; const n = 16; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, R = i % 2 ? 74 + (i * 7 % 5) : 97 + (i * 13 % 9); p += (R * 1.35 * Math.sin(a)).toFixed(1) + ',' + (-R * .72 * Math.cos(a)).toFixed(1) + ' '; } return '<svg class="gburst" viewBox="-150 -84 300 168" preserveAspectRatio="none" aria-hidden="true"><polygon points="' + p + '" fill="#141414" transform="translate(5 5)"/><polygon points="' + p + '" fill="' + fill + '" stroke="#141414" stroke-width="5" stroke-linejoin="round"/></svg>'; };
  // the chips, drawn here. What can be bet follows what the student still has: up to three round sums, and always everything ("All in")
  const NICE = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000], STAKE = [['#C8283C', '#8E1626'], ['#2766C4', '#174486'], ['#1E8A4C', '#0F5E31'], ['#23252E', '#0C0D12']];
  const stakes = T => NICE.filter(v => v <= T * .6).slice(-3).concat(T);
  const stackSvg = (v, i, cls) => {      // a stack seen from above at an angle: the sum on the top chip, more chips for a bigger bet
    const [c, dk] = STAKE[i], h = 9 + i * 9, top = 52 - 9 - i * 9 + 14, e = (y, r, q) => 'M' + (60 - r) + ' ' + y + 'a' + r + ' ' + q + ' 0 0 0 ' + 2 * r + ' 0', gold = i === 3 ? '#F0C86E' : '#FFF8E8';
    let g = '<path d="M8 ' + (top + 26) + 'v' + h + 'a52 38 0 0 0 104 0v-' + h + 'z" fill="' + dk + '"/>';
    for (let k = 1; k <= i + 1; k++) g += '<path d="' + e(top + 26 + k * 9, 52, 38) + '" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.5"/>';
    for (const x of [22, 52, 82]) g += '<path d="M' + x + ' ' + (top + 26 + 38 * Math.sqrt(1 - ((x - 60) / 52) ** 2)).toFixed(1) + 'v' + h + 'L' + (x + 16) + ' ' + (top + 26 + h + 38 * Math.sqrt(1 - ((x - 44) / 52) ** 2)).toFixed(1) + 'v-' + h + 'z" fill="' + gold + '"/>';
    g += '<ellipse cx="60" cy="' + (top + 26) + '" rx="52" ry="38" fill="' + c + '"/><ellipse cx="60" cy="' + (top + 26) + '" rx="46" ry="33" fill="none" stroke="' + gold + '" stroke-width="10" stroke-dasharray="16 26"/><ellipse cx="60" cy="' + (top + 26) + '" rx="37" ry="26" fill="' + c + '" stroke="' + gold + '" stroke-width="2"/>';
    const n = String(v).length; return '<svg class="gstack ' + (cls || '') + '" viewBox="0 0 120 134" aria-hidden="true">' + g + '<text x="60" y="' + (top + 26) + '" dy=".35em" text-anchor="middle" font-family="Montserrat,sans-serif" font-weight="800" font-size="' + (n > 4 ? 20 : n > 3 ? 24 : n > 2 ? 29 : 34) + '" fill="#fff">' + v + '</text></svg>';
  };
  const bigCard = (w, i, look, ok) => '<div class="gbigc c' + Math.max(0, i) + (ok === true ? ' yes' : ok === false ? ' nay' : '') + '"><i>' + (look === 'cards' ? 'AKQJ'[Math.max(0, i)] + suitSvg(Math.max(0, i)) : 'ABCD'[Math.max(0, i)]) + '</i><span>' + esc(w) + '</span>' + (look === 'cards' ? '<em>' + 'AKQJ'[Math.max(0, i)] + suitSvg(Math.max(0, i)) + '</em><u>' + suitSvg(Math.max(0, i)) + '</u>' : '') + (ok === undefined ? '' : '<b class="gmk">' + (ok ? '\u2713' : '\u2717') + '</b>') + '</div>';
  // the card shuffle of the game show, after every third question: six cards in two rows, three good and three bad, are shown, turned over and shuffled; the player
  // follows one with the eyes and picks. Every round is harder than the one before. It runs on the player's own device from start to finish, so a slow connection
  // cannot spoil it, and it is honest: a card really is where the player saw it go. The teacher can leave the bad cards out, or switch it all off
  const BONUS = { p50: ['+50', 'points', 50], p100: ['+100', 'points', 100], p200: ['+200', 'points', 200], m50: ['\u221250', 'points', -50], m100: ['\u2212100', 'points', -100], m200: ['\u2212200', 'points', -200], fast: ['Hurry!', 'clock at double speed'], half: ['50:50', 'one more time'], vis: ['Picture', 'one more clue'], x2: ['\u00d7 2', 'points'], x3: ['\u00d7 3', 'points'] };
  const badCard = k => k[0] === 'm' || k === 'fast';
  // the face of a card is only its words and one of two colours: the green of a right answer for everything good, one red for every bad one. x2 and x3 are half green and half red, because they can go both ways
  const PACE = [[480, 8], [360, 12], [290, 16], [240, 20]];      // milliseconds for each move, and how many moves: one pair for each round
  // explanations (Sándor, 31 Dec 2026). Game show: a window after the answer, and closing it brings the next question. The other games with one question at a time: on the answer screen, with the button under it.
  // Where nothing is explained the next question comes by itself. The student's own choice ('1', 'wrong', '0') stays on the device, for this lesson only. Off means off, after a wrong answer too.
  // Find the match, Match up and Maze chase are never interrupted: they explain the mistakes in a list at the end
  const expOwn = () => MIRROR ? (MV.exp === false ? '0' : MV.exp === true ? '' : MV.exp || '') : localStorage.getItem(LS + ':exp') || '';
  const expMode = vd => vd.ex !== 'stu' ? vd.ex : ({ 0: 'never', 1: 'always', wrong: 'wrong' })[expOwn()] || EXD(vd.fmt);
  const expText = (vd, s, d) => !!((vd.m && vd.m[d]) || (vd.y && vd.y[d]) || (((s.help || {}).vis || []).includes(d) && vd.vi && vd.vi[d]));
  const expShow = (vd, s, d) => { const m = expMode(vd); if (m === 'never' || !expText(vd, s, d)) return false; return m === 'always' || !(vd.v || [])[s.log.findIndex(l => l[0] === d)]; };
  const EXPS = { always: 'on', wrong: 'after a mistake', never: 'off' };
  const expBtn = vd => vd.ex !== 'stu' ? '' : '<button type="button" class="gsnd gexs" data-g="exp" title="Explanations after every answer, only after a wrong one, or never">Explanations: ' + EXPS[expMode(vd)] + '</button>';
  // full screen, in the head of every game (Sándor, 31 Dec 2026). The page is enlarged, not the game box, because the box is drawn again after every answer and the browser would leave full screen.
  // body.gfull takes away everything round the game. Browsers that cannot do it (iPhones) don't show the button
  const canFull = () => MIRROR ? !!MV.full : !!document.fullscreenEnabled, isFull = () => MIRROR ? !!MV.fs : !!document.fullscreenElement;
  const setBtn = () => HOME ? '<button type="button" class="gsnd gset" data-g="set" title="Settings: the game, its look and its rules" aria-label="Settings"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg><span>Settings</span></button>' : '';
  const fullBtn = () => { if (!canFull()) return setBtn(); const on = isFull(), t = on ? 'Leave full screen' : 'Full screen'; return setBtn() + '<button type="button" class="gsnd gfsb" data-g="full" title="' + t + '" aria-label="' + t + '"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5') + '"/></svg><span>' + t + '</span></button>'; };
  if (!MIRROR) document.addEventListener('fullscreenchange', () => { document.body.classList.toggle('gfull', isFull()); push(0); gmRefresh(); });
  const sndBtn = () => { const on = sndOn() || (MIRROR && MV.snd), t = 'Sound: ' + (on ? 'on' : 'off'); return '<button type="button" class="gsnd gsdb" data-g="snd" title="Sound on or off" aria-label="' + t + '"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="' + (on ? 'M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11' : 'M17 9.5l5 5M22 9.5l-5 5') + '"/></svg><span>' + t + '</span></button>'; };
  const visLeft = (s, mode) => mode === 'all' ? 99 : mode === 'one' ? 1 + ((s.help || {}).visx || 0) - ((s.help || {}).vis || []).length : 0;
  function bonusCards(s, vd, r, last) {      // three good cards (one that multiplies, the helps that are used up, points) and three bad ones (the fast clock and two that cost points, more later in the game)
    const H = s.help || {}, good = [...(last ? ['x3', 'x2'] : [r === 1 ? 'x2' : 'x3']), ...(vd.vis === 'one' && visLeft(s, vd.vis) < 1 ? ['vis'] : []), ...(H.cut !== undefined ? ['half'] : []), 'p200', 'p100'].slice(0, 3);
    return [...good, ...(vd.bonus === 'good' ? ['p50', 'p100', 'p50'] : r === 1 ? ['fast', 'm50', 'm100'] : ['fast', 'm100', 'm200'])].sort(() => Math.random() - .5);
  }
  const BC = 3;      // cards in a row
  function bonPut(e, p) { e.style.setProperty('--x', p % BC); e.style.setProperty('--y', Math.floor(p / BC)); }
  function bonusStart(st, s, look, vd) {
    const r = s.ack / 3, N = st.game.defs.length, pool = bonusCards(s, vd, r, s.ack + 3 >= N), n = pool.length;
    clearTimeout(phT); ph = { k: 'bonus', id: gmId(s), at: Date.now(), ms: 9000 }; bon = { cards: pool, pos: pool.map((_, i) => i), open: false, look, risk: vd.bonus !== 'good', T: [] }; push(0);
    const at = (ms, f) => bon.T.push(setTimeout(f, ms)), mv = moveOn(), el = () => $$('.gbon .gcd', app), [step, many] = mv ? PACE[Math.min(r, PACE.length) - 1] : [900, 4], show = 3200;
    sfx('token', look);
    at(show, () => { el().forEach(e => e.classList.add('down')); bon.down = true; push(0); sfx('flip', look); });
    // first round: only neighbours change places, side by side or one above the other. Then every two cards can, also across; from the third round on two pairs at once
    const next = (a, b) => { const p = bon.pos[a], q = bon.pos[b], dx = Math.abs(p % BC - q % BC), dy = Math.abs(Math.floor(p / BC) - Math.floor(q / BC)); return dx + dy === 1; };
    let was = '';
    for (let i = 0; i < many; i++) at(show + 750 + i * step, () => {
      let o, k; do { o = pool.map((_, j) => j).sort(() => Math.random() - .5); k = o.slice(0, 2).sort().join(); } while (was === k || (r < 2 && !next(o[0], o[1]))); was = k;      // never the same two cards straight back
      const E = el();
      for (const [a, b] of r > 2 ? [[o[0], o[1]], [o[2], o[3]]] : [[o[0], o[1]]]) {
        const up = bon.pos[a] % BC === bon.pos[b] % BC; [bon.pos[a], bon.pos[b]] = [bon.pos[b], bon.pos[a]];
        [a, b].forEach((c, j) => { const e = E[c]; if (!e) return; e.style.setProperty('--sp', Math.round(step * .86) + 'ms'); e.style.zIndex = j ? 1 : 3; bonPut(e, bon.pos[c]); if (mv && e.animate) e.animate([{ translate: '0 0' }, { translate: up ? (j ? 18 : -18) + '% 0' : '0 ' + (j ? 12 : -16) + '%' }, { translate: '0 0' }], { duration: step * .86, easing: 'ease-in-out' }); });
      }
      push(0); sfx('slide', look);
    });
    at(show + 800 + many * step, () => { bon.open = true; el().forEach(e => { e.disabled = false; }); const m = $('.gbon .gcap', app); if (m) m.textContent = 'Now pick a card.'; push(0); });
  }
  // what can be won and lost with Double points, x2 and x3, without a word to read: the same on the card and on the button under the question
  const twoWay = (mul, risk) => '<i class="up">+' + 100 * mul + '</i><b>\u00d7 ' + mul + '</b>' + (risk ? '<i class="dn">\u2212' + 100 * mul + '</i>' : '');
  function bonusHtml() {
    const n = bon.cards.length, rows = Math.ceil(n / BC);
    return '<div class="gph gbon"><div class="gnx"><small>Card shuffle</small><b>Follow your favourite card!</b></div><div class="gcds" style="--c:' + BC + ';--rows:' + rows + ';aspect-ratio:' + BC * 5 + '/' + rows * 7 + '">' + bon.cards.map((k, i) => { const p = bon.pos[i], x = k[0] === 'x'; return '<button type="button" class="gcd' + (badCard(k) ? ' bad' : x ? ' two' : '') + '" data-g="bon" data-i="' + i + '" style="--x:' + p % BC + ';--y:' + Math.floor(p / BC) + '" disabled aria-label="Card"><span class="gcf">' + (x ? twoWay(+k[1], bon.risk) : '<b' + (/^[A-Z]/.test(BONUS[k][0]) ? ' class="wd"' : '') + '>' + BONUS[k][0] + '</b><small>' + BONUS[k][1] + '</small>') + '</span><span class="gcb"></span></button>'; }).join('') + '</div><p class="gcap" role="status">Watch closely \u2026</p></div>';
  }
  function bonusPick(st, vd, b) {
    if (!bon || !bon.open) return; bon.open = false; const s = gmRound(st), k = bon.cards[+b.dataset.i], x = k[0] === 'x', d = s && s.order[s.ack]; if (!s) return;
    // x2, x3 and the fast clock count for the next question only. A x2 or x3 waits there as a button: pressed or gone
    s.help = s.help || {}; s.extra = (s.extra || []).concat([[k, s.ack]]); if (k === 'half') delete s.help.cut; if (k === 'vis') s.help.visx = (s.help.visx || 0) + 1; if (k === 'fast') s.help.fast = d; if (x) s.help.mx = [d, +k[1], bon.risk ? 1 : 0, 0]; gmKeep();
    bon.won = +b.dataset.i; b.classList.remove('down'); b.classList.add('won'); $$('.gbon .gcd', app).forEach(e => { e.disabled = true; });
    const m = $('.gbon .gcap', app), nb = $('.gnob', app), lose = badCard(k); if (m) m.textContent = k === 'fast' ? 'Bad luck: the clock runs twice as fast!' : x ? 'You can play \u00d7 ' + k[1] + ' on the next question!' : (lose ? 'Bad luck: ' : 'You get: ') + BONUS[k][0] + (BONUS[k][2] ? ' ' : ', ') + BONUS[k][1] + (lose ? '.' : '!'); if (nb) nb.style.visibility = 'hidden'; sfx(lose ? 'no' : 'ok', bon.look, false, true);
    bon.T.push(setTimeout(() => { $$('.gbon .gcd', app).forEach(e => e.classList.remove('down')); if (bon) bon.down = false; push(0); }, 700));
    bon.T.push(setTimeout(() => bonusEnd(st), 2700));
  }
  function bonusEnd(st) { const s = gmRound(st); if (!bon || !s) return phEnd(); bon.T.forEach(clearTimeout); const look = bon.look; bon = null; phSet('between', gmId(s), 1900); hush(); sfx('between', look); gmRefresh(); }
  function phHtml(st, s, D, look, p) {
    const N = D.N, name = D.fmt === 'show' ? 'The Word Show' : GF[D.fmt][0], skip = '<button type="button" class="gskip" data-g="skip" aria-label="Skip"><span>Tap to skip</span></button>', q = s.ack + 1;
    if (p.k === 'open' && look === 'cards') return '<div class="gph groom"><div class="gtable"><div class="gemb"><div class="gfan" aria-hidden="true">' + [0, 1, 2, 3].map(i => '<span class="c' + i + '">' + faceImg('', i) + '</span>').join('') + '</div><b>Win or lose</b></div></div></div>' + skip;      // the whole table from further away; then the view moves in until the felt fills the screen
    if (p.k === 'open') return '<div class="gph"><div class="gsign">' + (look === 'comic' ? burstSvg('#FFE14D') : '') + '<small>' + (look === 'comic' ? 'The amazing' : look === 'studio' ? 'Live from the studio' : look === 'cards' ? 'Take a seat' : esc(UNIT.title)) + '</small><b>' + (look === 'comic' && D.fmt === 'show' ? 'Word Show!' : name) + '</b></div>' + (['comic', 'studio', 'cards'].includes(look) ? '<p class="gcap">' + (look === 'comic' ? 'In this issue: ' : '') + esc(UNIT.title) + '</p>' : '') + '</div>' + skip;
    if (p.k === 'lock') { const l = s.log[s.log.length - 1]; return '<div class="gph"><div class="grev wait">' + bigCard(l[1], st.game.quiz[l[0]].indexOf(l[1]), look) + '<p class="gcap">' + (look === 'comic' ? 'Will it hold?' : D.fmt === 'bet' ? 'Your bet: ' + l[2] : 'Is it the right answer?') + '</p></div></div>'; }
    if (p.k === 'bonus') return bonusHtml() + '<button type="button" class="gsnd gnob" data-g="skip">No bonus, thanks</button>';
    if (p.k === 'between') {
      const cap = (s.help || {}).fast === s.order[s.ack] && D.fmt === 'show' ? 'Double speed!' : look === 'comic' ? ['Meanwhile \u2026', 'Suddenly \u2026', 'A moment later \u2026', 'But wait \u2026'][q % 4] : q === N ? 'The last one' : look === 'studio' ? 'Get ready' : '';
      return '<div class="gph">' + (look === 'cards' ? '<div class="gdeck">' + [0, 1, 2, 3].map(i => '<span class="gback" style="--i:' + i + '"></span>').join('') + '</div>' : '') + '<div class="gnx">' + (cap ? '<small>' + cap + '</small>' : '') + '<b>' + (D.fmt === 'bet' ? 'Hand ' : 'Question ') + q + '</b></div></div>' + skip;
    }
    const good = D.got >= N * .75;
    return '<div class="gph"><div class="gsign fin">' + (look === 'comic' ? burstSvg(good ? '#FFE14D' : '#7FE3FF') : '') + '<small>' + (D.got === N ? 'Perfect!' : good ? 'Well played!' : 'The end') + '</small><b>' + (D.pts === undefined ? D.got + ' / ' + N : D.pts) + '</b><small>' + (D.pts === undefined ? 'right' : D.fmt === 'bet' ? 'in chips' : 'points') + '</small></div></div>' + skip;
  }
  // the student's game screen (also drawn, switched off, in the teacher's "Student view")
  function gmHtml(st, s, vd, D, ended, x) {
    const fmt = D.fmt, N = D.N, defs = st.game.defs, k = (vd && vd.k) || {};
    const look = x.look, live0 = !x.ro, name = gf(fmt, look)[0], pic = d => { const f = st.game.clues && st.game.clues[d]; return f ? '<img class="gpic" src="' + esc(f) + '" alt="' + esc(defs[d]) + '">' : ''; }, clue = d => { const g = st.game.gaps && st.game.gaps[d]; if (pic(d)) return '<span class="gcue">' + pic(d) + '</span>'; return '<span class="gcue">' + (g ? oneGap(esc(g), '<span class="ggap"></span>') : esc(defs[d])) + '</span>'; };
    const gapN = defs.filter((_, d) => st.game.gaps && st.game.gaps[d]).length, FIT = 'matches the definition', gi = d => gf(fmt, look)[1].replace(FIT, d == null ? (!gapN ? FIT : gapN === N ? 'completes the sentence' : 'fits') : st.game.gaps && st.game.gaps[d] ? 'completes the sentence' : FIT);      // the instruction names what the student really sees
    const mv = (MIRROR ? MV.cal : CALM.matches) ? '<button type="button" class="gsnd" data-g="move" title="This device asks pages to keep still. Switch it on to see the games move.">Movement: ' + (moveOn() ? 'on' : 'off') + '</button>' : '';
    if (s.go === false && !ended) return (fmt === 'maze' ? '<canvas class="dmhero" aria-hidden="true"></canvas>' : '') + '<div class="gopen">' + (look === 'cards' ? '<div class="gfan" aria-hidden="true">' + [0, 1, 2, 3].map(i => '<span class="c' + i + '">' + faceImg('', i) + '</span>').join('') + '</div>' : '') + '<p class="go1">' + (fmt === 'show' ? 'The Word Show' : name) + '</p><p class="go2">' + (fmt === 'quiz' || fmt === 'wheel' ? gi() : gf(fmt, look)[1]) + '</p><div class="gobtn"><button type="button" class="btn pri big gstart" data-g="start">Start playing</button><button type="button" class="gsnd" data-g="snd" title="Sound on or off">Sound: ' + (sndOn() || (MIRROR && MV.snd) ? 'on' : 'off') + '</button>' + fullBtn() + ((isQ(fmt) || isWh(fmt)) && st.game.quiz && vd.ex ? expBtn(vd) : '') + mv + '</div></div>';
    const curD = isQ(fmt) ? (s.ack < N ? s.order[s.ack] : null) : isWh(fmt) ? s.cur : D.cur;
    const dots = (fmt === 'match' ? defs.map((_, i) => D.res[i] === 1 ? 'ok' : D.res[i] === 0 ? 'no' : s.place[i] ? 'cur' : '') : s.order.map(d => D.res[d] === 1 ? 'ok' : D.res[d] === 0 ? 'no' : d === curD ? 'cur' : '')).map(c => '<i class="' + c + '"></i>').join('');
    const head = mid => '<div class="gmh"><b class="gmt">' + name + '</b><span class="gmp">' + mid + '</span><span class="gdots" aria-hidden="true">' + dots + '</span><span class="gms' + (x.fresh >= 0 && D.pts !== undefined ? ' hit' : '') + '">' + (D.pts === undefined ? 'Score ' + D.got + ' / ' + N : (fmt === 'bet' ? D.pts + (D.pts === 1 ? ' chip' : ' chips') : D.pts + ' points')) + '</span>' + sndBtn() + fullBtn() + mv + '</div>';
    if (x.phase) return phHtml(st, s, D, look, x.phase);
    const summary = () => '<div class="gdone"><p class="gbig">' + (D.pts === undefined ? D.got + ' / ' + N : D.pts + '<small>' + (fmt === 'bet' ? ' in chips' : ' points') + '</small>') + '</p><p class="gmsg">' + (D.pts === undefined ? '' : D.got + ' of ' + N + ' right. ') + (ended && !D.done ? 'Your teacher has ended the game. Here are the answers.' : D.got === N ? (D.pts === undefined ? 'All ' + N + ' right.' : 'A perfect round!') : fmt === 'find' && D.lives <= 0 ? 'No lives left. Here are the answers.' : 'Finished. Here are the answers.') + '</p><table class="gsum">' +
      defs.map((d, i) => '<tr class="' + (D.res[i] === 1 ? 'ok' : D.res[i] === 0 || D.done ? 'no' : '') + '"><td>' + (D.res[i] === 1 ? '\u2713' : D.res[i] === 0 || D.done ? '\u2717' : '\u00b7') + '</td><td><b>' + esc(k[i] || '\u2014') + '</b></td><td>' + (pic(i) || esc(d)) + '</td></tr>').join('') + '</table>' + (fmt === 'find' || fmt === 'maze' ? miss() : '') +
      (ended ? '' : '<button type="button" class="btn pri big" data-g="again">Play again</button>') + '</div>';
    const miss = () => {      // the mistakes, explained: only when the round is over
      const L = defs.map((_, d) => {
        const wr = fmt === 'match' ? (D.res[d] === 0 ? [s.place[d]].filter(Boolean) : null) : [...new Set((D.tries[d] || []).filter(t => t[1] === 0).map(t => t[0]))]; if (!wr || (fmt !== 'match' && !wr.length)) return '';
        const M = (vd.mw || {})[d] || {}, said = wr.filter(w => M[w]), y = (vd.y || {})[d]; if (!said.length && !y) return '';
        return '<li><p class="gmq">' + clue(d) + '</p><p class="gmr">\u2713 <b>' + esc(k[d] || '') + '</b>' + (y ? '<span>' + esc(y) + '</span>' : '') + '</p>' + said.map(w => '<p class="gmw">\u2717 <b>' + esc(w) + '</b><span>means: ' + esc(M[w]) + '</span></p>').join('') + '</li>';
      }).filter(Boolean);
      return L.length ? '<section class="gmiss"><h3>' + (L.length === 1 ? 'Your mistake, explained' : 'Your mistakes, explained') + '</h3><ul>' + L.join('') + '</ul></section>' : '';
    };
    const wait = x.late ? 'Waiting for your teacher\u2019s page \u2026' : 'Checking \u2026';
    const optHtml = (w, i, d, cls, off, mark) => '<button type="button" class="gopt' + cls + '" data-g="opt" data-d="' + d + '" data-w="' + esc(w) + '"' + (off ? ' disabled' : '') + '>' + (look === 'cards' ? faceImg(w, i) : '<i>' + 'ABCD'[i] + '</i> ') + '<span>' + esc(w) + '</span>' + (mark || '') + '</button>';
    const learn = (d, pick) => (vd.m && vd.m[d] ? '<span class="glearn"><b>' + esc(pick) + '</b> means: ' + esc(vd.m[d]) + '</span>' : '') + (vd.y && vd.y[d] ? '<span class="glearn">' + esc(vd.y[d]) + '</span>' : '');
    const goOn = l => '<button type="button" class="gskip gon" data-g="next" aria-label="' + l + '"></button>';      // nothing to read, no button: the next question comes by itself, and a tap anywhere brings it at once (Sándor, 31 Dec 2026)
    // one hand of cards after the bet: the same four cards from the moment they turn over until the chips are paid out or taken away
    const handPanel = d => {
      const t = D.tries[d], pick = t && t[0][0], ver = t ? t[0][1] : null, done = ver === 0 || ver === 1, L = D.last || {}, now = x.fresh >= 0 ? ' now' : '', n = done ? L.stake : s.bet ? s.bet[1] : 0, si = s.bet && s.bet[2] !== undefined ? s.bet[2] : 0, tell = done && expShow(vd, s, d), nxt = s.ack === N - 1 ? 'See my score' : 'Next hand';
      const mk = ok => '<b class="gmk ' + (ok ? 'yes' : 'nay') + '">' + (ok ? '\u2713' : '\u2717') + '</b>';
      return '<div class="gq ghand' + (done ? (ver ? ' won' : ' lost') + now : t ? ' wait' : '') + '"><p class="gdef">' + clue(d) + '</p><div class="gopts' + (!t && x.dealt ? ' flip' : '') + '">' + st.game.quiz[d].map((w, i) => {
        const mine = w === pick, right = done && (ver ? mine : k[d] === w);
        return optHtml(w, i, d, mine ? (done ? (ver ? ' ok' : ' no') : ' sel') : right ? ' right' : done ? ' dim' : '', t || ended, done && (mine || right) ? mk(right) : '');
      }).join('') + '</div><div class="gside"><div class="gpay' + (!t && x.dealt ? ' put' : '') + '">' + (n ? stackSvg(n, si, 'stk') + (ver === 1 ? '<span class="gwn">' + stackSvg(n, si, 'win') + '<i class="gbst"></i></span>' : '') : '') + '</div>' +
        (done ? '<p class="gline"><b>' + (ver ? 'You win +' : 'You lose \u2212') + n + '</b></p>' + (L.lent ? '<p class="glearn">No chips left! The house lends you 20.</p>' : '') + (tell ? learn(d, pick) + '<button type="button" class="btn pri big" data-g="next">' + nxt + '</button>' : '') + (expText(vd, s, d) ? expBtn(vd) : '')
          : t && x.late ? '<p class="gwait">' + wait + '</p>' : '') + '</div></div>' + (done && !tell ? goOn(nxt) : '');
    };
    const visImg = d => { const p = (st.game.vis || [])[d]; return p ? '<img class="gvi" src="' + esc(p.img) + '" alt="' + esc(p.alt) + '" draggable="false">' : ''; };
    const showPanel = d => {       // the game show and the card game: one big moment at a time
      const t = D.tries[d], last = s.log[s.log.length - 1], L = D.last || {}, i = t ? st.game.quiz[d].indexOf(t[0][0]) : -1, lastQ = s.ack === N - 1;
      if (fmt === 'bet' && (t || (s.bet && s.bet[0] === d))) return handPanel(d);
      if (t && t[0][1] === -1) return '<div class="grev wait">' + bigCard(t[0][0], i, look) + '<p class="gwait">' + wait + '</p></div>';
      if (t) {
        const ok = t[0][1] === 1, word = look === 'comic' ? (ok ? ['ZING!', 'BOOM!', 'WOW!', 'YES!'] : ['OOPS!', 'CLUNK!', 'UH-OH!'])[s.ack % (ok ? 4 : 3)] : fmt === 'bet' ? (ok ? 'You win!' : 'You lose') : ok ? ['Correct!', 'That\u2019s right!', 'Yes!'][s.ack % 3] : 'Not this time';
        const row = (l, v, c) => '<tr' + (c ? ' class="' + c + '"' : '') + '><td>' + l + '</td><td>' + v + '</td></tr>';
        const pic = ((s.help || {}).vis || []).includes(d) && vd.vi && vd.vi[d] ? '<span class="glearn gvl">' + visImg(d) + '<span><b>The picture:</b> ' + esc(vd.vi[d]) + '</span></span>' : '', win = fmt === 'show' && expShow(vd, s, d), nxt = lastQ ? 'See my score' : fmt === 'bet' ? 'Next hand' : 'Next question';
        // the window opens when the points have been seen; painted again, it carries on from where it was
        const exp = win ? '<div class="gex" style="--d:' + (1500 - Math.max(0, Date.now() - (x.exAt || 0))) + 'ms"><div class="gexw" role="dialog" aria-label="Explanation"><button type="button" class="gexx" data-g="next" aria-label="Close and go on">\u00d7</button><p class="gexh"><b class="gmk ' + (ok ? 'yes' : 'nay') + '">' + (ok ? '\u2713' : '\u2717') + '</b><span>' + (ok ? esc(t[0][0]) : 'The right answer: <b>' + esc(k[d] || '') + '</b>') + '</span></p><p class="gexq">' + clue(d) + '</p>' + learn(d, t[0][0]) + pic + '<div class="gexf"><button type="button" class="btn pri big" data-g="next">' + nxt + '</button>' + expBtn(vd) + '</div></div></div>' : '';
        return '<div class="grev ' + (ok ? 'yes' : 'nay') + '"><p class="gword">' + (look === 'comic' ? burstSvg(ok ? '#FFE14D' : '#FF7A6B') : '') + '<span>' + word + '</span></p><div class="gres">' + bigCard(t[0][0], i, look, ok) + '<div class="gside">' +
          (fmt === 'show' ? (ok ? '<table class="gpts">' + row('Right answer' + (L.mul > 1 ? ' \u00d7 ' + L.mul : ''), 100 * L.mul) + row('Speed', '+' + L.speed) + (L.streak ? row('Three in a row', '+50') : '') + row('This question', L.tot, 'tot') + '</table>' : L.tot < 0 ? '<table class="gpts">' + row('Wrong answer \u00d7 ' + L.mul, '\u2212' + -L.tot, 'tot') + '</table>' : '') : '') +
          (ok ? '' : '<p class="gright">\u2713 The right answer: <b>' + esc(k[d] || '') + '</b></p>') + (fmt === 'show' ? '' : learn(d, t[0][0]) + pic) + '</div></div><p class="gsmall">' + clue(d) + '</p>' + (win ? '' : fmt === 'show' ? (expText(vd, s, d) ? '<div class="gexf">' + expBtn(vd) + '</div>' : '') + goOn(nxt) : '<div class="gexf"><button type="button" class="btn pri big" data-g="next">' + nxt + '</button></div>') + '</div>' + exp;
      }
      const def = '<p class="gdef' + (x.newDef ? ' in' : '') + '">' + clue(d) + '</p>';
      if (fmt === 'bet' && !(s.bet && s.bet[0] === d)) {
        return '<div class="gq gdeal' + (x.newDef ? ' deal' : '') + '">' + def + '<div class="gopts gbacks">' + [0, 1, 2, 3].map(i => '<span class="gback" style="--i:' + i + '"></span>').join('') + '</div><div class="gstake"><p class="gask">Choose your bet</p><div class="gchips">' +
          stakes(D.pts).map((v, i, l) => { const all = i === l.length - 1; return '<button type="button" class="gtok' + (all ? ' all' : '') + '" data-g="bet" data-d="' + d + '" data-v="' + v + '" aria-label="' + (all ? 'All in: ' : 'Bet ') + v + '">' + stackSvg(v, all ? 3 : i) + (all ? '<small>All in</small>' : '') + '</button>'; }).join('') + '</div></div></div>';
      }
      const cut = (vd.cut && vd.cut[d]) || [], H = s.help || {}, fast = H.fast === d, SP = fast ? SPEED / 2 : SPEED, el = s.t0 && s.t0[0] === d ? Math.min(SP, Date.now() - s.t0[1]) : 0;
      const seeing = (H.vis || []).includes(d), can = !!(st.game.vis || [])[d] && vd.vis && vd.vis !== 'off', mx = H.mx && H.mx[0] === d ? H.mx : null, two = (g, mul, risk, on, off) => '<button type="button" class="gx2' + (on ? ' on' : '') + (g === 'mx' && x.newDef ? ' new' : '') + '" data-g="' + g + '" data-d="' + d + '" aria-pressed="' + !!on + '" aria-label="' + (mul === 3 ? 'Triple' : 'Double') + ' points: right plus ' + 100 * mul + (risk ? ', wrong minus ' + 100 * mul : '') + '"' + (off ? ' disabled' : '') + '>' + twoWay(mul, risk) + '</button>';
      if (can && live0) { const im = new Image(); im.src = st.game.vis[d].img; }      // fetched early, so that it is there at once
      return '<div class="gq' + (seeing ? ' withv' : '') + '">' + (fast ? '<p class="gmx bad">Hurry! Double speed</p>' : '') + '<div class="gtop">' + def + (seeing ? '<figure class="gvis' + (x.newVis ? ' in' : '') + '">' + visImg(d) + '</figure>' : '') + '</div>' + (fmt === 'show' ? '<div class="gbar' + (fast ? ' fast' : '') + '" title="Speed bonus"><i style="animation-duration:' + SP + 'ms;animation-delay:-' + el + 'ms"></i></div>' : '') +
        '<div class="gopts">' + st.game.quiz[d].map((w, i) => optHtml(w, i, d, cut.includes(w) ? ' cut' : '', ended || cut.includes(w))).join('') + '</div>' +
        (fmt === 'show' ? '<div class="ghelp"><button type="button" class="gsnd" data-g="cut" data-d="' + d + '"' + (H.cut !== undefined ? ' disabled' : '') + ' title="Two wrong answers go away">50:50</button>' + (can ? '<button type="button" class="gsnd' + (seeing ? ' on' : '') + '" data-g="vis" data-d="' + d + '"' + (seeing || visLeft(s, vd.vis) < 1 ? ' disabled' : '') + ' title="A picture that may give you an idea">Picture clue</button>' : '') +
          (mx ? two('mx', mx[1], mx[2], mx[3]) : two('dbl', 2, vd.bonus !== 'good', H.dbl === d, H.dbl !== undefined && H.dbl !== d)) + '</div>' : '') + '</div>';      // a card that was won stands in the place of Double points
    };
    const qpanel = (d, nextAct, nextLabel) => {
      const t = D.tries[d], pick = t && t[0][0], ver = t ? t[0][1] : null, tell = ver !== null && ver !== -1 && expShow(vd, s, d), btn = tell || isWh(fmt);      // the wheel keeps its button: spinning is the player's move
      return '<div class="gq"><p class="gdef' + (x.newDef ? ' in' : '') + '"><span class="gcol">' + (fmt === 'quiz' ? '<small class="gin">' + gi(d) + '</small>' : '') + clue(d) + '</span></p><div class="gopts">' + st.game.quiz[d].map((w, i) =>
        optHtml(w, i, d, (pick === w ? ' sel' + (ver === 1 ? ' ok' : ver === 0 ? ' no' : '') : '') + (ver === 0 && k[d] === w ? ' right' : ''), t || ended)).join('') + '</div><div class="gfb">' +
        (!t ? '' : ver === -1 ? '<span class="gwait">' + wait + '</span>' : (ver ? '<span class="gok">\u2713 Right</span>' : '<span class="gno">\u2717 Not this time' + (k[d] ? ': it is <b>' + esc(k[d]) + '</b>' : '') + '</span>') + (tell ? learn(d, pick) : '') + (expText(vd, s, d) ? expBtn(vd) : '') + (btn ? '<button type="button" class="btn pri" data-g="' + nextAct + '">' + nextLabel + '</button>' : '')) + '</div></div>' + (t && ver !== -1 && !btn ? goOn(nextLabel) : '');
    };
    if (fmt === 'quiz') {
      if (ended || s.ack >= N) return head('Finished') + summary();
      return head('Question ' + (s.ack + 1) + ' of ' + N) + '<p class="gmi">' + gi(s.order[s.ack]) + '</p>' + qpanel(s.order[s.ack], 'next', s.ack === N - 1 ? 'See my score' : 'Next');
    }
    if (isShow(fmt)) {
      if (ended || s.ack >= N) return head('Finished') + summary();
      return head((fmt === 'bet' ? 'Hand ' : 'Question ') + (s.ack + 1) + ' of ' + N) + showPanel(s.order[s.ack]);
    }
    if (fmt === 'maze') {
      if (ended || s.ack >= N) return head('Finished') + summary();
      const d = s.order[s.ack], tr = D.tries[d] || [];
      return head('Clue ' + (s.ack + 1) + ' of ' + N) + (x.ro ? '<div class="gq"><p class="gdef">' + clue(d) + '</p><div class="gopts">' + st.game.quiz[d].map((w, i) => { const t = tr.find(y => y[0] === w); return optHtml(w, i, d, !t ? '' : t[1] === 1 ? ' ok' : t[1] === 0 ? ' no' : ' sel', true); }).join('') + '</div></div>' : '<div class="dmhost"></div>');
    }
    if (fmt === 'find') {
      const hd = x.hold; if (ended || (D.done && !hd)) return head('Finished') + summary();
      const solved = {}, last = s.log[s.log.length - 1]; s.log.forEach(([d, w], i) => { if (D.v[i] === 1) solved[w] = 1; });
      return head(D.left.length + ' to go') + '<p class="gmi">' + GF.find[1] + '</p><div class="gband"><p class="gdef' + (hd ? (hd.ok ? ' hok' : ' hno') + (D.done || D.cur === hd.d ? '' : ' out') : x.newDef ? ' in' : '') + '"' + (hd ? ' style="--hold:' + hd.ms + 'ms"' : '') + '>' + (pic(hd ? hd.d : D.cur) || esc(defs[hd ? hd.d : D.cur])) + '</p><span class="glives" title="Lives left: ' + D.lives + '"><small>Lives</small>' + '\u2665'.repeat(D.lives) + '<i>' + '\u2665'.repeat(3 - D.lives) + '</i></span></div>' +
        (D.pending ? '<p class="gwait">' + wait + '</p>' : '') + '<div class="gtiles">' + st.game.words.map(w => solved[w]
          ? '<button type="button" class="gtile gone" disabled>\u2713 ' + esc(w) + '</button>'
          : '<button type="button" class="gtile' + (D.pending && last[1] === w ? ' wait' : '') + (hd && !hd.ok && hd.w === w ? ' bad' : '') + '" data-g="tile" data-w="' + esc(w) + '"' + (D.pending || hd ? ' disabled' : '') + '>' + esc(w) + '</button>').join('') + '</div>';
    }
    if (fmt === 'match') {
      const used = Object.values(s.place), lock = s.sent || ended, tray = st.game.words.filter(w => !used.includes(w));
      return head(D.placed + ' of ' + N + ' placed') + '<p class="gmi">' + GF.match[1] + '</p><div class="gmatch' + (gmSel && !x.ro && !lock ? ' picking' : '') + '"><div class="gtray">' +
        (tray.length ? tray.map(w => '<button type="button" class="gtile' + (gmSel === w && !x.ro ? ' sel' : '') + '" data-g="tile" data-w="' + esc(w) + '"' + (lock ? ' disabled' : ' draggable="true"') + '>' + esc(w) + '</button>').join('') : '<span class="gnone">All placed.</span>') + '</div><ol class="gdefs">' +
        defs.map((d, i) => '<li><button type="button" class="gbox' + (s.place[i] ? ' filled' : '') + (D.res[i] === 1 ? ' ok' : D.res[i] === 0 ? ' no' : '') + '" data-g="box" data-d="' + i + '"' + (lock ? ' disabled' : '') + '>' + (s.place[i] ? esc(s.place[i]) : '&nbsp;') + '</button><span class="gdtxt">' + (pic(i) || esc(d)) + '</span>' + (k[i] && k[i] !== s.place[i] ? '<span class="key">' + esc(k[i]) + '</span>' : '') + '</li>').join('') + '</ol></div>' + (D.done ? miss() : '') + '<div class="gfoot">' +
        (D.done ? '<span class="tag">\u2713 Sent</span><span class="score">Score: ' + D.got + ' / ' + N + '</span>' + (ended ? '' : '<button type="button" class="btn" data-g="again">Play again</button>')
          : s.sent ? '<span class="gwait">' + wait + '</span>'
            : ended ? '' : '<button type="button" class="btn pri big" data-g="send"' + (D.placed ? '' : ' disabled') + '>Send</button>') + '</div>';
    }
    if (fmt === 'wheel') {
      if (ended || (D.done && s.cur === null)) return head('Finished') + summary();
      const left = N - Object.keys(D.tries).length;
      return head(left + ' to go') + '<p class="gmi">' + gi(s.cur !== null && s.landed ? s.cur : null) + '</p><div class="gwheel' + (s.cur !== null && s.landed ? ' q' : '') + '"><div class="gwl"><div class="gwbox"><i class="gwptr"></i>' + wheelSvg(st, s, D) + '</div>' +
        (s.cur === null ? '<button type="button" class="btn pri big" data-g="spin">Spin</button>' : '') + '</div><div class="gwr">' +
        (s.cur === null ? '<p class="gwmsg">Spin the wheel. The clue it stops on is yours.</p>' : !s.landed ? '<p class="gwmsg">\u2026</p>' : qpanel(s.cur, D.done ? 'next' : 'spin', D.done ? 'See my score' : 'Spin again')) + '</div></div>';
    }
    if (fmt === 'roulette') {
      const mute = ROLE === 'student' && !sndOn();   // the host speaks; the speech bubble only stands in when there is no sound
      const host = (pose, say, key) => '<div class="rlhost" data-say="' + key + '">' + (mute ? '<p class="rlsay" aria-live="polite">' + say + '</p>' : '') + '<img class="rlcr' + (x.pose !== pose ? ' in' : '') + '" data-pose="' + pose + '" src="looks/croupier-' + pose + '.webp" alt="The host of the table"></div>';
      if (ended || (D.done && s.cur === null)) return head('Finished') + '<div class="rlfin">' + host(D.got >= N * .75 ? 'cheering' : 'waiting', D.got === N ? 'A perfect table. Bravo!' : D.got >= N * .75 ? 'Well played! Thank you for the game.' : 'Thank you for the game.', D.got === N ? 'perfect' : D.got >= N * .75 ? 'goodgame' : 'thanks') + summary() + '</div>';
      const left = N - Object.keys(D.tries).length, j = s.cur === null ? -1 : s.order.indexOf(s.cur), num = j < 0 ? 0 : rlNum(j, N), t = s.cur === null ? null : D.tries[s.cur], ver = t ? t[0][1] : null;
      const pose = s.cur === null ? 'waiting' : !s.landed ? 'spinning' : !t || ver === -1 ? 'pointing' : ver ? 'cheering' : 'sympathising';
      const say = s.cur === null ? (s.log.length ? 'Ready when you are.' : 'Welcome to the table! Press Spin and the ball will choose your clue.') : !s.landed ? 'Round and round it goes \u2026' : !t ? 'Number <b>' + num + '</b>! Here is your clue.' : ver === -1 ? 'Number <b>' + num + '</b> \u2026 let me check.' : ver ? 'Number <b>' + num + '</b>: well played!' : 'So close. ' + (D.done ? 'That was the last one.' : 'The next spin is yours.');
      const key = s.cur === null ? (s.log.length ? 'ready' : 'welcome') : !s.landed ? 'roll' : !t ? 'clue:' + num : ver === -1 ? 'check' : ver ? 'right' : D.done ? 'wronglast' : 'wrongnext';
      return head(left + ' to go') + '<div class="rl' + (s.cur !== null && s.landed ? ' q' : '') + '"><div class="rlw">' + rlWheelHtml(st, s, D, x) + (s.cur === null ? '<button type="button" class="btn pri big rlspin" data-g="spin">Spin</button>' : '') + '</div><div class="rlr">' + host(pose, say, key) +
        (s.cur === null ? '<p class="rlmsg">' + GF.roulette[1] + '</p>' : !s.landed ? '<p class="rlmsg rlroll"><i></i><i></i><i></i></p>' : '<div class="rlcard' + (x.newDef ? ' in' : '') + '"><b class="rlno ' + rlCol(j, N) + '" title="Number ' + num + '">' + num + '</b>' + qpanel(s.cur, D.done ? 'next' : 'spin', D.done ? 'See my score' : 'Spin again') + '</div>') + '</div></div>';
    }
    return '';
  }
  /* ---------- the roulette table (casino look, adults only): a painted wheel, numbered pockets drawn here, a ball that
     rolls against the wheel and settles on a number; a painted host runs the table. No money and no betting: the
     number only picks the clue. ---------- */
  const RL = { ro: .69, rm: .56, ri: .437, track: .775, pock: .497, hub: .43, T: 6200, ud: .355, ub: .66 };   // radii as parts of the wheel picture's radius
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const rlNum = (j, N) => { const k = [5, 7, 3, 11, 13, 1].find(q => gcd(q, N) === 1); return (j * k) % N + 1; };   // numbers scattered round the wheel
  const rlCol = (j, N) => N % 2 && j === 0 ? 'g' : j % 2 ? 'k' : 'r';
  const m360 = a => ((a % 360) + 360) % 360;
  const rlDrift = now => stillArt ? 0 : (now % 120000) / 120000 * -360;   // the wheel never quite stands still
  function rlWheelHtml(st, s, D, x) {
    const N = D.N, seg = 360 / N, rad = a => a * Math.PI / 180, P = (a, r) => (r * Math.sin(rad(a))).toFixed(2) + ' ' + (-r * Math.cos(rad(a))).toFixed(2);
    const ro = RL.ro * 100, rm = RL.rm * 100, ri = RL.ri * 100, hit = s.cur !== null && s.landed ? s.order.indexOf(s.cur) : -1, fs = Math.min(11.5, (ro - rm) * .78, seg * 1.05);
    const ring = (a0, a1, r0, r1) => 'M' + P(a0, r1) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + P(a1, r1) + 'L' + P(a1, r0) + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + P(a0, r0) + 'Z';
    let h = '<svg class="rlsvg" viewBox="-100 -100 200 200" aria-hidden="true"><defs>' +
      '<radialGradient id="rlr" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="' + ro + '"><stop offset=".6" stop-color="#7E0F2B"/><stop offset=".8" stop-color="#D4244E"/><stop offset="1" stop-color="#A3163A"/></radialGradient>' +
      '<radialGradient id="rlk" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="' + ro + '"><stop offset=".6" stop-color="#0D0F16"/><stop offset=".8" stop-color="#2B3040"/><stop offset="1" stop-color="#171A24"/></radialGradient>' +
      '<radialGradient id="rlg" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="' + ro + '"><stop offset=".6" stop-color="#0A5A3A"/><stop offset=".8" stop-color="#17A56B"/><stop offset="1" stop-color="#0E7A4E"/></radialGradient>' +
      '<linearGradient id="rlau" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFEDB0"/><stop offset=".5" stop-color="#C9952B"/><stop offset="1" stop-color="#FFE08A"/></linearGradient></defs>';
    for (let j = 0; j < N; j++) {
      const a0 = j * seg, a1 = a0 + seg, mid = a0 + seg / 2, d = s.order[j], r = D.res[d], used = r !== undefined, col = rlCol(j, N);
      h += '<g class="rlp' + (j === hit ? ' hit' : '') + (used ? ' used' : '') + '"><path d="' + ring(a0, a1, ri, ro) + '" fill="url(#rl' + col + ')"/><path d="' + ring(a0, a1, ri, rm) + '" fill="rgba(0,0,0,.28)"/>' +
        '<text transform="rotate(' + mid.toFixed(2) + ') translate(0 ' + (-(ro + rm) / 2).toFixed(2) + ')" text-anchor="middle" dominant-baseline="central" font-family="Montserrat,\'Segoe UI\',Arial,sans-serif" font-weight="800" font-size="' + fs.toFixed(1) + '" fill="#FFF6DC">' + rlNum(j, N) + '</text>' +
        (used ? '<circle transform="rotate(' + mid.toFixed(2) + ')" cx="0" cy="' + (-(ri + rm) / 2).toFixed(2) + '" r="' + Math.min(4.2, seg * .5).toFixed(1) + '" fill="' + (r ? '#39D98A' : '#FF6B5E') + '" stroke="#fff" stroke-width=".8"/>' : '') + '</g>';
    }
    for (let j = 0; j < N; j++) h += '<path d="M' + P(j * seg, ri) + 'L' + P(j * seg, ro) + '" stroke="url(#rlau)" stroke-width="1.15" stroke-linecap="round"/>';
    h += '<circle r="' + ro + '" fill="none" stroke="url(#rlau)" stroke-width="1.5"/><circle r="' + rm + '" fill="none" stroke="url(#rlau)" stroke-width=".8"/><circle r="' + ri + '" fill="none" stroke="url(#rlau)" stroke-width="1.3"/></svg>';
    const d = { r0: s.r0 || 0, r1: s.rot || 0, at: s.at || 0, bj: s.bj == null ? -1 : s.bj, pj: s.pj == null ? -1 : s.pj, N, go: s.cur !== null && !s.landed && !x.ro ? 1 : 0 };
    return '<div class="rlbox" data-rl="' + esc(JSON.stringify(d)) + '"><div class="rltilt"><div class="rlbowl"></div><div class="rlrot">' + h + '<div class="rlhub"></div></div><i class="rlball"></i><div class="rlgloss"></div></div></div>';
  }
  // where the wheel and the ball are at a given moment of a spin; everything follows from the saved numbers, so a redraw never breaks the movement
  function rlAt(d, now) {
    const seg = 360 / d.N, c = j => (j + .5) * seg, dr = rlDrift(now), u = d.go ? (now - d.at) / RL.T : 1;
    if (d.bj < 0) return { rot: d.r1 + dr, ba: 205, br: RL.track };
    if (u >= 1 || u < 0) return { rot: d.r1 + dr, ba: d.r1 + dr + c(d.bj), br: RL.pock };
    const rot = d.r0 + (d.r1 - d.r0) * (1 - Math.pow(1 - u, 3)) + dr;
    const K = 1440 + (d.pj >= 0 ? m360(c(d.bj) - c(d.pj)) : m360(d.r0 + rlDrift(d.at) + c(d.bj) - 205));
    const rel = u >= RL.ub ? 0 : -K * Math.pow(1 - u / RL.ub, 2.5);
    let br;
    if (u < .07) br = (d.pj >= 0 ? RL.pock : RL.track) + (RL.track - (d.pj >= 0 ? RL.pock : RL.track)) * (u / .07);
    else if (u < RL.ud) br = RL.track;
    else if (u < RL.ub) { const v = (u - RL.ud) / (RL.ub - RL.ud); br = RL.pock + (RL.track - RL.pock) * Math.min(1, Math.pow(1 - v, 2) * (1 + .55 * Math.abs(Math.sin(v * 9.42)))); }
    else br = RL.pock + (RL.track - RL.pock) * .1 * Math.exp(-(u - RL.ub) * 34) * Math.abs(Math.sin((u - RL.ub) * 70));
    return { rot, ba: rot + c(d.bj) + rel, br };
  }
  function rlFrame() {
    const now = Date.now();
    $$('.rlbox[data-rl]').forEach(b => {
      if (b._raw !== b.dataset.rl) { b._raw = b.dataset.rl; try { b._d = JSON.parse(b._raw); } catch (e) { b._d = null; } b._rot = $('.rlrot', b); b._ball = $('.rlball', b); b._tilt = $('.rltilt', b); }
      const d = b._d; if (!d || !b._rot) return;
      const p = rlAt(d, now), R = b._tilt.clientWidth / 2; if (!R) return;
      b._rot.style.transform = 'rotate(' + p.rot.toFixed(2) + 'deg)';
      b._ball.style.transform = 'translate(-50%,-50%) rotate(' + p.ba.toFixed(2) + 'deg) translateY(' + (-p.br * R).toFixed(1) + 'px)';
    });
    requestAnimationFrame(rlFrame);
  }
  requestAnimationFrame(rlFrame);
  const rlImgs = []; function rlPreload() { if (rlImgs.length) return; ['waiting', 'spinning', 'pointing', 'cheering', 'sympathising'].forEach(p => { const i = new Image(); i.src = 'looks/croupier-' + p + '.webp'; rlImgs.push(i); }); }
  // the sounds of the table, made here (no sound files): the ball rolling against the wheel, its bounces, the drop into the pocket.
  // A recording may replace each one later (RSFX): any new sound file needs Sándor's OK first.
  const RSFX = { roll: 'looks/roulette-roll.mp3' }, rsfxEl = {};   // roll: "Spinning roulette wheel" by spinopel (Pixabay), cut to 6.3 s; the ball drops at about 4.1 s
  function rsfxStop() { for (const a of Object.values(rsfxEl)) try { a.pause(); } catch (e) { } }
  function rsfx(name, synth) {
    if (!player1() || !sndOn()) return;
    if (RSFX[name]) { try { const a = rsfxEl[name] || (rsfxEl[name] = new Audio(RSFX[name])); a.currentTime = 0; a.volume = .85; const p = a.play(); if (p && p.catch) p.catch(synth); return; } catch (e) { } }
    synth();
  }
  // the host speaks instead of a speech bubble: short standard lines, recorded with the house Kokoro voice "George" (free, made on Sándor's PC)
  const RLV = {}; let rlvQ = [], rlvCur = null;
  function rlvStop() { rlvQ = []; if (rlvCur) try { rlvCur.pause(); } catch (e) { } rlvCur = null; }
  function rlvNext() { const f = rlvQ.shift(); if (!f) { rlvCur = null; return; } try { const a = RLV[f] || (RLV[f] = new Audio('looks/croupier-' + f + '.mp3')); rlvCur = a; a.currentTime = 0; a.onended = rlvNext; a.onerror = rlvNext; const p = a.play(); if (p && p.catch) p.catch(() => { rlvCur = null; rlvQ = []; }); } catch (e) { rlvCur = null; } }
  function rlSpeak(k) { if (!player1() || !sndOn()) return; const [key, num] = k.split(':'); rlvStop(); rlvQ = key === 'clue' ? (+num >= 1 && +num <= 36 ? ['no-' + num] : []).concat(['say-clue']) : ['say-' + key]; rlvNext(); }
  function rlRollSynth() {
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime + .02, T = RL.T / 1000, tb = T * RL.ub, td = T * RL.ud, len = Math.ceil(actx.sampleRate * tb), buf = actx.createBuffer(1, len, actx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const src = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain(), lfo = actx.createOscillator(), lg = actx.createGain();
      src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(2600, t0); bp.frequency.exponentialRampToValueAtTime(700, t0 + tb);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.085, t0 + .25); g.gain.exponentialRampToValueAtTime(.03, t0 + td); g.gain.exponentialRampToValueAtTime(.0001, t0 + tb);
      lfo.frequency.setValueAtTime(17, t0); lfo.frequency.exponentialRampToValueAtTime(3, t0 + tb); lg.gain.value = .03; lfo.connect(lg); lg.connect(g.gain);
      src.connect(bp); bp.connect(g); g.connect(actx.destination); src.start(t0); src.stop(t0 + tb); lfo.start(t0); lfo.stop(t0 + tb);
      const click = (t, f, vol) => { const os = actx.createOscillator(), cg = actx.createGain(); os.type = 'triangle'; os.frequency.setValueAtTime(f, t0 + t); os.frequency.exponentialRampToValueAtTime(f * .6, t0 + t + .05); cg.gain.setValueAtTime(vol, t0 + t); cg.gain.exponentialRampToValueAtTime(.0001, t0 + t + .07); os.connect(cg); cg.connect(actx.destination); os.start(t0 + t); os.stop(t0 + t + .09); };
      for (let k = 1; k <= 3; k++) click(td + (tb - td) * (k / 3 - .05), 2100 - k * 180, .09);      // the bounces on the way down
      click(tb + .02, 1250, .14); click(tb + .11, 980, .07);                                         // the drop into the pocket
    } catch (e) { }
  }
  // the teacher's live board: every definition, its key, and the student's answer the moment it arrives
  function gmBoardHtml(st) {
    const c = gmCfg(st), s = gmLive(st), K = gmKey(st), defs = st.game.defs, N = defs.length, D = s ? gmDerive(st, s, gmVerdict(st, s)) : null;
    let h = '<div class="gboard"><div class="gbh"><b>' + gf(c.fmt, c.look)[0] + '</b>';
    if (!s) h += cur === '*' ? '' : '<span>' + (Date.now() - rAt < 9000 ? 'The student has not opened this game yet.' : 'No student is connected yet. The student starts the game on the student page with \u201cStart playing\u201d. To try it here, press \u201cPlay it yourself\u201d.') + '</span>';
    else if (s.go === false) h += '<span>The student is on the opening screen and has not pressed \u201cStart playing\u201d yet.</span>';
    if (s && s.go !== false) h += '<span>' + (c.fmt === 'match' ? D.placed + ' of ' + N + ' placed \u00b7 ' + (s.sent ? 'sent' : 'not sent yet') : c.fmt === 'find' ? D.right + ' of ' + N + ' matched \u00b7 lives left: ' + D.lives : Object.keys(D.tries).length + ' of ' + N + ' answered') + '</span>' +
      (c.fmt === 'match' && !s.sent ? '' : '<span class="gok">' + D.right + ' right</span><span class="gno">' + D.wrong + ' wrong</span>') + (D.pts === undefined ? '' : '<span>' + D.pts + (c.fmt === 'bet' ? ' in chips' : ' points') + '</span>') + (D.done ? '<span class="tag end">round finished</span>' : '') + '<span class="score">Score now: ' + D.got + ' / ' + N + '</span>';
    h += '</div><table class="gbt"><thead><tr><th></th><th>Definition</th><th>Key</th><th>The student\u2019s answer</th></tr></thead><tbody>';
    for (const p of st.pairs) {
      const d = defs.indexOf(p[1]), cur = !!D && !D.done && D.cur === d;
      let chips = '';
      if (D && c.fmt === 'match') chips = s.place[d] ? '<span class="gchip' + (D.res[d] === 1 ? ' ok' : D.res[d] === 0 ? ' no' : '') + '">' + esc(s.place[d]) + '</span>' : '';
      else if (D) chips = (D.tries[d] || []).map(t => '<span class="gchip' + (t[1] === 1 ? ' ok' : t[1] === 0 ? ' no' : '') + '">' + esc(t[0]) + '</span>').join('') + (D.tries[d] && c.fmt === 'bet' ? '<small class="gmean">bet ' + s.log.find(l => l[0] === d)[2] + '</small>' : '') + (() => { const t = (D.tries[d] || [])[0], q = t && t[1] === 0 && (st.optionSets || {})[K[d]], x = q && q.wrong.find(y => y[0] === t[0]); return x && !['find', 'match'].includes(c.fmt) ? '<small class="gmean">= ' + esc(x[2]) + '</small>' : ''; })();
      h += '<tr class="' + (cur ? 'cur' : '') + '"><td>' + (cur ? '<span class="here">on screen</span>' : '') + (s && c.fmt === 'roulette' ? '<span class="rlbn" title="The number of this clue on the student\u2019s wheel">' + rlNum(s.order.indexOf(d), N) + '</span>' : '') + '</td><td>' + esc(p[1]) + '</td><td class="gkw">' + esc(K[d]) + '</td><td>' + chips + '</td></tr>';
    }
    const hist = Object.values((T.gmHist || {})[st.id] || {});
    return h + '</tbody></table>' + (hist.length ? '<p class="ghist"><b>Finished rounds:</b> ' + hist.map((r, i) => (i + 1) + '. ' + gfOf(r) + ' ' + r.got + '/' + r.max + (r.points === undefined ? '' : ', ' + r.points + (r.fmt === 'bet' ? ' in chips' : ' points')) + ' (' + hhmm(r.at) + ')').join(' \u00b7 ') + '</p>' : '') + '</div>';
  }
  // While a game runs, the student's page shows nothing but the game, and all of it at once: the title goes, on a phone the bar on top too,
  // and what is still too tall is drawn a little smaller. The size only goes down during a round, so that nothing jumps between two questions.
  let fitMem = { key: '', k: 1 }; const FITMIN = .66;
  function playMode(on, key) {
    const b = document.body, W = MIRROR ? MV.w || innerWidth : document.documentElement.clientWidth, H = MIRROR ? MV.h || innerHeight : innerHeight, was = b.classList.contains('play');
    b.classList.toggle('play', !!on); b.classList.toggle('small', !!on && (W <= 760 || H <= 500));
    const g = $('.gm', app); if (!g) return; if (!on) { g.style.removeProperty('--gz'); return; }
    if (!was && !MIRROR) window.scrollTo(0, 0);
    const mk = [key, W, H, document.documentElement.style.getPropertyValue('--z')].join(); if (fitMem.key !== mk) fitMem = { key: mk, k: 1 };
    if (MIRROR) { g.style.setProperty('--gz', MV.fit || 1); return; }
    const room = () => { const z = +document.documentElement.style.getPropertyValue('--z') || 1; return b.classList.contains('small') ? H : H - ($('.top').offsetHeight || 0) - 24 * z; };
    const tall = () => { const a = g.getBoundingClientRect(); return a.height; };
    let k = fitMem.k; g.style.setProperty('--gz', k); if (!['match', 'maze'].includes(g.dataset.fmt) && (!g.classList.contains('ph') || g.classList.contains('ph-bonus'))) while (k > FITMIN && tall() > room() + 1) { k = Math.round((k - .03) * 100) / 100; g.style.setProperty('--gz', k); }
    if (k !== fitMem.k) { fitMem.k = k; push(60); }
  }
  if (ROLE === 'student' && !MIRROR) { window.addEventListener('resize', () => { if (document.body.classList.contains('play')) playMode(true, fitMem.key.split(',')[0]); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (document.body.classList.contains('play')) playMode(true, fitMem.key.split(',')[0]); }); }
  function gmPaint(stageEl, st, mode) {
    const box = $('[data-gm]', stageEl); if (!box || !st.game) return;
    if (BOARD) { if (!$('.bgame', box)) box.innerHTML = '<p class="bgame">Play the game on your own phone or computer.</p>'; return; }
    const clear = () => { if (box.innerHTML) box.innerHTML = ''; box._sig = ''; if (mode === 'student') playMode(false); };
    if (mode === 'teacher') {
      if (gmCfg(st).fmt === 'ww') return clear();
      const h = gmBoardHtml(st); if (box._sig !== h) { box._sig = h; box.innerHTML = h; }
      return;
    }
    if (!facePics.back && CARDS) document.documentElement.style.setProperty('--back', 'url(' + backPic() + ')');
    const live = mode === 'student' || mode === 'trial'; let s, vd, ended;
    if (live) { vd = gmSeen(st); ended = mode === 'student' && !!G.ended[st.id]; if (!vd || !fmtOk(vd.fmt)) return clear(); s = gmEnsure(st, vd); }
    else { s = gmLive(st); vd = gmVerdict(st, s); ended = !!T.ended[st.id]; if (vd.fmt === 'ww') return clear(); if (!s) s = gmNew(vd.fmt + ':' + vd.n, st.game.defs.length, true); }
    const D = gmDerive(st, s, vd), late = live && D.pending && Date.now() - (s.at || 0) > 4000;
    const id = gmId(s), look = lookOf(D.fmt, vd.look), N = D.N;
    if (live && !MIRROR && ph && (ph.id !== id || ended)) phStop();
    // Find the match: the answered clue stays until its sound has ended; only then the next one swims in
    if (box._hold && (box._id !== id || ended || Date.now() >= box._hold.until)) box._hold = null;
    if (live && D.fmt === 'find' && box._id === id && !ended && !ph && D.v.length > (box._v || 0)) {
      const l = s.log[D.v.length - 1], ok = D.v[D.v.length - 1], ms = answerMs(look, ok); box._hold = { d: l[0], w: l[1], ok, ms, until: Date.now() + ms }; box._v = D.v.length; box._seenLive = id;
      sfx(ok ? 'ok' : 'no', look, false, true); setTimeout(gmRefresh, ms + 20);
    }
    const hold = box._hold || null, seen = !hold && box._id === id && box._seenLive === id, fin = D.done && (isQ(D.fmt) || D.fmt === 'maze' ? s.ack >= N : isWh(D.fmt) ? s.cur === null : true);
    if (live && !MIRROR && fin && !ended && seen && finFor !== id && !ph) { finFor = id; if (D.fmt !== 'maze') phSet('end', id, 3600); if (D.fmt === 'maze' && mz3(look) && sndOn()) window.DragonMaze.end(D.got >= N * .75); else sfx('end', look, D.got >= N * .75); toGame(); }
    const phase = live ? ph : null;
    if (live && D.fmt === 'show' && s.go && !phase && s.ack < N && !D.tries[s.order[s.ack]] && !(s.t0 && s.t0[0] === s.order[s.ack])) { s.t0 = [s.order[s.ack], Date.now()]; gmKeep(); sfx('think', look, (s.help || {}).fast === s.order[s.ack]); }
    const sig = phase ? 'ph' + phase.k + phase.at : JSON.stringify([s, vd, ended, late, mode, live ? gmSel : 0, sndOn(), moveOn(), expMode(vd), canFull(), isFull(), MIRROR && MV.snd, hold && hold.until]);
    if (box._sig === sig) return;
    if (!phase || phase.k !== 'lock') worldSet(id, D, s, !!phase || !isQ(D.fmt) || !live);
    const fresh = !phase && box._id === id && D.v.length > (box._v || 0) ? D.v.length - 1 : -1, visN = ((s.help || {}).vis || []).length, first = box._id !== id || box._cur !== D.cur || !!box._ph, firstVis = box._vis !== visN,
      falls = !phase && !hold && ['show', 'quiz', 'find'].includes(D.fmt), dk = id + '/' + D.cur + '/' + visN, going = falls && box._swim && box._swim.k === dk && Date.now() - box._swim.at < SWIM ? box._swim : null,      // painted again on its way in: it carries on from where it was
      newDef = first || !!(going && going.def), newVis = firstVis || !!(going && going.vis), was = falls && firstVis && !first && moveOn() ? roomBefore(box) : null;
    if (falls && (first || firstVis)) box._swim = { k: dk, at: Date.now(), def: first, vis: firstVis };
    const sentNow = !phase && box._id === id && D.fmt === 'match' && D.done && !box._done;
    if (D.fmt === 'roulette') { rlPreload(); if (live && !rsfxEl.roll) try { rsfxEl.roll = new Audio(RSFX.roll); rsfxEl.roll.preload = 'auto'; } catch (e) { } }
    if (live) clapLoad();
    if (live && s.go === false) scoreLoad(look);
    const dealt = D.fmt === 'bet' && !!s.bet && box._bet !== s.bet[0];
    if (fresh >= 0) box._exAt = Date.now();
    { const a = s.log[s.log.length - 1], open = !phase && !hold && s.go !== false && !fin && !ended, answered = isQ(D.fmt) ? !!D.tries[s.order[s.ack]] : isWh(D.fmt) ? s.cur === null || !!D.tries[s.cur] || !s.landed : false, fast = D.fmt === 'show' && (s.help || {}).fast === s.order[s.ack];
      W.fast = open && !answered && fast; W.still = phase ? (phase.k === 'bonus' ? 0 : Infinity) : open && !answered ? (fast ? Infinity : box._swim ? box._swim.at + SWIM : 0) : open && D.fmt === 'show' && a && expShow(vd, s, a[0]) ? (box._exAt || 0) + 1500 : Infinity; }
    box.innerHTML = '<div class="gm look-' + look + (mode === 'preview' ? ' ro' : '') + (s.go === false && !ended ? ' pre' : '') + (phase ? ' ph ph-' + phase.k : box._ph && box._ph !== 'lock' ? ' come' : '') + '" data-fmt="' + D.fmt + '">' + (ANIM['fx' + look] && D.fmt !== 'maze' ? '<canvas class="gfx" data-art="fx' + look + '" aria-hidden="true"></canvas>' : '') + gmHtml(st, s, vd, D, ended, { fresh, newDef, newVis, hold, late, look, phase, dealt, exAt: box._exAt, ro: mode === 'preview', pose: box._pose }) + '</div>';
    if (live) mazeShow(box, st, s, vd, D, look, late);
    if (mode === 'student') playMode(!ended && (!!phase || !!hold || !fin), D.fmt + id.replace(/,/g, ''));
    if (!phase && D.fmt === 'find' && !D.done) bandRoom(box, st.game.defs);
    if (!phase && !hold) glideIn(box, going && !first && !firstVis ? Date.now() - going.at : 0, was);
    box._vis = ((s.help || {}).vis || []).length; box._bet = s.bet ? s.bet[0] : null; box._ph = phase ? phase.k : '';
    if (phase) { box._sig = sig; box._id = id; if (phase.k !== 'open') box._seenLive = id; return; }
    { const cr = $('.rlcr', box); box._pose = cr ? cr.dataset.pose : ''; const h = $('.rlhost', box), k = h ? h.dataset.say : ''; if (k && k !== box._say && mode !== 'preview') rlSpeak(k); box._say = k; }
    if (mode === 'preview') $$('button', box).forEach(b => { b.disabled = true; });
    const g = $('.gwrot', box);
    if (g && box._id === id && box._rot !== undefined && s.rot > box._rot) {
      g.style.transition = 'none'; g.style.transform = 'rotate(' + box._rot + 'deg)'; g.getBoundingClientRect();
      g.style.transition = 'transform 3.5s cubic-bezier(.12,.72,.1,1)'; g.style.transform = 'rotate(' + s.rot + 'deg)';
    }
    box._sig = sig; box._id = id; box._v = D.v.length; box._cur = hold && !D.done && D.cur !== hold.d ? null : D.cur; box._rot = s.rot; box._done = D.done;
    if (live) {
      if (D.fmt === 'maze' && mz3(look)) { /* the 3D maze has its own sounds */ } else if (fresh >= 0 && (D.fmt !== 'maze' || !fin)) { sfx(D.v[fresh] ? 'ok' : 'no', look); if (D.fmt === 'bet') sfx(D.v[fresh] ? 'pay' : 'rake', look); } else if (dealt) sfx('flip', look); else if (D.fmt === 'bet' && newDef && !D.done && !(s.bet && s.bet[0] === D.cur) && $('.gdeal.deal', box)) sfx('deal', look);
      // without a window to read the next question comes by itself: about 3 seconds after a right answer, 5 after a wrong one
      if (fresh >= 0) { clearTimeout(autoT); const at = s.ack, cur = s.cur, d = s.log[fresh][0], ok = !!D.v[fresh]; if (!MIRROR && (isQ(D.fmt) || isWh(D.fmt))) autoT = setTimeout(() => { const s2 = gmRound(st), v2 = gmSeen(st) || vd; if (s2 && gmId(s2) === id && s2.ack === at && s2.cur === cur && !ph && !expShow(v2, s2, d)) { gmNext(st, s2, v2); gmKeep(); gmRefresh(); } }, !ok ? 5000 : D.fmt === 'bet' ? 4200 : 3200); }
      if (fin && !hold && box._fin !== id && !ended && D.got >= D.N * .75 && (fresh >= 0 || sentNow || box._seenLive === id)) {   // a little shower of paper for a good round
        const cf = document.createElement('div'); cf.className = 'gconf'; const C = ['#0E8388', '#FB6A5A', '#E8A33D', '#6C63D9', '#2FB56A', '#FF7A90'];
        for (let i = 0; i < 46; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = C[i % C.length]; p.style.animationDuration = (1.6 + Math.random() * 1.6) + 's'; p.style.animationDelay = Math.random() * .5 + 's'; p.style.transform = 'rotate(' + Math.random() * 360 + 'deg)'; cf.appendChild(p); }
        $('.gm', box).appendChild(cf); setTimeout(() => cf.remove(), 4200);
      }
      if (fin && !hold) box._fin = id; else box._seenLive = id;
      if (isWh(D.fmt) && s.cur !== null && !s.landed) {     // the definition appears when the wheel has stopped
        clearTimeout(landT); landT = setTimeout(() => { const s2 = gmRound(st); if (s2 && gmId(s2) === id && !s2.landed) { s2.landed = true; gmKeep(); sfx('land', look); gmRefresh(); } }, Math.max(200, (D.fmt === 'roulette' ? RL.T + 250 : 3700) - (Date.now() - (s.at || 0))));
      }
    }
  }
  // a new clue, question or picture swims in from the right: one straight, level line, one even movement, no bounce (Sándor, 30 Dec 2026). The distance is measured, so it starts at the edge on every screen.
  // Whatever has to make room for a picture clue glides too, instead of jumping
  const SWIM = 1000, GLIDE = 'cubic-bezier(.3,.35,.3,1)';      // the same as gglide in style.css
  const roomBefore = box => new Map([...box.querySelectorAll('.gq .gdef,.gq .gbar,.gq .gopts')].map(e => [e.classList[0], e.getBoundingClientRect()]));
  function bandRoom(box, defs) {      // "Find the match": the panel is as high as the longest clue needs, so the words below never jump when a new clue comes
    const g = $('.gband', box), d = g && $('.gdef', g); if (!d || d.classList.contains('gdone')) return; const k = g.clientWidth + '/' + getComputedStyle(d).fontSize + '/' + defs.length;
    if (!box._band || box._band.k !== k) { const was = d.innerHTML; let h = 0; for (const t of defs) { d.textContent = t; h = Math.max(h, d.offsetHeight); } d.innerHTML = was; box._band = { k, h }; }
    d.style.minHeight = box._band.h + 'px'; d.style.display = 'grid'; d.style.alignContent = 'center';
  }
  function glideIn(box, since, was) {
    const gm = $('.gm', box); if (!gm || !moveOn()) return;
    if (gm.classList.contains('come') && !$('.gwheel,.rl', gm)) $$('.gdef', gm).forEach(e => e.classList.add('in'));
    for (const e of $$('.gdef.in,.gvis.in', gm)) {
      if (e.closest('.gwheel')) continue;
      e.style.animation = 'none'; const b = e.getBoundingClientRect(), edge = (e.closest('.gband') || gm).getBoundingClientRect().right, k = b.height / (e.offsetHeight || 1) || 1;
      e.style.setProperty('--from', Math.ceil((edge - b.left) / k) + 'px'); e.style.animation = ''; if (since) e.style.animationDelay = -since + 'ms';
    }
    if (was) for (const e of $$('.gq .gdef,.gq .gbar,.gq .gopts', gm)) {
      const a = was.get(e.classList[0]), b = e.getBoundingClientRect(); if (!a || !e.animate || e.classList.contains('in')) continue;
      if (Math.abs(a.width - b.width) > 4 && e.matches('.gdef')) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
      else if (Math.abs(a.top - b.top) > 1) e.animate([{ transform: 'translateY(' + (a.top - b.top) / (b.height / (e.offsetHeight || 1) || 1) + 'px)' }, { transform: 'none' }], { duration: SWIM * .8, easing: GLIDE });
    }
  }
  // the dragon maze lives on while the page around it is drawn again: one maze for one round, put back into its place each time
  let mz = null;
  function mazeShow(box, st, s, vd, D, look, late) {
    const cv = $('.dmhero', box), host = $('.dmhost', box); if (cv) window.DragonMaze.hero(cv, look, vd.cast);
    if (!host) { if (D.fmt === 'maze') mz = null; return; }
    const id = gmId(s), d = s.order[s.ack], w = {}, tr = D.tries[d] || []; let right = null;
    if (!mz || mz.id !== id || mz.at !== box || mz.flat !== mzFlat(look)) mz = { id, at: box, flat: mzFlat(look), g: window.DragonMaze.create({ gate: i => mazeGate(st, i), next: () => mazeNext(st, id), sound: k => sfx(k, look) }, MIRROR, look) };
    tr.forEach(([x, v]) => { if (v === 0) w[x] = ((vd.mw || {})[d] || {})[x] || ''; else if (v === 1) right = x; });
    host.appendChild(mz.g.el); const f = st.game.clues && st.game.clues[d], gap = st.game.gaps && st.game.gaps[d];
    mz.g.state({ id: id + '/' + s.ack, clue: f ? '<img class="gpic" src="' + esc(f) + '" alt="' + esc(st.game.defs[d]) + '">' : gap ? oneGap(esc(gap), '<span class="ggap"></span>') : esc(st.game.defs[d]), words: st.game.quiz[d], wrong: w, right, pending: tr.length && tr[tr.length - 1][1] === -1 ? tr[tr.length - 1][0] : null, late: !!late, way: vd.way || 'steer', look, speed: vd.speed || 0, foes: vd.foes === undefined ? 2 : vd.foes, fire: vd.fire, music: vd.music, cast: vd.cast, snd: sndOn(), at: s.ack, of: D.N });
    const mc = $('.dmb canvas:not(.dmmini)', mz.g.el); if (mc && !MIRROR && s.go && !/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) mc.focus({ preventScroll: true });
  }
  function mazeGate(st, i) {      // the spaceman stands at a gate: that is the answer
    const vd = gmSeen(st); if (!vd || vd.fmt !== 'maze' || (ROLE === 'student' && G.ended[st.id])) return;
    const s = gmEnsure(st, vd), D = gmDerive(st, s, vd), d = D.cur; if (d === null || D.pending) return; const w = st.game.quiz[d][i];
    if ((D.tries[d] || []).some(t => t[0] === w || t[1] === 1)) return; s.log.push([d, w]); s.at = Date.now(); gmKeep(); gmRefresh();
  }
  function mazeNext(st, id) { const s = gmRound(st), vd = gmSeen(st); if (!s || !vd || gmId(s) !== id) return; const D = gmDerive(st, s, vd); if (D.cur === null || !(D.tries[D.cur] || []).some(t => t[1] === 1)) return; s.ack++; gmKeep(); gmRefresh(); }
  function gmRefresh() { const root = $('.stage', app); if (!root) return; const st = stageById(root.dataset.stage); if (isGame(st)) gmPaint(root, st, gmMode(st)); }
  function gmPlace(s, d, w) { if (w) { for (const k of Object.keys(s.place)) if (s.place[k] === w) delete s.place[k]; s.place[d] = w; } else delete s.place[d]; }
  function gmNext(st, s, vd) {      // on to the next question, with a short look at the picture in between
    const D = gmDerive(st, s, vd); clearTimeout(autoT);
    if (!isQ(D.fmt)) { s.cur = null; return true; }
    if (s.log.length <= s.ack || D.pending) return false;
    s.ack++; const look = lookOf(D.fmt, vd.look); hush();      // the sound of the last answer never runs into the next question
    if (D.fmt === 'show' && vd.bonus && s.ack % 3 === 0 && s.ack < D.N) { bonusStart(st, s, look, vd); return true; }
    if (s.ack < D.N) { phSet('between', gmId(s), D.fmt === 'show' ? 1900 : 1150); sfx('between', look); }
    return true;
  }
  function toGame() {      // the top of the game just under the bar
    const b = $('[data-gm]', app); if (b && !document.body.classList.contains('play')) { const top = b.getBoundingClientRect().top; if (top < 60 || top > innerHeight * .25) window.scrollBy({ top: top - ($('.top') ? $('.top').offsetHeight : 60) - 8, behavior: moveOn() ? 'smooth' : 'auto' }); }
  }
  function opening(s, look) {      // the picture alone, its title and its music
    phSet('open', gmId(s), look === 'cards' ? 2300 : look === 'studio' ? 7000 : look === 'library' ? 8200 : 4700); score(look);
    toGame();
  }
  function gmClick(st, b) {      // student: every move is saved, sent and drawn at once
    const vd = gmSeen(st), a = b.dataset.g; if (!vd || !fmtOk(vd.fmt)) return;
    if (!actx && sndOn()) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
    if (a === 'snd') { localStorage.setItem(SND, sndOn() ? '0' : '1'); if (!sndOn()) { scoreStop(); rsfxStop(); rlvStop(); } gmRefresh(); return; }
    if (a === 'exp') {      // on, after a mistake, off. If that takes away the explanation on the screen, the game goes on
      const s = gmRound(st), D = s && gmDerive(st, s, vd), d = !D ? null : isQ(D.fmt) ? s.order[s.ack] : s.cur, shown = () => !!D && d != null && !!D.tries[d] && !D.pending && expShow(vd, s, d), was = shown();
      localStorage.setItem(LS + ':exp', ({ always: 'wrong', wrong: '0', never: '1' })[expMode(vd)]); push(0);
      if (was && !shown() && !ph) { gmNext(st, s, vd); gmKeep(); } gmRefresh(); return;
    }
    if (a === 'set') { if (HOME) homeSet(st); return; }
    if (a === 'full') { if (isFull()) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); return; }
    if (a === 'move') { localStorage.setItem('gcu:move', moveOn() ? '0' : '1'); calmSet(); gmRefresh(); return; }
    if (a === 'skip') { if (ph && ph.k === 'bonus') return bonusEnd(st); if (ph && ph.k !== 'lock') { scoreStop(); phEnd(); } return; }
    if (ROLE === 'student' && G.ended[st.id]) return;
    if (a === 'bon') return bonusPick(st, vd, b);
    if (ph) return;
    const s = gmEnsure(st, vd), D = gmDerive(st, s, vd), N = D.N, look = lookOf(D.fmt, vd.look);
    if (a === 'again') { const s1 = gmNew(s.key, N); s1.go = true; if (ROLE === 'student') S.gm[st.id] = s1; else trial.s = s1; gmSel = null; if (D.fmt === 'maze') toGame(); else opening(s1, look); }
    else if (a === 'start') { if (s.go !== false) return; s.go = true; if (D.fmt === 'maze') toGame(); else opening(s, look); }
    else if (a === 'opt') { const d = +b.dataset.d; if (D.tries[d] || D.pending) return;
      if (D.fmt === 'bet' && !(s.bet && s.bet[0] === d)) return;
      s.log.push(D.fmt === 'show' ? [d, b.dataset.w, s.t0 && s.t0[0] === d ? (Date.now() - s.t0[1]) * ((s.help || {}).fast === d ? 2 : 1) : 0, ...(((s.help || {}).mx || [])[0] === d && s.help.mx[3] ? s.help.mx.slice(1, 3) : (s.help || {}).dbl === d ? [2, vd.bonus !== 'good' ? 1 : 0] : [1])] : D.fmt === 'bet' ? [d, b.dataset.w, s.bet[1]] : [d, b.dataset.w]); s.at = Date.now();
      hush(); sfx('pick', look); if (D.fmt === 'show') { phSet('lock', gmId(s), look === 'studio' ? 800 : 1250); sfx('lock', look); }
    }
    else if (a === 'bet') { const d = +b.dataset.d; if (D.fmt !== 'bet' || D.cur !== d || (s.bet && s.bet[0] === d)) return; const n = +b.dataset.v, i = stakes(D.pts).indexOf(n); if (i < 0) return; s.bet = [d, n, n === D.pts ? 3 : i]; sfx('stack', look); }
    else if (a === 'cut') { s.help = s.help || {}; if (s.help.cut !== undefined || D.tries[D.cur]) return; s.help.cut = D.cur; s.help.r = Math.floor(Math.random() * 3); sfx('flip', look); }
    else if (a === 'vis') { const d = D.cur; s.help = s.help || {}; if (D.fmt !== 'show' || D.tries[d] || !(st.game.vis || [])[d] || (s.help.vis || []).includes(d) || visLeft(s, vd.vis) < 1) return; s.help.vis = (s.help.vis || []).concat(d); sfx('slide', look); }
    else if (a === 'mx') { const m = (s.help || {}).mx; if (!m || m[0] !== D.cur || D.tries[D.cur]) return; m[3] = m[3] ? 0 : 1; sfx(m[3] ? 'token' : 'slide', look); }
    else if (a === 'dbl') { s.help = s.help || {}; if (D.tries[D.cur] || (s.help.mx || [])[0] === D.cur) return; if (s.help.dbl === D.cur) delete s.help.dbl; else if (s.help.dbl === undefined) { s.help.dbl = D.cur; sfx('token', look); } }
    else if (a === 'next') { if (!gmNext(st, s, vd)) return; }
    else if (a === 'spin') { hush();
      if (D.pending || (s.cur !== null && !D.tries[s.cur])) return;
      const open = s.order.map((d, j) => D.tries[d] ? -1 : j).filter(j => j >= 0); if (!open.length) { s.cur = null; } else {
        if (D.fmt === 'roulette') {      // no pointer: the wheel turns one way, the ball the other, and the ball settles on the number
          const j = open[Math.floor(Math.random() * open.length)];
          s.r0 = s.rot || 0; s.rot = s.r0 - (540 + Math.floor(Math.random() * 360)); s.pj = s.bj == null ? null : s.bj; s.bj = j; s.cur = s.order[j]; s.landed = false; s.at = Date.now(); rsfx('roll', rlRollSynth);
          gmKeep(); gmRefresh(); return;
        }
        const j = open[Math.floor(Math.random() * open.length)], centre = (j + .5) * 360 / N + (Math.random() - .5) * (360 / N) * .6;
        s.rot = s.rot + 1440 + (((90 - centre - s.rot) % 360) + 360) % 360; s.cur = s.order[j]; s.landed = false; s.at = Date.now(); wheelTicks();   // the pointer is on the right
      }
    }
    else if (a === 'tile' && D.fmt === 'find') { const bx = b.closest('[data-gm]'); if ((bx && bx._hold) || D.pending || D.done || D.cur === null) return; s.log.push([D.cur, b.dataset.w]); s.at = Date.now(); }
    else if (a === 'tile') { if (s.sent) return; gmSel = gmSel === b.dataset.w ? null : b.dataset.w; }
    else if (a === 'box') { if (s.sent) return; gmPlace(s, +b.dataset.d, gmSel); gmSel = null; }
    else if (a === 'send') { if (!D.placed || s.sent) return; s.sent = true; s.at = Date.now(); }
    else return;
    gmKeep(); gmRefresh();
  }
  function gmWire(stage, st) {   // student: drag and drop for Match up (tapping works too)
    stage.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('.gtray .gtile'); if (!t) return; gmDrag = t.dataset.w; try { e.dataTransfer.setData('text/plain', gmDrag); e.dataTransfer.effectAllowed = 'move'; } catch (x) { } });
    stage.addEventListener('dragover', e => { const bx = e.target.closest && e.target.closest('.gbox'); if (bx && gmDrag) { e.preventDefault(); bx.classList.add('over'); } });
    stage.addEventListener('dragleave', e => { const bx = e.target.closest && e.target.closest('.gbox'); if (bx) bx.classList.remove('over'); });
    stage.addEventListener('drop', e => {
      const bx = e.target.closest && e.target.closest('.gbox'), vd = gmSeen(st); if (!bx || !gmDrag || !vd || (ROLE === 'student' && G.ended[st.id])) return;
      e.preventDefault(); const s = gmEnsure(st, vd); if (!s.sent) { gmPlace(s, +bx.dataset.d, gmDrag); gmSel = null; gmKeep(); }
      gmDrag = null; gmRefresh();
    });
    stage.addEventListener('dragend', () => { gmDrag = null; });
  }

  /* ---------- role cards: every student gets a card of their own ----------
     Each student's page makes a pair of keys and sends the open half. The teacher page locks a card for one page only, so nobody else in the class can read it.
     The pictures wait locked on every page; their keys are on the card. The other half reaches a student only when the teacher presses "Reveal all".
     T.cd[stage]: n = the deal (its time), seats = who has which role in which group ('T' = the teacher, role 'L' = listener) */
  const CD = { box: '', card: null, left: 0, at: 0 }, CDB = {}, LISTEN = { who: 'The listener', sit: 'You listen this time. You play in the next round.', goal: 'Write down two phrases that worked and one you would say differently.', secret: 'After the reveal, you speak first.', ask: ['A phrase that worked', 'Another phrase that worked', 'One to say differently'], say: ['I liked the way you said \u2026', 'You could also say \u2026'], hint: 'Listen for how they say no.' };
  let cdPub = null, cdPriv = null, cdSee = '';      // cdSee: the stage whose cards the teacher looks at. Never saved, so a shared page starts without them
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' };
  async function cdKeys() {
    if (MIRROR || BOARD || HOME || !UNIT.stages.some(s => s.type === 'cards')) return; const box = ROLE === 'teacher' ? T : S;
    try {
      if (!box.ek) { const p = await crypto.subtle.generateKey(ecdh, true, ['deriveKey']); box.ek = { d: await crypto.subtle.exportKey('jwk', p.privateKey), p: bu(new Uint8Array(await crypto.subtle.exportKey('raw', p.publicKey))) }; save(ROLE === 'teacher' ? 'T' : 'S', box); }
      cdPriv = await crypto.subtle.importKey('jwk', box.ek.d, ecdh, false, ['deriveKey']); cdPub = box.ek.p;
    } catch (e) { cdPriv = null; }
  }
  const cdKey = async pub => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ub(pub), ecdh, false, []) }, cdPriv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const cdNow = () => { const s = stageById(T.stage); return s && s.type === 'cards' ? s : null; };
  const cdOf = st => { T.cd = T.cd || {}; return T.cd[st.id] = T.cd[st.id] || { n: 0, grp: '', key: '', seats: [], sent: false, reveal: false, hints: {}, phr: true, trend: 'none' }; };
  const cdCard = (st, r) => r === 'L' ? LISTEN : st.roles[r], cdName = k => k === 'T' ? 'You' : nameOf(k);
  const andList = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
  function cdOpts(st, n) {      // the ways to group this many students with this set
    const r = Object.keys(st.roles).length, p = n >> 1, W = p === 1 ? 'One pair' : ['', '', 'Two', 'Three', 'Four', 'Five'][p] ? ['', '', 'Two', 'Three', 'Four', 'Five'][p] + ' pairs' : p + ' pairs', all = n > 2 && n <= r ? [['all', 'All ' + n + ' together']] : [];
    if (n < 2) return [['me', 'With you']];
    if (n % 2) return [...all, ['pairs', W + ' and a listener'], ['me', W + ', one with you']];
    return st.prefer === 'all' ? [...all, ['pairs', W]] : [['pairs', W], ...all];
  }
  function cdSeats(st) {      // who gets which card. A deal that is out stays as it is until the teacher deals again
    const c = cdOf(st), L = roster().filter(onl), key = L.join(); if (c.sent || (c.key === key + c.grp && c.seats.length)) return c;
    const o = cdOpts(st, L.length); if (!o.some(x => x[0] === c.grp)) c.grp = o[0][0]; c.key = key + c.grp; const out = [], p = L.length >> 1;
    if (c.grp === 'all') L.forEach((s, i) => out.push({ s, role: 'ABCDE'[i], g: 1 }));
    else L.forEach((s, i) => { if (!(L.length % 2 && i === L.length - 1)) out.push({ s, role: 'AB'[i % 2], g: 1 + (i >> 1) }); else if (c.grp === 'me') out.push({ s, role: 'A', g: p + 1 }, { s: 'T', role: 'B', g: p + 1 }); else out.push({ s, role: 'L', g: p }); });
    c.seats = out; return c;
  }
  const cdGroups = c => [...new Set(c.seats.map(s => s.g))].map(g => c.seats.filter(s => s.g === g));
  function cdFor(sid) {      // the card of one page: this, and nothing else, reaches the student
    const st = cdNow(), c = st && (T.cd || {})[st.id], me = c && c.sent && c.seats.find(x => x.s === sid); if (!me) return null;
    const k = cdCard(st, me.role), mates = c.seats.filter(x => x.g === me.g && x !== me);
    const med = (m, mine) => { if (!m) return null; const o = JSON.parse(JSON.stringify(m)); if (o.t === 'chart') { const all = c.reveal || c.trend === 'both', up = o.up, dn = o.down, tr = o.tr; delete o.up; delete o.down; delete o.tr; if (all || (mine && c.trend === 'own' && tr === 'up')) o.up = up; if (all || (mine && c.trend === 'own' && tr === 'down')) o.down = dn; } if (c.reveal && st.diffs) { if (o.t === 'rep') o.on = st.diffs.map(d => d.k); if (o.t === 'spot') o.rings = st.diffs.map(d => (o.v === 'b' && d.b) || d.a); } return o; };
    return { id: st.id, n: c.n, role: me.role, who: k.who, sit: k.sit, goal: k.goal, secret: k.secret, ask: k.ask, say: c.phr ? k.say : null, media: med(k.media, true), hint: c.hints[sid] || '', mates: mates.map(x => ({ role: x.role, name: x.s === 'T' ? 'your teacher' : cdName(x.s) })),
      rest: c.reveal && me.role !== 'L' ? mates.filter(x => x.role !== 'L').map(x => { const q = cdCard(st, x.role); return { role: x.role, who: q.who, secret: q.secret, media: k.media && q.media && q.media.t === 'chart' ? null : med(q.media) }; }) : null };
  }
  async function cdSeal() {      // locks the cards for the pages they belong to; a card that hasn't changed is locked once
    if (ROLE !== 'teacher' || !cdPriv) return; const st = cdNow(), c = st && (T.cd || {})[st.id]; if (!c || !c.sent) return;
    if (T.ek && T.ek.p !== cdPub) await cdKeys();      // the lesson was taken over from another device, with its keys
    for (const x of c.seats) { const pk = x.s !== 'T' && (RS[x.s] || {}).pk; if (!pk) continue; const card = cdFor(x.s), sg = pk + cdPub + JSON.stringify(card); if ((CDB[x.s] || {}).sg === sg) continue; try { CDB[x.s] = { sg, box: { p: cdPub, b: await seal(card, await cdKey(pk)) } }; } catch (e) { } }
  }
  function cdBoxes() { const st = ROLE === 'teacher' && cdNow(), c = st && (T.cd || {})[st.id]; if (!c || !c.sent) return []; return c.seats.filter(x => CDB[x.s] && (RS[x.s] || {}).pk && CDB[x.s].sg === RS[x.s].pk + cdPub + JSON.stringify(cdFor(x.s))).map(x => [x.s, CDB[x.s].box]); }
  async function cdIn(d) {      // the student's page: opens its own card
    if (!d) { if (CD.box) { CD.box = ''; CD.card = null; } return; } if (d.b === CD.box || !cdPriv) return; CD.box = d.b;
    let card; try { card = await open(d.b, await cdKey(d.p)); } catch (e) { CD.box = ''; return; } if (CD.box !== d.b) return;
    const a = S.ans[card.id]; if (!a || a.n !== String(card.n)) { S.ans[card.id] = { n: String(card.n) }; save('S', S); } CD.card = card; push(0); fillAll();      // a new deal starts with nothing ticked
  }
  const cdLeft = (st, c) => Math.max(0, st.min * 60 - (c.sent ? Math.floor((Date.now() - c.n) / 1000) : 0));
  function cdBoard(st) {      // the page to share: no card before "Reveal all", and never a name
    const c = cdSeats(st), role = [...new Set(c.seats.map(x => x.role))].filter(r => r !== 'L').sort();
    return { id: st.id, sent: c.sent, left: cdLeft(st, c), groups: cdGroups(c).map(g => g.map(x => x.role)), all: c.reveal && c.sent ? role.map(r => { const q = cdCard(st, r), s = c.seats.find(x => x.role === r), m = q.media && JSON.parse(JSON.stringify(q.media)); if (m && st.diffs) { if (m.t === 'rep') m.on = st.diffs.map(d => d.k); if (m.t === 'spot') m.rings = st.diffs.map(d => (m.v === 'b' && d.b) || d.a); } return s && { role: r, who: q.who, secret: q.secret, media: m }; }) : null };
  }
  /* the pictures: fetched while the students wait, opened with the key on the card */
  const CRAW = {}, CURL = {}, CSRC = {};
  const cdFetch = f => CRAW[f] = CRAW[f] || (async () => { for (let i = 0; ; i++) try { const r = await fetch(f); if (!r.ok) throw 0; return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i > 3) { delete CRAW[f]; throw e; } await new Promise(z => setTimeout(z, 1200)); } })();
  const cdUrl = (f, k) => CURL[f] = CURL[f] || (async () => { try { const raw = await cdFetch(f); return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, await impKey(k), raw.slice(12))], { type: 'image/jpeg' })); } catch (e) { delete CURL[f]; throw e; } })();
  const cdPics = root => $$('img[data-ef]:not([src])', root).forEach(i => { if (i._b) return; i._b = 1; cdUrl(i.dataset.ef, i.dataset.ek).then(u => { CSRC[i.dataset.ef] = u; i.src = u; }).catch(() => { i.alt = 'The picture could not be loaded. Please reload the page.'; i._b = 0; }); });
  const cdAhead = st => (st.pics || []).forEach(f => cdFetch(f).catch(() => { }));
  /* what a card can show: photos, two photos, a picture with differences, a report, a line chart, bars. Charts and reports are drawn from their numbers */
  function cdMedia(m, o) {
    if (!m) return ''; o = o || {}; const img = (s, alt) => '<img data-ef="' + esc(s.f) + '" data-ek="' + esc(s.k) + '"' + (CSRC[s.f] ? ' src="' + CSRC[s.f] + '"' : '') + ' width="1100" height="825" alt="' + esc(alt) + '">';
    if (m.t === 'img') return '<div class="rk-pic">' + img(m.src, m.alt) + (m.flicker ? '<i class="rk-flick" style="--fx:' + m.flicker[0] + '%;--fy:' + m.flicker[1] + '%"></i>' : '') + '</div>';
    if (m.t === 'two') return '<div class="rk-pic two">' + m.src.map((s, i) => img(s, m.alts[i])).join('') + '</div>';
    if (m.t === 'spot') return '<div class="rk-pic spot"' + (o.live ? ' data-rkspot' : '') + '>' + img(m.src, m.alt) + (m.rings || []).map(b => '<i class="rk-ring" style="left:' + b[0] * 100 + '%;top:' + b[1] * 100 + '%;width:' + (b[2] - b[0]) * 100 + '%;height:' + (b[3] - b[1]) * 100 + '%"></i>').join('') + '<span data-rkdots></span></div>';
    if (m.t === 'rep') return '<div class="rk-rep"><p class="rk-rh"><b>' + esc(m.head) + '</b> ' + esc(m.sub) + '</p>' + m.tiles.map(t => { const tag = o.live ? 'button' : 'div'; return '<' + tag + ' class="rk-tile' + ((m.on || []).includes(t.k) ? ' hit' : '') + '"' + (o.live ? ' type="button"' : '') + ' data-rktile="' + esc(t.k) + '"><span>' + esc(t.l) + '</span>' + (t.big ? '<strong>' + esc(t.big) + '</strong>' : '') + (t.bars ? '<span class="rk-bars">' + t.bars.map((b, i) => '<span><em>' + b + '</em><i style="height:' + b / Math.max(2.4, ...t.bars) * 41 + 'px"></i>' + esc(t.lab[i]) + '</span>').join('') + '</span>' : '') + (t.line ? '<svg viewBox="0 0 120 58" aria-hidden="true"><polyline points="' + t.line.map((r, i) => (14 + i * 42) + ',' + (58 - r * 6.4)).join(' ') + '"/></svg>' : '') + (t.sm ? '<strong class="sm">' + esc(t.sm) + '</strong>' : '') + '</' + tag + '>'; }).join('') + '</div>';
    if (m.t === 'bars') { const top = Math.max(...m.v); return '<figure class="rk-week"><figcaption>' + esc(m.cap) + '</figcaption><div>' + m.v.map((v, i) => '<span' + (v === top ? ' class="top1"' : '') + '><b>' + v + '</b><i style="height:' + v / top * 62 + '%"></i>' + esc(m.lab[i]) + '</span>').join('') + '</div></figure>'; }
    if (m.t === 'chart') {
      const V = m.v, n = V.length, G0 = m.grid, st = G0[1] - G0[0], lo = G0[0] - st, f = 104 / (G0[G0.length - 1] - lo), X = i => 34 + i * (297 / (n - 1)), Y = v => 150 - (v - lo) * f;
      const fit = (a, b) => { const xs = [...Array(b - a + 1)].map((_, i) => a + i), N = xs.length, mx = xs.reduce((p, q) => p + q) / N, my = xs.reduce((p, q) => p + V[q], 0) / N, k = xs.reduce((p, x) => p + (x - mx) * (V[x] - my), 0) / xs.reduce((p, x) => p + (x - mx) ** 2, 0); return [a, my + k * (a - mx), b, my + k * (b - mx)]; };
      const tr = (d, c) => { if (!d) return ''; const q = fit(d[0], d[1]), dn = c === 'down'; return '<line class="tr ' + c + '" x1="' + X(q[0]) + '" y1="' + Y(q[1]) + '" x2="' + X(q[2]) + '" y2="' + Y(q[3]) + '"/><text class="tl" x="' + (dn ? X(d[1]) : X(d[0])) + '" y="' + (dn ? Y(V[d[1]]) + 24 : Y(q[1]) - 14) + '" text-anchor="' + (dn ? 'end' : 'start') + '">' + esc(d[2]) + '</text>'; };
      return '<figure class="rk-chart" data-rkch="' + esc(JSON.stringify(V.map((v, i) => (m.names || m.lab)[i] + ': ' + v + ' ' + (m.unit || '')))) + '"><figcaption>' + esc(m.cap) + '</figcaption><output>' + (o.look ? '' : (tapping() ? 'Tap' : 'Point at') + ' a month to read its number') + '</output><svg viewBox="0 0 352 178" role="img" aria-label="' + esc(m.alt) + '">' + G0.map(v => '<line class="gr" x1="28" x2="340" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="22" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') +
        '<polyline class="ln" pathLength="1" points="' + V.map((v, i) => X(i) + ',' + Y(v)).join(' ') + '"/>' + tr(m.up, 'up') + tr(m.down, 'down') + (m.mark || []).map(i => '<circle cx="' + X(i) + '" cy="' + Y(V[i]) + '" r="4"/><text class="v" x="' + X(i) + '" y="' + (Y(V[i]) - 9) + '" text-anchor="middle">' + V[i] + '</text>').join('') +
        V.map((_, i) => (i % 2 ? '' : '<text x="' + X(i) + '" y="170" text-anchor="middle">' + esc(m.lab[i]) + '</text>') + '<rect class="hit" data-rkm="' + i + '" x="' + (X(i) - 13.5) + '" y="8" width="27" height="150"/>').join('') + '</svg></figure>';
    }
    return '';
  }
  ['pointerover', 'pointerdown'].forEach(n => document.addEventListener(n, e => { const h = e.target.closest && e.target.closest('[data-rkm]'), f = h && h.closest('.rk-chart'); if (f) $('output', f).textContent = JSON.parse(f.dataset.rkch)[h.dataset.rkm]; }));
  const cdMarks = a => { try { return JSON.parse((a || {}).m || '[]'); } catch (e) { return []; } };
  const cdDots = (root, a) => { const M = cdMarks(a), d = $('[data-rkdots]', root); if (d) { const h = M.map(p => '<i class="rk-dot" style="left:' + p[0] * 100 + '%;top:' + p[1] * 100 + '%"></i>').join(''); if (d._h !== h) { d._h = h; d.innerHTML = h; } } $$('[data-rktile]', root).forEach(t => { const on = M.includes(t.dataset.rktile); t.classList.toggle('on', on); if (t.tagName === 'BUTTON') t.setAttribute('aria-pressed', on); }); };
  const cdRole = r => r === 'L' ? 'Listener' : 'Role ' + r;
  function cdStudent(root, st) {      // the student's page, and the page to share
    if (BOARD) { cdBoardPaint(root, st); return; }
    const box = $('[data-cards]', root); if (!box) return; const c = CD.card && CD.card.id === st.id ? CD.card : null, a = S.ans[st.id] || {}; document.body.classList.toggle('dealt', !!c); if (!box._pre) { box._pre = 1; cdAhead(st); }
    const h = !c ? '<div class="rk-wait"><b>Your card will appear here</b><p>Keep this page open. You can talk in the call as usual.</p></div>' : JSON.stringify(c);
    if (box._h !== h) {
      const fresh = c && box._n !== c.n, sc = $('.rk-text', box), y = sc && !fresh ? sc.scrollTop : 0, sayOn = !fresh && !!$('.rk-say[open]', box); box._h = h; box._n = c && c.n;
      if (!c) box.innerHTML = h;
      else {
        const other = c.mates.filter(m => m.role !== 'L'), hear = c.mates.filter(m => m.role === 'L'), talk = c.role === 'L' ? 'You listen to ' + andList(other.map(m => m.name)) : 'You talk to ' + andList(other.map(m => m.name)) + (hear.length ? '. ' + hear[0].name + ' listens' : '');
        box.innerHTML = '<article class="rk r' + c.role + ' m-' + (c.media ? c.media.t : 'none') + (c.rest ? ' rv' : '') + (fresh && moveOn() ? ' arrive' : '') + '"><header><div><b>' + cdRole(c.role) + '</b><h2>' + esc(c.who) + '</h2></div><p>' + esc(talk) + '</p></header><div class="rk-body">' + (c.media ? '<div class="rk-media">' + cdMedia(c.media, { live: !c.rest }) + '</div>' : '') + '<div class="rk-text">' +
          (c.hint ? '<p class="rk-hint" role="status"><b>From your teacher, only to you</b> ' + esc(c.hint) + '</p>' : '') + '<p>' + esc(c.sit) + '</p><p class="rk-goal"><b>Your goal</b> ' + esc(c.goal) + '</p><button type="button" class="rk-secret" data-rksec><b>Only you know this</b><span></span></button>' +
          (c.say ? '<details class="rk-say"' + (sayOn ? ' open' : '') + '><summary>Useful phrases</summary><p><b>Friendly</b> ' + esc(c.say[0]) + '</p><p><b>Firmer</b> ' + esc(c.say[1]) + '</p></details>' : '') + '</div></div><section class="rk-half r' + ((other[0] || {}).role || 'L') + 'h"><h3>' + (c.rest ? 'The other half' : c.role === 'L' ? 'What to listen for' : 'The other half: find it out by talking') + '</h3>' +
          (c.rest ? c.rest.map(x => '<div class="rk-shown"><p><b>' + esc(x.who) + '</b> ' + esc(x.secret) + '</p>' + cdMedia(x.media) + '</div>').join('') : c.ask.map((q, i) => '<label><input type="checkbox" data-rkt="' + i + '"><span>' + esc(q) + '</span></label>').join('')) + '</section></article>';
        if (fresh && !MIRROR) window.scrollTo(0, 0); const s2 = $('.rk-text', box); if (s2) s2.scrollTop = y;
      }
    }
    if (!c) return; cdPics(box); const on = a.s === '1', sb = $('[data-rksec]', box); sb.setAttribute('aria-expanded', on); const t = on ? c.secret : (tapping() ? 'Tap' : 'Click') + ' to read. ' + (tapping() ? 'Tap' : 'Click') + ' again to hide.'; if ($('span', sb).textContent !== t) $('span', sb).textContent = t;
    $$('[data-rkt]', box).forEach(i => { i.checked = a['t' + i.dataset.rkt] === '1'; }); if (!c.rest) cdDots($('.rk-media', box) || box, a);
  }
  if (ROLE === 'student' && !BOARD && !MIRROR) {
    const put = (f, v) => { const id = CD.card.id; (S.ans[id] = S.ans[id] || {})[f] = v; save('S', S); push(0); fillAll(); }, my = () => S.ans[CD.card.id] || {};
    document.addEventListener('change', e => { const i = e.target.closest('[data-rkt]'); if (i && CD.card) put('t' + i.dataset.rkt, i.checked ? '1' : ''); });
    document.addEventListener('click', e => {
      if (!CD.card || !e.target.closest) return; if (e.target.closest('[data-rksec]')) { put('s', my().s === '1' ? '' : '1'); return; }
      const t = e.target.closest('button[data-rktile]'), p = e.target.closest('[data-rkspot]'), M = cdMarks(my());
      if (t) { const k = t.dataset.rktile; put('m', JSON.stringify(M.includes(k) ? M.filter(x => x !== k) : [...M, k])); }
      else if (p) { const r = p.getBoundingClientRect(), q = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(x => Math.round(x * 1000) / 1000), i = M.findIndex(m => Math.hypot(m[0] - q[0], m[1] - q[1]) < .06); if (i < 0) M.push(q); else M.splice(i, 1); put('m', JSON.stringify(M)); }
    });
  }
  /* the page to share */
  function cdBoardPaint(root, st) {
    const box = $('[data-cards]', root), d = G.cdb && G.cdb.id === st.id ? G.cdb : null; if (!box || !d) return; if (!box._pre) { box._pre = 1; cdAhead(st); } CD.left = d.left; CD.at = gAt; CD.run = d.sent;
    const h = d.all ? '<div class="rk-join j' + d.all.length + '">' + d.all.map(x => '<div class="r' + x.role + '"><h3>' + esc(x.who) + '</h3>' + cdMedia(x.media, { look: 1 }) + '<p>' + esc(x.secret) + '</p></div>').join('') + '</div>'
      : '<div class="rk-pub"><p class="big">' + (d.sent ? 'Your card is on your own screen. Start talking.' : 'Open the lesson on your own screen and wait there for your card.') + '</p><ul>' + d.groups.filter(g => g.length > 1).map(g => '<li>' + g.map(r => '<span class="r' + r + '">' + (r === 'L' ? 'Listener' : r) + '</span>').join('') + '</li>').join('') + '</ul></div>';
    const w = h + '<p class="rk-clock" data-rkclock></p>'; if (box._h !== w) { box._h = w; box.innerHTML = w; } cdPics(box); cdTick();
  }
  function cdTick() {
    const e = $('[data-rkclock]', app); if (!e) return; let s; if (BOARD) s = Math.max(0, CD.left - (CD.run ? Math.floor((Date.now() - CD.at) / 1000) : 0)); else { const st = stageById(viewId); if (!st || st.type !== 'cards') return; s = cdLeft(st, cdOf(st)); }
    const t = s ? mmss(s) : 'Time is up'; if (e.textContent !== t) e.textContent = t;
  }
  setInterval(cdTick, 1000);
  /* the teacher's page: who gets which card, the four buttons, and the cards themselves behind a tick box */
  const cdHit = (st, r, a) => { const m = cdCard(st, r).media, M = cdMarks(a); return !m || !st.diffs ? new Set() : new Set(st.diffs.filter(d => m.t === 'rep' ? M.includes(d.k) : M.some(p => { const b = (m.v === 'b' && d.b) || d.a; return p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3]; })).map(d => d.k)); };
  const cdAns = (st, c, k) => { const a = ((RS[k] || {}).ans || {})[st.id] || {}; return a.n === String(c.n) ? a : {}; };
  function cdTeacher(root, st) {
    const box = $('[data-cards]', root); if (!box || viewAs) return; if (!box._pre) { box._pre = 1; cdAhead(st); }
    const c = cdSeats(st), L = roster().filter(onl), here = T.stage === st.id, sent = c.sent && here, see = cdSee === st.id, late = c.sent ? L.filter(k => !c.seats.some(x => x.s === k)) : [], gs = cdGroups(c), stu = c.seats.filter(x => x.s !== 'T');
    const say = !L.length && !c.seats.length ? 'No student is connected yet.' : !sent ? (c.sent ? 'The students are on another task. Their cards come back when you send them here.' : 'Ready. Press Enter or Send cards.') : c.reveal ? 'Revealed. Everybody sees the other half.' : stu.length === 1 ? 'Sent. The card is out.' : 'Sent. ' + stu.length + ' cards are out.';
    const btn = (id, l, dis, cl) => '<button type="button" class="btn' + (cl || '') + '" data-rkdo="' + id + '"' + (dis ? ' disabled' : '') + '>' + l + '</button>', tick = (id, l, on, ti) => '<label class="sw" title="' + ti + '"><input type="checkbox" data-rkset="' + id + '"' + (on ? ' checked' : '') + '> ' + l + '</label>';
    const chart = Object.values(st.roles).some(r => r.media && r.media.t === 'chart'), many1 = L.length !== 1;
    let h = '<div class="rk-ctl"><div class="rk-grp" role="group" aria-label="Who talks to whom">' + (L.length ? cdOpts(st, L.length).map(o => '<button type="button" class="chip' + (o[0] === c.grp ? ' on' : '') + '" data-rkgrp="' + o[0] + '">' + o[1] + '</button>').join('') : '') + '<span class="rk-clock" data-rkclock></span></div><div class="rk-btns">' + btn('send', c.sent ? 'Send again' : 'Send cards', !L.length, c.sent ? '' : ' pri') + btn('swap', 'Swap roles', c.seats.length < 2) + btn('back', 'Take cards back', !c.sent) + btn('reveal', c.reveal ? 'Hide again' : 'Reveal all', !sent) + '</div><p class="rk-stat" role="status">' + esc(say) + (late.length ? ' <b>' + esc(andList(late.map(cdName))) + ' joined later and has no card.</b> Press Send again.' : '') + '</p><div class="rk-tog">' +
      tick('see', 'Show cards on my page', see, 'Off: the roles only, so the page can be shown. On: the cards with their secrets. It is off again after a reload.') + tick('phr', 'Useful phrases', c.phr, 'On: every card has two phrases to open') + (chart ? '<label class="sw">Trend lines <select data-rkset="trend">' + [['none', 'Hidden'], ['own', 'Each sees their own'], ['both', 'Everybody sees both']].map(o => '<option value="' + o[0] + '"' + (o[0] === c.trend ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' : '') + '</div></div>';
    const roles = [...new Set(c.seats.map(x => x.role))].sort((x, y) => 'ABCDEL'.indexOf(x) - 'ABCDEL'.indexOf(y));
    h += '<div class="rk-cards">' + roles.map(r => {
      const k = cdCard(st, r), who = c.seats.filter(x => x.role === r), solo = who.length === 1 && who[0].s !== 'T';
      return '<article class="rk-t r' + r + '"' + (solo ? ' data-rkof="' + esc(who[0].s) + '"' : '') + '><header><b>' + cdRole(r) + '</b> ' + esc(andList(who.map(x => cdName(x.s)))) + '</header><h3>' + esc(k.who) + '</h3>' + (see ? cdMedia(cdTeachMedia(st, k.media, c), { look: 1 }) + '<p>' + esc(k.sit) + '</p><p><b>Goal</b> ' + esc(k.goal) + '</p><p><b>Secret</b> ' + esc(k.secret) + '</p>' : '') +
        who.map(x => { if (x.s === 'T') return '<p class="rk-st">You play this one.' + (see ? '' : ' Tick \u201cShow cards on my page\u201d to read it.') + '</p>'; if (!sent) return '<p class="rk-st">' + esc(cdName(x.s)) + ' is waiting.</p>'; const a = cdAns(st, c, x.s), got = a.n, w = !onl(x.s) ? 'not connected' : !got ? 'the card is on its way' : a.s === '1' ? 'reading the secret' : 'has the card', t = k.ask.filter((_, i) => a['t' + i] === '1').length;
          return '<div class="rk-who"><p class="rk-st"><i class="dot' + (onl(x.s) && got ? ' on' : '') + '"></i><b>' + esc(cdName(x.s)) + '</b>' + (gs.length > 1 ? ', group ' + x.g : '') + ': ' + w + (got ? ', ' + t + ' of ' + k.ask.length + ' ticked' : '') + '</p><button type="button" class="btn" data-rkhint="' + esc(x.s) + '" title="' + esc(see ? k.hint : 'Sends this student a short private hint') + '"' + (c.hints[x.s] ? ' disabled' : '') + '>' + (c.hints[x.s] ? 'Hint sent' : 'Send hint') + '</button></div>'; }).join('') + '</article>'; }).join('') + '</div>';
    if (st.diffs && sent) {      // a difference counts when everybody in the group who has a picture has marked it
      const G1 = gs.map(g => g.filter(x => x.s !== 'T' && cdCard(st, x.role).media)).filter(g => g.length).map(g => ({ g, f: g.map(x => cdHit(st, x.role, cdAns(st, c, x.s))) })), n = st.diffs.length, both = q => st.diffs.filter(d => q.f.every(s => s.has(d.k)));
      h += '<div class="rk-found">' + G1.map(q => '<p><b>' + both(q).length + ' of ' + n + '</b> differences found' + (q.g.length > 1 ? ' by both, ' : ' by ') + esc(andList(q.g.map(x => cdName(x.s)))) + '</p>').join('') + (see ? '<ul>' + st.diffs.map(d => '<li><span>' + esc(d.n) + '</span>' + G1.map(q => q.g.map((x, i) => '<em class="r' + x.role + (q.f[i].has(d.k) ? ' y' : '') + '">' + x.role + (q.f[i].has(d.k) ? ' \u2713' : '') + '</em>').join('')).join('') + '</li>').join('') + '</ul>' : '') + '</div>';
    }
    if (box._h !== h) { const s = document.activeElement, k = s && box.contains(s) ? ['rkdo', 'rkset', 'rkgrp', 'rkhint'].map(n => s.dataset[n] && '[data-' + n + '="' + s.dataset[n] + '"]').find(Boolean) : ''; box._h = h; box.innerHTML = h; const f = k && $(k, box); if (f) f.focus({ preventScroll: true }); }
    cdPics(box); if (see) $$('[data-rkof]', box).forEach(x => cdDots(x, cdAns(st, c, x.dataset.rkof))); cdTick();
  }
  const cdTeachMedia = (st, m, c) => { if (!m) return null; const o = { ...m }; if (o.t === 'chart') { const all = c.reveal || c.trend === 'both'; if (!(all || (c.trend === 'own' && m.tr === 'up'))) delete o.up; if (!(all || (c.trend === 'own' && m.tr === 'down'))) delete o.down; } return o; };
  function cdDeal(st) { const c = cdOf(st), was = c.seats; if (c.sent) { c.sent = false; const L = roster().filter(onl); if (was.filter(x => x.s !== 'T').map(x => x.s).sort().join() === L.slice().sort().join()) c.sent = true; else { c.key = ''; cdSeats(st); } } else cdSeats(st); if (!c.seats.length) { c.sent = false; return; } c.n = Date.now(); c.sent = true; c.reveal = false; c.hints = {}; T.stage = st.id; T.closed = 0; clockOn(); commit(); }
  if (ROLE === 'teacher') {
    const here = () => { const s = stageById(viewId); return s && s.type === 'cards' && !viewAs && !finishing ? s : null; };
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-rkdo],[data-rkgrp],[data-rkhint]'), st = b && !b.disabled && here(); if (!st) return; const c = cdOf(st), d = b.dataset;
      if (d.rkgrp) { if (d.rkgrp === c.grp && !c.sent) return; c.grp = d.rkgrp; c.sent = c.reveal = false; c.key = ''; commit(); }
      else if (d.rkhint) { const x = c.seats.find(q => q.s === d.rkhint); if (x) c.hints[x.s] = cdCard(st, x.role).hint; commit(); }
      else if (d.rkdo === 'send') cdDeal(st);
      else if (d.rkdo === 'back') { c.sent = c.reveal = false; c.hints = {}; commit(); }
      else if (d.rkdo === 'reveal') { c.reveal = !c.reveal; if (c.reveal) c.shown = 1; commit(); }
      else if (d.rkdo === 'swap') { cdGroups(c).forEach(g => { const r = g.map(x => x.role); g.forEach((x, i) => { x.role = r[(i + 1) % r.length]; }); }); if (c.sent) cdDeal(st); else commit(); }
    });
    document.addEventListener('change', e => { const i = e.target.closest('[data-rkset]'), st = i && here(); if (!st) return; const k = i.dataset.rkset, c = cdOf(st); if (k === 'see') { cdSee = i.checked ? st.id : ''; fillAll(); } else { c[k] = k === 'trend' ? i.value : i.checked; commit(); } });
    document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || $('#share') || $('dialog[open]')) return; const st = here(); if (!st || cdOf(st).sent || !roster().some(onl) || e.target.closest('button,a,select,textarea,summary,input')) return; e.preventDefault(); cdDeal(st); });
  }
  function cdReadable(st, a) {      // for the lesson record: which role the student had and what was found
    const c = (T.cd || {})[st.id], x = c && c.seats.find(q => q.s === cur), o = {}; if (!x || !c.n) return o; const k = cdCard(st, x.role), now = a && a.n === String(c.n) ? a : {};
    o.Role = (x.role === 'L' ? '' : x.role + ', ') + k.who; o['Ticked as found out'] = k.ask.filter((_, i) => now['t' + i] === '1').length + ' of ' + k.ask.length; if (st.diffs && k.media) o['Differences marked'] = cdHit(st, x.role, now).size + ' of ' + st.diffs.length; return o;
  }

  /* ---------- student page ---------- */
  let joinSeen = false;
  const NAME = '<label class="jn">Your first name <input id="jname" maxlength="24" autocomplete="given-name" autocapitalize="words" spellcheck="false"></label>';
  function waitHtml(joined) {      // before the first stage: the cover, with the Join button or "You are in" (the teacher's "Student view" shows the same)
    const cv = coverStage();
    if (joined) return cv ? '<section class="stage cover">' + coverHtml(cv, '<p class="cvsmall cvin">You are in. Your teacher will open the first task.</p>') + '</section>'
        : '<div class="gate"><h1>' + esc(UNIT.title) + '</h1><p class="sub">You are in. Your teacher will open the first task.</p></div>';
    return cv ? '<section class="stage cover">' + coverHtml(cv, NAME + '<p class="cvgo"><button class="btn pri big" id="join">Join the lesson</button></p><p class="cvsmall">Your teacher can see what you type on this page while the lesson is on.</p>') + '</section>'
        : '<div class="gate"><p class="kick">' + esc(UNIT.level) + ' · ' + UNIT.minutes + ' minutes</p><h1>' + esc(UNIT.title) + '</h1><p class="sub">' + esc(UNIT.subtitle) + '</p>' + NAME + '<button class="btn pri big" id="join">Join the lesson</button><p class="small">Your teacher can see what you type on this page while the lesson is on.</p></div>';
  }
  function paintStudent() {
    if (BOARD) boardTools(); if (HOME) { homeSync(); if (!S.joined || !G.stage) { homeList(); return; } }
    const st = stageById(G.stage); if (!S.joined || !isGame(st)) playMode(false); if (!S.joined || !st || st.type !== 'cards') document.body.classList.remove('dealt');
    if (!S.joined) {
      showVideo(false); if ($('#jname', app)) return;      // the name is being typed: leave the page alone
      app.innerHTML = waitHtml(false);
      const jn = $('#jname'); jn.value = S.name || ''; jn.onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };
      $('#join').onclick = () => { S.name = jn.value.trim(); S.joined = true; save('S', S); ytLoad(); push(); paint(); };
      return;
    }
    if (!st) {
      showVideo(false);
      app.innerHTML = BOARD ? boardCover() : waitHtml(true); if (BOARD) boardWire(); return;
    }
    const cur = $('.stage', app);
    if (!cur || cur.dataset.stage !== st.id) {
      if (st.start && !S.ans[st.id] && !MIRROR && !BOARD) { S.ans[st.id] = { ...st.start }; save('S', S); push(0); }      // answers from an earlier lesson
      app.innerHTML = stageHtml(st, 'student'); showVideo(st.type === 'video'); window.scrollTo(0, 0);
      const stage = $('.stage', app);
      // bullet points: every line begins with a bullet by itself
      const bul = (t, v, at) => { t.value = v; t.setSelectionRange(at, at); t.dispatchEvent(new Event('input', { bubbles: true })); };
      stage.addEventListener('focusin', e => { const t = e.target; if (t.dataset.bul !== undefined && !t.readOnly && !t.value) { t.value = '\u2022 '; t.setSelectionRange(2, 2); } });      // only on the screen: a click into the box is not an answer yet
      stage.addEventListener('focusout', e => { const t = e.target; if (t.dataset.bul !== undefined && !t.readOnly && t.value && !t.value.replace(/[\s\u2022]/g, '')) bul(t, '', 0); });
      stage.addEventListener('beforeinput', e => { const t = e.target; if (t.dataset.bul === undefined || t.readOnly || !/^insert(LineBreak|Paragraph)$/.test(e.inputType)) return; e.preventDefault(); const a = t.selectionStart, v = t.value; if (/(^|\n)\u2022 ?$/.test(v.slice(0, a))) return; bul(t, v.slice(0, a) + '\n\u2022 ' + v.slice(t.selectionEnd), a + 3); });
      stage.addEventListener('input', e => {
        const f = e.target.dataset.f; if (!f) return;
        (S.ans[st.id] = S.ans[st.id] || {})[f] = e.target.value; save('S', S); push(60); fillAll(); if (BOARD) boardFoot(st);
      });
      if (BOARD) stage.addEventListener('click', () => setTimeout(() => boardFoot(st), 0));
      if (isGame(st)) gmWire(stage, st);
      if (st.type === 'bank') stage.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-bg]')) { e.preventDefault(); e.target.click(); } });
      stage.addEventListener('click', e => {
        const gb = e.target.closest('[data-g]'); if (gb) { if (!gb.disabled) gmClick(st, gb); return; }
        const pk = e.target.closest('.pick[data-show]'), pop = $('.opts.pop', stage);
        if (pop && !pop.classList.contains('all')) {
          const was = $('.optrow.open', pop), row = pk && $('.optrow[data-row="' + pk.dataset.show + '"]', pop);
          if (was && !e.target.closest('.optrow.open')) { was.classList.remove('open'); $$('.gapsp', stage).forEach(x => x.remove()); }
          if (row && row !== was && pk.dataset.show !== '0') {
            row.classList.add('open');
            const sp = document.createElement('span'); sp.className = 'gapsp'; (pk.closest('.nb') || pk.closest('.g')).after(sp);
            sp.style.height = (pk.offsetHeight + row.offsetHeight + 22) + 'px';
            const sr = stage.getBoundingClientRect(), pr = pk.getBoundingClientRect(), zz = stage.offsetWidth ? sr.width / stage.offsetWidth : 1;
            row.style.top = ((pr.bottom - sr.top) / zz + 8) + 'px';
            return;
          }
        }
        if (st.type === 'bank') {
          const box = $('.bank', stage), gap = e.target.closest('[data-bg]'), let1 = e.target.closest('[data-bl]'), on = $('.bgap.on', stage);
          const turnOn = g => { $$('.bgap.on', stage).forEach(x => x.classList.remove('on')); $$('[data-bl].here', stage).forEach(x => x.classList.remove('here')); if (g) { g.classList.add('on'); const L = (S.ans[st.id] || {})[g.dataset.bg], b = L && $('[data-bl="' + L + '"]', stage); if (b) b.classList.add('here'); } };
          if (gap && !gap.classList.contains('shut')) { const same = gap === on && box.classList.contains('open'); turnOn(same ? null : gap); box.classList.toggle('open', !same); if (!same && getComputedStyle($('.blist', stage)).position === 'fixed') gap.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
          if (e.target.closest('[data-bclose]')) { box.classList.remove('open'); turnOn(null); return; }
          if (let1 && !let1.disabled) {
            const a4 = (S.ans[st.id] = S.ans[st.id] || {}), gaps = $$('[data-bg]', stage), L = let1.dataset.bl, to = on || gaps.find(g => !a4[g.dataset.bg]); if (!to) return; const f = to.dataset.bg;
            if (a4[f] === L) a4[f] = ''; else { for (const k of Object.keys(a4)) if (a4[k] === L) a4[k] = ''; a4[f] = L; }      // each letter fits one gap only
            save('S', S); push(0); fillAll(); box.classList.remove('open');
            turnOn(getComputedStyle($('.blist', stage)).position === 'fixed' || !a4[f] ? (a4[f] ? null : to) : gaps.slice(gaps.indexOf(to) + 1).find(g => !a4[g.dataset.bg]) || null); return;
          }
        }
        if (e.target.closest('[data-jump]')) { const q = $('.rq', stage), t = $('.pass', stage); (q.getBoundingClientRect().top > innerHeight * .6 ? q : t).scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
        const ch = e.target.closest('button[data-pick]');
        if (ch) { if (ch.disabled || S.sub[st.id] || G.ended[st.id]) return; const a2 = (S.ans[st.id] = S.ans[st.id] || {}); a2[ch.dataset.pick] = a2[ch.dataset.pick] === ch.dataset.w ? '' : ch.dataset.w; save('S', S); push(0); fillAll(); return; }
        const rk = e.target.closest('button[data-rk]');
        if (rk) { if (rk.disabled) return; const a4 = (S.ans[st.id] = S.ans[st.id] || {}), f = rk.dataset.rk, L = rankOf(a4[f]), i = rk.dataset.i; a4[f] = (L.includes(i) ? L.filter(x => x !== i) : [...L, i]).join(','); save('S', S); push(0); fillAll(); return; }
        const od = e.target.closest('button[data-ord]');
        if (od) {
          if (od.disabled) return; const a3 = (S.ans[st.id] = S.ans[st.id] || {}), id = od.dataset.ord;
          if (a3[id]) { const gone = +a3[id]; delete a3[id]; for (const k of Object.keys(a3)) if (+a3[k] > gone) a3[k] = String(a3[k] - 1); }
          else a3[id] = String(Object.keys(a3).filter(k => a3[k]).length + 1);
          save('S', S); push(0); fillAll(); return;
        }
        const xb = e.target.closest('button[data-x]');
        if (xb) {      // "Incorrect": asks for the extra word; pressed again it takes the choice back
          if (xb.disabled) return; const id = xb.dataset.x, a5 = (S.ans[st.id] = S.ans[st.id] || {}), x5 = ((S.xw = S.xw || {})[st.id] = S.xw[st.id] || {}), was = xb.classList.contains('sel');
          a5[id] = ''; if (was) delete x5[id]; else x5[id] = 1; save('S', S); push(0); fillAll(); return;
        }
        const b = e.target.closest('button[data-f]'); if (!b || b.disabled) return;
        if (st.type === 'lines') { const x6 = ((S.xw = S.xw || {})[st.id] = S.xw[st.id] || {}); if (b.dataset.v === '\u2713') delete x6[b.dataset.f]; else x6[b.dataset.f] = 1; }
        const op = b.closest('.optrow.open'); if (op) setTimeout(() => { op.classList.remove('open'); $$('.gapsp', stage).forEach(x => x.remove()); }, 250);
        const a = (S.ans[st.id] = S.ans[st.id] || {}); a[b.dataset.f] = a[b.dataset.f] === b.dataset.v ? '' : b.dataset.v; save('S', S); push(0); fillAll();
      });
    }
    if (st.type === 'video') showVideo(!!(G.video || {}).own);
    if (BOARD) { boardFoot(st); const tb = $('[data-tr]', app); if (tb) tb.innerHTML = G.tr[st.id] ? '<details class="tr" open><summary>Transcript</summary><p>' + esc(G.tr[st.id]) + '</p></details>' : ''; fillAll(); return; }
    const stage = $('.stage', app), ended = !!G.ended[st.id], sub = !!S.sub[st.id], foot = $('[data-foot]', stage), m = G.marks[st.id];
    let fh = '';
    if (ended) fh = '<span class="tag end">Task ended · answers shown</span>';
    else if (OPEN.includes(st.type)) fh = sub
      ? '<span class="tag done">\u2713 Sent</span><button type="button" class="btn" id="unsub">Change my answer</button>'
      : '<button type="button" class="btn pri" id="submit">Send</button>';
    else if (st.type === 'video') fh = (G.video || {}).own ? '' : '<span class="tag">' + ((G.video || {}).playing ? 'Your teacher is playing the video. Watch the shared screen.' : 'Your teacher will play the video on the shared screen.') + '</span>';
    else if (st.keysless || !EXAM.includes(st.type)) fh = '';
    else if (sub) fh = '<span class="tag">\u2713 Sent</span>';
    else fh = '<button type="button" class="btn pri" id="submit">Send</button>';
    if (m && (sub || ended)) fh += '<span class="score">Score: ' + m.got + ' / ' + m.max + '</span>';
    if (HOME) { homeFoot(st, foot); if (isGame(st)) gmRefresh(); fillAll(); return; }
    foot.innerHTML = fh;
    const sb = $('#submit', foot); if (sb) sb.onclick = () => { S.sub[st.id] = true; save('S', S); push(0); paint(); };
    const ub2 = $('#unsub', foot); if (ub2) ub2.onclick = () => { S.sub[st.id] = false; save('S', S); push(0); paint(); };
    const trBox = $('[data-tr]', stage);
    trBox.innerHTML = G.tr[st.id] ? '<details class="tr" open><summary>Transcript</summary><p>' + esc(G.tr[st.id]) + '</p></details>' : '';
    const ww = $('[data-ww]', stage);
    if (ww) {
      const url = G.ww && /^https:\/\/wordwall\.net\//.test(G.ww.url || '') ? G.ww.url : '';   // only Wordwall addresses are ever opened
      const own = !!st.game && !!(G.gm || {})[st.id] && G.gm[st.id].fmt !== 'ww';
      const want = own ? 'own' : url ? url + '|' + G.ww.embed : '';
      if (ww.dataset.cur !== want) {
        ww.dataset.cur = want;
        ww.innerHTML = own ? '' : !url ? '<p class="wait">The game is coming …</p>'
          : '<p class="gmi">Share this tab in the call so that your teacher can watch.</p>' + (G.ww.embed ? '<iframe class="wwf" src="' + esc(url) + '" allow="fullscreen" allowfullscreen></iframe>' : '') + '<p><a class="btn ' + (G.ww.embed ? '' : 'pri big') + '" target="_blank" rel="noopener" href="' + esc(url) + '">Open the game in a new tab</a></p>';
      }
    }
    fillAll();
  }
  /* ---------- homework: the student alone ---------- */
  const HT = !HOME ? [] : (() => { const all = UNIT.stages.filter(x => x.type !== 'cover'), w = (H.get('do') || '').split(',').filter(Boolean), some = all.filter(x => w.includes(x.id)); return some.length ? some : all; })();      // do=l1,l2 in the link: only these tasks
  function homeSync() {      // the part of the teacher's page: marks and key, for tasks that were submitted
    if (S.at && !HT.some(x => x.id === S.at)) S.at = null; G.stage = S.joined ? S.at || null : null; G.video = { own: true, free: true }; G.marks = {}; G.keys = {}; G.rules = {};
    G.gm = {}; for (const st of HT) if (isGame(st)) G.gm[st.id] = gmVerdict(st, S.gm[st.id], true);
    for (const st of HT) if (S.sub[st.id] && marked(st)) { R = { ...blank(), ans: S.ans }; G.marks[st.id] = mark(st); G.keys[st.id] = Object.fromEntries(Object.entries(st.keys).map(([f, k]) => [f, k[0]])); if (st.rule) G.rules[st.id] = st.rule; } else if (S.sub[st.id] && st.keys) G.keys[st.id] = Object.fromEntries(Object.entries(st.keys).map(([f, k]) => [f, k[0]]));
  }
  // Always "Homework mode", never only "Homework" (Sándor, 31 Dec 2026): that name is kept for the homework pack (RECIPE.md, "Names")
  const HW = HOME && UNIT.homework || {}, TRY = HOME && !!H.get('try');      // try=1: the teacher looks at it, nothing is recorded
  if (HOME && HW.show) { S.name = HW.show; S.joined = true; }
  const homeOwn = st => !!HW.lesson && !marked(st) && !isGame(st) && st.type !== 'writing';      // practice without a score: the videos, the speaking tasks, the goals, the 3D models. Nothing is sent
  const homeNew = r => !!r && r.n > (r.from || 0);      // rounds since the unit was last started again
  const homeDone = x => isGame(x) ? homeNew((S.hr || {})[x.id]) : !!S.sub[x.id];
  function homeRestart() {      // the whole unit again, as often as the student likes. Results already made stay: sent ones in the Practice log, waiting ones in the queue; the counters go on, so every try is a row of its own
    const ids = HT.map(x => x.id), without = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !ids.includes(k)));
    S.ans = without(S.ans); S.sub = without(S.sub); S.gm = without(S.gm); S.m3 = without(S.m3); if (S.xw) S.xw = without(S.xw);
    for (const id of ids) { const r = (S.hr || {})[id]; if (r) r.from = r.n; }
    homeSync(); homeGo(null);
  }
  function homeRounds() {      // every finished round counts, as often as the student plays; the best result shows on the list
    for (const st of HT) {
      const s = isGame(st) && S.gm[st.id]; if (!s) continue; const D = gmDerive(st, s, gmVerdict(st, s, true)), r = (S.hr = S.hr || {})[st.id] = S.hr[st.id] || { n: 0, best: 0 };
      if (!D.done || r.last === gmId(s)) continue; r.last = gmId(s); r.n++; r.best = Math.max(r.best, D.got); r.max = D.max;
      if (!TRY && HW.exec) { (S.out = S.out || []).push({ id: S.sid + '-' + st.id + '-g' + r.n, test: HW.prefix + '-' + st.id, nav: st.nav, score: D.got + ' / ' + D.max, answers: [st.game.defs.map((_, i) => D.fmt === 'match' ? s.place[i] || '' : ((D.tries[i] || [])[0] || [''])[0])] }); S.outAt = Date.now(); setTimeout(homeSend, 0); }
      setTimeout(() => { const f = $('.stage [data-foot]', app); if (f && G.stage === st.id) homeFoot(st, f); }, 0);
    }
  }
  function homeSet(st) {      // everything about the game is the student's choice here. It is kept with this homework only: never in the lesson, in another homework or on the teacher's page (Sándor, 31 Dec 2026)
    const was = $('#hset'); if (was) was.remove(); const t0 = Date.now(), w = document.createElement('div'); w.id = 'hset'; w.className = 'hset'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Game settings');
    const gcf = () => { S.hg = S.hg || {}; return S.hg[st.id] = S.hg[st.id] || (c => ({ fmt: c.fmt, n: c.n }))(gmCfg(st)); };
    const draw = () => { const c = gmCfg(st), cur = c.fmt, opt = (v, l) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>';
      w.innerHTML = '<div class="hsetw"><h2>Game settings</h2><div class="hsetl"><label>Game: <select id="gmFmt">' + Object.keys(GF).filter(fmtOk).map(k => opt(k, GF[k][0])).join('') + '</select></label>' + gmLookHtml(st, c) + '</div><p class="small">These settings are only for you, in homework mode.</p><p class="hrow"><button type="button" class="btn pri" id="hsetX">Done</button><button type="button" class="btn" id="hsetR">Standard settings</button><button type="button" class="btn" id="hsetA">\u2039 All tasks</button></p></div>';
      gmSetWire(gcf, () => { save('S', S); apply(); }); $('#hsetX', w).onclick = close; $('#hsetR', w).onclick = () => { if (S.hg) delete S.hg[st.id]; localStorage.removeItem(LS + ':exp'); save('S', S); apply(); }; $('#hsetA', w).onclick = () => { close(); stopAll(); homeGo(null); }; };
    const stopAll = () => { phStop(); if (bon) bon.T.forEach(clearTimeout); bon = null; clearTimeout(autoT); clearTimeout(landT); scoreStop(); rsfxStop(); rlvStop(); };
    const apply = () => { stopAll(); homeSync(); gmRefresh(); draw(); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key.startsWith('Arrow') || e.key === ' ') e.stopPropagation(); };
    const close = () => { w.remove(); document.removeEventListener('keydown', key, true); const s = S.gm[st.id]; if (s && s.t0) { s.t0[1] += Date.now() - t0; save('S', S); } gmRefresh(); };      // the clock of the question stands still while the window is open
    document.body.appendChild(w); document.addEventListener('keydown', key, true); w.onclick = e => { if (e.target === w) close(); }; draw(); $('#gmFmt', w).focus();
  }
  const homeGo = id => { S.at = id; save('S', S); app.innerHTML = ''; paint(); window.scrollTo(0, 0); };
  function homeState(st) { if (isGame(st)) { const r = (S.hr || {})[st.id]; return homeNew(r) ? '<em class="hdone">\u2713 Best: ' + r.best + ' / ' + r.max + '</em>' : ''; } const m = G.marks[st.id], a = S.ans[st.id] || {}; return S.sub[st.id] ? '<em class="hdone">\u2713 ' + (m ? m.got + ' / ' + m.max : homeOwn(st) ? 'Done' : 'Submitted') + '</em>' : Object.values(a).some(v => String(v || '').trim()) ? '<em class="hopen">Started</em>' : ''; }
  function homeList() {
    showVideo(false); const jn0 = $('#jname', app); if (jn0 && !S.joined) return;
    const left = HT.filter(x => !homeDone(x)).length;
    app.innerHTML = '<section class="stage homel"><p class="kick">Homework mode</p><h1>' + esc(UNIT.title) + '</h1><p class="sub">' + esc(UNIT.subtitle) + '</p>' +
      (S.joined ? '<p class="instr">' + (left ? esc(S.name) + ', choose a task. You can stop and come back later: your answers are saved on this device.' : 'Well done, ' + esc(S.name) + '. You have ' + (HW.lesson ? 'done ' : 'submitted ') + (HT.length > 1 ? 'every task.' : 'your task.') + (HT.some(isGame) ? ' You can play again as often as you like.' : '')) + (HW.show ? '' : ' <button type="button" class="lk" id="hName">Not ' + esc(S.name) + '?</button>') + '</p><ol class="hlist">' + HT.map(x => '<li><button type="button" class="btn" data-hgo="' + x.id + '"><span>' + numB(x) + esc(x.nav) + '</span>' + homeState(x) + '</button></li>').join('') + '</ol><div data-hsend></div>' + (HT.length > 1 && HT.some(homeDone) ? '<p class="hrow"><button type="button" class="btn" id="hRe">\u21bb Start the whole unit again</button></p><p class="small" id="hReS" hidden>This clears your answers on this device. Results you already have are kept.</p>' : '')
        : (HW.students ? '<label class="jn">Your name <select id="jname"><option value="">Choose \u2026</option>' + HW.students.map(x => '<option value="' + esc(x.name) + '">' + esc(x.show) + '</option>').join('') + '</select></label>' : NAME) + '<p class="hmiss" hidden>Please ' + (HW.students ? 'choose' : 'write') + ' your name first.</p><p><button type="button" class="btn pri big" id="hStart">Start</button></p><p class="small">' + (HW.lesson ? 'Work alone, as often as you like. Your score shows when you finish a task.' : 'Submit each task when you are ready. Then you see your score and the answers, and your result goes to your teacher.') + '</p>') + '</section>';
    if (!S.joined) { const jn = $('#jname'), go = () => { const n = jn.value.trim(); if (!n) { $('.hmiss', app).hidden = false; jn.focus(); return; } const p = (HW.students || []).find(x => x.name === n); S.name = p ? p.show : n; S.full = p ? n : ''; S.joined = true; save('S', S); app.innerHTML = ''; if (HT.length === 1) homeGo(HT[0].id); else paint(); }; jn.value = S.full || S.name || ''; jn.onkeydown = e => { if (e.key === 'Enter') go(); }; $('#hStart').onclick = go; return; }
    $$('[data-hgo]', app).forEach(b => b.onclick = () => homeGo(b.dataset.hgo)); const re = $('#hRe'); if (re) re.onclick = () => { if (re.dataset.sure) return homeRestart(); re.dataset.sure = 1; re.textContent = 'Yes, start again'; $('#hReS').hidden = false; }; if ($('#hName')) $('#hName').onclick = () => { S.joined = false; S.at = null; save('S', S); app.innerHTML = ''; paint(); }; homeSay();
  }
  function homeEmpty(st) { const a = S.ans[st.id] || {}, no = f => !String(a[f] || '').trim(); return !st.keys ? (no('w') ? 1 : 0) : Object.keys(st.keys).filter(f => st.type === 'two' ? parts(st, f).some(no) : no(f)).length; }
  function homeFoot(st, foot) {
    const i = HT.indexOf(st), nx = HT.slice(i + 1).concat(HT.slice(0, i)).find(x => !homeDone(x));
    if (isGame(st)) { const r = (S.hr || {})[st.id] || { n: 0 }; foot.innerHTML = '<div class="hfoot">' + (r.n ? '<span class="score">Best result: ' + r.best + ' / ' + r.max + '</span><span>Rounds finished: ' + r.n + '</span><span data-hsend></span>' : '') + '</div><div class="hfoot"><button type="button" class="btn" id="hAll">\u2039 All tasks</button>' + (nx && nx !== st ? '<button type="button" class="btn' + (r.n ? ' pri' : '') + '" id="hNext">Next: ' + esc(nx.nav) + ' \u203a</button>' : '') + '</div>'; $('#hAll', foot).onclick = () => homeGo(null); const n = $('#hNext', foot); if (n) n.onclick = () => homeGo(nx.id); homeSay(); return; }
    if (homeOwn(st)) {
      const done = !!S.sub[st.id], bd0 = $('.body', app), speak = /^(lead|task)$/.test(st.type) || (st.type === 'model' && st.ask);
      if (speak && bd0 && !$('.hspk', app)) { const w = document.createElement('p'); w.className = 'hspk'; w.innerHTML = '<b>On your own:</b> say your answers aloud, as if your teacher were listening. You can record yourself on your phone and listen again.'; bd0.before(w); }
      foot.innerHTML = '<div class="hfoot">' + (done ? '<span class="tag done">\u2713 Done</span>' : '<button type="button" class="btn pri" id="hDone">Done</button>') + (st.type === 'video' ? '' : '<span class="hown">Practice without a score. What you type stays on this device.</span>') + '</div><div class="hfoot"><button type="button" class="btn" id="hAll">\u2039 All tasks</button>' + (done && st.type !== 'video' ? '<button type="button" class="btn" id="hAgain">Do this task again</button>' : '') + (nx && nx !== st ? '<button type="button" class="btn' + (done ? ' pri' : '') + '" id="hNext">Next: ' + esc(nx.nav) + ' \u203a</button>' : '') + '</div>';
      $('#hAll', foot).onclick = () => homeGo(null); const n = $('#hNext', foot); if (n) n.onclick = () => homeGo(nx.id);
      const d = $('#hDone', foot); if (d) d.onclick = () => { S.sub[st.id] = true; save('S', S); homeSync(); paint(); };
      const g = $('#hAgain', foot); if (g) g.onclick = () => { S.sub[st.id] = false; S.ans[st.id] = {}; if (S.m3) S.m3[st.id] = null; homeGo(st.id); };
      return;
    }
    const sub = !!S.sub[st.id], m = G.marks[st.id];
    foot.innerHTML = (sub && !m ? '<div class="hfoot"><button type="button" class="btn pri" id="hCopy">Copy my text</button><span>Then paste it into an email to your teacher.</span></div>' : '') + '<div class="hfoot">' + (sub ? (m ? '<span class="score">Score: ' + m.got + ' / ' + m.max + '</span>' : '<span class="tag done">\u2713 Submitted</span>') + '<span data-hsend></span>' : '<button type="button" class="btn pri big" id="hSubmit">Submit</button><span class="hmiss" hidden></span>') + '</div><div class="hfoot"><button type="button" class="btn" id="hAll">\u2039 All tasks</button>' +
      (sub ? '<button type="button" class="btn" id="hAgain">' + (m ? 'Do this task again' : 'Change my text') + '</button>' : '') + (nx && nx !== st ? '<button type="button" class="btn' + (sub ? ' pri' : '') + '" id="hNext">Next: ' + esc(nx.nav) + ' \u203a</button>' : '') + '</div>';
    const bd = $('.body', app); let top = $('.hres', app); if (sub && bd && !top) { top = document.createElement('div'); top.className = 'hres'; bd.before(top); } if (top) { if (sub) top.innerHTML = '<b>' + (m ? 'Score: ' + m.got + ' / ' + m.max : '\u2713 Submitted') + '</b><span data-hsend></span>'; else top.remove(); }
    if (st.watch && bd && !$('.hwatch', app)) { const w = document.createElement('p'), mm = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); w.className = 'hwatch'; w.innerHTML = 'Watch the video again: ' + st.watch.map(([a, b], i) => '<a target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=' + encodeURIComponent(UNIT.video.id) + '&amp;t=' + Math.floor(a) + 's">' + (st.watch.length > 1 ? 'part ' + (i + 1) + ', ' : '') + mm(a) + '\u2013' + mm(b) + '</a>').join(' \u00b7 '); bd.before(w); }
    const hc = $('#hCopy', foot); if (hc) hc.onclick = () => homeCopy(hc, homeText(st)); $('#hAll', foot).onclick = () => homeGo(null); const n = $('#hNext', foot); if (n) n.onclick = () => homeGo(nx.id); homeSay();
    const ag = $('#hAgain', foot); if (ag) ag.onclick = () => { S.sub[st.id] = false; if (m) { S.ans[st.id] = {}; if (S.xw) delete S.xw[st.id]; } homeGo(st.id); };
    const sb = $('#hSubmit', foot); if (sb) sb.onclick = () => {
      const e = homeEmpty(st), ms = $('.hmiss', foot);
      if (e && !sb.dataset.sure) { ms.hidden = false; if (!st.keys) { ms.textContent = 'Write your text first.'; return; } sb.dataset.sure = 1; sb.textContent = 'Submit anyway'; ms.textContent = e === 1 ? 'One answer is still empty.' : e + ' answers are still empty.'; return; }
      S.sub[st.id] = true; S.tries = S.tries || {}; S.tries[st.id] = (S.tries[st.id] || 0) + 1; homeSync(); S.outAt = Date.now(); homeRow(st); save('S', S); app.innerHTML = ''; paint(); window.scrollTo(0, 0); homeSend();
    };
  }
  // the word "Homework" and the task are what the email agent looks for before it has a text reviewed (homework_queue.json)
  const homeText = st => 'Homework: ' + (HW.paper || UNIT.title) + ', ' + st.nav + '\n\n' + ((S.ans[st.id] || {}).w || '').trim() + '\n\n---\nThe task: ' + [st.instr].concat((st.texts || []).map(t => [t.h, t.p].filter(Boolean).join('\n'))).filter(Boolean).join('\n\n');
  async function homeCopy(b, t) { let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); try { ok = document.execCommand('copy'); } catch (e2) { } x.remove(); } b.textContent = ok ? '\u2713 Copied' : 'Please select the text and copy it'; }
  function homeRow(st) {      // one marked task = one practice test in the Course Tests app: the answers in the order of the key, as the student saw them. A text has no score and stays here
    if (TRY || !HW.exec || !marked(st)) return; const a = S.ans[st.id] || {};
    const run = st.type === 'order' ? orderRun(st, a) : null;      // the steps in the right order count, as on the page, also when the numbers are shifted by one
    const say = f => { if (run) { const k = st.keys[f][0], v = String(a[f] || ''); return run.has(f) ? k : v === k ? v + ' (out of order)' : v; } const v = st.type === 'two' ? (parts(st, f).some(p => a[p]) ? parts(st, f).map(p => (a[p] || '').trim()).join(' \u2026 ') : '') : a[f]; if (!v) return ''; if (st.type === 'bank') { const b = st.bank.find(x => x[0] === v); return b ? b[0] + ') ' + b[1] : v; } if (st.type === 'choice' || st.type === 'focus') return st.items.find(x => x.id === f).options['ABCD'.indexOf(v)] || ''; return String(v).trim().replace(/[.,;:!?]+$/, ''); };
    (S.out = S.out || []).push({ id: S.sid + '-' + st.id + '-' + S.tries[st.id], test: HW.prefix + '-' + st.id, nav: st.nav, score: G.marks[st.id].got + ' / ' + G.marks[st.id].max, answers: [Object.keys(st.keys).map(say)] });
  }
  let hwTo = null, hwFrame = 0;
  function homeSay() {
    const q = S.out || [], n = q.length, busy = n && Date.now() - (S.outAt || 0) < 35000, t = TRY ? 'Trial: nothing is recorded' : !HW.exec ? 'Saved on this device' : n ? busy ? 'Sending to your teacher \u2026' : 'Not sent to your teacher yet. This page tries again by itself; please keep it open.' : Object.keys(S.sub).some(k => { const x = HT.find(y => y.id === k); return S.sub[k] && x && marked(x); }) || HT.some(x => isGame(x) && homeDone(x)) ? '\u2713 Sent to your teacher' : '';
    const here = S.at && HT.find(x => x.id === S.at), txt = here && !marked(here) && !isGame(here);
    $$('[data-hsend]', app).forEach(e => { e.className = 'hsend' + (n && !busy ? ' wait' : ''); e.textContent = txt && !TRY ? '' : t; if (n && !busy && !txt) { const b = document.createElement('button'); b.type = 'button'; b.className = 'lk'; b.textContent = 'Copy my results'; b.title = 'You can paste them into an email to your teacher'; b.onclick = () => homeCopy(b, UNIT.title + '\n' + q.map(r => r.nav + ': ' + r.score).join('\n')); e.append(' ', b); } });
  }
  function homeSend() {      // through a small page of the Course Tests app in a hidden frame: it marks the answers, writes the row in the Practice log and says so. Only then does the row leave the queue
    homeSay(); const q = S.out || []; if (!q.length || TRY || !HW.exec) return; if (navigator.onLine === false) return;
    if (!hwTo) { if (Date.now() - hwFrame < 40000) return; hwFrame = Date.now(); const o = $('#hwFrame'); if (o) o.remove(); const f = document.createElement('iframe'); f.id = 'hwFrame'; f.title = 'Sending'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.src = HW.exec + '?p=' + HW.page + '&course=' + HW.course; document.body.appendChild(f); return; }
    if (Date.now() - (q[0].sent || 0) < 180000) return; q[0].sent = Date.now(); save('S', S);      // one at a time, and no second try for three minutes, not even after a reload: every row the app writes counts as an attempt
    hwTo.w.postMessage({ hw: 'row', id: q[0].id, course: HW.course, student: HW.student || S.full || S.name, test: q[0].test, answers: q[0].answers }, hwTo.o);
  }
  if (HOME) window.addEventListener('message', e => {
    const d = e.data; if (!d || !d.hw || !/^https:\/\/[\w-]+\.googleusercontent\.com$/.test(e.origin)) return;
    if (d.hw === 'ready') { hwTo = { w: e.source, o: e.origin }; homeSend(); }
    if (d.hw === 'done') { S.out = (S.out || []).filter(r => r.id !== d.id); S.outAt = Date.now(); save('S', S); homeSay(); homeSend(); }
    if (d.hw === 'fail') { const x = (S.out || []).find(z => z.id === d.id); if (x) { x.sent = Date.now() - 150000; save('S', S); } homeSay(); }      // refused: again in half a minute
  });
  if (HOME) { setInterval(homeSend, 20000); window.addEventListener('online', homeSend); setTimeout(homeSend, 1500); setInterval(homeSay, 5000); }

  /* ---------- the page to share ---------- */
  function boardFoot(st) {
    const f = $('[data-foot]', app); if (!f || !hasAns(st) || isGame(st)) { if (f) f.innerHTML = ''; return; }
    const own = !BSH.sid && Object.values(B.ans[st.id] || {}).some(v => String(v || '').trim()), h = (BSH.sid ? '<span class="tag">Answers from one of you</span>' : '') + (own ? '<button type="button" class="btn" id="bClear">Clear this page</button>' : '');
    if (f._h === h) return; f._h = h; f.innerHTML = h; const c = $('#bClear', f); if (c) c.onclick = () => { delete B.ans[st.id]; save('B', B); paint(); };
  }
  function boardCover() {
    const live = Date.now() - gAt < 12000, x = live ? '' : '<p class="cvgo"><button type="button" class="btn pri big" data-panel="top">Open the private panel</button></p><p class="cvsmall"><button type="button" class="lk" data-panel="win">Open it as an ordinary window</button></p>', cv = coverStage();
    return cv ? '<section class="stage cover">' + coverHtml(cv, x) + '</section>' : '<div class="gate"><h1>' + esc(UNIT.title) + '</h1>' + x + '</div>';
  }
  const boardWire = () => $$('[data-panel]').forEach(b => b.onclick = () => panelOpen(b.dataset.panel === 'win'));
  let panelWin = null, panelGone = false;
  // Chrome allows one window on top. Meet opens its own when sharing starts, and ours is closed: the next click or key on this page brings it back (not when another device, such as the phone, leads the lesson).
  if (BOARD) ['click', 'keydown'].forEach(n => document.addEventListener(n, e => { if (!panelGone || G.closed || Date.now() - gAt < 12000 || (e.target.closest && e.target.closest('[data-panel]')) || ['Escape', 'Control', 'Alt', 'Shift', 'Meta', 'Tab'].includes(e.key)) return; panelGone = false; panelOpen(false); }, true));
  async function panelOpen(ordinary) {
    if (!kTeach) return; if (panelWin && !panelWin.closed) { try { panelWin.focus(); } catch (e) { } if (Date.now() - gAt < 9000) return; }
    panelGone = false; ytLoad(); const url = new URL('teacher.html', location.href.split(/[?#]/)[0]).href + '?panel#r=' + room + '&k=' + kRoom + '&t=' + kTeach + '&panel=1', h = Math.max(520, Math.min(940, screen.availHeight - 80));
    if (!ordinary && window.documentPictureInPicture) try {      // a small window that stays on top of all others and is not part of the shared window
      const w = await window.documentPictureInPicture.requestWindow({ width: 480, height: h }); panelWin = w; w.document.title = 'Private panel'; w.document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#FBF8F3';
      const f = w.document.createElement('iframe'); f.src = url; f.title = 'Private panel'; f.allow = 'autoplay; clipboard-write'; f.style.cssText = 'border:0;width:100%;height:100%;display:block'; w.document.body.appendChild(f);
      w.addEventListener('pagehide', () => { if (panelWin !== w) return; panelWin = null; panelGone = true; gAt = Math.min(gAt, Date.now() - 12001); boardStatus(); }); return;
    } catch (e) { }
    panelWin = window.open(url, 'gcpanel' + room, 'popup,width=500,height=' + h);
  }
  function boardTools() {
    let t = $('#topTools'); if (!t) { t = document.createElement('span'); t.id = 'topTools'; t.className = 'toptools'; $('.top').insertBefore(t, $('.ctl')); }
    const i = UNIT.stages.findIndex(x => x.id === G.stage), h = '<button type="button" class="btn" id="shareBtn">Student link</button>' + (gAt ? '<span class="pg"><button type="button" class="btn" data-bgo="-1" title="Previous task"' + (i > 0 ? '' : ' disabled') + '>\u2039</button><b class="cnt">' + cntOf(UNIT.stages[i]) + '</b><button type="button" class="btn" data-bgo="1" title="Next task"' + (i < UNIT.stages.length - 1 ? '' : ' disabled') + '>\u203A</button></span>' : '');
    if (t._h === h) return; t._h = h; t.innerHTML = h; $('#shareBtn').onclick = shareOpen; $$('[data-bgo]', t).forEach(b => b.onclick = () => sendMsg({ type: 'c', cmd: 'go', d: +b.dataset.bgo, id: Date.now() }));
  }
  function boardStatus() {      // the panel was closed: the task stays, and one button brings the panel back
    const lost = Date.now() - gAt > 12000; if (!stageById(G.stage)) { const has = !!$('[data-panel]', app); if (has !== lost) { app.innerHTML = boardCover(); boardWire(); cvPaint(); } }
    let b = $('#twice'); const want = lost && !!stageById(G.stage);
    if (want && !b) { b = document.createElement('div'); b.id = 'twice'; b.className = 'twice'; b.innerHTML = 'The panel is closed. <button type="button" class="btn" data-panel="top">Open the panel</button><button type="button" class="btn" data-panel="win">Open it as an ordinary window</button>'; document.body.insertBefore(b, $('#videoHost')); boardWire(); } else if (!want && b) b.remove();
  }

  function flash() { document.body.classList.remove('flash'); void document.body.offsetWidth; document.body.classList.add('flash'); window.scrollTo({ top: 0, behavior: 'smooth' }); }

  let notesOpen = false, finishing = false, chkLive = false; const typedAt = {};      // chkLive is never saved: the page always opens without it
  function liveMarks(st) {      // the marks of what the student has answered so far. A typed answer counts as wrong only when it hasn't changed for 2.5 seconds
    const m = mark(st), a = R.ans[st.id] || {}, o = { ...m, f: {} };
    for (const f of Object.keys(m.f)) {
      const v = st.type === 'two' ? parts(st, f).map(p => String(a[p] || '').trim()) : [String(a[f] || '').trim()]; if (v.some(x => !x)) continue;
      const id = cur + st.id + f, s = v.join('|'), t = typedAt[id]; if (!t || t.s !== s) typedAt[id] = { s, at: Date.now() };
      if (m.f[f] > 0 || !['gaps', 'kwt', 'two'].includes(st.type) || Date.now() - typedAt[id].at > 2500) o.f[f] = m.f[f];
    }
    return o;
  }
  /* ---------- the header never takes more than two lines. Step 1: everything flows on, and the connection pill moves up beside the clock;
     2: smaller buttons, no title; 3: the tools stay on one line that can be moved sideways ---------- */
  const hf = { w: 0, key: '', lv: 0 };
  function headFit(again) {
    const top = $('.top'); if (!top || PANEL || BOARD || MIRROR) return;
    const key = top.textContent.replace(/\d/g, ''), w = innerWidth; if (!again && key === hf.key && w === hf.w) return;
    if (again || w !== hf.w) hf.lv = 0; hf.key = key; hf.w = w;      // the step only goes up while the window keeps its width, so nothing jumps about when a student comes or goes
    const lines = () => { const ys = []; for (const e of $$('.logo,.unit,.menu,.btn,.sw,.ctl button,.net,.clock,.recsign', top)) { const b = e.getBoundingClientRect(), y = b.top + b.height / 2; if (b.width && b.height && !ys.some(z => Math.abs(z - y) < 12)) ys.push(y); } return ys.length; };
    for (;; hf.lv++) { for (const k of [1, 2, 3]) top.classList.toggle('fit' + k, hf.lv >= k); if (hf.lv === 3 || lines() <= 2 && top.scrollWidth <= top.clientWidth + 1) break; }
  }
  window.addEventListener('resize', () => headFit()); if (document.fonts) document.fonts.ready.then(() => headFit(true)); setInterval(() => headFit(), 500);
  /* ---------- text size, full screen, keep the screen on ---------- */
  (function chrome() {
    const top = $('.top'), net = $('#net'); if (!top) return;
    const ZR = PANEL ? 'panel' : BOARD ? 'board' : ROLE; let z = (!MIRROR && +localStorage.getItem('gcu:zoom:' + ZR)) || (PANEL ? .85 : ROLE === 'teacher' ? 1.3 : BOARD ? 1.2 : 1);
    const apply = () => { document.documentElement.style.setProperty('--z', z); if (!MIRROR) localStorage.setItem('gcu:zoom:' + ZR, z); const zp = $('.zp'); if (zp) zp.textContent = Math.round(z * 100) + '%'; };
    apply();
    const box = document.createElement('span'); box.className = 'ctl';
    box.innerHTML = '<button type="button" data-z="-1" title="Smaller text">A\u2212</button><b class="zp" title="Text size"></b><button type="button" data-z="1" title="Bigger text">A+</button><button type="button" id="fs" class="ico" title="Full screen" aria-label="Full screen"></button>';
    const FS_IN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    const FS_OUT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
    const fsPaint = () => { const b = $('#fs', box), on = !!document.fullscreenElement; b.innerHTML = on ? FS_OUT : FS_IN; b.title = on ? 'Leave full screen' : 'Full screen'; b.setAttribute('aria-label', b.title); };
    setTimeout(fsPaint); document.addEventListener('fullscreenchange', fsPaint);
    top.insertBefore(box, net); apply();
    if (ROLE === 'teacher') {
      const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'menu'; mb.title = 'Hide or show the list of stages'; mb.textContent = '\u2630 Stages';
      top.insertBefore(mb, top.firstChild);
      const setNav = h => { document.body.classList.toggle('nonav', h); if (!PANEL) localStorage.setItem('gcu:nonav', h ? 1 : ''); };
      setNav(PANEL || !!localStorage.getItem('gcu:nonav')); mb.onclick = () => setNav(!document.body.classList.contains('nonav'));
    }
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'fs') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); return; }
      if (b.dataset.z) { z = Math.max(PANEL ? .6 : .8, Math.min(2.2, Math.round((z + .1 * b.dataset.z) * 10) / 10)); apply(); }
    };
    let lock = null;
    const wake = async () => { try { if ('wakeLock' in navigator && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { } };
    wake(); document.addEventListener('visibilitychange', wake); document.addEventListener('pointerdown', wake);
  })();

  /* ---------- teacher: no answer is on the page before a click, so the page can be on a shared screen. An option shows right or wrong
     when it is clicked; where there are no options, a click on the gap shows the answer. A second click hides it again. Moving to
     another stage hides everything. After "End task" the student has the key too, so all of it is shown ---------- */
  const SH = { id: null, s: new Set() };
  const isRight = (st, f, v) => { const k = [].concat((st.keys || {})[f] || []); return v === '\u2717' ? !k.includes('\u2713') : k.includes(v) || (!!st.choices && k.some(x => norm(x) === norm(v))); };
  const optOf = b => [b.dataset.x || b.dataset.pick || b.dataset.f, b.dataset.v || b.dataset.w];
  const OPTS = 'button[data-f][data-v],button[data-pick],button[data-x]';
  const askable = st => !!st.keys && EXAM.concat('lead').includes(st.type);
  function keysShown(st) {
    if (T.ended[st.id] || !askable(st)) return st.keys; if (SH.id !== st.id) { SH.id = st.id; SH.s.clear(); }
    const o = {}; for (const f of Object.keys(st.keys)) if (SH.s.has(f) || [].concat(st.keys[f]).some(v => SH.s.has(f + '|' + v))) o[f] = st.keys[f];
    return o;
  }
  function tReveal(root, st) {
    if (!askable(st)) return; const live = !T.ended[st.id];
    $$(OPTS, root).forEach(b => { const [f, v] = optOf(b), on = live && SH.s.has(f + '|' + v), r = on && isRight(st, f, v); b.disabled = !live; b.classList.toggle('tok', r); b.classList.toggle('tno', on && !r); });
    $$('.key', root).forEach(k => k.classList.toggle('khid', live && !k.dataset.kw && !k.textContent && (st.type !== 'lines' || (SH.s.has(k.dataset.k + '|\u2717') && isRight(st, k.dataset.k, '\u2717')))));
    if (st.type === 'lines' && live) $$('[data-xl]', root).forEach(li => { const say = $('.xsay', li); if ($('.khid', li)) { say.hidden = false; say.className = 'xsay'; say.textContent = (tapping() ? 'Tap' : 'Click') + ' the extra word, or:'; } });
  }
  function tAsk(st, e) {
    if (pointOn || T.ended[st.id]) return; const b = e.target.closest(OPTS); let id = '';
    if (b) id = optOf(b).join('|'); else { const g = e.target.closest('.key:not([data-kw]),input[data-f],.bgap,.ordb'), box = g && (g.closest('.g') || g.closest('li,.lead-item')), k = box && $('.key', box); if (k) id = k.dataset.k || k.dataset.kb; }
    if (!id) return; if (SH.s.has(id)) SH.s.delete(id); else SH.s.add(id); fillAll();
  }

  /* ---------- teacher: a click on a gap shows its options beside it, as on the student's page (a copy to look at: only the student answers) ---------- */
  let tPop = null;
  function popShow(st) {
    const stage = $('.tmain .stage'); if (!stage) return;
    $$('.tpop,.gapsp', stage).forEach(x => x.remove());
    if (!tPop || tPop.id !== st.id || pointOn) { tPop = null; return; }
    const pk = $('.pick[data-show="' + tPop.n + '"]', stage), row = $('.opts .optrow[data-row="' + tPop.n + '"]', stage); if (!pk || !row) return;
    const c = row.cloneNode(true); c.classList.add('tpop'); stage.appendChild(c);
    const sp = document.createElement('span'); sp.className = 'gapsp'; (pk.closest('.nb') || pk.closest('.g')).after(sp); sp.style.height = (pk.offsetHeight + c.offsetHeight + 22) + 'px';
    const sr = stage.getBoundingClientRect(), pr = pk.getBoundingClientRect(), zz = stage.offsetWidth ? sr.width / stage.offsetWidth : 1;
    c.style.top = ((pr.bottom - sr.top) / zz - stage.clientTop + 8) + 'px';
  }

  /* ---------- teacher: the student's links and their QR codes. The page covers everything and shows no answers, so it can be open on a shared screen.
     Two parts when the unit has a homework page: in class, and at home (homework mode) for all the tasks or some of them. Only one QR code shows at a time,
     so nobody scans the wrong one. The page to share (BOARD) knows nothing of the homework page: it shows the class link only (Sándor, 31 Dec 2026) ---------- */
  const qrSvg = (url, label) => { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
    return '<svg class="qr" viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="' + label + '"><path fill="#fff" d="M0 0h' + (n + 8) + 'v' + (n + 8) + 'H0z"/><path fill="#000" d="' + d + '"/></svg>'; };
  function copyBtn(cp, inp, said) {
    inp.onclick = () => inp.select();
    cp.onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(inp.value); ok = true; } catch (e) { inp.focus(); inp.select(); try { ok = document.execCommand('copy'); } catch (e2) { } } cp.textContent = ok ? '\u2713 Copied: paste it into ' + said : 'Press Ctrl+C to copy'; if (!ok) inp.select(); setTimeout(() => { cp.textContent = 'Copy link'; }, 4000); };
  }
  function shareOpen() {
    if ($('#share')) return; const HM = ROLE === 'teacher' && !PANEL && UNIT.homework, here = f => new URL(f, location.href.split(/[?#]/)[0]).href + '#r=' + room + '&k=' + kRoom, url = here('index.html');      // never the teacher's key
    const w = document.createElement('div'); w.id = 'share'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', HM ? 'Student links' : 'Join the lesson');
    const X = '<button type="button" class="btn" id="shareX">\u2715 Close</button>', scan = '<p>Scan the code with your phone, or open the link.</p>', line = (id, l) => '<div class="shl"><input id="' + id + 'In" readonly aria-label="' + l + '"><button type="button" class="btn pri" id="' + id + 'Copy">Copy link</button></div>';
    // the page to share is only a button, never a link or a QR code: its address holds the teacher's key, because the private panel opens from it
    const proj = ROLE === 'teacher' && !PANEL ? '<div class="shproj"><button type="button" class="btn" id="projBtn">Open the projector page</button><p>For a projector or a shared window. Answers show only when you show them.</p></div>' : '';
    let all = [], HT1, HT2;
    if (!HM) w.innerHTML = X + '<div class="shin">' + (ICON ? '<img src="' + ICON + '" alt="">' : '') + '<h1>Join the lesson</h1><p class="shs">' + esc(UNIT.title) + '</p>' + qrSvg(url, 'QR code of the student\u2019s link') + scan + line('share', 'The student\u2019s link') + proj + '</div>';
    else {
      HT1 = HM.tasks; HT2 = HM.scored; all = UNIT.stages.filter(x => HT1 ? HT1.includes(x.id) : x.type !== 'cover'); w.className = 'hwbox two';
      w.innerHTML = X + '<div class="shin"><h1>Student links</h1><p class="shs">' + esc(UNIT.title) + '</p><div class="shtwo"><section><h2>In class</h2><p>The student follows your page and you see the answers.</p><div data-qr="c">' + qrSvg(url, 'QR code of the class link') + scan + '</div><button type="button" class="btn" data-qb="c" hidden>Show the QR code</button>' + line('share', 'The class link') + proj + '</section><section><h2>At home <span>homework mode</span></h2><p>The student works alone and can do everything again, as often as they like.</p><div data-qr="h" hidden></div><button type="button" class="btn" data-qb="h">Show the QR code</button>' + line('hw', 'The link for homework mode') +
        '<details class="shpick"><summary>Choose tasks: <b id="hwN"></b></summary><fieldset><p><button type="button" class="lk" data-hall="1">All</button> \u00b7 <button type="button" class="lk" data-hall="">None</button>' + (HT2 ? ' \u00b7 <button type="button" class="lk" data-hall="s">Only tasks with a score</button>' : '') + '</p>' + all.map(x => '<label><input type="checkbox" value="' + x.id + '" checked> ' + NUM[x.id] + '. ' + esc(x.nav) + '</label>').join('') + '</fieldset></details>' +
        '<p class="hrow"><a class="btn" id="homeTry" target="_blank" rel="noopener">Try it yourself</a>' + (HM.sheet ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(HM.sheet) + '">See the results</a>' : '') + '</p><details class="shpick"><summary>How does it work?</summary><p>' + (HT1 ? 'The student can change every setting of the games. Those choices stay in homework mode: your own settings for the lesson don\u2019t change.' + (HM.log ? ' Each score goes into the Practice log of the course.' + (HT2 ? ' The videos and the speaking tasks are practice: no score, and nothing is sent.' : '') : ' The scores stay on the student\u2019s device for now; you don\u2019t get them.') : 'The student submits each task. Only then do the score and the answers show. Each score goes into the Practice log of the course, also when this page is closed. A written text has no score: the student copies it into an email to you.') + '</p></details></section></div></div>';
    }
    document.body.appendChild(w); document.body.classList.add('sharing');
    const close = () => { w.remove(); document.body.classList.remove('sharing'); document.removeEventListener('keydown', key, true); const b = $('#shareBtn'); if (b) b.focus(); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key.startsWith('Arrow')) e.stopPropagation(); };
    document.addEventListener('keydown', key, true); $('#shareX', w).onclick = close; $('#shareIn', w).value = url; copyBtn($('#shareCopy', w), $('#shareIn', w), 'the chat'); $('#shareCopy', w).focus({ preventScroll: true });
    if (proj) $('#projBtn', w).onclick = () => { const o = window.open(new URL('share.html', location.href.split(/[?#]/)[0]).href + '#r=' + room + '&k=' + kRoom + '&t=' + kTeach, 'gcboard' + room); if (o) o.focus(); else $('#projBtn', w).textContent = 'Allow pop-ups, then click again'; };      // a second click goes back to the same tab
    if (!HM) return;
    const inp = $('#hwIn', w), cp = $('#hwCopy', w), bx = $$('input[type=checkbox]', w), qh = $('[data-qr=h]', w), base = here('home.html') + '&h=' + HM.key; copyBtn(cp, inp, 'your email');
    const show = k => ['c', 'h'].forEach(x => { $('[data-qr=' + x + ']', w).hidden = x !== k; $('[data-qb=' + x + ']', w).hidden = x === k || (x === 'h' && !inp.value); });
    const upd = () => { const on = bx.filter(b => b.checked).map(b => b.value); inp.value = on.length ? base + (on.length < bx.length ? '&do=' + on.join(',') : '') : ''; inp.placeholder = 'Choose at least one task'; cp.disabled = !on.length; $('#hwN', w).textContent = on.length === bx.length ? 'all ' + bx.length : on.length + ' of ' + bx.length; $('#homeTry', w).href = (inp.value || base) + '&try=1';
      qh.innerHTML = inp.value ? qrSvg(inp.value, 'QR code of the link for homework mode') + scan : ''; show(!qh.hidden && inp.value ? 'h' : 'c'); };
    upd(); bx.forEach(b => b.onchange = upd); $$('[data-hall]', w).forEach(b => b.onclick = () => { bx.forEach(x => { x.checked = b.dataset.hall === 's' ? HT2.includes(x.value) : !!b.dataset.hall; }); upd(); }); $$('[data-qb]', w).forEach(b => b.onclick = () => show(b.dataset.qb));
  }

  /* ---------- teacher: the lesson plan. The bar beside the stages moves with the clock at the planned pace. It never waits,
     never adapts and never opens a stage. The plan itself opens in a window of its own ---------- */
  let foldOpen = false, paceDemo = 0;
  const hm = m => new Date(Date.parse(PLAN.start) + m * 6e4).toLocaleTimeString('en-GB', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' });
  function planOpen() {
    const s = window.screen, w = window.open('plan.html#r=' + room + '&t=' + kTeach, 'lessonplan', 'popup=yes,left=' + (s.availLeft || 0) + ',top=' + (s.availTop || 0) + ',width=' + Math.round(s.availWidth / 3) + ',height=' + (s.availHeight - 40));
    if (w) w.focus(); else $('#planBtn').textContent = 'Allow pop-ups, then click again';
  }
  /* where the red line is, in planned minutes. During the planned time it follows the plan; at any other time, and in a class without a plan, it follows
     the lesson clock, from the top of the task that was open when the clock started. It never waits and never opens a task */
  function paceNow() {
    const total = STEPS.length ? STEPS[STEPS.length - 1].b : 0;
    if (PLAN) {
      const min = (Date.now() - Date.parse(PLAN.start)) / 6e4;
      if (paceDemo) { const d = (Date.now() - paceDemo) / 4e4 * total; if (d < total && min <= -1) return { min: d, by: 'Preview ' }; paceDemo = 0; }
      if (min >= 0 && min < total) return { min, by: 'Plan ' };
    }
    if (T.started && T.stage && (!T.day || T.day === localDay())) { const m = (T.anchor || 0) + ((T.stopped || Date.now()) - T.started) / 6e4; if (m < total) return { min: m, by: 'clock' }; return { min: total, by: '' }; }
    return { min: PLAN && Date.now() >= Date.parse(PLAN.start) ? total : -1, by: '' };
  }
  const paceFrom = () => { const p = STEPS.find(x => x.id === T.stage); return p ? p.a : 0; };
  function pacePaint() {
    const nav = $('.tnav'); if (!nav) return;
    const { min, by } = paceNow(), i = by ? STEPS.findIndex(p => min < p.b) : -1, on = i >= 0, p = STEPS[i], mark = $('#paceMark'), rows = PLAN ? $$('[data-pace]', nav) : STEPS.map(q => $('.nv[data-go="' + q.id + '"]', nav));
    rows.forEach((x, k) => { const q = STEPS[k], f = x && $('.pf', x); if (!x) return; x.classList.toggle('pnow', k === i); if (f) f.style.height = Math.max(0, Math.min(1, (min - q.a) / q.min)) * 100 + '%'; });
    if (mark) { mark.hidden = !on || !rows[i]; if (on && rows[i]) mark.style.top = rows[i].offsetTop + rows[i].offsetHeight * (min - p.a) / p.min + 'px'; }
    const rl = $$('.rail .rs'), rm = $('#railMark'); rl.forEach((e, k) => { const q = STEPS[k]; $('.rf', e).style.height = Math.max(0, Math.min(1, (min - q.a) / q.min)) * 100 + '%'; e.classList.toggle('pnow', k === i); });
    if (rm) { rm.hidden = !on || !rl[i]; if (on && rl[i]) rm.style.top = rl[i].offsetTop + rl[i].offsetHeight * (min - p.a) / p.min + 'px'; }
    if (!PLAN) return;
    const early = Date.now() < Date.parse(PLAN.start), line = on ? (by === 'clock' ? 'Lesson clock: ' : by + hm(min) + ': ') + Math.ceil(p.b - min) + ' min left here' : early && !T.started ? 'The bar starts at ' + hm(0) + ', ' + new Date(PLAN.start).toLocaleDateString('en-GB', { timeZone: 'Europe/Budapest', day: 'numeric', month: 'short' }) + ', or with the lesson clock' : 'The planned time is over';
    const l = $('#paceLine'); if (l.textContent !== line) l.textContent = line;
    $('#paceDemo').hidden = !!paceDemo || on || Date.now() > Date.parse(PLAN.start) - 6e5;
  }
  if (ROLE === 'teacher') setInterval(pacePaint, 250);
  // the plan's own window is told which stage is open here, so it shows the notes for that one. Same browser only; nothing goes online
  const planCh = PLAN && PLAN.page && !PANEL && window.BroadcastChannel ? new BroadcastChannel('gcu-plan:' + room) : null;
  const planSay = () => { if (planCh) planCh.postMessage({ stage: finishing ? 'finish' : viewId }); };
  if (planCh) { planCh.onmessage = e => { if (e.data.hello) planSay(); }; window.addEventListener('pagehide', () => planCh.postMessage({ bye: 1 })); }

  /* ---------- teacher page ---------- */
  function paintTeacher() {
    const st = stageById(viewId), sSt = stageById(T.stage);
    let nav = '', folded = '', cover = '';
    let clock = 0;
    const rail = '<i class="pr"><i class="pf"></i></i>', step = p => '<div class="nv pstep" data-pace>' + rail + '<span class="t">' + hm(p.a) + '</span><span class="nm">' + esc(p.nav) + '</span></div>';
    let pk = 0;      // the steps of the plan come in its own order; steps that aren't stages (settling in, wrapping up) get a row too
    for (const s of UNIT.stages) {
      const planned = PLAN && PLAN.steps.some(p => p.id === s.id); if (planned) for (; PLAN.steps[pk].id !== s.id; pk++) nav += step(PLAN.steps[pk]);
      const all = cur === '*', sent = all ? roster().filter(k => RS[k].sub[s.id]).length : 0, m = chkLive && !all && marked(s) && (R.sub[s.id] || T.ended[s.id]) ? mark(s) : null;
      const row = '<button type="button" class="nv' + (s.id === viewId ? ' cur' : '') + '" data-go="' + s.id + '"' + (planned ? ' data-pace>' + rail + '<span class="t">' + hm(PLAN.steps[pk++].a) + '</span>' : PLAN ? '>' : '><span class="t">' + clock + '′</span>') + numB(s) + '<span class="nm">' + esc(s.nav) + (s.flexible ? ' <i>flexible</i>' : '') + '</span>' +
        (s.id === T.stage ? '<span class="here" title="The ' + (many() ? 'students are' : 'student is') + ' on this stage">' + (many() ? 'students' : 'student') + '</span>' : '') + (T.ended[s.id] ? '<span class="tag end">ended</span>' : R.sub[s.id] ? '<span class="tag">submitted</span>' : '') + (sent ? '<span class="tag">' + sent + ' of ' + roster().length + ' sent</span>' : '') + (m ? '<span class="sc">' + m.got + '/' + m.max + '</span>' : '') + (isGame(s) && s.game ? '<span class="sc" data-gsc="' + s.id + '"></span>' : '') + '</button>';
      if (DONE.has(s.id)) folded += row; else if (s.type === 'cover' && PLAN) cover = row; else nav += row;
      clock += s.min;
    }
    if (!PLAN) nav += '<i id="paceMark" hidden></i>';
    if (PLAN) {      // finished stages wait in one card, so the list starts with today's first task
      for (; pk < PLAN.steps.length; pk++) nav += step(PLAN.steps[pk]);
      const old = UNIT.stages.filter(s => DONE.has(s.id) && s.type !== 'cover'), sent = old.filter(s => T.ended[s.id] || roster().some(k => RS[k].sub[s.id])).length, open = foldOpen || DONE.has(viewId);
      nav = cover + '<button type="button" class="nv fold" id="foldBtn" aria-expanded="' + open + '"><span class="nm">' + (open ? '\u25be' : '\u25b8') + ' Submitted</span>' + (sent ? '<span class="tag">' + sent + ' of ' + old.length + '</span>' : '<span class="tag">' + old.length + ' tasks</span>') + '</button>' + (open ? '<div class="folded">' + folded + '</div>' : '') + nav + '<i id="paceMark" hidden></i>';
    }
    const hasFields = [...OPEN, ...EXAM].includes(st.type);
    const idx = UNIT.stages.indexOf(st);
    const topTools = '<button type="button" class="btn ' + (T.stage === st.id ? '' : 'pri') + '" id="sendHere" title="' + (T.stage === st.id ? 'The student is on this stage. Click to flash the student\'s screen and go to the top of the stage.' : 'Opens this stage on the student\'s screen') + '">' + (T.stage === st.id ? 'Get attention' : T.stage ? 'Send student' + (many() ? 's' : '') + ' here' : 'Start: send student' + (many() ? 's' : '') + ' here') + '</button><label class="sw" title="On: when you move to another stage, the student moves with you. Off: the student stays put and a Send student here button appears."><input type="checkbox" id="follow"' + (T.follow !== false ? ' checked' : '') + '> Follows me</label>';
    let tools = '<button type="button" class="btn' + (notesOpen ? ' pri' : '') + '" id="notesBtn">Teacher notes</button>';
    if (st.choices) tools += '<label class="sw" title="On: each gap gets three options to choose from instead of typing."><input type="checkbox" id="optsOn"' + ((T.opts || {})[st.id] ? ' checked' : '') + '> Give options</label>';
    if ((hasFields && st.keys) || (isGame(st) && gmCfg(st).fmt !== 'ww')) tools += T.ended[st.id] ? '<button type="button" class="btn" id="resume">Resume task</button>' : '<button type="button" class="btn co" id="endTask" title="Locks the answers and shows the key to the student">End task</button>';
    let stTools = '', vTools = '';
    if (st.transcriptPart) stTools += '<label class="sw" title="On: the student sees the transcript under the task. Off: only you can open it."><input type="checkbox" id="trOn"' + (T.tr[st.id] ? ' checked' : '') + '> Show transcript to ' + (many() ? 'students' : 'student') + '</label>';
    const canChk = EXAM.includes(st.type) && marked(st) && !viewAs && !finishing;
    const chkTool = '<label class="sw chk' + (chkLive ? ' live' : '') + (canChk ? '' : ' dead') + '" title="' + (canChk ? 'On: right answers turn green and wrong ones red on your page, as soon as they are given. The student doesn\u2019t see it. Off: no colours and no scores, so the page can be shown. It is off again after a reload.' : 'Nothing to check here: this has no answer list, or it isn\u2019t your own view of a task.') + '"><input type="checkbox" id="chkOn"' + (chkLive ? ' checked' : '') + (canChk ? '' : ' disabled') + '> Check live</label>';
    if (st.type === 'model') stTools += '<label class="sw" title="Off: whoever turns the model turns it for everybody. On: only you can turn it, and the others watch."><input type="checkbox" id="m3lock"' + (T.m3lock ? ' checked' : '') + '> Only I can move the model</label>';
    if (st.audio) stTools = '<label class="sw" title="Off: the student can\u2019t start the recording. On: the student can play it on the student page."><input type="checkbox" id="playOn"' + ((T.play || {})[st.id] ? ' checked' : '') + '> Let ' + (many() ? 'students' : 'student') + ' play audio</label>' + stTools;
    if (st.type === 'video') {
      vTools += '<button type="button" class="btn" id="vRestart" title="Back to the start of this part of the video">Restart this part</button>';
      if (UNIT.video.parts[st.part].full) vTools += '<label class="sw" title="Off: the page jumps over one passage. On: it plays that passage too."><input type="checkbox" id="vFull"' + (T.video.full ? ' checked' : '') + '> Play the passage left out</label>';
      vTools += '<label class="sw" title="Off: you play the video and share this tab with sound in the call. On: the video also plays on the student\'s own page, in step with yours."><input type="checkbox" id="vOwn"' + (T.video.own ? ' checked' : '') + '> Student has own copy</label>';
      if (T.video.own) vTools += '<label class="sw" title="On: the student starts, stops and rewinds the copy on the student page."><input type="checkbox" id="vFree"' + (T.video.free ? ' checked' : '') + '> Student controls video</label>';
    }
    const vt = $('.vtools', dock); if (vt) { vt.innerHTML = viewAs ? '' : vTools; vt.hidden = !vTools || viewAs; }
    const online = Date.now() - rAt < 9000, navTop = ($('.tnav') || {}).scrollTop || 0;
    const rs = STEPS;      // the thin bar that stays when the list of stages is hidden
    const railH = '<nav class="rail" aria-label="Exercises">' + rs.map(p => { const n = p.id && stageById(p.id), t = (n ? NUM[p.id] + '. ' : '') + p.nav + (PLAN ? ', ' + hm(p.a) : '') + (n && p.id === T.stage ? ' (the ' + (many() ? 'students are' : 'student is') + ' here)' : ''), c = 'rs' + (n && p.id === viewId ? ' cur' : '') + (n && p.id === T.stage ? ' stu' : ''), in1 = '<i class="rf"></i><b>' + (n ? NUM[p.id] : '') + '</b>'; return n ? '<button type="button" class="' + c + '" data-go="' + p.id + '" style="flex-grow:' + p.min + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + in1 + '</button>' : '<div class="' + c + ' brk" style="flex-grow:' + p.min + '" title="' + esc(t) + '">' + in1 + '</div>'; }).join('') + '<i id="railMark" hidden></i></nav>';
    app.innerHTML = '<div class="tgrid">' + railH + '<aside class="tnav' + (PLAN ? ' paced' : '') + '"><div class="navh">Stages <span>' + (PLAN ? PLAN.total : UNIT.stages.reduce((a, s) => a + s.min, 0)) + ' min</span></div>' + (PLAN ? '<p id="paceLine"></p>' : '') + nav + (PLAN ? '<button type="button" class="btn ghost" id="paceDemo" hidden>Show me how the bar moves (40 seconds)</button>' : '') +
      '<div class="navf"><button type="button" class="btn" id="startClock">' + (T.started ? 'Restart clock' : 'Start clock') + '</button>' + (T.started ? '<button type="button" class="btn" id="stopClock">' + (T.stopped ? 'Continue clock' : 'Stop clock') + '</button>' : '') + '<button type="button" class="btn pri" id="finish">Finish lesson</button><button type="button" class="btn ghost" id="wipe" title="Clears the stages, the marks and the answers on this computer">Clear all answers</button></div></aside>' +
      (notesOpen ? '<aside class="tnotes" id="tnotes"><div class="nh"><b>Teacher notes</b><span>Visible only to you</span><button type="button" id="notesX" title="Close the notes">\u2715</button></div><p>' + esc(st.notes || '') + '</p>' + (isGame(st) ? '<table class="pairs">' + st.pairs.map(p => '<tr><td><b>' + esc(p[0]) + '</b></td><td>' + esc(p[1]) + (p[2] ? '<br><i lang="hu">' + esc(p[2]) + '</i>' : '') + '</td></tr>').join('') + '</table>' : '') + '</aside>' : '') +
      '<main class="tmain">' +
      '<div id="stubar" hidden></div><div class="lag" id="lag" role="status" hidden></div><div class="sturow"><p class="stuline" id="stu"></p><span class="stools">' + (finishing ? '' : stTools) + '</span></div>' + (isGame(st) && !finishing ? '<div class="wwctl">' + wwTeacherHtml(st) + '</div>' : '') + (finishing ? '' : '<div id="group" hidden></div>') +
      (finishing ? finishHtml() : viewAs
        ? '<div class="asStudent"><p class="asl" data-asl>This is exactly what the student sees now' + (sSt ? '' : ' (no stage opened yet)') + '</p><span class="shp" hidden><button type="button" data-shape="phone">Phone</button><button type="button" data-shape="computer">Computer</button></span><span class="shp big"><button type="button" id="mirBig">' + (mirBig ? 'Fit to the window' : 'Larger') + '</button></span><div id="mirslot" style="height:' + mir.h + 'px"></div>' + '</div>'
        : stageHtml(st, 'teacher')) +
      '</main></div>';
    let tt = $('#topTools'); if (!tt) { tt = document.createElement('span'); tt.id = 'topTools'; tt.className = 'toptools'; $('.top').insertBefore(tt, $('.ctl')); }
    tt.innerHTML = '<button type="button" class="btn" id="shareBtn" title="' + (UNIT.homework && !PANEL ? 'The links for the lesson and for homework mode, with QR codes' : 'The student\u2019s link and its QR code') + ', on a page without answers: safe to show on a shared screen">Student link' + (UNIT.homework && !PANEL ? 's' : '') + '</button>' + (PLAN && PLAN.page && !PANEL ? '<button type="button" class="btn" id="planBtn" title="Opens your lesson plan in a window of its own, on the left of the screen. Only you see it: don\'t share that window">Lesson plan</button>' : '') + '<span class="pg"><button type="button" class="btn" id="stBack" title="Previous stage"' + (idx ? '' : ' disabled') + '>\u2039</button><b class="cnt">' + cntOf(st) + '</b><button type="button" class="btn" id="stNext" title="Next stage"' + (idx < UNIT.stages.length - 1 ? '' : ' disabled') + '>\u203A</button></span>' +
      tools.replace('>Teacher notes<', '>Notes<') + '<label class="sw view"><input type="checkbox" id="viewAs"' + (viewAs ? ' checked' : '') + (cur === '*' ? ' disabled' : '') + '> Student view</label>' + chkTool + topTools + '<button type="button" class="btn' + (pointOn ? ' co' : '') + '" id="ptBtn" title="' + (pointOn ? 'Pointer is on: click a sentence, a gap or a line and it lights up on the student\'s screen. Click it again to clear. Click this button to switch the pointer off.' : 'Switch on, then click a sentence, a gap or a line: it lights up on the student\'s screen') + '">Point</button>';
    headFit(); $('.tnav').scrollTop = navTop;
    $('#shareBtn').onclick = shareOpen;
    if ($('#planBtn')) $('#planBtn').onclick = planOpen;
    if (PLAN) { $('#foldBtn').onclick = () => { foldOpen = !(foldOpen || DONE.has(viewId)); if (!foldOpen && DONE.has(viewId)) goTo(PLAN.steps.find(p => p.id).id); else paint(); }; $('#paceDemo').onclick = () => { paceDemo = Date.now(); pacePaint(); }; planSay(); } pacePaint();
    $('#notesBtn').onclick = () => { notesOpen = !notesOpen; paint(); };
    const nx = $('#notesX'); if (nx) nx.onclick = () => { notesOpen = false; paint(); };
    $('#stBack').onclick = () => { if (idx) goTo(UNIT.stages[idx - 1].id); };
    $('#stNext').onclick = () => { if (st.type === 'cover' && PLAN) goTo(PLAN.steps.find(p => p.id).id); else if (idx < UNIT.stages.length - 1) goTo(UNIT.stages[idx + 1].id); };      // from the cover to today's first task, past the finished ones
    showVideo(st.type === 'video' && !viewAs && !finishing);
    // wiring
    $('#ptBtn').onclick = () => { pointOn = !pointOn; if (pointOn && viewAs) { viewAs = false; setTimeout(paint, 0); } document.body.classList.toggle('pointing', pointOn); if (!pointOn && T.point) { T.point = null; commit(); } else paint(); };
    const goTo = id => { if (PANEL) document.body.classList.add('nonav'); finishing = false; finBack(); if (id !== viewId) { notesOpen = false; T.pic = null; } if (trial) { trial = null; phStop(); clearTimeout(landT); scoreStop(); rsfxStop(); rlvStop(); } T.closed = 0; viewId = id; if (T.follow !== false && T.stage && roster().some(onl)) clockOn(); if (T.follow !== false && T.stage && T.stage !== id) { T.stage = id; commit(); } else paint(); if (viewAs) setTimeout(viewTop, 60); };
    $$('[data-go]').forEach(b => b.onclick = () => goTo(b.dataset.go));
    const fo = $('#follow'); if (fo) fo.onchange = () => { T.follow = fo.checked; if (fo.checked && T.stage && T.stage !== st.id) T.stage = st.id; commit(); };
    $('#sendHere').onclick = () => { if (T.stage === st.id) T.focus = Date.now(); T.stage = st.id; clockOn(); commit(); };
    const e1 = $('#endTask'); if (e1) e1.onclick = () => { T.ended[st.id] = true; commit(); };
    const e2 = $('#resume'); if (e2) e2.onclick = () => { delete T.ended[st.id]; T.reopen[st.id] = (T.reopen[st.id] || 0) + 1; commit(); };
    const tr = $('#trOn'); if (tr) tr.onchange = () => { T.tr[st.id] = tr.checked; commit(); };
    const pl1 = $('#playOn'); if (pl1) pl1.onchange = () => { (T.play = T.play || {})[st.id] = pl1.checked; commit(); };
    const ml = $('#m3lock'); if (ml) ml.onchange = () => { T.m3lock = ml.checked; commit(); };
    const ck1 = $('#chkOn'); if (ck1) ck1.onchange = () => { chkLive = ck1.checked; paint(); };
    const vf = $('#vFull'); if (vf) vf.onchange = () => { T.video.full = vf.checked; commit(); };
    const vfr = $('#vFree'); if (vfr) vfr.onchange = () => { T.video.free = vfr.checked; commit(); };
    const oo = $('#optsOn'); if (oo) oo.onchange = () => { (T.opts = T.opts || {})[st.id] = oo.checked; commit(); };
    const vow = $('#vOwn'); if (vow) vow.onchange = () => { T.video.own = vow.checked; if (!vow.checked) T.video.free = false; commit(); };
    const vr = $('#vRestart'); if (vr) vr.onclick = () => { const s0 = segsOf(st.part)[0][0]; try { player.seekTo(s0, true); player.pauseVideo(); } catch (e) { } T.video.t = s0; T.video.playing = false; commit(); };
    const jp = $('.asStudent #join'); if (jp) jp.disabled = true;
    if ($('#mirBig')) $('#mirBig').onclick = e => { mirBig = !mirBig; e.target.textContent = mirBig ? 'Fit to the window' : 'Larger'; mirrorPaint(); viewTop(); };
    $$('.shp button[data-shape]', app).forEach(x => { x.onclick = () => { mirShape = x.dataset.shape; mirrorPaint(); }; });
    $('#viewAs').onchange = e => { viewAs = e.target.checked; paint(); if (viewAs) setTimeout(viewTop, 60); };      // the whole screen of the student fits under the bar
    $('#startClock').onclick = () => { T.started = Date.now(); T.anchor = paceFrom(); T.stopped = T.finStop = 0; commit(); };
    if ($('#stopClock')) $('#stopClock').onclick = () => { const now = Date.now(); if (T.stopped) { T.started += now - T.stopped; T.stopped = 0; } else T.stopped = now; T.finStop = 0; commit(); };
    $('#finish').onclick = () => { finishing = !finishing; if (!finishing) finBack(); else if (T.started && !T.stopped) T.stopped = T.finStop = Date.now(); commit(); window.scrollTo(0, 0); };
    $$('[data-crit]', app).forEach(b => b.onclick = () => { const c = (T.crit[st.id] = T.crit[st.id] || {}), k = b.dataset.crit, v = +b.dataset.c; if (c[k] === v) delete c[k]; else c[k] = v; save('T', T); fillAll(); });
    if (finishing) finishWire();
    $('#wipe').onclick = e => { const wb = e.currentTarget; if (PANEL) { if (!wb.dataset.sure) { wb.dataset.sure = 1; wb.textContent = 'Sure? Press again to clear everything'; setTimeout(() => { delete wb.dataset.sure; wb.textContent = 'Clear all answers'; }, 5000); return; } } else if (!confirm('Clear the stages, the marks and the answers, here and on the student\'s screen?')) return; auto.off = true; localStorage.removeItem(LS + ':R'); localStorage.removeItem(LS + ':RS'); RS = {}; save('T', { names: T.names, nums: T.nums, order: T.order, stage: null, ended: {}, reopen: {}, adj: {}, tr: {}, focus: 0, video: { part: null, playing: false, t: 0, full: false, free: false }, ww: 0, wwScore: '', started: 0, day: T.day, recName: T.recName, wipe: Date.now(), rec: { course: (T.rec || {}).course, students: (T.rec || {}).students } }); window.addEventListener('pagehide', () => localStorage.removeItem(LS + ':RS')); location.reload(); };
    $$('[data-adj] button').forEach(b => b.onclick = () => {
      const f = b.parentElement.dataset.adj, cur = mark(st).f[f], nx = Math.max(0, Math.min(st.marksEach || 1, cur + (+b.dataset.d)));
      (T.adj[st.id] = T.adj[st.id] || {})[f] = nx; commit();
    });
    const gcf = () => (T.gm[st.id] = T.gm[st.id] || (c => ({ fmt: c.fmt, n: c.n }))(gmCfg(st)));
    gmSetWire(gcf, commit);
    const fresh = () => { const c = gcf(); c.n = (c.n || 1) + 1; delete T.ended[st.id]; };
    const grs = $('#gmRestart'); if (grs) grs.onclick = () => { fresh(); const here = T.stage === st.id; gmSent = here && !trialOn(st) ? st.id : null; commit(); const m = $('#gmMsg'); if (m && !here) m.textContent = 'The student is on another task now. To bring the student here, press \u201c' + (T.stage ? 'Send student here' : 'Start: send student here') + '\u201d.'; };
    const gsd = $('#gmSend'); if (gsd) gsd.onclick = () => { trial = null; phStop(); clearTimeout(landT); scoreStop(); rsfxStop(); rlvStop(); fresh(); T.stage = st.id; clockOn(); gmSent = st.id; commit(); };
    const gty = $('#gmTry'); if (gty) gty.onclick = () => { trial = trialOn(st) ? null : { id: st.id, s: null }; gmSel = null; phStop(); if (!trial) { clearTimeout(landT); scoreStop(); rsfxStop(); rlvStop(); } paint(); };
    if (askable(st) && !finishing && !viewAs) { const sg = $('.stage', app); if (sg) sg.addEventListener('click', e => tAsk(st, e)); }
    if (trialOn(st)) { const sg = $('.stage', app); if (sg) { gmWire(sg, st); sg.addEventListener('click', e => { const gb = e.target.closest('[data-g]'); if (gb && !gb.disabled) gmClick(st, gb); }); } }
    if (st.type === 'mcq' && !finishing && !viewAs) { const sg = $('.stage', app); if (sg) sg.addEventListener('click', e => { if (pointOn || e.target.closest('.tpop')) return; const pk = e.target.closest('.pick[data-show]'), n = pk && pk.dataset.show !== '0' ? pk.dataset.show : null; tPop = n && !(tPop && tPop.n === n) ? { id: st.id, n } : null; popShow(st); }); }
    const wsc = $('#wwScore'); if (wsc) wsc.oninput = () => { T.wwScore = wsc.value; save('T', T); };
    fillAll(); if (st.type === 'mcq' && !viewAs && !finishing) popShow(st); else tPop = null;
  }
  function gmSetWire(gcf, commit) {      // the selects of a game; gcf gives the settings that are changed, commit shows them
    const on = (q, f) => { const e = $(q); if (e) e.onchange = () => { f(e.value); commit(); }; };
    on('#gmFmt', v => { const c = gcf(); if (v.slice(0, 2) === 'ww') { T.ww = +v.slice(2); c.fmt = 'ww'; } else c.fmt = v; });
    on('#gmWorld', v => { gcf().look = v === 'garden' ? 'gardens' : 'trip'; }); on('#gmLook', v => { gcf().look = v; }); on('#gmBonus', v => { gcf().bonus = v === 'off' ? false : v; }); on('#gmVis', v => { gcf().vis = v; });
    on('#gmEx', v => { if (HOME) localStorage.setItem(LS + ':exp', ({ always: '1', never: '0' })[v] || v); else gcf().ex = v; });
    $$('[data-mz]').forEach(e => e.onchange = () => { gcf()[e.dataset.mz] = isNaN(e.value) ? e.value : +e.value; commit(); });
  }
  const gmLookHtml = (st, c) => (c.fmt === 'roulette' ? '<span class="lookfix" title="Roulette has its own look: the roulette table with a painted host. Casino looks are for adult students only; this lesson has them switched on.">Look: Roulette table (fixed)</span>' : c.fmt === 'wheel' ? '<span class="lookfix" title="The painted looks clash with the wheel, so it always uses Plain.">Look: Plain (fixed for the wheel)</span>' : (c.fmt === 'maze' && window.DragonMaze.GARDENS ? '<label title="The same game in two worlds">World: <select id="gmWorld">' + [['space', SPACE[0]], ['garden', GARDEN[0]]].map(([v, l]) => '<option value="' + v + '"' + ((v === 'garden') === mzGreen(c.look) ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' : '') + '<label>Look: <select id="gmLook">' + looksFor(c.fmt).filter(k => c.fmt !== 'maze' || mzGreen(k) === mzGreen(c.look)).map(k => '<option value="' + k + '"' + (k === c.look ? ' selected' : '') + '>' + LOOKS[k] + '</option>').join('') + '</select></label>' + (c.fmt === 'maze' ? [['way', 'How'], ['speed', 'Speed'], ['foes', c.look === 'station' ? 'Robots' : mzGreen(c.look) ? 'Guards' : 'Dragons'], ...(mzFlat(c.look) ? [] : [['fire', !mzGreen(c.look) ? 'Red dragon breathes fire' : c.cast === 'adult' ? 'Captain shoots his crossbow' : 'Captain throws his net'], ['music', 'Music'], ...(mzGreen(c.look) && !HOME ? [['cast', 'Version']] : [])])].map(([k, l]) => '<label>' + l + ': <select data-mz="' + k + '">' + Object.entries(MAZE[k]).filter(([v]) => k !== 'foes' || !mzFlat(c.look) || (v > 0 && v < 4)).map(([v, t]) => '<option value="' + v + '"' + (v === String(k === 'cast' ? c.castSet : c[k]) ? ' selected' : '') + '>' + (HOME ? t.replace(/^The student (\w+)s\b/, 'You $1') : t) + '</option>').join('') + '</select></label>').join('') : '') + (c.fmt === 'show' ? '<label title="Cards are shown, turned over and shuffled. The student follows one and picks it.">Card shuffle: <select id="gmBonus">' + [['full', 'after every third question'], ['good', 'without bad cards'], ['off', 'off']].map(([v, l]) => '<option value="' + v + '"' + (v === (c.bonus || 'off') ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' + (st.game.vis ? '<label title="A drawing that may give the student an idea. It never shows the words of the answer.">Picture clue: <select id="gmVis">' + [['one', 'once in a game'], ['all', 'for every question'], ['off', 'off']].map(([v, l]) => '<option value="' + v + '"' + (v === c.vis ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' : '') : '')) + (st.optionSets && (isQ(c.fmt) || isWh(c.fmt)) ? '<label title="The reason and the meanings after an answer. Where nothing is explained, the next question comes by itself. When the student chooses, there is a switch in the game.">Explanations: <select id="gmEx">' + [...(HOME ? [] : [['stu', 'the student chooses']]), ['always', 'after every answer'], ['wrong', 'only after a wrong answer'], ['never', 'never']].map(([v, l]) => '<option value="' + v + '"' + (v === (HOME ? expMode(c) : c.ex) ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' : '');      // the look and the rules of a game: for the teacher, and for the student in homework
  function wwTeacherHtml(st) {      // the teacher picks the game: our own formats first, the Wordwall templates as a reward round
    const g = UNIT.wordwall.games || [], c = gmCfg(st), cur = c.fmt === 'ww' ? 'ww' + T.ww : c.fmt;
    const opt = (v, l) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>';
    let h = '<label>Game: <select id="gmFmt">' + (st.game ? '<optgroup label="Our games">' + Object.keys(GF).filter(k => fmtOk(k) || k === 'bet').map(k => fmtOk(k) ? opt(k, GF[k][0]) : '<option value="bet" disabled>' + GF[k][0] + ' \u00b7 OFF</option>').join('') + '</optgroup>' : '') +
      (g.length ? '<optgroup label="Wordwall">' + g.map((x, i) => opt('ww' + i, 'Wordwall: ' + x.label)).join('') + '</optgroup>' : '') + '</select></label>';
    if (c.fmt !== 'ww') return h + gmLookHtml(st, c) +
      '<button type="button" class="btn" id="gmRestart" title="Gives the student a fresh round of this game. Finished rounds stay in the list and in the saved file.">Restart the student\u2019s game</button>' +
      '<button type="button" class="btn' + (trialOn(st) ? ' pri' : '') + '" id="gmTry" title="The game as the student plays it, only on this page. Nothing is sent to the student and nothing goes into the record.">' + (trialOn(st) ? 'Stop playing' : 'Play it yourself (private)') + '</button>' + (trialOn(st) ? '<div class="alone"><b>Only you see this game</b><span>It isn\u2019t on the student\u2019s screen, and it isn\u2019t saved.</span><button type="button" class="btn pri" id="gmSend">Send this game to the student</button></div>' : '') + '<span class="gmsg1" id="gmMsg" role="status"></span>';
    return h + (g.length
      ? '<p><a target="_blank" rel="noopener" href="' + esc(g[T.ww] ? g[T.ww].url : '#') + '">Open this game yourself</a>' + (UNIT.wordwall.results ? ' · <a target="_blank" rel="noopener" href="' + esc((g[T.ww] && g[T.ww].results) || UNIT.wordwall.results) + '">Wordwall results page</a>' : '') + '</p>'
      : '<p class="warn">No Wordwall game has been set for this lesson yet.</p>') +
      '<label>Wordwall score (type it in): <input id="wwScore" value="' + esc(T.wwScore) + '" size="8"></label>';
  }
  function commit() { if (T.show && T.show.id !== T.stage) T.show = null; save('T', T); push(0); paint(); }
  const RANK = ['not reached', 'started', 'done'];
  const autoStatus = st => cur === '*' || roster().length > 1 ? RANK[Math.max(0, ...roster().map(k => RANK.indexOf(as(k, () => autoStatus1(st)))))] : autoStatus1(st);      // a group: as far as anyone came
  /* ---------- the end of the lesson: what was done, what is carried over, and the lesson record ----------
     Format: classroom-record.md of the lesson follow-up. Status: done, started, not reached; "skipped" = the teacher
     tapped it away, so it is not offered again. */
  const lessonStages = () => UNIT.stages.filter(s => s.type !== 'cover');
  function autoStatus1(st) {
    if (st.type === 'cards') { const c = (T.cd || {})[st.id], u = (T.used || {})[st.id] || 0; return !c || !c.n ? 'not reached' : c.shown || u >= (st.min || 5) * 30 ? 'done' : 'started'; }
    const a = Object.values(R.ans[st.id] || {}).some(v => String(v || '').trim()), used = (T.used || {})[st.id] || 0, min = st.min || 5;      // a stage without planned minutes counts as done only when something was really done
    if (R.sub[st.id] || T.ended[st.id]) return 'done';
    if (isGame(st)) { const s = gmLive(st); return Object.keys((T.gmHist || {})[st.id] || {}).length || T.wwScore ? 'done' : s && (s.log.length || Object.keys(s.place).length) ? 'started' : 'not reached'; }
    if (st.type === 'video') return (T.vdone || {})[st.part] ? 'done' : used > 20 ? 'started' : 'not reached';
    if (st.type === 'task') return Object.keys((T.crit || {})[st.id] || {}).length || used >= min * 45 ? 'done' : a || used > 45 ? 'started' : 'not reached';
    if ((st.type === 'goals' || st.type === 'check') && (UNIT.goals || []).every(g => (R.ans[st.id] || {})[g.id])) return 'done';
    if (OPEN.includes(st.type)) return a || used >= min * 30 ? (used >= min * 30 ? 'done' : 'started') : used > 45 ? 'started' : 'not reached';
    return a ? 'started' : used > 45 ? 'started' : 'not reached';
  }
  const statusOf = st => (T.stat || {})[st.id] || autoStatus(st);
  /* The clock starts with the first task that is sent and stops with "Finish lesson" (going back to the lesson lets it run on, unless the record is saved) */
  function clockOn() { const at = T.stage; newDay(); T.stage = at; if (!T.started) { T.started = Date.now(); T.stopped = 0; T.anchor = paceFrom(); } }
  function finBack() { if (T.finStop && !T.closed) T.stopped = 0; T.finStop = 0; }
  /* A class can take several lessons. On a new day the page remembers how every task stood (T.base), so the record of the lesson holds
     only what was done in it, and the clock starts from 0 */
  const hash = x => { let h = 5381; for (const c of x) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  const sigT = st => hash(JSON.stringify([!!T.ended[st.id], (T.stat || {})[st.id] || '', (T.vdone || {})[st.part] || 0]));
  const sigS = st => { const a = R.ans[st.id] || {}, given = Object.keys(a).filter(f => String(a[f] || '').trim() && a[f] !== (st.start || {})[f]).sort().map(f => [f, a[f]]), g = (R.gm || {})[st.id] || {}; return hash(JSON.stringify([given, !!R.sub[st.id], (T.crit || {})[st.id] || {}, (g.log || []).length, Object.keys(g.place || {}).length, Object.keys((T.gmHist || {})[st.id] || {}).length])); };
  const SIG0 = hash(JSON.stringify([[], false, {}, 0, 0, 0]));
  const usedNow = st => ((T.used || {})[st.id] || 0) - (((T.base || {}).used || {})[st.id] || 0);
  function today(st) { const b = T.base; if (!b) return true; return usedNow(st) > 45 || b.t[st.id] !== sigT(st) || roster().some(k => as(k, () => sigS(st)) !== ((b.s[k] || {})[st.id] || SIG0)); }
  const recStatus = st => { const s = statusOf(st); return today(st) || s === 'skipped' ? s : s === 'done' ? 'done earlier' : 'not reached'; };
  function newDay() {
    const day = localDay(), was = T.day || (T.started ? dayOf(T.started) : T.savedAt && T.stage ? dayOf(T.savedAt) : ''); if (was === day || (was && T.started && Date.now() - T.started < 216e5)) return false;      // a lesson that runs past midnight is still one lesson
    if (was) { T.base = { t: {}, s: {}, used: { ...T.used } }; for (const st of UNIT.stages) T.base.t[st.id] = sigT(st); for (const k of roster()) T.base.s[k] = as(k, () => Object.fromEntries(UNIT.stages.map(st => [st.id, sigS(st)]))); T.play = {}; T.pic = null; for (const c of Object.values(T.cd || {})) c.sent = c.reveal = false; T.stage = null; T.started = T.stopped = T.finStop = T.closed = 0; T.recName = T.recAt = ''; T.rec = (T.rec || {}).course === undefined ? {} : { course: T.rec.course }; }
    T.day = day; save('T', T); return !!was;      // a class opened for the very first time is no new day: the view stays where the teacher has just clicked
  }
  function stopText() {
    const L = lessonStages(), open1 = L.find(s => ['started', 'not reached'].includes(statusOf(s))), last = L.filter(s => ['done', 'started'].includes(recStatus(s))).pop();
    if (!last) return 'before the first stage';
    if (!open1) return 'the whole lesson was finished';
    return statusOf(last) === 'started' ? 'in the middle of “' + last.nav + '”' : 'after “' + last.nav + '”';
  }
  const localDay = () => dayOf(Date.now());
  const lessonDay = () => T.started && T.day ? T.day : localDay();      // a lesson that runs past midnight belongs to the day it began
  const dayOf = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const whoWas = () => roster().filter(k => T.names[k] || RS[k].name).map(nameOf).join(', ');
  function finishHtml() {
    const L = lessonStages(), left = L.filter(s => statusOf(s) !== 'done'), done = L.filter(s => recStatus(s) === 'done'), old = L.filter(s => recStatus(s) === 'done earlier'), rec = T.rec || {};
    const row = s => { const v = statusOf(s); return '<li class="fr ' + v.replace(' ', '') + '"><span class="fn"><b>' + NUM[s.id] + '. ' + esc(s.nav) + '</b><small>' + s.min + ' min planned' + (usedNow(s) > 0 ? ', ' + Math.max(1, Math.round(usedNow(s) / 60)) + ' used' : '') + (v === 'started' ? ', started' : '') + '</small></span><span class="fb">' +
      (v === 'done' ? '<button type="button" class="opt" data-st="' + s.id + '" data-to="started">Not finished</button>'
        : '<button type="button" class="opt' + (v !== 'skipped' ? ' sel' : '') + '" data-st="' + s.id + '" data-to="carry">' + (UNIT.when_short && UNIT.when_short !== 'carry' ? 'Not finished' : 'Carry over') + '</button><button type="button" class="opt' + (v === 'skipped' ? ' sel' : '') + '" data-st="' + s.id + '" data-to="skipped">Skip</button><button type="button" class="opt" data-st="' + s.id + '" data-to="done">Was done</button>') + '</span></li>'; };
    const inp = (k, l, v, ph) => '<label>' + l + '<input data-rec="' + k + '" value="' + esc(rec[k] !== undefined ? rec[k] : v) + '" placeholder="' + esc(ph || '') + '"' + (k === 'date' ? ' type="date"' : '') + '></label>';
    return '<section class="stage finish"><header class="sh"><div><h2>Finish lesson</h2><p class="instr">' + (left.length ? 'These stages were not finished. ' + ({ essential: 'The course plan saves the main speaking task for the next lesson, or sets it as homework. The other stages are left out.', writeoff: 'The course plan leaves them out.' }[UNIT.when_short] || 'They are carried over to the next lesson unless you tap Skip.') : 'Every stage was finished.' + (UNIT.when_short && UNIT.when_short !== 'carry' ? '' : ' Nothing is carried over.')) + '</p></div></header>' +
      '<ul class="flist">' + left.map(row).join('') + '</ul>' + (done.length ? '<details class="fdone" open><summary>Finished today (' + done.length + ')</summary><ul class="flist">' + done.map(row).join('') + '</ul></details>' : '') + (old.length ? '<p class="fold1">Finished in earlier lessons, so not in today\u2019s record: ' + old.map(s => NUM[s.id] + '. ' + esc(s.nav)).join('; ') + '</p>' : '') +
      '<h3>For the record</h3><div class="frec">' + inp('date', 'Date', lessonDay()) + inp('course', 'Course', UNIT.record || '', 'course name or code') + inp('stop', 'Where you stopped', '', stopText()) + '</div>' +
      '<p class="fnote">The lesson number comes from the course records, and attendance from your raw notes. Press \u201cSave lesson record\u201d, then type #done in your raw notes.</p>' + (dirCan ? '<p class="fnote" id="dirLine"></p>' : '') +
      '<div class="foot"><button type="button" class="btn pri big" id="saveRes">Save lesson record</button><button type="button" class="btn" id="finBack">Back to lesson</button><span id="fmsg" role="status"></span></div></section>';
  }
  function finishWire() {
    $$('[data-st]', app).forEach(b => b.onclick = () => { const id = b.dataset.st, to = b.dataset.to; if (to === 'carry') { const st = stageById(id); delete T.stat[id]; if (autoStatus(st) === 'done') T.stat[id] = 'started'; } else T.stat[id] = to; commit(); });
    $$('[data-rec]', app).forEach(i => i.oninput = () => { T.rec[i.dataset.rec] = i.value; save('T', T); });
    $('#finBack').onclick = () => { finishing = false; finBack(); commit(); };
    $('#saveRes').onclick = async e => { const b = e.currentTarget, dl1 = b.dataset.dl; b.disabled = true; if (dirCan && !dirH && !dl1 && !await dirPick()) { b.disabled = false; b.dataset.dl = 1; b.textContent = 'Save to Downloads'; $('#fmsg').textContent = 'Nothing is saved yet: no folder was chosen.'; return; } const m = await saveResults(); T.closed = Date.now(); T.finStop = 0; save('T', T); if ($('#fmsg')) { $('#fmsg').textContent = m + (T.rec.course || UNIT.record ? '' : ' Not filled in: the course.'); $('#saveRes').disabled = false; $('#saveRes').textContent = 'Save lesson record'; delete $('#saveRes').dataset.dl; } dirSay(/could not be reached/.test(m) ? 'The folder could not be reached, so this record went to Downloads.' : ''); autoPaint(); if (!UNIT.sample) doneNote(m); };
    dirSay();
  }
  // a group: one record for the lesson; every answer carries the student's name, so the follow-up reads it like any other
  function buildRecord() {
    const L = roster(); if (L.length < 2) return buildRecord1();
    const all = L.map(k => [nameOf(k), as(k, buildRecord1)]), out = all[0][1].out, tag = (n, o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [n + ' \u00b7 ' + k, v]));
    out.stages.forEach((row, i) => {
      const rows = all.map(([n, r]) => [n, r.out.stages[i]]); row.status = recStatus(stageById(row.id));
      if (row.game) { row.game = { rounds: rows.flatMap(([n, r]) => r.game.rounds.map(x => ({ student: n, ...x, answers: x.answers.map(y => ({ student: n, ...y })) }))), unfinished: null }; row.byStudent = rows.map(([n, r]) => ({ student: n, rounds: r.game.rounds.length, last: r.game.rounds.length ? r.game.rounds[r.game.rounds.length - 1].got : null, unfinished: r.game.unfinished })); return; }
      row.byStudent = rows.map(([n, r]) => ({ student: n, answers: r.answers, score: r.marks ? r.marks.got + '/' + r.marks.max : '', submitted: r.submitted }));
      const did = rows.filter(([, r]) => r.marks); row.answers = Object.assign({}, ...rows.map(([n, r]) => tag(n, r.answers))); row.submitted = rows.some(([, r]) => r.submitted);
      if (did.length) { row.key = Object.assign({}, ...did.map(([n, r]) => tag(n, r.key))); row.marks = { f: Object.assign({}, ...did.map(([n, r]) => tag(n, r.marks.f))), got: did.reduce((a, [, r]) => a + r.marks.got, 0), max: did.reduce((a, [, r]) => a + r.marks.max, 0) }; }
    });
    out.goals = out.goals.map((g, i) => ({ ...g, byStudent: all.map(([n, r]) => ({ student: n, before: r.out.goals[i].before, after: r.out.goals[i].after, teacher: r.out.goals[i].teacher })) }));
    const top = all[0][1].lines, cut = top.findIndex(x => x.startsWith('## ')), lines = cut < 0 ? top.slice() : top.slice(0, cut);
    for (const [n, r] of all) { const c = r.lines.findIndex(x => x.startsWith('## ')); lines.push('# ' + n, ''); if (c >= 0) lines.push(...r.lines.slice(c)); else lines.push('(no answers)', ''); }
    return { out, lines };
  }
  function buildRecord1() {
    const rec = T.rec || {}, gs = goalsStage(), ck = UNIT.stages.find(x => x.type === 'check'), rate = (st, g) => +((R.ans[(st || {}).id] || {})[g] || 0) || null;
    const seen = lessonStages().filter(s => recStatus(s) === 'done' || recStatus(s) === 'started'), course = rec.course !== undefined ? rec.course : UNIT.record || '';
    const out = { id: UNIT.id, unit: UNIT.title, record: UNIT.record || '', savedAt: new Date().toISOString(), final: true, course: UNIT.code && course === UNIT.record ? UNIT.code : course, courseName: course, date: rec.date || lessonDay(), lessons: '', students: [], stop: rec.stop || stopText(),
      sample: !!UNIT.sample, level: UNIT.level, minutesPlanned: UNIT.minutes, homework: ck && seen.includes(ck) ? ck.homework || '' : '', goals: (UNIT.goals || []).map(g => ({ id: g.id, goal: g.text, cefr: g.cefr || '', before: rate(gs, g.id), after: rate(ck, g.id), teacher: ck && T.crit[ck.id] && T.crit[ck.id][g.id] !== undefined ? CAN[T.crit[ck.id][g.id]] : '' })), leftOut: UNIT.leftOut || [], wordwallScore: T.wwScore || '', stages: [] };
    const lines = ['# ' + UNIT.title + ' – lesson record' + (UNIT.sample ? ' (sample lesson)' : ''), '', 'Course: ' + (course || '(not filled in)') + (out.course !== course ? ' (' + out.course + ')' : '') + ' · Date: ' + out.date, 'Stopped: ' + out.stop, ''];
    const list = (h, v) => { const x = lessonStages().filter(s => v.includes(recStatus(s))); if (x.length) lines.push(h + ': ' + x.map(s => s.nav).join('; ')); };
    list('Done', ['done']); list('Done in earlier lessons', ['done earlier']); list('Carried over', ['started', 'not reached']); list('Skipped (not offered again)', ['skipped']);
    if (out.homework) lines.push('Homework: ' + out.homework);
    lines.push('');
    for (const st of lessonStages()) {
      const base = { id: st.id, title: st.nav, type: st.type, status: recStatus(st), minPlanned: st.min, minUsed: Math.round(Math.max(0, usedNow(st)) / 6) / 10 };
      if (!today(st)) { const m0 = marked(st) && R.sub[st.id] ? mark(st) : null; out.stages.push({ ...base, earlier: true, answers: {}, key: null, marks: null, submitted: false, ended: false, ...(m0 ? { earlierScore: m0.got + '/' + m0.max } : {}), ...(isGame(st) ? { game: { rounds: [], unfinished: null } } : {}) }); continue; }
      if (isGame(st)) {
        const hist = Object.values((T.gmHist || {})[st.id] || {}), s = gmLive(st), D = s ? gmDerive(st, s, gmVerdict(st, s)) : null;
        const live = D && !D.done && (s.log.length || D.placed) ? { fmt: D.fmt, ...(D.fmt === 'maze' && mzGreen(gmCfg(st).look) ? { garden: 1 } : {}), got: D.got, max: D.max, wrong: D.wrong, answers: gmAnswers(st, s, D) } : null;
        out.stages.push({ ...base, game: { rounds: hist, unfinished: live }, wordwallScore: T.wwScore || '' });
        if (!hist.length && !live) continue;
        lines.push('## ' + st.nav);
        const roundLines = (r, label) => { lines.push(label + ' · ' + gfOf(r) + ' · score ' + r.got + '/' + r.max + (r.points === undefined ? '' : ' · ' + r.points + (r.fmt === 'bet' ? ' in chips' : ' points')) + (r.wrong ? ' · ' + r.wrong + ' wrong' : '') + (r.at ? ' · ' + hhmm(r.at) : '')); r.answers.forEach(x => lines.push('- ' + x.def + ' → ' + (x.his || '(no answer)') + (x.his === x.key ? '' : '  (key: ' + x.key + ')'))); };
        hist.forEach((r, i) => roundLines(r, 'Round ' + (i + 1))); if (live) roundLines(live, 'Unfinished round');
        lines.push(''); continue;
      }
      const a = readable(st, R.ans[st.id] || {}), has = Object.values(a).some(v => String(v || '').trim());
      const m = marked(st) && (has || R.sub[st.id] || T.ended[st.id]) ? mark(st) : null;
      const row = { ...base, model: st.model || '', answers: a, key: m ? readableKey(st) : null, marks: m && st.type === 'order' ? { ...m, f: Object.fromEntries(Object.entries(m.f).map(([f, v]) => [st.items.find(x => x.id === f).text, v])) } : m, submitted: !!R.sub[st.id], ended: !!T.ended[st.id] };
      const ac = Object.entries((T.acc || {})[st.id] || {}); if (ac.length) row.accepted = Object.fromEntries(ac);
      const crit = (T.crit || {})[st.id]; if (st.type === 'task') row.criteria = st.criteria.map((c, i) => ({ text: c, teacher: crit && crit[i] !== undefined ? CAN[crit[i]] : '' }));
      out.stages.push(row);
      if (!has && !crit) continue;
      lines.push('## ' + st.nav + (m ? ' – ' + m.got + '/' + m.max : ''));
      for (const [f, v] of Object.entries(a)) if (String(v || '').trim()) lines.push('- ' + f + ': ' + String(v).replace(/\s*\n\s*/g, ' ') + (m && row.key[f] ? '  (key: ' + row.key[f].join(' / ') + '; ' + row.marks.f[f] + ' of ' + (st.marksEach || 1) + ')' : ''));
      ac.forEach(([f, L]) => lines.push('- ' + f + ', accepted by the teacher although not on the list: ' + L.join(' / ')));
      if (row.criteria) row.criteria.filter(c => c.teacher).forEach(c => lines.push('- ' + c.text + ': ' + c.teacher));
      lines.push('');
    }
    return { out, lines };
  }
  // letters and field codes mean nothing after the lesson: write what the student really chose
  function readable(st, a) {
    const o = {};
    if (st.type === 'cards') return cdReadable(st, a);
    if (st.type === 'model') return m3Readable(st, a);
    if (st.type === 'two') { for (const it of st.items) if (!it.ex && parts(st, it.id).some(p => a[p])) o[it.id] = parts(st, it.id).map(p => a[p] || '').join(' \u2026 '); return o; }
    for (const [f, v] of Object.entries(a)) {
      if (st.items && (st.type === 'choice' || st.type === 'focus')) { const it = st.items.find(x => x.id === f); o[f] = v ? it.options['ABCD'.indexOf(v)] : ''; }
      else if (st.type === 'bank') { const b = st.bank.find(x => x[0] === v); if (v) o[f] = b ? b[0] + ') ' + b[1] : v; }
      else if (st.type === 'goals' || st.type === 'check') { const g = (UNIT.goals || []).find(x => x.id === f); if (g) o[g.text] = v ? RATE[v - 1] : ''; else o[f] = v; }
      else if (st.type === 'task') { const t = st.table, mm = t && f.match(new RegExp('^' + t.id + '(\\d)([abc])$')); if (mm) o['Row ' + mm[1] + ', ' + t.head['abc'.indexOf(mm[2])]] = v; else if (st.choose && f === st.choose.id) o[st.choose.label] = v ? st.choose.options['ABCD'.indexOf(v)] : ''; else o[f] = v; }
      else if (st.type === 'order') { const it = st.items.find(x => x.id === f); if (v) o[it ? it.text : f] = v; }
      else if (st.type === 'lead') { const it = st.items.find(x => x.id === f); if (it && it.rank) { if (v) o[f] = rankOf(v).map((x, i) => (i + 1) + '. ' + it.rank[x - 1]).join('; '); } else o[f] = it && it.bullets ? String(v || '').split('\n').map(x => x.replace(/^\s*\u2022\s*/, '').trim()).filter(Boolean).join('; ') : v; }
      else o[f] = v;
    }
    // what a letter stands for: the question or the label the student saw
    const lab = [...(st.fields || []), ...(st.type === 'lead' ? st.items : [])], out = {};
    for (const [k, v] of st.type === 'order' ? Object.entries(o).sort((x, y) => x[1] - y[1]) : Object.entries(o)) { const l = lab.find(x => x.id === k); out[l ? l.label : k] = v; }
    return out;
  }
  const readableKey = st => { const o = {}; for (const [f, acc] of Object.entries(st.keys)) { if (st.type === 'order') { o[st.items.find(x => x.id === f).text] = acc; continue; } if (st.type === 'bank') { o[f] = acc.map(L => L + ') ' + (st.bank.find(b => b[0] === L) || [])[1]); continue; } const it = (st.type === 'choice' || st.type === 'focus') && st.items.find(x => x.id === f); o[f] = it ? acc.map(l => it.options['ABCD'.indexOf(l)]) : acc; } return o; };
  /* the course folder on the teacher's computer (Google Drive for desktop), chosen once in this browser. The record is written straight into it;
     without it, or when it can't be reached, the record is downloaded as before. UNIT.folder = the course's own folder inside the chosen one */
  const dirAuto = ROLE === 'teacher' && !!window.showDirectoryPicker && !!window.indexedDB, dirCan = dirAuto && !PANEL, dirKey = UNIT.folder ? 'courses' : room; let dirH = null;
  const idb = (mode, fn) => new Promise((ok, no) => { const q = indexedDB.open('gcu-folder', 1); q.onupgradeneeded = () => q.result.createObjectStore('h'); q.onerror = () => no(q.error); q.onsuccess = () => { const x = q.result.transaction('h', mode), r = fn(x.objectStore('h')); x.oncomplete = () => { q.result.close(); ok(r.result); }; x.onerror = x.onabort = () => { q.result.close(); no(x.error); }; }; });
  // every class of every course uses the same choice, so it must be the real "Course Admin": a course's folder alone, or a folder of old copies with the same names in it, is not accepted
  const dirOk = h => !UNIT.folder || /^Course Admin( \(\d+\))?$/.test(h.name);
  /* A class that had no `folder` yet kept the choice under its own room. When it is the real "Course Admin", it is taken over for every class, so that a new version never asks again */
  async function dirKept() {
    const h = await idb('readonly', o => o.get(dirKey)); if (h && dirOk(h)) return h;
    const o = dirKey === room ? null : await idb('readonly', x => x.get(room)); if (!o || !dirOk(o)) return null;
    idb('readwrite', x => x.put(o, dirKey)).catch(() => { }); return o;
  }
  if (dirAuto) dirKept().then(h => { dirH = h; auto.known = true; dirSay(); autoTick(true); }).catch(() => { auto.known = true; });
  const dirIn = h => UNIT.folder && h.name !== UNIT.folder ? h.getDirectoryHandle(UNIT.folder) : h;
  const dirName = () => UNIT.folder && dirH.name !== UNIT.folder ? dirH.name + ' \u203a ' + UNIT.folder : dirH.name;
  async function dirPick() {      // true: a folder was chosen, and it is the right one
    let h; try { h = await window.showDirectoryPicker({ id: 'gcu-courses', mode: 'readwrite' }); } catch (e) { return false; }      // closed without a choice
    if (!dirOk(h)) { dirNo('Please choose \u201cCourse Admin\u201d itself, not \u201c' + h.name + '\u201d.'); return false; }
    try { await dirIn(h); } catch (e) { dirNo('There is no \u201c' + UNIT.folder + '\u201d in \u201c' + h.name + '\u201d.'); return false; }
    dirH = h; idb('readwrite', o => o.put(h, dirKey)).catch(() => { }); dirSay(); return true;
  }
  const dirNo = m => { dirSay(m); if (!$('#dirLine')) recNote('That is not the right folder', '<p>' + esc(m) + '</p><p>The page finds the course\u2019s own folder in it, and the choice then holds for every class.</p>'); };
  function dirSay(msg) {
    const l = $('#dirLine'); if (!l) return;
    l.className = 'fnote dir ' + (dirH && !msg ? 'good' : 'warn');
    l.innerHTML = (msg ? '<b>' + esc(msg) + '</b> ' : '') + (dirH ? '<span>' + (msg ? '' : '\u2713 ') + 'The record goes into <b>' + esc(dirName()) + '</b>.</span> ' : '<span><b>This will go to Downloads.</b> Choose the folder once, and every record goes there' + (UNIT.folder ? ': choose <b>Course Admin</b>, the page finds \u201c' + esc(UNIT.folder) + '\u201d in it' : '') + '.</span> ') + '<button type="button" class="btn' + (dirH ? '' : ' co') + '" id="dirBtn">' + (dirH ? 'Choose another folder' : 'Choose folder') + '</button>';
    $('#dirBtn').onclick = dirPick;
  }
  async function dirSave(name, text) {
    if (!dirH || (await dirH.requestPermission({ mode: 'readwrite' })) !== 'granted') return false;
    await dirPut(await dirIn(dirH), name, text); return true;
  }
  async function dirPut(d, name, text) { const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close(); }
  /* One file per lesson. It keeps the name it got first, so a date or course corrected later never makes a second file.
     The page writes it by itself while the lesson goes on ("final": false); "Save lesson record" makes it the final one.
     Nothing is written before a student's first answer of the day (or a "Where you stopped"), so preparing a class leaves no file.
     A fuller file that this page didn't write (another computer, answers cleared) is never lost: the page doesn't write over it by itself, and
     "Save lesson record" keeps it beside the new one */
  const recJson = t => { try { return JSON.parse(t.match(/```json\s*(\{[\s\S]*\})\s*```/)[1]); } catch (e) { return null; } };
  const recWeight = o => ((o || {}).stages || []).reduce((n, s) => n + Object.values(s.answers || {}).filter(v => String(v == null ? '' : v).trim()).length + (s.game ? (s.game.rounds || []).reduce((m, x) => m + 1 + (x.answers || []).length, 0) + (((s.game.unfinished || {}).answers || []).length) : 0), 0);
  const recWork = () => { const b = (T.base || {}).s || {}; return !!String((T.rec || {}).stop || '').trim() || roster().some(k => as(k, () => UNIT.stages.some(st => sigS(st) !== ((b[k] || {})[st.id] || SIG0)))); };
  function recText(final) {
    const { out, lines } = buildRecord(); out.final = final;
    if (!T.recName) T.recName = [out.courseName, out.date, UNIT.title].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, '-') + ' – Unit answers.md';
    if (!final) lines.splice(1, 0, '', 'Saved by the page during the lesson, ' + clock5(Date.now()) + '. The lesson was not closed with \u201cSave lesson record\u201d yet.');
    lines.push('## Data for the follow-up (JSON)', '', '```json', JSON.stringify(out, null, 1), '```', '');
    return { out, text: lines.join('\n'), name: T.recName };
  }
  const clock5 = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  // the file that is there now, when it holds more than the new one and isn't this page's own last one
  async function fuller(d, name, out) {
    let t; try { t = await (await (await d.getFileHandle(name)).getFile()).text(); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
    const o = recJson(t); return o && o.savedAt !== T.recAt && recWeight(o) > recWeight(out) ? t : null;
  }
  const auto = { st: '', at: 0, sig: '', busy: null };      // st: '' ready, ok, folder, ask, less, err
  const recSig = o => hash(JSON.stringify({ ...o, savedAt: 0, final: 0, stages: o.stages.map(x => ({ ...x, minUsed: 0 })) }));
  const autoSt = () => !dirAuto ? 'none' : !dirH && auto.known ? 'folder' : auto.st;
  async function autoSave() {
    if (!dirAuto || auto.busy || auto.off) return;
    if (!dirH) { auto.st = 'folder'; autoPaint(); return; }
    let go; auto.busy = new Promise(ok => { go = ok; });
    try {
      if ((await dirH.queryPermission({ mode: 'readwrite' })) !== 'granted') { auto.st = 'ask'; return; }
      if (['folder', 'ask'].includes(auto.st)) auto.st = '';
      if (passive || waiting) return;
      if (!T.started || !recWork()) { if (auto.st !== 'err') auto.st = ''; return; }
      const r = recText(!!T.closed), sig = recSig(r.out); if (sig === auto.sig && auto.st === 'ok') return;
      const d = await dirIn(dirH); if (await fuller(d, r.name, r.out)) { auto.st = 'less'; return; }
      if (auto.off) return; await dirPut(d, r.name, r.text); if (auto.off) return; auto.sig = sig; auto.at = Date.now(); auto.st = 'ok'; T.recAt = r.out.savedAt; save('T', T);
    } catch (e) { auto.st = 'err'; } finally { auto.busy = null; go(); autoPaint(); }
  }
  // every five seconds: is it time? At most one file a minute, the first one at once
  function autoTick(now) { if (ROLE !== 'teacher') return; if (now || auto.st !== 'ok' || Date.now() - auto.at > 55000) autoSave(); autoPaint(); }
  function autoPaint() {      // the sign beside the clock: green only when the record really is in the folder
    const net = $('#net'); if (!net || ROLE !== 'teacher') return; let b = $('#recSign');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'recSign'; ($('#clock') || net).before(b); b.onclick = autoFix; }
    let st = passive ? '' : autoSt(); const work = !st && !passive && T.started && recWork(); auto.wait = work ? auto.wait || Date.now() : 0;
    if (work && Date.now() - auto.wait > 30000) st = 'err';      // there are answers and still no file: never stay silent, whatever the reason is
    const done = T.closed && st === 'ok';
    const [cls, tx, tip] = passive ? ['', '', ''] : {
      '': ['idle', 'Record: waiting for answers', 'The page saves the record by itself from the first answer on. Folder: ' + (dirH ? dirName() : '')],
      ok: ['good', (done ? 'Lesson record saved ' : 'Record saved ') + clock5(auto.at), 'In ' + (dirH ? dirName() : '') + (done ? '' : '. The page saves it again whenever something changes')],
      folder: ['warn', PANEL ? 'Record not saved: choose the folder on the teacher page' : 'Record not saved: choose folder', 'The page can\u2019t save the lesson record by itself until you choose the folder'],
      ask: ['warn', PANEL ? 'Record not saved: allow it on the teacher page' : 'Record not saved: click to allow', 'Chrome asks for the folder again. Click here, then choose \u201cAllow on every visit\u201d, and it won\u2019t ask again'],
      less: ['warn', 'Record not saved: click to see why', 'Today\u2019s file in the folder has more answers than this page'],
      err: ['warn', 'Record not saved: try again', 'The folder could not be reached. Is Google Drive running?'],
      none: ['warn', 'Record: save it at the end', 'This browser can\u2019t save by itself. Use Chrome on the computer, or press \u201cSave lesson record\u201d at the end']
    }[st];
    b.hidden = !tx; b.className = 'recsign ' + cls; if (b.textContent !== tx) b.textContent = tx; b.title = tip;
  }
  async function autoFix() {
    const st = autoSt();
    if (!dirAuto) return recNote('This browser can\u2019t save by itself', '<p>At the end of the lesson, press <b>Finish lesson</b>, then <b>Save lesson record</b>. In Chrome on the computer the page saves the record by itself.</p>');
    if (PANEL && (st === 'folder' || st === 'ask')) return;
    if (st === 'folder') await dirPick();
    else if (st === 'ask') { try { await dirH.requestPermission({ mode: 'readwrite' }); } catch (e) { } }
    else if (st === 'less') return recNote('Today\u2019s file has more answers than this page', '<p>The page didn\u2019t write over it. This happens after \u201cClear all answers\u201d, or when the lesson began on another computer.</p><p>If this page has the right answers, press <b>Finish lesson</b>, then <b>Save lesson record</b>. The older file is kept beside the new one.</p>');
    if (auto.busy) await auto.busy; auto.sig = ''; await autoSave();
  }
  function recNote(title, html, then) {      // a short message in the middle of the page
    const old = $('#note'); if (old) old.remove();
    const w = document.createElement('div'); w.id = 'note'; w.innerHTML = '<div class="nbox" role="dialog" aria-modal="true" aria-labelledby="noteT"><h2 id="noteT">' + esc(title) + '</h2>' + html + '<button type="button" class="btn pri big" id="noteOk">OK</button></div>';
    const close = () => { w.remove(); document.removeEventListener('keydown', key, true); if (then) then(); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.body.appendChild(w); document.addEventListener('keydown', key, true); $('#noteOk', w).onclick = close; $('#noteOk', w).focus();
  }
  async function saveResults() {
    if (auto.busy) await auto.busy; const { out, text, name } = recText(true);
    try {
      if (dirH && (await dirH.requestPermission({ mode: 'readwrite' })) === 'granted') {
        const d = await dirIn(dirH), was = await fuller(d, name, out); let kept = '';
        if (was) { kept = name.replace(' – Unit answers.md', '') + ' – earlier copy ' + clock5(Date.now()).replace(':', '.') + '.md'; await dirPut(d, kept, was); }
        if (await dirSave(name, text)) {
          T.recAt = out.savedAt; auto.sig = recSig(out); auto.at = Date.now(); auto.st = 'ok'; save('T', T);
          return '\u2713 Saved in ' + dirName() + '.' + (kept ? ' The file that was there had more answers, so it is kept too, as \u201c' + kept + '\u201d.' : '');
        }
      }
    } catch (e) { }
    if (dirAuto) auto.st = dirH ? 'err' : 'folder';
    dl(name, text, 'text/markdown'); return (dirH ? 'The folder could not be reached. ' : '') + 'Saved to your downloads.';
  }
  // a lesson ends with #done in the raw notes: say so at the moment it is due
  function doneNote(m) {
    if (!/^\u2713/.test(m)) return recNote('The record is in your Downloads', '<p>The follow-up can\u2019t find it there. ' + (dirCan ? 'Press <b>Choose folder</b> on this page, then <b>Save lesson record</b> again' : 'Move it to the course folder') + ' before you type <b>#done</b>.</p>');
    recNote('Lesson record saved', '<p>Now type <b class="hd">#done</b> in your raw notes, if you haven\u2019t yet. That starts the follow-up.</p>');
  }
  function dl(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  /* ---------- shared painting ---------- */
  /* ---------- pointer: the teacher marks one spot, the student sees it ---------- */
  const PT = 'h2, .instr, p, li, .g, .lead-item';
  const ptList = root => $$(PT, root).filter(e => !e.closest('.pophint, [data-tr], [data-foot], [data-ww], [data-gm], .adj, .opts, .art'));
  let pointOn = false, lastPt = 0;
  function applyPoint(root, st) {
    $$('.pointed', root).forEach(e => e.classList.remove('pointed'));
    const p = ROLE === 'teacher' ? T.point : G.point;
    if (!p || !st || p.id !== st.id || st.type === 'cards') return;
    const el = ptList(root)[p.i]; if (!el) return;
    el.classList.add('pointed');
    if (ROLE === 'student' && p.at !== lastPt) { lastPt = p.at; try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }
  }
  if (ROLE === 'teacher') document.addEventListener('click', e => {
    if (!pointOn || viewAs) return;
    const root = e.target.closest && e.target.closest('.tmain .stage'); if (!root) return;
    const list = ptList(root); let el = e.target.closest(PT);
    while (el && !list.includes(el)) el = el.parentElement && el.parentElement.closest(PT);
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const i = list.indexOf(el), id = root.dataset.stage;
    T.point = T.point && T.point.id === id && T.point.i === i ? null : { id, i, at: Date.now() };
    commit();
  }, true);

  // the time spent on each stage: counted while the lesson clock runs and this page leads
  if (ROLE === 'teacher') setInterval(() => { if (!T.started || T.stopped || !T.stage || passive || finishing || T.closed) return; T.used[T.stage] = (T.used[T.stage] || 0) + 1; if (T.used[T.stage] % 5 === 0) save('T', T); }, 1000);

  if (ROLE === 'teacher') { setInterval(() => autoTick(), 5000); document.addEventListener('visibilitychange', () => { if (document.hidden) autoTick(true); }); }

  if (ROLE === 'teacher') document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const a = document.activeElement, tag = a && a.tagName;
    if (tag === 'INPUT' && a.type !== 'checkbox' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'IFRAME') return;
    const b = $(e.key === 'ArrowLeft' ? '#stBack' : '#stNext');
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });

  function fillAll() {
    picPaint();
    if (ROLE === 'student') {
      aplPaint();
      const st = stageById(G.stage), root = $('.stage', app); if (!st || !root) return;
      if (st.type === 'cards') { cdStudent(root, st); return; }
      if (st.type === 'model') m3Paint(root, st);
      if (BOARD) { fill(root, st, 'student', S.ans[st.id], G.marks[st.id], G.keys[st.id], BSH.sid || BSH.key); if (isGame(st)) gmPaint(root, st, 'student'); applyPoint(root, st); return; }
      const shown = S.sub[st.id] || G.ended[st.id];
      fill(root, st, 'student', S.ans[st.id], shown ? G.marks[st.id] : null, G.keys[st.id], S.sub[st.id] || G.ended[st.id]);
      if (isGame(st)) gmPaint(root, st, 'student');
      applyPoint(root, st);
    } else {
      barFill();
      const root = $('.stage', app);
      if (root && root.dataset.stage) {
        const st = stageById(root.dataset.stage), has = R.sub[st.id] || T.ended[st.id], mk1 = !chkLive || !marked(st) || cur === '*' ? null : has ? mark(st) : EXAM.includes(st.type) ? liveMarks(st) : null;      // Check live off: no colours and no score on the teacher's page, before and after Submit
        setTimeout(() => { if (!viewAs) applyPoint(root, st); });
        if (viewAs) { const sn = teacherSnap(); fill(root, st, 'preview', R.ans[st.id], has ? sn.marks[st.id] : null, sn.keys[st.id], true); }
        else fill(root, st, 'teacher', R.ans[st.id], mk1, keysShown(st), true); if (!viewAs) { tReveal(root, st); accPaint(root, st, mk1); }
        if (st.type === 'cards') { cdTeacher(root, st); return; }
        if (st.type === 'model' && !viewAs) m3Paint(root, st);
        const foot = $('[data-foot]', root);
        if (foot && viewAs) {
          const open = OPEN.includes(st.type), exam = EXAM.includes(st.type) && !st.keysless;
          foot.innerHTML = T.ended[st.id] ? '<span class="tag end">Task ended \u00b7 answers shown</span>'
            : open ? (R.sub[st.id] ? '<span class="tag done">\u2713 Sent</span><button type="button" class="btn" disabled>Change my answer</button>' : '<button type="button" class="btn pri" disabled>Send</button>')
              : exam ? (R.sub[st.id] ? '<span class="tag">\u2713 Sent</span>' : '<button type="button" class="btn pri" disabled>Send</button>') : '';
        }
        else if (foot && cur === '*') foot.innerHTML = '';
        else if (foot && marked(st)) { const m = mark(st); foot.innerHTML = (R.sub[st.id] ? '<span class="tag">\u2713 Submitted</span>' : '<span class="tag wait">Not submitted yet</span>') + (chkLive ? '<span class="score">Score now: ' + m.got + ' / ' + m.max + '</span>' : ''); }
        else if (foot && OPEN.includes(st.type)) foot.innerHTML = T.ended[st.id] ? '' : R.sub[st.id] ? '<span class="tag done">\u2713 Submitted</span>' : '<span class="tag wait">Not submitted yet</span>';
        if (isGame(st)) gmPaint(root, st, gmMode(st));
        const ww = $('[data-ww]', root), wwOn = isGame(st) && gmCfg(st).fmt === 'ww'; if (ww && wwOn !== !!ww.innerHTML) ww.innerHTML = wwOn ? '<p class="wait">The student plays the Wordwall game here. Ask the student to share this tab in the call; the game and the score box are above.</p>' : '';
        const trBox = $('[data-tr]', root);
        if (trBox && viewAs) { const want = T.tr[st.id] && st.transcriptPart ? '1' : ''; if (trBox.dataset.on !== want) { trBox.dataset.on = want; trBox.innerHTML = want ? '<details class="tr" open><summary>Transcript</summary><p>' + esc(UNIT.transcripts[st.transcriptPart]) + '</p></details>' : ''; } }
        if (trBox && !trBox.innerHTML && st.transcriptPart && !viewAs) trBox.innerHTML = '<details class="tr"><summary>Transcript: your own copy (the student doesn\u2019t see it)</summary><p>' + esc(UNIT.transcripts[st.transcriptPart]) + '</p></details>';
      }
      $$('[data-gsc]').forEach(el => { const gs = stageById(el.dataset.gsc), s = gmLive(gs), hist = Object.values((T.gmHist || {})[gs.id] || {}), D = s ? gmDerive(gs, s, gmVerdict(gs, s)) : null, last = hist[hist.length - 1]; el.textContent = D && (s.log.length || D.placed) ? D.got + '/' + D.max : last ? last.got + '/' + last.max : ''; });
      const stu = $('#stu'); if (stu) {
        const online = Date.now() - rAt < 9000, sv = stageById(R.view), k = lag(), al = $('#lag'), asl = $('.asl[data-asl]', app);
        if (al) { const h = k ? lagHtml(k) : ''; if (al._h !== h) { al._h = h; al.innerHTML = h; al.className = 'lag ' + k; al.hidden = !h; } }
        if (asl) { const tx = k === 'old' ? 'The student has an older version of this page. This is what it shows after a reload' : k ? 'NOT on the student\u2019s screen now. This is what the student sees after catching up' : !online ? 'Nobody is connected. This is what a student would see' : mir.free ? 'You are looking round. The student\u2019s page stays where it is' : 'This is exactly what the student sees now' + (T.stage ? '' : ' (no stage opened yet)'); if (asl.textContent !== tx) asl.textContent = tx; }
        const gm = $('#gmMsg'); if (gm && gmSent && !trial) { const st = stageById(T.stage); if (gmSent !== T.stage) gmSent = null; else if (!k && ((R.gm || {})[gmSent] || {}).key === gmCfg(st).fmt + ':' + gmCfg(st).n) { gm.textContent = '\u2713 The student\u2019s screen shows the new round of ' + gf(gmCfg(st).fmt, gmCfg(st).look)[0] + '.'; } else gm.textContent = k && k !== 'late' ? 'Not sent yet: ' + LAG[k].toLowerCase() + '.' : 'Sending the new round \u2026'; }
        const L1 = roster(); if (cur === '*') stu.innerHTML = '<b class="' + (L1.some(onl) ? 'on' : 'off') + '">' + L1.filter(onl).length + ' of ' + L1.length + ' connected</b>' + (studentVideoLine() ? ' \u00b7 ' + esc(studentVideoLine()) : '');
        else stu.innerHTML = (online ? '<b class="on">Online</b>' : '<b class="off">Not connected</b>') + (R.joined ? '' : ' · has not pressed Join yet') + (online ? ' · On the student’s screen: ' : ' · Last on the student’s screen: ') + esc(sv ? sv.nav : 'waiting screen') + (studentVideoLine() ? ' · ' + esc(studentVideoLine()) : '');
      }
    }
  }
  function paintStatus() {
    if (ROLE === 'teacher') mirrorPaint();
    const up = net.up.filter(Boolean).length, el = $('#net'); if (!el) return;
    const other = ROLE === 'teacher' ? Date.now() - rAt < 9000 : Date.now() - gAt < 9000;
    el.className = 'net ' + (up ? (other ? 'good' : 'half') : 'bad');
    if (HOME) { document.body.classList.remove('cut'); el.className = 'net good'; el.textContent = 'Homework mode'; el.title = 'Your answers are saved on this device'; return; }
    if (BOARD) { boardStatus(); el.textContent = !up && !other ? 'No connection' : other ? 'Ready' : 'Panel closed'; el.className = 'net ' + (other ? 'good' : 'half'); return; }
    el.textContent = ROLE === 'teacher' && up && many() && other ? roster().filter(onl).length + ' of ' + roster().length + ' connected' : !up ? 'No connection … trying again' : other ? (ROLE === 'teacher' ? 'Student connected' : 'Connected to your teacher') : (ROLE === 'teacher' ? 'Student not connected' : 'Teacher not connected');
    if (ROLE === 'teacher') document.body.classList.toggle('hasboard', boardOn());
    if (ROLE === 'student') document.body.classList.toggle('cut', !up || !other);
    el.title = LOCAL ? 'Try-out on this computer' : up + ' of ' + RELAYS.length + ' routes open';
    let bar = $('#twice');
    if (passive && !bar) {
      bar = document.createElement('div'); bar.id = 'twice'; bar.className = 'twice';
      bar.innerHTML = 'The teacher page is open in another tab or on another device, and that one is leading now. Close the other one, or <button type="button" class="btn">Lead from this page</button>';
      document.body.insertBefore(bar, $('#videoHost'));
      $('button', bar).onclick = () => { born = Date.now(); passive = false; bar.remove(); askLead(); };
    } else if (!passive && bar) bar.remove();
    if (ROLE === 'teacher' && VER && cur !== '*' && R.ver > VER && Date.now() - rAt < 9000 && !$('#newer')) { const nb = document.createElement('div'); nb.id = 'newer'; nb.className = 'twice'; nb.innerHTML = 'The student has a newer version of this lesson. <button type="button" class="btn">Reload this page</button>'; document.body.insertBefore(nb, $('#videoHost')); $('button', nb).onclick = () => location.replace(location.pathname + '?u=' + R.ver + location.hash); }
    if (ROLE === 'teacher') { const c = $('#clock'); if (c) { c.textContent = T.started ? mmss(((T.stopped || Date.now()) - T.started) / 1000) : '0:00'; c.classList.toggle('stopped', !!T.stopped); c.title = T.stopped ? 'The clock is stopped' : 'Time since the start of the lesson'; } }
  }
  setInterval(() => { if (ROLE === 'teacher' && !passive && !waiting && newDay()) { viewId = firstView(); finishing = false; paint(); } paintStatus(); if (ROLE === 'teacher') fillAll(); else gmRefresh(); }, 1000);
  /* a recording for a listening task: locked like the texts, opened with the key in the link. The bar stands outside #app, so that it plays on when the page is drawn again */
  const AUD = { id: '', url: {} };
  async function audioFor(st) {
    let bar = $('#audbar'); const want = st && st.audio ? st.id : ''; if (AUD.id === want && (!!bar === !!want)) return; AUD.id = want;
    if (bar) { const old = $('audio', bar); if (old) old.pause(); bar.remove(); } document.body.classList.toggle('hasaud', !!want); if (!want) return;
    bar = document.createElement('div'); bar.id = 'audbar'; bar.innerHTML = '<b>' + esc(st.audio.label) + '</b><span class="audm">' + (MIRROR ? 'The recording plays on the student\u2019s own page.' : 'Loading the recording \u2026') + '</span>'; document.body.appendChild(bar); if (MIRROR) return;
    try {
      if (!AUD.url[st.id]) { const r = await fetch(st.audio.file); if (!r.ok) throw 0; const raw = new Uint8Array(await r.arrayBuffer()); AUD.url[st.id] = URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, roomKey, raw.slice(12))], { type: 'audio/mpeg' })); }
      if (AUD.id !== st.id) return; const a = document.createElement('audio'); a.controls = true; a.src = AUD.url[st.id]; $('.audm', bar).replaceWith(a); ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata'].forEach(n => a.addEventListener(n, aplPaint)); aplPaint();
    } catch (e) { const m = $('.audm', bar); if (m) m.textContent = 'The recording could not be loaded. Reload the page to try again.'; AUD.id = ''; aplPaint(); }
  }
  /* the play button at the top of a listening task works the player in the bar below. In Student view it is only a picture: the student plays the student's own copy */
  // in a lesson the student can play a recording only after "Let student play audio". An older teacher page doesn't send the list: then nothing is locked. Homework is never locked
  const audShut = () => ROLE === 'student' && !BOARD && !HOME && Array.isArray(G.play) && !G.play.includes(G.stage);
  function aplPaint() {
    const ab = $('#audbar'); if (ab) { const sh = audShut(), p = $('audio', ab); ab.hidden = sh; document.body.classList.toggle('hasaud', !sh); if (sh && p && !p.paused) p.pause(); }
    const box = $('[data-apl]', app); if (!box) return; const b = $('[data-play]', box), n = $('span', box), a = $('#audbar audio'), bad = !a && !MIRROR && !AUD.id, shut = audShut();
    const t = MIRROR || a ? (a && !a.paused ? '\u275A\u275A Pause' : '\u25B6 ' + (a && a.currentTime > 0 && !a.ended ? 'Continue audio' : 'Play audio')) : bad ? 'The recording could not be loaded' : 'Loading the recording \u2026', x = shut ? 'Your teacher will start the recording soon' : a && a.duration ? mmss(a.currentTime) + ' / ' + mmss(a.duration) : '';
    box.hidden = BOARD; if (b.textContent !== t) b.textContent = t; b.disabled = !a; b.hidden = shut; n.className = shut ? 'wait' : ''; if (n.textContent !== x) n.textContent = x;
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-play]'), a = b && $('#audbar audio'); if (!a || audShut()) return; if (a.paused) a.play().catch(() => { }); else a.pause(); });
  function paint() { if (ROLE === 'teacher') paintTeacher(); else paintStudent(); paintStatus(); audioFor(ROLE === 'teacher' ? finishing ? null : stageById(viewId) : S.joined ? stageById(G.stage) : null); aplPaint(); cvPaint(); }

  /* a lead-in picture over the whole page. The teacher's click opens it for everybody, and the teacher closes it for everybody; a student can open and close it alone */
  let picOwn = null, picOff = 0;
  const picNow = () => { const id = ROLE === 'teacher' ? viewId : G.stage; if (picOwn && picOwn !== id) picOwn = null; if (MIRROR) return MV.pic ? id : null; const p = ROLE === 'teacher' ? T.pic : G.pic; if (ROLE === 'teacher' && (viewAs || finishing)) return null; return p && p.id === id && !(ROLE === 'student' && picOff === p.at) || picOwn === id ? id : null; };
  function picPaint() {
    const id = picNow(), st = id && stageById(id), l = st && st.lead, was = $('#bigpic'), want = l && l.img ? id : '';
    if ((was ? was.dataset.id : '') === want) return; if (was) was.remove(); document.body.classList.toggle('haspic', !!want); if (ROLE === 'student' && !MIRROR && !BOARD) push(0); if (!want) return;
    const d = document.createElement('div'); d.id = 'bigpic'; d.dataset.id = id; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Picture'); d.innerHTML = '<img src="' + esc(l.img) + '" alt="' + esc(l.alt || '') + '"><p>' + esc(l.credit) + ' ' + esc(l.sourceName) + ', ' + esc(l.licence) + '</p><button type="button" class="btn">\u2715 Close' + (ROLE === 'teacher' ? ' for everybody' : '') + '</button>'; document.body.appendChild(d);
  }
  function picSet(on) { if (MIRROR) return; const id = ROLE === 'teacher' ? viewId : G.stage; if (ROLE === 'teacher') { T.pic = on ? { id, at: Date.now() } : null; commit(); } else { picOwn = on ? id : null; if (!on && G.pic) picOff = G.pic.at; } picPaint(); }
  document.addEventListener('click', e => { if (pointOn || !e.target.closest) return; if (e.target.closest('#bigpic')) picSet(false); else if (e.target.closest('[data-zoom]')) picSet(true); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#bigpic')) { e.preventDefault(); picSet(false); } });

  // a click on a moving picture makes it big; another click makes it small again
  document.addEventListener('click', e => { const f = e.target.closest && e.target.closest('figure.art'); if (f && !pointOn) f.classList.toggle('big'); });
  $('#unitName').textContent = UNIT.title;
  await cdKeys();
  if (S.joined && ROLE === 'student' && !MIRROR) ytLoad();
  paint(); netStart();
})();

/* tell the stylesheet how much of the window the bars at the top and at the bottom take, so that each column can fill the rest and scroll on its own */
(function () {
  if (!window.ResizeObserver) return; const set = (n, e) => document.documentElement.style.setProperty(n, (e ? e.offsetHeight : 0) + 'px');
  const top = document.querySelector('.top'); if (top) new ResizeObserver(() => set('--topH', top)).observe(top);
  let aud = null; const ro = new ResizeObserver(() => set('--audH', aud && aud.isConnected ? aud : null));
  new MutationObserver(() => { const a = document.getElementById('audbar'); if (a === aud) return; aud = a; ro.disconnect(); if (a) ro.observe(a); set('--audH', a); }).observe(document.body, { childList: true });
})();

/* teacher: tell the stylesheet how tall the video box is, so the stages list can sit beside it */
(function () {
  if (window.ROLE !== 'teacher' || !window.ResizeObserver) return;
  const vh = document.getElementById('videoHost'); if (!vh) return;
  new ResizeObserver(() => document.documentElement.style.setProperty('--vh', vh.offsetHeight + 'px')).observe(vh);
})();
