// Realistic drivers. Loads the baked characters (made from Microsoft Rocketbox, MIT licence) and
// makes them follow the simple joint rig that show.js animates.
window.SolPeople = (THREE, renderer) => {
  const INFO = { marisol: 1, ana: 1, diego: 1, kenji: 1, james: 0, cole: 1 }; // 1 = has a separate hair layer
  let dataP = null, data = null, bin = null;
  const looks = {}, texP = {}, geos = {}, suits = {};
  const TY = { p: Float32Array, u: Float32Array, n: Int8Array, j: Uint8Array, w: Uint8Array, i: Uint16Array };
  const loadData = () => dataP || (dataP = fetch('people/people.bin').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => {
    const n = new DataView(b).getUint32(0, true); data = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); bin = b; data.base = 4 + n;
    for (const k in data.bodies) { const B = data.bodies[k]; B.rest = B.bones.map(q => new THREE.Matrix4().fromArray(q.m)); B.inv = B.rest.map(m => m.clone().invert()); B.q0 = B.rest.map(m => new THREE.Quaternion().setFromRotationMatrix(m)); B.p0 = B.rest.map(m => new THREE.Vector3().setFromMatrixPosition(m)); B.at = {}; B.bones.forEach((q, i) => B.at[q.name] = i); }
  }).catch(e => { dataP = null; throw e; }));
  const img = u => texP[u] || (texP[u] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete texP[u]; no(Error(u)); }; i.src = 'people/' + u; }));
  const tex = i => { const t = new THREE.Texture(i); t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const up = t => { try { renderer.initTexture(t); } catch (e) {} return t; };
  function geo(id, part, d) {
    if (geos[id + part]) return geos[id + part];
    const g = new THREE.BufferGeometry(), a = k => new TY[k](bin, data.base + d[k][0], d[k][1]);
    g.setAttribute('position', new THREE.BufferAttribute(a('p'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a('n'), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(a('u'), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(a('j'), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(a('w'), 4, true)); g.setIndex(new THREE.BufferAttribute(a('i'), 1)); g.userData.keep = true;
    return geos[id + part] = g;
  }
  async function load(id) {
    if (looks[id]) return looks[id];
    await loadData(); const s = data.heads[id].sex, f = [id + '.jpg', id + '_n.jpg', `suit_${s}.jpg`, `suit_${s}_mask.png`, `suit_${s}_n.jpg`]; if (INFO[id]) f.push(id + '_hair.webp');
    const I = await Promise.all(f.map(img)); suits[s] = suits[s] || { base: I[2], mask: I[3], n: up(tex(I[4])), cache: {} };
    return looks[id] = looks[id] || { sex: s, face: up(tex(I[0])), faceN: up(tex(I[1])), hair: I[5] ? up(tex(I[5])) : null };
  }
  // race suit in the car's colour, with number and sponsor patches
  function suitTex(s, color, num) {
    const S = suits[s], key = color + num; if (S.cache[key]) return S.cache[key];
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; return c; }, c = mk(), t = mk(), x = c.getContext('2d'), y = t.getContext('2d');
    y.fillStyle = color; y.fillRect(0, 0, 1024, 1024); y.globalCompositeOperation = 'destination-in'; y.drawImage(S.mask, 0, 0, 1024, 1024);
    x.drawImage(S.base, 0, 0, 1024, 1024); x.globalCompositeOperation = 'multiply'; x.drawImage(t, 0, 0); x.globalCompositeOperation = 'source-over';
    const patch = (px, py, w, h, txt, bg, fg, rot, size) => { x.save(); x.translate(px, py); x.rotate(rot); x.fillStyle = bg; x.fillRect(-w / 2, -h / 2, w, h); x.fillStyle = fg; x.font = `${size}px Anton, Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 0, 2); x.restore(); };
    patch(588, 526, 62, 26, 'SOL', '#ffffff', '#ff2e88', 0, 21); patch(436, 526, 62, 26, 'LAGOON', '#19c3b3', '#10242a', 0, 15); patch(870, 556, 44, 44, num, '#ffffff', '#15151a', 0, 30);
    x.save(); x.translate(512, 268); x.rotate(Math.PI); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '92px Anton, Impact, sans-serif'; x.fillText(num, 0, -6); x.font = '22px Anton, Impact, sans-serif'; x.fillText('SOL FESTIVAL', 0, -66); x.restore();
    const T = tex(c); return S.cache[key] = up(T);
  }
  const Y = new THREE.Vector3(0, -1, 0), I3 = new THREE.Vector3(1, 1, 1);
  function make(id, color, num) {
    const L = looks[id]; if (!L) return null; const B = data.bodies[L.sex], H = data.heads[id], root = new THREE.Group(), mats = [];
    const bones = B.bones.map(() => new THREE.Bone()); B.bones.forEach((q, i) => { const m = q.parent < 0 ? B.rest[i].clone() : B.inv[q.parent].clone().multiply(B.rest[i]); m.decompose(bones[i].position, bones[i].quaternion, bones[i].scale); if (q.parent < 0) root.add(bones[i]); else bones[q.parent].add(bones[i]); });
    const rest = bones.map(b => b.quaternion.clone()), skel = new THREE.Skeleton(bones, B.inv);
    const mesh = (g, m) => { mats.push(m); m.skinning = true; const o = new THREE.SkinnedMesh(g, m); o.bind(skel, new THREE.Matrix4()); o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; root.add(o); return o; };
    const suit = suits[L.sex]; mesh(geo(L.sex, 'body', B.body), new THREE.MeshStandardMaterial({ map: suitTex(L.sex, color, num), normalMap: suit.n, normalScale: new THREE.Vector2(.9, .9), roughness: .78 }));
    const head = [mesh(geo(id, 'head', H.head), new THREE.MeshStandardMaterial({ map: L.face, color: 0xe2ddd8, normalMap: L.faceN, normalScale: new THREE.Vector2(.7, .7), roughness: .62 }))];
    if (H.opacity && L.hair) head.push(mesh(geo(id, 'hair', H.opacity), new THREE.MeshStandardMaterial({ map: L.hair, transparent: true, alphaTest: .12, side: THREE.DoubleSide, roughness: .7 })));
    // straighten each limb's rest direction to "hanging down", which is how the rig measures its angles
    const at = B.at, fix = (a, b) => new THREE.Quaternion().setFromUnitVectors(B.p0[at[b]].clone().sub(B.p0[at[a]]).normalize(), Y).multiply(B.q0[at[a]]);
    const F = {}; for (const s of ['L', 'R']) { F['a' + s] = [at[s + ' UpperArm'], fix(s + ' UpperArm', s + ' Forearm')]; F['e' + s] = [at[s + ' Forearm'], fix(s + ' Forearm', s + ' Hand')]; F['h' + s] = [at[s + ' Thigh'], fix(s + ' Thigh', s + ' Calf')]; F['k' + s] = [at[s + ' Calf'], fix(s + ' Calf', s + ' Foot')]; F['f' + s] = [at[s + ' Foot'], B.q0[at[s + ' Foot']].clone()]; }
    const fingers = bones.map((_, i) => i).filter(i => /Finger[1-4]/.test(B.bones[i].name));
    const W = bones.map(() => new THREE.Quaternion()), rq = new THREE.Quaternion(), q = new THREE.Quaternion(), hq = new THREE.Quaternion(), tq = new THREE.Quaternion(), nq = new THREE.Quaternion(), v = new THREE.Vector3(), hipY = B.p0[at.Pelvis].y, curlQ = new THREE.Quaternion();
    const headPos = new THREE.Vector3(), headQ = new THREE.Quaternion();
    // d is the rig: {root, hips, torso, head, J}; everything is measured relative to d.root
    function follow(d, curl) {
      d.root.updateMatrixWorld(true); d.root.getWorldQuaternion(rq).invert(); const rel = (o, out) => o.getWorldQuaternion(out).premultiply(rq);
      rel(d.hips, hq); rel(d.torso, tq); rel(d.head, nq); const T = {}; const set = (n, l, base) => { T[at[n]] = l.clone().multiply(base || B.q0[at[n]]); };
      set('Pelvis', hq); set('Spine', q.copy(hq).slerp(tq, .34)); set('Spine1', q.copy(hq).slerp(tq, .67)); set('Spine2', tq); set('Neck', q.copy(tq).slerp(nq, .4)); set('Head', nq);
      for (const k in F) { rel(d.J[k], q); T[F[k][0]] = q.clone().multiply(F[k][1]); }
      const root0 = bones[0]; root0.quaternion.copy(hq).multiply(B.q0[0]); W[0].copy(root0.quaternion);
      root0.position.set(d.hips.position.x, d.hips.position.y - .93 + hipY, d.hips.position.z).add(v.copy(B.p0[0]).sub(B.p0[at.Pelvis]).applyQuaternion(hq));
      for (let i = 1; i < bones.length; i++) { const p = B.bones[i].parent, b = bones[i]; if (T[i]) { b.quaternion.copy(W[p]).invert().multiply(T[i]); W[i].copy(T[i]); } else { b.quaternion.copy(rest[i]); W[i].copy(W[p]).multiply(b.quaternion); } }
      curlQ.setFromAxisAngle(v.set(0, 0, 1), curl); for (const i of fingers) bones[i].quaternion.copy(rest[i]).multiply(curlQ);
      root.updateMatrixWorld(true); headPos.setFromMatrixPosition(bones[at.Head].matrixWorld); headQ.copy(nq);
    }
    return { root, head, follow, headPos, headQ, hy: B.p0[at.Head].y - hipY, sex: L.sex, bones, dispose() { if (root.parent) root.parent.remove(root); if (skel.boneTexture) skel.boneTexture.dispose(); mats.forEach(m => m.dispose()); } };
  }
  return { load, make, has: id => !!looks[id], ids: Object.keys(INFO) };
};
