/* Goodman Classroom live Unit: one script for both pages.
   ROLE 'student' : shows the stage the teacher has opened, sends every keystroke, never holds an answer key.
   ROLE 'teacher' : holds the key (decrypted from the teacher link), mirrors the student's typing, marks, reveals.
   The two pages talk through three public relays at once; every message is encrypted with a key that exists
   only in the two links, and each message is a full snapshot, so a lost message or a reload repairs itself. */
(async function () {
  'use strict';
  const ROLE = window.ROLE;
  const H = new URLSearchParams(location.hash.slice(1));
  const Q = new URLSearchParams(location.search);
  const room = H.get('r'), kRoom = H.get('k'), kTeach = H.get('t');
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');
  if (!room || !kRoom || (ROLE === 'teacher' && !kTeach)) {
    app.innerHTML = '<div class="gate"><h1>This link is not complete</h1><p>Please open the full link your teacher sent you.</p></div>'; return;
  }

  /* ---------- encryption ---------- */
  const ub = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const bu = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  const impKey = k => crypto.subtle.importKey('raw', ub(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const roomKey = await impKey(kRoom);
  async function seal(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, roomKey, new TextEncoder().encode(JSON.stringify(obj))));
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
  const UNIT = window.UNIT;
  const stageById = id => UNIT.stages.find(s => s.id === id);
  document.title = UNIT.title + ' · Unit';

  /* ---------- storage ---------- */
  const LS = 'gcu:' + room + ':' + ROLE;
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(LS + ':' + k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(LS + ':' + k, JSON.stringify(v)); } catch (e) { } };

  /* ---------- state ---------- */
  // teacher's own state (what the student is allowed to see)
  const T = load('T', { stage: null, ended: {}, reopen: {}, adj: {}, tr: {}, focus: 0, video: { part: null, playing: false, t: 0, full: false, free: false }, ww: 0, wwScore: '', started: 0 });
  // student's own state
  const S = load('S', { ans: {}, sub: {}, seen: {}, joined: false });
  let R = load('R', { ans: {}, sub: {}, at: 0, view: null, vid: null, tr: [] });  // teacher: last snapshot from the student
  let G = { stage: null, ended: {}, reopen: {}, marks: {}, keys: {}, tr: {}, video: {}, focus: 0, at: 0 }; // student: last snapshot from the teacher
  let gAt = 0, rAt = R.at ? 0 : 0;       // local arrival times
  let viewId = T.stage || UNIT.stages[0].id;   // teacher: stage on the teacher's screen
  let viewAs = false;                           // teacher: "see it as the student does"

  /* ---------- network: three relays, same encrypted snapshot on each ---------- */
  const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const topicOut = 'gcu1/' + room + '/' + (ROLE === 'teacher' ? 't' : 's');
  const topicIn = 'gcu1/' + room + '/' + (ROLE === 'teacher' ? 's' : 't');
  const net = { c: [], up: RELAYS.map(() => false), lastIn: 0, lastOut: 0 };
  // only one teacher page may lead: if the teacher link is open twice, the page opened last leads and the other one goes quiet
  const INST = Math.random().toString(36).slice(2); let born = Date.now(), passive = false;
  function netStart() {
    RELAYS.forEach((url, i) => {
      let c;
      try { c = mqtt.connect(url, { clientId: 'gcu_' + Math.random().toString(36).slice(2, 12), keepalive: 20, reconnectPeriod: 2500, connectTimeout: 9000, clean: true }); } catch (e) { return; }
      net.c[i] = c;
      c.on('connect', () => { net.up[i] = true; c.subscribe(topicIn); if (ROLE === 'teacher') c.subscribe(topicOut); paintStatus(); push(); });
      c.on('close', () => { net.up[i] = false; paintStatus(); });
      c.on('error', () => { });
      c.on('message', async (t, payload) => {
        let m; try { m = await open(payload.toString()); } catch (e) { return; }
        if (!m || !m.n) return;
        if (ROLE === 'teacher' && m.type !== 's') {
          if (m.inst && m.inst !== INST && m.born > born && !passive) { passive = true; paintStatus(); }
          return;
        }
        if (m.n <= net.lastIn) return;
        net.lastIn = m.n; receive(m);
      });
    });
  }
  async function sendMsg(obj) {
    if (passive) return;
    if (ROLE === 'teacher') { obj.inst = INST; obj.born = born; }
    obj.n = net.lastOut = Math.max(Date.now(), net.lastOut + 1);
    const body = await seal(obj);
    net.c.forEach((c, i) => { if (c && net.up[i]) { try { c.publish(topicOut, body); } catch (e) { } } });
  }
  let pushTimer = 0;
  function push(soon) { clearTimeout(pushTimer); pushTimer = setTimeout(() => sendMsg(ROLE === 'teacher' ? teacherSnap() : studentSnap()), soon === undefined ? 50 : soon); }
  setInterval(() => push(0), 3500);   // heartbeat: also repairs anything that was lost

  /* ---------- marking (teacher only: the student page has no key) ---------- */
  const norm = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[.,;:!?]+$/g, '').replace(/\s+/g, ' ').trim();
  function mark(st) {
    const a = R.ans[st.id] || {}, out = { f: {}, got: 0, max: 0 }, each = st.marksEach || 1;
    for (const [f, accepted] of Object.entries(st.keys || {})) {
      const ok = accepted.map(norm).includes(norm(a[f]));
      let pts = ok ? each : 0;
      const adj = (T.adj[st.id] || {})[f]; if (adj !== undefined) pts = adj;
      out.f[f] = pts; out.got += pts; out.max += each;
    }
    return out;
  }
  const marked = st => st.keys && st.type !== 'lead';
  function teacherSnap() {
    const o = { type: 't', stage: T.stage, ended: T.ended, reopen: T.reopen, focus: T.focus, video: T.video, marks: {}, keys: {}, trOn: Object.keys(T.tr).filter(k => T.tr[k]), ww: null, wipe: T.wipe || 0, point: T.point || null, opts: T.opts || {} };
    for (const st of UNIT.stages) {
      if (marked(st) && (R.sub[st.id] || T.ended[st.id])) o.marks[st.id] = mark(st);
      if (st.keys && T.ended[st.id]) { o.keys[st.id] = {}; for (const [f, acc] of Object.entries(st.keys)) o.keys[st.id][f] = acc[0]; }
    }
    const g = (UNIT.wordwall.games || [])[T.ww]; if (g) o.ww = { url: g.url, embed: g.embed !== false };
    return o;
  }
  function studentSnap() {
    return { type: 's', ans: S.ans, sub: S.sub, joined: S.joined, view: G.stage, vid: vidReport(), tr: Object.keys(G.tr) };
  }
  let lastTrSent = 0;
  function receive(m) {
    if (ROLE === 'teacher' && m.type === 's') {
      const hadSub = JSON.stringify(R.sub);
      R = { ans: m.ans || {}, sub: m.sub || {}, joined: m.joined, view: m.view, vid: m.vid, tr: m.tr || [], at: Date.now() };
      rAt = Date.now(); save('R', R);
      // transcripts travel only when switched on, and are re-sent if the student lost them
      const missing = Object.keys(T.tr).filter(k => T.tr[k] && !R.tr.includes(k));
      if (missing.length && Date.now() - lastTrSent > 3000) { lastTrSent = Date.now(); const tr = {}; missing.forEach(k => tr[k] = UNIT.transcripts[stageById(k).transcriptPart]); sendMsg({ type: 'tr', tr }); }
      if (hadSub !== JSON.stringify(R.sub)) { push(); paint(); } else fillAll();
      paintStatus();
    }
    if (ROLE === 'student' && m.type === 'tr') { Object.assign(G.tr, m.tr); paint(); }
    if (ROLE === 'student' && m.type === 't') {
      const before = sig();
      const tr = G.tr; G = m; G.tr = {}; (m.trOn || []).forEach(k => { if (tr[k]) G.tr[k] = tr[k]; });
      gAt = Date.now();
      let wiped = false;
      if (G.wipe && G.wipe !== S.wipeSeen) { S.wipeSeen = G.wipe; S.ans = {}; S.sub = {}; S.seen = {}; save('S', S); wiped = true; const ap = $('#app'); if (ap) ap.innerHTML = ''; push(); }
      // "Resume task" on the teacher's side unlocks a submitted task
      for (const [id, n] of Object.entries(G.reopen || {})) if ((S.seen[id] || 0) < n) { S.seen[id] = n; S.sub[id] = false; save('S', S); push(); }
      if (G.focus && G.focus !== S.focusSeen) { S.focusSeen = G.focus; save('S', S); flash(); }
      if (wiped || before !== sig()) paint(); else fillAll();
      paintStatus();
    }
  }
  const sig = () => ROLE === 'student'
    ? JSON.stringify([G.stage, G.ended, G.keys, G.marks, Object.keys(G.tr), G.ww, S.joined, S.sub, (G.video || {}).free, (G.video || {}).part, (G.video || {}).own])
    : '';

  /* ---------- pictures (drawn here, so nothing has to be downloaded) ---------- */
  const ART = {
    series: '<svg viewBox="0 0 320 150" role="img" aria-label="A bar cut in halves again and again"><rect x="10" y="20" width="300" height="34" rx="6" fill="#E3F0F0" stroke="#0E8388"/><rect x="10" y="20" width="150" height="34" rx="6" fill="#0E8388"/><rect x="160" y="20" width="75" height="34" fill="#3BA3A7"/><rect x="235" y="20" width="37" height="34" fill="#7CC3C6"/><rect x="272" y="20" width="19" height="34" fill="#B5DEDF"/><text x="85" y="42" text-anchor="middle" fill="#fff" font-weight="700" font-size="15">½</text><text x="197" y="42" text-anchor="middle" fill="#fff" font-weight="700" font-size="15">¼</text><text x="253" y="42" text-anchor="middle" fill="#0A5458" font-weight="700" font-size="13">⅛</text><text x="10" y="76" fill="#0A5458" font-size="13">… the pieces never go past 1</text><g fill="#FB6A5A"><rect x="10" y="126" width="14" height="10"/><rect x="30" y="116" width="14" height="20"/><rect x="50" y="106" width="14" height="30"/><rect x="70" y="96" width="14" height="40"/><rect x="90" y="86" width="14" height="50"/></g><text x="116" y="120" fill="#B42318" font-size="13">1 + 2 + 3 + 4 + … keeps growing</text></svg>',
    casimir: '<svg viewBox="0 0 320 170" role="img" aria-label="Two metal plates with waves that fit exactly between them"><rect x="96" y="12" width="12" height="146" rx="3" fill="#0A5458"/><rect x="212" y="12" width="12" height="146" rx="3" fill="#0A5458"/><path d="M108 45 Q160 5 212 45" fill="none" stroke="#0E8388" stroke-width="3"/><path d="M108 85 Q134 55 160 85 T212 85" fill="none" stroke="#0E8388" stroke-width="3"/><path d="M108 125 Q125 100 143 125 T177 125 T212 125" fill="none" stroke="#0E8388" stroke-width="3"/><path d="M10 60 q12 -22 24 0 t24 0 t24 0" fill="none" stroke="#FB6A5A" stroke-width="2"/><path d="M8 105 q7 -16 14 0 t14 0 t14 0 t14 0 t14 0 t14 0" fill="none" stroke="#FB6A5A" stroke-width="2"/><path d="M230 60 q12 -22 24 0 t24 0 t24 0" fill="none" stroke="#FB6A5A" stroke-width="2"/><path d="M228 105 q7 -16 14 0 t14 0 t14 0 t14 0 t14 0 t14 0" fill="none" stroke="#FB6A5A" stroke-width="2"/><path d="M70 150 h20 m-7 -6 l7 6 l-7 6 M250 150 h-20 m7 -6 l-7 6 l7 6" fill="none" stroke="#1E2A2E" stroke-width="2.5"/><text x="160" y="166" text-anchor="middle" font-size="12" fill="#1E2A2E">only waves that fit · the plates are pulled together</text></svg>',
    loop: '<svg viewBox="0 0 320 170" role="img" aria-label="A closed loop of string that vibrates"><circle cx="160" cy="80" r="52" fill="none" stroke="#D9E6E5" stroke-width="2" stroke-dasharray="4 5"/><path fill="none" stroke="#0E8388" stroke-width="3.5" d="M212 80 C214 62 206 50 197 43 C186 37 181 27 160 28 C142 27 134 37 123 43 C113 50 106 62 108 80 C106 98 113 110 123 117 C134 123 142 133 160 132 C181 133 186 123 197 117 C206 110 214 98 212 80Z" transform="rotate(8 160 80)"/><text x="160" y="76" text-anchor="middle" font-size="13" fill="#0A5458" font-weight="700">a closed</text><text x="160" y="93" text-anchor="middle" font-size="13" fill="#0A5458" font-weight="700">string</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#1E2A2E">each wave must meet itself again around the loop</text></svg>'
  };

  /* ---------- building a stage ---------- */
  // mode: 'student' (editable), 'teacher' (mirror with key), 'preview' (teacher looking at the student page)
  function gapHtml(n, mode, wide) {
    return '<span class="g"><b class="n">' + esc(n) + '</b><input data-f="' + esc(n) + '" class="' + (wide ? 'wide' : '') + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '><span class="key" data-k="' + esc(n) + '"></span></span>';
  }
  const exHtml = (n, w) => '<span class="g ex"><b class="n">' + esc(n) + '</b><span class="exw">' + esc(w) + '</span></span>';
  function textWithGaps(text, mode, gapFn) {
    return esc(text).replace(/\{(\d+)(?::([^}]*))?\}/g, (m, n, w) => w ? exHtml(n, w) : gapFn(n));
  }
  function bodyHtml(st, mode) {
    let h = '';
    if (st.type === 'lead') {
      h += st.items.map(it => '<div class="lead-item"><label>' + esc(it.label) + '</label>' + (it.long
        ? '<textarea data-f="' + it.id + '" rows="3"' + (mode !== 'student' ? ' readonly' : '') + '></textarea>'
        : '<input data-f="' + it.id + '" class="mid" autocomplete="off"' + (mode !== 'student' ? ' readonly' : '') + '><span class="key" data-k="' + it.id + '"></span>') + '</div>').join('');
    }
    if (st.type === 'gaps' && st.layout === 'list') {
      h += '<ol class="lines">' + st.lines.map(line => {
        const m = line.match(/^\{(\d+)(?::([^}]*))?\}\s*(.*)$/), n = m[1], ex = m[2];
        return '<li class="' + (ex ? 'exline' : '') + '"><b class="n">' + n + '</b><span>' + esc(m[3]).replace('___', ex ? '<span class="exw">' + esc(ex) + '</span>' : '<input data-f="' + n + '" class="mid" autocomplete="off" autocapitalize="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '><span class="key" data-k="' + n + '"></span>') + '</span>' + (!ex && st.choices && st.choices[n] ? '<div class="chips">' + st.choices[n].map((w, i) => '<button type="button" class="opt" data-pick="' + n + '" data-w="' + esc(w) + '"><i>' + 'ABC'[i] + '</i> ' + esc(w) + '</button>').join('') + '</div>' : '') + '</li>';
      }).join('') + '</ol>';
    }
    if (st.type === 'gaps' && st.layout === 'text') h += '<p class="txt">' + textWithGaps(st.text, mode, n => gapHtml(n, mode)) + '</p>';
    if (st.type === 'mcq') {
      h += '<p class="txt">' + textWithGaps(st.text, mode, n => '<span class="g"><b class="n">' + n + '</b><span class="pick" data-show="' + n + '">&nbsp;</span>' + (n === '0' ? '' : '<span class="key" data-kw="' + n + '"></span>') + '</span>') + '</p>' + (mode === 'student' ? '<p class="pophint">Click a gap to see its four options.</p>' : '') + '<div class="opts' + (mode === 'student' ? ' pop' : '') + '">';
      for (const [n, opts] of Object.entries(st.options)) {
        h += '<div class="optrow' + (n === '0' ? ' exline' : '') + '" data-row="' + n + '"><b class="n">' + n + '</b>' + opts.map((o, i) => {
          const L = 'ABCD'[i];
          return '<button type="button" class="opt' + (n === '0' && i === 0 ? ' sel' : '') + '"' + (n === '0' ? ' disabled' : ' data-f="' + n + '" data-v="' + L + '" data-w="' + esc(o) + '"') + '><i>' + L + '</i> ' + esc(o) + '</button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    }
    if (st.type === 'kwt') {
      h += '<ol class="kwt">' + st.items.map(it => '<li class="' + (it.example ? 'exline' : '') + '"><b class="n">' + it.id + '</b><div><p>' + esc(it.first) + '</p><p><span class="cap">' + esc(it.word) + '</span></p><p class="second">' + esc(it.before) + ' ' +
        (it.example ? '<span class="exw">' + esc(it.example) + '</span>' : '<input data-f="' + it.id + '" class="wide" autocomplete="off" autocapitalize="off" spellcheck="false"' + (mode !== 'student' ? ' readonly tabindex="-1"' : '') + '><span class="key" data-k="' + it.id + '"></span>') +
        ' ' + esc(it.after) + (mode === 'teacher' && !it.example ? ' <span class="adj" data-adj="' + it.id + '"><button type="button" data-d="-1" title="one mark less">−</button><b></b><button type="button" data-d="1" title="one mark more">+</button></span>' : '') + '</p></div></li>').join('') + '</ol>';
    }
    if (st.type === 'claims') {
      h += '<ol class="claims">' + st.items.map(it => '<li><p>' + esc(it.text) + '</p><div class="side"><button type="button" class="opt" data-f="' + it.id + 'c" data-v="yes">Convinced</button><button type="button" class="opt" data-f="' + it.id + 'c" data-v="no">Not convinced</button></div><input data-f="' + it.id + 'r" class="full" placeholder="Because …" autocomplete="off"' + (mode !== 'student' ? ' readonly' : '') + '></li>').join('') + '</ol>';
    }
    if (st.type === 'writing') {
      h += '<div class="texts">' + st.texts.map(t => '<div class="tcard"><h4>' + esc(t.h) + '</h4><p>' + esc(t.p) + '</p></div>').join('') + '</div>' +
        '<textarea data-f="w" rows="7" class="essay" placeholder="Write here …"' + (mode !== 'student' ? ' readonly' : '') + '></textarea><p class="wc"><b data-wc>0</b> words · aim for ' + st.min_words + '–' + st.max_words + '</p>';
    }
    if (st.type === 'wordwall') h += '<div data-ww></div>';
    return h;
  }
  function stageHtml(st, mode) {
    return '<section class="stage" data-stage="' + st.id + '"><header class="sh"><div><p class="kick">' + esc(st.model || 'Unit · ' + UNIT.title) + '</p><h2>' + esc(st.title) + '</h2><p class="instr">' + esc(st.instr || '') + '</p></div>' +
      (st.art && ART[st.art] ? '<div class="art">' + ART[st.art] + '</div>' : '') + '</header><div class="body">' + bodyHtml(st, mode) + '</div><div class="foot" data-foot></div><div data-tr></div></section>';
  }
  // put the answers, the marks and (when allowed) the key into a built stage
  function fill(root, st, mode, ans, marks, keys, locked) {
    if (!root) return;
    ans = ans || {};
    $$('input[data-f],textarea[data-f]', root).forEach(el => {
      const f = el.dataset.f, v = ans[f] || '';
      if (!(mode === 'student' && document.activeElement === el) && el.value !== v) el.value = v;
      if (mode === 'student') el.readOnly = !!locked;
      el.classList.toggle('ok', !!marks && marks.f[f] > 0); el.classList.toggle('no', !!marks && marks.f[f] === 0);
    });
    $$('button[data-f]', root).forEach(b => {
      const f = b.dataset.f; b.classList.toggle('sel', ans[f] === b.dataset.v);
      b.disabled = mode !== 'student' || !!locked;
      const isSel = ans[f] === b.dataset.v;
      b.classList.toggle('ok', !!marks && isSel && marks.f[f] > 0); b.classList.toggle('no', !!marks && isSel && marks.f[f] === 0);
      b.classList.toggle('right', !!keys && keys[f] === b.dataset.v);
    });
    $$('[data-show]', root).forEach(sp => { const b = $('button[data-f="' + sp.dataset.show + '"].sel', root); sp.textContent = b ? b.dataset.w : '\u00a0'; const mk = marks ? marks.f[sp.dataset.show] : undefined; sp.classList.toggle('ok', mk > 0); sp.classList.toggle('no', mk === 0); });
    $$('.opts.pop', root).forEach(o => { const all = !!keys; o.classList.toggle('all', all); if (all) { $$('.optrow.open', o).forEach(r => r.classList.remove('open')); $$('.gapsp', root).forEach(x => x.remove()); } });
    const optsOn = !!((ROLE === 'teacher' ? T.opts : G.opts) || {})[st.id];
    root.classList.toggle('withopts', optsOn);
    if (st.instrOpts) { const ins = $('.instr', root); if (ins) ins.textContent = optsOn ? st.instrOpts : st.instr; }
    $$('[data-pick]', root).forEach(b => { b.classList.toggle('sel', ans[b.dataset.pick] === b.dataset.w); b.disabled = !!locked; });
    if (optsOn && mode === 'student') $$('input[data-f]', root).forEach(el => { el.readOnly = true; });
    $$('[data-kw]', root).forEach(k => { const v = keys && keys[k.dataset.kw], L = v && (Array.isArray(v) ? v[0] : v), w = L && st.options && st.options[k.dataset.kw] && st.options[k.dataset.kw]['ABCD'.indexOf(L)]; k.textContent = w ? L + ' ' + w : ''; });
    $$('[data-k]', root).forEach(k => { const v = keys && keys[k.dataset.k]; k.textContent = v ? (Array.isArray(v) ? v.join(' / ') : v) : ''; });
    $$('[data-adj]', root).forEach(a => { $('b', a).textContent = marks ? marks.f[a.dataset.adj] + '/' + (st.marksEach || 1) : '–'; });
    const wc = $('[data-wc]', root); if (wc) wc.textContent = (String(ans.w || '').trim().match(/\S+/g) || []).length;
  }

  /* ---------- the video (each side plays its own copy; the teacher's player leads) ---------- */
  let player = null, ytReady = false, ytWanted = false, blocked = false;
  const dock = document.createElement('div'); dock.className = 'vdock'; dock.innerHTML = '<div class="vtools" hidden></div><div class="vframe"><div id="ytp"></div><div class="vshield" hidden></div></div><div class="vbar"></div>';
  const segsOf = part => { const p = UNIT.video.parts[part]; return (ROLE === 'teacher' ? T.video.full : (G.video || {}).full) && p.full ? p.full : p.segments; };
  function ytLoad() {
    if (ytWanted) return; ytWanted = true;
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('ytp', {
        videoId: UNIT.video.id, width: '100%', height: '100%',
        playerVars: { controls: ROLE === 'teacher' ? 1 : 0, disablekb: ROLE === 'teacher' ? 0 : 1, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, fs: 0 },
        events: { onReady: () => { ytReady = true; if (Q.get('mute')) player.mute(); }, onStateChange: () => { if (ROLE === 'teacher') videoTick(true); } }
      });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  const pt = () => { try { return player.getCurrentTime() || 0; } catch (e) { return 0; } };
  const ps = () => { try { return player.getPlayerState(); } catch (e) { return -1; } };
  const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function vidReport() { return player && ytReady ? { s: ps(), t: Math.round(pt()), blocked } : null; }
  let lastVidPush = 0;
  function videoTick(changed) {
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
      const done = t >= last[1] - 0.3;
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
    if (!T.video.own) return 'Share this tab with sound in the call: the student watches your screen';
    if (!R.vid) return 'Student video: not loaded yet';
    if (R.vid.blocked) return 'Student video: waiting for the student to tap';
    return 'Student video: ' + ({ 1: 'playing', 2: 'paused', 3: 'loading', 0: 'ended', 5: 'ready', '-1': 'ready' }[R.vid.s] || 'ready') + ' · ' + mmss(R.vid.t);
  }
  // the player stays in one fixed place on the page (moving a video frame would reload it); it is only shown or hidden
  $('#videoHost').appendChild(dock); dock.hidden = true;
  function showVideo(on) { dock.hidden = !on; if (on) ytLoad(); }

  /* ---------- student page ---------- */
  function paintStudent() {
    const st = stageById(G.stage);
    if (!S.joined) {
      showVideo(false);
      app.innerHTML = '<div class="gate"><img src="goodman-icon-web.png" alt="" class="mascot"><p class="kick">Unit · ' + esc(UNIT.level) + ' · ' + UNIT.minutes + ' minutes</p><h1>' + esc(UNIT.title) + '</h1><p class="sub">' + esc(UNIT.subtitle) + '</p><button class="btn pri big" id="join">Join the Unit</button><p class="small">Your teacher can see what you type on this page while the lesson is on.</p></div>';
      $('#join').onclick = () => { S.joined = true; save('S', S); ytLoad(); push(); paint(); };
      return;
    }
    if (!st) {
      showVideo(false);
      app.innerHTML = '<div class="gate"><img src="goodman-icon-web.png" alt="" class="mascot"><h1>' + esc(UNIT.title) + '</h1><p class="sub">You are in. Your teacher will open the first task.</p></div>'; return;
    }
    const cur = $('.stage', app);
    if (!cur || cur.dataset.stage !== st.id) {
      app.innerHTML = stageHtml(st, 'student'); showVideo(st.type === 'video'); window.scrollTo(0, 0);
      const stage = $('.stage', app);
      stage.addEventListener('input', e => {
        const f = e.target.dataset.f; if (!f) return;
        (S.ans[st.id] = S.ans[st.id] || {})[f] = e.target.value; save('S', S); push(60); fillAll();
      });
      stage.addEventListener('click', e => {
        const pk = e.target.closest('.pick[data-show]'), pop = $('.opts.pop', stage);
        if (pop && !pop.classList.contains('all')) {
          const was = $('.optrow.open', pop), row = pk && $('.optrow[data-row="' + pk.dataset.show + '"]', pop);
          if (was && !e.target.closest('.optrow.open')) { was.classList.remove('open'); $$('.gapsp', stage).forEach(x => x.remove()); }
          if (row && row !== was && pk.dataset.show !== '0') {
            row.classList.add('open');
            const sp = document.createElement('span'); sp.className = 'gapsp'; pk.closest('.g').after(sp);
            sp.style.height = (pk.offsetHeight + row.offsetHeight + 22) + 'px';
            const sr = stage.getBoundingClientRect(), pr = pk.getBoundingClientRect(), zz = stage.offsetWidth ? sr.width / stage.offsetWidth : 1;
            row.style.top = ((pr.bottom - sr.top) / zz + 8) + 'px';
            return;
          }
        }
        const ch = e.target.closest('button[data-pick]');
        if (ch) { if (ch.disabled || S.sub[st.id] || G.ended[st.id]) return; const a2 = (S.ans[st.id] = S.ans[st.id] || {}); a2[ch.dataset.pick] = a2[ch.dataset.pick] === ch.dataset.w ? '' : ch.dataset.w; save('S', S); push(0); fillAll(); return; }
        const b = e.target.closest('button[data-f]'); if (!b || b.disabled) return;
        const op = b.closest('.optrow.open'); if (op) setTimeout(() => { op.classList.remove('open'); $$('.gapsp', stage).forEach(x => x.remove()); }, 250);
        const a = (S.ans[st.id] = S.ans[st.id] || {}); a[b.dataset.f] = a[b.dataset.f] === b.dataset.v ? '' : b.dataset.v; save('S', S); push(0); fillAll();
      });
    }
    if (st.type === 'video') showVideo(!!(G.video || {}).own);
    const stage = $('.stage', app), ended = !!G.ended[st.id], sub = !!S.sub[st.id], foot = $('[data-foot]', stage), m = G.marks[st.id];
    let fh = '';
    if (ended) fh = '<span class="tag end">Task ended · answers shown</span>';
    else if (['lead', 'claims', 'writing'].includes(st.type)) fh = sub
      ? '<span class="tag done">\u2713 Sent</span><button type="button" class="btn" id="unsub">Change my answer</button>'
      : '<button type="button" class="btn pri" id="submit">Send</button>';
    else if (st.type === 'video') fh = (G.video || {}).own ? '' : '<span class="tag">Your teacher is playing the video. Watch it in the call.</span>';
    else if (st.keysless || !['gaps', 'mcq', 'kwt'].includes(st.type)) fh = '';
    else if (sub) fh = '<span class="tag">\u2713 Sent</span>';
    else fh = '<button type="button" class="btn pri" id="submit">Send</button>';
    if (m && (sub || ended)) fh += '<span class="score">Score: ' + m.got + ' / ' + m.max + '</span>';
    foot.innerHTML = fh;
    const sb = $('#submit', foot); if (sb) sb.onclick = () => { S.sub[st.id] = true; save('S', S); push(0); paint(); };
    const ub2 = $('#unsub', foot); if (ub2) ub2.onclick = () => { S.sub[st.id] = false; save('S', S); push(0); paint(); };
    const trBox = $('[data-tr]', stage);
    trBox.innerHTML = G.tr[st.id] ? '<details class="tr" open><summary>Transcript</summary><p>' + esc(G.tr[st.id]) + '</p></details>' : '';
    const ww = $('[data-ww]', stage);
    if (ww) {
      const url = G.ww && /^https:\/\/wordwall\.net\//.test(G.ww.url || '') ? G.ww.url : '';   // only Wordwall addresses are ever opened
      const want = url ? url + '|' + G.ww.embed : '';
      if (ww.dataset.cur !== want) {
        ww.dataset.cur = want;
        ww.innerHTML = !url ? '<p class="wait">Your teacher is choosing the game …</p>'
          : (G.ww.embed ? '<iframe class="wwf" src="' + esc(url) + '" allow="fullscreen" allowfullscreen></iframe>' : '') + '<p><a class="btn ' + (G.ww.embed ? '' : 'pri big') + '" target="_blank" rel="noopener" href="' + esc(url) + '">Open the game in a new tab</a></p>';
      }
    }
    fillAll();
  }
  function flash() { document.body.classList.remove('flash'); void document.body.offsetWidth; document.body.classList.add('flash'); window.scrollTo({ top: 0, behavior: 'smooth' }); }

  let notesOpen = false;
  /* ---------- text size, full screen, keep the screen on ---------- */
  (function chrome() {
    const top = $('.top'), net = $('#net'); if (!top) return;
    let z = +localStorage.getItem('gcu:zoom:' + ROLE) || (ROLE === 'teacher' ? 1.3 : 1);
    const apply = () => { document.documentElement.style.setProperty('--z', z); localStorage.setItem('gcu:zoom:' + ROLE, z); const zp = $('.zp'); if (zp) zp.textContent = Math.round(z * 100) + '%'; };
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
      const setNav = h => { document.body.classList.toggle('nonav', h); localStorage.setItem('gcu:nonav', h ? 1 : ''); };
      setNav(!!localStorage.getItem('gcu:nonav')); mb.onclick = () => setNav(!document.body.classList.contains('nonav'));
    }
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'fs') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); return; }
      if (b.dataset.z) { z = Math.max(.8, Math.min(2.2, Math.round((z + .1 * b.dataset.z) * 10) / 10)); apply(); }
    };
    let lock = null;
    const wake = async () => { try { if ('wakeLock' in navigator && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { } };
    wake(); document.addEventListener('visibilitychange', wake); document.addEventListener('pointerdown', wake);
  })();

  /* ---------- teacher page ---------- */
  function paintTeacher() {
    const st = stageById(viewId), sSt = stageById(T.stage);
    let nav = '';
    let clock = 0;
    for (const s of UNIT.stages) {
      const m = marked(s) && (R.sub[s.id] || T.ended[s.id]) ? mark(s) : null;
      nav += '<button type="button" class="nv' + (s.id === viewId ? ' cur' : '') + '" data-go="' + s.id + '"><span class="t">' + clock + '′</span><span class="nm">' + esc(s.nav) + (s.flexible ? ' <i>flexible</i>' : '') + '</span>' +
        (s.id === T.stage ? '<span class="here" title="The student is on this stage">student</span>' : '') + (T.ended[s.id] ? '<span class="tag end">ended</span>' : R.sub[s.id] ? '<span class="tag">submitted</span>' : '') + (m ? '<span class="sc">' + m.got + '/' + m.max + '</span>' : '') + '</button>';
      clock += s.min;
    }
    const hasFields = ['lead', 'gaps', 'mcq', 'kwt', 'claims', 'writing'].includes(st.type);
    const idx = UNIT.stages.indexOf(st);
    const topTools = '<button type="button" class="btn ' + (T.stage === st.id ? '' : 'pri') + '" id="sendHere" title="' + (T.stage === st.id ? 'The student is on this stage. Click to flash his screen and take him to the top of it.' : 'Opens this stage on the student\'s screen') + '">' + (T.stage === st.id ? 'Student is here' : T.stage ? 'Send student here' : 'Start: send student here') + '</button><label class="sw" title="On: when you move to another stage, the student moves with you. Off: he stays until you press Send student here."><input type="checkbox" id="follow"' + (T.follow !== false ? ' checked' : '') + '> Follows me</label>';
    let tools = '<button type="button" class="btn' + (notesOpen ? ' pri' : '') + '" id="notesBtn">Teacher notes</button>';
    if (st.choices) tools += '<label class="sw" title="On: each gap gets three options to choose from instead of typing."><input type="checkbox" id="optsOn"' + ((T.opts || {})[st.id] ? ' checked' : '') + '> Give options</label>';
    if (hasFields && st.keys) tools += T.ended[st.id] ? '<button type="button" class="btn" id="resume">Resume task</button>' : '<button type="button" class="btn co" id="endTask" title="Locks his answers and shows him the key">End task</button>';
    let stTools = '', vTools = '';
    if (st.transcriptPart) stTools += '<label class="sw" title="On: the student sees the transcript of this part under the task."><input type="checkbox" id="trOn"' + (T.tr[st.id] ? ' checked' : '') + '> Show transcript</label>';
    if (st.type === 'video') {
      vTools += '<button type="button" class="btn" id="vRestart" title="Back to the start of this part">Restart part</button>';
      if (UNIT.video.parts[st.part].full) vTools += '<label class="sw" title="Off: the page jumps over the algebra passage. On: it plays that passage too."><input type="checkbox" id="vFull"' + (T.video.full ? ' checked' : '') + '> Play the algebra too</label>';
      vTools += '<label class="sw" title="Off: you play the video and share this tab with sound in the call. On: the video also plays on the student\'s own page, in step with yours."><input type="checkbox" id="vOwn"' + (T.video.own ? ' checked' : '') + '> Student copy</label>';
      if (T.video.own) vTools += '<label class="sw" title="On: the student starts, stops and rewinds his own copy."><input type="checkbox" id="vFree"' + (T.video.free ? ' checked' : '') + '> Student controls video</label>';
    }
    const vt = $('.vtools', dock); if (vt) { vt.innerHTML = viewAs ? '' : vTools; vt.hidden = !vTools || viewAs; }
    const online = Date.now() - rAt < 9000;
    app.innerHTML = '<div class="tgrid"><aside class="tnav"><div class="navh">Stages <span>' + UNIT.stages.reduce((a, s) => a + s.min, 0) + ' min</span></div>' + nav +
      '<div class="navf"><button type="button" class="btn" id="startClock">' + (T.started ? 'Restart the clock' : 'Start the clock') + '</button><button type="button" class="btn" id="saveRes">Save his answers (file)</button><button type="button" class="btn ghost" id="wipe" title="Clears the stages, the marks and the answers on this computer">Clear all answers</button></div></aside>' +
      (notesOpen ? '<aside class="tnotes" id="tnotes"><div class="nh"><b>Teacher notes</b><span>Visible only to you</span><button type="button" id="notesX" title="Close the notes">\u2715</button></div><p>' + esc(st.notes || '') + '</p>' + (st.type === 'wordwall' ? '<table class="pairs">' + st.pairs.map(p => '<tr><td><b>' + esc(p[0]) + '</b></td><td>' + esc(p[1]) + '</td></tr>').join('') + '</table>' : '') + '</aside>' : '') +
      '<main class="tmain">' +
      '<div class="sturow"><p class="stuline" id="stu"></p><span class="stools">' + stTools + '</span></div>' + (st.type === 'wordwall' ? '<div class="wwctl">' + wwTeacherHtml(st) + '</div>' : '') +
      (viewAs
        ? '<div class="asStudent"><p class="asl">This is exactly what the student sees now' + (sSt ? '' : ' (no stage opened yet)') + '</p>' + (sSt ? stageHtml(sSt, 'preview') : '<div class="gate"><h1>' + esc(UNIT.title) + '</h1><p class="sub">' + (R.joined ? 'You are in. Your teacher will open the first task.' : 'Join the Unit') + '</p></div>') + '</div>'
        : stageHtml(st, 'teacher')) +
      '</main></div>';
    let tt = $('#topTools'); if (!tt) { tt = document.createElement('span'); tt.id = 'topTools'; tt.className = 'toptools'; $('.top').insertBefore(tt, $('.ctl')); }
    tt.innerHTML = '<span class="pg"><button type="button" class="btn" id="stBack" title="Previous stage"' + (idx ? '' : ' disabled') + '>\u2039</button><b class="cnt">' + (idx + 1) + ' / ' + UNIT.stages.length + '</b><button type="button" class="btn" id="stNext" title="Next stage"' + (idx < UNIT.stages.length - 1 ? '' : ' disabled') + '>\u203A</button></span>' +
      tools.replace('>Teacher notes<', '>Notes<') + '<label class="sw view"><input type="checkbox" id="viewAs"' + (viewAs ? ' checked' : '') + '> Student view</label>' + topTools + '<button type="button" class="btn' + (pointOn ? ' co' : '') + '" id="ptBtn" title="' + (pointOn ? 'Pointer is on: click a sentence, a gap or a line and it lights up on the student\'s screen. Click it again to clear. Click this button to switch the pointer off.' : 'Switch on, then click a sentence, a gap or a line: it lights up on the student\'s screen') + '">Point</button>';
    $('#notesBtn').onclick = () => { notesOpen = !notesOpen; paint(); };
    const nx = $('#notesX'); if (nx) nx.onclick = () => { notesOpen = false; paint(); };
    $('#stBack').onclick = () => { if (idx) goTo(UNIT.stages[idx - 1].id); };
    $('#stNext').onclick = () => { if (idx < UNIT.stages.length - 1) goTo(UNIT.stages[idx + 1].id); };
    showVideo(st.type === 'video' && !viewAs);
    // wiring
    $('#ptBtn').onclick = () => { pointOn = !pointOn; document.body.classList.toggle('pointing', pointOn); if (!pointOn && T.point) { T.point = null; commit(); } else paint(); };
    const goTo = id => { viewId = id; if (T.follow !== false && T.stage && T.stage !== id) { T.stage = id; commit(); } else paint(); };
    $$('[data-go]').forEach(b => b.onclick = () => goTo(b.dataset.go));
    const fo = $('#follow'); if (fo) fo.onchange = () => { T.follow = fo.checked; if (fo.checked && T.stage && T.stage !== st.id) T.stage = st.id; commit(); };
    $('#sendHere').onclick = () => { if (T.stage === st.id) T.focus = Date.now(); T.stage = st.id; if (!T.started) T.started = Date.now(); commit(); };
    const e1 = $('#endTask'); if (e1) e1.onclick = () => { T.ended[st.id] = true; commit(); };
    const e2 = $('#resume'); if (e2) e2.onclick = () => { delete T.ended[st.id]; T.reopen[st.id] = (T.reopen[st.id] || 0) + 1; commit(); };
    const tr = $('#trOn'); if (tr) tr.onchange = () => { T.tr[st.id] = tr.checked; commit(); };
    const vf = $('#vFull'); if (vf) vf.onchange = () => { T.video.full = vf.checked; commit(); };
    const vfr = $('#vFree'); if (vfr) vfr.onchange = () => { T.video.free = vfr.checked; commit(); };
    const oo = $('#optsOn'); if (oo) oo.onchange = () => { (T.opts = T.opts || {})[st.id] = oo.checked; commit(); };
    const vow = $('#vOwn'); if (vow) vow.onchange = () => { T.video.own = vow.checked; if (!vow.checked) T.video.free = false; commit(); };
    const vr = $('#vRestart'); if (vr) vr.onclick = () => { const s0 = segsOf(st.part)[0][0]; try { player.seekTo(s0, true); player.pauseVideo(); } catch (e) { } T.video.t = s0; T.video.playing = false; commit(); };
    $('#viewAs').onchange = e => { viewAs = e.target.checked; paint(); };
    $('#startClock').onclick = () => { T.started = Date.now(); commit(); };
    $('#saveRes').onclick = saveResults;
    $('#wipe').onclick = () => { if (!confirm('Clear the stages, the marks and the answers, here and on the student\'s screen?')) return; localStorage.removeItem(LS + ':R'); save('T', { stage: null, ended: {}, reopen: {}, adj: {}, tr: {}, focus: 0, video: { part: null, playing: false, t: 0, full: false, free: false }, ww: 0, wwScore: '', started: 0, wipe: Date.now() }); location.reload(); };
    $$('[data-adj] button').forEach(b => b.onclick = () => {
      const f = b.parentElement.dataset.adj, cur = mark(st).f[f], nx = Math.max(0, Math.min(st.marksEach || 1, cur + (+b.dataset.d)));
      (T.adj[st.id] = T.adj[st.id] || {})[f] = nx; commit();
    });
    const wsel = $('#wwPick'); if (wsel) wsel.onchange = () => { T.ww = +wsel.value; commit(); };
    const wsc = $('#wwScore'); if (wsc) wsc.oninput = () => { T.wwScore = wsc.value; save('T', T); };
    fillAll();
  }
  function wwTeacherHtml(st) {
    const g = UNIT.wordwall.games || [];
    return (g.length
      ? '<label>Template he gets: <select id="wwPick">' + g.map((x, i) => '<option value="' + i + '"' + (i === T.ww ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select></label><p><a target="_blank" rel="noopener" href="' + esc(g[T.ww] ? g[T.ww].url : '#') + '">Open this game yourself</a>' + (UNIT.wordwall.results ? ' · <a target="_blank" rel="noopener" href="' + esc((g[T.ww] && g[T.ww].results) || UNIT.wordwall.results) + '">Wordwall results page</a>' : '') + '</p>'
      : '<p class="warn">No Wordwall game has been set for this Unit yet.</p>') +
      '<label>His score (type it in): <input id="wwScore" value="' + esc(T.wwScore) + '" size="8"></label>';
  }
  function commit() { save('T', T); push(0); paint(); }
  function saveResults() {
    const out = { unit: UNIT.title, record: UNIT.record || '', savedAt: new Date().toISOString(), wordwallScore: T.wwScore, stages: [] };
    let lines = ['# ' + UNIT.title + ' – the student\'s answers', UNIT.record || '', 'Saved: ' + new Date().toLocaleString('en-GB'), ''];
    for (const st of UNIT.stages) {
      const a = R.ans[st.id]; if (!a && st.type !== 'wordwall') continue;
      const m = marked(st) ? mark(st) : null;
      out.stages.push({ id: st.id, title: st.nav, model: st.model || '', answers: a || {}, key: st.keys || null, marks: m, submitted: !!R.sub[st.id], ended: !!T.ended[st.id] });
      lines.push('## ' + st.nav + (m ? ' – ' + m.got + '/' + m.max : ''));
      if (st.type === 'wordwall') lines.push('Wordwall score: ' + (T.wwScore || 'not recorded'));
      for (const [f, v] of Object.entries(a || {})) lines.push('- ' + f + ': ' + String(v).replace(/\n/g, ' ') + (st.keys && st.keys[f] ? '  (key: ' + st.keys[f].join(' / ') + (m ? '; ' + m.f[f] + ' mark' : '') + ')' : ''));
      lines.push('');
    }
    const name = (UNIT.record || UNIT.title) + ' – Unit answers';
    lines.push('## Data for the follow-up (JSON)', '', '```json', JSON.stringify(out, null, 1), '```', '');
    dl(name + '.md', lines.join('\n'), 'text/markdown');
  }
  function dl(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  /* ---------- shared painting ---------- */
  /* ---------- pointer: the teacher marks one spot, the student sees it ---------- */
  const PT = 'h2, .instr, p, li, .g, .lead-item';
  const ptList = root => $$(PT, root).filter(e => !e.closest('.pophint, [data-tr], [data-foot], [data-ww], .adj, .opts, .art'));
  let pointOn = false, lastPt = 0;
  function applyPoint(root, st) {
    $$('.pointed', root).forEach(e => e.classList.remove('pointed'));
    const p = ROLE === 'teacher' ? T.point : G.point;
    if (!p || !st || p.id !== st.id) return;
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

  if (ROLE === 'teacher') document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const a = document.activeElement, tag = a && a.tagName;
    if (tag === 'INPUT' && a.type !== 'checkbox' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'IFRAME') return;
    const b = $(e.key === 'ArrowLeft' ? '#stBack' : '#stNext');
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });

  function fillAll() {
    if (ROLE === 'student') {
      const st = stageById(G.stage), root = $('.stage', app); if (!st || !root) return;
      const shown = S.sub[st.id] || G.ended[st.id];
      fill(root, st, 'student', S.ans[st.id], shown ? G.marks[st.id] : null, G.keys[st.id], S.sub[st.id] || G.ended[st.id]);
      applyPoint(root, st);
    } else {
      const root = $('.stage', app);
      if (root) {
        const st = stageById(root.dataset.stage), has = R.sub[st.id] || T.ended[st.id];
        setTimeout(() => { if (!viewAs) applyPoint(root, st); });
        if (viewAs) { const sn = teacherSnap(); fill(root, st, 'preview', R.ans[st.id], has ? sn.marks[st.id] : null, sn.keys[st.id], true); }
        else fill(root, st, 'teacher', R.ans[st.id], marked(st) && has ? mark(st) : null, st.keys, true);
        const foot = $('[data-foot]', root);
        if (foot && viewAs) {
          const open = ['lead', 'claims', 'writing'].includes(st.type), exam = ['gaps', 'mcq', 'kwt'].includes(st.type) && !st.keysless;
          foot.innerHTML = T.ended[st.id] ? '<span class="tag end">Task ended \u00b7 answers shown</span>'
            : open ? (R.sub[st.id] ? '<span class="tag done">\u2713 Sent</span><button type="button" class="btn" disabled>Change my answer</button>' : '<button type="button" class="btn pri" disabled>Send</button>')
              : exam ? (R.sub[st.id] ? '<span class="tag">\u2713 Sent</span>' : '<button type="button" class="btn pri" disabled>Send</button>') : '';
        }
        else if (foot && marked(st)) { const m = mark(st); foot.innerHTML = (R.sub[st.id] ? '<span class="tag">\u2713 Submitted</span>' : '<span class="tag wait">Not submitted yet</span>') + '<span class="score">Score now: ' + m.got + ' / ' + m.max + '</span>'; }
        else if (foot && ['lead', 'claims', 'writing'].includes(st.type)) foot.innerHTML = T.ended[st.id] ? '' : R.sub[st.id] ? '<span class="tag done">\u2713 Submitted</span>' : '<span class="tag wait">Not submitted yet</span>';
        const ww = $('[data-ww]', root); if (ww && !ww.innerHTML) ww.innerHTML = '<p class="wait">The student plays the Wordwall game here. Ask him to share this tab in Meet; the template and the score box are above.</p>';
        const trBox = $('[data-tr]', root);
        if (trBox && viewAs) { const want = T.tr[st.id] && st.transcriptPart ? '1' : ''; if (trBox.dataset.on !== want) { trBox.dataset.on = want; trBox.innerHTML = want ? '<details class="tr" open><summary>Transcript</summary><p>' + esc(UNIT.transcripts[st.transcriptPart]) + '</p></details>' : ''; } }
        if (trBox && !trBox.innerHTML && st.transcriptPart && !viewAs) trBox.innerHTML = '<details class="tr"><summary>Transcript (yours; he sees it only if you switch it on)</summary><p>' + esc(UNIT.transcripts[st.transcriptPart]) + '</p></details>';
      }
      const stu = $('#stu'); if (stu) {
        const online = Date.now() - rAt < 9000, sv = stageById(R.view);
        stu.innerHTML = (online ? '<b class="on">Online</b>' : '<b class="off">Not connected</b>') + (R.joined ? '' : ' · has not pressed Join yet') + ' · On his screen: ' + esc(sv ? sv.nav : 'waiting screen') + (studentVideoLine() ? ' · ' + esc(studentVideoLine()) : '');
      }
    }
  }
  function paintStatus() {
    const up = net.up.filter(Boolean).length, el = $('#net'); if (!el) return;
    const other = ROLE === 'teacher' ? Date.now() - rAt < 9000 : Date.now() - gAt < 9000;
    el.className = 'net ' + (up ? (other ? 'good' : 'half') : 'bad');
    el.textContent = !up ? 'No connection … trying again' : other ? (ROLE === 'teacher' ? 'Student connected' : 'Connected to your teacher') : (ROLE === 'teacher' ? 'Student not connected' : 'Teacher not connected');
    el.title = up + ' of ' + RELAYS.length + ' routes open';
    let bar = $('#twice');
    if (passive && !bar) {
      bar = document.createElement('div'); bar.id = 'twice'; bar.className = 'twice';
      bar.innerHTML = 'The teacher page is open in another tab or on another device, and that one is leading now. Close the other one, or <button type="button" class="btn">Lead from this page</button>';
      document.body.insertBefore(bar, $('#videoHost'));
      $('button', bar).onclick = () => { born = Date.now(); passive = false; bar.remove(); push(0); };
    } else if (!passive && bar) bar.remove();
    if (ROLE === 'teacher') { const c = $('#clock'); if (c) c.textContent = T.started ? mmss((Date.now() - T.started) / 1000) : '0:00'; }
  }
  setInterval(() => { paintStatus(); if (ROLE === 'teacher') fillAll(); }, 1000);
  function paint() { if (ROLE === 'teacher') paintTeacher(); else paintStudent(); paintStatus(); }

  $('#unitName').textContent = UNIT.title;
  if (S.joined && ROLE === 'student') ytLoad();
  paint(); netStart();
})();

/* teacher: tell the stylesheet how tall the video box is, so the stages list can sit beside it */
(function () {
  if (window.ROLE !== 'teacher' || !window.ResizeObserver) return;
  const vh = document.getElementById('videoHost'); if (!vh) return;
  new ResizeObserver(() => document.documentElement.style.setProperty('--vh', vh.offsetHeight + 'px')).observe(vh);
})();
