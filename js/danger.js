// =====================================================================
// 위험 · 사고 · 경찰
//  · 내 HP(❤️), 차에 치이면 속도에 따라 까짐 / 골절 / 입원
//  · 걸어 다닐 때 차를 통과하지 못함 (밀려남)
//  · 차로 사람을 치면 경찰차 출동 → 현장에 있으면 사고 처리, 벗어나면 뺑소니 수배
//  · 수배 중: 경찰차가 길을 따라 쫓아오며 총을 쏨 → 차 HP / 내 HP 감소
//  · 내 차 HP = 100 - 손상도, 0 이면 고장 (주유소에서 견인·수리)
//  · 총에 맞은 사람/경찰은 쓰러졌다가 다시 일어남 (g.onGunShot)
// main.js 뒤에 로드되어 HC.Game / HC.Life 프로토타입에 기능을 덧붙임
// =====================================================================
(function (HC) {
  'use strict';
  const T = THREE;
  const rand = (a, b) => a + Math.random() * (b - a);
  const INJ = {
    scrape: { name: '무릎 찰과상(까짐)', rank: 1, emoji: '🩹' },
    sprain: { name: '발목 염좌', rank: 1, emoji: '🩹' },
    fracture: { name: '다리 골절', rank: 2, emoji: '🦴' }
  };

  // ---------------- 경찰차 · 경찰관 모델 ----------------
  function makePoliceCar() {
    const m = HC.makeCar('sedan', 0xf8fafc);
    const len = m.userData.len || 4.4;
    const blue = new T.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 });
    for (const k of [-1, 1]) { const st = new T.Mesh(new T.BoxGeometry(0.04, 0.22, len * 0.75), blue); st.position.set(k * 0.93, 0.72, 0); m.add(st); }
    const bar = new T.Mesh(new T.BoxGeometry(1.1, 0.12, 0.28), new T.MeshStandardMaterial({ color: 0x222222 }));
    bar.position.set(0, 1.58, -0.2); m.add(bar);
    const red = new T.MeshBasicMaterial({ color: 0xff2020 }), blu = new T.MeshBasicMaterial({ color: 0x2060ff });
    const l1 = new T.Mesh(new T.BoxGeometry(0.48, 0.13, 0.26), red); l1.position.set(-0.28, 1.62, -0.2); m.add(l1);
    const l2 = new T.Mesh(new T.BoxGeometry(0.48, 0.13, 0.26), blu); l2.position.set(0.28, 1.62, -0.2); m.add(l2);
    m.userData.lights = [l1, l2];
    return m;
  }
  function makeOfficer(seed) {
    const look = Object.assign({}, HC.randomLook(HC.rng(seed)), { top: 0x1e3a8a, topStyle: 'shirt', bottom: 0x111827, bottomStyle: 'pants', shoes: 0x111111, hat: 0x111827, hatStyle: 'cap', outer: null, scarf: null });
    const P = HC.makePerson(look);
    const gun = new T.Mesh(new T.BoxGeometry(0.06, 0.12, 0.24), new T.MeshStandardMaterial({ color: 0x111111, metalness: 0.6, roughness: 0.4 }));
    gun.position.set(0.22, 1.25, 0.42); P.root.add(gun);
    return P;
  }

  // 털 수 있는 곳 (총을 든 채 E)
  const ROB = {
    atm: { label: 'ATM 부수기', min: 3e5, max: 8e5, dur: 6, lv: 2 },
    shop: { label: '계산대 털기', min: 5e5, max: 1.5e6, dur: 8, lv: 2 },
    menu: { label: '카운터 털기', min: 2e5, max: 8e5, dur: 7, lv: 2 },
    clothes: { label: '계산대 털기', min: 1e6, max: 3e6, dur: 9, lv: 2 },
    ticket: { label: '매표소 털기', min: 5e5, max: 1.5e6, dur: 8, lv: 2 },
    lotto: { label: '복권 판매대 털기', min: 3e5, max: 1e6, dur: 6, lv: 2 },
    bank: { label: '은행 금고 털기', min: 8e6, max: 3e7, dur: 16, lv: 3 },
    casino: { label: '카지노 금고 털기', min: 1.5e7, max: 5e7, dur: 18, lv: 3 }
  };
  HC.ROB = ROB;
  // ---------- 차 문 (열어서 엄폐) ----------
  const doorGlass = new T.MeshStandardMaterial({ color: 0x1c2530, roughness: 0.1, metalness: 0.6 });
  function carDoor(m) {
    if (m.userData.door) return m.userData.door;
    const body = m.children[0];
    let hw = 0.93, top = 1.45;
    if (body && body.geometry) { body.geometry.computeBoundingBox(); const bb = body.geometry.boundingBox; hw = Math.max(0.7, Math.min(1.2, Math.max(-bb.min.x, bb.max.x))); }
    const len = m.userData.len || 4.4, DL = Math.min(1.15, len * 0.27), hz = len * 0.08 + 0.45;
    const piv = new T.Group(); piv.position.set(-hw - 0.01, 0, hz);
    const panel = new T.Mesh(new T.BoxGeometry(0.07, 0.66, DL), body ? body.material : new T.MeshStandardMaterial({ color: 0x888888 }));
    panel.position.set(-0.035, 0.7, -DL / 2);
    const glass = new T.Mesh(new T.BoxGeometry(0.04, 0.4, DL * 0.85), doorGlass); glass.position.set(-0.035, 1.23, -DL / 2 + 0.06);
    piv.add(panel, glass); piv.visible = false; m.add(piv);
    return (m.userData.door = { piv, DL, hw, hz, a: 0, target: 0, top });
  }
  const OPEN = 1.1;
  function doorStep(m, dt) {
    const d = m.userData.door; if (!d) return;
    d.a += (d.target - d.a) * Math.min(1, dt * 7);
    if (Math.abs(d.target - d.a) < 0.01) d.a = d.target;
    d.piv.rotation.y = d.a; d.piv.visible = d.a > 0.03;
  }
  // 열린 문 → 월드 선분 {ax,az,bx,bz,y0,y1}
  function doorSeg(m) {
    const d = m.userData.door; if (!d || d.a < 0.5) return null;
    const r = m.rotation.y, Rx = Math.cos(r), Rz = -Math.sin(r), Fx = Math.sin(r), Fz = Math.cos(r);
    const hx = -d.hw, hz = d.hz, ex = hx - d.DL * Math.sin(d.a), ez = hz - d.DL * Math.cos(d.a);
    const P = m.position;
    return { ax: P.x + Rx * hx + Fx * hz, az: P.z + Rz * hx + Fz * hz, bx: P.x + Rx * ex + Fx * ez, bz: P.z + Rz * ex + Fz * ez, y0: P.y + 0.35, y1: P.y + 1.45 };
  }
  // 문 뒤 (차 옆) 자리: 차 기준 로컬 좌표 → 월드
  function behindDoor(m) {
    const d = carDoor(m), r = m.rotation.y, Rx = Math.cos(r), Rz = -Math.sin(r), Fx = Math.sin(r), Fz = Math.cos(r);
    const lx = -d.hw - 0.55, lz = d.hz - d.DL * 0.62;
    return { x: m.position.x + Rx * lx + Fx * lz, z: m.position.z + Rz * lx + Fz * lz };
  }
  // 2D 선분 교차: 교차하면 a→b 위의 비율 t, 아니면 -1
  function segX(ax, az, bx, bz, cx, cz, dx, dz) {
    const rX = bx - ax, rZ = bz - az, sX = dx - cx, sZ = dz - cz, den = rX * sZ - rZ * sX;
    if (Math.abs(den) < 1e-9) return -1;
    const t = ((cx - ax) * sZ - (cz - az) * sX) / den, u = ((cx - ax) * rZ - (cz - az) * rX) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
  }
  // 선분이 차(직사각형)를 지나면 비율 t, 아니면 -1
  function segCar(ax, az, bx, bz, cx, cz, rot, hw, hl) {
    const Rx = Math.cos(rot), Rz = -Math.sin(rot), Fx = Math.sin(rot), Fz = Math.cos(rot);
    const lx0 = (ax - cx) * Rx + (az - cz) * Rz, lz0 = (ax - cx) * Fx + (az - cz) * Fz;
    const lx1 = (bx - cx) * Rx + (bz - cz) * Rz, lz1 = (bx - cx) * Fx + (bz - cz) * Fz;
    let t0 = 0, t1 = 1;
    for (const [o, e, h] of [[lx0, lx1 - lx0, hw], [lz0, lz1 - lz0, hl]]) {
      if (Math.abs(e) < 1e-9) { if (o < -h || o > h) return -1; continue; }
      let a = (-h - o) / e, b = (h - o) / e; if (a > b) { const q = a; a = b; b = q; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1;
    }
    return t0;
  }

  class Danger {
    constructor(g) {
      this.g = g;
      this.group = new T.Group(); this.group.name = 'danger';
      this.police = [];      // {mesh, off(경찰관), x,z,rot,v, path,pi, mode, hp, ...}
      this.crime = null;     // 사고 현장 {x,z,kmh,t}
      this.wanted = 0;       // 0 없음 · 1 뺑소니 · 2 총기 · 3 경찰 공격
      this.lastKnown = null; this.lostT = 0;
      this.hitCd = 0; this.fx = []; this.shake = 0; this._seed = 1;
    }
    get s() { return this.g.life.s; }

    clear() {
      for (const p of this.police) { this.group.remove(p.mesh); if (p.off) this.group.remove(p.off.root); }
      this.police = []; this.crime = null; this.wanted = 0; this.lastKnown = null; this.lostT = 0;
      for (const f of this.fx) this.group.remove(f.m); this.fx = [];
      this._sirenStop();
    }

    // ================= 매 프레임 =================
    update(dt) {
      const g = this.g;
      if (g.state !== 'play' || !g.life.s) return;
      dt = Math.min(dt, 0.1);
      if (this._wid !== g.worldId) { this.clear(); this._wid = g.worldId; this._graph = null; }
      if (this.group.parent !== g.scene) g.scene.add(this.group);
      const s = this.s;
      if (s.hp == null) s.hp = 100;
      // HP 자연 회복 (골절이면 60 까지만)
      const inj = s.injury;
      const cap = inj && inj.type === 'fracture' && !inj.cast ? 60 : 100;
      if (s.hp < cap) s.hp = Math.min(cap, s.hp + dt * (inj ? 0.02 : 0.06));
      this.hitCd -= dt;
      this._prisonUpdate();
      this._doors(dt);
      this._robTick(dt);
      if (!g.interior) {
        if (!g.vehicle) this._footCollide();
        this._updatePolice(dt);
      } else if (this.wanted) {
        // 건물 안에 숨어 있으면 조금씩 잠잠해짐
        this.lostT += dt;
        if (this.lostT > 60) this._lose();
      }
      this._updateFx(dt);
      this._siren(dt);
      this._hud();
      if (this.shake > 0) { this.shake -= dt; const k = this.shake * 0.05; g.camera.position.x += rand(-k, k); g.camera.position.y += rand(-k, k); }
    }

    // ================= 걸을 때: 차 통과 막기 + 치이기 =================
    _carsNear(x, z, r) {
      const g = this.g, out = [];
      const T2 = g.traffic;
      if (T2) {
        for (const c of T2.cars) if (Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) out.push({ mesh: c.mesh, len: c.len, v: c.v, ref: c, px: c.x, pz: c.z, rot: c.rot });
        for (const c of T2.parked || []) if (c.placed && Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) out.push({ mesh: c.mesh, len: c.mesh.userData.len || 4.4, v: 0 });
      }
      for (const m of g.life.carMeshes.values()) if (m.parent && (!g.vehicle || g.vehicle.mesh !== m) && Math.abs(m.position.x - x) < r && Math.abs(m.position.z - z) < r) out.push({ mesh: m, len: m.userData.len || 4.4, v: 0 });
      for (const p of this.police) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) out.push({ mesh: p.mesh, len: p.mesh.userData.len || 4.4, v: Math.abs(p.v), ref: p, police: true });
      const bus = g.life._bus && g.life._bus.mesh;
      if (bus && bus.parent && Math.abs(bus.position.x - x) < r + 4 && Math.abs(bus.position.z - z) < r + 4) out.push({ mesh: bus, len: bus.userData.len || 10, v: g.life._bus.v || 0 });
      return out;
    }
    _footCollide() {
      const g = this.g, P = g.pos, R = 0.38;
      for (const c of this._carsNear(P.x, P.z, 9)) {
        const m = c.mesh, r = c.rot != null ? c.rot : m.rotation.y, cs = Math.cos(r), sn = Math.sin(r);
        const mx = c.px != null ? c.px : m.position.x, mz = c.pz != null ? c.pz : m.position.z;
        const dx = P.x - mx, dz = P.z - mz;
        let lz = dx * sn + dz * cs, lx = dx * cs - dz * sn;
        const hw = 1.0 + R, hl = c.len / 2 + R;
        if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
        if (P.y > m.position.y + 1.6) continue; // 차 지붕 위
        // 달리던 차에 치임
        if (c.v > 2.5 && this.hitCd <= 0) {
          this.hitCd = 2.5;
          const fx = Math.sin(r), fz = Math.cos(r);
          g.vel.set(fx * c.v * 0.5, 3.5, fz * c.v * 0.5);
          if (c.ref) { if (c.police) c.ref.v = 0; else { c.ref.v = 0; c.ref.hold = 3; } }
          this.hitByCar(c.v);
        }
        // 차 밖으로 밀어냄 (짧은 쪽으로)
        const ox = hw - Math.abs(lx), oz = hl - Math.abs(lz);
        if (ox < oz) lx += Math.sign(lx || 1) * (ox + 0.01); else lz += Math.sign(lz || 1) * (oz + 0.01);
        const nx = mx + lx * cs + lz * sn, nz = mz - lx * sn + lz * cs;
        if (!g._freeAt || g._freeAt(nx, nz, P.y)) { P.x = nx; P.z = nz; g.player.root.position.x = nx; g.player.root.position.z = nz; }
      }
    }

    // ================= 부상 · HP =================
    damage(n, why) {
      const s = this.s;
      s.hp = Math.max(0, s.hp - n);
      if (HC.sound) HC.sound.play('bump');
      this.shake = Math.max(this.shake, 0.25);
      this._flash();
      if (s.hp <= 0) this._down(why || '쓰러짐');
    }
    setInjury(type) {
      const s = this.s, cur = s.injury;
      if (cur && INJ[cur.type].rank >= INJ[type].rank) return;
      s.injury = { type, day: this.g.clock.day };
    }
    hitByCar(v) {
      const s = this.s, kmh = v * 3.6;
      s.mood = Math.max(0, s.mood - Math.min(20, kmh / 3));
      if (HC.sound) HC.sound.play(kmh > 20 ? 'crash' : 'bump');
      this.shake = 0.6; this._flash();
      if (kmh < 12) { s.hp = Math.max(1, s.hp - 5); this.g.ui.toast('🚗 차에 살짝 부딪혔어요. 조심!', 3); return; }
      if (kmh < 25) { this.setInjury('scrape'); s.hp = Math.max(1, s.hp - rand(15, 25)); this.g.ui.toast(`🩹 ${Math.round(kmh)}km/h 차에 치여 무릎이 까졌어요! (하루 지나면 낫거나, 병원 "타박상 치료")`, 6); return; }
      if (kmh < 45) {
        this.setInjury('fracture'); s.hp = Math.max(1, s.hp - rand(40, 55));
        this.g.ui.toast(`🦴 ${Math.round(kmh)}km/h 차에 치여 다리가 부러졌어요! 걷기가 느려져요 — 병원에서 "골절 깁스"를 받으세요`, 7);
        if (s.hp <= 0) this._down('교통사고');
        return;
      }
      s.hp = Math.max(0, s.hp - rand(70, 95));
      this.setInjury('fracture');
      this.admit(kmh > 70 || s.hp <= 0 ? 3 : 2, `${Math.round(kmh)}km/h 교통사고 중상`, true);
    }
    _down(why) {
      if (this.wanted) { this.arrest(true); return; }
      this.admit(2, why + ' — 의식을 잃었어요', true);
    }
    // 입원: 병원으로 옮겨 며칠 치료 (시간 흐름 + 병원비)
    admit(days, why, emergency) {
      const g = this.g, s = this.s, L = g.life;
      if (this._admitting) return;
      this._admitting = true;
      g.ui.toast(`🚑 ${why} — 구급차로 병원에 실려 가요`, 5);
      setTimeout(() => g.ui.fade(() => {
        try {
          this._leaveVehicle();
          if (g.interior) g.exitInterior();
          const hosp = (g.world.points || []).find((p) => p.kind === 'door' && p.data && p.data.type === 'hospital');
          if (hosp) g.enterInterior(hosp);
          g.clock.advance(days * 1440, (d) => L.onNewDay(d));
          const daily = 50000, op = emergency ? 600000 : 0, cost = daily * days + op;
          s.money -= cost; s.stats.spent += cost; if (L._log) L._log(-cost, '입원·수술비');
          s.hp = 100;
          if (s.injury && s.injury.type === 'fracture') { s.injury.cast = true; s.injury.healDay = g.clock.day + 4; }
          else s.injury = null;
          s.mood = Math.max(10, s.mood - 10);
          g.ui.toast(`🏥 ${days}일 동안 입원 치료를 받았어요 · 병원비 ${HC.won(cost)}${s.injury ? ' · 다리에 깁스를 했어요 (며칠 뒤 풀어요)' : ''}`, 7);
        } finally { this._admitting = false; }
      }, '🚑 병원으로 이송 중…'), 900);
    }
    _leaveVehicle() {
      const g = this.g;
      if (!g.vehicle) return;
      if (g.vehicle.kind === 'car') { g.vehicle.speed = 0; g.toggleVehicle(); }
      if (g.vehicle) { g.vehicle = null; g.player.root.visible = true; }
    }
    // 병원 진료 (services2 의 진료 버튼에서 부름)
    treat(t) {
      const s = this.s, inj = s.injury;
      s.hp = Math.min(100, s.hp + (t.heal || 0));
      if (t.id === 'tr_admit') s.hp = 100;
      if (!inj) return;
      if (t.id === 'tr_cast' && inj.type === 'fracture') { inj.cast = true; inj.healDay = this.g.clock.day + 4; this.g.ui.toast('🦴 깁스를 했어요. 4일 뒤면 다 나아요 (그동안 조금 느리게 걸어요)', 6); return; }
      if ((t.cures || []).includes(inj.type) || (t.id === 'tr_injury' && inj.type === 'scrape')) s.injury = null;
    }
    onNewDay(day) {
      const inj = this.s.injury;
      if (!inj) return;
      if ((inj.type === 'scrape' || inj.type === 'sprain') && day - inj.day >= 1) { this.s.injury = null; this.g.ui.toast('🩹 까진 상처가 다 나았어요', 4); }
      else if (inj.type === 'fracture' && inj.cast && day >= inj.healDay) { this.s.injury = null; this.g.ui.toast('🦴 깁스를 풀었어요. 다리가 다 나았어요!', 5); }
    }
    speedMul() {
      const inj = this.s && this.s.injury;
      if (!inj) return 1;
      if (inj.type === 'fracture') return inj.cast ? 0.7 : 0.45;
      return 0.9;
    }

    // ================= 사람을 치거나 쏨 =================
    hitPerson(p, kmh, how) {
      if (p.down > 0) return;
      p.down = 45; p.downRot = Math.random() * Math.PI * 2;
      if (HC.sound) HC.sound.play(how === 'gun' ? 'bump' : 'crash');
      this.s.mood = Math.max(0, this.s.mood - 15);
      if (how === 'gun') { this.raiseWanted(2, '🚨 총기 사용 신고! 경찰이 출동합니다'); return; }
      if (this.wanted) { this.raiseWanted(this.wanted, null); return; }
      // 교통사고 신고 → 경찰차 출동. 현장에 있으면 사고 처리, 떠나면 뺑소니
      this.crime = { x: p.x, z: p.z, kmh, t: 0 };
      this.g.ui.toast(`🚑 사람을 쳤어요 (${Math.round(kmh)}km/h)! 경찰이 출동합니다 — 현장을 떠나면 뺑소니예요`, 7);
      this._dispatch(1, this.crime);
    }
    raiseWanted(level, msg) {
      const was = this.wanted;
      this.wanted = Math.max(this.wanted, level);
      this.lostT = 0;
      const me = this._me(); this.lastKnown = { x: me.x, z: me.z };
      if (msg && this.wanted > was) this.g.ui.toast(msg, 6);
      this.crime = null;
      for (const p of this.police) if (p.mode !== 'leave') p.mode = 'chase';
      const need = Math.min(4, this.wanted + 1) - this.police.filter((p) => p.mode !== 'leave' && p.hp > 0).length;
      if (need > 0) this._dispatch(need, null);
    }
    _me() { const g = this.g; if (g.interior && g.interiorFrom) return g.interiorFrom; return g.vehicle ? g.vehicle.mesh.position : g.pos; }

    // ================= 도로 그래프 (경찰차 길찾기) =================
    _buildGraph() {
      const TR = this.g.traffic; if (!TR || !TR.roads || !TR.roads.length) return null;
      const pos = new Map(), adj = new Map();
      TR.roads.forEach((R) => {
        const a = TR.key(R.x0, R.z0), b = TR.key(R.x1, R.z1);
        if (!pos.has(a)) pos.set(a, { x: R.x0, z: R.z0 }); if (!pos.has(b)) pos.set(b, { x: R.x1, z: R.z1 });
        if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []);
        const L = Math.hypot(R.x1 - R.x0, R.z1 - R.z0);
        adj.get(a).push({ k: b, L }); adj.get(b).push({ k: a, L });
      });
      return { pos, adj };
    }
    _nearestNode(x, z, minD) {
      const G = this._graph; let best = null, bd = 1e18;
      for (const [k, p] of G.pos) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd && d >= (minD || 0)) { bd = d; best = k; } }
      return best;
    }
    _path(fx, fz, tx, tz) {
      const G = this._graph; if (!G) return [{ x: tx, z: tz }];
      const s0 = this._nearestNode(fx, fz), t0 = this._nearestNode(tx, tz);
      if (!s0 || !t0) return [{ x: tx, z: tz }];
      const gS = new Map([[s0, 0]]), came = new Map(), open = [s0], closed = new Set();
      const h = (k) => { const p = G.pos.get(k), q = G.pos.get(t0); return Math.hypot(p.x - q.x, p.z - q.z); };
      let guard = 0;
      while (open.length && guard++ < 4000) {
        let bi = 0; for (let i = 1; i < open.length; i++) if (gS.get(open[i]) + h(open[i]) < gS.get(open[bi]) + h(open[bi])) bi = i;
        const cur = open.splice(bi, 1)[0];
        if (cur === t0) break;
        closed.add(cur);
        for (const e of G.adj.get(cur) || []) {
          if (closed.has(e.k)) continue;
          const ng = gS.get(cur) + e.L;
          if (!gS.has(e.k) || ng < gS.get(e.k)) { gS.set(e.k, ng); came.set(e.k, cur); if (!open.includes(e.k)) open.push(e.k); }
        }
      }
      const pts = []; let k = t0;
      if (k !== s0 && !came.has(k)) return [G.pos.get(s0), { x: tx, z: tz }];
      while (k) { pts.unshift(G.pos.get(k)); if (k === s0) break; k = came.get(k); }
      pts.push({ x: tx, z: tz });
      return pts.map((p) => ({ x: p.x, z: p.z }));
    }
    _losClear(ax, az, bx, bz) {
      const C = this.g.world.colliders, q = [], d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2.5);
      for (let i = 1; i < n; i++) {
        const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
        for (const c of C.query(x - 0.6, x + 0.6, z - 0.6, z + 0.6, q)) if (c.tag !== 'walk' && c.tag !== 'trigger' && c.tag !== 'ice' && c.tag !== 'water' && c.y1 > 0.6 && c.y0 < 1.6 && x > c.x0 - 0.6 && x < c.x1 + 0.6 && z > c.z0 - 0.6 && z < c.z1 + 0.6) return false;
      }
      return true;
    }

    // ================= 경찰 출동 =================
    _dispatch(n, scene) {
      const g = this.g;
      if (!this._graph) this._graph = this._buildGraph();
      if (!this._graph) return;
      const tgt = scene || this.lastKnown || this._me();
      for (let i = 0; i < n; i++) {
        // 보이지 않을 만큼 떨어진 교차로에서 출발 (170~320m)
        const cand = [];
        for (const [k, p] of this._graph.pos) { const d = Math.hypot(p.x - tgt.x, p.z - tgt.z); if (d > 170 && d < 320) cand.push(p); }
        let sp = cand.length ? cand[Math.floor(Math.random() * cand.length)] : this._graph.pos.get(this._nearestNode(tgt.x, tgt.z, 60));
        if (!sp) return;
        const mesh = makePoliceCar();
        mesh.position.set(sp.x, 0, sp.z);
        this.group.add(mesh);
        const pc = { mesh, x: sp.x, z: sp.z, rot: Math.atan2(tgt.x - sp.x, tgt.z - sp.z), v: 0, hp: 100, mode: scene ? 'respond' : 'chase', path: null, pi: 0, replan: 0, shootT: rand(1, 2), off: null, offDown: 0, stuck: 0 };
        mesh.rotation.y = pc.rot;
        this.police.push(pc);
      }
    }
    _updatePolice(dt) {
      const g = this.g, me = this._me();
      // 사고 현장: 경찰 오기 전에 80m 넘게 떠나면 뺑소니
      if (this.crime) {
        this.crime.t += dt;
        const d = Math.hypot(me.x - this.crime.x, me.z - this.crime.z);
        if (d > 80) this.raiseWanted(1, '🚨 뺑소니! 경찰이 쫓아옵니다 — 경찰서에 자수하거나 멀리 따돌리세요');
      }
      // 수배: 가까운 경찰이 있으면 위치가 알려짐, 없으면 따돌리는 중
      if (this.wanted) {
        let near = 1e9;
        for (const p of this.police) if (p.mode === 'chase' && p.hp > 0) near = Math.min(near, Math.hypot(p.x - me.x, p.z - me.z));
        if (near < 130) { this.lastKnown = { x: me.x, z: me.z }; this.lostT = 0; }
        else { this.lostT += dt; if (this.lostT > 30) this._lose(); }
        const need = Math.min(4, this.wanted + 1) - this.police.filter((p) => p.mode === 'chase' && p.hp > 0).length;
        this._reinT = (this._reinT || 0) - dt;
        if (need > 0 && this._reinT <= 0) { this._reinT = 12; this._dispatch(1, null); }
      }
      const blink = Math.floor(performance.now() / 180) % 2;
      for (let i = this.police.length - 1; i >= 0; i--) {
        const p = this.police[i];
        if (!p) continue; // 체포·입원으로 경찰이 한꺼번에 철수한 경우
        p.mesh.userData.lights[0].visible = !!blink; p.mesh.userData.lights[1].visible = !blink;
        if (p.mode === 'leave') {
          const d = Math.hypot(p.x - me.x, p.z - me.z);
          if (d > 260 || (p.path && p.pi >= p.path.length)) { this.group.remove(p.mesh); if (p.off) this.group.remove(p.off.root); this.police.splice(i, 1); continue; }
        }
        this._drivePolice(p, dt, me);
      }
    }
    _drivePolice(p, dt, me) {
      const g = this.g;
      const target = p.mode === 'respond' && this.crime ? this.crime : p.mode === 'chase' ? (this.lastKnown || me) : null;
      const distMe = Math.hypot(p.x - me.x, p.z - me.z);
      if (p.hp <= 0) { p.v = 0; this._officer(p, dt, me, distMe); this._smoke(p, dt); return; }
      // 길 계획
      p.replan -= dt;
      if (target && (!p.path || (p.replan <= 0 && Math.hypot(target.x - (p.tgtX || 0), target.z - (p.tgtZ || 0)) > 15))) {
        p.replan = 3; p.tgtX = target.x; p.tgtZ = target.z;
        p.path = this._path(p.x, p.z, target.x, target.z); p.pi = 0;
        // 이미 지나온 교차로는 건너뜀 (되돌아가지 않게)
        while (p.pi < p.path.length - 1) {
          const a = p.path[p.pi], b = p.path[p.pi + 1];
          if (Math.hypot(a.x - p.x, a.z - p.z) < 8 || (p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z) > 0) p.pi++; else break;
        }
      }
      if (p.mode === 'leave' && !p.path) { const far = this._graph && this._graph.pos.get(this._nearestNode(p.x + (p.x - me.x) * 3, p.z + (p.z - me.z) * 3)); p.path = this._path(p.x, p.z, far ? far.x : p.x + 300, far ? far.z : p.z); p.pi = 0; }
      // 목표 지점: 가깝고 막힘이 없으면 바로, 아니면 길 따라
      let gx, gz, stopAt = 0;
      const tgtD = target ? Math.hypot(target.x - p.x, target.z - p.z) : 1e9;
      if (target && tgtD < 50 && this._losClear(p.x, p.z, target.x, target.z)) { gx = target.x; gz = target.z; stopAt = p.mode === 'respond' ? 9 : (g.vehicle ? 10 : 14); }
      else if (p.path && p.pi < p.path.length) {
        const w = p.path[p.pi]; gx = w.x; gz = w.z;
        if (Math.hypot(gx - p.x, gz - p.z) < 7) p.pi++;
      } else { gx = p.x; gz = p.z; }
      const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz);
      let want = Math.atan2(dx, dz), da = want - p.rot; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      let tv = p.mode === 'leave' ? 14 : 22;
      if (Math.abs(da) > 0.5) tv = 7;
      if (stopAt) tv = Math.min(tv, Math.max(0, (d - stopAt) * 1.2));
      if (d < 1) tv = 0;
      // 경찰관이 내려서 문 뒤에 숨어 있는 동안은 차를 세워 둠 (멀어지면 다시 타고 쫓아감)
      const door = carDoor(p.mesh);
      if (p.deployed) {
        if (p.mode === 'leave' || distMe > 42 || (g.vehicle && Math.abs(g.vehicle.speed) > 6 && distMe > 22)) { p.deployed = false; door.target = 0; }
        else tv = 0;
      }
      if (!p.deployed && door.a > 0.08) tv = 0; // 문 닫힐 때까지 출발 안 함
      // 앞에 차(일반 차/내 차)가 있으면 속도 줄임
      const fx = Math.sin(p.rot), fz = Math.cos(p.rot);
      const TR = g.traffic;
      if (TR) for (const c of TR.cars) { const ax = c.x - p.x, az = c.z - p.z; if (Math.abs(ax) > 14 || Math.abs(az) > 14) continue; const ah = ax * fx + az * fz, lat = Math.abs(ax * fz - az * fx); if (ah > 0 && ah < 9 && lat < 2.2) tv = Math.min(tv, Math.max(2, (ah - 5) * 1.5)); }
      p.v += HC.clamp(tv - p.v, -18 * dt, 7 * dt);
      if (p.v > 1) p.rot += HC.clamp(da, -2.2 * dt, 2.2 * dt) * Math.min(1, p.v / 5);
      const nx = p.x + Math.sin(p.rot) * p.v * dt, nz = p.z + Math.cos(p.rot) * p.v * dt;
      // 내 차와 겹치지 않게
      if (!(g.vehicle && g.vehicle.mesh && Math.hypot(nx - g.vehicle.mesh.position.x, nz - g.vehicle.mesh.position.z) < 4.6)) { p.x = nx; p.z = nz; } else p.v = 0;
      p.mesh.position.set(p.x, g.world.groundAt ? Math.max(0, g.world.groundAt(p.x, p.z)) : 0, p.z);
      p.mesh.rotation.y = p.rot;
      for (const w of p.mesh.userData.wheels || []) w.children.forEach((m) => { m.rotation.x += p.v * dt / 0.35; });
      // 사고 현장 도착 → 사고 처리
      if (p.mode === 'respond' && this.crime && Math.hypot(p.x - this.crime.x, p.z - this.crime.z) < 14 && p.v < 1) this._settle(p);
      if (p.mode === 'chase') this._officer(p, dt, me, distMe);
    }
    // 사고 현장에서 처리: 치료비·합의금·벌금
    _settle(p) {
      const s = this.s, L = this.g.life, kmh = this.crime.kmh;
      const cost = Math.round((800000 + kmh * kmh * 900) / 10000) * 10000;
      s.money -= cost; s.stats.spent += cost; if (L._log) L._log(-cost, '교통사고 합의금·벌금');
      this.g.ui.toast(`👮 사고 처리 완료 — 피해자 치료비·합의금과 벌금 ${HC.won(cost)}. 현장을 지켜서 뺑소니는 아니에요.`, 8);
      this.crime = null;
      for (const q of this.police) { q.mode = 'leave'; q.path = null; }
    }
    // 경찰관: 차를 세우고 운전석 문을 연 뒤, 문 뒤에 숨었다가 고개를 내밀어 쏨 (달리는 차에서는 안 쏨)
    _officer(p, dt, me, distMe) {
      const g = this.g;
      if (!p.off) { p.off = makeOfficer(this._seed++); p.off.root.visible = false; this.group.add(p.off.root); }
      const O = p.off, door = carDoor(p.mesh);
      if (p.offDown > 0) { p.offDown -= dt; O.root.rotation.x = -Math.PI / 2; O.root.position.y = 0.3; if (p.offDown <= 0) { O.root.rotation.x = 0; } return; }
      if (!p.deployed && p.v < 0.5 && distMe < 40 && p.mode === 'chase') { p.deployed = true; door.target = OPEN; p.cov = rand(0.6, 1.2); p.peek = false; }
      if (!p.deployed && p.mode !== 'chase' && p.v < 0.5 && distMe < 30 && !g.vehicle) { p.deployed = true; door.target = OPEN; }
      const out = p.deployed && door.a > OPEN * 0.75;
      O.root.visible = out;
      if (!out) return;
      const bd = behindDoor(p.mesh);
      O.root.position.set(bd.x, p.mesh.position.y, bd.z);
      O.root.rotation.set(0, Math.atan2(me.x - bd.x, me.z - bd.z), 0);
      // 엄폐 ↔ 사격 번갈아
      p.cov -= dt;
      if (p.cov <= 0) { p.peek = !p.peek; p.cov = p.peek ? rand(1.0, 1.8) : rand(1.0, 2.2); if (p.peek) p.shootT = Math.min(p.shootT, rand(0.2, 0.5)); }
      const armed = this.wanted && p.mode === 'chase' && !this.s.prison;
      HC.animatePerson(O, dt, 0);
      if (armed && !p.peek) { // 문 뒤에 쪼그려 앉음
        O.hip.position.y = 0.55;
        for (const l of O.legs) { l.hp.rotation.x = -1.25; l.kn.rotation.x = 2.0; }
        O.torso.rotation.x = 0.35;
      } else if (armed) { for (const a of O.arms) { a.sh.rotation.x = -1.45; a.el.rotation.x = -0.1; } }
      p.crouch = armed && !p.peek;
      // 걸어서 도망 안 가고 가까이 서 있으면 체포
      if (!g.vehicle && Math.hypot(me.x - bd.x, me.z - bd.z) < 3.0) { this._arrestT = (this._arrestT || 0) + dt; if (this._arrestT > 2) { this._arrestT = 0; this.arrest(false); return; } } else this._arrestT = 0;
      // 사격: 수배 중일 때만 (체포·출소 뒤에는 새 범죄 전까지 안 쏨), 고개를 내밀었을 때만
      if (!armed || !p.peek) return;
      p.shootT -= dt;
      if (p.shootT <= 0 && distMe < 45 && this._losClear(bd.x, bd.z, me.x, me.z)) {
        p.shootT = rand(0.45, 0.9);
        const from = new T.Vector3(bd.x, p.mesh.position.y + 1.35, bd.z);
        const mv = g.vehicle ? Math.abs(g.vehicle.speed) : Math.hypot(g.vel.x, g.vel.z);
        const chance = HC.clamp(0.55 - distMe / 90 - mv / 35, 0.1, 0.5);
        let hit = Math.random() < chance;
        let to = new T.Vector3(me.x + (hit ? 0 : rand(-2.5, 2.5)), (g.vehicle ? g.vehicle.mesh.position.y : g.pos.y) + (hit ? 1.0 : rand(0.3, 2.2)), me.z + (hit ? 0 : rand(-2.5, 2.5)));
        if (hit && !g.vehicle) {
          const cv = this._coverBetween(from.x, from.z, me.x, me.z, p);
          if (cv) { hit = false; to = new T.Vector3(cv.x, cv.y, cv.z); this._spark(to, true); if (HC.sound && distMe < 30) HC.sound.play('bump'); if (!this._coverTip) { this._coverTip = true; g.ui.toast(`🛡️ ${cv.what}가 총알을 막았어요!`, 2); } }
        }
        this._tracer(from, to);
        this._gunSound(distMe);
        if (hit) {
          if (g.vehicle && g.vehicle.car) {
            const car = g.vehicle.car;
            car.damage = Math.min(100, (car.damage || 0) + rand(3, 6));
            if (HC.sound) HC.sound.play('bump');
            if (car.damage >= 100) g.ui.toast('💥 차가 총에 맞아 고장났어요! 내려서(F) 도망치거나 자수하세요', 5);
          } else if (g.vehicle) { this.damage(rand(4, 8), '총상'); }
          else this.damage(rand(5, 9), '총상');
        }
      }
    }
    // 경찰 총알을 막는 엄폐물: 열린 차 문(가까이 붙어 있을 때 85%) · 차(옆에 붙어 있을 때 75%)
    _coverBetween(ax, az, bx, bz, shooter) {
      const g = this.g, segs = [];
      const doors = [];
      for (const m of g.life.carMeshes.values()) if (m.parent) doors.push(m);
      for (const q of this.police) if (q !== shooter) doors.push(q.mesh);
      for (const m of doors) {
        const d = doorSeg(m); if (!d) continue;
        if (Math.hypot((d.ax + d.bx) / 2 - bx, (d.az + d.bz) / 2 - bz) > 2.2) continue;
        const t = segX(ax, az, bx, bz, d.ax, d.az, d.bx, d.bz);
        if (t >= 0 && Math.random() < 0.85) return { x: ax + (bx - ax) * t, y: (d.y0 + d.y1) / 2, z: az + (bz - az) * t, what: '차 문' };
      }
      for (const c of this._carsNear(bx, bz, 4)) {
        if (shooter && c.ref === shooter) continue;
        const m = c.mesh, hl = (c.len || 4.4) / 2, rot = c.rot != null ? c.rot : m.rotation.y, cx = c.px != null ? c.px : m.position.x, cz = c.pz != null ? c.pz : m.position.z;
        const t = segCar(ax, az, bx, bz, cx, cz, rot, 0.95, hl);
        if (t >= 0 && t < 0.98 && Math.random() < 0.75) return { x: ax + (bx - ax) * t, y: m.position.y + 0.9, z: az + (bz - az) * t, what: '차' };
      }
      return null;
    }
    // 차 문: 내 차는 X 로 열고 닫음 · 내릴 때 자동으로 열림
    _doors(dt) {
      const g = this.g;
      for (const m of g.life.carMeshes.values()) {
        const d = m.userData.door; if (!d) continue;
        if (g.vehicle && g.vehicle.mesh === m && Math.abs(g.vehicle.speed) > 2) d.target = 0;
        doorStep(m, dt);
      }
      for (const p of this.police) doorStep(p.mesh, dt);
      if (!g.interior && !g.vehicle && g.input && g.input.hit && g.input.hit('KeyX') && !g.ui.isOpen()) {
        let best = null, bd = 4;
        for (const m of g.life.carMeshes.values()) { if (!m.parent) continue; const d = Math.hypot(m.position.x - g.pos.x, m.position.z - g.pos.z); if (d < bd) { bd = d; best = m; } }
        if (best) { const d = carDoor(best); d.target = d.target > 0 ? 0 : OPEN; if (HC.sound) HC.sound.play('carDoor'); }
      }
    }
    // ================= 강도 =================
    _robTick(dt) {
      const R = this.robbing; if (!R) return;
      const g = this.g, s = this.s;
      const here = g.interior ? (g.interior.pointId || g.interior.type) : 'world';
      const far = Math.hypot(g.pos.x - R.p.x, g.pos.z - R.p.z) > 3.6;
      if (here !== R.where || far || !(g.gun && g.gun.equipped) || g.vehicle) {
        this.robbing = null;
        if (R.got > 0) g.life.earn(R.got, '💰 강도 (일부)');
        g.ui.toast(R.got > 0 ? `🏃 도중에 그만뒀어요 — ${HC.won(R.got)}만 챙겼어요` : '🏃 강도를 그만뒀어요', 4);
        return;
      }
      R.t += dt;
      const want = Math.round(R.total * Math.min(1, R.t / R.dur) / 1000) * 1000;
      R.got = want;
      if (R.t >= R.dur) {
        this.robbing = null;
        g.life.earn(R.total, '💰 강도');
        g.ui.toast(`💰 ${HC.won(R.total)}을 털었어요! 🚨 경찰이 오고 있어요 — 도망치세요`, 6);
        if (HC.sound) HC.sound.play('cash');
        s.stats.robberies = (s.stats.robberies || 0) + 1;
      }
    }
    rob(p) {
      const g = this.g, s = this.s, I = ROB[p.kind];
      if (!I || this.robbing) return;
      if (s.prison) return;
      if (!(g.gun && g.gun.equipped)) { g.ui.toast('🔫 총을 꺼내야(1) 털 수 있어요', 3); return; }
      const where = g.interior ? (g.interior.pointId || g.interior.type) : 'world';
      const key = g.interior ? where : `atm:${Math.round(p.x)},${Math.round(p.z)}`;
      s.robbed = s.robbed || {};
      if (s.robbed[key] != null && g.clock.day - s.robbed[key] < 3) { g.ui.toast('💸 얼마 전에 털린 곳이라 금고가 비어 있어요 (3일 뒤에 다시)', 4); return; }
      s.robbed[key] = g.clock.day;
      const total = Math.round((I.min + Math.random() * (I.max - I.min)) / 10000) * 10000;
      this.robbing = { p, t: 0, dur: I.dur, total, got: 0, where };
      this.raiseWanted(I.lv, I.lv >= 3 ? '🚨 무장 강도! 은행 경보가 울렸어요 — 특공대급 경찰이 출동합니다' : '🚨 강도 신고! 경찰이 출동합니다');
      this.lostT = -120; // 가게 안에 숨어도 금방 잠잠해지지 않음
      g.ui.toast(`🔫 "손 들어! 돈 내놔!" — ${I.label}: ${I.dur}초 동안 가까이서 버티세요`, 5);
      if (HC.sound) HC.sound.play(p.kind === 'atm' ? 'crash' : 'bell');
    }
    _lose() {
      this.g.ui.toast('😮‍💨 경찰을 따돌렸어요. 수배가 풀렸습니다', 5);
      this.wanted = 0; this.lastKnown = null; this.lostT = 0; this.crime = null;
      for (const p of this.police) { p.mode = 'leave'; p.path = null; }
    }
    // 체포(또는 쓰러짐): 수배 단계에 따라 형량(최대 7일) → 교도소에서 직접 지내거나 탈옥
    arrest(hurt) {
      const g = this.g, s = this.s, L = g.life;
      if (this._admitting) return;
      const days = { 1: 2, 2: 4, 3: 7 }[this.wanted] || 2;
      const fine = [0, 1000000, 3000000, 5000000][this.wanted] || 1000000;
      this.clear(); // 경찰 모두 철수 — 다시 범죄를 저지르기 전까지 쏘지 않음
      this._admitting = true;
      g.ui.toast(hurt ? '🚑 쓰러져서 경찰에 붙잡혔어요' : '👮 경찰에 체포됐어요', 5);
      setTimeout(() => g.ui.fade(() => {
        try {
          this._leaveVehicle();
          if (g.interior) g.exitInterior();
          if (g.gun && g.gun.equipped) g.gun.holster(true);
          s.money -= fine; s.stats.spent += fine; if (L._log) L._log(-fine, '벌금');
          if (hurt) { s.hp = Math.max(s.hp, 70); if (s.injury && s.injury.type === 'fracture') { s.injury.cast = true; s.injury.healDay = g.clock.day + 4; } }
          s.hp = Math.max(s.hp, 50);
          s.mood = Math.max(5, s.mood - 25);
          const pr = (g.world.points || []).find((p) => p.kind === 'door' && p.data && p.data.type === 'prison');
          if (!pr) { // 교도소가 없는 곳(해외): 유치장 하루
            g.clock.advance(1440, (d) => L.onNewDay(d));
            g.ui.toast(`⚖️ 유치장에서 하루를 보내고 벌금 ${HC.won(fine)}을 냈어요`, 7);
            return;
          }
          s.prison = { release: Math.round(this._now()) + days * 1440, days, tun: 0, caught: 0, strikes: 0, perKey: '', rollAt: 0, rollDone: true, mealKey: '', nightKey: '' };
          g.enterInterior(pr);
          g.ui.toast(`⚖️ 징역 ${days}일 선고! 벌금 ${HC.won(fine)}. 하루교도소 6번 감방에 수감됐어요 — 일과표대로 생활하며 버티거나, 교도관 몰래 땅굴을 파서 탈옥하세요`, 9);
        } finally { this._admitting = false; }
      }, '👮 재판 · 교도소로 이송 중…'), 900);
    }
    _now() { return this.g.clock.day * 1440 + this.g.clock.minute; }
    _prisonIn() { const it = this.g.interior; return it && it.type === 'prison' ? it : null; }
    _per() { return HC.prisonPeriod(this.g.clock.minute); }
    _zone() { return HC.prisonZoneOf(this.g.pos.x, this.g.pos.z); }
    // 교도관이 다른 구역으로 데려감
    _escort(zone, why) {
      const it = this._prisonIn(); if (!it) return;
      const sp = { mycell: it.ctx.mySpot, caf: { x: -14, z: 5 }, work: { x: 8, z: -8 }, yard: { x: 18, z: 5 } }[zone] || it.ctx.mySpot;
      const P = this.s.prison;
      P.strikes = (P.strikes || 0) + 1;
      P.release = Math.min(this._now() + 7 * 1440, P.release + 120);
      this.s.mood = Math.max(0, this.s.mood - 6);
      this.g.ui.fade(() => { this.g.placeAt({ x: sp.x, z: sp.z, rotY: Math.PI }); }, '👮 교도관에게 끌려가는 중…');
      this.g.ui.toast(`👮 ${why} — 교도관이 ${HC.PRISON_ZONE_NAME[zone]}(으)로 데려갔어요 · 벌점 (형기 +2시간)`, 6);
      if (HC.sound) HC.sound.play('fail');
    }
    // 매 프레임: 출소 · 무단 이탈 · 일과 점호 · 야간 순찰 · 땅굴 벽
    _prisonUpdate() {
      const g = this.g, s = this.s, P = s.prison;
      if (!!P !== !!this._uniform && g.life.applyOutfit) { this._uniform = !!P; g.life.applyOutfit(); } // 죄수복 입고 벗기
      if (!P) return;
      this.wanted = 0; this.crime = null;
      const it = this._prisonIn();
      if (this._now() >= P.release) {
        s.prison = null;
        if (it) g.exitInterior();
        g.ui.toast('🔓 형기를 마치고 출소했어요! 새 출발 해 봐요', 7);
        if (HC.sound) HC.sound.play('success');
        return;
      }
      if (!it && !this._admitting) {
        // 감옥 밖에 있으면(택시 등) 다시 감방으로
        const pr = (g.world.points || []).find((p) => p.kind === 'door' && p.data && p.data.type === 'prison');
        if (!pr) { s.prison = null; return; }
        if (g.vehicle) this._leaveVehicle();
        if (g.interior) g.exitInterior();
        g.enterInterior(pr);
        g.ui.toast('👮 교도관에게 붙잡혀 감방으로 돌아왔어요', 4);
        return;
      }
      if (!it) return;
      const T = it.ctx.tunnel;
      if (P.tun == null) { P.tun = T ? (P.dig || 0) / 100 * T.len : 0; if (it.ctx.setTunnel) it.ctx.setTunnel(P.tun); }
      // 땅굴: 판 만큼만 들어갈 수 있음
      if (T) {
        const pos = g.pos;
        if (Math.abs(pos.x - T.x) < T.w / 2 + 0.35 && pos.z < T.z0 + 0.35) {
          pos.z = Math.max(pos.z, T.z0 - P.tun + 0.35);
          if (pos.z < T.z0) pos.x = Math.max(T.x - T.w / 2 + 0.3, Math.min(T.x + T.w / 2 - 0.3, pos.x));
        }
      }
      if (this._admitting) return;
      const per = this._per(), key = g.clock.day + ':' + per.i, need = HC.PRISON_ZONE[per.act], zone = this._zone();
      // 일과가 바뀌면 점호: 30분 안에 그 방으로
      if (key !== P.perKey) {
        const first = !P.perKey;
        P.perKey = key; P.rollAt = this._now() + 30; P.rollDone = !need;
        if (need && !first) g.ui.toast(`📋 ${per.label} — ${HC.PRISON_ZONE_NAME[need]}(으)로 가세요 (30분 안에 점호)`, 6);
        else if (!need && !first) g.ui.toast(`📋 ${per.label} — 운동장·복도·감방 어디든 자유롭게`, 5);
        if (HC.sound && !first) HC.sound.play('bell');
        if (first) P.rollAt = this._now() + 45;
      } else if (!P.rollDone && this._now() >= P.rollAt) {
        P.rollDone = true;
        if (zone !== need) {
          if (zone === 'tunnel') { this._caught('점호에 나타나지 않아 땅굴이'); return; }
          this._escort(need, `${per.label} 점호에 빠져서`);
        } else g.ui.toast(`✅ ${per.label} 점호 통과`, 2);
      }
      // 소등 뒤 야간 순찰 점검 (23·1·3·5시)
      if (per.act === 'sleep') {
        const m = g.clock.minute;
        for (const mark of [1380, 60, 180, 300]) {
          if (m >= mark && m < mark + 20) {
            const nk = g.clock.day + ':' + mark;
            if (P.nightKey !== nk) {
              P.nightKey = nk;
              if (zone === 'tunnel') { this._caught('야간 순찰 때 침대가 비어 있어서 땅굴이'); return; }
              if (zone !== 'mycell') this._escort('mycell', '소등 후 감방 밖을 돌아다녀서');
              else g.ui.toast('🔦 교도관이 손전등으로 감방을 비추고 지나갔어요', 3);
            }
          }
        }
      }
    }
    _nextNightCheck() {
      const m = this.g.clock.minute;
      for (const mark of [60, 180, 300, 1380]) if (mark > m) return mark;
      return 60;
    }
    _left() { const m = Math.max(0, this.s.prison.release - this._now()); return `${Math.floor(m / 1440)}일 ${Math.floor(m % 1440 / 60)}시간`; }
    // 교도관에게 보이는지 (9m 안, 시야 70° 안) — 땅굴 깊이 들어가 있으면 안 보임
    _guardSees() {
      const it = this._prisonIn(); if (!it || !it.ctx.guards) return false;
      const P = this.g.pos;
      if (it.ctx.tunnel && P.z < it.ctx.tunnel.z0 - 0.6) return false;
      for (const gd of it.ctx.guards) {
        const R = gd.P.root, dx = P.x - R.position.x, dz = P.z - R.position.z, d = Math.hypot(dx, dz);
        if (d > 9) continue;
        const fx = Math.sin(R.rotation.y), fz = Math.cos(R.rotation.y);
        if ((dx * fx + dz * fz) / (d || 1) > Math.cos(70 * Math.PI / 180)) return true;
      }
      return false;
    }
    _caught(what) {
      const s = this.s, P = s.prison, g = this.g;
      P.tun = 0; P.dig = 0; P.caught++;
      P.release = Math.min(this._now() + 7 * 1440, P.release + 1440);
      const it = this._prisonIn();
      if (it) {
        if (it.ctx.setTunnel) it.ctx.setTunnel(0);
        if (this._zone() === 'tunnel' || this._zone() === 'mycell') g.placeAt({ x: it.ctx.mySpot.x, z: it.ctx.mySpot.z, rotY: Math.PI });
      }
      s.mood = Math.max(0, s.mood - 10);
      g.ui.toast(`🚨 ${what} 들켰어요! 땅굴을 시멘트로 메웠고 형기 +1일 (남은 형기 ${this._left()})`, 7);
      if (HC.sound) HC.sound.play('fail');
    }
    // 한 번 E = 숟가락으로 조금 파기
    dig() {
      const g = this.g, s = this.s, P = s.prison, it = this._prisonIn();
      if (!P || !it || !it.ctx.tunnel) return;
      const T = it.ctx.tunnel;
      if (P.tun >= T.len) { g.ui.toast('🕳️ 끝까지 팠어요! 사다리로 올라가 탈옥하세요', 3); return; }
      const now = performance.now();
      if (now - (this._digT || 0) < 700) return;
      this._digT = now;
      if (this._guardSees()) { this._caught('땅을 파다가 교도관에게'); return; }
      if (s.energy < 3) { g.ui.toast('😮‍💨 너무 지쳐서 못 파겠어요. 좀 자고 오세요', 3); return; }
      P.tun = Math.min(T.len, +(P.tun + 0.3).toFixed(2));
      s.energy = Math.max(0, s.energy - 1.2); s.hunger = Math.max(0, s.hunger - 0.3);
      g.clock.advance(4, (d) => g.life.onNewDay(d));
      it.ctx.setTunnel(P.tun);
      if (HC.sound) HC.sound.play('dig');
      if (P.tun >= T.len) { g.ui.toast('🕳️ 담장 밖 땅 밑까지 뚫었어요! 사다리로 올라가 탈옥하세요', 6); if (HC.sound) HC.sound.play('success'); }
      else g.ui.toast(`🥄 사각사각… 땅굴 ${P.tun.toFixed(1)} / ${T.len}m`, 1.2);
    }
    escape() {
      const g = this.g, s = this.s;
      s.prison = null;
      g.ui.fade(() => {
        if (g.interior) g.exitInterior();
        const o = g.world.prisonOut;
        if (o) g.placeAt({ x: o.x, z: o.z, rotY: Math.PI });
        this.raiseWanted(2, '🏃 탈옥 성공! 하지만 경찰이 쫓아옵니다 — 멀리 따돌리세요');
      }, '🕳️ 땅굴을 기어서…');
    }
    // 경찰서 민원실에서 자수
    surrender() {
      if (!this.wanted && !this.crime) return false;
      const s = this.s, L = this.g.life;
      const fine = this.crime ? 1500000 : ([0, 2000000, 7000000, 15000000][this.wanted] || 2000000);
      s.money -= fine; s.stats.spent += fine; if (L._log) L._log(-fine, '자수 · 벌금');
      this.wanted = 0; this.crime = null; this.lastKnown = null;
      for (const p of this.police) { p.mode = 'leave'; p.path = null; }
      this.g.ui.toast(`🙇 자수했어요. 벌금 ${HC.won(fine)}을 내고 수배가 풀렸어요`, 6);
      return true;
    }

    // ================= 총 맞기 판정 (gun.js 가 쏠 때마다 부름) =================
    onShot(origin, dir, info) {
      const g = this.g;
      if (g.interior) {
        const it = g.interior;
        if (!it.isHome && it.type !== 'gunshop' && it.type !== 'military' && !this.robbing && !this.s.prison) { this.raiseWanted(2, '🚨 건물 안 총성 신고! 경찰이 출동합니다'); this.lostT = -60; }
        return null;
      }
      const maxD = 180;
      // 벽에 막히는 거리
      let wallT = maxD;
      const C = g.world.colliders, q = [];
      if (info && info.wallDist != null) wallT = Math.min(maxD, info.wallDist); // gun.js 가 이미 벽까지 거리를 계산함
      else for (let t = 1; t < maxD; t += 0.8) {
        const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
        if (g.world.groundAt && y < g.world.groundAt(x, z) - 0.05) { wallT = t; break; }
        let hit = false;
        for (const c of C.query(x - 0.05, x + 0.05, z - 0.05, z + 0.05, q)) if (c.tag !== 'trigger' && c.tag !== 'water' && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 && y < c.y1) { hit = true; break; }
        if (hit) { wallT = t; break; }
      }
      let best = null, bt = wallT;
      // 사람(원기둥)
      const cyl = (px, py, pz, r, h, ref, kind) => {
        const ox = origin.x - px, oz = origin.z - pz;
        const a = dir.x * dir.x + dir.z * dir.z; if (a < 1e-6) return;
        const b = 2 * (ox * dir.x + oz * dir.z), c = ox * ox + oz * oz - r * r, disc = b * b - 4 * a * c;
        if (disc < 0) return;
        const t = (-b - Math.sqrt(disc)) / (2 * a);
        if (t < 0.3 || t >= bt) return;
        const y = origin.y + dir.y * t;
        if (y < py || y > py + h) return;
        bt = t; best = { ref, kind };
      };
      if (g.crowd) for (const p of g.crowd.people) if (p.P.root.visible && !(p.down > 0)) cyl(p.x, p.P.root.position.y, p.z, 0.32, 1.75, p, 'person');
      for (const pc of this.police) if (pc.off && pc.off.root.visible && !(pc.offDown > 0)) cyl(pc.off.root.position.x, pc.off.root.position.y, pc.off.root.position.z, 0.32, pc.crouch ? 1.1 : 1.8, pc, 'officer');
      // 열린 차 문 (경찰차·내 차)
      const doorHit = (m, ref) => {
        const d = doorSeg(m); if (!d) return;
        const far = 200, t2 = segX(origin.x, origin.z, origin.x + dir.x * far, origin.z + dir.z * far, d.ax, d.az, d.bx, d.bz);
        if (t2 < 0) return; const t = t2 * far; if (t < 0.3 || t >= bt) return;
        const y = origin.y + dir.y * t; if (y < d.y0 || y > d.y1) return;
        bt = t; best = { ref, kind: 'door' };
      };
      for (const pc of this.police) doorHit(pc.mesh, pc);
      for (const m of g.life.carMeshes.values()) if (m.parent) doorHit(m, null);
      // 차(상자)
      const box = (m, len, ref, kind) => {
        const r = m.rotation.y, cs = Math.cos(r), sn = Math.sin(r);
        const ox = origin.x - m.position.x, oz = origin.z - m.position.z, oy = origin.y - m.position.y;
        const lo = [ox * cs - oz * sn, oy, ox * sn + oz * cs], ld = [dir.x * cs - dir.z * sn, dir.y, dir.x * sn + dir.z * cs];
        const mn = [-1, 0.2, -len / 2], mx = [1, 1.55, len / 2];
        let t0 = 0, t1 = bt;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(ld[i]) < 1e-6) { if (lo[i] < mn[i] || lo[i] > mx[i]) return; continue; }
          let a = (mn[i] - lo[i]) / ld[i], b = (mx[i] - lo[i]) / ld[i]; if (a > b) { const tt = a; a = b; b = tt; }
          t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return;
        }
        if (t0 > 0.3 && t0 < bt) { bt = t0; best = { ref, kind }; }
      };
      for (const pc of this.police) box(pc.mesh, pc.mesh.userData.len || 4.4, pc, 'pcar');
      if (g.traffic) for (const c of g.traffic.cars) if (c.mesh.visible && Math.abs(c.x - origin.x) < maxD && Math.abs(c.z - origin.z) < maxD) box(c.mesh, c.len, c, 'car');
      const point = new T.Vector3(origin.x + dir.x * bt, origin.y + dir.y * bt, origin.z + dir.z * bt);
      if (best) this._spark(point, true); // 벽 자국은 gun.js 가 그림
      if (!best) return { point, kind: bt < maxD ? 'wall' : null };
      const R = best.ref;
      if (best.kind === 'door') { if (HC.sound) HC.sound.play('bump'); if (R && !this.wanted) this.raiseWanted(2, '🚨 경찰차에 총을 쐈어요!'); return { point, kind: 'door' }; }
      if (best.kind === 'person') this.hitPerson(R, 0, 'gun');
      else if (best.kind === 'officer') { R.offDown = 25; if (HC.sound) HC.sound.play('bump'); this.raiseWanted(3, '🚨 경찰관이 총에 맞았어요! 경찰 지원 병력이 몰려옵니다'); }
      else if (best.kind === 'pcar') { R.hp = Math.max(0, R.hp - 6); if (R.hp <= 0 && !R.dead) { R.dead = true; this.g.ui.toast('💥 경찰차가 멈췄어요', 3); } this.raiseWanted(Math.max(2, this.wanted), '🚨 경찰차에 총격! 수배 단계가 올라갑니다'); }
      else if (best.kind === 'car') { R.hold = 6; R.v = 0; if (!this.wanted) this.raiseWanted(2, '🚨 총기 사용 신고! 경찰이 출동합니다'); }
      return { point, kind: best.kind };
    }

    // ================= 효과 =================
    _tracer(a, b) {
      const len = a.distanceTo(b);
      const m = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, len, 4, 1, true), new T.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.9 }));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      this.group.add(m); this.fx.push({ m, t: 0.07 });
      const f = new T.Mesh(new T.SphereGeometry(0.16, 6, 4), new T.MeshBasicMaterial({ color: 0xffd36b }));
      f.position.copy(a); this.group.add(f); this.fx.push({ m: f, t: 0.05 });
    }
    _spark(p, hitSomething) {
      const m = new T.Mesh(new T.SphereGeometry(hitSomething ? 0.12 : 0.08, 5, 4), new T.MeshBasicMaterial({ color: hitSomething ? 0xff5533 : 0xd6d3c4 }));
      m.position.copy(p); this.group.add(m); this.fx.push({ m, t: 0.12 });
    }
    _smoke(p, dt) {
      p._smT = (p._smT || 0) - dt; if (p._smT > 0) return; p._smT = 0.25;
      const m = new T.Mesh(new T.SphereGeometry(0.5, 6, 5), new T.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.5 }));
      m.position.set(p.x + Math.sin(p.rot) * 1.6, p.mesh.position.y + 1.2, p.z + Math.cos(p.rot) * 1.6);
      this.group.add(m); this.fx.push({ m, t: 1.6, rise: 1.2 });
    }
    _updateFx(dt) {
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i]; f.t -= dt;
        if (f.rise) { f.m.position.y += f.rise * dt; f.m.scale.multiplyScalar(1 + dt * 0.8); f.m.material.opacity = Math.max(0, f.t / 1.6 * 0.5); }
        if (f.t <= 0) { this.group.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); this.fx.splice(i, 1); }
      }
    }
    _flash() {
      const el = HC.$('hurt-flash'); if (!el) return;
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
    _gunSound(dist) {
      const g = this.g;
      if (g.gun && g.gun.playShotAt) { try { g.gun.playShotAt(dist); return; } catch (e) { /* 아래 합성음 */ } }
      const B = HC.sound && !HC.sound.muted && HC.sound.bus && HC.sound.bus(); if (!B) return;
      const c = B.ctx, t = c.currentTime + Math.min(0.3, dist / 343);
      const src = c.createBufferSource(); src.buffer = B.noise;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, 5000 - dist * 60);
      const gn = c.createGain(); const v = Math.min(0.9, 9 / (dist + 6));
      gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      src.connect(f); f.connect(gn); gn.connect(B.sfx); src.start(t, Math.random(), 0.4);
    }
    // 사이렌: 가장 가까운 경찰차 거리에 따라 크기
    _siren(dt) {
      const g = this.g;
      let near = 1e9;
      if (!g.interior) for (const p of this.police) if (p.mode !== 'leave' && p.hp > 0) near = Math.min(near, Math.hypot(p.x - g.pos.x, p.z - g.pos.z));
      const vol = near < 400 ? Math.min(0.12, 6 / (near + 20)) : 0;
      if (!vol) { this._sirenStop(); return; }
      const B = HC.sound && !HC.sound.muted && HC.sound.bus && HC.sound.bus(); if (!B) return;
      if (!this._sir) {
        const c = B.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), gn = c.createGain();
        o.type = 'sawtooth'; o.frequency.value = 760; lfo.frequency.value = 0.45; lg.gain.value = 230;
        lfo.connect(lg); lg.connect(o.frequency);
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8;
        gn.gain.value = 0; o.connect(f); f.connect(gn); gn.connect(B.sfx); o.start(); lfo.start();
        this._sir = { o, lfo, gn, c };
      }
      this._sir.gn.gain.setTargetAtTime(vol, this._sir.c.currentTime, 0.2);
    }
    _sirenStop() { if (this._sir) { try { this._sir.o.stop(); this._sir.lfo.stop(); } catch (e) { /* 이미 멈춤 */ } this._sir = null; } }
    _hud() {
      this._hT = (this._hT || 0) + 1; if (this._hT % 6) return;
      const s = this.s, el = HC.$('h-hp');
      if (el) { const v = Math.round(s.hp); el.style.width = v + '%'; el.parentElement.classList.toggle('low', v < 30); el.parentElement.title = `HP ${v}${s.injury ? ' · ' + INJ[s.injury.type].name + (s.injury.cast ? ' (깁스)' : '') : ''}`; }
      const inj = HC.$('h-injury');
      if (inj) { inj.textContent = s.injury ? `${INJ[s.injury.type].emoji} ${INJ[s.injury.type].name}${s.injury.cast ? ' · 깁스' : ''}` : ''; inj.classList.toggle('hidden', !s.injury); }
      const w = HC.$('h-wanted');
      if (w && s.prison) {
        w.classList.remove('hidden');
        const per = this._per(), need = HC.PRISON_ZONE[per.act], P = s.prison, it = this._prisonIn();
        const T = it && it.ctx.tunnel;
        let t = `⛓️ 출소까지 ${this._left()} · 📋 ${per.label}${need ? ` → ${HC.PRISON_ZONE_NAME[need]}` : ''}`;
        if (need && !P.rollDone && P.rollAt > this._now()) t += ` (점호 ${Math.ceil(P.rollAt - this._now())}분 뒤)`;
        if (per.act === 'sleep') { const nx = this._nextNightCheck(); t += ` · 🔦 다음 순찰 ${String(Math.floor(nx / 60)).padStart(2, '0')}:00`; }
        if (T && P.tun > 0) t += ` · 🕳️ 땅굴 ${P.tun.toFixed(1)}/${T.len}m`;
        w.textContent = t;
      }
      else if (w && this.robbing) {
        const R = this.robbing; w.classList.remove('hidden');
        w.textContent = `🔫 털고 있어요 ${Math.round(Math.min(1, R.t / R.dur) * 100)}% · 💰 ${HC.won(R.got)} — 가까이서 버티세요`;
      }
      else if (w) {
        const on = this.wanted > 0 || !!this.crime;
        w.classList.toggle('hidden', !on);
        if (on) w.textContent = this.wanted ? `🚨 수배 중 ${'★'.repeat(this.wanted)}${this.lostT > 3 ? ` · 따돌리는 중 ${Math.max(0, Math.ceil((this.g.interior ? 60 : 30) - this.lostT))}초` : ''}` : '🚑 사고 현장 — 경찰이 오는 중 (떠나면 뺑소니)';
      }
    }
    blockers(list) {
      for (const p of this.police) list.push({ x: p.x, z: p.z });
      if (this.g.crowd) { /* 쓰러진 사람도 그대로 crowd 에 있음 */ }
    }
  }
  HC.Danger = Danger;

  // ================= 게임에 붙이기 =================
  const GP = HC.Game.prototype, LP = HC.Life.prototype;
  const dz = (g) => { if (!g.danger) { g.danger = HC.danger = new Danger(g); g.onGunShot = (o, d, dmg, info) => g.danger.onShot(o, d, info); } return g.danger; };

  const _step = GP.step;
  GP.step = function (dt) { _step.call(this, dt); if (this.state === 'play') dz(this).update(dt); };

  // 내 차가 경찰차와도 부딪힘
  const _carAt = GP._carAt;
  GP._carAt = function (px, pz, self) {
    const r = _carAt.call(this, px, pz, self);
    if (r || !this.danger) return r;
    for (const p of this.danger.police) {
      const m = p.mesh, dx = px - m.position.x, dzz = pz - m.position.z;
      if (dx * dx + dzz * dzz > 49) continue;
      const a = m.rotation.y, lz = dx * Math.sin(a) + dzz * Math.cos(a), lx = dx * Math.cos(a) - dzz * Math.sin(a);
      if (Math.abs(lx) < 1.05 && Math.abs(lz) < (m.userData.len || 4.4) / 2 + 0.1) return { mesh: m, police: p, mine: false };
    }
    return null;
  };

  // 운전 중 사람 치기
  const _uv = GP.updateVehicle;
  GP.updateVehicle = function (dt) {
    _uv.call(this, dt);
    const v = this.vehicle;
    if (!v || v.kind !== 'car' || !this.crowd) return;
    const spd = Math.abs(v.speed); if (spd < 1.5) return;
    const m = v.mesh, r = m.rotation.y, cs = Math.cos(r), sn = Math.sin(r), hl = (m.userData.len || 4.4) / 2 + 0.35;
    for (const p of this.crowd.people) {
      if (p.down > 0 || p.x == null) continue;
      const dx = p.x - m.position.x, dzz = p.z - m.position.z;
      if (Math.abs(dx) > 6 || Math.abs(dzz) > 6) continue;
      const lz = dx * sn + dzz * cs, lx = dx * cs - dzz * sn;
      if (Math.abs(lx) < 1.3 && Math.abs(lz) < hl) {
        dz(this).hitPerson(p, spd * 3.6, 'car');
        v.speed *= 0.6;
        if (v.car) v.car.damage = Math.min(100, (v.car.damage || 0) + spd * 0.3);
      }
    }
  };
  // 고장 난 차는 못 탐
  const _ec = GP.enterCar;
  GP.enterCar = function (car) {
    const rec = car && (car.car || car.rec || car);
    const dmg = rec && rec.damage != null ? rec.damage : (car && car.damage);
    if (dmg >= 100) { this.ui.toast('🔧 차가 고장났어요. 주유소에서 "견인·수리"를 맡기세요', 4); return; }
    return _ec.call(this, car);
  };
  // 새 게임 / 이어하기 / 월드 이동 시 정리
  for (const k of ['startNew', 'continueGame']) {
    const f = GP[k];
    GP[k] = function () { if (this.danger) this.danger.clear(); const r = f.apply(this, arguments); if (this.life.s && this.life.s.hp == null) this.life.s.hp = 100; return r; };
  }

  // 부상: 걷는 속도
  const _sm = LP.speedMul;
  LP.speedMul = function () { return _sm.call(this) * (this.g.danger ? this.g.danger.speedMul() : 1); };
  const _nd = LP.onNewDay;
  LP.onNewDay = function (d) { const r = _nd.apply(this, arguments); if (this.g.danger) this.g.danger.onNewDay(d); return r; };

  // 경찰서 민원실: 자수
  const S = LP.services = LP.services || {};
  const _pol = S.police;
  S.police = function (p) {
    const D2 = this.g.danger;
    if (D2 && (D2.wanted || D2.crime)) {
      const fine = D2.crime ? 1500000 : ([0, 2000000, 7000000, 15000000][D2.wanted] || 2000000);
      this.g.ui.confirm('🙇 자수하기', `수배 중이에요. 자수하면 벌금 ${HC.won(fine)}을 내고 수배가 풀려요. 자수할까요?`, () => D2.surrender(), () => _pol && _pol.call(this, p), ['자수하기', '그냥 민원실']);
      return;
    }
    return _pol && _pol.call(this, p);
  };
  // 경찰 출동 기지: 군부대
  S.military = function (p) { return HC.militaryMenu ? HC.militaryMenu.call(this, p) : this.g.ui.toast('🪖 하루 육군 부대'); };

  // ---------------- 교도소 생활 ----------------
  const PS = (life) => life.g.danger;
  S.prisonexit = function () { const D2 = PS(this); if (this.s.prison) this.g.ui.toast(`🔒 출입문이 잠겨 있어요. 출소까지 ${D2._left()}`, 3); };
  const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  S.prisoncal = function () {
    const D2 = PS(this), P = this.s.prison; if (!P) return;
    const r = P.release, day = Math.floor(r / 1440), mm = r % 1440;
    const rows = HC.PRISON_SCHED.filter((x) => x[0] !== 0).map((x) => `${hm(x[0])} ${x[3]}`).join('<br>');
    const html = `<div style="line-height:1.7">⚖️ 형량 ${P.days}일${P.caught ? ` (+${P.caught}일 땅굴 적발)` : ''}${P.strikes ? ` · 벌점 ${P.strikes}회` : ''}<br>🔓 출소: <b>${day + 1}일째 ${hm(mm)}</b> · 남은 형기 ${D2._left()}<br><br><b>📋 일과표</b><br>${rows}<br><br>🔦 소등 뒤 야간 순찰: 23시 · 1시 · 3시 · 5시</div>`;
    this.g.ui.open({ id: 'prisoncal', title: '📅 하루교도소 일과표', render(bd) { bd.innerHTML = html; } });
  };
  S.prisonbed = function () {
    const g = this.g, s = this.s; if (!s.prison) return;
    const act = PS(this)._per().act;
    if (act !== 'sleep' && act !== 'free' && act !== 'cell') { g.ui.toast('🛏️ 일과 시간엔 잘 수 없어요 (자유 시간·밤에만)', 3); return; }
    const m = g.clock.minute, wake = 390;
    const mins = Math.min(((wake - m) + 1440) % 1440 || 1440, Math.max(30, s.prison.release - PS(this)._now()));
    g.ui.fade(() => {
      g.clock.advance(mins, (d) => this.onNewDay(d));
      s.energy = Math.min(100, s.energy + mins / 6); s.hunger = Math.max(0, s.hunger - mins / 40); s.thirst = Math.max(0, s.thirst - mins / 35);
      if (s.prison) s.prison.nightKey = g.clock.day + ':300';
      g.ui.toast(`🛏️ 딱딱한 침대에서 잤어요 (${Math.round(mins / 60)}시간) · 남은 형기 ${s.prison ? PS(this)._left() : '0'}`, 4);
    }, '💤 감방에서 자는 중…');
  };
  S.prisonmeal = function () {
    const g = this.g, s = this.s, P = s.prison; if (!P) return;
    const per = PS(this)._per();
    if (per.act !== 'meal') { g.ui.toast('🍽️ 배식 시간이 아니에요 (아침 7시 · 점심 12시 · 저녁 18시)', 3); return; }
    const key = g.clock.day + ':' + per.i;
    if (P.mealKey === key) { g.ui.toast('🍽️ 이번 끼니는 이미 받았어요', 2); return; }
    P.mealKey = key;
    s.hunger = Math.min(100, s.hunger + 45); s.thirst = Math.min(100, s.thirst + 35);
    if (HC.sound) HC.sound.play('eat');
    const menu = ['콩밥 · 김치 · 된장국', '잡곡밥 · 제육볶음 · 미역국', '보리밥 · 계란말이 · 콩나물국', '카레라이스 · 단무지 · 우유'][(g.clock.day + per.i) % 4];
    g.ui.toast(`🍽️ ${menu}을 먹었어요`, 3);
  };
  S.prisonwork = function () {
    const g = this.g, s = this.s, P = s.prison; if (!P) return;
    if (PS(this)._per().act !== 'work') { g.ui.toast('🔨 지금은 작업 시간이 아니에요 (8~12시 · 15~18시)', 3); return; }
    if (s.energy < 10) { g.ui.toast('너무 피곤해요. 먼저 자고 오세요', 3); return; }
    g.ui.fade(() => {
      g.clock.advance(60, (d) => this.onNewDay(d));
      if (s.prison) s.prison.release -= 90; // 모범수 감형 1시간 30분
      s.energy = Math.max(0, s.energy - 8); s.hunger = Math.max(0, s.hunger - 4);
      this.earn ? this.earn(4000, '교도 작업 작업장려금') : (s.money += 4000);
      g.ui.toast(`🔨 1시간 작업했어요 · 작업장려금 ${HC.won(4000)} · 모범수 감형 1시간 30분 · 남은 형기 ${s.prison ? PS(this)._left() : '0'}`, 5);
    }, '🔨 작업장에서 일하는 중…');
  };
  S.prisonyard = function () {
    const g = this.g, s = this.s; if (!s.prison) return;
    const act = PS(this)._per().act;
    if (act !== 'yard' && act !== 'free') { g.ui.toast('🏀 운동장은 운동 시간(13~15시)·자유 시간(19~22시)에만 써요', 3); return; }
    g.ui.fade(() => {
      g.clock.advance(30, (d) => this.onNewDay(d));
      this.addSkill('fitness', 0.4); s.mood = Math.min(100, s.mood + 4); s.energy = Math.max(0, s.energy - 6);
      g.ui.toast('🏋️ 30분 동안 턱걸이·농구를 했어요', 3);
    }, '🏋️ 운동 중…');
  };
  // ---------- 강도: 총을 든 채 다가가면 "털기" ----------
  const _fn = GP.findNear;
  GP.findNear = function () {
    const p = _fn.apply(this, arguments);
    if (p && !p._rob && ROB[p.kind] && this.gun && this.gun.equipped && !this.vehicle && !(this.life.s && this.life.s.prison)) {
      const it = this.interior;
      if (!it || (!it.isHome && it.type !== 'gunshop')) return Object.assign({}, p, { name: `🔫 ${ROB[p.kind].label} (E)`, _rob: p });
    }
    return p;
  };
  const _up = LP.usePoint;
  LP.usePoint = function (p) { if (p && p._rob) return this.g.danger && this.g.danger.rob(p._rob); return _up.apply(this, arguments); };
  // 총: 집·교도소 말고는 건물 안에서도 꺼낼 수 있음 (강도용)
  if (HC.Gun && HC.Gun.prototype._why) {
    const _why = HC.Gun.prototype._why;
    HC.Gun.prototype._why = function () {
      const g = this.g, it = g.interior;
      if (it && !g.vehicle && !g.viewing && !g.sitting) {
        if (it.isHome) return '집 안에서는 총을 꺼낼 수 없어요';
        if (it.type === 'prison') return '교도소에서는 총을 꺼낼 수 없어요';
        return null;
      }
      return _why.call(this);
    };
  }
  // 차에서 내리면 운전석 문이 열린 채로 (GTA 처럼) · 탈 때 닫힘
  const _tv = GP.toggleVehicle;
  GP.toggleVehicle = function () {
    const v = this.vehicle, m = v && v.mesh;
    const r = _tv.apply(this, arguments);
    if (v && !this.vehicle && m && v.kind !== 'boat' && [...this.life.carMeshes.values()].includes(m)) {
      carDoor(m).target = OPEN; if (HC.sound) HC.sound.play('carDoor');
      if (!this.life.s._doorTip) { this.life.s._doorTip = true; this.ui.toast('🚪 X — 차 문 열기/닫기 · 열린 문 뒤에 숨으면 경찰 총알을 막아요', 6); }
    } else if (!v && this.vehicle && this.vehicle.mesh && this.vehicle.mesh.userData.door) this.vehicle.mesh.userData.door.target = 0;
    return r;
  };
  // 수감 중엔 주황색 죄수복
  const _ao = LP.applyOutfit;
  LP.applyOutfit = function () {
    if (!this.s || !this.s.prison) return _ao.call(this);
    const lk = Object.assign({}, HC.DEFAULT_LOOK, this.s.look || {}, { top: 0xf97316, topStyle: 'shirt', bottom: 0xf97316, bottomStyle: 'pants', outer: null, hat: null, scarf: null, shoes: 0xe5e7eb });
    if (this.g.player) this.g.player.setLook(lk);
  };
  S.prisondig = function () { if (this.s.prison) PS(this).dig(); };
  S.prisontunnel = function () { if (this.s.prison) PS(this).escape(); };
  // 교도소는 밖에서 못 들어감 (면회 X)
  const _ce = LP.canEnter;
  LP.canEnter = function (p) {
    if (p.data && p.data.type === 'prison' && !this.s.prison) { this.g.ui.toast('🔒 하루교도소 — 일반인은 들어갈 수 없어요', 3); return false; }
    return _ce.call(this, p);
  };

  // 군부대 행정반
  HC.militaryMenu = function (p) {
    const life = this, g = this.g, ui = g.ui, s = this.s;
    const items = (HC.DATA && HC.DATA.items) || {};
    ui.open({
      id: 'military', title: '🪖 제7사단 행정반', sub: `HP ${Math.round(s.hp || 0)} · 체력 ${Math.round(s.energy)} · 현금 ${HC.won(s.money)}`,
      render(b) {
        const mk = (t, fn, dis) => { const x = HC.el('button', 'btn big', t); x.disabled = !!dis; x.onclick = fn; b.appendChild(x); };
        const ammo = items.ammo_556 ? 'ammo_556' : null;
        mk(`📦 5.56mm 탄약 30발 보급 — ${HC.won(30000)}`, () => { if (!life.pay(30000, '탄약 보급')) return; life.addBag(ammo, 30); ui.toast('📦 5.56mm 탄약 30발을 받았어요'); }, !ammo);
        mk(`📦 5.56mm 탄약 180발 보급 — ${HC.won(150000)}`, () => { if (!life.pay(150000, '탄약 보급')) return; life.addBag(ammo, 180); ui.toast('📦 5.56mm 탄약 180발을 받았어요'); }, !ammo);
        mk(`🎯 사격 훈련 1시간 — ${HC.won(20000)}`, () => {
          if (!life.pay(20000, '사격 훈련')) return;
          ui.closeAll();
          ui.fade(() => { g.clock.advance(60, (d) => life.onNewDay(d)); life.addSkill('shooting', 1.5); s.mood = Math.min(100, s.mood + 4); s.energy = Math.max(0, s.energy - 8); if (HC.sound) HC.sound.play('success'); ui.toast(`🎯 사격 훈련 완료! 사격 스킬 ${s.skills.shooting}`, 4); }, '🎯 사격장에서 훈련 중…');
        });
        mk('🏃 체력 단련 (연병장 구보) 1시간 — 무료', () => {
          ui.closeAll();
          ui.fade(() => { g.clock.advance(60, (d) => life.onNewDay(d)); life.addSkill('fitness', 1); s.energy = Math.max(0, s.energy - 18); s.thirst = Math.max(0, s.thirst - 15); s.hp = Math.min(100, (s.hp || 0) + 10); ui.toast('🏃 구보 완료! 체력 스킬이 올랐어요', 4); }, '🏃 연병장을 달리는 중…');
        });
        b.insertAdjacentHTML('beforeend', '<p class="hint">부대 알바(조교·취사·경비)는 오른쪽 💼 데스크에서 지원할 수 있어요.</p>');
      }
    });
  };

  // 주유소: 차 견인 · 수리
  // 차 한 대가 들어갈 빈 자리 찾기 (가까운 곳부터)
  HC.findCarSpot = function (g, x0, z0, self) {
    const y = g.pos ? g.pos.y : 0, hw = 1.25, hl = 2.6;
    const cars = [];
    if (g.traffic) { for (const c of g.traffic.cars) cars.push([c.x, c.z]); for (const c of g.traffic.parked || []) if (c.placed) cars.push([c.mesh.position.x, c.mesh.position.z]); }
    for (const om of g.life.carMeshes.values()) if (om !== self && om.parent) cars.push([om.position.x, om.position.z]);
    if (g.danger) for (const p of g.danger.police) cars.push([p.x, p.z]);
    const ok = (x, z, rot) => {
      const Rx = Math.cos(rot), Rz = -Math.sin(rot), Fx = Math.sin(rot), Fz = Math.cos(rot);
      for (const a of [-hw, 0, hw]) for (const b of [-hl, -hl / 2, 0, hl / 2, hl]) if (!g._freeAt(x + Rx * a + Fx * b, z + Rz * a + Fz * b, y)) return false;
      for (const [cx, cz] of cars) if (Math.hypot(cx - x, cz - z) < 5.5) return false;
      if (Math.hypot(g.pos.x - x, g.pos.z - z) < 2.5) return false;
      return true;
    };
    const rot0 = self ? self.rotation.y : 0;
    for (let r = 4; r <= 46; r += 2) {
      const n = Math.max(8, Math.round(r * 1.6));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
        for (const rot of [rot0, rot0 + Math.PI / 2, 0, Math.PI / 2]) if (ok(x, z, rot)) return { x, z, rot };
      }
    }
    return { x: x0 + 4, z: z0 + 4, rot: rot0 };
  };
  HC.repairMenu = function (life) {
    const g = life.g, ui = g.ui, s = life.s;
    const list = s.cars.filter((c) => (c.damage || 0) >= 1);
    ui.open({
      id: 'repair', title: '🔧 정비 · 견인', sub: '손상도에 따라 수리비가 달라요. 멀리 있는 차는 견인비가 붙어요.',
      render(b) {
        if (!list.length) { b.innerHTML = '<p class="hint">수리할 차가 없어요. 모두 멀쩡해요 👍</p>'; return; }
        for (const c of list) {
          const m = life.carMeshes.get(c.uid);
          const far = !m || !m.parent || Math.hypot(m.position.x - g.pos.x, m.position.z - g.pos.z) > 25;
          const cost = Math.round(((c.damage || 0) * 9000 + (far ? 120000 : 0)) / 1000) * 1000;
          const row = HC.el('div', 'row', `<span>🚗 ${c.name} · 차 HP ${Math.round(100 - (c.damage || 0))}%${(c.damage || 0) >= 100 ? ' (고장)' : ''}</span><span class="dim">${far ? '견인 + ' : ''}수리 ${HC.won(cost)}</span>`);
          const go = HC.el('button', 'btn small primary', '맡기기');
          go.onclick = () => {
            if (!life.pay(cost, '차 수리')) return;
            c.damage = 0;
            if (far && m) {
              // 주유소 근처 빈 자리로 견인 (건물·기둥·다른 차와 겹치지 않는 곳)
              const sp = HC.findCarSpot(g, g.pos.x, g.pos.z, m);
              m.position.set(sp.x, g.space && g.space.groundAt ? Math.max(0, g.space.groundAt(sp.x, sp.z)) : m.position.y, sp.z); m.rotation.y = sp.rot;
              if (c.at) { c.at.x = sp.x; c.at.z = sp.z; c.at.rotY = sp.rot; c.at.world = g.worldId; }
            }
            ui.closeAll(); g.clock.advance(60, (d) => life.onNewDay(d));
            ui.toast(`🔧 ${c.name} 수리 완료! (1시간)${far ? ' · 주유소 옆으로 견인했어요' : ''}`, 5);
          };
          row.appendChild(go); b.appendChild(row);
        }
      }
    });
  };
})(window.HC);
