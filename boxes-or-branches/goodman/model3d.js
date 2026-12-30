/* The 3D model of a "model" stage: a family tree that can be read as boxes, by age, in slices or by cuts, and an idea map in space.
   It knows nothing about lessons or connections: app.js gives it a state and gets the changes back. The species, dates and groups come from the lesson (UNIT.tree).
   Model3D(tree, hooks) -> { el, show(o), clean(s) }.  hooks: change(state, soon) = the reader moved something; ans(patch) = links of the idea map; filled() = the panel was drawn again */
(() => {
  const css = `.m3{--m3p:#0A4348;--m3l:#4FA3A6;--m3a:#9ED0D0;position:relative;display:grid;grid-template-columns:minmax(0,1fr) 330px;height:clamp(440px,70vh,780px);border-radius:14px;overflow:hidden;background:#052F33;color:#fff;font-size:16px;line-height:1.45}
.m3 *{min-width:0}.m3 .m3s{position:relative;overflow:hidden;touch-action:pan-y;cursor:grab;background:radial-gradient(circle at 50% 45%,#0E6268 0,#083E43 48%,#052F33 85%);user-select:none;-webkit-user-select:none}.m3 .m3s:active{cursor:grabbing}.m3 canvas{display:block}
.brand-neutral .m3{--m3p:#14304F;--m3l:#6E93BD;--m3a:#B5CDE8;background:#0C2038}.brand-neutral .m3 .m3s{background:radial-gradient(circle at 50% 45%,#24517F 0,#15365A 48%,#0C2038 85%)}
.m3 .m3o{position:absolute;inset:0;pointer-events:none;overflow:hidden}.m3 .lb{position:absolute;left:0;top:0;white-space:nowrap;font:600 13px/1.2 Montserrat,"Segoe UI",sans-serif;text-shadow:0 1px 3px #02191b,0 0 6px #02191b;will-change:transform}
.m3 .lb.tx{font-weight:700;background:#052F33d9;border:1.5px solid;border-radius:99px;padding:3px 9px;text-shadow:none}.m3 .lb.ax{color:var(--m3a);font-size:14px;font-weight:700}.m3 .lb.on{color:#FFB9AF;font-weight:700}
.m3 .lb.nd{font-size:17px;font-weight:700;color:#0A2A2D;background:#fff;border-radius:99px;padding:6px 14px;text-shadow:none}.m3 .lb.nd.on{background:#FB6A5A;color:#2A0B07}.m3 .lb.wd1{font-size:15px;font-style:italic;background:#052F33e6;border-radius:8px;padding:3px 9px;text-shadow:none}
.m3 aside{background:var(--m3p);padding:16px 18px;overflow:auto;display:flex;flex-direction:column;gap:12px}.m3 p{margin:0}.m3 aside h3{margin:0;color:#fff;font-size:18px;line-height:1.25}
.m3 aside button{font:700 15px/1.2 Montserrat,"Segoe UI",sans-serif;color:#fff;background:transparent;border:2px solid var(--m3l);border-radius:9px;min-height:42px;padding:5px 12px;cursor:pointer}.m3 aside button[aria-pressed=true],.m3 aside button.sel{background:#fff;color:#0A5458;border-color:#fff}.m3 aside button.go{background:#FB6A5A;border-color:#FB6A5A;color:#2A0B07}.m3 aside button:disabled{cursor:default;opacity:.75}
.m3 :is(button,input,select):focus-visible{outline:3px solid #FB6A5A;outline-offset:2px}.m3 .rw{display:flex;flex-wrap:wrap;gap:7px}.m3 .big{font:700 42px/1 Montserrat,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
.m3 input[type=range]{width:100%;height:42px;accent-color:#FB6A5A;margin:0}.m3 select{width:100%;font:inherit;min-height:44px;border-radius:9px;border:2px solid var(--m3l);background:#052F33;color:#fff;padding:4px 8px}.m3 aside label{display:block;font-weight:700;margin-bottom:4px}
.m3 dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 14px;margin:0}.m3 dt{color:var(--m3a)}.m3 dd{margin:0;font-weight:700}.m3 .sm{font-size:14px;color:#CFE9E8}.m3 .sm a{color:#fff}.m3 summary{cursor:pointer}
.m3 .bars{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:5px 9px;align-items:center;font-size:15px}.m3 .bars i{display:block;height:12px;min-width:3px;border-radius:3px;background:#FFD166}.m3 .bars b{font-variant-numeric:tabular-nums}
.m3 .lk1{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 6px;align-items:center;border-top:1px solid #ffffff2e;padding-top:9px}.m3 .lk1 input{grid-column:1/-1;width:100%;font:inherit;min-height:42px;border-radius:8px;border:2px solid var(--m3l);background:#052F33;color:#fff;padding:4px 10px}.m3 aside .lk1 button{min-height:32px;padding:0 9px;border-width:1px}
.m3 .m3z{position:absolute;right:10px;bottom:10px;display:flex;gap:6px}.m3 .m3z button{min-width:44px;height:44px;border-radius:9px;border:1.5px solid var(--m3l);background:#052F33cc;color:#fff;font:700 18px/1 Montserrat,"Segoe UI",sans-serif;cursor:pointer;padding:0 10px}
.m3 .m3no{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px}
[data-m3]{container-type:inline-size}body.student #app:has([data-m3]){max-width:1500px}
@container (max-width:760px){.m3{grid-template-columns:minmax(0,1fr);grid-template-rows:clamp(300px,54vh,560px) auto;height:auto}.m3 aside{overflow:visible;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px 22px;align-items:start}}
@container (max-width:560px){.m3 .lb{font-size:11.5px}.m3 .lb.ax{font-size:12px}.m3 .lb.nd{font-size:13px;padding:4px 9px}.m3 .lb.wd1{font-size:12px}.m3 aside{padding:14px}}
.m3:fullscreen{height:100vh;border-radius:0;grid-template-columns:minmax(0,1fr) min(38vw,400px);grid-template-rows:minmax(0,1fr)}.m3:fullscreen aside{overflow:auto;display:flex}`;
  const RANKS = ['Kingdom', 'Phylum', 'Class', 'Order', 'Family', 'Genus', 'Species'], MANY = { Class: 'Classes', Order: 'Orders', Family: 'Families', Genus: 'Genera' };
  const RC = ['#FFFFFF', '#B9C7FF', '#FFD166', '#7CE0C3', '#FF9BD2', '#FB8A7C', '#FFFFFF'], HUE = ['#FB8A7C', '#FFD166', '#7CE0C3', '#B9C7FF', '#FF9BD2', '#8FD3FF', '#C9F27B', '#E0B0FF', '#FFB870', '#6FE3E1'];
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const smooth = x => x * x * (3 - 2 * x), lim = (x, a, b, d) => Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : d, r2 = x => Math.round(x * 100) / 100, my = a => a < 10 ? String(a) : String(Math.round(a));
  const START = { boxes: { yaw: .55, pit: .5 }, clock: { yaw: .55, pit: .4 }, slice: { yaw: .8, pit: .5 }, cut: { yaw: .3, pit: .6 }, map: { yaw: .4, pit: .3 } };

  window.Model3D = (tree, hooks) => {
    if (!document.getElementById('m3css')) { const s = document.createElement('style'); s.id = 'm3css'; s.textContent = css; document.head.append(s); }
    const T3 = window.THREE, SP = {}, IDS = [], H = 10, R = 6.2;
    tree.species.split('\n').forEach((l, i) => { const [id, name, ...r] = l.split('|'); SP[id] = { id, name, i, line: [tree.kingdom, ...r] }; IDS.push(id); });
    const the = id => (SP[id].name === 'Human' ? 'humans' : 'the ' + SP[id].name.toLowerCase().replace(/\b(nile|african|komodo|burton)\b/g, m => m[0].toUpperCase() + m.slice(1)));
    const yAge = a => H * (1 - Math.sqrt(a / tree.top)), yRank = k => H * k / 6, ang = i => i / IDS.length * Math.PI * 2;
    const at = (ids, y) => { let x = 0, z = 0; ids.forEach(d => { x += Math.cos(ang(SP[d].i)); z += Math.sin(ang(SP[d].i)); }); const f = (.12 + .88 * Math.pow(y / H, .8)) * R / ids.length; return new T3.Vector3(x * f, y - H / 2, z * f); };
    // the dated tree and the seven boxes
    const PN = [], grow = (t, par) => { const n = { par, kids: [] }; PN.push(n); if (typeof t === 'string') { n.tip = t; n.age = 0; n.ids = [t]; } else { n.age = t[0]; n.kids = t.slice(1).map(k => grow(k, n)); n.ids = n.kids.flatMap(k => k.ids); } n.pos = at(n.ids, yAge(n.age)); return n; };
    const ROOT = grow(tree.dated, null), mrca = ids => { let n = ROOT; for (; ;) { const k = n.kids.find(k => ids.every(i => k.ids.includes(i))); if (!k) return n; n = k; } };
    const TAX = [], tk = {};
    IDS.forEach(id => { let par = null; SP[id].line.forEach((nm, k) => { const key = k + nm; let t = tk[key]; if (!t) { t = tk[key] = { k, nm, ids: [], par }; TAX.push(t); } t.ids.push(id); par = t; }); });
    TAX.forEach(t => { t.a = at(t.ids, yRank(t.k)); t.node = mrca(t.ids); t.b = t.node.pos.clone(); t.multi = t.ids.length > 1 && t.k < 6; t.p = t.a.clone(); });
    const GN = Object.keys(tree.sets);
    // the smallest number of cuts that frees a set of species: a cut takes a branch out, or throws a branch away
    const cuts = ids => { const c = new Map(), f = (n, s) => { const key = s ? 1 : 0, m = c.get(n) || []; if (m[key]) return m[key]; let r; if (n.tip) r = ids.includes(n.tip) === !!s ? { c: 0, e: [] } : { c: 99, e: [] }; else { r = { c: 0, e: [] }; n.kids.forEach(k => { const a = f(k, s), b = f(k, !s); if (a.c <= b.c + 1) { r.c += a.c; r.e = r.e.concat(a.e); } else { r.c += b.c + 1; r.e = r.e.concat(b.e, [{ n: k, gain: !s }]); } }); } m[key] = r; c.set(n, m); return r; }, few = f(ROOT, false), M = mrca(ids), whole = f(M, true); return M !== ROOT && whole.c + 1 <= few.c ? [{ n: M, gain: true }, ...whole.e] : few.e; };      // when two ways need equally few cuts, the one that starts from the common ancestor is shown: fish are a branch with a piece missing, not two branches
    const slice = a => PN.filter(n => n.par && n.par.age > a && n.age <= a);
    const clean = (s, view) => { s = s || {}; const d = START[view] || START.boxes; return { n: lim(s.n, 0, 1e9, 0), rank: MANY[s.rank] ? s.rank : '', age: Math.round(lim(s.age, 2, 700, 50)), group: GN.includes(s.group) ? s.group : '', shown: s.shown === true, floors: s.floors === true, sel: SP[s.sel] ? s.sel : tree.first[0], sel2: SP[s.sel2] ? s.sel2 : tree.first[1], yaw: r2(lim(s.yaw, -1e4, 1e4, d.yaw)), pit: r2(lim(s.pit, -.25, 1.45, d.pit)), zoom: r2(lim(s.zoom, .6, 3, 1)) }; };

    const el = document.createElement('div'); el.className = 'm3'; el.innerHTML = '<div class="m3s" aria-label="Three-dimensional model. Drag to turn it."><div class="m3o"></div><div class="m3z"><button type="button" data-z="1.25" aria-label="Closer">+</button><button type="button" data-z=".8" aria-label="Further away">\u2212</button><button type="button" data-home aria-label="Back to the first view" title="Back to the first view">\u21BA</button><button type="button" data-full aria-label="Full screen" title="Full screen">\u26F6</button></div></div><aside></aside>';
    const box = el.querySelector('.m3s'), L = el.querySelector('.m3o'), P = el.querySelector('aside'); if (!el.requestFullscreen) el.querySelector('[data-full]').remove();
    let ren = null; try { ren = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!hooks.still }); } catch (e) { const no = document.createElement('p'); no.className = 'm3no'; no.textContent = 'This device can\u2019t draw 3D pictures. Everything beside the picture works.'; box.append(no); }
    if (ren) { ren.setPixelRatio(Math.min(devicePixelRatio, 2)); box.prepend(ren.domElement); }
    const sc = new T3.Scene(), cam = new T3.PerspectiveCamera(38, 1, .1, 100); sc.add(new T3.AmbientLight(0xffffff, 1.5)); const sun = new T3.DirectionalLight(0xffffff, 2.2); sun.position.set(6, 12, 8); sc.add(sun);
    const mat = c => new T3.MeshStandardMaterial({ color: c, roughness: .45, transparent: true }), G1 = new T3.Group(), G2 = new T3.Group(); sc.add(G1, G2);
    const mk = (c, t, b) => { const d = document.createElement('div'); d.className = 'lb ' + c; d.textContent = t; if (b) d.style.borderColor = d.style.color = b; d.style.display = 'none'; L.append(d); return d; };
    PN.forEach(n => { if (!n.par) return; const a = n.par.pos, b = n.pos, m = new T3.Vector3(b.x * .92 + a.x * .08, a.y + (b.y - a.y) * .18, b.z * .92 + a.z * .08); n.curve = new T3.QuadraticBezierCurve3(a, m, b); n.mesh = new T3.Mesh(new T3.TubeGeometry(n.curve, 20, .035 + .018 * Math.sqrt(n.ids.length), 8), mat('#7FC6C6')); G1.add(n.mesh); });
    const cyl = new T3.CylinderGeometry(1, 1, 1, 8);
    TAX.forEach(t => { if (t.par) { t.edge = new T3.Mesh(cyl, mat('#7FC6C6')); G1.add(t.edge); } if (t.k < 6) { t.ball = new T3.Mesh(new T3.SphereGeometry(t.multi ? .2 : .09, 20, 14), mat(RC[t.k])); G1.add(t.ball); } });
    const ringM = o => new T3.MeshBasicMaterial({ color: 0x9ED0D0, transparent: true, opacity: o });
    const floors = RANKS.map((r, k) => { const g = new T3.Group(), m = new T3.Mesh(new T3.CircleGeometry(R + 1.1, 72), new T3.MeshBasicMaterial({ color: 0xBFF3F0, transparent: true, opacity: .05, side: 2, depthWrite: false })), e = new T3.Mesh(new T3.TorusGeometry(R + 1.1, .018, 6, 96), ringM(.6)); g.add(m, e); g.rotation.x = Math.PI / 2; g.position.y = yRank(k) - H / 2; G1.add(g); return { g, m, e, lb: mk('ax', r) }; });
    const rings = [0, 10, 50, 100, 200, 300, 500, 700].map(a => { const e = new T3.Mesh(new T3.TorusGeometry(R + 1.1, .014, 6, 96), ringM(.5)); e.rotation.x = Math.PI / 2; e.position.y = yAge(a) - H / 2; G1.add(e); e.lb = mk('ax', a ? a + ' million years ago' : 'today'); return e; });
    const blade = new T3.Mesh(new T3.CircleGeometry(R + 1.3, 72), new T3.MeshBasicMaterial({ color: 0xFB6A5A, transparent: true, opacity: .28, side: 2, depthWrite: false })); blade.rotation.x = Math.PI / 2; G1.add(blade);
    const mark = () => { const m = new T3.Mesh(new T3.TorusGeometry(.42, .1, 10, 30), new T3.MeshBasicMaterial({ color: 0xFFFFFF, depthTest: false, transparent: true })); m.renderOrder = 9; m.visible = false; G1.add(m); return m; }, cutRings = [0, 1, 2, 3, 4].map(mark), split = mark(); split.material.color.set('#FFD166');
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.arc(32, 32, 28, 0, 7); g.fill(); return new T3.CanvasTexture(c); })();
    IDS.forEach(id => { const s = new T3.Sprite(new T3.SpriteMaterial({ map: dot, color: '#DFF5F3', transparent: true })), p = at([id], H); s.position.copy(p).multiplyScalar(1.02); s.position.y = p.y + .45; s.userData.id = id; SP[id].sprite = s; G1.add(s); SP[id].lb = mk('', SP[id].name); });
    TAX.forEach(t => { if (t.multi) t.lb = mk('tx', t.nm, RC[t.k]); });
    const pic = tree.pics || {}; let ready = !pic.src;
    if (pic.src) { const im = new Image(), N = pic.cell || 160; im.onload = () => { IDS.forEach(id => { const q = pic.at[id]; if (!q) return; const c = document.createElement('canvas'), h = N / 2, r = h * .9; c.width = c.height = N; const g = c.getContext('2d'); g.save(); g.beginPath(); g.arc(h, h, r, 0, 7); g.clip(); g.drawImage(im, q[0] * N, q[1] * N, N, N, 0, 0, N, N); g.restore(); g.lineWidth = N / 16; g.strokeStyle = '#fff'; g.beginPath(); g.arc(h, h, r, 0, 7); g.stroke(); const tx = new T3.CanvasTexture(c), m = SP[id].sprite.material; tx.colorSpace = T3.SRGBColorSpace; m.map = tx; m.color.set('#fff'); m.needsUpdate = true; SP[id].photo = 1; }); ready = true; style(); }; im.src = pic.src; }

    /* ---- what is shown now ---- */
    let O = { view: 'boxes', id: '', mode: 'student', may: true, reveal: false }, s = clean({}, 'boxes'), A = {}, mix = 0, camN = { yaw: .55, pit: .5, zoom: 1 }, first = '', drag = false;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || !!hooks.still, goal = () => O.view === 'boxes' || O.view === 'clock' && s.floors ? 0 : 1;
    const set = (patch, soon) => { if (!O.may) return; Object.assign(s, patch); s = clean(s, O.view); hooks.change({ ...s }, soon); panel(); style(); };
    const pathOf = id => { const p = []; for (let n = PN.find(n => n.tip === id); n; n = n.par) p.push(n); return p; };

    function style() {
      if (O.view === 'map') return mapStyle();
      const V = O.view, S = V === 'slice' ? slice(s.age) : [], G = V === 'cut' && s.group ? tree.sets[s.group] : null, C = G && s.shown ? cuts(G) : [], big = S.filter(n => n.ids.length > 1), under = (n, g) => { for (; n; n = n.par) if (n === g) return true; return false; };
      S.forEach(n => n.hue = big.includes(n) ? HUE[big.indexOf(n) % HUE.length] : '#EAF7F6');
      const a = pathOf(s.sel), b = pathOf(s.sel2), M = mrca([s.sel, s.sel2]), way = new Set([...a, ...b].filter(n => n !== M && under(n, M))), two = V === 'clock' && s.sel !== s.sel2;
      PN.forEach(n => { if (!n.mesh) return; let c = two && way.has(n) ? '#FB6A5A' : '#7FC6C6'; if (V === 'slice') { const g = S.find(g => under(n, g)); c = g ? g.hue : '#47898B'; } if (G) c = n.ids.every(i => G.includes(i)) ? '#FB6A5A' : '#4C9092'; n.mesh.material.color.set(c); });
      IDS.forEach(id => { const x = SP[id], mine = V === 'boxes' ? id === s.sel : V === 'clock' && (id === s.sel || id === s.sel2), on = G ? G.includes(id) : mine; x.sprite.material.opacity = G && !on ? .35 : 1; x.sprite.scale.setScalar((x.photo ? 1.15 : .42) * (on ? 1.35 : 1)); x.lb.classList.toggle('on', on); x.top = on; x.dim = !!G && !on; if (!x.photo) x.sprite.material.color.set(on ? '#FB6A5A' : V === 'slice' ? (S.find(g => g.ids.includes(id)) || {}).hue || '#fff' : '#DFF5F3'); });
      const put1 = (r, n) => { r.position.copy(n.curve.getPoint(.55)); r.quaternion.setFromUnitVectors(new T3.Vector3(0, 0, 1), n.curve.getTangent(.55)); };
      cutRings.forEach((r, i) => { r.visible = !!C[i]; if (C[i]) { put1(r, C[i].n); r.material.color.set(C[i].gain ? '#FFFFFF' : '#FFD166'); } });
      split.visible = two && !s.floors; if (two) { split.position.copy(M.pos); split.quaternion.setFromUnitVectors(new T3.Vector3(0, 0, 1), new T3.Vector3(0, 1, 0)); }
      blade.visible = V === 'slice'; blade.position.y = yAge(s.age) - H / 2; draw();
    }
    const nameAt = n => { const t = TAX.filter(t => t.multi && t.node === n).sort((a, b) => b.k - a.k)[0]; return t ? RANKS[t.k].toLowerCase() + ' ' + t.nm : ''; };
    const offText = S => { const o = S.filter(n => n.ids.length > 1).map(nameAt).filter(Boolean); return o.length ? 'Among them, under today\u2019s names: ' + list(o) + '.' : 'None of the groups with several members has a rank of its own today.'; };
    const pick = (id, label, val) => '<div><label>' + label + '<select data-s="' + id + '" style="margin-top:4px">' + IDS.map(i => '<option value="' + i + '"' + (i === val ? ' selected' : '') + '>' + esc(SP[i].name) + '</option>').join('') + '</select></label></div>';
    const src = () => '<details class="sm"><summary>Dates, classification and photos</summary><p style="margin-top:6px">' + esc(tree.about) + ' <a href="' + esc(tree.aboutLink) + '" target="_blank" rel="noopener">TimeTree</a></p>' + (pic.credits ? '<p style="margin-top:6px">Photos, all cropped: ' + pic.credits.map(c => '<a href="' + esc(c[2]) + '" target="_blank" rel="noopener">' + esc(c[0]) + '</a>, ' + esc(c[1])).join('; ') + '.</p>' : '') + '</details>';
    let drawn = '';
    function panel(force) {
      const V = O.view, off = O.may ? '' : ' disabled', key = JSON.stringify([O.id, V, s.rank, s.group, s.shown, s.floors, s.sel, s.sel2, O.mode, O.may, O.reveal, V === 'map' ? A.links || '' : '', V === 'map' ? from : '', V === 'map' && O.locked]);
      if (V === 'slice') { const r = P.querySelector('[data-s=age]'); if (r && drawn === key) { const S = slice(s.age); if (document.activeElement !== r) r.value = s.age; P.querySelector('[data-av]').textContent = s.age; P.querySelector('[data-cnt]').textContent = S.length; P.querySelector('[data-off]').textContent = offText(S); return; } }
      if (drawn === key && !force) return; drawn = key; const keep = P.scrollTop, foc = P.contains(document.activeElement) ? document.activeElement : null, again = foc && (foc.dataset.s ? '[data-s="' + foc.dataset.s + '"]' : foc.dataset.r !== undefined ? '[data-r="' + foc.dataset.r + '"]' : '');
      const ranks = '<div class="rw">' + ['', 'Class', 'Order', 'Family', 'Genus'].map(r => '<button type="button" data-r="' + r + '" aria-pressed="' + (r === s.rank) + '"' + off + '>' + (MANY[r] || 'All ranks') + '</button>').join('') + '</div>'; let h = '';
      if (V === 'boxes') h = '<h3>Every rank has a floor of its own</h3>' + ranks + pick('sel', 'One species, all seven boxes', s.sel) + '<dl>' + RANKS.map((r, k) => '<dt>' + r + '</dt><dd>' + (k > 4 ? '<i>' + esc(SP[s.sel].line[k]) + '</i>' : esc(SP[s.sel].line[k])) + '</dd>').join('') + '</dl>' + src();
      if (V === 'clock') {
        const B = s.rank ? TAX.filter(t => t.multi && RANKS[t.k] === s.rank).sort((a, b) => b.node.age - a.node.age) : [], M = mrca([s.sel, s.sel2]); let k = 6; while (SP[s.sel].line[k] !== SP[s.sel2].line[k]) k--;
        h = '<div class="rw"><button type="button" data-fl="1" aria-pressed="' + s.floors + '"' + off + '>On their floors</button><button type="button" data-fl="" aria-pressed="' + !s.floors + '"' + off + '>At their age</button></div>' + ranks + (B.length ? '<div class="bars">' + B.map(t => '<span>' + (t.k > 4 ? '<i style="all:unset;font-style:italic">' + esc(t.nm) + '</i>' : esc(t.nm)) + '</span><i style="width:' + (100 * t.node.age / B[0].node.age).toFixed(1) + '%;background:' + RC[t.k] + '"></i><b>' + my(t.node.age) + '</b>').join('') + '</div><p class="sm">Age of the oldest split among the members shown here, in millions of years. The whole group may be older.</p>' : '') +
          '<h3>When did two of them part?</h3>' + pick('sel', 'This one', s.sel) + pick('sel2', 'and this one', s.sel2) + (s.sel === s.sel2 ? '<p>Choose two different animals.</p>' : '<p><span class="big">' + my(M.age) + '</span> million years ago</p><p>Smallest box they still share: <b>' + RANKS[k].toLowerCase() + ' ' + (k > 4 ? '<i>' + esc(SP[s.sel].line[k]) + '</i>' : esc(SP[s.sel].line[k])) + '</b></p>') + src();
      }
      if (V === 'slice') { const S = slice(s.age); h = '<h3>One rule for everybody</h3><p>Suppose a rank meant an age. Slice the tree there, and every branch you cut is one group.</p><div><label>Slice at <span data-av>' + s.age + '</span> million years<input data-s="age" type="range" min="2" max="700" value="' + s.age + '"' + off + '></label></div><p><span class="big" data-cnt>' + S.length + '</span> groups</p><p data-off>' + esc(offText(S)) + '</p>'; }
      if (V === 'cut') {
        const G = s.group && tree.sets[s.group], C = G ? cuts(G) : [], gain = C.filter(c => c.gain).length, out = G ? mrca(G).ids.filter(i => !G.includes(i)) : [], f = 'g' + GN.indexOf(s.group);
        const say = !G ? '' : C.length === 1 ? '<b>Monophyletic.</b> One cut frees an ancestor with all its descendants: a true branch, or clade.' : gain === 1 ? '<b>Paraphyletic.</b> One cut takes the whole branch; ' + (C.length > 2 ? 'more cuts throw' : 'another throws') + ' out ' + esc(out.length > 4 ? out.length + ' species that belong to it' : list(out.map(the))) + '.' : '<b>Polyphyletic.</b> The members come from separate branches; what they share does not come from their last common ancestor.';
        h = '<h3>Can you free the group with one cut?</h3><p>A natural group comes away with a single snip: nothing left behind, nothing thrown out.</p><div><label>Group<select data-s="group" style="margin-top:4px"' + off + '><option value="">Choose a group</option>' + GN.map(g => '<option' + (g === s.group ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></label></div>' +
          (G ? '<div><label>' + (O.mode === 'student' ? 'My guess: how many cuts?' : 'The student\u2019s guess') + '</label><div class="rw">' + [1, 2, 3, 4].map(n => '<button type="button" data-f="' + f + '" data-v="' + n + '">' + n + '</button>').join('') + '</div></div>' + (s.shown ? '<p><span class="big">' + C.length + '</span> ' + (C.length > 1 ? 'cuts' : 'cut') + '</p><p>' + say + '</p>' + (gain < C.length ? '<p class="sm">White ring: a branch taken. Yellow ring: a branch thrown out.</p>' : '') : O.reveal ? '<div class="rw"><button type="button" class="go" data-chk>Show the cuts</button></div>' : '<p class="sm">Guess first, and say why. Then your teacher shows the cuts.</p>') : '');
      }
      if (V === 'map') h = mapPanel();
      P.innerHTML = h; P.scrollTop = keep; if (again) { const e = P.querySelector(again); if (e) e.focus({ preventScroll: true }); } hooks.filled();
    }
    P.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.r !== undefined) set({ rank: b.dataset.r }); if (b.dataset.fl !== undefined) set({ floors: !!b.dataset.fl }); if ('chk' in b.dataset) set({ shown: true });
      if (b.dataset.un) { const k = b.dataset.un; hooks.ans({ links: links().filter(x => x !== k).join('|'), [k]: '' }); }
    });
    P.addEventListener('input', e => { if (e.target.dataset.s === 'age') set({ age: +e.target.value }, 1); });
    P.addEventListener('change', e => { const k = e.target.dataset.s; if (k === 'group') set({ group: e.target.value, shown: false }); if (k === 'sel' || k === 'sel2') set({ [k]: e.target.value }); });

    /* ---- the idea map ---- */
    let nodes = [], NM = {}, tubes = [], from = '', mapFor = '';
    const links = () => String(A.links || '').split('|').filter(k => { const [a, b] = k.split('>'); return NM[a] && NM[b]; });
    function mapBuild() {
      if (mapFor === O.id) return; mapFor = O.id; from = ''; nodes.forEach(n => { G2.remove(n.m); n.lb.remove(); }); tubes.forEach(t => { G2.remove(t.g); t.lb.remove(); }); tubes = []; NM = {}; const N = O.nodes.length, up = Math.ceil(N / 2);
      nodes = O.nodes.map(([id, label], i) => { const top = i % 2 === 0, k = i >> 1, c = top ? up : N - up, a = (k + (top ? 0 : .5)) / c * Math.PI * 2, m = new T3.Mesh(new T3.SphereGeometry(.62, 40, 28), mat(HUE[i % HUE.length])); m.position.set(Math.cos(a) * 4.6, top ? 2.3 : -2.3, Math.sin(a) * 4.6); m.userData.node = id; G2.add(m); return NM[id] = { id, label, m, i, lb: mk('nd', label) }; });
    }
    function mapStyle() {
      mapBuild(); const K = links(), sigK = K.join('|');
      if (tubes.sig !== sigK) {
        tubes.forEach(t => { G2.remove(t.g); t.lb.remove(); }); tubes = K.map(k => {
          const [a, b] = k.split('>').map(x => NM[x].m.position), mid = a.clone().add(b).multiplyScalar(.5), far = mid.length() < 1.5; mid.multiplyScalar(far ? 1 : 1.35); if (far) mid.y += 1.6; const c = new T3.QuadraticBezierCurve3(a, mid, b), g = new T3.Group(), col = NM[k.split('>')[0]].m.material.color;
          g.add(new T3.Mesh(new T3.TubeGeometry(c, 40, .075, 10), new T3.MeshStandardMaterial({ color: col, roughness: .4 }))); const cone = new T3.Mesh(new T3.ConeGeometry(.24, .6, 18), new T3.MeshStandardMaterial({ color: '#ffffff' })), t = 1 - .95 / c.getLength(); cone.position.copy(c.getPointAt(t)); cone.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), c.getTangentAt(t)); g.add(cone); G2.add(g); return { k, g, p: c.getPoint(.5), lb: mk('wd1', '') };
        }); tubes.sig = sigK;
      }
      tubes.forEach(t => { const w = String(A[t.k] || '').trim() || '\u2026'; if (t.lb.textContent !== w) { t.lb.textContent = w; t.lb._w = 0; } });
      nodes.forEach(n => { const on = n.id === from; n.m.scale.setScalar(on ? 1.3 : 1); n.lb.classList.toggle('on', on); }); draw();
    }
    function mapPanel() {
      const K = links(), own = O.mode === 'student' && !O.locked;
      return '<h3>' + (own ? from ? '\u201c' + esc(NM[from].label) + '\u201d and \u2026?' : 'Tap two ideas to join them' : 'The student\u2019s map') + '</h3>' + (own ? '<p>' + (from ? 'Tap the second idea. Tap the same one again to let it go.' : 'The arrow runs from the first to the second. Then write the words that make the link a true sentence.') + '</p><div class="rw">' + nodes.map(n => '<button type="button" data-nd="' + n.id + '" aria-pressed="' + (n.id === from) + '">' + esc(n.label) + '</button>').join('') + '</div>' : '') +
        (K.length ? K.slice().reverse().map(k => { const [a, b] = k.split('>'); return '<div class="lk1"><b>' + esc(NM[a].label) + ' \u2192 ' + esc(NM[b].label) + '</b>' + (own ? '<button type="button" data-un="' + esc(k) + '" aria-label="Remove this link">\u2715</button>' : '<span></span>') + '<input data-f="' + esc(k) + '" autocomplete="off" maxlength="80" aria-label="Words for the link"' + (own ? ' placeholder="\u2026 the words between them"' : ' readonly') + '></div>'; }).join('') : own ? '' : '<p>No links yet.</p>');
    }
    function touch(id) {
      if (O.mode !== 'student' || O.locked) return; if (from === id) from = ''; else if (!from) from = id; else { const k = from + '>' + id, back = id + '>' + from, K = links(); from = ''; if (!K.includes(k) && !K.includes(back)) { hooks.ans({ links: [...K, k].join('|') }); setTimeout(() => { const i = P.querySelector('input[data-f="' + k + '"]'); if (i) i.focus({ preventScroll: true }); }, 60); } } panel(); style();
    }
    P.addEventListener('click', e => { const b = e.target.closest('[data-nd]'); if (b) touch(b.dataset.nd); });

    /* ---- drawing ---- */
    const v = new T3.Vector3(), up = new T3.Vector3(0, 1, 0), d = new T3.Vector3(), q = new T3.Vector3(); let W = 1, Hh = 1, dirty = true; const draw = () => { dirty = true; };
    function put(l, p, show, dx, boxes, tries) {
      if (!show) { l.style.display = 'none'; return; } v.copy(p).project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hh; l.style.display = ''; const w = l._w || (l._w = l.offsetWidth), h = l._h || (l._h = l.offsetHeight), X = dx === 'c' ? x - w / 2 : x + dx;
      for (const o of tries || [0]) { const Y = y - h / 2 + o, b = [X, Y, X + w, Y + h]; if (x < -50 || x > W + 50) break; if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b); l.style.transform = 'translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px)'; return; } l.style.display = 'none';
    }
    function paint() {
      const map = O.view === 'map', V = O.view, m = smooth(mix), asp = W / Hh, D = (map ? 17 : 24.5) / camN.zoom * Math.max(1, 1.08 / asp); cam.position.set(Math.sin(camN.yaw) * Math.cos(camN.pit) * D, Math.sin(camN.pit) * D, Math.cos(camN.yaw) * Math.cos(camN.pit) * D); cam.lookAt(0, map ? 0 : .5, 0); cam.updateMatrixWorld(); G1.visible = !map; G2.visible = map;
      const near = p => p.x * cam.position.x + p.z * cam.position.z, bx = [];
      if (map) { ren.render(sc, cam); [...L.children].forEach(l => { if (!/nd|wd1/.test(l.className)) l.style.display = 'none'; }); nodes.slice().sort((a, b) => near(b.m.position) - near(a.m.position)).forEach(n => { put(n.lb, q.copy(n.m.position).setY(n.m.position.y + 1), true, 'c', bx, [0, -14]); n.lb.style.opacity = near(n.m.position) < -20 ? .65 : 1; }); tubes.forEach(t => put(t.lb, t.p, true, 'c', bx, [0, 26, -26, 52, -52])); return; }
      PN.forEach(n => { if (n.mesh) { n.mesh.visible = m > .02; n.mesh.material.opacity = m; } }); const line = new Set(); SP[s.sel].line.forEach((nm, k) => line.add(tk[k + nm]));
      TAX.forEach(t => {
        t.p.lerpVectors(t.a, t.b, t.k < 6 ? m : 0); if (t.k === 6) t.p.copy(t.a); const hot = V === 'boxes' && line.has(t), rk = !s.rank || RANKS[t.k] === s.rank, only = V === 'boxes' || V === 'clock';
        if (t.ball) { t.ball.position.copy(t.p); const o = (t.multi ? 1 : 1 - m) * (rk ? 1 : .12) * (only ? 1 : 1 - m); t.ball.material.opacity = o; t.ball.visible = o > .02; t.ball.scale.setScalar(s.rank && rk && t.multi ? 1.6 : 1); }
        if (t.edge) { const o = 1 - m; t.edge.visible = o > .02; t.edge.material.opacity = o * (s.rank ? .4 : 1); t.edge.material.color.set(hot ? '#FB6A5A' : '#7FC6C6'); d.subVectors(t.p, t.par.p); const len = d.length(); t.edge.position.copy(t.par.p).addScaledVector(d, .5); const w = hot ? .075 : .032; t.edge.scale.set(w, len || .001, w); if (len > .001) t.edge.quaternion.setFromUnitVectors(up, d.normalize()); }
      });
      floors.forEach(f => { f.m.material.opacity = .05 * (1 - m); f.e.material.opacity = .6 * (1 - m); f.g.visible = m < .98; }); rings.forEach(r => { r.material.opacity = .5 * m; r.visible = m > .02 && !hooks.still; }); ren.render(sc, cam); if (hooks.still) return;
      nodes.forEach(n => n.lb.style.display = 'none'); tubes.forEach(t => t.lb.style.display = 'none');
      IDS.map(i => SP[i]).filter(x => x.top).forEach(x => { q.copy(x.sprite.position); q.y += x.photo ? .95 : .4; put(x.lb, q, true, 'c', bx); x.lb.style.opacity = 1; });
      const side = new T3.Vector3(-Math.cos(camN.yaw), 0, Math.sin(camN.yaw)).multiplyScalar(R + 1.1), dx = W < 600 ? 2 : -16; floors.forEach(f => put(f.lb, q.copy(side).setY(f.g.position.y), m < .5, dx, bx)); rings.forEach(r => put(r.lb, q.copy(side).setY(r.position.y), m >= .5, dx, bx));
      const aged = V === 'clock' && !s.floors;
      TAX.filter(t => t.lb).sort((a, b) => near(b.p) - near(a.p)).forEach(t => { const show = (V === 'boxes' || V === 'clock') && (s.rank ? RANKS[t.k] === s.rank : t.k < 4 || mix > .5 && t.k >= 3), w = aged ? t.nm + ' \u00b7 ' + my(t.node.age) : t.nm; if (t.lb.textContent !== w) { t.lb.textContent = w; t.lb._w = 0; } put(t.lb, t.p, show, 14, bx, [0, -20, 20]); });
      IDS.map(i => SP[i]).filter(x => !x.top).sort((a, b) => near(b.sprite.position) - near(a.sprite.position)).forEach(x => { q.copy(x.sprite.position); q.y += x.photo ? .8 : .4; put(x.lb, q, true, 'c', bx); x.lb.style.opacity = x.dim ? .4 : near(x.sprite.position) < -40 ? .55 : 1; });
    }
    let last = 0; function tick(t) {
      requestAnimationFrame(tick); if (!ren || !el.isConnected) return; const dt = Math.min(.05, (t - last) / 1000), g = goal(); last = t;
      if (mix !== g) { mix = calm ? g : g > mix ? Math.min(g, mix + dt / 1.9) : Math.max(g, mix - dt / 1.9); dirty = true; }
      for (const k of ['yaw', 'pit', 'zoom']) if (camN[k] !== s[k]) { const f = s[k] - camN[k]; camN[k] = drag || calm || Math.abs(f) < .002 ? s[k] : camN[k] + f * Math.min(1, dt * 5); dirty = true; }
      if (dirty) { dirty = false; paint(); }
    }
    new ResizeObserver(() => { if (!ren || !box.clientWidth) return; W = box.clientWidth; Hh = box.clientHeight; ren.setSize(W, Hh); cam.aspect = W / Hh; cam.updateProjectionMatrix(); L.childNodes.forEach(l => l._w = l._h = 0); draw(); }).observe(box);
    requestAnimationFrame(tick); if (document.fonts) document.fonts.ready.then(() => { L.childNodes.forEach(l => l._w = l._h = 0); draw(); });
    const turn = p => { Object.assign(s, p); s = clean(s, O.view); hooks.change({ ...s }, 1); draw(); }, pt = new Map(); let moved = 0;
    box.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; try { box.setPointerCapture(e.pointerId); } catch (x) { } pt.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; });
    box.addEventListener('pointermove', e => { const o = pt.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; if (pt.size === 1) moved += Math.abs(dx) + Math.abs(dy); if (O.may && (pt.size > 1 || moved > 5)) { drag = true; if (pt.size === 1) turn({ yaw: s.yaw - dx * .007, pit: s.pit + dy * .006 }); else { const z = [...pt].find(p => p[0] !== e.pointerId)[1], a = Math.hypot(o[0] - z[0], o[1] - z[1]), b = Math.hypot(e.clientX - z[0], e.clientY - z[1]); moved = 99; if (a) turn({ zoom: s.zoom * b / a }); } } pt.set(e.pointerId, [e.clientX, e.clientY]); });
    const ray = new T3.Raycaster(), end = e => {
      if (!pt.delete(e.pointerId)) return; if (!pt.size) drag = false; if (moved > 6 || e.type !== 'pointerup') return; const r = box.getBoundingClientRect(); ray.setFromCamera(new T3.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
      if (O.view === 'map') { const h = ray.intersectObjects(nodes.map(n => n.m))[0]; if (h) touch(h.object.userData.node); return; }
      const h = ray.intersectObjects(IDS.map(i => SP[i].sprite))[0], id = h && h.object.userData.id; if (!id || O.view === 'slice' || O.view === 'cut') return; if (O.view === 'clock') { if (id !== s.sel) set({ sel2: s.sel, sel: id }); } else set({ sel: id });
    }; box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('wheel', e => { if (!O.may || !(e.ctrlKey || e.metaKey || document.fullscreenElement === el)) return; e.preventDefault(); turn({ zoom: s.zoom * Math.exp(-e.deltaY * .001) }); }, { passive: false });
    el.querySelector('.m3z').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.full !== undefined) { if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen().catch(() => { }); return; } if (!O.may) return; if (b.dataset.z) turn({ zoom: s.zoom * b.dataset.z }); else turn({ ...START[O.view], zoom: 1 }); });

    return {
      el, clean, cuts, ready: () => ready,
      // o: { id, view, nodes, state, ans, mode: student | teacher, may, reveal, locked }
      show(o) {
        const news = o.id !== O.id; if (news) { from = ''; mix = o.view === 'clock' && !calm ? 0 : o.view === 'boxes' ? 0 : 1; } O = o; A = o.ans || {}; const w = clean(o.state, o.view); if (drag) { w.yaw = s.yaw; w.pit = s.pit; w.zoom = s.zoom; } s = w; if (news && !hooks.still) { camN = { yaw: s.yaw - (calm ? 0 : 1), pit: s.pit, zoom: s.zoom }; }
        const key = JSON.stringify([o.id, s, A, o.mode, o.may, o.reveal, o.locked]); if (key === first) return; first = key; if (O.view === 'map') mapBuild(); panel(); style();
      }
    };
  };
})();
