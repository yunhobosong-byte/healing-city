// =====================================================================
// 사람(플레이어·행인) · 차 · 반려동물 모델과 움직임
// =====================================================================
(function (HC) {
  'use strict';
  const M = (c, o) => HC.mat(c, o);

  // ---------------- 사람 ----------------
  // look: { skin, hair, hairStyle:'short'|'long'|'bob'|'bun'|'bald'|'curly', top, topStyle:'tee'|'shirt'|'hoodie'|'suit'|'dress',
  //         bottom, bottomStyle:'pants'|'shorts'|'skirt', shoes, hat:null|color, hatStyle:'cap'|'beanie'|'sun', outer:null|color, scarf:null|color, glasses }
  HC.DEFAULT_LOOK = { skin: 0xf1c7a0, hair: 0x2b1d14, hairStyle: 'short', top: 0xf5f5f4, topStyle: 'tee', bottom: 0x3b4a6b, bottomStyle: 'pants', shoes: 0xffffff, hat: null, hatStyle: 'cap', outer: null, scarf: null, glasses: false };

  function limb(len, rTop, rBot, mat) {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, 8);
    g.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }
  HC.makePerson = function (look) {
    look = Object.assign({}, HC.DEFAULT_LOOK, look || {});
    const root = new THREE.Group();
    const body = new THREE.Group(); root.add(body);
    const P = { root, body };
    // 허리 기준 높이 0.95
    const hip = new THREE.Group(); hip.position.y = 0.95; body.add(hip); P.hip = hip;
    const torso = new THREE.Group(); hip.add(torso); P.torso = torso;
    // 몸통 (위가 넓은 원기둥)
    P.chest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.56, 10), M(look.top)); P.chest.position.y = 0.28; P.chest.scale.z = 0.68; P.chest.castShadow = true; torso.add(P.chest);
    P.belly = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.12, 10), M(look.bottom)); P.belly.position.y = 0.0; P.belly.scale.z = 0.7; torso.add(P.belly);
    // 목 · 머리
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8), M(look.skin)); neck.position.y = 0.6; torso.add(neck);
    const head = new THREE.Group(); head.position.y = 0.76; torso.add(head); P.head = head;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), M(look.skin)); skull.scale.set(0.92, 1.05, 1); skull.castShadow = true; head.add(skull); P.skull = skull;
    // 눈 · 눈썹 · 입 · 코 · 귀
    const eyeM = M(0x1b1b1b, { rough: 0.3 }), whiteM = M(0xffffff, { rough: 0.4 });
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), whiteM); w.position.set(0.042 * s, 0.015, 0.108); w.scale.set(1, 0.8, 0.5); head.add(w);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), eyeM); e.position.set(0.042 * s, 0.014, 0.118); head.add(e);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), M(look.hair)); br.position.set(0.043 * s, 0.05, 0.115); br.rotation.z = -0.12 * s; head.add(br); (P.brows = P.brows || []).push(br);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), M(look.skin)); ear.position.set(0.118 * s, 0.0, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 6), M(look.skin)); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.012, 0.125); head.add(nose);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), M(0xa0524a)); mouth.position.set(0, -0.058, 0.112); head.add(mouth);
    P.hairGroup = new THREE.Group(); head.add(P.hairGroup);
    P.hatGroup = new THREE.Group(); head.add(P.hatGroup);
    P.extra = new THREE.Group(); head.add(P.extra);
    // 팔 (어깨 피벗)
    P.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(0.215 * s, 0.5, 0); torso.add(sh);
      const up = limb(0.3, 0.056, 0.048, M(look.top)); sh.add(up);
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
      const lo = limb(0.27, 0.046, 0.038, M(look.skin)); el.add(lo);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M(look.skin)); hand.position.y = -0.3; hand.scale.set(0.8, 1.1, 0.6); el.add(hand);
      P.arms.push({ sh, up, el, lo, hand, s });
    }
    // 다리 (엉덩이 피벗)
    P.legs = [];
    for (const s of [-1, 1]) {
      const hp = new THREE.Group(); hp.position.set(0.09 * s, -0.04, 0); hip.add(hp);
      const th = limb(0.45, 0.08, 0.062, M(look.bottom)); hp.add(th);
      const kn = new THREE.Group(); kn.position.y = -0.45; hp.add(kn);
      const sh = limb(0.42, 0.06, 0.045, M(look.bottom)); kn.add(sh);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.24), M(look.shoes)); shoe.position.set(0, -0.44, 0.04); shoe.castShadow = true; kn.add(shoe);
      P.legs.push({ hp, th, kn, sh, shoe, s });
    }
    P.skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.42, 12, 1, true), M(look.bottom, { side: 'double' })); P.skirt.position.y = -0.22; P.skirt.castShadow = true; hip.add(P.skirt);
    P.outer = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.2, 0.66, 10), M(0x444444)); P.outer.position.y = 0.22; P.outer.scale.z = 0.72; P.outer.castShadow = true; torso.add(P.outer);
    P.scarf = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 6, 12), M(0xaa2222)); P.scarf.rotation.x = Math.PI / 2; P.scarf.position.y = 0.56; torso.add(P.scarf);
    P.phase = Math.random() * 6;
    P.look = look;
    P.setLook = (lk) => setLook(P, Object.assign({}, HC.DEFAULT_LOOK, lk));
    setLook(P, look);
    return P;
  };

  function setLook(P, lk) {
    P.look = lk;
    P.chest.material = M(lk.top);
    P.belly.material = M(lk.bottom);
    P.skull.material = M(lk.skin);
    for (const a of P.arms) {
      const longSleeve = lk.topStyle !== 'tee' && lk.topStyle !== 'dress' || lk.outer;
      a.up.material = M(lk.outer || lk.top);
      a.lo.material = M(longSleeve ? (lk.outer || lk.top) : lk.skin);
    }
    const shorts = lk.bottomStyle === 'shorts', skirt = lk.bottomStyle === 'skirt' || lk.topStyle === 'dress';
    for (const l of P.legs) {
      l.th.material = M(skirt ? lk.skin : lk.bottom);
      l.sh.material = M(shorts || skirt ? lk.skin : lk.bottom);
      l.shoe.material = M(lk.shoes);
    }
    P.skirt.visible = skirt;
    P.skirt.material = M(lk.topStyle === 'dress' ? lk.top : lk.bottom, { side: 'double' });
    P.outer.visible = !!lk.outer; if (lk.outer) P.outer.material = M(lk.outer);
    P.scarf.visible = !!lk.scarf; if (lk.scarf) P.scarf.material = M(lk.scarf);
    for (const b of P.brows) b.material = M(lk.hair);
    // 머리카락
    const H = P.hairGroup; while (H.children.length) H.remove(H.children[0]);
    const hm = M(lk.hair, { rough: 0.7 });
    if (lk.hairStyle !== 'bald') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.133, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); cap.position.y = 0.012; cap.rotation.x = -0.25; cap.scale.set(0.95, 1.05, 1.05); H.add(cap);
      const back = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 8), hm); back.position.set(0, -0.01, -0.035); back.scale.set(0.97, 0.95, 0.9); H.add(back);
      if (lk.hairStyle === 'long') { // 긴 머리: 뒤통수에서 어깨까지 둥글게 감싸 내려오는 판 (몸통·외투보다 바깥쪽이라 뚫고 나오지 않음)
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.172, 0.37, 18, 1, true, Math.PI - 1.3, 2.6), M(lk.hair, { side: 'double', rough: 0.7 })); l.position.set(0, -0.16, -0.03); H.add(l);
      }
      if (lk.hairStyle === 'bob') { // 단발: 얼굴 앞쪽은 비워 두고 옆·뒤만 감싸기 (theta 0 = 얼굴 방향)
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.15, 0.17, 16, 1, true, 1.05, Math.PI * 2 - 2.1), M(lk.hair, { side: 'double', rough: 0.7 })); l.position.set(0, -0.065, -0.012); H.add(l);
        for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.05), hm); f.position.set(0.118 * sd, -0.065, 0.07); f.rotation.y = 0.35 * sd; H.add(f); } }
      if (lk.hairStyle === 'bun') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), hm); b.position.set(0, 0.1, -0.1); H.add(b); }
      if (lk.hairStyle === 'curly') for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), hm); const a = i / 10 * Math.PI * 2; b.position.set(Math.cos(a) * 0.11, 0.06 + Math.sin(i) * 0.02, Math.sin(a) * 0.11 - 0.01); H.add(b); }
    }
    const T = P.hatGroup; while (T.children.length) T.remove(T.children[0]);
    if (lk.hat) {
      const tm = M(lk.hat);
      if (lk.hatStyle === 'beanie') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), tm); b.position.y = 0.02; T.add(b); }
      else if (lk.hatStyle === 'sun') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 14), tm); b.position.y = 0.11; T.add(b); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.012, 18), tm); br.position.y = 0.07; T.add(br); }
      else { const b = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), tm); b.position.y = 0.03; T.add(b); const v = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.12), tm); v.position.set(0, 0.04, 0.15); T.add(v); }
    }
    const X = P.extra; while (X.children.length) X.remove(X.children[0]);
    if (lk.glasses) {
      const gm = M(0x111111);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 12), gm); r.position.set(0.043 * s, 0.015, 0.125); X.add(r); }
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.005), gm); br.position.set(0, 0.018, 0.127); X.add(br);
    }
  }

  // 걷기/뛰기/앉기 애니메이션. speed m/s
  HC.animatePerson = function (P, dt, speed, opts) {
    opts = opts || {};
    if (opts.sit) {
      P.hip.position.y = 0.52;
      for (const l of P.legs) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; }
      for (const a of P.arms) { a.sh.rotation.x = -0.35; a.el.rotation.x = -0.4; }
      return;
    }
    if (opts.swim) {
      P.phase += dt * 4;
      P.hip.position.y = 0.3;
      P.body.rotation.x = 1.3;
      for (const a of P.arms) { a.sh.rotation.x = -Math.PI + Math.sin(P.phase + (a.s > 0 ? Math.PI : 0)) * 1.4; a.el.rotation.x = 0; }
      for (const l of P.legs) { l.hp.rotation.x = Math.sin(P.phase * 2 + l.s) * 0.4; l.kn.rotation.x = 0.1; }
      return;
    }
    P.body.rotation.x = 0;
    P.hip.position.y = 0.95;
    const run = speed > 4;
    const amp = HC.clamp(speed / 3.2, 0, 1) * (run ? 0.95 : 0.6);
    P.phase += dt * (run ? 11 : 7.5) * HC.clamp(speed / (run ? 6 : 2), 0.3, 1.3);
    const s = Math.sin(P.phase);
    for (const l of P.legs) {
      const ph = l.s > 0 ? s : -s;
      l.hp.rotation.x = ph * amp;
      l.kn.rotation.x = Math.max(0, -Math.cos(P.phase + (l.s > 0 ? 0 : Math.PI))) * amp * 1.2;
    }
    for (const a of P.arms) {
      if (opts.holdLeash && a.s > 0) { a.sh.rotation.x = -0.5; a.el.rotation.x = -0.6; continue; }
      if (opts.phone && a.s > 0) { a.sh.rotation.x = -0.9; a.sh.rotation.z = 0.25; a.el.rotation.x = -1.2; continue; }
      const ph = a.s > 0 ? -s : s;
      a.sh.rotation.x = ph * amp * 0.8; a.sh.rotation.z = 0.06 * a.s;
      a.el.rotation.x = -0.15 - (run ? 0.9 : 0.25) * amp;
    }
    P.hip.position.y = 0.95 + Math.abs(Math.cos(P.phase)) * 0.03 * amp;
    P.torso.rotation.x = run ? 0.12 : 0.02;
  };

  // 행인 랜덤 외모
  HC.randomLook = function (r) {
    r = r || Math.random;
    const skins = [0xf1c7a0, 0xe8b48c, 0xd9a173, 0xf6d3b3, 0xc98e62];
    const hairs = [0x1b1410, 0x2b1d14, 0x3b2a1e, 0x5a3b26, 0x8a6a4a, 0xd0b080, 0x777777];
    const tops = [0xf5f5f4, 0x1f2937, 0x2563eb, 0xdc2626, 0x16a34a, 0xf59e0b, 0x9333ea, 0xec4899, 0x0ea5e9, 0x78716c, 0xfef3c7, 0x064e3b];
    const bots = [0x1f2937, 0x3b4a6b, 0x111827, 0x6b7280, 0xd6c7a1, 0x1e3a8a, 0x44403c];
    const styles = ['short', 'short', 'long', 'bob', 'bun', 'curly', 'short'];
    return {
      skin: HC.pick(r, skins), hair: HC.pick(r, hairs), hairStyle: HC.pick(r, styles),
      top: HC.pick(r, tops), topStyle: HC.pick(r, ['tee', 'shirt', 'hoodie', 'tee']),
      bottom: HC.pick(r, bots), bottomStyle: r() < 0.15 ? 'skirt' : r() < 0.2 ? 'shorts' : 'pants',
      shoes: HC.pick(r, [0xffffff, 0x111111, 0x6b4f3a, 0x9ca3af]),
      hat: r() < 0.15 ? HC.pick(r, tops) : null, hatStyle: HC.pick(r, ['cap', 'beanie', 'sun']),
      outer: null, scarf: null, glasses: r() < 0.2
    };
  };

  // ---------------- 차 ----------------
  const CAR_SHAPES = {
    small: { w: 1.78, r: 0.33, wz: 1.3, body: [[-2.1, 0.3], [-2.12, 0.78], [-2.0, 0.92], [0.95, 0.9], [1.75, 0.76], [2.1, 0.6], [2.12, 0.34], [2.0, 0.26], [-2.0, 0.26]], cab: [[-1.98, 0.9], [-1.88, 1.42], [-1.6, 1.5], [0.15, 1.5], [1.0, 0.92]] },
    sedan: { w: 1.86, r: 0.35, wz: 1.45, body: [[-2.38, 0.32], [-2.42, 0.76], [-2.25, 0.9], [-1.5, 0.93], [1.15, 0.9], [2.05, 0.78], [2.4, 0.6], [2.42, 0.36], [2.3, 0.28], [-2.3, 0.28]], cab: [[-1.55, 0.92], [-0.85, 1.36], [-0.6, 1.42], [0.45, 1.43], [1.2, 0.92]] },
    suv: { w: 1.98, r: 0.42, wz: 1.5, body: [[-2.32, 0.42], [-2.35, 1.02], [-2.25, 1.1], [1.75, 1.08], [2.25, 0.95], [2.36, 0.75], [2.34, 0.45], [2.2, 0.38], [-2.2, 0.38]], cab: [[-2.25, 1.08], [-2.18, 1.72], [-2.0, 1.8], [0.55, 1.8], [1.65, 1.1]] },
    ev: { w: 1.9, r: 0.36, wz: 1.48, body: [[-2.32, 0.32], [-2.36, 0.74], [-2.2, 0.88], [1.25, 0.88], [2.1, 0.72], [2.36, 0.52], [2.34, 0.34], [2.2, 0.27], [-2.2, 0.27]], cab: [[-2.15, 0.88], [-1.2, 1.3], [-0.5, 1.42], [0.35, 1.43], [1.3, 0.88]] },
    sport: { w: 1.92, r: 0.34, wz: 1.38, body: [[-2.18, 0.3], [-2.22, 0.72], [-2.05, 0.84], [-1.5, 0.86], [1.0, 0.8], [1.9, 0.62], [2.22, 0.45], [2.2, 0.3], [2.05, 0.24], [-2.05, 0.24]], cab: [[-1.55, 0.85], [-0.65, 1.18], [0.25, 1.2], [1.05, 0.8]] },
    super: { w: 2.04, r: 0.35, wz: 1.42, body: [[-2.25, 0.3], [-2.3, 0.62], [-2.2, 0.82], [-1.0, 0.92], [-0.2, 0.95], [1.3, 0.8], [2.0, 0.6], [2.3, 0.42], [2.28, 0.28], [2.0, 0.2], [-2.0, 0.2]], cab: [[-1.05, 0.9], [-0.3, 1.12], [0.25, 1.12], [1.32, 0.8]] },
    truck: { w: 2.0, r: 0.42, wz: 1.9, body: [[-2.8, 0.45], [-2.8, 1.1], [2.6, 1.1], [2.75, 0.9], [2.75, 0.45], [2.6, 0.38], [-2.6, 0.38]], cab: [[0.8, 1.1], [0.95, 2.0], [2.2, 2.02], [2.6, 1.5], [2.62, 1.1]] },
    van: { w: 1.95, r: 0.38, wz: 1.7, body: [[-2.45, 0.38], [-2.48, 1.0], [2.0, 1.0], [2.45, 0.8], [2.48, 0.45], [2.3, 0.34], [-2.3, 0.34]], cab: [[-2.45, 1.0], [-2.42, 1.95], [1.2, 1.97], [2.05, 1.05]] },
    bus: { w: 2.5, r: 0.5, wz: 3.6, body: [[-5.6, 0.45], [-5.6, 1.2], [5.6, 1.2], [5.6, 0.45], [5.4, 0.38], [-5.4, 0.38]], cab: [[-5.6, 1.2], [-5.58, 3.0], [5.55, 3.0], [5.6, 1.2]] }
  };
  CAR_SHAPES.taxi = CAR_SHAPES.sedan;
  HC.CAR_SHAPES = CAR_SHAPES;
  function extrudeSide(pts, width, bevel) {
    const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath();
    const b = bevel == null ? 0.06 : bevel;
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.05, width - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -Math.max(0.05, width - 2 * b) / 2); g.rotateY(-Math.PI / 2);
    return g;
  }
  const carGeoCache = {};
  // 차 모델: 앞 = +z. 반환 group.userData = {wheels, shape}
  HC.makeCar = function (shape, color, opts) {
    opts = opts || {};
    const S = CAR_SHAPES[shape] || CAR_SHAPES.sedan;
    const key = shape;
    if (!carGeoCache[key]) carGeoCache[key] = { body: extrudeSide(S.body, S.w, 0.07), cab: extrudeSide(S.cab, S.w * 0.9, 0.05) };
    const G = carGeoCache[key];
    const g = new THREE.Group();
    const paint = M(color, { rough: 0.32, metal: 0.45 });
    const body = new THREE.Mesh(G.body, paint); body.castShadow = true; g.add(body);
    const glass = M(shape === 'bus' ? 0x9ec5e8 : 0x1c2530, { rough: 0.08, metal: 0.6 });
    const cab = new THREE.Mesh(G.cab, opts.cabPaint ? paint : glass); cab.castShadow = true; g.add(cab);
    if (shape === 'bus' || shape === 'van' || shape === 'truck') {
      // 버스/밴: 창문 줄 따로
      cab.material = paint;
      const len = Math.abs(S.cab[0][0] - S.cab[S.cab.length - 1][0]);
      const wy = (S.cab[1][1] + S.cab[0][1]) / 2 + 0.25;
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, len * 0.85), glass); w.position.set(S.w * 0.45 * s, wy, (S.cab[0][0] + S.cab[S.cab.length - 1][0]) / 2); g.add(w); }
    }
    // 바퀴
    const wg = new THREE.CylinderGeometry(S.r, S.r, 0.26, 16); wg.rotateZ(Math.PI / 2);
    const tire = M(0x151515, { rough: 0.9 }), rim = M(0xb8bcc4, { metal: 0.8, rough: 0.3 });
    const rg = new THREE.CylinderGeometry(S.r * 0.6, S.r * 0.6, 0.27, 10); rg.rotateZ(Math.PI / 2);
    const wheels = [];
    const zf = S.body[0][0] < 0 ? Math.abs(S.body[0][0]) * 0.65 : 1.4;
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const w = new THREE.Group(); w.position.set(x * (S.w / 2 - 0.08), S.r, z * zf);
      w.add(new THREE.Mesh(wg, tire)); w.add(new THREE.Mesh(rg, rim));
      g.add(w); wheels.push(w);
    }
    // 전조등 · 후미등
    const hl = M(0xfffbe6, { emissive: 0xfff2c0, emissiveIntensity: 0.4 }), tl = M(0xb91c1c, { emissive: 0xff2020, emissiveIntensity: 0.3 });
    const front = Math.max(...S.body.map((p) => p[0])), back = Math.min(...S.body.map((p) => p[0]));
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), hl); h.position.set(s * S.w * 0.33, 0.68, front + 0.01); g.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.05), tl); t.position.set(s * S.w * 0.36, 0.75, back - 0.01); g.add(t);
    }
    if (shape === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.25), M(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.3 })); s.position.set(0, 1.52, -0.1); g.add(s); }
    g.userData = { wheels, shape, S, len: front - back, front, back };
    return g;
  };

  // ---------------- 낚싯배 ----------------
  HC.makeBoat = function (color) {
    const g = new THREE.Group();
    const hull = new THREE.Shape(); hull.moveTo(-1.1, 0); hull.lineTo(1.1, 0); hull.lineTo(1.3, 0.9); hull.lineTo(-1.3, 0.9); hull.closePath();
    const hg = new THREE.ExtrudeGeometry(hull, { depth: 5.2, bevelEnabled: false }); hg.translate(0, -0.4, -2.6);
    const h = new THREE.Mesh(hg, M(color || 0xf8fafc, { rough: 0.5 })); h.castShadow = true; g.add(h);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.6, 4, 1), M(color || 0xf8fafc)); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.55); bow.position.set(0, 0.05, 3.3); g.add(bow);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.12, 5.2), M(0x1d4ed8)); stripe.position.set(0, 0.35, 0); g.add(stripe);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 4.9), M(0x9a6b42)); deck.position.set(0, 0.42, 0); g.add(deck);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.4), M(0xe5e7eb)); cab.position.set(0, 1.05, -0.6); cab.castShadow = true; g.add(cab);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.05), M(0x1c2530, { rough: 0.1, metal: 0.5 })); win.position.set(0, 1.3, 0.11); g.add(win);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 3, 6), M(0x111111)); rod.position.set(0.9, 1.6, -2.2); rod.rotation.x = -0.6; g.add(rod);
    g.userData = { len: 6 };
    return g;
  };

  // ---------------- 반려동물 ----------------
  // species: dog|cat|rabbit|hamster|parrot|turtle|hedgehog|ferret|fox...  size 0.5~1.6 (개 크기)
  HC.makePet = function (species, color, size) {
    size = size || 1;
    const g = new THREE.Group();
    const c = M(color || 0xc49a6c), dark = M(0x222222), pink = M(0xf0a0a0);
    const parts = { legs: [], tail: null, head: null };
    if (species === 'parrot') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), c); b.scale.set(0.8, 1.2, 0.9); b.position.y = 0.14; g.add(b);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), c); h.position.set(0, 0.27, 0.02); g.add(h); parts.head = h;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), M(0xf5d020)); beak.rotation.x = Math.PI / 2 + 0.4; beak.position.set(0, 0.26, 0.08); g.add(beak);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.16), c); t.position.set(0, 0.07, -0.1); t.rotation.x = 0.6; g.add(t); parts.tail = t;
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.1), c); w.position.set(0.085 * s, 0.15, -0.01); g.add(w); parts.legs.push(w); const e = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), dark); e.position.set(0.035 * s, 0.29, 0.05); g.add(e); }
      g.scale.setScalar(size); g.userData = parts; g.userData.species = species; return g;
    }
    if (species === 'turtle') {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0x4a6b2a)); sh.scale.set(1, 0.6, 1.2); sh.position.y = 0.04; g.add(sh);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), c); h.position.set(0, 0.05, 0.16); g.add(h); parts.head = h;
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), c); l.position.set(0.1 * x, 0.02, 0.1 * z); g.add(l); parts.legs.push(l); }
      g.scale.setScalar(size); g.userData = parts; g.userData.species = species; return g;
    }
    // 네발 동물 공통: 몸 길이·다리 길이·귀 모양으로 구분
    const conf = {
      dog: { bl: 0.5, bh: 0.22, leg: 0.26, head: 0.13, ear: 'flop', tail: 0.22, snout: 0.08 },
      cat: { bl: 0.38, bh: 0.16, leg: 0.2, head: 0.1, ear: 'point', tail: 0.32, snout: 0.03 },
      rabbit: { bl: 0.26, bh: 0.17, leg: 0.08, head: 0.09, ear: 'long', tail: 0.04, snout: 0.02 },
      hamster: { bl: 0.12, bh: 0.08, leg: 0.025, head: 0.055, ear: 'round', tail: 0.0, snout: 0.01 },
      hedgehog: { bl: 0.18, bh: 0.1, leg: 0.03, head: 0.06, ear: 'round', tail: 0.0, snout: 0.03 },
      ferret: { bl: 0.4, bh: 0.09, leg: 0.07, head: 0.06, ear: 'round', tail: 0.2, snout: 0.03 },
      fox: { bl: 0.48, bh: 0.18, leg: 0.24, head: 0.11, ear: 'point', tail: 0.38, snout: 0.08 }
    }[species] || { bl: 0.5, bh: 0.22, leg: 0.26, head: 0.13, ear: 'flop', tail: 0.22, snout: 0.08 };
    const y0 = conf.leg + conf.bh / 2;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), species === 'hedgehog' ? M(0x5a4636) : c);
    body.scale.set(conf.bh * 1.1, conf.bh, conf.bl); body.position.y = y0; body.castShadow = true; g.add(body);
    const head = new THREE.Group(); head.position.set(0, y0 + conf.bh * 0.45, conf.bl * 0.5); g.add(head); parts.head = head;
    const hs = new THREE.Mesh(new THREE.SphereGeometry(conf.head, 12, 10), c); hs.castShadow = true; head.add(hs);
    if (conf.snout) { const sn = new THREE.Mesh(new THREE.SphereGeometry(conf.head * 0.55, 10, 8), c); sn.scale.set(0.9, 0.75, conf.snout / (conf.head * 0.5) + 0.6); sn.position.set(0, -conf.head * 0.25, conf.head * 0.75); head.add(sn); }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(conf.head * 0.16, 6, 5), species === 'cat' || species === 'rabbit' || species === 'hamster' ? pink : dark); nose.position.set(0, -conf.head * 0.15, conf.head * (conf.snout ? 1.15 + conf.snout * 4 : 0.98)); head.add(nose);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(conf.head * 0.14, 6, 5), dark); e.position.set(conf.head * 0.42 * s, conf.head * 0.2, conf.head * 0.82); head.add(e);
      let ear;
      if (conf.ear === 'long') { ear = new THREE.Mesh(new THREE.CylinderGeometry(conf.head * 0.22, conf.head * 0.28, conf.head * 2.4, 8), c); ear.position.set(conf.head * 0.38 * s, conf.head * 1.6, -conf.head * 0.1); ear.rotation.z = -0.15 * s; }
      else if (conf.ear === 'point') { ear = new THREE.Mesh(new THREE.ConeGeometry(conf.head * 0.35, conf.head * 0.7, 4), c); ear.position.set(conf.head * 0.55 * s, conf.head * 0.85, 0); ear.rotation.z = -0.25 * s; }
      else if (conf.ear === 'round') { ear = new THREE.Mesh(new THREE.SphereGeometry(conf.head * 0.3, 6, 5), c); ear.position.set(conf.head * 0.6 * s, conf.head * 0.7, 0); }
      else { ear = new THREE.Mesh(new THREE.SphereGeometry(conf.head * 0.35, 8, 6), M(new THREE.Color(color || 0xc49a6c).multiplyScalar(0.7).getHex())); ear.scale.set(0.45, 1.3, 0.8); ear.position.set(conf.head * 0.85 * s, conf.head * 0.05, -conf.head * 0.1); }
      head.add(ear);
    }
    if (species === 'hedgehog') for (let i = 0; i < 18; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 4), M(0x3a2e24)); const a = i / 18 * Math.PI, b = (i % 6) / 6 * Math.PI * 2; sp.position.set(Math.cos(b) * 0.05, y0 + 0.04 + Math.sin(a) * 0.02, Math.sin(b) * 0.07); sp.lookAt(sp.position.x * 3, y0 + 0.3, sp.position.z * 3); sp.rotateX(Math.PI / 2); g.add(sp); }
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const lg = new THREE.Group(); lg.position.set(conf.bh * 0.35 * x, conf.leg, conf.bl * 0.32 * z); g.add(lg);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(conf.bh * 0.16, conf.bh * 0.13, conf.leg, 6), c); l.position.y = -conf.leg / 2; lg.add(l);
      parts.legs.push(lg);
    }
    if (conf.tail) {
      const tg = new THREE.Group(); tg.position.set(0, y0 + conf.bh * 0.3, -conf.bl * 0.5); g.add(tg);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(conf.bh * 0.1, conf.bh * 0.05, conf.tail, 6), c); t.position.y = conf.tail / 2; tg.add(t);
      tg.rotation.x = species === 'cat' ? -0.3 : -0.8; parts.tail = tg;
    } else if (species === 'rabbit') { const t = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), M(0xffffff)); t.position.set(0, y0, -conf.bl * 0.5); g.add(t); }
    g.scale.setScalar(size);
    g.userData = parts; g.userData.species = species; g.userData.phase = Math.random() * 6;
    return g;
  };
  HC.animatePet = function (pet, dt, speed) {
    const u = pet.userData; u.phase = (u.phase || 0) + dt * (4 + speed * 3);
    const a = HC.clamp(speed / 2, 0, 1);
    const sp = u.species;
    if (sp === 'rabbit') { pet.children[0].position.y = (pet.children[0].userData.y0 = pet.children[0].userData.y0 || pet.children[0].position.y) + Math.abs(Math.sin(u.phase * 0.7)) * 0.08 * a; }
    u.legs.forEach((l, i) => { l.rotation.x = Math.sin(u.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 * a; });
    if (u.tail) u.tail.rotation.z = Math.sin(u.phase * (sp === 'dog' ? 2.5 : 0.8)) * (sp === 'dog' ? 0.6 : 0.25);
    if (u.head && speed < 0.2) u.head.rotation.y = Math.sin(u.phase * 0.3) * 0.3;
  };

  // ---------------- 도로 차량 AI ----------------
  HC.Traffic = class {
    constructor(world, scene, count) {
      this.world = world; this.cars = []; this.group = new THREE.Group(); scene.add(this.group);
      const roads = (world.roads || []).filter((r) => Math.hypot(r.x1 - r.x0, r.z1 - r.z0) > 20);
      this.roads = roads;
      if (!roads.length) return;
      // 끝점 연결표
      const key = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3);
      this.nodes = new Map();
      roads.forEach((r, i) => { for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z1]]) { const k = key(x, z); if (!this.nodes.has(k)) this.nodes.set(k, []); this.nodes.get(k).push(i); } });
      this.key = key;
      const r = HC.rng(77);
      const shapes = ['sedan', 'sedan', 'small', 'suv', 'ev', 'taxi', 'van', 'suv', 'sedan', 'truck', 'bus'];
      const cols = [0xf1f5f9, 0x111827, 0x9ca3af, 0x1e3a8a, 0x7f1d1d, 0xe5e7eb, 0x374151, 0x065f46, 0xb45309];
      for (let i = 0; i < count; i++) {
        const shape = HC.pick(r, shapes);
        const col = shape === 'taxi' ? 0xf59e0b : shape === 'bus' ? 0x16a34a : HC.pick(r, cols);
        const mesh = HC.makeCar(shape, col);
        this.group.add(mesh);
        const ri = Math.floor(r() * roads.length);
        this.cars.push({ mesh, road: ri, dir: r() < 0.5 ? 1 : -1, t: r(), v: 0, vmax: shape === 'bus' || shape === 'truck' ? 9 : 11 + r() * 4, len: mesh.userData.len, shape });
      }
      // 길가에 세워 둔 차 (플레이어 주변으로 계속 옮겨 다님)
      this.parked = [];
      const pk = Math.round(count * 0.6);
      for (let i = 0; i < pk; i++) {
        const shape = HC.pick(r, ['sedan', 'small', 'suv', 'ev', 'sedan', 'van', 'small']);
        const mesh = HC.makeCar(shape, HC.pick(r, cols)); mesh.visible = false; this.group.add(mesh);
        this.parked.push({ mesh, placed: false });
      }
      this._near = []; this._nearT = 99;
    }
    // 플레이어 근처 도로 목록 (1초마다 갱신)
    _refreshNear(focus) {
      this._near = [];
      for (let i = 0; i < this.roads.length; i++) {
        const R = this.roads[i];
        // 선분과 focus 거리
        const dx = R.x1 - R.x0, dz = R.z1 - R.z0, L2 = dx * dx + dz * dz || 1;
        const t = HC.clamp(((focus.x - R.x0) * dx + (focus.z - R.z0) * dz) / L2, 0, 1);
        const d = Math.hypot(R.x0 + dx * t - focus.x, R.z0 + dz * t - focus.z);
        if (d < 200) this._near.push(i);
      }
    }
    _respawnNear(c, focus) {
      if (!this._near.length) return false;
      for (let k = 0; k < 6; k++) {
        c.road = this._near[Math.floor(Math.random() * this._near.length)];
        c.t = Math.random(); c.dir = Math.random() < 0.5 ? 1 : -1;
        const p = this._lanePos(c, {}), d = Math.hypot(p.x - focus.x, p.z - focus.z);
        if (d > 70 && d < 230) { c.v = c.vmax * 0.8; return true; }
      }
      return false;
    }
    _placeParked(pc, focus) {
      if (!this._near.length) return;
      for (let k = 0; k < 8; k++) {
        const R = this.roads[this._near[Math.floor(Math.random() * this._near.length)]];
        if ((R.w || 8) < 14) continue; // 좁은 길엔 주차 X
        const dx = R.x1 - R.x0, dz = R.z1 - R.z0, L = Math.hypot(dx, dz), t = 0.12 + Math.random() * 0.76, side = Math.random() < 0.5 ? 1 : -1;
        const off = (R.w / 2 - 1.3) * side, ux = dx / L, uz = dz / L;
        const x = R.x0 + dx * t - uz * off, z = R.z0 + dz * t + ux * off;
        const d = Math.hypot(x - focus.x, z - focus.z);
        if (d < 60 || d > 190) continue;
        // 교차로 근처·다른 주차 차와 겹치면 X
        if (t * L < 14 || (1 - t) * L < 14) continue;
        if (this.parked.some((q) => q !== pc && q.placed && Math.hypot(q.mesh.position.x - x, q.mesh.position.z - z) < 6.5)) continue;
        pc.mesh.position.set(x, this.world.groundAt ? Math.max(0, this.world.groundAt(x, z)) : 0, z);
        pc.mesh.rotation.y = Math.atan2(ux * side, uz * side);
        pc.mesh.visible = true; pc.placed = true; pc.x = x; pc.z = z;
        return;
      }
    }
    _lanePos(c, out) {
      const R = this.roads[c.road];
      const dx = R.x1 - R.x0, dz = R.z1 - R.z0, L = Math.hypot(dx, dz);
      const ux = dx / L * c.dir, uz = dz / L * c.dir;
      const t = c.dir > 0 ? c.t : 1 - c.t;
      const off = Math.min(R.w / 4, 2.4) + (R.w > 14 ? 1.6 : 0);
      out.x = (c.dir > 0 ? R.x0 : R.x1) + ux * t * L - uz * off;   // 오른쪽 차선 (우측 통행)
      out.z = (c.dir > 0 ? R.z0 : R.z1) + uz * t * L + ux * off;
      out.rot = Math.atan2(ux, uz); out.L = L;
      return out;
    }
    update(dt, focus, blockers) {
      const tmp = {};
      this._nearT += dt;
      if (this._nearT > 1) { this._nearT = 0; this._refreshNear(focus); }
      // 멀어진 주차 차는 플레이어 근처로 옮김
      for (const pc of this.parked || []) {
        if (!pc.placed || Math.hypot(pc.mesh.position.x - focus.x, pc.mesh.position.z - focus.z) > 230) { pc.placed = false; pc.mesh.visible = false; if (Math.random() < 0.3) this._placeParked(pc, focus); }
      }
      for (const c of this.cars) {
        const p = this._lanePos(c, tmp);
        // 앞에 사람/플레이어/다른 차가 있으면 감속
        let clear = true;
        const fx = Math.sin(p.rot), fz = Math.cos(p.rot);
        for (const b of blockers) {
          const dx = b.x - p.x, dz = b.z - p.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
          if (ahead > 0 && ahead < 9 + c.len / 2 && side < 2.2) { clear = false; break; }
        }
        let far = Math.hypot(p.x - focus.x, p.z - focus.z) > (HC.Q ? HC.Q.traffic : 260);
        if (far && Math.random() < 0.05 && this._respawnNear(c, focus)) { this._lanePos(c, p); far = false; }
        const target = clear ? c.vmax : 0;
        c.v += HC.clamp(target - c.v, -14 * dt, 4 * dt);
        c.t += c.v * dt / p.L;
        if (c.t >= 1) {
          // 다음 도로 고르기
          const R = this.roads[c.road];
          const ex = c.dir > 0 ? R.x1 : R.x0, ez = c.dir > 0 ? R.z1 : R.z0;
          const opts = (this.nodes.get(this.key(ex, ez)) || []).filter((i) => i !== c.road);
          if (opts.length) {
            const ni = opts[Math.floor(Math.random() * opts.length)], N = this.roads[ni];
            c.road = ni; c.dir = Math.hypot(N.x0 - ex, N.z0 - ez) < Math.hypot(N.x1 - ex, N.z1 - ez) ? 1 : -1;
          } else c.dir = -c.dir;
          c.t = 0;
        }
        this._lanePos(c, tmp);
        c.mesh.visible = !far;
        if (far) continue;
        c.mesh.position.set(tmp.x, this.world.groundAt ? Math.max(0, this.world.groundAt(tmp.x, tmp.z)) : 0, tmp.z);
        // 부드러운 회전
        let d = tmp.rot - c.mesh.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        c.mesh.rotation.y += d * Math.min(1, dt * 6);
        for (const w of c.mesh.userData.wheels) w.children.forEach((m) => { m.rotation.x += c.v * dt / 0.35; });
        c.x = tmp.x; c.z = tmp.z;
      }
    }
  };

  // ---------------- 행인 ----------------
  HC.Crowd = class {
    constructor(world, scene, count) {
      this.world = world; this.people = []; this.group = new THREE.Group(); scene.add(this.group);
      const walks = (world.walks || []).filter((w) => Math.hypot(w.x1 - w.x0, w.z1 - w.z0) > 8);
      this.walks = walks;
      if (!walks.length) return;
      const r = HC.rng(99);
      for (let i = 0; i < count; i++) {
        const P = HC.makePerson(HC.randomLook(r));
        this.group.add(P.root);
        this.people.push({ P, w: Math.floor(r() * walks.length), t: r(), dir: r() < 0.5 ? 1 : -1, v: 1.1 + r() * 0.5, side: (r() - 0.5) * 1.6, wait: 0 });
      }
    }
    update(dt, focus, active) {
      this._nwT = (this._nwT || 99) + dt;
      if (this._nwT > 1) {
        this._nwT = 0; this._nearW = [];
        for (let i = 0; i < this.walks.length; i++) { const N = this.walks[i]; const mx = (N.x0 + N.x1) / 2, mz = (N.z0 + N.z1) / 2; if (Math.hypot(mx - focus.x, mz - focus.z) < 150) this._nearW.push(i); }
      }
      for (const p of this.people) {
        const W = this.walks[p.w];
        const dx = W.x1 - W.x0, dz = W.z1 - W.z0, L = Math.hypot(dx, dz);
        if (p.wait > 0) p.wait -= dt;
        else p.t += p.v * dt / L * p.dir;
        if (p.t > 1 || p.t < 0) {
          p.t = HC.clamp(p.t, 0, 1);
          const ex = p.t >= 1 ? W.x1 : W.x0, ez = p.t >= 1 ? W.z1 : W.z0;
          // 이어진 인도 찾기
          let best = -1;
          for (let k = 0; k < 12; k++) {
            const i = Math.floor(Math.random() * this.walks.length), N = this.walks[i];
            if (i === p.w) continue;
            if (Math.hypot(N.x0 - ex, N.z0 - ez) < 6) { best = i; p.t = 0; p.dir = 1; break; }
            if (Math.hypot(N.x1 - ex, N.z1 - ez) < 6) { best = i; p.t = 1; p.dir = -1; break; }
          }
          if (best >= 0) p.w = best; else { p.dir = -p.dir; if (Math.random() < 0.3) p.wait = 2 + Math.random() * 4; }
        }
        const W2 = this.walks[p.w];
        const dx2 = W2.x1 - W2.x0, dz2 = W2.z1 - W2.z0, L2 = Math.hypot(dx2, dz2) || 1;
        const nx = -dz2 / L2, nz = dx2 / L2;
        const x = W2.x0 + dx2 * p.t + nx * p.side, z = W2.z0 + dz2 * p.t + nz * p.side;
        const far = Math.hypot(x - focus.x, z - focus.z) > (HC.Q ? HC.Q.crowd : 140);
        if (far && active && Math.random() < 0.04) { // 멀리 간 행인은 플레이어 근처 인도로
          const NW = this._nearW || [];
          for (let k = 0; k < 8 && NW.length; k++) {
            const i = NW[Math.floor(Math.random() * NW.length)], N = this.walks[i], t = Math.random();
            const wx = N.x0 + (N.x1 - N.x0) * t, wz = N.z0 + (N.z1 - N.z0) * t, d = Math.hypot(wx - focus.x, wz - focus.z);
            if (d > 35 && d < 120) { p.w = i; p.t = t; break; }
          }
        }
        p.P.root.visible = active && !far;
        p.x = x; p.z = z;
        if (!p.P.root.visible) continue;
        p.P.root.position.set(x, this.world.groundAt ? this.world.groundAt(x, z) : 0, z);
        p.P.root.rotation.y = Math.atan2(dx2 * p.dir, dz2 * p.dir);
        HC.animatePerson(p.P, dt, p.wait > 0 ? 0 : p.v);
      }
    }
  };
})(window.HC);
