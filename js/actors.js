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
  // =====================================================================
  //  도로 위 차들
  //  · 처음에 도시 전체 도로(차선)에 한 번 배치 → 그 뒤로는 순간이동/스폰 없이 계속 도로를 따라 달림
  //  · 우측 통행 차선, 교차로에서는 곡선(베지어)으로 부드럽게 회전, 막다른 길은 유턴
  //  · 앞차와 간격 유지(겹치지 않음), 신호 준수, 사람·플레이어 앞에서 멈춤
  //  · 길가 주차 차는 고정된 자리에 있고, 멀리 있으면 안 그릴 뿐
  // =====================================================================
  HC.Traffic = class {
    constructor(world, scene, count) {
      this.world = world; this.cars = []; this.parked = []; this.group = new THREE.Group(); scene.add(this.group);
      const roads = (world.roads || []).filter((r) => Math.hypot(r.x1 - r.x0, r.z1 - r.z0) > 2);
      this.roads = roads;
      if (!roads.length) return;
      const key = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3);
      this.key = key;
      this.nodes = new Map();
      roads.forEach((R, i) => {
        R.L = Math.hypot(R.x1 - R.x0, R.z1 - R.z0); R.ux = (R.x1 - R.x0) / R.L; R.uz = (R.z1 - R.z0) / R.L;
        R.off = Math.min((R.w || 8) / 4, 2.4) + ((R.w || 8) > 14 ? 1.6 : 0); // 중앙선에서 차선 중심까지
        for (const [x, z] of [[R.x0, R.z0], [R.x1, R.z1]]) { const k = key(x, z); if (!this.nodes.has(k)) this.nodes.set(k, []); this.nodes.get(k).push(i); }
      });
      // 각 도로 끝에서 교차로가 차지하는 길이 (여기서부터 회전 곡선 시작)
      const ext = (ri, atEnd) => {
        const R = roads[ri], x = atEnd ? R.x1 : R.x0, z = atEnd ? R.z1 : R.z0;
        const list = this.nodes.get(key(x, z)) || [];
        let k = 0;
        for (const j of list) {
          if (j === ri) continue; const Q = roads[j], dd = Math.abs(Q.ux * R.ux + Q.uz * R.uz);
          if (dd < 0.6) k = Math.max(k, (Q.w || 8) / 2 + 1); else if (dd < 0.985) k = Math.max(k, 5); // 비스듬히 꺾이는 길도 돌 자리
        }
        if (list.length === 1) k = 4; // 막다른 길: 유턴 자리
        return Math.min(k, R.L / 2 - 1);
      };
      roads.forEach((R, i) => { R.k0 = Math.max(0, ext(i, false)); R.k1 = Math.max(0, ext(i, true)); });
      const r = HC.rng(77);
      const shapes = ['sedan', 'sedan', 'small', 'suv', 'ev', 'taxi', 'van', 'suv', 'sedan', 'truck', 'bus'];
      const cols = [0xf1f5f9, 0x111827, 0x9ca3af, 0x1e3a8a, 0x7f1d1d, 0xe5e7eb, 0x374151, 0x065f46, 0xb45309];
      // 차선 길이에 비례해 배치 (차선 80m 당 1대 정도, 최대 count)
      let total = 0; for (const R of roads) total += Math.max(0, R.L - R.k0 - R.k1) * 2;
      const n = Math.min(count, Math.max(8, Math.round(total / 80)));
      for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
        // 길이 가중 랜덤 도로
        let pickL = r() * total, ri = 0;
        for (; ri < roads.length; ri++) { pickL -= Math.max(0, roads[ri].L - roads[ri].k0 - roads[ri].k1) * 2; if (pickL <= 0) break; }
        ri = Math.min(ri, roads.length - 1);
        const R = roads[ri], dir = r() < 0.5 ? 1 : -1;
        const kS = dir > 0 ? R.k0 : R.k1, kE = dir > 0 ? R.k1 : R.k0;
        if (R.L - kS - kE < 14) continue;
        const s = kS + 5 + r() * (R.L - kS - kE - 10);
        const p = this._lane(ri, dir, s, {});
        if (this.cars.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 14)) continue;
        const shape = HC.pick(r, shapes);
        const col = shape === 'taxi' ? 0xf59e0b : shape === 'bus' ? 0x16a34a : HC.pick(r, cols);
        const mesh = HC.makeCar(shape, col);
        mesh.visible = false; this.group.add(mesh);
        const vmax = shape === 'bus' || shape === 'truck' ? 9 : 11 + r() * 4;
        this.cars.push({ i: this.cars.length, mesh, road: ri, dir, s, v: vmax * 0.6, vmax, len: mesh.userData.len || 4.4, shape, turn: null, x: p.x, z: p.z, rot: p.rot, blk: null, wait: 0, sigGo: -1 });
        i++;
      }
      // 길가 주차 차: 넓은 길 양쪽에 고정 배치
      const pk = Math.round(n * 0.8);
      for (let t = 0; t < pk * 12 && this.parked.length < pk; t++) {
        const R = roads[Math.floor(r() * roads.length)];
        if ((R.w || 8) < 14 || R.L < 40) continue;
        const u = R.k0 + 10 + r() * (R.L - R.k0 - R.k1 - 20), side = r() < 0.5 ? 1 : -1, off = (R.w / 2 - 1.3) * side;
        const x = R.x0 + R.ux * u - R.uz * off, z = R.z0 + R.uz * u + R.ux * off;
        if (this.parked.some((q) => Math.hypot(q.x - x, q.z - z) < 6.5)) continue;
        if (world.colliders && world.colliders.query(x - 1.2, x + 1.2, z - 1.2, z + 1.2, []).some((c) => c.tag !== 'walk' && c.tag !== 'trigger' && c.tag !== 'ice')) continue;
        const mesh = HC.makeCar(HC.pick(r, ['sedan', 'small', 'suv', 'ev', 'sedan', 'van', 'small']), HC.pick(r, cols));
        mesh.position.set(x, world.groundAt ? Math.max(0, world.groundAt(x, z)) : 0, z);
        mesh.rotation.y = Math.atan2(R.ux * side, R.uz * side);
        mesh.visible = false; this.group.add(mesh);
        this.parked.push({ mesh, placed: true, x, z });
      }
      this._grid = new Map();
    }
    // 차선 위 점: 도로 ri 를 dir 방향으로 s 만큼 간 곳 (오른쪽 차선)
    _lane(ri, dir, s, out) {
      const R = this.roads[ri];
      const ux = R.ux * dir, uz = R.uz * dir;
      const sx = dir > 0 ? R.x0 : R.x1, sz = dir > 0 ? R.z0 : R.z1;
      out.x = sx + ux * s - uz * R.off; out.z = sz + uz * s + ux * R.off;
      out.rot = Math.atan2(ux, uz); out.fx = ux; out.fz = uz;
      return out;
    }
    // 도로 끝 교차로에서 다음 도로 고르기 (직진 선호, 막다른 길이면 유턴)
    _pickNext(c) {
      const R = this.roads[c.road];
      const ex = c.dir > 0 ? R.x1 : R.x0, ez = c.dir > 0 ? R.z1 : R.z0;
      const opts = (this.nodes.get(this.key(ex, ez)) || []).filter((i) => i !== c.road);
      if (!opts.length) return { road: c.road, dir: -c.dir, sharp: true, left: true };
      const fx = R.ux * c.dir, fz = R.uz * c.dir;
      const cand = opts.map((ni) => {
        const N = this.roads[ni], nd = Math.hypot(N.x0 - ex, N.z0 - ez) < Math.hypot(N.x1 - ex, N.z1 - ez) ? 1 : -1;
        const straight = N.ux * nd * fx + N.uz * nd * fz;
        const side = -fz * N.ux * nd + fx * N.uz * nd; // <0 이면 좌회전
        return { road: ni, dir: nd, w: straight > 0.7 ? 3 : 1, sharp: straight <= 0.7, left: straight <= 0.7 && side < -0.3 };
      });
      let tw = 0; for (const o of cand) tw += o.w;
      let x = Math.random() * tw; for (const o of cand) { x -= o.w; if (x <= 0) return o; }
      return cand[0];
    }
    // 교차로 회전 곡선 만들기 (3차 베지어: 시작·끝 방향이 차선과 정확히 일치 → 뒤로 가거나 꺾이지 않음)
    _makeTurn(c) {
      const R = this.roads[c.road], nx = c.next || this._pickNext(c), N = this.roads[nx.road];
      c.next = null;
      const kE = c.dir > 0 ? R.k1 : R.k0, kS = nx.dir > 0 ? N.k0 : N.k1;
      const a = this._lane(c.road, c.dir, R.L - kE, {}), b = this._lane(nx.road, nx.dir, kS, {});
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      if (dist < 0.8 && nx.road !== c.road) { c.road = nx.road; c.dir = nx.dir; c.s = kS; c.turn = null; c.sigGo = -1; return; } // 그냥 이어지는 길
      const den = a.fx * b.fz - a.fz * b.fx;
      let d1, d2;
      if (nx.road === c.road) { d1 = d2 = 5; }                                  // 유턴
      else if (Math.abs(den) < 0.2) { d1 = d2 = Math.max(0.5, dist / 3); }       // 직진
      else {
        const t = ((b.x - a.x) * b.fz - (b.z - a.z) * b.fx) / den;               // 두 차선이 만나는 점까지 거리
        const qx = a.x + a.fx * t, qz = a.z + a.fz * t;
        const tb = (b.x - qx) * b.fx + (b.z - qz) * b.fz;
        if (t > 0.5 && tb > 0.5) {
          const left = (-a.fz * b.fx + a.fx * b.fz) < 0;                          // 좌회전은 크게 돌아서 마주 오는 좌회전 차와 안 겹치게
          const m = left ? 0.9 : 0.62;
          d1 = t * m; d2 = tb * m;
        } else { d1 = d2 = Math.max(1, dist / 3); }
      }
      const T = { node: this.key(c.dir > 0 ? R.x1 : R.x0, c.dir > 0 ? R.z1 : R.z0), fx0: a.fx, fz0: a.fz, ax: a.x, az: a.z, p1x: a.x + a.fx * d1, p1z: a.z + a.fz * d1, p2x: b.x - b.fx * d2, p2z: b.z - b.fz * d2, bx: b.x, bz: b.z, u: 0, next: nx, kS, sharp: !!nx.sharp };
      let len = 0, lx = a.x, lz = a.z; const o = {};
      for (let i = 1; i <= 10; i++) { T.u = i / 10; this._turnPos(T, o); len += Math.hypot(o.x - lx, o.z - lz); lx = o.x; lz = o.z; }
      T.u = 0; T.len = Math.max(1, len);
      c.turn = T;
    }
    _turnPos(T, out) {
      const u = T.u, q = 1 - u;
      const b0 = q * q * q, b1 = 3 * q * q * u, b2 = 3 * q * u * u, b3 = u * u * u;
      out.x = b0 * T.ax + b1 * T.p1x + b2 * T.p2x + b3 * T.bx; out.z = b0 * T.az + b1 * T.p1z + b2 * T.p2z + b3 * T.bz;
      const tx = 3 * q * q * (T.p1x - T.ax) + 6 * q * u * (T.p2x - T.p1x) + 3 * u * u * (T.bx - T.p2x);
      const tz = 3 * q * q * (T.p1z - T.az) + 6 * q * u * (T.p2z - T.p1z) + 3 * u * u * (T.bz - T.p2z);
      const tl = Math.hypot(tx, tz) || 1;
      out.fx = tx / tl; out.fz = tz / tl; out.rot = Math.atan2(out.fx, out.fz);
      return out;
    }
    update(dt, focus, blockers) {
      if (!this.roads.length) return;
      dt = Math.min(dt, 0.1);
      const far = HC.Q ? HC.Q.traffic : 260, far2 = far * far;
      // 공간 격자 (16m 칸) — 앞차 찾기용
      const G = this._grid; G.clear();
      const gk = (x, z) => (Math.floor(x / 16) * 4096 + Math.floor(z / 16));
      for (const c of this.cars) { const k = gk(c.x, c.z); let a = G.get(k); if (!a) G.set(k, a = []); a.push(c); }
      const SG = this.world.signals;
      // 교차로별: 다가오는 차(30m 안) · 회전 중인 차
      const AP = this._ap || (this._ap = new Map()); AP.clear();
      for (const c of this.cars) {
        let k, e;
        if (c.turn) { k = c.turn.node; e = { c, turn: true, T: c.turn }; }
        else {
          const R = this.roads[c.road], to = R.L - (c.dir > 0 ? R.k1 : R.k0) - c.s;
          if (to > 30) continue;
          k = this.key(c.dir > 0 ? R.x1 : R.x0, c.dir > 0 ? R.z1 : R.z0); e = { c, turn: false, to, fx: R.ux * c.dir, fz: R.uz * c.dir };
        }
        let a = AP.get(k); if (!a) AP.set(k, a = []); a.push(e);
      }
      for (const c of this.cars) {
        const fx = Math.sin(c.rot), fz = Math.cos(c.rot);
        let target = c.turn ? (c.turn.sharp ? 6 : c.vmax * 0.8) : c.vmax;
        if (c.hold > 0) { c.hold -= dt; target = 0; } // 사고·총격으로 멈춤
        if (!c.turn) {
          // 다음 교차로에서 꺾을 거면 미리 속도 줄이기
          if (!c.next) c.next = this._pickNext(c);
          const R0 = this.roads[c.road], toTurn = R0.L - (c.dir > 0 ? R0.k1 : R0.k0) - c.s;
          if (c.next.sharp) target = Math.min(target, Math.sqrt(36 + 2 * 3.5 * Math.max(0, toTurn)));
          // 교차로 들어가기 전 양보: 같은 차선으로 합류 중인 차가 있으면 기다림, 좌회전은 마주 오는 차에 양보
          if (toTurn < 12) {
            const list = AP.get(this.key(c.dir > 0 ? R0.x1 : R0.x0, c.dir > 0 ? R0.z1 : R0.z0)) || [];
            const fx0 = R0.ux * c.dir, fz0 = R0.uz * c.dir;
            let yieldTo = false;
            for (const e of list) {
              const o = e.c; if (o === c) continue;
              if (e.turn) {
                const T = e.T;
                if (T.u < 0.85 && T.next.road === c.next.road && T.next.dir === c.next.dir) { yieldTo = true; break; } // 같은 곳으로 합류
                if (c.next.left && T.u < 0.6 && T.fx0 * fx0 + T.fz0 * fz0 < -0.7 && !T.next.left) { yieldTo = true; break; } // 마주 오는 직진/우회전 차가 교차로 안에
              } else if (c.next.left && e.fx * fx0 + e.fz * fz0 < -0.7 && o.next && !o.next.left && (e.to < 6 || (e.to < 26 && o.v > 1.5))) { yieldTo = true; break; } // 마주 오는 차가 곧 들어옴
            }
            if (yieldTo) { target = Math.min(target, Math.sqrt(2 * 5 * Math.max(0, toTurn - 0.5))); if (toTurn < 0.6) target = 0; }
          }
        }
        // 1) 앞차와 간격
        let blk = null;
        const cx = Math.floor(c.x / 16), cz = Math.floor(c.z / 16);
        for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
          const a = G.get((cx + ix) * 4096 + cz + iz); if (!a) continue;
          for (const o of a) {
            if (o === c) continue;
            const dx = o.x - c.x, dz = o.z - c.z, ahead = dx * fx + dz * fz;
            if (ahead <= 0 || ahead > 30) continue;
            const lat = Math.abs(dx * fz - dz * fx);
            if (lat > 2.0) continue;
            // 서로가 서로를 막는 경우(교차로 꼬임): 상대가 더 옆쪽에 있는 차가 먼저 감
            if (o.blk === c) {
              const ofx = Math.sin(o.rot), ofz = Math.cos(o.rot), latO = Math.abs(-dx * ofz + dz * ofx);
              if (lat > latO + 0.1 || (Math.abs(lat - latO) <= 0.1 && c.i < o.i)) continue;
            }
            const gap = ahead - (c.len + o.len) / 2 - 2;
            const vv = Math.max(0, gap) * 1.1 + (gap > 0 ? Math.min(o.v, c.vmax) * 0.5 : 0);
            if (vv < target) { target = vv; blk = o; }
          }
        }
        // 2) 사람 · 플레이어 · 버스
        for (const b of blockers) {
          const dx = b.x - c.x, dz = b.z - c.z;
          if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
          const ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
          if (ahead > 0 && ahead < 14 + c.len / 2 && lat < 2.0) { const vv = Math.max(0, ahead - c.len / 2 - 2.5) * 1.0; if (vv < target) { target = vv; blk = 'p'; } }
        }
        // 3) 신호: 도로 끝 교차로의 내 방향 신호가 빨강/노랑이면 정지선 앞에서
        c.sigWait = false;
        if (SG && !c.turn) {
          const R = this.roads[c.road];
          const ex = c.dir > 0 ? R.x1 : R.x0, ez = c.dir > 0 ? R.z1 : R.z0;
          const n = SG.nodes.get(Math.round(ex) + ',' + Math.round(ez));
          if (n) {
            const vert = Math.abs(R.x1 - R.x0) < Math.abs(R.z1 - R.z0);
            const st = SG.state(vert ? 'V' : 'H');
            if (st !== 'g') {
              const d = (R.L - c.s) - ((vert ? n.hw : n.vw) / 2 + 5.4 + c.len / 2);
              const canStop = d > c.v * c.v / (2 * 6) - 0.5;
              if (st === 'y' && !canStop && d > -0.3) c.sigGo = c.road;
              if (c.sigGo !== c.road && d > -0.3 && (st === 'r' || canStop)) {
                target = Math.min(target, d < 0.4 ? 0 : Math.sqrt(2 * 5 * Math.max(0, d - 0.3)));
                c.sigWait = true;
              }
            }
          }
        }
        // 교차로에서 엇갈려 오래 꼬여 있으면(안 보이는 곳 8초, 보이는 곳 20초) 빠져나감.
        // 같은 방향으로 줄 선 것(신호 대기 줄 등)은 꼬임이 아니므로 계속 기다림
        let rd = blk && blk !== 'p' ? Math.abs(blk.rot - c.rot) % (Math.PI * 2) : 0; if (rd > Math.PI) rd = Math.PI * 2 - rd;
        if (blk && blk !== 'p' && !c.sigWait && c.v < 0.3 && rd > 0.5) c.wait += dt; else c.wait = 0;
        if (c.wait > (c.mesh.visible ? 20 : 8)) { target = 4; if (c.wait > (c.mesh.visible ? 23 : 11)) c.wait = 0; }
        c.blk = blk && blk !== 'p' ? blk : null;
        c.v += HC.clamp(target - c.v, -16 * dt, 3.5 * dt);
        if (c.v < 0) c.v = 0;
        // 4) 이동 (후진 없음: 항상 앞으로만)
        const step = c.v * dt;
        const out = this._tmp || (this._tmp = {});
        if (c.turn) {
          c.turn.u += step / c.turn.len;
          if (c.turn.u >= 1) {
            const over = (c.turn.u - 1) * c.turn.len;
            c.road = c.turn.next.road; c.dir = c.turn.next.dir; c.s = c.turn.kS + over; c.turn = null; c.sigGo = -1;
            this._lane(c.road, c.dir, c.s, out);
          } else this._turnPos(c.turn, out);
        } else {
          c.s += step;
          const R = this.roads[c.road], kE = c.dir > 0 ? R.k1 : R.k0;
          if (c.s >= R.L - kE) {
            const over = c.s - (R.L - kE);
            this._makeTurn(c);
            if (c.turn) { c.turn.u = Math.min(0.99, over / c.turn.len); this._turnPos(c.turn, out); }
            else { c.s += over; this._lane(c.road, c.dir, c.s, out); }
          }
          else this._lane(c.road, c.dir, c.s, out);
        }
        c.x = out.x; c.z = out.z; c.rot = out.rot;
        // 5) 그리기 (가까운 차만)
        const ddx = c.x - focus.x, ddz = c.z - focus.z;
        const vis = ddx * ddx + ddz * ddz < far2;
        c.mesh.visible = vis;
        if (!vis) continue;
        c.mesh.position.set(c.x, this.world.groundAt ? Math.max(0, this.world.groundAt(c.x, c.z)) : 0, c.z);
        c.mesh.rotation.y = c.rot;
        for (const w of c.mesh.userData.wheels) w.children.forEach((m) => { m.rotation.x += c.v * dt / 0.35; });
      }
      // 주차 차: 가까운 것만 보이기
      for (const pc of this.parked) { const dx = pc.x - focus.x, dz = pc.z - focus.z; pc.mesh.visible = dx * dx + dz * dz < far2; }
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
        // 차에 치이거나 총에 맞아 쓰러진 사람: 누워 있다가 일어남
        if (p.down > 0) {
          p.down -= dt;
          const R = p.P.root;
          R.position.set(p.x, (this.world.groundAt ? this.world.groundAt(p.x, p.z) : 0) + 0.18, p.z);
          R.rotation.set(-Math.PI / 2, p.downRot || 0, 0, 'YXZ');
          R.visible = active;
          if (p.down <= 0) { R.rotation.set(0, R.rotation.y, 0, 'XYZ'); p.wait = 2; }
          continue;
        }
        const W = this.walks[p.w];
        const dx = W.x1 - W.x0, dz = W.z1 - W.z0, L = Math.hypot(dx, dz);
        // 횡단보도: 차 신호가 빨간불이고, 다 건널 시간이 남았을 때만 출발. 건너는 중엔 끝까지 감
        let hold = false;
        const SG = this.world.signals;
        if (W.cross && SG && !p.crossing && (p.dir > 0 ? p.t < 0.05 : p.t > 0.95)) {
          if (SG.redLeft(W.cross) > L / p.v + 1) p.crossing = true; else hold = true;
        }
        if (p.wait > 0) p.wait -= dt;
        else if (!hold) p.t += p.v * dt / L * p.dir;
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
          p.crossing = false;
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
            if (d > 35 && d < 120 && !N.cross) { p.w = i; p.t = t; p.crossing = false; break; }
          }
        }
        p.P.root.visible = active && !far;
        p.x = x; p.z = z;
        if (!p.P.root.visible) continue;
        p.P.root.position.set(x, this.world.groundAt ? this.world.groundAt(x, z) : 0, z);
        p.P.root.rotation.y = Math.atan2(dx2 * p.dir, dz2 * p.dir);
        HC.animatePerson(p.P, dt, p.wait > 0 || hold ? 0 : p.v);
      }
    }
  };
})(window.HC);
