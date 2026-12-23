// The TV broadcast: pre-race film (drivers walk out, put helmets on, climb in) and two commentators.
// index.html creates it with SolShow(g), where g gives it the scene, camera and a few helpers.
window.SolShow = g => {
  const { THREE, scene, camera } = g;
  const $ = i => document.getElementById(i);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  /* ================= commentators =================
     Lines were recorded in advance (tools/lines.mjs is the script). Pieces around {me}, {n} and {p}
     are joined with recorded names, the way sports games do it. */
  const CAST = { ray: 'Ray', dani: 'Dani' };
  let now = null, queue = [], quietT = 0, SCRIPT = null, INDEX = null, bus = null, playing = [];
  const lastUsed = {}, packs = {}, clips = {};
  const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
  const getJ = u => fetch(u).then(x => { if (!x.ok) throw Error(u); return x.json(); });
  const ready0 = Promise.all([getJ('vo/lines.json'), getJ('vo/index.json')]).then(([a, b]) => { SCRIPT = a; INDEX = b; }).catch(() => {});
  let warmed = false;
  function warm() { if (warmed) return; warmed = true; ready0.then(() => { if (INDEX) for (const w of ['ray', 'dani']) packs[w] = fetch('vo/' + w + '.bin').then(x => { if (!x.ok) throw Error(x.status); return x.arrayBuffer(); }).catch(() => { delete packs[w]; return null; }); }); }
  // cut the silence off both ends so joined pieces flow
  function edges(b) { const d = b.getChannelData(0), n = d.length, hop = 128; let i = 0, j = n - hop; const loud = k => { for (let q = k; q < k + hop && q < n; q += 4) if (Math.abs(d[q]) > .012) return true; return false; }; while (i < n - hop && !loud(i)) i += hop; while (j > i && !loud(j)) j -= hop; b.from = Math.max(0, i / b.sampleRate - .012); b.to = Math.min(b.duration, (j + hop) / b.sampleRate + .05); return b; }
  function clip(who, kind, text) { // -> promise of AudioBuffer or null
    const id = who + kind + slug(text); if (id in clips) return clips[id];
    const AC = g.audio(); if (!AC || !INDEX) return Promise.resolve(null); let raw;
    if (kind === 'name') { if (!INDEX.names.includes(slug(text))) return Promise.resolve(null); raw = fetch('vo/n/' + who + '/' + slug(text) + '.mp3').then(x => x.ok ? x.arrayBuffer() : null); }
    else { const e = INDEX[who][slug(text)]; if (!e || !packs[who]) return Promise.resolve(null); raw = packs[who].then(b => b && b.slice(e[0], e[0] + e[1])); }
    return clips[id] = raw.then(b => b && new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(b => b && edges(b)).catch(() => { delete clips[id]; return null; });
  }
  const known = n => !!INDEX && INDEX.names.includes(slug(String(n).split(/[\s_\-0-9]+/)[0]));
  const spoken = (who, n, mine) => known(n) ? clip(who, 'name', String(n).split(/[\s_\-0-9]+/)[0]) : clip(who, 'line', mine ? 'number seven' : 'the challenger');
  function caption(l) { const el = $('comm'); if (!l) { el.classList.remove('on'); return; } el.className = 'pn on ' + l.who; $('commWho').textContent = CAST[l.who]; $('commTxt').textContent = l.text; }
  function finishLine() { now = null; quietT = 0; caption(null); }
  function silence() { for (const n of playing) try { n.stop(); } catch (e) {} playing = []; }
  function begin(l) {
    now = l; l.left = 1.2 + l.text.length * .066; caption(l); const AC = g.audio(); if (!AC || g.muted()) return;
    if (!bus) { const hp = AC.createBiquadFilter(), c = AC.createDynamicsCompressor(); hp.type = 'highpass'; hp.frequency.value = 110; c.threshold.value = -20; c.ratio.value = 4; bus = AC.createGain(); bus.gain.value = 1.15; bus.connect(hp); hp.connect(c); c.connect(AC.destination); }
    const parts = l.raw.split(/(\{(?:me|n|p)\})/).map(t => t.trim()).filter(t => /[a-z]/i.test(t)).map(t => t === '{me}' ? spoken(l.who, l.v.me, true) : t === '{n}' ? spoken(l.who, l.v.n) : t === '{p}' ? clip(l.who, 'line', l.v.p) : clip(l.who, 'line', t));
    const asked = performance.now();
    Promise.all(parts).then(B => {
      if (now !== l || g.muted() || B.some(x => !x) || performance.now() - asked > 1500) return;
      let t = AC.currentTime + .03; const t0 = t; for (const x of B) { const n = AC.createBufferSource(); n.buffer = x; n.connect(bus); n.start(t, x.from, x.to - x.from); playing.push(n); t += x.to - x.from; } l.left = t - t0 + .25; l.voiced = true;
    });
  }
  function hush() { queue = []; silence(); finishLine(); }
  // prio: 1 chatter, 2 race events, 3 big moments (interrupts). Stale lines are dropped, not read late.
  function say(key, v = {}, prio = 2, life = 4) {
    if (!g.commentary() || !SCRIPT || !SCRIPT.lines[key]) return;
    if (prio >= 3) { queue = queue.filter(l => l.prio >= 3); if (now && now.prio < 3) { silence(); finishLine(); } }
    if (prio === 1 && (now || queue.length)) return;
    if (queue.length > 2 && prio < 3) return;
    const [who, raw] = pick(key, SCRIPT.lines[key].filter(l => (v.n || !l[1].includes('{n}')) && (v.p || !l[1].includes('{p}')))); v = { ...v, me: g.myName() };
    const cap = t => t[0].toUpperCase() + t.slice(1);
    queue.push({ who, raw, v, text: cap(raw.replace(/\{(me|n|p)\}/g, (_, k) => v[k])), prio, life });
  }
  function pick(key, list) {
    let i; const used = lastUsed[key] = lastUsed[key] || [];
    do i = Math.floor(Math.random() * list.length); while (list.length > 1 && used.includes(i));
    used.push(i); if (used.length > Math.min(3, list.length - 1)) used.shift();
    return list[i];
  }
  function updVoice(dt) {
    if (now) { now.left -= dt; if (now.left <= 0) { playing = []; finishLine(); } }
    else quietT += dt;
    for (const l of queue) l.life -= dt;
    queue = queue.filter(l => l.life > 0);
    if (!now && queue.length && quietT > .15) begin(queue.shift());
  }

  const RIVAL = { Marisol: { bio: 'Late braker. Never gives up a corner.' }, Diego: { bio: 'Smooth, patient and quick in the fast stuff.' }, Kenji: { bio: 'Careful early. Dangerous late.' } };
  const say2 = { crash: 0, air: 0, drift: 0, pos: 0, off: 0, wide: 0, close: 0, fast: 0 };
  let clock = 0, S = null, idleT = 8;
  const ready = (k, gap) => { if (clock < say2[k]) return false; say2[k] = clock + gap; return true; };
  const place = n => (SCRIPT && SCRIPT.places[n]) || 'eleventh place';

  function raceStart() { S = { pos: 0, cand: 0, candT: 0, lead: '', leadC: '', leadT: 0, lap: 0, done: new Set(), t: 0, meDone: false }; for (const k in say2) say2[k] = 0; clock = 0; idleT = 9; }
  function event(k, a) {
    if (!S || S.meDone) return;
    if (k === 'go') say('go', {}, 3);
    else if (k === 'crash' && ready('crash', 7)) { say('crash', {}, 3); if (Math.random() < .5) say('crash2', {}, 2, 6); }
    else if (k === 'flip') say('flip', {}, 3);
    else if (k === 'air' && ready('air', 12)) say('air');
    else if (k === 'drift' && ready('drift', 18)) say('drift');
    else if (k === 'off' && ready('off', 15)) say('off');
    else if (k === 'wide' && ready('wide', 12)) say('wide', { n: a }, 2, 2.5);
  }
  // st: {state, lap, laps, kmh, track, order:[{name, me, prog (metres), done}]}
  function watchRace(dt, st) {
    clock += dt; if (!S || (st.state !== 'run' && st.state !== 'done')) return;
    S.t += dt; const o = st.order, my = o.findIndex(q => q.me) + 1, lead = o[0];
    for (const q of o) if (q.done && !S.done.has(q.name + q.me)) {
      const first = !S.done.size; S.done.add(q.name + q.me);
      if (q.me) {
        S.meDone = true;
        if (first) { say('win', {}, 3, 8); say('win2', {}, 3, 14); }
        else { say('fin', { p: place(my) }, 3, 8); say(my === 2 ? 'fin2' : 'fin3', {}, 3, 14); }
      } else if (first && !S.meDone) say('rwin', { n: q.name }, 3, 6);
    }
    if (st.state === 'done' || S.meDone) return;
    if (st.lap > S.lap) { if (S.lap && st.lap === st.laps) { say(lead.me ? 'final1' : 'final', { n: lead.name }, 3); say(my === 1 ? 'final1b' : 'finalb', {}, 2, 9); } S.lap = st.lap; }
    // position changes must hold for a moment before they are called
    if (S.t > 5) {
      // someone joining or leaving changes the places without an overtake
      if (S.size !== o.length) { S.size = o.length; S.pos = S.cand = my; S.candT = 0; }
      if (my !== S.cand) { S.cand = my; S.candT = 0; } else S.candT += dt;
      if (!S.pos) S.pos = my;
      if (S.candT > .9 && my !== S.pos && (my < S.pos ? o[my] : o[my - 2])) {
        const up = my < S.pos, beat = up ? o[my] : o[my - 2]; S.pos = my; S.lead = lead.name + lead.me;
        if (ready('pos', 4)) {
          if (up && my === 1) say('p1', {}, 3); else say(up ? 'up' : 'down', { n: beat.name, p: place(my) });
          idleT = 8; return;
        }
      }
      const L = lead.name + lead.me; if (L !== S.leadC) { S.leadC = L; S.leadT = 0; } else S.leadT += dt;
      if (!S.lead) S.lead = L; else if (S.leadT > 1.2 && L !== S.lead) { S.lead = L; if (!lead.me) say('lead', { n: lead.name }); }
      if (st.kmh > 325 && ready('fast', 40)) say('fast', {}, 1);
      const ahead = o[my - 2], gap = ahead ? ahead.prog - o[my - 1].prog : 999;
      if (gap < 14 && !ahead.done && ready('close', 16)) say('close', { n: ahead.name });
    }
    idleT -= dt; if (now || queue.length) idleT = Math.max(idleT, 4);
    if (idleT <= 0) {
      idleT = 9 + Math.random() * 7; const rivals = o.filter(q => !q.me && RIVAL[q.name]), some = ['chat_' + st.track, ...rivals.map(q => 'chat_' + q.name)];
      if (my === 1 && o[1]) some.push(o[0].prog - o[1].prog > 60 ? 'chat_ahead' : 'chat_led'); else some.push('chat_behind', 'chat_behind');
      say(pick('idle', some), { n: lead.name }, 1);
    }
  }

  /* ================= drivers ================= */
  const G = {}, geo = (k, f) => G[k] || (G[k] = f());
  const limb = (a, b, l) => geo('l' + a + b + l, () => new THREE.CylinderGeometry(a, b, l, 12).translate(0, -l / 2, 0));
  const ball = r => geo('b' + r, () => new THREE.SphereGeometry(r, 16, 12));
  const box = (x, y, z) => geo('x' + x + y + z, () => new THREE.BoxGeometry(x, y, z));
  const SKIN = ['#f0c4a0', '#d9a47a', '#b97d52', '#8d5a3a', '#5f3b27'], HAIR = ['#1d1512', '#2e1c12', '#55351c', '#c79a55', '#15110f'];
  const LOOK = { Marisol: { skin: 1, hair: 0, style: 'pony' }, Diego: { skin: 2, hair: 0, style: 'short', beard: true }, Kenji: { skin: 0, hair: 0, style: 'spiky' } };
  const hash = t => { let h = 7; for (const c of String(t)) h = h * 31 + c.charCodeAt(0) >>> 0; return h; };
  function makeDriver(e) {
    const h = hash(e.name + e.num), L = LOOK[e.rival ? e.name : ''] || { skin: h % 5, hair: h % 5 > 2 ? (h >> 4) % 2 : (h >> 4) % 4, style: ['short', 'pony', 'spiky'][(h >> 7) % 3], beard: (h >> 9) % 4 === 0 };
    const mats = [], M = (c, r = .75, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o)); mats.push(m); return m; };
    const suit = M(e.color, .7), trim = M('#f4f1ec', .7), dark = M('#17161b', .6), skin = M(SKIN[L.skin], .6), hair = M(HAIR[L.hair], .9), eyeW = M('#ffffff', .3), helm = M(e.helm, .25, { metalness: .2 }), visor = M('#0b0e14', .08, { metalness: .8 });
    const root = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
    const add = (p, ge, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    root.add(hips); hips.position.y = .93; hips.add(torso);
    add(hips, ball(.155), suit).scale.set(1.08, .8, .78);
    const T = add(torso, geo('torso', () => new THREE.LatheGeometry([[0, -.02], [.14, -.02], [.15, .08], [.148, .18], [.172, .32], [.186, .42], [.172, .49], [.11, .545], [.06, .57], [0, .58]].map(p => new THREE.Vector2(...p)), 20)), suit); T.scale.set(1.1, 1, .68);
    add(torso, geo('belt', () => new THREE.CylinderGeometry(.153, .15, .045, 20)), dark, 0, .06, 0).scale.set(1.12, 1, .72);
    add(torso, geo('yoke', () => new THREE.TorusGeometry(.085, .022, 8, 20).rotateX(Math.PI / 2)), trim, 0, .545, 0);
    add(torso, box(.012, .4, .012), dark, 0, .29, .121).rotation.x = -.06;
    for (const [x, y, w, m] of [[.08, .4, .085, trim], [-.08, .4, .07, dark], [.075, .335, .06, dark]]) add(torso, box(w, .035, .01), m, x, y, .124);
    // number on the back
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.font = 'bold 50px Anton, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e.num, 32, 35);
    const nt = new THREE.CanvasTexture(cv), nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true }); mats.push(nm); const back = new THREE.Mesh(geo('back', () => new THREE.PlaneGeometry(.2, .2).rotateY(Math.PI)), nm); back.position.set(0, .34, -.13); torso.add(back);
    // head
    torso.add(head); head.position.y = .57; add(head, limb(.05, .055, .1), skin, 0, .08, 0);
    const face = add(head, ball(.108), skin, 0, .185, 0); face.scale.set(.9, 1.15, 1);
    add(head, ball(.03), skin, 0, .175, .108).scale.set(.6, .9, .8);
    for (const s of [-1, 1]) { add(head, ball(.017), eyeW, s * .038, .203, .086).scale.set(1.05, .62, .75); add(head, ball(.009), dark, s * .038, .203, .0955).scale.set(1, 1, .6); add(head, box(.034, .007, .01), hair, s * .038, .226, .097); add(head, ball(.024), skin, s * .098, .185, 0).scale.set(.5, 1, .8); }
    add(head, box(.042, .008, .01), M('#9c4f45'), 0, .132, .098);
    const hg = new THREE.Group(); head.add(hg);
    add(hg, geo('cap', () => new THREE.SphereGeometry(.117, 18, 12, 0, Math.PI * 2, 0, Math.PI * .5)), hair, 0, .2, -.012).scale.set(.94, 1.12, 1.02);
    add(hg, ball(.105), hair, 0, .19, -.03).scale.set(.95, 1.05, .9);
    if (L.style === 'pony') { const p = add(hg, limb(.035, .012, .26), hair, 0, .23, -.115); p.rotation.x = .3; add(hg, ball(.034), hair, 0, .235, -.12); }
    if (L.style === 'spiky') for (let i = 0; i < 9; i++) { const c = add(hg, geo('spk', () => new THREE.ConeGeometry(.026, .075, 6)), hair, ((i % 3) - 1) * .05, .325 - Math.abs((i % 3) - 1) * .02, (Math.floor(i / 3) - 1) * .055 + .015); c.rotation.x = .4; }
    if (L.beard) add(head, geo('beard', () => new THREE.SphereGeometry(.105, 16, 8, 0, Math.PI * 2, Math.PI * .72, Math.PI * .28)), hair, 0, .183, .003).scale.set(.93, 1.17, 1.02);
    // limbs
    const J = {};
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const leg = J['h' + n] = new THREE.Group(); leg.position.set(s * .088, -.02, 0); hips.add(leg); add(leg, limb(.092, .066, .44), suit); add(leg, ball(.09), suit); add(leg, box(.012, .4, .05), trim, s * .08, -.22, 0).rotation.z = s * -.055;
      const kn = J['k' + n] = new THREE.Group(); kn.position.y = -.44; leg.add(kn); add(kn, ball(.066), suit); add(kn, limb(.064, .046, .3), suit); add(kn, limb(.056, .05, .17), dark, 0, -.27, 0);
      const ft = J['f' + n] = new THREE.Group(); ft.position.y = -.42; kn.add(ft); add(ft, box(.085, .06, .24), dark, 0, -.015, .055); add(ft, box(.09, .018, .25), trim, 0, -.042, .055);
      const arm = J['a' + n] = new THREE.Group(); arm.position.set(s * .205, .475, 0); torso.add(arm); add(arm, ball(.066), trim); add(arm, limb(.058, .046, .28), suit);
      const el = J['e' + n] = new THREE.Group(); el.position.y = -.28; arm.add(el); add(el, ball(.046), suit); add(el, limb(.045, .034, .22), suit); add(el, ball(.045), dark, 0, -.265, .005).scale.set(.75, 1.25, .95); add(el, limb(.04, .038, .05), dark, 0, -.2, 0); add(el, ball(.018), dark, -s * .02, -.25, .035);
    }
    const hm = new THREE.Group(); torso.add(hm); const shellM = new THREE.MeshPhysicalMaterial({ color: e.helm, roughness: .28, metalness: .05, clearcoat: 1, clearcoatRoughness: .06, envMap: g.env && g.env(), envMapIntensity: .55 }), glassM = new THREE.MeshPhysicalMaterial({ color: '#0a0c12', roughness: .05, metalness: .6, clearcoat: 1, envMap: g.env && g.env(), envMapIntensity: 1.3 }); mats.push(shellM, glassM);
    add(hm, geo('shell', () => { const o = new THREE.SphereGeometry(1, 48, 36), p = o.attributes.position; for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const front = Math.max(0, Z), low = clamp(-Y - .1, 0, 1); X *= 1 - .12 * low; Z += front * low * .28 - Math.max(0, -Z) * low * .12; if (Y < -.82) Y = -.82 - (Y + .82) * .3; Y -= front * low * .06; const ey = (Y - .06) / .3, inside = Math.abs(ey) < 1 && Z > .28 ? clamp((1 - Math.abs(ey)) * 5, 0, 1) * clamp((Z - .28) * 6, 0, 1) : 0; const sh = 1 - .055 * inside; p.setXYZ(i, X * .139 * sh, Y * .162 * sh, Z * .158 * sh); } o.computeVertexNormals(); return o; }), shellM);
    add(hm, geo('glass', () => { const o = new THREE.SphereGeometry(1, 40, 10, Math.PI * .1, Math.PI * .8, Math.PI * .385, Math.PI * .195), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i), low = clamp(-Y - .1, 0, 1), Z = p.getZ(i); p.setXYZ(i, p.getX(i) * .1385 * (1 - .12 * low), Y * .162, (Z + Math.max(0, Z) * low * .28) * .158); } o.computeVertexNormals(); return o; }), glassM);
    for (const s of [-1, 1]) { add(hm, geo('hinge', () => new THREE.CylinderGeometry(.021, .021, .012, 18).rotateZ(Math.PI / 2)), dark, s * .136, .012, .03); add(hm, box(.03, .008, .012), dark, s * .036, -.1, .166); }
    const sock = add(hm, geo('sock', () => new THREE.CylinderGeometry(.062, .085, .16, 18)), dark, 0, -.165, -.015); sock.visible = false;
    return { root, hips, torso, head, sock, hair: hg, J, hm, e, dispose() { if (this.real) this.real.dispose(); if (root.parent) root.parent.remove(root); nt.dispose(); mats.forEach(m => m.dispose()); } };
  }
  // pose: thighs, knees, arms, elbows (L,R each), lean, head pitch, arms out (L,R); angles bend the natural way when positive
  const STAND = [0, 0, .03, .03, .05, .05, .15, .15, 0, 0, .1, .1];
  function pose(d, p) {
    const J = d.J; J.hL.rotation.x = -p[0]; J.hR.rotation.x = -p[1]; J.kL.rotation.x = p[2]; J.kR.rotation.x = p[3];
    J.fL.rotation.x = clamp(p[0] - p[2], -.5, .6); J.fR.rotation.x = clamp(p[1] - p[3], -.5, .6);
    J.aL.rotation.set(-p[4], 0, p[10]); J.aR.rotation.set(-p[5], 0, -p[11]); J.eL.rotation.x = -p[6]; J.eR.rotation.x = -p[7];
    d.torso.rotation.x = p[8]; d.head.rotation.x = p[9];
  }
  const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const PEOPLE = g.people, CASTING = { Marisol: 'marisol', Diego: 'diego', Kenji: 'kenji' };
  const lookOf = e => e.rival ? CASTING[e.name] : e.look;
  function dress(d) { // swap the plain rig for the real person once it has loaded
    const id = lookOf(d.e); if (d.real || !PEOPLE || !PEOPLE.has(id)) return; const p = d.real = PEOPLE.make(id, d.e.color, String(d.e.num)); if (!p) return;
    d.root.traverse(o => { if (o.isMesh) { let q = o, h = false; while (q && q !== d.root) { if (q === d.hm) h = true; q = q.parent; } o.visible = h; } }); d.root.add(p.root); d.hy = p.hy + (p.sex === 'f' ? .098 : .105);
  }
  const hq_ = new THREE.Quaternion(), hv_ = new THREE.Vector3();
  function settle(d) { // after posing the rig each frame
    if (!d.real) return; const p = d.real, u = d.helmU || 0; p.follow(d, u > .02 && u < .98 ? .5 : .28); for (const m of p.head) m.visible = u < .97; d.sock.visible = u >= .9;
    if (u > .9) { d.torso.getWorldQuaternion(hq_).invert(); const k = ease((u - .9) / .1); d.root.localToWorld(hv_.copy(p.root.worldToLocal(p.headPos.clone())).add(new THREE.Vector3(0, p.sex === 'f' ? .098 : .105, .022).applyQuaternion(p.headQ))); d.torso.worldToLocal(hv_); d.hm.position.lerp(hv_, k); const rq = d.root.getWorldQuaternion(new THREE.Quaternion()).multiply(p.headQ).premultiply(hq_); d.hm.quaternion.slerp(rq, k); }
  }
  function helmet(d, u) { // 0 = carried under the arm, 1 = on the head
    const a = ease(u / .4), k = ease((u - .4) / .6), arc = Math.sin(k * Math.PI);
    d.hm.position.set(mix(-.3, 0, a), mix(mix(.16, .27, a), d.hy || .765, k) + arc * .12, mix(mix(.07, .36, a), .005, k) + arc * .06); d.hm.rotation.set(mix(-.3, 0, a) - arc * .3, mix(.5, 0, a), 0); d.hair.visible = k < .75; d.helmU = u;
  }
  const CHEST = [0, 0, .03, .03, .6, .6, 1, 1, .05, .3, -.04, -.04], RAISE = [0, 0, .03, .03, 2, 2, 1.9, 1.9, -.04, .1, .04, .04];
  const HOLD = [0, 0, .03, .03, .05, -.12, .15, 1.35, 0, 0, .1, .42];
  function walk(d, ph) { // relaxed walk with the helmet under the right arm
    const s = Math.sin(ph), c = Math.cos(ph); helmet(d, 0);
    pose(d, [s * .46, -s * .46, .12 + Math.max(0, c) * .85, .12 + Math.max(0, -c) * .85, -s * .42, HOLD[5] + s * .04, .32 + Math.max(0, -s) * .25, HOLD[7], .03, 0, .1, HOLD[11]]);
    d.hips.position.y = .905 + Math.abs(c) * .022; d.torso.rotation.y = s * .07; d.hips.rotation.z = c * .025; d.hips.position.x = -c * .012;
  }
  // climbing in from the +x side of the car: [time, x, y, z, yaw, pose]
  const P = Math.PI, CLIMB = [
    [0, 1.3, 0, .1, -P / 2, STAND],
    [.5, 1.24, .02, .1, -P / 2, [0, 1.45, .1, 1.5, .5, 1.1, .3, .4, .22, .1, .2, .15]],
    [1.0, .95, .33, .1, -P / 2, [-.25, .95, .5, .95, .9, 1.15, .3, .5, .35, 0, .3, .2]],
    [1.4, .6, .6, .1, -P / 2, [.1, .1, .15, .15, .6, .9, .4, .5, .2, .1, .4, .3]],
    [1.85, .42, .62, .1, -P / 2.4, [.05, 1.6, .15, 1.35, .7, .9, .4, .4, .15, .2, .7, .5]],
    [2.3, .02, .22, .04, -.25, [.15, .3, .2, .4, .35, .35, .3, .3, .12, .25, .55, .55]],
    [2.65, 0, -.22, .1, 0, [.85, .85, .7, .7, -.1, -.1, .5, .5, .08, .1, .55, .55]],
    [3.1, 0, -.72, .24, 0, [1.42, 1.42, .3, .3, .7, .7, .6, .6, -.32, .28, .08, .08]]];
  function climb(d, t, side) {
    helmet(d, 1); d.hips.position.set(0, .93, 0); d.hips.rotation.z = 0; d.torso.rotation.y = 0;
    let i = 0; while (i < CLIMB.length - 2 && t > CLIMB[i + 1][0]) i++;
    const a = CLIMB[i], b = CLIMB[i + 1], k = ease((t - a[0]) / (b[0] - a[0]));
    d.root.position.set(mix(a[1], b[1], k) * side, mix(a[2], b[2], k), mix(a[3], b[3], k)); d.root.rotation.set(0, mix(a[4], b[4], k) * side, 0);
    pose(d, blend(a[5], b[5], k)); const seated = t >= 3.05; d.root.visible = !seated; seat(d.e, seated);
  }
  const seat = (e, on) => { for (const o of e.c.crew) o.visible = on; };

  /* ================= pre-race film ================= */
  const A = 4.6, Bt = 4.6, Ct = 6.2, D1 = 1.35, Et = 2.1;
  const fill = new THREE.DirectionalLight(0xfff1e2, 0); scene.add(fill, fill.target);
  let film = null, crowdGain = null, crowdSrc = null;
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const filmLength = n => A + Bt + Ct + Math.min(3, n - 1) * D1 + Et;
  const card = (cls, small, big, sub) => { const el = $('icard'); el.className = cls; $('icSmall').textContent = small; $('icBig').textContent = big; $('icSub').textContent = sub; void el.offsetWidth; el.classList.add('on'); };
  // entries: {name, num, color, helm, tier, level, me, rival, c, side}; time() is optional and gives film time from the shared race clock
  function start(entries, info, time, onEnd) {
    stop(); const me = entries.find(e => e.me), others = entries.filter(e => !e.me);
    film = { t: 0, me, others, feat: others.slice(0, 3), info, time, onEnd, shot: '', drivers: new Map(), len: filmLength(entries.length), said: 0 };
    for (const e of entries) { const d = makeDriver(e); d.root.visible = false; film.drivers.set(e, d); seat(e, false); dress(d); if (!d.real && PEOPLE) PEOPLE.load(lookOf(e)).then(() => { if (film && film.drivers.get(e) === d) dress(d); }).catch(() => {}); }
    film.script = [[.4, 'hello_' + info.track], [A + .9, 'fav'], [A + Bt + .8, 'meet'], [film.len - Et - .9, 'last']];
    document.body.classList.add('intro'); crowd(.05);
  }
  function stop() {
    if (!film) return; const f = film; film = null;
    for (const [e, d] of f.drivers) { seat(e, true); d.dispose(); }
    document.body.classList.remove('intro'); $('icard').className = ''; api.rev = 0; fill.intensity = 0; crowd(0);
  }
  function aim(p, l, fov) { camera.position.copy(p); const gy = g.ground(p.x, p.z) + .3; if (camera.position.y < gy) camera.position.y = gy; camera.lookAt(l); fill.position.copy(camera.position); fill.position.y += 1.5; fill.target.position.copy(l); fill.intensity = fill.gain || .5; fill.gain = 0; if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); } }
  // narrow (upright) screens need a wider lens to keep the same subject in frame
  const lens = f => { const a = camera.aspect; return a < 1.2 ? Math.min(80, 2 * Math.atan(Math.tan(f * P / 360) * 1.2 / a) * 180 / P) : f; };
  const local = (e, x, y, z, out) => e.c.g.localToWorld(out.set(x, y, z));
  const yawOf = e => { const q = new THREE.Vector3(0, 0, 1).applyQuaternion(e.c.g.quaternion); return Math.atan2(q.x, q.z); };
  // a point beside the car measured from the ground there, ignoring the car's own tilt on a hill
  const flat = (e, x, y, z, out) => { const a = yawOf(e), p = e.c.g.position; out.set(p.x + x * Math.cos(a) + z * Math.sin(a), 0, p.z - x * Math.sin(a) + z * Math.cos(a)); out.y = g.ground(out.x, out.z) + y; return out; };
  const UPY = new THREE.Vector3(0, 1, 0), a_ = new THREE.Vector3(), b_ = new THREE.Vector3(), turnQ = new THREE.Quaternion();
  // the rig is posed in car space; stand it upright on the road, then let it join the car's tilt as it climbs in (t = climb time)
  function plant(d, e, t) { const p = d.root.position, ry = d.root.rotation.y; flat(e, p.x, p.y, p.z, a_); local(e, p.x, p.y, p.z, b_); p.copy(a_.lerp(b_, ease(t / 1))); turnQ.setFromAxisAngle(UPY, ry); const q = new THREE.Quaternion().setFromAxisAngle(UPY, yawOf(e) + ry); d.root.quaternion.copy(q.slerp(e.c.g.quaternion.clone().multiply(turnQ), ease((t - 1.5) / .9))); }
  function put(d, parent) { if (d.root.parent !== parent) parent.add(d.root); }
  function updFilm(dt) {
    const f = film; f.t = f.time ? Math.max(f.t, f.time()) : f.t + dt; const t = f.t;
    while (f.said < f.script.length && t >= f.script[f.said][0]) { const l = f.script[f.said++]; if (t - l[0] < 2.5) say(l[1], {}, 2, 5); }
    if (t >= f.len) { const cb = f.onEnd; stop(); cb(); return; }
    const inShot = (n, fn) => { if (f.shot !== n && !(n === 'walk' && f.shot === 'faces')) { f.shot = n; for (const d of f.drivers.values()) d.root.visible = false; $('icut').classList.remove('go'); void $('icut').offsetWidth; $('icut').classList.add('go'); fn(); } };
    let s = t;
    if (s < A) { // aerial sweep down to the grid
      inShot('air', () => card('title', 'Sol Festival presents', f.info.name + ' Grand Prix', f.info.sub));
      const k = ease(s / A), p = g.road(mix(62, 5, k), mix(30, 7, k)), l = g.road(mix(-5, -20, k), 0);
      aim(v.set(p.x, p.y + mix(44, 6, k), p.z), w.set(l.x, l.y + 1.5, l.z), lens(50)); return;
    }
    s -= A;
    if (s < Bt) { // the walk
      inShot('walk', () => card('lower', 'Starting lineup', [f.me, ...f.others].slice(0, 5).map(e => e.name).join(' · '), 'The drivers head to their cars'));
      const all = [f.me, ...f.others], row = Math.min(5, all.length);
      all.forEach((e, i) => { const d = f.drivers.get(e), r = Math.floor(i / row), n = Math.min(row, all.length - r * row), j = i % row, o = (Math.ceil(j / 2) * (j % 2 ? 1 : -1)) * 1.02 + (n % 2 ? 0 : -.5), q = g.road(-12.5 + s * .95 - r * 1.8 - Math.abs(o) * .35, o);
        put(d, scene); d.root.visible = true; d.root.position.set(q.x, g.ground(q.x, q.z), q.z); d.root.rotation.set(0, q.yaw, 0); walk(d, s * 4.1 + i * 1.9); d.head.rotation.y = Math.sin(s * .9 + i * 2) * .3; settle(d); });
      if (s > 2.3) { const k = (s - 2.3) / (Bt - 2.3), half = (row - 1) * .52, o = mix(-half, half, ease(k)), near = -12.5 + s * .95, c = g.road(near + 2.5, o * .8 + .35), l = g.road(near, o); fill.gain = .75; if (f.shot !== 'faces') { f.shot = 'faces'; $('icut').classList.remove('go'); void $('icut').offsetWidth; $('icut').classList.add('go'); } aim(v.set(c.x, c.y + 1.62, c.z), w.set(l.x, l.y + 1.56, l.z), lens(23)); return; }
      const c = g.road(-5.6 + s * .55, mix(-1.3, 1.1, s / Bt)), l = g.road(-12.2 + s * .95, 0);
      aim(v.set(c.x, c.y + mix(.75, 1.25, s / Bt), c.z), w.set(l.x, l.y + 1.12, l.z), lens(36)); return;
    }
    s -= Bt;
    if (s < Ct) { // your driver: helmet on, then in
      const e = f.me, d = f.drivers.get(e), sd = e.side, full = s; s = Math.max(0, s - .9);
      inShot('me', () => card('lower me', 'Car ' + e.num, e.name, `Level ${e.level} · ${e.tier}`));
      put(d, scene); d.root.visible = true; const on = 1.75;
      if (s < on) {
        const u = clamp((s - .1) / 1.15, 0, 1), turn = ease((s - 1.35) / .4);
        d.hips.position.set(0, .93, 0); d.hips.rotation.z = 0; d.torso.rotation.y = 0; d.head.rotation.y = 0;
        d.root.position.set(mix(1.5, 1.3, turn) * sd, 0, mix(.5, .1, turn)); d.root.rotation.set(0, mix(.45, -P / 2, turn) * sd, 0); helmet(d, u);
        pose(d, s > 1.25 ? blend(RAISE, STAND, ease((s - 1.25) / .4)) : u < .4 ? blend(HOLD, CHEST, ease(u / .4)) : blend(CHEST, RAISE, ease((u - .4) / .6)));
      } else climb(d, s - on, sd);
      plant(d, e, s - on); settle(d);
      if (full < 1.05) { const y = 1.5 + (d.real ? d.hy - .765 : 0); flat(e, (1.5 + .75) * sd, y + .1, 1.75 - full * .12, v); flat(e, 1.5 * sd, y + .06, .5, w); fill.gain = .7; aim(v, w, lens(24)); return; }
      const k = ease((s - 1.3) / 2.2), z = ease(s / Ct);
      flat(e, mix(2.5, 3.5, k) * sd, mix(1.6, 1.75, k), mix(2.6, 3.3 - z * .7, k), v); const sit = ease((s - on - 1.9) / 1), hi = mix(1.42, 1.12, k) - sit * .3; flat(e, mix(1.45, .45, k) * sd, hi, mix(.4, .1, k), w).lerp(local(e, mix(1.45, .45, k) * sd, hi, mix(.4, .1, k), a_), k); aim(v, w, lens(mix(30, 52, k) - sit * 12)); return;
    }
    s -= Ct; const n = f.feat.length;
    if (s < n * D1) { // quick cuts of the others dropping in
      const i = Math.floor(s / D1), e = f.feat[i], u = s - i * D1, d = f.drivers.get(e), sd = e.side;
      inShot('o' + i, () => { card('lower', 'Car ' + e.num, e.name, e.rival && RIVAL[e.name] ? RIVAL[e.name].bio : e.tier); d.head.rotation.y = 0; });
      f.feat.slice(0, i).forEach(q => seat(q, true)); put(d, scene); climb(d, 1.3 + u * 1.45, sd); plant(d, e, 1.3 + u * 1.45); settle(d);
      const q = i % 2 ? [3.3, 1.9, 2.6] : [2.7, .8, 3.7]; flat(e, (q[0] - u * .25) * sd, q[1], q[2] - u * .25, v); local(e, .2 * sd, 1.2 - ease(u) * .2, .1, w); aim(v, w, lens(52)); return;
    }
    s -= n * D1; // engines
    inShot('rev', () => { card('lower me', 'Car ' + f.me.num, 'Engines on', f.info.name); for (const e of f.drivers.keys()) seat(e, true); });
    const k = s / Et, r = Math.max(0, Math.sin(s * 5.2)); api.rev = r; const j = r * .012;
    local(f.me, mix(1.5, .75, k) * f.me.side + (Math.random() - .5) * j, mix(.42, .8, k) + (Math.random() - .5) * j, mix(4.8, 3.5, k), v); local(f.me, 0, .68, .2, w); aim(v, w, lens(38));
  }
  function crowd(level) { // soft roar made from filtered noise
    const AC = g.audio(); if (!AC) return;
    if (!crowdGain) { const b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), a = b.getChannelData(0); let y = 0; for (let i = 0; i < a.length; i++) { y = y * .9 + (Math.random() * 2 - 1) * .1; a[i] = y * 2.6 * (.75 + .25 * Math.sin(i / a.length * P * 6)); } crowdSrc = AC.createBufferSource(); crowdSrc.buffer = b; crowdSrc.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 850; bp.Q.value = .6; crowdGain = AC.createGain(); crowdGain.gain.value = 0; crowdSrc.connect(bp); bp.connect(crowdGain); crowdGain.connect(AC.destination); crowdSrc.start(); }
    crowdGain.gain.setTargetAtTime(g.muted() ? 0 : level * 4, AC.currentTime, .5);
  }
  function cheer() { crowd(.09); setTimeout(() => { if (!film) crowd(0); }, 4500); }

  const api = {
    rev: 0, get active() { return !!film; }, get talking() { return !!now && !g.muted(); }, get film() { return film; }, get line() { return now; },
    ready: ready0, clip, start, stop, updFilm, filmLength, warm, say, hush, event, raceStart, watchRace, updVoice, cheer, crowd,
  };
  return api;
};
