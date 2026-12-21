// =====================================================================
//  전용기 (하루 시티) — 공항 북쪽 "전용기 격납고"에서 사고, 직접 조종하거나 해외로 바로 날아감
//  · 격납고(city.js 의 'jethangar' 지점): 구매 · 급유 · 견인
//  · 내 전용기 옆 E ('myjet' 지점): 직접 조종 / 해외로 바로 비행 / 급유
//  · 조종: Shift 추력↑ · Space 추력↓(지상: 브레이크) · W 기수 올림 · S 기수 내림 · A/D 선회(지상: 방향)
//          V 시점 · 마우스 둘러보기 · 휠 거리 · F 내리기(지상에서 멈춘 뒤)
//  · 저장: life.s.jets = [{ uid, model, fuel, hp, at: { world, x, z, rotY } }]
//  main.js 는 건드리지 않고 prototype 을 감싸서 붙임 (danger.js 와 같은 방식)
// =====================================================================
(function (HC) {
  'use strict';
  const T = THREE, V3 = T.Vector3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const D = () => HC.DATA || {};

  // ---------------- 기종 (가상의 회사 · 모델) ----------------
  const MODELS = {
    hj7: { id: 'hj7', name: '하루에어 HJ-7', emoji: '🛩️', desc: '4인승 경량 비즈니스 제트 · 짧은 활주로에서도 이륙', price: 500000000, vmax: 150, acc: 7, vr: 40, roll: 1.7, scale: 1, body: 0xffffff, stripe: 0x0b3d91, tail: 0x0b3d91, tripFee: 3000000, repair: 180000000, fuelRate: 1 },
    sw9: { id: 'sw9', name: '스카이웨일 SW-9', emoji: '✈️', desc: '10인승 중형 장거리 제트 · 넓은 객실과 안정적인 비행', price: 1200000000, vmax: 190, acc: 8, vr: 46, roll: 1.4, scale: 1.25, body: 0xf8fafc, stripe: 0xb91c1c, tail: 0x7f1d1d, tripFee: 6000000, repair: 420000000, fuelRate: 0.8 },
    x1: { id: 'x1', name: '오로라 X-1', emoji: '🚀', desc: '초고속 콘셉트 제트 · 최고 936km/h, 날렵한 선회', price: 3000000000, vmax: 260, acc: 11, vr: 50, roll: 2.2, scale: 1.05, body: 0x1f2937, stripe: 0xf59e0b, tail: 0xf59e0b, tripFee: 12000000, repair: 1100000000, fuelRate: 1.3 },
    f9: { id: 'f9', name: '스톰윙 F-9 전투기', emoji: '🛦', desc: '1인승 초음속 전투기 · 최고 1,224km/h · 좌클릭/Ctrl 기관포 · 우클릭/Q 미사일', price: 4000000000, vmax: 340, acc: 17, vr: 62, roll: 3.4, scale: 1, body: 0x6b7280, stripe: 0x374151, tail: 0x4b5563, tripFee: 20000000, repair: 1500000000, fuelRate: 1.7, fighter: true },
  };
  const FUEL_PRICE = 180000; // 연료 1% 당

  // ---------------- 모델 ----------------
  // 전투기: 가는 동체 · 삼각 날개 · 쌍수직꼬리 · 쌍발 노즐 · 물방울 캐노피 · 날개 밑 미사일
  function buildFighter(M) {
    const g = new T.Group();
    const body = HC.mat(M.body, { metal: 0.45, rough: 0.45 }), dark = HC.mat(M.stripe, { metal: 0.5, rough: 0.45 }), tailM = HC.mat(M.tail, { metal: 0.45, rough: 0.45 });
    const glass = HC.mat(0x1e3a5f, { metal: 0.7, rough: 0.08 }), noz = HC.mat(0x27272a, { metal: 0.85, rough: 0.35 }), tire = HC.mat(0x111111), white = HC.mat(0xf1f5f9, { rough: 0.5 });
    const add = (geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0);
      if (sx) m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m;
    };
    const tri = (pts, th) => { // x-z 평면 다각형 → 얇은 판
      const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      const geo = new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); geo.rotateX(Math.PI / 2); return geo;
    };
    const Y = 1.7;
    add(new T.CylinderGeometry(0.8, 0.95, 11, 16), body, 0, Y, -0.5, Math.PI / 2);          // 동체
    add(new T.ConeGeometry(0.8, 4.2, 16), body, 0, Y, 7.1, Math.PI / 2);                     // 기수
    add(new T.ConeGeometry(0.12, 0.9, 8), dark, 0, Y, 9.5, Math.PI / 2);                     // 피토관
    add(new T.SphereGeometry(1, 16, 10), glass, 0, Y + 0.7, 3.6, 0, 0, 0, 0.55, 0.5, 1.7);   // 캐노피
    add(new T.BoxGeometry(2.6, 0.7, 6), body, 0, Y - 0.05, -2.6);                            // 엔진 몸통 (넓적)
    for (const s of [-1, 1]) {
      add(new T.BoxGeometry(0.6, 0.75, 2.4), dark, s * 1.05, Y - 0.1, 1.6);                  // 공기 흡입구
      const w = new T.Mesh(tri(s > 0 ? [[0.9, 2.2], [6.2, -3.6], [6.2, -4.4], [0.9, -4.8]] : [[-0.9, 2.2], [-0.9, -4.8], [-6.2, -4.4], [-6.2, -3.6]], 0.16), body);
      w.position.y = Y - 0.05; w.castShadow = true; g.add(w);                                // 삼각 날개
      const st = new T.Mesh(tri(s > 0 ? [[1.0, -5.0], [3.4, -7.0], [3.4, -7.6], [1.0, -7.6]] : [[-1.0, -5.0], [-1.0, -7.6], [-3.4, -7.6], [-3.4, -7.0]], 0.12), tailM);
      st.position.y = Y - 0.1; g.add(st);                                                    // 수평 꼬리
      add(new T.BoxGeometry(0.14, 2.4, 2.3), tailM, s * 1.05, Y + 1.45, -5.6, -0.25, 0, s * -0.32); // 쌍수직꼬리
      add(new T.CylinderGeometry(0.5, 0.42, 1.4, 14), noz, s * 0.55, Y - 0.05, -6.6, Math.PI / 2);  // 노즐
      add(new T.CylinderGeometry(0.13, 0.13, 3, 8), white, s * 3.6, Y - 0.35, -1.6, Math.PI / 2);   // 미사일
      add(new T.ConeGeometry(0.13, 0.5, 8), dark, s * 3.6, Y - 0.35, 0.15, Math.PI / 2);
      add(new T.BoxGeometry(0.1, 0.25, 0.6), dark, s * 3.6, Y - 0.2, -1.4);
      add(new T.CylinderGeometry(0.08, 0.08, 1.8, 6), white, s * 6.25, Y, -3.8, Math.PI / 2);       // 날개 끝 미사일
    }
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.06, 0.12, 9), dark, s * 0.82, Y + 0.25, 1.5); // 옆 줄무늬
    const flameM = new T.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0, depthWrite: false });
    const flames = [];
    for (const s of [-1, 1]) { const f = new T.Mesh(new T.ConeGeometry(0.38, 2.6, 10), flameM); f.position.set(s * 0.55, Y - 0.05, -8.4); f.rotation.x = -Math.PI / 2; g.add(f); flames.push(f); }
    const gear = new T.Group(); g.add(gear);
    const leg = (x, z) => {
      const l = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, Y - 0.9, 8), dark); l.position.set(x, (Y - 0.9) / 2 + 0.3, z); gear.add(l);
      const w = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.22, 12), tire); w.rotation.z = Math.PI / 2; w.position.set(x, 0.3, z); w.castShadow = true; gear.add(w);
    };
    leg(0, 5.0); leg(-1.4, -2.2); leg(1.4, -2.2);
    const navL = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ color: 0xff2222 })); navL.position.set(6.2, Y + 0.05, -4.2); g.add(navL);
    const navR = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ color: 0x22ff44 })); navR.position.set(-6.2, Y + 0.05, -4.2); g.add(navR);
    g.rotation.order = 'YXZ';
    g.userData = { len: 18, span: 13, gear, flames, flameM, isJet: true };
    return g;
  }
  function buildJet(M) {
    if (M.fighter) return buildFighter(M);
    const g = new T.Group(), sc = M.scale;
    const body = HC.mat(M.body, { metal: 0.35, rough: 0.35 }), stripe = HC.mat(M.stripe, { metal: 0.3, rough: 0.4 }), tailM = HC.mat(M.tail, { metal: 0.3, rough: 0.4 });
    const glass = HC.mat(0x0f172a, { metal: 0.6, rough: 0.15 }), dark = HC.mat(0x334155, { metal: 0.6, rough: 0.4 }), tire = HC.mat(0x111111), engM = HC.mat(0x9ca3af, { metal: 0.7, rough: 0.3 });
    const add = (geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0);
      if (sx) m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m;
    };
    const Y = 2.0; // 동체 중심 높이 (바퀴가 땅에 닿게)
    add(new T.CylinderGeometry(1.15, 1.15, 11, 18), body, 0, Y, 0.5, Math.PI / 2);
    add(new T.SphereGeometry(1.15, 18, 12), body, 0, Y, 6, 0, 0, 0, 1, 1, 2.3);
    add(new T.ConeGeometry(1.15, 5, 18), body, 0, Y + 0.15, -7.5, -Math.PI / 2, 0, 0, 1, 1, 0.75);
    add(new T.BoxGeometry(1.5, 0.4, 1.1), glass, 0, Y + 0.72, 6.6, -0.55);           // 조종석 창
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.05, 0.3, 7), glass, s * 1.13, Y + 0.3, 0.6); // 객실 창
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.06, 0.18, 13), stripe, s * 1.14, Y - 0.15, 0.2);
    // 날개 (뒤로 젖힌 날개 + 윙렛)
    for (const s of [-1, 1]) {
      add(new T.BoxGeometry(6.6, 0.2, 2.5), body, s * 3.9, Y - 0.55, -0.4, 0, s * 0.32, s * 0.04);
      add(new T.BoxGeometry(0.15, 1.3, 1.1), stripe, s * 7.1, Y + 0.0, -1.7, 0, 0, s * -0.15);
      // 뒤쪽 엔진 + 기둥
      add(new T.CylinderGeometry(0.55, 0.5, 2.8, 14), engM, s * 1.85, Y + 0.6, -4.6, Math.PI / 2);
      add(new T.CylinderGeometry(0.42, 0.42, 0.1, 14), dark, s * 1.85, Y + 0.6, -3.18, Math.PI / 2);
      add(new T.BoxGeometry(0.8, 0.15, 1.2), body, s * 1.35, Y + 0.6, -4.6);
    }
    // T자 꼬리
    add(new T.BoxGeometry(0.25, 3.0, 2.2), tailM, 0, Y + 2.3, -8.2, -0.38);
    add(new T.BoxGeometry(5.6, 0.15, 1.4), tailM, 0, Y + 3.7, -9.0, 0, 0, 0);
    // 엔진 불꽃 (추력에 따라 밝기)
    const flameM = new T.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, depthWrite: false });
    const flames = [];
    for (const s of [-1, 1]) { const f = new T.Mesh(new T.ConeGeometry(0.38, 1.8, 10), flameM); f.position.set(s * 1.85, Y + 0.6, -6.8); f.rotation.x = -Math.PI / 2; g.add(f); flames.push(f); }
    // 바퀴 (이륙하면 접힘)
    const gear = new T.Group(); g.add(gear);
    const leg = (x, z) => {
      const l = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, Y - 1.0, 8), dark); l.position.set(x, (Y - 1.0) / 2 + 0.3, z); gear.add(l);
      const w = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.25, 12), tire); w.rotation.z = Math.PI / 2; w.position.set(x, 0.32, z); w.castShadow = true; gear.add(w);
    };
    leg(0, 5.2); leg(-1.6, -0.6); leg(1.6, -0.6);
    // 항법등
    const navL = new T.Mesh(new T.SphereGeometry(0.12, 8, 6), new T.MeshBasicMaterial({ color: 0xff2222 })); navL.position.set(7.2, Y + 0.6, -1.7); g.add(navL);
    const navR = new T.Mesh(new T.SphereGeometry(0.12, 8, 6), new T.MeshBasicMaterial({ color: 0x22ff44 })); navR.position.set(-7.2, Y + 0.6, -1.7); g.add(navR);
    g.scale.setScalar(sc);
    g.rotation.order = 'YXZ';
    g.userData = { len: 18 * sc, span: 15 * sc, gear, flames, flameM, isJet: true };
    return g;
  }

  // ---------------- 시스템 ----------------
  const J = HC.JetSys = {
    MODELS,
    meshes: new Map(),
    _key: '',
    fx: [],
    jets(s) { if (!s) return []; if (!Array.isArray(s.jets)) s.jets = []; return s.jets; },
    hangar(g) { return g.world && g.world.points ? g.world.points.find((p) => p.kind === 'jethangar') : null; },
    mesh(rec) {
      let m = this.meshes.get(rec.uid);
      if (!m) { m = buildJet(MODELS[rec.model] || MODELS.hj7); this.meshes.set(rec.uid, m); }
      return m;
    },
    // 격납고 빈 자리
    freeSlot(g, except) {
      const hp = this.hangar(g); if (!hp) return null;
      const s = g.life.s;
      for (const sl of hp.data.slots) {
        const used = this.jets(s).some((j) => j !== except && j.at && j.at.world === 'korea' && j.at.x != null && Math.hypot(j.at.x - sl.x, j.at.z - sl.z) < 8);
        if (!used) return { world: 'korea', x: sl.x, z: sl.z, rotY: sl.rotY };
      }
      return null;
    },
    // 해외: 공항 건물 앞 넓은 빈 땅에 세워 둠
    abroadSpot(g, rec) {
      const W = g.world, a = W.points.find((p) => p.kind === 'door' && p.data && p.data.type === 'airport'); if (!a) return null;
      const M = MODELS[rec.model] || MODELS.hj7, g0 = W.groundAt ? W.groundAt(a.x, a.z) : 0, s = g.life.s;
      const fx = Math.sin(a.rotY || 0), fz = Math.cos(a.rotY || 0);
      for (let r = 28; r < 220; r += 6) for (let k = 0; k < 16; k++) {
        const ang = k / 16 * Math.PI * 2, x = a.x + fx * r * 0.6 + Math.cos(ang) * r * 0.5, z = a.z + fz * r * 0.6 + Math.sin(ang) * r * 0.5;
        if (Math.abs((W.groundAt ? W.groundAt(x, z) : 0) - g0) > 1.5) continue;
        if (this.jets(s).some((j) => j !== rec && j.at && j.at.world === g.worldId && j.at.x != null && Math.hypot(j.at.x - x, j.at.z - z) < 24)) continue;
        for (const rot of [Math.atan2(fx, fz), Math.atan2(fx, fz) + Math.PI / 2, Math.atan2(fx, fz) - Math.PI / 2]) {
          let ok = !this.blocked(g, x, z, rot, M);
          for (let d = -10; ok && d <= 10; d += 5) if (this.blocked(g, x + Math.sin(rot) * d, z + Math.cos(rot) * d, rot, M)) ok = false;
          if (ok) return { world: g.worldId, x, z, rotY: rot };
        }
      }
      return null;
    },
    groundAt(W, x, z, yRef) {
      let gy = W.groundAt ? W.groundAt(x, z) : 0;
      const q = [];
      for (const c of W.colliders.query(x - 0.5, x + 0.5, z - 0.5, z + 0.5, q)) if (c.tag === 'walk' && c.y1 <= (yRef == null ? gy : yRef) + 0.8 && c.y1 > gy) gy = c.y1;
      return gy;
    },
    // 세워 둔 전용기와 E 지점을 이 나라에 맞게 다시 놓기
    sync(g, force) {
      const s = g.life && g.life.s;
      const list = s ? this.jets(s) : [];
      const key = (g.worldId || '') + '|' + list.map((j) => j.uid + ':' + (j.at ? j.at.world + ',' + Math.round(j.at.x || 0) + ',' + Math.round(j.at.z || 0) : '-')).join(';');
      if (!force && key === this._key && this._world === g.world) return;
      this._key = key; this._world = g.world;
      const flying = g.vehicle && g.vehicle.kind === 'jet' ? g.vehicle.mesh : null;
      for (const m of this.meshes.values()) if (m !== flying && m.parent) m.parent.remove(m);
      if (g.world && g.world.points) for (let i = g.world.points.length - 1; i >= 0; i--) if (g.world.points[i].kind === 'myjet') g.world.points.splice(i, 1);
      if (!s || !g.world) return;
      for (const rec of list) {
        if (rec.at && rec.at.world === 'korea' && rec.at.x == null && g.worldId === 'korea') { const sl = this.freeSlot(g, rec); if (sl) rec.at = sl; }
        if (rec.at && rec.at.world === g.worldId && g.worldId !== 'korea' && rec.at.x == null) { const sl = this.abroadSpot(g, rec); if (sl) rec.at = sl; }
        if (!rec.at || rec.at.world !== g.worldId || rec.at.x == null) continue;
        const m = this.mesh(rec);
        if (m === flying) continue;
        m.position.set(rec.at.x, this.groundAt(g.world, rec.at.x, rec.at.z), rec.at.z);
        m.rotation.set(0, rec.at.rotY || 0, 0);
        m.userData.gear.visible = true;
        for (const f of m.userData.flames) f.visible = false;
        g.scene.add(m);
        const r = rec.at.rotY || 0, sc = (MODELS[rec.model] || MODELS.hj7).scale;
        g.world.points.push({ kind: 'myjet', id: 'myjet_' + rec.uid, name: `${(MODELS[rec.model] || MODELS.hj7).emoji} 내 전용기 ${(MODELS[rec.model] || MODELS.hj7).name} (조종 · 해외 비행)`, x: rec.at.x + Math.cos(r) * 3 * sc + Math.sin(r) * 3 * sc, y: 0, z: rec.at.z - Math.sin(r) * 3 * sc + Math.cos(r) * 3 * sc, r: 4, rotY: r, data: { uid: rec.uid } });
      }
    },

    // ---------------- 타기 · 내리기 ----------------
    board(g, rec) {
      if (g.vehicle) { g.ui.toast('지금 타고 있는 탈것에서 먼저 내리세요 (F)', 3); return; }
      if (g.interior) return;
      if ((rec.hp == null ? 100 : rec.hp) <= 0) { g.ui.toast('🔧 기체가 부서져 있어요. 격납고에서 수리하세요', 3); return; }
      const M = MODELS[rec.model] || MODELS.hj7, m = this.mesh(rec);
      if (!m.parent) g.scene.add(m);
      if (g.gun && g.gun.equipped) g.gun.holster(true);
      for (let i = g.world.points.length - 1; i >= 0; i--) if (g.world.points[i].id === 'myjet_' + rec.uid) g.world.points.splice(i, 1);
      g.vehicle = { kind: 'jet', mesh: m, speed: 0, steer: 0, jet: rec, M, thr: 0, pitch: 0, roll: 0, yawJ: m.rotation.y, air: false, vs: 0, camYaw: 0, camPitch: 0, camDist: 30 * M.scale, camT: 0 };
      g.player.root.visible = false;
      g.yaw = m.rotation.y + Math.PI;
      if (HC.sound) HC.sound.play('carDoor');
      g.ui.toast(`${M.emoji} ${M.name} 조종석 — Shift 추력↑ · Space 추력↓/브레이크 · W 가속·기수 올리기 · S 브레이크·기수 내리기 · A/D 방향 · 속도가 오르면 W 로 이륙!${M.fighter ? " · 좌클릭/Ctrl 기관포 · 우클릭/Q 미사일" : ""}`, 7);
    },
    exit(g) {
      const v = g.vehicle, m = v.mesh, rec = v.jet;
      if (v.crashed) return;
      if (v.air) { g.ui.toast('✈️ 비행 중엔 내릴 수 없어요 — 평평한 땅에 천천히 착륙하세요', 3); return; }
      if (Math.abs(v.speed) > 3) { g.ui.toast('멈춘 뒤에 내릴 수 있어요 (Space 브레이크)', 3); return; }
      const r = m.rotation.y, sc = v.M.scale;
      let x = m.position.x + Math.cos(r) * 3.2 * sc + Math.sin(r) * 3 * sc, z = m.position.z - Math.sin(r) * 3.2 * sc + Math.cos(r) * 3 * sc;
      if (g._freeAt && !g._freeAt(x, z, m.position.y)) { const e = g._exitSpot(m); x = e.x; z = e.z; }
      g.pos.set(x, this.groundAt(g.world, x, z), z);
      if (g.vel) g.vel.set(0, 0, 0);
      g.vehicle = null;
      g.player.root.visible = true;
      for (const f of m.userData.flames) f.visible = false;
      rec.at = { world: g.worldId, x: m.position.x, z: m.position.z, rotY: r };
      this.audio(false);
      this.sync(g, true);
      if (HC.sound) HC.sound.play('carDoor');
    },

    // ---------------- 비행 ----------------
    update(g, dt) {
      const v = g.vehicle, I = g.input, m = v.mesh, M = v.M, W = g.world, rec = v.jet;
      if (v.crashed) { v.speed = 0; return; }
      const key = (a, b) => I.down(a) || (b && I.down(b));
      const up = key('ShiftLeft', 'ShiftRight'), dn = key('Space');
      const kW = key('KeyW', 'ArrowUp'), kS = key('KeyS', 'ArrowDown'), kA = key('KeyA', 'ArrowLeft'), kD = key('KeyD', 'ArrowRight');
      if (up) v.thr += 0.6 * dt;
      if (dn) v.thr -= (v.air ? 0.8 : 2.5) * dt;
      if (!v.air && kW) v.thr += 0.5 * dt;
      if (rec.fuel <= 0) { rec.fuel = 0; v.thr = 0; if (!this._noFuelT || performance.now() - this._noFuelT > 5000) { this._noFuelT = performance.now(); g.ui.toast('⛽ 연료가 떨어졌어요! 활공해서 착륙하세요', 4); } }
      v.thr = clamp(v.thr, 0, 1);
      const dragK = M.acc / (M.vmax * M.vmax);
      const pos = m.position;
      if (!v.air) {
        // ---- 지상 활주 ----
        const brake = kS || dn;
        let acc = v.thr * M.acc - dragK * v.speed * Math.abs(v.speed) - 0.25 * Math.sign(v.speed);
        if (brake && v.speed > 0.2) acc -= 9 + v.speed * 0.08;
        if (kS && !dn && v.thr === 0 && v.speed <= 0.3) acc = -1.5; // 천천히 뒤로 (견인차처럼)
        v.speed += acc * dt;
        if (v.speed < -3) v.speed = -3;
        if (!kS && v.thr === 0 && Math.abs(v.speed) < 0.3) v.speed = 0;
        const st = (kA ? 1 : 0) - (kD ? 1 : 0);
        v.steer += (st - v.steer) * Math.min(1, dt * 5);
        const sp = Math.abs(v.speed);
        const rate = 0.5 * (sp < 0.5 ? 0.35 : clamp(sp / 6, 0.4, 1)) * (sp > 25 ? 25 / sp : 1);
        v.yawJ += v.steer * rate * dt * (v.speed < -0.1 ? -1 : 1);
        // 기수 들기 (이륙 속도 근처에서 W)
        if (kW && v.speed > M.vr * 0.85) v.pitch += 0.35 * dt; else v.pitch -= 0.5 * dt;
        v.pitch = clamp(v.pitch, 0, 0.22);
        v.roll = 0;
        const fx = Math.sin(v.yawJ), fz = Math.cos(v.yawJ);
        const nx = pos.x + fx * v.speed * dt, nz = pos.z + fz * v.speed * dt;
        const hit = this.blocked(g, nx, nz, v.yawJ, M);
        if (hit) {
          if (Math.abs(v.speed) > 14) { this.crash(g, hit === 'water' ? '물에 빠졌어요' : '건물에 부딪혔어요'); return; }
          if (Math.abs(v.speed) > 2 && HC.sound) HC.sound.play('bump');
          v.speed = 0;
        } else { pos.x = nx; pos.z = nz; }
        const gy = this.groundAt(W, pos.x, pos.z, pos.y);
        pos.y += (gy - pos.y) * Math.min(1, dt * 10);
        v.vs = 0;
        if (v.speed >= M.vr && v.pitch > 0.1) {
          v.air = true; v.vs = 2; v.airT = 0;
          g.ui.toast('🛫 이륙! W 기수 올리기 · S 기수 내리기 · A/D 선회 · Shift/Space 추력 — 내리려면 평평한 땅에 천천히 착륙', 5);
          if (HC.sound) HC.sound.play('plane');
        }
      } else {
        // ---- 공중 ----
        v.airT = (v.airT || 0) + dt;
        const pr = M.fighter ? 0.9 : 0.55; // W = 기수 올리기, S = 기수 내리기
        if (kW) v.pitch += pr * dt;
        if (kS) v.pitch -= pr * dt;
        const r = (kA ? 1 : 0) - (kD ? 1 : 0);
        if (r) v.roll += r * M.roll * dt; else v.roll -= v.roll * Math.min(1, 1.5 * dt);
        v.roll = clamp(v.roll, -1.2, 1.2);
        const authority = clamp(v.speed / 60, 0.3, 1);
        v.yawJ += (v.roll * 0.8 + r * 0.12) * authority * dt;
        v.pitch -= Math.abs(Math.sin(v.roll)) * 0.08 * dt;
        let acc = v.thr * M.acc - dragK * v.speed * v.speed - 9.8 * Math.sin(v.pitch) * 0.8;
        v.speed = Math.max(0, v.speed + acc * dt);
        const stall = M.vr * 0.75, lift = clamp(v.speed / stall, 0, 1);
        if (lift < 1) v.pitch -= (1 - lift) * 0.7 * dt;
        v.pitch = clamp(v.pitch, -1.0, 1.0);
        const sink = 9.8 * (1 - lift);
        const cp = Math.cos(v.pitch);
        v.vs = Math.sin(v.pitch) * v.speed - sink;
        pos.x += Math.sin(v.yawJ) * cp * v.speed * dt;
        pos.z += Math.cos(v.yawJ) * cp * v.speed * dt;
        pos.y += v.vs * dt;
        if (pos.y > 1800) { pos.y = 1800; v.pitch = Math.min(v.pitch, 0); }
        // 지도 밖으로 너무 멀리 가면 자동으로 돌아옴
        const B = W.bounds;
        if (B && (pos.x < B.x0 - 500 || pos.x > B.x1 + 500 || pos.z < B.z0 - 500 || pos.z > B.z1 + 500)) {
          const want = Math.atan2(((B.x0 + B.x1) / 2) - pos.x, ((B.z0 + B.z1) / 2) - pos.z);
          let d = want - v.yawJ; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          v.yawJ += clamp(d, -0.6 * dt, 0.6 * dt); v.roll += (clamp(d, -0.6, 0.6) - v.roll) * Math.min(1, dt);
          if (!this._oobT || performance.now() - this._oobT > 6000) { this._oobT = performance.now(); g.ui.toast('🧭 지도 밖이에요 — 하루 시티 쪽으로 기수를 돌려요', 3); }
        }
        // 충돌: 건물 · 물 · 땅
        const q = [], R = 2 * M.scale;
        for (const c of W.colliders.query(pos.x - R, pos.x + R, pos.z - R, pos.z + R, q)) {
          if (c.tag === 'trigger' || c.tag === 'water' || c.y1 < 1.5) continue;
          if (pos.x > c.x0 - R && pos.x < c.x1 + R && pos.z > c.z0 - R && pos.z < c.z1 + R && pos.y + 2 * M.scale > c.y0 && pos.y < c.y1 + 0.3) { this.crash(g, '건물에 부딪혔어요'); return; }
        }
        const wy = W.waterAt ? W.waterAt(pos.x, pos.z) : null;
        const gy = this.groundAt(W, pos.x, pos.z, pos.y);
        if (wy != null && wy >= gy - 0.05 && pos.y <= wy + 0.6 && !(W.frozen && W.river && g._inRiver && g._inRiver(pos.x, pos.z))) { this.crash(g, '물에 추락했어요'); return; }
        if (pos.y <= gy + 0.02 && v.airT > 1) {
          const why = this.landProblem(g, v, gy);
          if (why) { this.crash(g, why); return; }
          pos.y = gy; v.air = false; v.roll = 0; v.pitch = clamp(v.pitch, 0, 0.2); v.vs = 0;
          g.ui.toast('🛬 착륙 성공! Space 로 멈춘 뒤 F 로 내리세요', 4);
          if (HC.sound) HC.sound.play('land');
        } else if (pos.y < gy) pos.y = gy;
      }
      m.rotation.set(-v.pitch, v.yawJ, -v.roll, 'YXZ');
      // 바퀴: 지상이거나 낮게 날 때만 내림 · 불꽃: 추력
      const alt = pos.y - this.groundAt(W, pos.x, pos.z, pos.y);
      m.userData.gear.visible = !v.air || alt < 80;
      for (const f of m.userData.flames) { f.visible = v.thr > 0.05; f.scale.set(1, 0.4 + v.thr * 1.2 + Math.random() * 0.15, 1); }
      m.userData.flameM.opacity = 0.25 + v.thr * 0.55;
      // 연료
      rec.fuel = Math.max(0, rec.fuel - (0.004 + v.thr * 0.06) * M.fuelRate * dt);
      g.pos.copy(pos);
      g.player.root.visible = false;
      this.audio(true, v.thr, Math.abs(v.speed));
    },
    // 활주 중 막히는지 (기수 · 날개 끝 · 꼬리)
    blocked(g, x, z, yaw, M) {
      const W = g.world, sc = M.scale, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
      const gy = this.groundAt(W, x, z);
      const pts = [[0, 8.5], [7.2, -1.7], [-7.2, -1.7], [0, -9.5], [3.5, 0.5], [-3.5, 0.5]];
      const q = [];
      for (const [a, b] of pts) {
        const px = x + (sx * a + fx * b) * sc, pz = z + (sz * a + fz * b) * sc;
        for (const c of W.colliders.query(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3, q)) {
          if (c.tag === 'trigger' || c.tag === 'water') continue;
          if (c.y1 > gy + 1.2 && c.y0 < gy + 3.5 * sc && px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1) return 'wall';
        }
        const wy = W.waterAt ? W.waterAt(px, pz) : null;
        if (wy != null && wy >= (W.groundAt ? W.groundAt(px, pz) : 0) - 0.05 && !(W.frozen && W.river && g._inRiver && g._inRiver(px, pz))) return 'water';
      }
      return null;
    },
    // 착륙 실패 이유 (없으면 null)
    landProblem(g, v, gy) {
      if (v.vs < -8) return `너무 세게 내려앉았어요 (하강 ${Math.round(-v.vs)}m/s)`;
      if (Math.abs(v.roll) > 0.45) return '날개가 기운 채로 땅에 닿았어요';
      if (v.pitch < -0.2) return '기수부터 땅에 박혔어요';
      if (v.speed > v.M.vmax * 0.85) return '너무 빠르게 땅에 닿았어요';
      const W = g.world, m = v.mesh, sc = v.M.scale, fx = Math.sin(v.yawJ), fz = Math.cos(v.yawJ), sx = Math.cos(v.yawJ), sz = -Math.sin(v.yawJ);
      for (const [a, b] of [[0, 8], [7, -1.5], [-7, -1.5], [0, -9]]) {
        const px = m.position.x + (sx * a + fx * b) * sc, pz = m.position.z + (sz * a + fz * b) * sc;
        if (Math.abs((W.groundAt ? W.groundAt(px, pz) : 0) - gy) > 1.6) return '울퉁불퉁한 땅에 내렸어요';
      }
      if (this.blocked(g, m.position.x, m.position.z, v.yawJ, v.M)) return '건물 사이에 내려앉았어요';
      return null;
    },
    crash(g, why) {
      const v = g.vehicle; if (!v || v.crashed) return;
      v.crashed = true; v.speed = 0; v.thr = 0;
      const m = v.mesh, rec = v.jet, M = v.M;
      this.explode(g, m.position.clone());
      m.visible = false;
      this.audio(false);
      if (HC.sound) HC.sound.play('crash');
      g.ui.toast(`💥 ${why}! 전용기가 크게 부서졌어요`, 5);
      setTimeout(() => g.ui.fade(() => {
        const s = g.life.s, L = g.life;
        if (g.vehicle === v) g.vehicle = null;
        m.visible = true;
        g.player.root.visible = true;
        const fee = M.repair;
        s.money -= fee; if (s.stats) s.stats.spent = (s.stats.spent || 0) + fee; if (L._log) L._log(-fee, M.name + ' 사고 수리비');
        if (s.hp != null) s.hp = Math.max(10, s.hp - 45);
        s.mood = Math.max(0, (s.mood || 50) - 15);
        rec.hp = 100; rec.fuel = Math.max(rec.fuel, 15);
        rec.at = { world: 'korea', x: null };
        if (g.worldId === 'korea') {
          const sl = this.freeSlot(g, rec); if (sl) rec.at = sl;
          const hp = this.hangar(g), o = hp && hp.data.out;
          if (o) g.placeAt({ x: o.x, z: o.z, rotY: o.rotY });
        }
        g.clock.advance(120, (d) => L.onNewDay(d));
        this.sync(g, true);
        g.ui.toast(`🚑 구조돼서 격납고로 돌아왔어요 · 수리비 ${HC.won(fee)} (HP -45)`, 6);
      }, '🚑 구조대가 오는 중…'), 1600);
    },
    explode(g, p) {
      const ball = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.95, depthWrite: false }));
      const smoke = new T.Mesh(new T.SphereGeometry(1, 12, 10), new T.MeshBasicMaterial({ color: 0x2b2b2b, transparent: true, opacity: 0.7, depthWrite: false }));
      ball.position.copy(p); smoke.position.copy(p); g.scene.add(ball); g.scene.add(smoke);
      this.fx.push({ ball, smoke, t: 0 });
    },
    // 전투기 기관포: 좌클릭(또는 Ctrl)을 누르는 동안 1초에 12발, 기수 방향으로
    cannon(g, dt) {
      const v = g.vehicle, I = g.input;
      if (!v || v.kind !== 'jet' || !v.M.fighter || v.crashed || g.ui.isOpen()) return;
      v.gunCd = Math.max(0, (v.gunCd || 0) - dt);
      if (!(I.mouseL || I.down('ControlLeft') || I.down('ControlRight')) || v.gunCd > 0) return;
      v.gunCd = 1 / 12;
      const m = v.mesh, yaw = v.yawJ, pit = v.pitch, cp = Math.cos(pit);
      const dir = new V3(Math.sin(yaw) * cp, Math.sin(pit), Math.cos(yaw) * cp).normalize();
      const side = (v.gunSide = -(v.gunSide || 1));
      const o = new V3(m.position.x + dir.x * 9 + Math.cos(yaw) * 0.9 * side, m.position.y + 1.7 + dir.y * 9, m.position.z + dir.z * 9 - Math.sin(yaw) * 0.9 * side);
      let end = null;
      try { const r = g.onGunShot && g.onGunShot(o.clone(), dir.clone(), 40, { weapon: 'jetcannon' }); if (r && r.point) end = r.point; } catch (e) { /* 무시 */ }
      if (!end) end = o.clone().addScaledVector(dir, 400);
      // 예광탄
      if (!this._trGeo) { this._trGeo = new T.BoxGeometry(1, 1, 1); this._trGeo.translate(0, 0, 0.5); }
      const ln = new T.Mesh(this._trGeo, new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false }));
      ln.position.copy(o); ln.lookAt(end); ln.scale.set(0.45, 0.45, o.distanceTo(end));
      g.scene.add(ln); this.tracers.push({ ln, t: 0 });
      if (HC.sound) HC.sound.play('cannon');
    },
    // 전투기 미사일: 우클릭(또는 Q) — 1초에 한 발, 맞으면 폭발 (반경 14m)
    missiles: [],
    puffs: [],
    missile(g, dt) {
      const v = g.vehicle, I = g.input;
      if (!v || v.kind !== 'jet' || !v.M.fighter || v.crashed || g.ui.isOpen()) return;
      v.misCd = Math.max(0, (v.misCd || 0) - dt);
      if (!(I.mouseR || I.down('KeyQ')) || v.misCd > 0) return;
      v.misCd = 1.0;
      const m = v.mesh, yaw = v.yawJ, pit = v.pitch, cp = Math.cos(pit);
      const dir = new V3(Math.sin(yaw) * cp, Math.sin(pit), Math.cos(yaw) * cp).normalize();
      const side = (v.misSide = -(v.misSide || 1));
      const o = new V3(m.position.x + Math.cos(yaw) * 3.6 * side + dir.x * 2, m.position.y + 1.2 + dir.y * 2, m.position.z - Math.sin(yaw) * 3.6 * side + dir.z * 2);
      const mm = new T.Group();
      const b = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 2.6, 8), HC.mat(0xf1f5f9)); b.rotation.x = Math.PI / 2; mm.add(b);
      const n = new T.Mesh(new T.ConeGeometry(0.16, 0.5, 8), HC.mat(0x374151)); n.rotation.x = Math.PI / 2; n.position.z = 1.55; mm.add(n);
      const f = new T.Mesh(new T.ConeGeometry(0.2, 1.2, 8), new T.MeshBasicMaterial({ color: 0xffb347 })); f.rotation.x = -Math.PI / 2; f.position.z = -1.9; mm.add(f);
      mm.position.copy(o); mm.lookAt(o.clone().add(dir)); g.scene.add(mm);
      this.missiles.push({ m: mm, dir, sp: Math.max(60, v.speed) + 160, t: 0, puffT: 0 });
      if (HC.sound) HC.sound.play('missile');
    },
    _boom(g, p) {
      this.explode(g, p);
      if (HC.sound) HC.sound.play('crash');
      const dz = g.danger, R = 14;
      if (!dz) return;
      let hit = 0;
      if (g.crowd) for (const q of g.crowd.people) if (q.P.root.visible && !(q.down > 0) && Math.hypot(q.x - p.x, q.z - p.z) < R) { dz.hitPerson(q, 80, 'gun'); hit++; }
      for (const pc of dz.police) if (Math.hypot(pc.x - p.x, pc.z - p.z) < R) { pc.hp = 0; if (!pc.dead) { pc.dead = true; hit++; } }
      if (g.traffic) for (const c of g.traffic.cars) if (Math.hypot(c.x - p.x, c.z - p.z) < R) { c.hold = 10; c.v = 0; hit++; }
      if (hit || Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 400) dz.raiseWanted(Math.max(3, dz.wanted || 0), '🚨 미사일 폭발! 경찰이 총출동합니다');
    },
    updateMissiles(g, dt) {
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const q = this.puffs[i]; q.t += dt; q.m.scale.setScalar(0.5 + q.t * 3); q.m.material.opacity = Math.max(0, 0.5 - q.t * 0.5);
        if (q.t > 1) { g.scene.remove(q.m); q.m.material.dispose(); this.puffs.splice(i, 1); }
      }
      const W = g.world; if (!W) return;
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        const ms = this.missiles[i], m = ms.m; ms.t += dt;
        const step = ms.sp * dt, n = Math.max(1, Math.ceil(step / 2));
        let boom = null;
        for (let k = 0; k < n && !boom; k++) {
          m.position.addScaledVector(ms.dir, step / n);
          const x = m.position.x, y = m.position.y, z = m.position.z, q = [];
          if (y <= (W.groundAt ? W.groundAt(x, z) : 0) + 0.2) boom = m.position.clone();
          else for (const c of W.colliders.query(x - 0.2, x + 0.2, z - 0.2, z + 0.2, q)) if (c.tag !== 'trigger' && c.tag !== 'water' && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 && y < c.y1) { boom = m.position.clone(); break; }
          if (!boom && g.danger) for (const pc of g.danger.police) if (Math.hypot(pc.x - x, pc.z - z) < 3 && y < (W.groundAt ? W.groundAt(x, z) : 0) + 3) { boom = m.position.clone(); break; }
          if (!boom && g.traffic) for (const c of g.traffic.cars) if (Math.hypot(c.x - x, c.z - z) < 2.5 && y < (W.groundAt ? W.groundAt(x, z) : 0) + 3) { boom = m.position.clone(); break; }
        }
        ms.puffT -= dt;
        if (ms.puffT <= 0) {
          ms.puffT = 0.04;
          if (!this._puffGeo) this._puffGeo = new T.SphereGeometry(0.6, 8, 6);
          const pm = new T.Mesh(this._puffGeo, new T.MeshBasicMaterial({ color: 0xd4d4d4, transparent: true, opacity: 0.5, depthWrite: false }));
          pm.position.copy(m.position).addScaledVector(ms.dir, -2); g.scene.add(pm); this.puffs.push({ m: pm, t: 0 });
        }
        if (boom || ms.t > 5) {
          if (boom) this._boom(g, boom);
          g.scene.remove(m); this.missiles.splice(i, 1);
        }
      }
    },
    tracers: [],
    updateFx(g, dt) {
      this.updateMissiles(g, dt);
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        const r = this.tracers[i]; r.t += dt; r.ln.material.opacity = Math.max(0, 0.95 - r.t * 5);
        if (r.t > 0.18) { g.scene.remove(r.ln); r.ln.material.dispose(); this.tracers.splice(i, 1); }
      }
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i]; f.t += dt;
        const k = f.t;
        f.ball.scale.setScalar(2 + k * 22); f.ball.material.opacity = Math.max(0, 0.95 - k * 0.9);
        f.smoke.scale.setScalar(3 + k * 14); f.smoke.position.y += dt * 6; f.smoke.material.opacity = Math.max(0, 0.7 - k * 0.18);
        if (k > 4) { g.scene.remove(f.ball); g.scene.remove(f.smoke); f.ball.geometry.dispose(); f.smoke.geometry.dispose(); this.fx.splice(i, 1); }
      }
    },

    // ---------------- 카메라 ----------------
    camera(g, dt) {
      const v = g.vehicle, m = v.mesh, cam = g.camera, I = g.input;
      if (!g.ui.isOpen()) {
        const sens = 0.0022 * ((HC.settings && HC.settings.sens) || 1);
        if (I.mdx || I.mdy) { v.camYaw -= I.mdx * sens; v.camPitch = clamp(v.camPitch - I.mdy * sens, -0.5, 0.9); v.camT = 2; }
        if (I.wheel) v.camDist = clamp(v.camDist + I.wheel * 2.5, 12, 80);
      }
      v.camT -= dt;
      if (v.camT <= 0) { const k = Math.min(1, dt * 1.5); v.camYaw -= v.camYaw * k; v.camPitch -= v.camPitch * k; }
      if (g.firstPerson) {
        const sc = v.M.scale;
        const eye = new V3(0, 3.05 * sc, 7.2 * sc); // 조종석 창 앞 (기수 안쪽은 보이지 않음)
        m.updateMatrixWorld(); eye.applyQuaternion(m.quaternion).add(m.position);
        cam.position.copy(eye);
        const q = m.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI));
        q.multiply(new T.Quaternion().setFromEuler(new T.Euler(v.camPitch * 0.8, v.camYaw, 0, 'YXZ')));
        cam.quaternion.copy(q);
        g.yaw = v.yawJ + Math.PI;
        return;
      }
      const head = v.yawJ + v.camYaw, el = 0.2 + v.camPitch + (v.air ? -v.pitch * 0.5 : 0);
      const want = new V3(-Math.sin(head) * Math.cos(el), Math.sin(el), -Math.cos(head) * Math.cos(el)).multiplyScalar(v.camDist);
      if (!v.camOff) v.camOff = want.clone();
      v.camOff.lerp(want, Math.min(1, dt * 4));
      const p = m.position;
      const tgt = new V3(p.x, p.y + 3 * v.M.scale, p.z);
      cam.position.copy(tgt).add(v.camOff);
      const W = g.world, gy = W && W.groundAt ? W.groundAt(cam.position.x, cam.position.z) : 0;
      if (cam.position.y < gy + 1.5) cam.position.y = gy + 1.5;
      cam.lookAt(tgt.x + Math.sin(v.yawJ) * 6, tgt.y, tgt.z + Math.cos(v.yawJ) * 6);
      g.yaw = v.yawJ + Math.PI;
    },

    // ---------------- 엔진 소리 ----------------
    audio(on, thr, speed) {
      const S = HC.sound; if (!S || !S.bus) return;
      if (!on && !this.au) return;
      const B = S.bus(); if (!B) return;
      const c = B.ctx;
      if (!this.au) {
        const src = c.createBufferSource(); src.buffer = B.noise; src.loop = true;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.7;
        const gn = c.createGain(); gn.gain.value = 0;
        src.connect(bp); bp.connect(gn); gn.connect(B.sfx); src.start();
        const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 260;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
        const og = c.createGain(); og.gain.value = 0;
        osc.connect(lp); lp.connect(og); og.connect(B.sfx); osc.start();
        this.au = { bp, gn, osc, og };
      }
      const t = c.currentTime, A = this.au;
      thr = thr || 0; speed = speed || 0;
      A.gn.gain.setTargetAtTime(on ? 0.05 + thr * 0.14 + Math.min(0.06, speed * 0.0004) : 0, t, 0.25);
      A.bp.frequency.setTargetAtTime(380 + thr * 900 + speed * 2, t, 0.3);
      A.og.gain.setTargetAtTime(on ? 0.004 + thr * 0.016 : 0, t, 0.25);
      A.osc.frequency.setTargetAtTime(200 + thr * 520, t, 0.3);
    },

    hud(g) {
      const v = g.vehicle, vh = HC.$('h-vehicle'); if (!vh) return;
      const M = v.M, rec = v.jet, W = g.world, p = v.mesh.position;
      const alt = Math.max(0, Math.round(p.y - this.groundAt(W, p.x, p.z, p.y)));
      vh.classList.remove('hidden');
      let hint = '';
      if (v.crashed) hint = '💥 추락!';
      else if (!v.air && v.speed >= M.vr) hint = '<b style="color:#fde047">이륙 가능! W 로 기수 올리기</b>';
      else if (!v.air && v.speed < 1) hint = 'Shift(또는 W) 추력 올리기 · A/D 방향 · F 내리기';
      else if (v.air && alt < 60 && v.vs < 0) hint = `착륙: 하강 ${Math.round(-v.vs)}m/s ${-v.vs > 8 ? '<b style="color:#f87171">너무 빨라요! W</b>' : '좋아요'} · 날개 수평`;
      else if (v.air) hint = 'W 기수 올리기 · S 기수 내리기 · A/D 선회 · Shift/Space 추력' + (M.fighter ? ' · 좌클릭/Ctrl 기관포 · 우클릭/Q 미사일' : '');
      vh.innerHTML = `${M.emoji} <b>${M.name}</b> · ${Math.round(Math.abs(v.speed) * 3.6)} km/h · 고도 ${alt} m · 추력 ${Math.round(v.thr * 100)}% · ⛽ ${rec.fuel.toFixed(0)}%${v.air ? ' · ✈️ 비행 중' : ' · 🛞 지상'}<div style="font-size:12px;opacity:.85;margin-top:2px">${hint}</div>`;
    }
  };

  // ---------------- 게임에 붙이기 ----------------
  const GP = HC.Game.prototype, LP = HC.Life.prototype;
  const isJet = (g) => g.vehicle && g.vehicle.kind === 'jet';

  const _uv = GP.updateVehicle;
  GP.updateVehicle = function (dt) { if (isJet(this)) { J.update(this, dt); return; } return _uv.call(this, dt); };
  const _uc = GP.updateCamera;
  GP.updateCamera = function (dt) { if (isJet(this)) { J.camera(this, dt); return; } return _uc.call(this, dt); };
  const _tv = GP.toggleVehicle;
  GP.toggleVehicle = function () { if (isJet(this)) { J.exit(this); return; } return _tv.call(this); };
  const _lw = GP.loadWorld;
  GP.loadWorld = function (id) {
    if (isJet(this)) { const v = this.vehicle; if (v.mesh.parent) v.mesh.parent.remove(v.mesh); this.vehicle = null; this.player.root.visible = true; J.audio(false); }
    const r = _lw.call(this, id);
    try { J.sync(this, true); } catch (e) { console.error(e); }
    return r;
  };
  const _st = GP.step;
  GP.step = function (dt) {
    if (this.state === 'play' && this.world) J.sync(this, false);
    _st.call(this, dt);
    if (this.state !== 'play') return;
    J.updateFx(this, Math.min(dt, 0.1));
    if (isJet(this)) {
      J.cannon(this, Math.min(dt, 0.1));
      J.missile(this, Math.min(dt, 0.1));
      J.hud(this);
      // 하늘에서는 더 멀리 보이게 (안개를 고도에 맞춰 밀어냄)
      const v = this.vehicle, f = this.scene && this.scene.fog;
      if (f && !this.interior) { const alt = Math.max(0, v.mesh.position.y); f.far = Math.max(f.far, Math.min(2300, 600 + alt * 3)); f.near = Math.max(f.near, Math.min(600, 90 + alt)); }
    } else if (J.au) J.audio(false);
  };
  // 차 엔진 소리는 끄고 제트 소리만 (속도 0 으로 보여 줌)
  if (HC.sound && HC.sound.update) {
    const _su = HC.sound.update;
    HC.sound.update = function (dt, g) {
      if (g && isJet(g)) { const v = g.vehicle, sp = v.speed; v.speed = 0; try { return _su.call(this, dt, g); } finally { v.speed = sp; } }
      return _su.call(this, dt, g);
    };
  }
  // 저장: 비행 중이면 전용기는 격납고로, 나는 격납고 앞에 저장
  const _sv = LP.save;
  LP.save = function () {
    const g = this.g;
    if (!isJet(g)) return _sv.apply(this, arguments);
    const v = g.vehicle, m = v.mesh, rec = v.jet, pos0 = g.pos.clone();
    let spot;
    if (v.air || v.crashed) {
      const sl = J.freeSlot(g, rec) || rec.at; if (sl) rec.at = sl;
      const hp = J.hangar(g); spot = hp && hp.data.out ? hp.data.out : g._exitSpot(m);
    } else {
      rec.at = { world: g.worldId, x: m.position.x, z: m.position.z, rotY: m.rotation.y };
      spot = g._exitSpot(m);
    }
    g.vehicle = null;
    g.pos.set(spot.x, J.groundAt(g.world, spot.x, spot.z), spot.z);
    try { return _sv.apply(this, arguments); } finally { g.vehicle = v; g.pos.copy(pos0); }
  };

  // ---------------- 메뉴 ----------------
  const S = LP.services = LP.services || {};
  const el = (t, c, h) => HC.el(t, c, h);
  S.jethangar = function (p) { HC.jetHangarMenu.call(this, p); };
  S.myjet = function (p) {
    const rec = J.jets(this.s).find((j) => j.uid === (p.data && p.data.uid));
    if (rec) HC.myJetMenu.call(this, rec);
  };
  // 🎁 비밀 코드(격납고 창 오른쪽 아래 보이지 않는 칸에 입력) → 전용기 구매·연료·비행 모두 공짜
  const SECRET = '꽃미남윤호';
  const cost = (life, n) => (life.s.jetFree ? 0 : n);
  const payJ = (life, n, why) => (cost(life, n) <= 0 ? true : life.pay(n, why));
  const refuel = (life, rec) => {
    const need = Math.ceil(100 - rec.fuel); if (need <= 0) { life.g.ui.toast('⛽ 이미 가득 차 있어요', 2); return; }
    if (!payJ(life, need * FUEL_PRICE, '전용기 항공유')) return;
    rec.fuel = 100; life.g.ui.toast(`⛽ 항공유를 가득 채웠어요 (${HC.won(cost(life, need * FUEL_PRICE))})`, 3);
  };
  HC.jetHangarMenu = function (p) {
    const life = this, g = this.g, ui = g.ui, s = this.s, jets = J.jets(s);
    ui.open({
      id: 'jethangar', title: '✈️ 하루 전용기 격납고', wide: true, sub: `현금 ${HC.won(s.money)} · 내 전용기 ${jets.length}/3대 · ${s.jetFree ? '🎁 모든 전용기 무료' : '활주로는 격납고 서쪽 유도로 → 활주로'}`,
      render(b, panel) {
        b.innerHTML = '';
        if (jets.length) {
          b.appendChild(el('h3', null, '🛩️ 내 전용기'));
          for (const rec of jets) {
            const M = MODELS[rec.model] || MODELS.hj7;
            const inH = rec.at && rec.at.world === 'korea' && rec.at.x != null && J.hangar(g) && J.hangar(g).data.slots.some((sl) => Math.hypot(sl.x - rec.at.x, sl.z - rec.at.z) < 8);
            const where = !rec.at || rec.at.world !== 'korea' ? `🌍 ${((D().countries || {})[rec.at && rec.at.world] || {}).name || '해외'} 공항에 있어요` : rec.at.x == null ? '격납고 대기' : inH ? '🏠 격납고' : `📍 밖에 세워 둠 (${Math.round(rec.at.x)}, ${Math.round(rec.at.z)})`;
            const r = el('div', 'row', `<span>${M.emoji} <b>${M.name}</b> · ⛽ ${rec.fuel.toFixed(0)}% · ${where}</span>`);
            const bf = el('button', 'btn small', `⛽ 급유 ${HC.won(Math.ceil(100 - rec.fuel) * FUEL_PRICE)}`); bf.disabled = rec.fuel >= 99.5;
            bf.onclick = () => { refuel(life, rec); HC.jetHangarMenu.call(life, p); };
            r.appendChild(bf);
            if (rec.at && rec.at.world === 'korea' && !inH && !(g.vehicle && g.vehicle.jet === rec)) {
              const bt = el('button', 'btn small', `🚚 격납고로 견인 ${HC.won(500000)}`);
              bt.onclick = () => { const sl = J.freeSlot(g, rec); if (!sl) { ui.toast('격납고 자리가 없어요'); return; } if (!payJ(life, 500000, '전용기 견인')) return; rec.at = sl; J.sync(g, true); ui.toast('🚚 격납고로 옮겨 놨어요', 3); HC.jetHangarMenu.call(life, p); };
              r.appendChild(bt);
            }
            b.appendChild(r);
          }
        }
        b.appendChild(el('h3', null, '🛒 전용기 구매'));
        const grid = el('div', 'grid');
        for (const id in MODELS) {
          const M = MODELS[id];
          const card = el('div', 'card', `<div class="em">${M.emoji}</div><div class="nm">${M.name}</div><div class="ds">${M.desc}<br>최고 ${Math.round(M.vmax * 3.6)}km/h · 이륙 ${Math.round(M.vr * 3.6)}km/h<br>해외 비행 연료비 ${HC.won(cost(life, M.tripFee))}</div><div class="pr">${s.jetFree ? '🎁 무료' : HC.won(M.price)}</div>`);
          const bb = el('button', 'btn small primary', '구매'); bb.disabled = (!s.jetFree && s.money < M.price) || jets.length >= 3; // 무료 코드면 빚이 있어도 받을 수 있음
          bb.onclick = () => {
            if (jets.length >= 3) { ui.toast('격납고에 3대까지만 둘 수 있어요'); return; }
            ui.confirm('전용기 구매', `${M.emoji} <b>${M.name}</b>을(를) ${s.jetFree ? '무료로 받을까요?' : HC.won(M.price) + '에 살까요?'}<br>격납고에 세워 두고, 옆에서 E 로 조종하거나 해외로 바로 날아갈 수 있어요.`, () => {
              const at = J.freeSlot(g); if (!at) { ui.toast('격납고 자리가 없어요'); return; }
              if (!payJ(life, M.price, M.name + ' 구매')) return;
              const rec = { uid: 'jet' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), model: id, fuel: 100, hp: 100, at, bought: g.clock.day };
              jets.push(rec);
              J.sync(g, true);
              if (HC.sound) HC.sound.play('levelup');
              ui.closeAll();
              ui.toast(`🎉 ${M.name} 구매! 격납고 안 전용기 옆에서 E`, 6);
            });
          };
          card.appendChild(bb); grid.appendChild(card);
        }
        b.appendChild(grid);
        // 오른쪽 아래 보이지 않는 코드 입력칸: 클릭하면 글자만 쓸 수 있음 (화면엔 아무것도 안 보임)
        const sec = el('div'); sec.style.cssText = 'display:flex;justify-content:flex-end;margin-top:-6px';
        const inp = document.createElement('input');
        inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', '');
        inp.style.cssText = 'width:180px;height:34px;opacity:0;border:0;outline:0;background:transparent;color:transparent;caret-color:transparent;cursor:default';
        const check = () => {
          if (!inp.value.replace(/\s/g, '').includes(SECRET)) { if (inp.value.length > 30) inp.value = ''; return; }
          inp.value = ''; inp.blur();
          if (s.jetFree) { ui.toast('🎁 이미 전용기가 모두 무료예요', 3); return; }
          s.jetFree = true; if (HC.sound) HC.sound.play('lottoWin');
          ui.toast('🎁 비밀 코드! 이제 모든 전용기 구매·급유·비행이 무료예요', 5);
          panel.setSub && panel.setSub(`현금 ${HC.won(s.money)} · 내 전용기 ${jets.length}/3대 · 🎁 모든 전용기 무료`);
          setTimeout(() => panel.refresh(), 0);
        };
        inp.addEventListener('input', check); inp.addEventListener('compositionend', () => setTimeout(check, 0));
        inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { check(); inp.value = ''; } if (e.key === 'Escape') inp.blur(); });
        sec.appendChild(inp); b.appendChild(sec);
      }
    });
  };
  HC.myJetMenu = function (rec) {
    const life = this, g = this.g, ui = g.ui, s = this.s, M = MODELS[rec.model] || MODELS.hj7;
    ui.open({
      id: 'myjet', title: `${M.emoji} ${M.name}`, sub: `⛽ 연료 ${rec.fuel.toFixed(0)}% · 현금 ${HC.won(s.money)}`,
      render(b) {
        b.innerHTML = '';
        const mk = (t, fn, dis) => { const x = el('button', 'btn big', t); x.disabled = !!dis; x.onclick = fn; b.appendChild(x); };
        mk('🛫 직접 조종하기', () => { ui.closeAll(); J.board(g, rec); }, rec.fuel <= 0);
        mk(`⛽ 급유 — ${HC.won(cost(life, Math.ceil(100 - rec.fuel) * FUEL_PRICE))}`, () => { refuel(life, rec); HC.myJetMenu.call(life, rec); }, rec.fuel >= 99.5);
        if (g.worldId !== 'korea') { mk(`🏠 이 전용기로 한국 귀국 — 연료비 ${HC.won(cost(life, M.tripFee))}`, () => J.flyHome(life, rec)); return; }
        b.appendChild(el('h3', null, `🌍 해외로 바로 비행 (항공권 없이 · 연료비 ${HC.won(cost(life, M.tripFee))})`));
        const C = D().countries || {}, grid = el('div', 'grid');
        for (const id in C) {
          const c = C[id], hours = Math.max(2, Math.round((c.hours || 10) * 0.8));
          const card = el('div', 'card', `<div class="em">${c.flag || '🌍'}</div><div class="nm">${c.name}${c.city ? ' · ' + c.city : ''}</div><div class="ds">전용기로 ${hours}시간</div>`);
          const go = el('button', 'btn small primary', '출발');
          go.onclick = () => {
            if (!payJ(life, M.tripFee, `${M.name} ${c.name} 비행 연료비`)) return;
            ui.closeAll();
            rec.at = { world: id, x: null };
            s.travel = { country: id, kind: 'trip', since: g.clock.day, jet: rec.uid };
            J.sync(g, true);
            life.fly(id, hours);
            setTimeout(() => ui.toast(`${M.emoji} 전용기로 도착! 전용기는 공항 앞에 세워 뒀어요 — 옆에서 E 로 조종하거나 "한국 귀국"`, 7), 400);
          };
          card.appendChild(go); grid.appendChild(card);
        }
        b.appendChild(grid);
      }
    });
  };
  // 해외에서 내 전용기로 한국에 돌아가기 (공항 창구 · 세워 둔 전용기 옆 E 둘 다)
  J.flyHome = function (life, rec) {
    const g = life.g, ui = g.ui, M = MODELS[rec.model] || MODELS.hj7, C = (D().countries || {})[g.worldId] || {}, hours = Math.max(2, Math.round((C.hours || 12) * 0.8));
    if (g.vehicle) { ui.toast('먼저 내리세요 (F)', 3); return; }
    if (!payJ(life, M.tripFee, `${M.name} 귀국 연료비`)) return;
    ui.closeAll();
    rec.at = { world: 'korea', x: null };
    life.s.travel = null;
    life.fly('korea', hours);
    setTimeout(() => ui.toast(`${M.emoji} 전용기는 하루국제공항 격납고에 세워 뒀어요`, 5), 400);
  };
  // 해외 공항: 내 전용기가 여기 있으면 "전용기로 귀국"
  const _ap = S.airport;
  if (_ap) {
    S.airport = function (p) {
      const life = this, g = this.g, ui = g.ui;
      const here = g.worldId !== 'korea' ? J.jets(this.s).filter((j) => j.at && j.at.world === g.worldId) : [];
      if (!here.length) return _ap.call(this, p);
      ui.open({
        id: 'jetairport', title: '✈️ 공항 — 내 전용기가 기다리고 있어요',
        render(b) {
          for (const rec of here) {
            const M = MODELS[rec.model] || MODELS.hj7, C = (D().countries || {})[g.worldId] || {}, hours = Math.max(2, Math.round((C.hours || 12) * 0.8));
            const x = el('button', 'btn big', `${M.emoji} ${M.name}로 귀국 — 연료비 ${HC.won(cost(life, M.tripFee))} · ${hours}시간`);
            x.onclick = () => J.flyHome(life, rec);
            b.appendChild(x);
          }
          const o = el('button', 'btn big', '🎫 일반 항공권 보기');
          o.onclick = () => { ui.closeAll(); _ap.call(life, p); };
          b.appendChild(o);
        }
      });
    };
  }
  // ⏸ ESC 일시정지: 일시정지 창이 열려 있으면 세상 전체(시간·차·사람·경찰·비행기·소리)가 멈춤
  const _pst = GP.step;
  GP.step = function (dt) {
    if (this.state === 'play' && this.ui.pausesTime()) { if (HC.sound && HC.sound.quiet) HC.sound.quiet(); this.ui.update(0); return; }
    return _pst.call(this, dt);
  };
})(window.HC);
