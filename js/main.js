// =====================================================================
// 하루 시티 — 메인 루프 · 플레이어 조작 · 카메라 · 월드/실내 전환 · 탈것
// =====================================================================
(function (HC) {
  'use strict';
  const V3 = THREE.Vector3;

  // 도시 파일이 아직 없을 때 쓰는 임시 평지
  function testWorld(scene) {
    const group = new THREE.Group(); scene.add(group);
    const col = new HC.Colliders(8);
    const B = new HC.Builder(group, { colliders: col });
    const grass = HC.matU(0x6aa84f);
    B.boxB(0, -0.1, 0, 400, 0.1, 400, grass, { shadow: false });
    B.boxB(0, 0, 0, 12, 0.02, 400, HC.mat(0x3a3d42), { shadow: false });
    for (let i = 0; i < 12; i++) B.boxB(-30 + (i % 4) * 20, 0, -40 - Math.floor(i / 4) * 30, 12, 6 + i * 3, 12, HC.mat(0xd6d3d1), { collide: true });
    B.finish();
    return {
      id: 'test', group, colliders: col, groundAt: () => 0, waterAt: () => null,
      bounds: { x0: -200, x1: 200, z0: -200, z1: 200 }, spawn: { x: 0, y: 0, z: 10, rotY: Math.PI },
      points: [{ kind: 'door', id: 'test_home', name: '원룸', x: 8, y: 0, z: 6, r: 2, rotY: 0, data: { type: 'oneroom', biz: 'home0' } },
        { kind: 'door', id: 'test_mart', name: '하루마트', x: -8, y: 0, z: 6, r: 2, rotY: 0, data: { type: 'mart', biz: 'mart1' } },
        { kind: 'atm', id: 'atm0', name: 'ATM', x: -4, y: 0, z: 6, r: 1.6 }],
      roads: [{ x0: 0, z0: -190, x1: 0, z1: 190, w: 12 }], walks: [], river: null,
      seasonal: { leaf: [], grass: [grass], snow: null, water: [], ice: [] }, night: [], lamps: []
    };
  }

  HC.Game = class {
    constructor() {
      const canvas = HC.$('game');
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // 실제 값은 설정(HC.settings)이 정함
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(62, 1, 0.08, 2400);
      this.input = new HC.Input(canvas);
      this.input.wantLock = true;
      this.clock = new HC.Clock();
      this.sky = new HC.Sky(this.scene, this.renderer);
      this.life = new HC.Life(this);
      this.ui = new HC.UI(this);

      // 플레이어
      this.pos = new V3(); this.vel = new V3();
      this.yaw = 0; this.pitch = -0.12; this.camDist = 4.2; this.firstPerson = false;
      this.player = HC.makePerson();
      this.scene.add(this.player.root);
      this.onGround = true;
      this.vehicle = null;   // {kind:'car'|'boat', mesh, speed, steer, data}
      this.sitting = null;
      this.pets = [];        // 함께 산책 중인 반려동물 {id, mesh, pos}
      this.leash = null;

      this.world = null; this.worldId = null;
      this.interior = null;  // 현재 실내 {scene, colliders, points, spawn, ...}
      this.near = null;      // 가까운 상호작용 지점
      this.state = 'title';
      this.last = performance.now();
      this.fps = 60; this._fpsAcc = 0; this._fpsN = 0;

      addEventListener('resize', () => this.resize());
      this.resize();
      this.input.onKey = (code, e) => this.onKey(code, e);
      this.input.onLockChange = (l) => { if (!l && this.state === 'play' && !this.ui.isOpen()) this.ui.showPause(); };
      this._loop = this._loop.bind(this);
      if (HC.settings) HC.settings.init(this);
      requestAnimationFrame(this._loop);
    }

    resize() {
      const w = innerWidth, h = innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }

    // ---------- 월드 ----------
    loadWorld(id) {
      if (this.world) { this.scene.remove(this.world.group); if (this.traffic) this.scene.remove(this.traffic.group); if (this.crowd) this.scene.remove(this.crowd.group); }
      this._worlds = this._worlds || {};
      let w = this._worlds[id];
      if (!w) {
        const t0 = performance.now();
        if (id === 'korea') w = HC.buildCity ? HC.buildCity(this.scene) : testWorld(this.scene);
        else w = HC.buildAbroad ? HC.buildAbroad(this.scene, id) : testWorld(this.scene);
        w._buildMs = performance.now() - t0;
        w._traffic = new HC.Traffic(w, this.scene, id === 'korea' ? 240 : 40);
        w._crowd = new HC.Crowd(w, this.scene, id === 'korea' ? 130 : 40);
        this._worlds[id] = w;
      } else {
        this.scene.add(w.group); this.scene.add(w._traffic.group); this.scene.add(w._crowd.group);
      }
      this.world = w; this.worldId = id;
      if (HC.settings) HC.settings.pauseTracking(5);
      this.traffic = w._traffic; this.crowd = w._crowd;
      this.sky.applySeason(w, this.clock.season);
      // 가로등 실제 조명 몇 개 (가까운 것만)
      if (!this.lampLights) {
        this.lampLights = [];
        const nL = HC.Q ? HC.Q.lamps : 6;
        for (let i = 0; i < nL; i++) { const l = new THREE.PointLight(0xffd8a0, 0, 22, 1.6); this.scene.add(l); this.lampLights.push(l); }
      }
      return w;
    }
    placeAt(sp) {
      this.pos.set(sp.x, sp.y || (this.world && this.world.groundAt ? this.world.groundAt(sp.x, sp.z) : 0), sp.z);
      this.vel.set(0, 0, 0);
      if (sp.rotY != null) { this.yaw = sp.rotY + Math.PI; this.player.root.rotation.y = sp.rotY; }
      this.player.root.position.copy(this.pos);
    }

    // ---------- 실내 ----------
    enterInterior(point) {
      const it = HC.buildInterior(point, this);
      if (!it) return;
      if (HC.settings) HC.settings.pauseTracking(3);
      this.interior = it;
      this.interiorFrom = { x: point.x, z: point.z, rotY: point.rotY || 0 };
      it.scene.add(this.player.root);
      for (const p of this.pets) it.scene.add(p.mesh);
      this.placeAt(it.spawn);
      this.yaw = (it.spawn.rotY || 0) + Math.PI;
      this.ui.toast(`${point.name || '건물'} 안으로 들어왔습니다`);
      this.life.onEnter(point, it);
    }
    exitInterior() {
      if (!this.interior) return;
      const it = this.interior;
      this.interior = null;
      this.scene.add(this.player.root);
      for (const p of this.pets) this.scene.add(p.mesh);
      if (it.dispose) it.dispose();
      const f = this.interiorFrom;
      const ox = Math.sin(f.rotY), oz = Math.cos(f.rotY);
      this.placeAt({ x: f.x + ox * 1.8, z: f.z + oz * 1.8, rotY: f.rotY });
      this.yaw = f.rotY + Math.PI;
      for (const p of this.pets) p.pos.set(this.pos.x - ox, this.pos.y, this.pos.z - oz);
    }
    get space() { return this.interior || this.world; }

    // ---------- 시작 ----------
    startNew(name, look) {
      this.life.newGame(name, look);
      this.clock.onNewDay = (d) => this.life.onNewDay(d);
      this.loadWorld('korea');
      this.state = 'play';
      // 첫 시작: 원룸 안에서
      const home = this.world.points.find((p) => p.kind === 'door' && p.data && p.data.type === 'oneroom');
      if (home) { this.life.s.homePoint = home.id; this.life.giveStarterCar(home); this.enterInterior(home); }
      else this.placeAt(this.world.spawn);
      this.ui.hud(true);
      this.input.lock();
      this.life.save(); // 고른 저장 칸을 바로 차지
      this.ui.toast(`${name}님, 하루 시티에 오신 걸 환영해요! 통장에 ${HC.wonShort(this.life.s.money)}이 있고, 집 앞에 중고차가 있어요 (가까이 가서 F).`, 7);
    }
    continueGame(save) {
      this.life.load(save);
      this.clock.onNewDay = (d) => this.life.onNewDay(d);
      const s = this.life.s;
      this.loadWorld(s.worldId || 'korea');
      this.life.spawnCars(); // 저장된 내 차들을 이 나라 주차 자리에 다시 세움
      if (!s.homePoint && this.worldId === 'korea') { const h0 = this.world.points.find((p) => p.kind === 'door' && p.data && p.data.type === 'oneroom'); if (h0) s.homePoint = h0.id; } // 예전 저장: 지도 ⭐
      this.waypoint = s.waypoint && s.waypoint.world === this.worldId ? this.world.points.find((q) => q.id === s.waypoint.id) || null : null;
      this.state = 'play';
      if (s.inside) {
        const p = this.world.points.find((q) => q.id === s.inside);
        if (p) this.enterInterior(p); else this.placeAt(this.world.spawn);
      } else if (s.pos) this.placeAt({ x: s.pos.x, y: s.pos.y, z: s.pos.z, rotY: s.pos.rotY });
      else this.placeAt(this.world.spawn);
      this.life.restoreWalk();
      this.ui.hud(true);
      this.input.lock();
      this.ui.toast(`다시 오셨네요, ${s.name}님!`, 4);
    }

    // ---------- 키 ----------
    onKey(code, e) {
      if (this.state !== 'play') return;
      if (this.viewing && !this.ui.isOpen() && (code === 'Escape' || code === 'KeyE')) { this.viewing = null; if (this.world && this.world.rideCurves) this.world.rideCurves.coasterRiding = false; return; }
      if (code === 'Escape') {
        if (this.ui.isOpen()) this.ui.closeAll(); else this.ui.showPause();
        return;
      }
      if (code === 'KeyM' && this.ui.isOpen() && this.ui.stack.some((p) => p.id === 'map')) { this.ui.closeAll(); return; } // M 한 번 더 = 지도 닫기
      if (this.ui.isOpen()) { if (this.ui.onKey) this.ui.onKey(code); return; }
      switch (code) {
        case 'KeyV': this.firstPerson = !this.firstPerson; break;
        case 'KeyE': this.interact(); break;
        case 'KeyF': if (this.vehicle && this.vehicle.kind === 'car' && Math.abs(this.vehicle.speed) > 4) break; // 달리는 중 F = 드리프트 (누르고 있는 동안)
          this.toggleVehicle(); break;
        case 'KeyG': if (this.vehicle && HC.sound) HC.sound.play('horn'); break; // 경적
        case 'Tab': case 'KeyI': this.ui.openBag(); break;
        case 'KeyP': this.ui.openPhone(); break;
        case 'KeyM': this.ui.openMap(); break;
        case 'KeyL': this.life.toggleLeash(); break;
        case 'KeyH': this.ui.toggleHelp(); break;
      }
    }

    interact() {
      if (this.sitting) { this.sitting = null; return; }
      const p = this.near;
      if (!p) return;
      if (p.kind === 'exit') { this.exitInterior(); return; }
      if (p.kind === 'door') {
        if (this.vehicle) { this.ui.toast('차에서 내려야 들어갈 수 있어요 (F)'); return; }
        if (this.life.canEnter(p)) this.enterInterior(p);
        return;
      }
      if (p.kind === 'bench' || p.kind === 'sit') { this.sitting = p; this.pos.set(p.x, p.y || this.pos.y, p.z); this.yaw = (p.rotY || 0) + Math.PI; this.life.relax(); return; }
      this.life.usePoint(p);
    }

    // ---------- 탈것 ----------
    toggleVehicle() {
      if (this.vehicle) {
        const v = this.vehicle;
        if (Math.abs(v.speed) > 3) { this.ui.toast('멈춘 뒤에 내릴 수 있어요'); return; }
        if (v.kind === 'boat') {
          // 배는 선착장 근처에서만 내림
          const dock = this.world.points.find((p) => p.kind === 'boat' && Math.hypot(p.x - v.mesh.position.x, p.z - v.mesh.position.z) < 25);
          if (!dock) { this.ui.toast('배는 선착장 근처에서 내릴 수 있어요'); return; }
          this.scene.remove(v.mesh);
          this.placeAt({ x: dock.x, y: dock.y, z: dock.z }); // 부두 위 (물속 바닥 높이 아님)
          this.vehicle = null;
          this.life.onBoatReturn();
          return;
        }
        const sp = this._exitSpot(v.mesh);
        this.pos.set(sp.x, this.space.groundAt ? this.space.groundAt(sp.x, sp.z) : 0, sp.z);
        this.vel.set(0, 0, 0);
        this.vehicle = null;
        this.player.root.visible = true;
        this.life.onParked(v);
        return;
      }
      if (this.interior) return;
      // 근처 내 차 타기
      const car = this.life.nearMyCar(this.pos);
      if (car) { this.enterCar(car); return; }
      this.ui.toast('근처에 내 차가 없어요');
    }
    // 그 자리에 사람이 설 수 있는지 (벽·건물 안이 아니고 깊은 물이 아님)
    _freeAt(x, z, y) {
      const S = this.space, q = [], r = 0.34;
      for (const c of S.colliders.query(x - r, x + r, z - r, z + r, q)) {
        if (c.tag === 'walk' || c.tag === 'trigger' || c.tag === 'water' || c.tag === 'ice') continue;
        if (c.y1 > y + 0.5 && c.y0 < y + 1.7 && x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1) return false;
      }
      if (!this.interior && S.waterAt && S.waterAt(x, z) != null && S.groundAt && S.groundAt(x, z) < -0.5 && !this._onDeck(x, z)) return false;
      const b = S.bounds; if (b && (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1)) return false;
      return true;
    }
    // 차에서 내릴 자리: 운전석 쪽 → 조수석 쪽 → 뒤 → 앞 → 더 멀리
    _exitSpot(m) {
      const r = m.rotation.y, sx = Math.cos(r), sz = -Math.sin(r), fx = Math.sin(r), fz = Math.cos(r);
      const L = (m.userData.len || 4.4) / 2 + 0.7, y = m.position.y;
      const cand = [[-1.6, 0], [1.6, 0], [0, -L], [0, L], [-2.6, 0], [2.6, 0], [-1.6, -L], [1.6, -L], [-1.6, L], [1.6, L], [0, -L - 1.5], [0, L + 1.5]];
      for (const [a, b] of cand) {
        const x = m.position.x + sx * a + fx * b, z = m.position.z + sz * a + fz * b;
        if (this._freeAt(x, z, y)) return { x, z };
      }
      return { x: m.position.x - sx * 1.6, z: m.position.z - sz * 1.6 };
    }
    enterCar(car) {
      this.vehicle = { kind: 'car', mesh: car.mesh, speed: 0, steer: 0, car };
      this.player.root.visible = false;
      this.yaw = car.mesh.rotation.y + Math.PI;
      this.ui.toast(`${car.name} 운전 중 — W/S 가속·브레이크, A/D 방향, 달리며 F 꾹 = 드리프트, 멈추고 F = 내리기`, 4);
    }
    enterBoat(mesh, data) {
      this.vehicle = { kind: 'boat', mesh, speed: 0, steer: 0, data };
      this.player.root.visible = true;
      this.scene.add(mesh);
      this.ui.toast('배 운전 중 — W/S, A/D · 바다에서 E 로 낚시 · 선착장에서 F 로 내리기', 5);
    }

    // 다른 차(도로의 차 · 주차된 차 · 내 다른 차)와 겹치는지: 차 기준 좌표로 바꿔 사각형 검사
    // 차 모서리 6점이 벽/차/물에 몇 개 걸리는지 (+ 차에 파고든 깊이 합)
    _carHits(m, x, z, rot, q, first) {
      const W = this.world, len = (m.userData.len || 4.4) / 2, wid = 0.9;
      const fx = Math.sin(rot), fz = Math.cos(rot), rx = Math.cos(rot), rz = -Math.sin(rot);
      const out = { n: 0, depth: 0, what: null, car: null };
      for (const [sx, sz] of [[0, len], [wid, len * 0.9], [-wid, len * 0.9], [0, -len], [wid, -len * 0.9], [-wid, -len * 0.9]]) {
        const px = x + rx * sx + fx * sz, pz = z + rz * sx + fz * sz;
        let hit = false;
        for (const c of W.colliders.query(px - 0.05, px + 0.05, pz - 0.05, pz + 0.05, q)) {
          if (c.tag === 'walk' || c.tag === 'trigger' || c.tag === 'ice') continue;
          if (c.y1 > m.position.y + 0.5 && c.y0 < m.position.y + 1.5 && px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1) {
            hit = true; out.what = out.what || 'wall';
            out.depth += Math.min(px - c.x0, c.x1 - px, pz - c.z0, c.z1 - pz);
            break;
          }
        }
        if (!hit) {
          const oc = this._carAt(px, pz, m);
          if (oc) { hit = true; if (!out.what) { out.what = 'car'; out.car = oc; } const om = oc.mesh; out.depth += Math.max(0, 3 - Math.hypot(px - om.position.x, pz - om.position.z)); }
        }
        if (!hit && W.waterAt && W.waterAt(px, pz) != null && (W.groundAt(px, pz) < -0.5) && !this._onDeck(px, pz)) { hit = true; out.what = out.what || 'water'; }
        if (hit) { out.n++; if (first) return out; }
      }
      return out;
    }
    // 내 차가 다른 차와 겹쳐 있으면 (상대 차가 밀고 들어왔거나 돌다가 낀 경우) 가장 짧은 방향으로 밀어냄
    _unstickCar(m) {
      const mine = { x: m.position.x, z: m.position.z, r: m.rotation.y, hl: (m.userData.len || 4.4) / 2, hw: 1.0 };
      const others = [];
      if (this.traffic) {
        for (const c of this.traffic.cars) if (c.mesh.visible) others.push([c.mesh, c.len]);
        for (const c of this.traffic.parked || []) if (c.placed) others.push([c.mesh, c.mesh.userData.len]);
      }
      for (const om of this.life.carMeshes.values()) if (om !== m && om.parent) others.push([om, om.userData.len]);
      for (const [om, ol] of others) {
        const dx0 = mine.x - om.position.x, dz0 = mine.z - om.position.z;
        if (dx0 * dx0 + dz0 * dz0 > 64) continue;
        const b = { r: om.rotation.y, hl: (ol || 4.4) / 2, hw: 1.0 };
        let best = Infinity, ax = 0, az = 0;
        for (const r of [mine.r, b.r]) {
          for (const [ux, uz] of [[Math.sin(r), Math.cos(r)], [Math.cos(r), -Math.sin(r)]]) {
            const pa = mine.hl * Math.abs(ux * Math.sin(mine.r) + uz * Math.cos(mine.r)) + mine.hw * Math.abs(ux * Math.cos(mine.r) - uz * Math.sin(mine.r));
            const pb = b.hl * Math.abs(ux * Math.sin(b.r) + uz * Math.cos(b.r)) + b.hw * Math.abs(ux * Math.cos(b.r) - uz * Math.sin(b.r));
            const d = dx0 * ux + dz0 * uz, ov = pa + pb - Math.abs(d);
            if (ov <= 0) { best = -1; break; }
            if (ov < best) { best = ov; ax = ux * Math.sign(d || 1); az = uz * Math.sign(d || 1); }
          }
          if (best < 0) break;
        }
        if (best > 0 && best < 4) {
          const step = Math.min(best + 0.03, 0.6); // 한 프레임에 너무 튀지 않게
          mine.x += ax * step; mine.z += az * step;
        }
      }
      m.position.x = mine.x; m.position.z = mine.z;
    }
    _carAt(px, pz, self) {
      const test = (mesh, len) => {
        if (!mesh || mesh === self || !mesh.visible || !mesh.parent) return false;
        const dx = px - mesh.position.x, dz = pz - mesh.position.z;
        if (dx * dx + dz * dz > 49) return false;
        const r = mesh.rotation.y, lz = dx * Math.sin(r) + dz * Math.cos(r), lx = dx * Math.cos(r) - dz * Math.sin(r);
        return Math.abs(lx) < 1.05 && Math.abs(lz) < (len || 4.4) / 2 + 0.1;
      };
      if (this.traffic) {
        for (const c of this.traffic.cars) if (test(c.mesh, c.len)) return c;
        for (const c of this.traffic.parked || []) if (c.placed && test(c.mesh, c.mesh.userData.len)) return c;
      }
      for (const m of this.life.carMeshes.values()) if (test(m, m.userData.len)) return { mesh: m, mine: true };
      return null;
    }
    // 충돌: 세게 박으면 수리비 (차끼리는 상대 차 수리비까지)
    _crash(v, spd) {
      const kmh = spd * 3.6;
      if (v.kind === 'boat' || kmh < 8) { this.ui.toast('쿵!', 1); if (HC.sound && kmh > 3) HC.sound.play('bump'); return; }
      const now = performance.now();
      if (this._crashT && now - this._crashT < 1500) return; // 한 번 부딪힐 때 한 번만
      this._crashT = now;
      const car = v.car, isCar = v.hitWhat === 'car';
      let cost = Math.round((kmh * kmh * (isCar ? 55 : 35) + (isCar ? 40000 : 20000)) / 1000) * 1000;
      if (car && /super|sport/.test(car.shape || '')) cost = Math.round(cost * 1.8 / 1000) * 1000;
      let other = 0;
      if (isCar && v.hitCar && !v.hitCar.mine) { other = Math.round((kmh * kmh * 45 + 50000) / 1000) * 1000; if (v.hitCar.v != null) v.hitCar.v = 0; }
      const total = cost + other, L = this.life, s = L.s;
      s.money -= total; s.stats.spent += total; L._log(-total, isCar ? '교통사고 수리비' : '차 수리비');
      if (car) HC.hurtCar(car, kmh * 0.6);
      s.mood = Math.max(0, s.mood - Math.min(15, kmh / 5));
      this.ui.toast(`💥 쾅! ${Math.round(kmh)}km/h 충돌 — ${isCar ? `내 차 수리비 ${HC.won(cost)}${other ? ` + 상대 차 수리비 ${HC.won(other)}` : ''}` : `수리비 ${HC.won(cost)}`}`, 5);
      if (HC.sound) HC.sound.play('crash');
    }
    updateVehicle(dt) {
      const v = this.vehicle, I = this.input, m = v.mesh;
      const car = v.car;
      const vmax = car ? car.vmax : 9, acc = car ? car.acc : 3;
      let thr = (I.down('KeyW') || I.down('ArrowUp') ? 1 : 0) - (I.down('KeyS') || I.down('ArrowDown') ? 1 : 0);
      if (car && car.fuel <= 0 && thr > 0) { thr = 0; if (!this._noFuelT || performance.now() - this._noFuelT > 4000) { this._noFuelT = performance.now(); this.ui.toast('기름이 없어요! 주유소에서 넣으세요', 3); } }
      if (car && (car.damage || 0) >= 100) { thr = Math.min(thr, 0); if (!this._brokeT || performance.now() - this._brokeT > 5000) { this._brokeT = performance.now(); this.ui.toast('🔧 차가 고장났어요! F로 내려서 주유소 "견인·수리"를 맡기세요', 4); } }
      if (thr > 0) v.speed += acc * dt * (v.speed < 0 ? 3 : 1);
      else if (thr < 0) v.speed -= (v.speed > 0 ? (v.kind === 'boat' ? 14 : 24) : acc * 0.6) * dt; // 브레이크 (자동차는 더 세게)
      else v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), (v.kind === 'boat' ? 2.5 : 3.5) * dt);
      if (I.down('Space')) v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), (v.kind === 'boat' ? 18 : 30) * dt);
      v.speed = HC.clamp(v.speed, -vmax * 0.35, vmax);
      const st = (I.down('KeyA') || I.down('ArrowLeft') ? 1 : 0) - (I.down('KeyD') || I.down('ArrowRight') ? 1 : 0);
      // 핸들 감도: 자동차는 속도가 빠를수록 덜 꺾이고, 천천히 돌아감 (배는 그대로)
      const boat = v.kind === 'boat', sp = Math.abs(v.speed) / 20;
      // 드리프트: 달리는 중 F 를 누르고 있으면 뒷바퀴가 미끄러지며 크게 돎
      const drift = !boat && v.kind === 'car' && I.down('KeyF') && v.speed > 6 && !this.ui.isOpen();
      if (drift && !v.drifting) v.driftT = 0;
      v.drifting = drift; if (drift) v.driftT = (v.driftT || 0) + dt;
      const maxSt = boat ? 0.55 : drift ? 0.62 / (1 + sp * sp * 0.5) : 0.48 / (1 + sp * sp);
      v.steer += (st * maxSt - v.steer) * Math.min(1, dt * (boat ? 6 : drift ? 7 : 4.5));
      const turn = v.steer * v.speed / (v.kind === 'boat' ? 6 : drift ? 3.4 : 4.5);
      const rot0 = m.rotation.y;
      m.rotation.y += turn * dt;
      const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y);
      // 진행 방향(vdir)은 차 머리 방향을 따라가는데, 드리프트 중엔 천천히 따라가서 옆으로 미끄러짐
      if (v.vdir == null || boat) v.vdir = m.rotation.y;
      let slip = Math.atan2(Math.sin(m.rotation.y - v.vdir), Math.cos(m.rotation.y - v.vdir));
      v.vdir += slip * Math.min(1, dt * (drift ? 1.4 : 7));
      slip = Math.atan2(Math.sin(m.rotation.y - v.vdir), Math.cos(m.rotation.y - v.vdir));
      if (Math.abs(slip) > 1.1) { v.vdir = m.rotation.y - Math.sign(slip) * 1.1; slip = Math.sign(slip) * 1.1; }
      v.slip = slip;
      if (Math.abs(slip) > 0.05) v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), Math.abs(slip) * 3.2 * dt); // 옆으로 미끄러지면 속도가 줄어듦
      const mx = Math.sin(v.vdir), mz = Math.cos(v.vdir);
      const nx = m.position.x + mx * v.speed * dt, nz = m.position.z + mz * v.speed * dt;
      const W = this.world;
      let ok = true;
      if (v.kind === 'boat') {
        const wy = W.waterAt ? W.waterAt(nx, nz) : null;
        if (wy == null || W.frozen && W.river && this._inRiver(nx, nz)) ok = false;
        else m.position.y = wy + Math.sin(performance.now() * 0.002) * 0.05;
      } else {
        // 차 충돌: 앞·뒤·모서리 점 검사. 이미 끼어 있는 상태(지금 자리도 막힘)면
        // 덜 막히는 쪽으로는 움직일 수 있게 해서 영영 갇히지 않게 함
        const q = [];
        // 다른 차와 겹쳐 있으면 먼저 밀어내기 (끼임 방지)
        this._unstickCar(m);
        const hitNew = this._carHits(m, nx, nz, m.rotation.y, q, true);
        if (hitNew.n) {
          const hitCur = this._carHits(m, m.position.x, m.position.z, rot0, q, false);
          if (hitCur.n && hitNew.n <= hitCur.n && hitNew.depth <= hitCur.depth + 1e-3) { /* 빠져나가는 중: 허용 */ }
          else { ok = false; v.hitWhat = hitNew.what; v.hitCar = hitNew.car; }
        }
        if (!ok) m.rotation.y = rot0; // 막혔을 때 돌던 것도 취소 → 모서리가 벽·차 안으로 파고들지 않음
        if (ok) {
          let gy = W.groundAt ? W.groundAt(nx, nz) : 0;
          const under = W.colliders.query(nx - 0.3, nx + 0.3, nz - 0.3, nz + 0.3, q);
          for (const c of under) if ((c.tag === 'walk' || c.tag === 'wall') && c.y1 <= m.position.y + 0.6 && c.y1 > gy) gy = c.y1;
          m.position.y += (gy - m.position.y) * Math.min(1, dt * 10);
        }
      }
      if (ok) { m.position.x = nx; m.position.z = nz; }
      else { this._crash(v, Math.abs(v.speed)); v.speed *= -0.25; v.vdir = m.rotation.y; }
      if (!boat) this._skidFx(v, m, dt);
      if (m.userData.wheels) for (const w of m.userData.wheels) w.children.forEach((x) => { x.rotation.x += v.speed * dt / 0.35; });
      if (car) {
        // 연료: km/L → 1m 당 소모
        car.fuel = Math.max(0, car.fuel - Math.abs(v.speed * dt) / 1000 / (car.fuelEff || 12));
        car.odo = (car.odo || 0) + Math.abs(v.speed * dt);
      }
      if (v.kind === 'boat') { this.pos.copy(m.position); this.pos.x += fx * 1.15; this.pos.z += fz * 1.15; this.pos.y += 0.35; /* 조타실 앞 갑판에 앉음 */ this.player.root.position.copy(this.pos); this.player.root.rotation.y = m.rotation.y; HC.animatePerson(this.player, dt, 0, { sit: true }); }
      else this.pos.copy(m.position);
    }
    // 드리프트 흔적: 뒷바퀴 스키드 마크 + 타이어 연기
    _skidFx(v, m, dt) {
      const S = this._skid || (this._skid = (() => {
        const geo = new THREE.PlaneGeometry(0.28, 0.5); geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        const marks = []; for (let i = 0; i < 400; i++) { const k = new THREE.Mesh(geo, mat); k.visible = false; k.matrixAutoUpdate = true; this.scene.add(k); marks.push(k); }
        const sg = new THREE.SphereGeometry(0.5, 8, 6), puffs = [];
        for (let i = 0; i < 40; i++) { const p = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0, depthWrite: false })); p.visible = false; this.scene.add(p); puffs.push({ m: p, t: 0 }); }
        return { marks, puffs, i: 0, pi: 0, acc: 0, world: null };
      })());
      if (S.world !== this.world) { S.world = this.world; for (const k of S.marks) k.visible = false; }
      for (const p of S.puffs) if (p.t > 0) { p.t -= dt; const a = 1 - p.t / 1.2; p.m.scale.setScalar(0.4 + a * 2.2); p.m.position.y += dt * 0.6; p.m.material.opacity = 0.35 * (1 - a); if (p.t <= 0) p.m.visible = false; }
      const sl = Math.abs(v.slip || 0), sp = Math.abs(v.speed);
      if (sl < 0.12 || sp < 3) { S.acc = 0; return; }
      S.acc += sp * dt;
      if (S.acc < 0.35) return; S.acc = 0;
      const r = m.rotation.y, fx = Math.sin(r), fz = Math.cos(r), rx = Math.cos(r), rz = -Math.sin(r);
      const y = m.position.y + 0.03;
      for (const side of [-0.8, 0.8]) {
        const k = S.marks[S.i++ % S.marks.length];
        k.position.set(m.position.x - fx * 1.3 + rx * side, y, m.position.z - fz * 1.3 + rz * side); k.rotation.y = v.vdir; k.visible = true;
        if (Math.random() < 0.5) { const p = S.puffs[S.pi++ % S.puffs.length]; p.t = 1.2; p.m.visible = true; p.m.position.set(k.position.x, y + 0.3, k.position.z); p.m.scale.setScalar(0.4); }
      }
    }
    // 경치 보기 · 놀이기구 탑승 카메라
    updateViewing(dt) {
      const v = this.viewing, I = this.input;
      const sens = 0.0022 * ((HC.settings && HC.settings.sens) || 1);
      if (!this.ui.isOpen()) { v.yaw -= I.mdx * sens; v.pitch = HC.clamp(v.pitch - I.mdy * sens, -1.3, 1.0); }
      let x = v.x, y = v.y, z = v.z;
      if (v.ride) {
        v.rideT = (v.rideT || 0) + dt;
        const T = v.rideT;
        if (v.ride === 'ferris') { const a = T * 0.25 - Math.PI / 2, R = (v.y || 40) * 0.45; x = v.x + Math.cos(a) * 0.01; y = 2 + R + Math.sin(a) * R; z = v.z + Math.cos(a) * R * 0.02; if (T > 25) this.viewing = null; }
        else if (v.ride === 'drop') { y = T < 6 ? 2 + (v.y - 2) * (T / 6) : T < 8 ? v.y : Math.max(2, v.y - (T - 8) * (T - 8) * 14); if (T > 10.5) this.viewing = null; }
        else if (v.ride === 'coaster' && this.world.rideCurves && this.world.rideCurves.coaster) {
          // 레일을 따라 한 바퀴: 첫 언덕까지는 체인으로 천천히, 그다음은 높이에 따라 빨라졌다 느려짐
          const cv = this.world.rideCurves.coaster;
          if (v.u == null) {
            v.len = cv.getLength(); let bu = 0, bd = 1e9, top = -1e9; const q = new THREE.Vector3();
            for (let k = 0; k < 200; k++) { cv.getPointAt(k / 200, q); const d = Math.hypot(q.x - v.x, q.z - v.z); if (d < bd) { bd = d; bu = k / 200; } if (q.y > top) { top = q.y; v.topU = k / 200; } }
            v.u = bu; v.u0 = bu; v.top = top; v.trav = 0; v.lift = true; v.spd = 3;
            v._p = new THREE.Vector3(); v._t = new THREE.Vector3();
          }
          cv.getPointAt(v.u, v._p); cv.getTangentAt(v.u, v._t);
          if (v.lift && ((v.u - v.topU + 1) % 1) < 0.01) v.lift = false;
          const target = v.lift ? (v._t.y > 0.05 ? 4 : 8) : Math.max(6, Math.sqrt(2 * 9.8 * Math.max(0, v.top + 2 - v._p.y)));
          v.spd += (target - v.spd) * Math.min(1, dt * 2);
          if (v.trav > 0.97) v.spd = Math.max(2, v.spd - dt * 12); // 승강장 앞 감속
          const du = v.spd * dt / v.len; v.u = (v.u + du) % 1; v.trav += du;
          // 내가 탄 열차: 맨 앞 칸에 앉아 있고 뒤 칸이 따라옴
          const RC = this.world.rideCurves; RC.coasterRiding = true;
          (RC.coasterCars || []).forEach((cm, k) => { const uu = (v.u - 0.0035 - k * 0.0095 + 1) % 1; cv.getPointAt(uu, cm.position); cv.getTangentAt(uu, v._t); cm.lookAt(cm.position.x + v._t.x, cm.position.y + v._t.y, cm.position.z + v._t.z); });
          cv.getPointAt(v.u, v._p); cv.getTangentAt(v.u, v._t);
          x = v._p.x; y = v._p.y + 1.55; z = v._p.z;
          const baseYaw = Math.atan2(-v._t.x, -v._t.z), basePitch = Math.asin(HC.clamp(v._t.y, -1, 1));
          const offY = v._bY == null ? 0 : HC.clamp(v.yaw - v._bY, -1.6, 1.6), offP = v._bP == null ? 0 : HC.clamp(v.pitch - v._bP, -0.8, 0.8);
          v.yaw = baseYaw + offY; v.pitch = basePitch + offP; v._bY = baseYaw; v._bP = basePitch;
          if (v.trav >= 1) this.viewing = null;
          if (!this.viewing) RC.coasterRiding = false;
        }
        else if (v.ride === 'coaster') { const a = T * 0.9, R = 26; x = v.x + Math.cos(a) * R; z = v.z + Math.sin(a) * R; y = 6 + Math.max(0, Math.sin(a * 2)) * (v.y - 6); v.yaw = -a; if (T > 14) this.viewing = null; }
      }
      this.camera.position.set(x, y, z);
      this.camera.rotation.set(v.pitch, v.yaw, 0, 'YXZ');
      if (!this.viewing) { this.player.root.visible = true; this.ui.toast('내렸어요'); }
    }
    _inRiver(x, z) { const R = this.world.river; return R && x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1; }
    _onDeck(x, z) { const q = []; for (const c of this.world.colliders.query(x - 0.1, x + 0.1, z - 0.1, z + 0.1, q)) if (c.y1 > -0.3) return true; return false; }

    // ---------- 플레이어 걷기 ----------
    updateWalk(dt) {
      const I = this.input, S = this.space;
      if (this.sitting) {
        HC.animatePerson(this.player, dt, 0, { sit: true });
        this.player.root.position.copy(this.pos);
        this.player.root.rotation.y = (this.sitting.rotY || 0);
        if (I.down('KeyW') || I.down('KeyS') || I.down('KeyA') || I.down('KeyD')) this.sitting = null;
        return;
      }
      const f = (I.down('KeyW') ? 1 : 0) - (I.down('KeyS') ? 1 : 0);
      const s = (I.down('KeyD') ? 1 : 0) - (I.down('KeyA') ? 1 : 0);
      const tired = this.life.s.energy < 8;
      const run = I.down('ShiftLeft') && !tired;
      const spd = (run ? 6.2 : 2.6) * (this.life.speedMul ? this.life.speedMul() : 1);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      let mx = fx * f + -fz * -s * -1, mz = fz * f + fx * -s * -1;
      // 오른쪽 벡터 = (-fz, fx)
      mx = fx * f + (-fz) * s; mz = fz * f + fx * s;
      const ml = Math.hypot(mx, mz);
      const tx = ml ? mx / ml * spd : 0, tz = ml ? mz / ml * spd : 0;
      const k = Math.min(1, dt * (this.onGround ? 12 : 2));
      this.vel.x += (tx - this.vel.x) * k; this.vel.z += (tz - this.vel.z) * k;
      if (I.hit('Space') && this.onGround) { this.vel.y = 6.2; if (HC.sound) HC.sound.play('jump'); }
      // 겨울 강 얼음 / 물
      const W = S;
      this.onGround = HC.moveBody(S, this.pos, this.vel, dt, 0.32, 1.75, 0.5);
      let swim = false;
      if (!this.interior && W.waterAt) {
        const wy = W.waterAt(this.pos.x, this.pos.z);
        if (wy != null) {
          if (W.frozen && this._inRiver(this.pos.x, this.pos.z)) { if (this.pos.y < wy) { this.pos.y = wy; this.vel.y = 0; this.onGround = true; } }
          else if (this.pos.y < wy - 1.1) { this.pos.y = wy - 1.1; this.vel.y = Math.max(0, this.vel.y); swim = true; this.onGround = true; }
        }
      }
      const b = S.bounds; if (b) { this.pos.x = HC.clamp(this.pos.x, b.x0, b.x1); this.pos.z = HC.clamp(this.pos.z, b.z0, b.z1); }
      const hs = Math.hypot(this.vel.x, this.vel.z);
      this.player.root.position.copy(this.pos);
      if (hs > 0.3) {
        const want = Math.atan2(this.vel.x, this.vel.z);
        let d = want - this.player.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        this.player.root.rotation.y += d * Math.min(1, dt * 10);
      }
      HC.animatePerson(this.player, dt, this.onGround ? hs : 0.5, { holdLeash: this.pets.length > 0 && this.leash, swim });
      this.life.onMove(dt, hs, run, swim);
      if (HC.sound) { this._surfT = (this._surfT || 0) - dt; if (this._surfT <= 0) { this._surfT = 0.25; this._surf = this._surface(swim); } HC.sound.walk(hs * dt, swim ? 'water' : this._surf, run, this.onGround); }
    }
    // 발밑 바닥 종류 (발소리용)
    _surface(swim) {
      if (swim) return 'water';
      if (this.interior) return (this.interior.ctx && this.interior.ctx.floor) === 'wood' ? 'wood' : 'tile';
      const W = this.world, p = this.pos;
      if (W.frozen && this._inRiver(p.x, p.z)) return 'snow';
      if (this.clock.season === 'winter' && this.sky.weather === 'snow') return 'snow';
      const q = [];
      for (const c of W.colliders.query(p.x - 0.1, p.x + 0.1, p.z - 0.1, p.z + 0.1, q)) {
        if (Math.abs(c.y1 - p.y) < 0.35 && p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1) return c.tag === 'walk' ? (p.y > 2 ? 'metal' : 'pave') : 'pave';
      }
      if (p.y < 0.3) for (const r of W.roads || []) {
        const dx = r.x1 - r.x0, dz = r.z1 - r.z0, L2 = dx * dx + dz * dz || 1, t = HC.clamp(((p.x - r.x0) * dx + (p.z - r.z0) * dz) / L2, 0, 1);
        if (Math.hypot(r.x0 + dx * t - p.x, r.z0 + dz * t - p.z) < (r.w || 8) / 2 + 0.3) return 'asphalt';
      }
      return this.clock.season === 'winter' ? 'snow' : 'grass';
    }

    // ---------- 카메라 ----------
    updateCamera(dt) {
      const I = this.input;
      if (!this.ui.isOpen()) {
        const sens = 0.0022 * ((HC.settings && HC.settings.sens) || 1);
        this.yaw -= I.mdx * sens; this.pitch -= I.mdy * sens;
        this.pitch = HC.clamp(this.pitch, -1.35, 1.0);
        if (I.wheel) { this.camDist = HC.clamp(this.camDist + I.wheel * 0.6, 1.6, 14); if (this.camDist <= 1.6 && I.wheel < 0) this.firstPerson = true; else if (I.wheel > 0) this.firstPerson = false; }
      }
      const cam = this.camera;
      const v = this.vehicle;
      const fp = this.firstPerson && !(v && v.kind === 'boat');
      this.player.root.visible = !(fp && !v) && !(v && v.kind === 'car');
      const eye = new V3(this.pos.x, this.pos.y + (this.sitting ? 1.15 : 1.62), this.pos.z);
      if (v && v.kind === 'car') {
        if (fp) {
          const m = v.mesh, S = m.userData.S || {};
          eye.set(m.position.x, m.position.y + 1.15, m.position.z).addScaledVector(new V3(Math.cos(m.rotation.y), 0, -Math.sin(m.rotation.y)), -0.38).addScaledVector(new V3(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)), -0.2);
          cam.position.copy(eye);
          cam.rotation.set(this.pitch * 0.6, m.rotation.y + Math.PI + (this.yaw - m.rotation.y - Math.PI) * 0, 0, 'YXZ');
          cam.rotation.y = m.rotation.y + Math.PI; cam.rotation.x = Math.max(-0.3, Math.min(0.3, this.pitch));
          this.yaw = m.rotation.y + Math.PI;
          return;
        }
        // 차 뒤를 천천히 따라감
        let d = (v.mesh.rotation.y + Math.PI) - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(v.speed) > 1) this.yaw += d * Math.min(1, dt * 2.5);
        eye.y = v.mesh.position.y + 1.6;
      }
      if (fp) {
        cam.position.copy(eye);
        cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
        return;
      }
      const dist = v && v.kind === 'car' ? Math.max(6.5, this.camDist + 2.5) : this.camDist;
      const dir = new V3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      // 벽에 카메라가 박히지 않게
      let dd = dist;
      const S = this.space, q = [];
      for (let t = 0.4; t <= dist; t += 0.3) {
        const px = eye.x + dir.x * t, py = eye.y + dir.y * t, pz = eye.z + dir.z * t;
        let hit = false;
        for (const c of S.colliders.query(px - 0.15, px + 0.15, pz - 0.15, pz + 0.15, q)) {
          if (c.tag === 'trigger' || c.tag === 'water') continue;
          if (px > c.x0 - 0.15 && px < c.x1 + 0.15 && pz > c.z0 - 0.15 && pz < c.z1 + 0.15 && py > c.y0 - 0.1 && py < c.y1 + 0.1) { hit = true; break; }
        }
        if (hit || (S.groundAt && py < S.groundAt(px, pz) + 0.2)) { dd = Math.max(0.5, t - 0.35); break; }
      }
      cam.position.copy(eye).addScaledVector(dir, dd);
      cam.lookAt(eye.x, eye.y - 0.1, eye.z);
    }

    // ---------- 상호작용 지점 찾기 ----------
    findNear() {
      const S = this.space; if (!S || !S.points) return null;
      let best = null, bd = 1e9;
      const px = this.vehicle ? this.vehicle.mesh.position.x : this.pos.x, pz = this.vehicle ? this.vehicle.mesh.position.z : this.pos.z;
      for (const p of S.points) {
        const r = p.r || 2;
        const dx = p.x - px, dz = p.z - pz;
        if (Math.abs(dx) > r + 0.5 || Math.abs(dz) > r + 0.5) continue;
        if (p.y != null && Math.abs(p.y - this.pos.y) > 3) continue;
        const d = Math.hypot(dx, dz);
        if (d < r && d < bd) { bd = d; best = p; }
      }
      // 배 위에서는 바다 어디서든 낚시
      if (this.vehicle && this.vehicle.kind === 'boat' && !best) best = { kind: 'boatfish', name: this.worldId && this.worldId !== 'korea' ? '호수 낚시' : '바다 낚시', x: px, z: pz };
      return best;
    }

    // ---------- 루프 ----------
    _loop(now) {
      requestAnimationFrame(this._loop);
      let dt = (now - this.last) / 1000; this.last = now;
      if (dt > 0.1) dt = 0.1;
      this._fpsAcc += dt; this._fpsN++;
      if (this._fpsAcc > 0.5) { this.fps = this._fpsN / this._fpsAcc; this._fpsAcc = 0; this._fpsN = 0; }
      if (HC.settings) HC.settings.track(this, (now - (this._lastRaw || now)) / 1000); this._lastRaw = now;
      this.step(dt);
      this.render();
      this.input.endFrame();
    }
    step(dt) {
      if (this.state !== 'play') { this.titleSpin(dt); return; }
      const paused = this.ui.pausesTime();
      if (!paused) {
        if (!this.life._activity && this.clock.speed !== 1) this.clock.speed = 1; // 활동이 끝나면 항상 정상 속도(하루 24분)
        this.clock.tick(dt, (d) => this.life.onNewDay(d));
        if (this.viewing) this.player.root.visible = false;
        else if (this.vehicle) this.updateVehicle(dt); else this.updateWalk(dt);
        this.life.update(dt);
        if (HC.sound) HC.sound.update(dt, this);
      }
      if (this.viewing) this.updateViewing(dt); else this.updateCamera(dt);
      if (HC.Gun) HC.Gun.of(this).update(dt); // M4A1 (js/gun.js): 1 꺼내기 · 좌클릭 사격 · 우클릭 조준 · R 재장전
      const outdoor = !this.interior;
      const focus = this.vehicle ? this.vehicle.mesh.position : this.pos;
      this.sky.update(dt, this.clock, focus, outdoor);
      if (this.sky._season !== this.clock.season && this.world) this.sky.applySeason(this.world, this.clock.season);
      if (outdoor) {
        this.sky.applyNight(this.world);
        const blockers = [{ x: focus.x, z: focus.z }];
        if (this.vehicle && this.vehicle.kind !== 'boat') { const vm = this.vehicle.mesh, L = (vm.userData.len || 4.4) / 2; for (const k of [-1, 1]) blockers.push({ x: vm.position.x + Math.sin(vm.rotation.y) * L * k, z: vm.position.z + Math.cos(vm.rotation.y) * L * k }); }
        if (this.life._bus && this.life._bus.mesh) blockers.push({ x: this.life._bus.mesh.position.x, z: this.life._bus.mesh.position.z });
        if (this.crowd) for (const p of this.crowd.people) if (p.x != null && Math.abs(p.x - focus.x) < 80 && Math.abs(p.z - focus.z) < 80) blockers.push(p);
        for (const m of this.life.carMeshes.values()) if (m.parent && (!this.vehicle || this.vehicle.mesh !== m) && Math.abs(m.position.x - focus.x) < 120 && Math.abs(m.position.z - focus.z) < 120) { const L = (m.userData.len || 4.4) / 2; for (const k of [-1, 0, 1]) blockers.push({ x: m.position.x + Math.sin(m.rotation.y) * L * k, z: m.position.z + Math.cos(m.rotation.y) * L * k }); } // 길에 세워 둔 내 차
        if (this.danger) this.danger.blockers(blockers);
        if (this.traffic) this.traffic.update(dt, focus, blockers);
        if (this.crowd) this.crowd.update(dt, focus, true);
        if (this.world.update) this.world.update(dt, this.clock.minute);
        this._updateLamps(focus);
      } else if (this.interior.update) this.interior.update(dt, this);
      this.life.updatePets(dt);
      this.near = this.ui.isOpen() ? null : this.findNear();
      this.ui.update(dt);
    }
    _updateLamps(focus) {
      const W = this.world, on = this.sky.nightLevel > 0.3;
      if (!W.lamps || !this.lampLights) return;
      if (!this._lampT || performance.now() - this._lampT > 500) {
        this._lampT = performance.now();
        const near = W.lamps.map((l) => ({ l, d: (l.x - focus.x) ** 2 + (l.z - focus.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, this.lampLights.length);
        this.lampLights.forEach((L, i) => { const n = near[i]; if (n) { L.position.set(n.l.x, n.l.y - 0.3, n.l.z); } });
      }
      for (const L of this.lampLights) L.intensity = on ? 1.1 : 0;
    }
    render() {
      if (this.state !== 'play' && !this._titleReady) return;
      const sc = this.interior ? this.interior.scene : this.scene;
      this.renderer.render(sc, this.camera);
    }
    // 타이틀 화면 배경: 도시를 천천히 돌며 보여 줌
    titleSpin(dt) {
      if (!this.world) return;
      this._ta = (this._ta || 0) + dt * 0.04;
      const c = this.world.spawn;
      this.camera.position.set(c.x + Math.cos(this._ta) * 160, 90, c.z + Math.sin(this._ta) * 160);
      this.camera.lookAt(c.x, 10, c.z);
      this.clock.tick(dt * 6, () => {}); // 타이틀 화면에선 하루 처리 안 함
      this.sky.update(dt, this.clock, this.camera.position, true);
      this.sky.applyNight(this.world);
      if (this.world.update) this.world.update(dt, this.clock.minute);
      if (this.traffic) this.traffic.update(dt, this.camera.position, []);
    }
  };

  addEventListener('load', () => {
    const g = new HC.Game();
    HC.game = g;
    // 타이틀 배경용으로 도시를 먼저 만들어 둠
    setTimeout(() => {
      try { g.loadWorld('korea'); g.sky.applySeason(g.world, g.clock.season); g._titleReady = true; } catch (e) { console.error(e); }
      g.ui.showTitle();
      const ld = HC.$('loading'); ld.classList.add('done'); setTimeout(() => ld.remove(), 700);
    }, 30);
  });
})(window.HC);
