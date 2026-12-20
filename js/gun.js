// =====================================================================
// 하루 시티 — 총기 (시가전 택티컬 urban-fps 의 총 · 모델 · 소리를 그대로 가져옴)
//  · 모델/카탈로그: js/weapons_lib.js (window.UrbanFPS.WEAPON_CATALOG · buildWeaponMesh)
//  · 소리: js/gunaudio_lib.js (urban-fps AudioEngine: 녹음 총성 · 합성 총성 · 장전음) + js/gunsamples.js
//  · 1: 꺼내기/넣기 · 2: 다음 총 · B: 사격 모드(연발/점사/단발) · 좌클릭 사격 · 우클릭 조준 · R 재장전
//  · 1인칭: 카메라에 붙은 뷰모델(별도 장면으로 그려 벽에 파묻히지 않음) · 3인칭: 어깨 견착 + 어깨 너머 카메라
//  · 한 발(산탄은 한 알)마다 g.onGunShot(origin, dir, damage, info) 호출 — 사람·차 명중 처리는 그쪽에서
//  · 차 안 · 건물 안 · 앉아 있을 때 · 구경(viewing) 중에는 자동으로 넣음
//  · 가방 아이템: 총 = 'm4a1' 또는 'gun_<카탈로그 id>', 탄약 = AMMO_ITEM[탄종]
//  · 저장: s.gunMags = { 아이템 id: 탄창에 남은 탄 } · s.gunLast = 마지막으로 든 총 아이템 id
//  · 총포사: HC.gunShopMenu (Life.prototype.services.gunshop)
// =====================================================================
(function (HC) {
  'use strict';
  const V3 = THREE.Vector3;
  const U = window.UrbanFPS || {};
  const CATALOG = U.WEAPON_CATALOG || {};
  const CATS = U.WEAPON_CATEGORIES || {};
  const RANGE = 400;

  // ===================================================================
  // 가방 아이템 (총 · 탄약) — 가게에서는 팔지 않고 총포사에서만
  // ===================================================================
  const GUN_IDS = Object.keys(CATALOG).filter((id) => !CATALOG[id].flame); // 화염방사기 제외
  const itemOf = (id) => (id === 'm4a1' ? 'm4a1' : 'gun_' + id);
  const gunOfItem = {};
  for (const id of GUN_IDS) gunOfItem[itemOf(id)] = id;
  const AMMO_ITEM = {
    '5.56mm': 'ammo_556', '7.62x51mm': 'ammo_762n', '7.62x39mm': 'ammo_762k', '7.62x54R': 'ammo_762r',
    '9mm': 'ammo_9mm', '.45ACP': 'ammo_45acp', '.50AE': 'ammo_50ae', '9x39mm': 'ammo_9x39',
    '12ga': 'ammo_12g', '.408': 'ammo_408', '.50BMG': 'ammo_50bmg',
    '.30-06': 'ammo_3006', '.30Carbine': 'ammo_30c', '7.92x57mm': 'ammo_792m', '7.92x33mm': 'ammo_792k'
  };
  // 탄종: [이름, 이모지, 발당 가격, 발당 무게(칸), 작은 상자, 큰 상자]
  const AMMO_INFO = {
    '5.56mm': ['5.56mm 탄약', '🟡', 1200, 0.006, 30, 180],
    '7.62x51mm': ['7.62x51mm 나토탄', '🟠', 1800, 0.008, 20, 200],
    '7.62x39mm': ['7.62x39mm 탄약', '🟤', 1000, 0.007, 30, 150],
    '7.62x54R': ['7.62x54R 탄약', '🔴', 1600, 0.008, 20, 200],
    '9mm': ['9mm 권총탄', '🔵', 700, 0.004, 50, 200],
    '.45ACP': ['.45 ACP 탄약', '🟣', 900, 0.005, 50, 150],
    '.50AE': ['.50 AE 매그넘탄', '⚫', 3500, 0.008, 14, 70],
    '9x39mm': ['9x39mm 아음속탄', '🟢', 2500, 0.007, 20, 100],
    '12ga': ['12게이지 산탄', '🔴', 1500, 0.012, 14, 70],
    '.408': ['.408 샤이택탄', '⚪', 15000, 0.03, 7, 35],
    '.50BMG': ['.50 BMG 대물탄', '⚫', 20000, 0.04, 10, 40],
    '.30-06': ['.30-06 소총탄', '🟠', 1600, 0.008, 8, 80],
    '.30Carbine': ['.30 카빈탄', '🟡', 900, 0.005, 15, 120],
    '7.92x57mm': ['7.92x57mm 마우저탄', '🟤', 1500, 0.008, 25, 200],
    '7.92x33mm': ['7.92x33mm 쿠르츠탄', '🟤', 1300, 0.007, 30, 150]
  };
  // 분류별 [가격, 무게, 가게 탭]
  const CAT_INFO = {
    PISTOL: [1000000, 1.0, 'pistol'], SMG: [2500000, 2.0, 'smg'], AR: [4000000, 3.0, 'rifle'], BR: [5000000, 3.5, 'rifle'],
    DMR: [6500000, 4.0, 'sniper'], SR: [9000000, 5.0, 'sniper'], SG: [2500000, 3.5, 'shotgun'],
    LMG: [8000000, 5.5, 'mg'], GPMG: [11000000, 6.0, 'mg'], MINIGUN: [60000000, 9.0, 'mg']
  };
  const PRICE = { deagle: 1500000, p320: 900000, glock19: 800000, m1911: 1100000, luger: 1300000, m82: 25000000, cheytac: 22000000, m24: 9000000, m1903: 7000000, kar98k: 6500000, m2browning: 40000000 };
  const WEIGHT = { m82: 6.5, cheytac: 5.5, m134: 9, uzi: 1.8, vector: 2.2 };
  const SHOP_TABS = [['pistol', '권총'], ['smg', '기관단총'], ['rifle', '소총'], ['sniper', '저격·지정사수'], ['shotgun', '산탄총'], ['mg', '기관총'], ['ammo', '탄약']];
  const catOf = (w) => CAT_INFO[w.category] || CAT_INFO.AR;
  const gunName = (w) => (w.id === 'm4a1' ? 'M4A1 소총' : `${w.shortName} ${(CATS[w.category] || {}).label || ''}`.trim());
  const modeLabel = (m) => (m === 'AUTO' ? '연발' : m === 'BURST' ? '점사' : '단발');

  function registerItems() {
    const D = HC.DATA; if (!D || !D.items) return;
    const it = D.items;
    for (const id of GUN_IDS) {
      const w = CATALOG[id], c = catOf(w), iid = itemOf(id);
      const desc = `${(CATS[w.category] || {}).label || '총'} · ${w.ammoType} · 피해 ${w.damage}${w.pellets ? '×' + w.pellets : ''} · ${w.rpm}RPM · 탄창 ${w.magSize}. 1 꺼내기/넣기 · 2 다음 총 · B 사격 모드 · R 재장전.`;
      it[iid] = Object.assign(it[iid] || {}, {
        name: it[iid] && it[iid].name || gunName(w), emoji: '🔫', cat: 'gear', sub: 'weapon',
        price: PRICE[id] || Math.round(c[0] * (0.85 + Math.min(0.6, w.damage / 150)) / 10000) * 10000,
        w: WEIGHT[id] || c[1], use: null, desc, stores: [], gun: id
      });
    }
    for (const t in AMMO_ITEM) {
      const a = AMMO_INFO[t], iid = AMMO_ITEM[t];
      it[iid] = Object.assign(it[iid] || {}, {
        name: a[0], emoji: a[1], cat: 'gear', sub: 'ammo', price: a[2], w: a[3], use: null,
        desc: `${t} 탄약 (낱발). R 로 재장전할 때 가방에서 꺼내 써요.`, stores: [], ammo: t
      });
    }
  }
  registerItems();

  // ===================================================================
  // 모델: urban-fps buildWeaponMesh + 움직이지 않는 부품 합치기
  // ===================================================================
  function buildModel(id, renderer, linearColors) {
    if (!U.weaponEnvMap && U.createWeaponEnvMap) { try { U.weaponEnvMap = U.createWeaponEnvMap(renderer); } catch (e) { /* 반사 없이 */ } }
    const M = U.buildWeaponMesh(id);
    if (linearColors) { // 본 장면은 sRGB 출력이라 같은 색으로 보이도록 재질 색을 선형으로
      const seen = new Set();
      M.group.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        for (const m of [].concat(o.material)) if (m && !seen.has(m) && m.color && !m.map) { seen.add(m); m.color.convertSRGBToLinear(); }
      });
      M.muzzleFlash.traverse((o) => { o.castShadow = false; });
    }
    const keep = [M.magMesh, M.chargingHandle, M.muzzleFlash, M.slideMesh, M.spinner, M.sightDot].filter(Boolean);
    mergeInto(M.group, keep);
    for (const k of keep) if (k !== M.muzzleFlash) mergeInto(k, []);
    M.group.traverse((o) => { o.frustumCulled = false; });
    return M;
  }
  // 움직이지 않는 부품을 재질별로 합쳐 드로콜을 줄임 (모양은 그대로)
  function mergeInto(root, keep) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map(), dead = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.transparent || o.renderOrder || o.material.vertexColors) return;
      if (!o.geometry || !o.geometry.attributes.position) return; // (재질이 하나면 groups 는 무시해도 같음)
      for (let p = o; p && p !== root; p = p.parent) { if (keep.includes(p) || !p.visible) return; }
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      let b = buckets.get(o.material); if (!b) buckets.set(o.material, (b = []));
      b.push({ geo: o.geometry, m, cs: o.castShadow });
      dead.push(o);
    });
    for (const o of dead) o.parent.remove(o);
    for (const [mat, list] of buckets) { const mesh = new THREE.Mesh(HC.mergeGeos(list), mat); mesh.castShadow = list[0].cs; root.add(mesh); }
  }

  // 총구 화염 (urban-fps WeaponController.fire / update 의 화염 처리)
  function flashScale(w) {
    if (w.id === 'vss' || w.suppressed) return 0.3;
    let s = 0.75 + Math.min(1, (w.damage || 30) / 120) * 0.75;
    if (w.category === 'PISTOL') s *= 0.7; else if (w.category === 'SMG') s *= 0.8; else if (w.category === 'SG') s *= 1.35;
    if (w.id === 'm82' || w.id === 'cheytac') s *= 1.25;
    return s;
  }
  function flashOn(mf, fs, w) {
    mf.visible = true;
    mf.rotation.z = Math.random() * Math.PI * 2;
    mf.scale.setScalar(fs * (0.8 + Math.random() * 0.45) * (w.spinUp ? 1.4 : 1));
    const U2 = mf.userData;
    if (!U2 || !U2.starMat) return;
    U2.starMat.map = U2.stars[(Math.random() * U2.stars.length) | 0];
    U2.star2Mat.map = U2.stars[(Math.random() * U2.stars.length) | 0];
    U2.star2.rotation.z = Math.random() * Math.PI * 2;
    U2.star.scale.setScalar(0.75 + Math.random() * 0.5);
    U2.sideMats.forEach((m) => { m.map = U2.sides[(Math.random() * U2.sides.length) | 0]; });
    mf.children.forEach((ch) => { if (ch.isGroup) ch.scale.set(0.7 + Math.random() * 0.6, 0.8 + Math.random() * 0.5, 1); });
    U2.glow.scale.setScalar(0.8 + Math.random() * 0.4);
    U2.supp = w.id === 'vss' || !!w.suppressed;
  }
  function flashFade(mf, k) {
    const U2 = mf.userData; if (!U2 || !U2.starMat) return;
    const a = Math.pow(Math.max(0, k), 0.6) * (U2.supp ? 0.25 : 1);
    U2.starMat.opacity = a; U2.star2Mat.opacity = a * 0.85;
    U2.sideMats.forEach((m) => { m.opacity = a * 0.95; });
    U2.glowMat.opacity = a * 0.55;
  }

  // ===================================================================
  // 소리: urban-fps AudioEngine 하나를 하루 시티 AudioContext · 효과음 버스에 연결
  // ===================================================================
  const GA = {
    eng: null,
    get() {
      const S = HC.sound;
      if (!S || S.muted || !U.AudioEngine) return null;
      if (this.eng) return this.eng;
      const b = S.bus ? S.bus() : null;
      const ctx = b && b.ctx, out = b && (b.sfx || b.master);
      if (!ctx || !out) return null;
      const e = new U.AudioEngine();
      e.ctx = ctx;
      e.masterGain = ctx.createGain(); e.masterGain.gain.value = e.volume; e.masterGain.connect(out);
      e.bodyGain = e.masterGain;
      const mk = (sec) => { const n = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return buf; };
      e.noiseBuffer = mk(2); e.longNoiseBuffer = mk(4);
      U.GUN_SAMPLES = HC.GUN_SAMPLES || {};
      e._loadGunSamples();
      this.eng = e;
      return e;
    },
    get samples() { return (this.eng && this.eng.samples) || {}; },
    shot(id, single) { const e = this.get(); if (e) e.playShot(id, 0, null, single); },
    shotAt(id, dist) { const e = this.get(); if (e) e.playShot(id, Math.max(0.5, dist || 0), null, false); },
    reload(stage) { const e = this.get(); if (e) e.playReloadStage(stage); },
    empty() { const e = this.get(); if (e) e.playEmptyClick(); }
  };
  HC.gunAudio = GA;

  // ===================================================================
  // HC.Gun
  // ===================================================================
  const _v1 = new V3(), _v2 = new V3(), _v3 = new V3(), _q = [];
  HC.Gun = class {
    constructor(g) {
      this.g = g;
      this.equipped = false;
      this.cur = null;        // 지금 든 총의 카탈로그 id
      this.models = {};       // id → { vm, tp }
      this.modes = {};        // id → 사격 모드
      this.ads = 0; this.cool = 0; this.drawT = 0; this.burst = 0; this.spin = 0; this.boltT = 0;
      this.reloading = false; this.reloadT = 0; this.stage = {};
      this.kickZ = 0; this.kickRX = 0; this.roll = 0; this.bob = 0; this.breath = 0; this.slideKick = 0;
      this.flashT = 0; this.flashMax = 0.06;
      this.puffs = [];
      // 뷰모델: 별도 장면 + 카메라 (본 장면을 그린 뒤 깊이만 지우고 덧그림)
      this.vmScene = new THREE.Scene();
      this.vmCam = new THREE.PerspectiveCamera(75, 1, 0.01, 20);
      this.vmHemi = new THREE.HemisphereLight(0xd2d7de, 0x3b3d40, 0.85);
      this.vmSun = new THREE.DirectionalLight(0xeef1f5, 0.92);
      this.vmAmb = new THREE.AmbientLight(0xffffff, 0.06);
      this.vmFlashLight = new THREE.PointLight(0xffaa44, 0, 3);
      this.vmScene.add(this.vmHemi, this.vmSun, this.vmAmb, this.vmFlashLight);
      this.vmRoot = new THREE.Group();
      this.vmScene.add(this.vmRoot);
      this.tpRoot = new THREE.Group();
      this.flashLight = new THREE.PointLight(0xffaa44, 0, 14, 2);
      this._hud();
      this._migrate();
      // 본 render 뒤에 뷰모델을 덧그림 (main.js 를 건드리지 않고 인스턴스에서만 감쌈)
      const orig = g.render;
      g.render = (...a) => { orig.apply(g, a); this.renderViewmodel(); };
    }
    get life() { return this.g.life; }
    get w() { return this.cur ? CATALOG[this.cur] : null; }
    get item() { return this.cur ? itemOf(this.cur) : null; }
    _mags() { const s = this.life.s; if (!s) return {}; if (!s.gunMags) this._migrate(); return s.gunMags; }
    // 예전 저장: s.gunMag (M4 하나) → s.gunMags
    _migrate() {
      const s = this.life && this.life.s; if (!s || s.gunMags) return;
      s.gunMags = {};
      if (s.gunMag != null) { s.gunMags.m4a1 = s.gunMag; delete s.gunMag; }
    }
    magOf(iid) { const m = this._mags(); const id = gunOfItem[iid]; return m[iid] != null ? m[iid] : (id ? CATALOG[id].magSize : 0); }
    get mag() { return this.item ? this.magOf(this.item) : 0; }
    set mag(n) { if (this.item) this._mags()[this.item] = n; }
    get ammoItem() { return this.w ? AMMO_ITEM[this.w.ammoType] : null; }
    get reserve() { const a = this.ammoItem; return a && this.life.s ? this.life.bagCount(a) : 0; }
    // 가방에 있는 총 (가방 순서)
    owned() { const s = this.life.s; return s ? s.bag.filter((b) => gunOfItem[b.id] && b.n > 0).map((b) => b.id) : []; }
    has(iid) { return !!(this.life.s && this.life.bagCount(iid || this.item) > 0); }

    // ---------- 꺼내기 / 넣기 / 바꾸기 ----------
    _why() {
      const g = this.g;
      if (g.vehicle) return '차를 타고 있을 때는 총을 꺼낼 수 없어요';
      if (g.interior) return '건물 안에서는 총을 꺼낼 수 없어요';
      if (g.viewing || g.sitting) return '지금은 총을 꺼낼 수 없어요';
      return null;
    }
    toggle() {
      if (this.equipped) { this.holster(); return; }
      const own = this.owned();
      if (!own.length) { this.g.ui.toast('가방에 총이 없어요', 2); return; }
      const last = this.life.s.gunLast;
      this.equip(own.includes(last) ? last : own[0]);
    }
    cycle() {
      const own = this.owned();
      if (!own.length) { this.g.ui.toast('가방에 총이 없어요', 2); return; }
      if (!this.equipped) { this.toggle(); return; }
      if (own.length < 2) { this.g.ui.toast('가진 총이 하나뿐이에요', 1.5); return; }
      const i = own.indexOf(this.item);
      this.equip(own[(i + 1) % own.length]);
    }
    // iid: 가방 아이템 id ('m4a1' / 'gun_<id>'), 이미 들고 있으면 넣기
    toggleItem(iid) { if (this.equipped && this.item === iid) this.holster(); else this.equip(iid); }
    equip(iid) {
      if (!iid) { const own = this.owned(); iid = own.includes(this.life.s.gunLast) ? this.life.s.gunLast : own[0]; }
      const id = gunOfItem[iid];
      if (!id || !this.has(iid)) { this.g.ui.toast('가방에 그 총이 없어요', 2); return false; }
      const why = this._why(); if (why) { this.g.ui.toast(why, 2); return false; }
      if (this.equipped) this.holster(true);
      const w = CATALOG[id];
      let M = this.models[id];
      if (!M) {
        try { M = this.models[id] = { vm: buildModel(id, this.g.renderer, false), tp: buildModel(id, this.g.renderer, true) }; }
        catch (e) { console.error(e); this.g.ui.toast('총 모델을 만들지 못했어요', 2); return false; }
        this.vmRoot.add(M.vm.group); this.tpRoot.add(M.tp.group);
        M.tp.group.rotation.y = Math.PI; // 총의 앞(-z) → 사람의 앞(+z)
      }
      for (const k in this.models) { this.models[k].vm.group.visible = k === id; this.models[k].tp.group.visible = k === id; }
      this.cur = id; this.M = M;
      this.vmFlashLight.position.set(0, M.vm.muzzleY, M.vm.muzzleZ);
      this.life.s.gunLast = iid;
      if (!this.modes[id]) this.modes[id] = w.defaultFireMode || (w.fireModes || ['SEMI'])[0];
      GA.get();
      this.equipped = true;
      this.drawT = w.drawTime || 0.4;
      this.reloading = false; this.ads = 0; this.burst = 0; this.spin = 0; this.boltT = 0; this.cool = 0;
      this._resetParts();
      this.g.player.torso.add(this.tpRoot);
      if (!this.flashLight.parent) this.g.scene.add(this.flashLight);
      GA.reload('boltRack');
      this.g.ui.toast(`🔫 ${this.life.itemName ? this.life.itemName(iid) : gunName(w)} — 좌클릭 사격 · 우클릭 조준 · R 재장전 · B 사격 모드 · 2 다음 총`, 3);
      return true;
    }
    holster(silent) {
      if (!this.equipped) return;
      this.equipped = false;
      this.reloading = false; // 장전 중이었으면 취소 (탄은 그대로)
      this._resetParts();
      if (this.tpRoot.parent) this.tpRoot.parent.remove(this.tpRoot);
      for (const a of this.g.player.arms) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); } // IK 자세 풀기
      this.flashLight.intensity = 0;
      this._setFov(0);
      this.ammoEl.style.display = 'none'; this.crossEl.style.display = 'none'; this.scopeEl.style.display = 'none';
      const ch = document.getElementById('crosshair'); if (ch) ch.style.visibility = '';
      if (!silent) this.g.ui.toast('총을 가방에 넣었어요', 1.5);
    }
    _resetParts() {
      const M = this.M; if (!M) return;
      for (const P of [M.vm, M.tp]) {
        if (P.magMesh) { const r = P.magRestPos; P.magMesh.position.set(r.x, r.y, r.z); P.magMesh.rotation.set(0, 0, 0); P.magMesh.visible = true; }
        if (P.chargingHandle) P.chargingHandle.position.z = P.handleRestZ;
        if (P.slideMesh) P.slideMesh.position.z = 0;
        P.muzzleFlash.visible = false;
      }
    }
    toggleMode() {
      const w = this.w, ms = (w && w.fireModes) || ['SEMI'];
      if (ms.length < 2) { this.g.ui.toast(`${modeLabel(ms[0])} 전용 총이에요`, 1.5); return; }
      const m = ms[(ms.indexOf(this.modes[this.cur]) + 1) % ms.length];
      this.modes[this.cur] = m; this.burst = 0;
      GA.empty();
      this.g.ui.toast(`사격 모드: ${modeLabel(m)}`, 1.2);
    }

    // ---------- 재장전 ----------
    startReload() {
      const w = this.w;
      if (!this.equipped || this.reloading || this.mag >= w.magSize) return;
      if (this.reserve <= 0) { this.g.ui.toast(`${w.ammoType} 탄약이 없어요 (총포사에서 살 수 있어요)`, 2); GA.empty(); return; }
      this.reloading = true; this.reloadT = w.reloadTime; this.ads = Math.min(this.ads, 0.5);
      this.stage = { magOut: false, magIn: false, boltRack: false };
    }
    _finishReload() {
      const w = this.w, need = w.magSize - this.mag, take = Math.min(need, this.reserve);
      if (take > 0 && this.life.takeBag(this.ammoItem, take)) this.mag = this.mag + take;
      this.reloading = false;
    }

    // ---------- 사격 ----------
    _aim(out, dir) {
      const g = this.g, cam = g.camera;
      cam.updateMatrixWorld();
      cam.getWorldPosition(out);
      cam.getWorldDirection(dir);
      if (!g.firstPerson) {
        // 3인칭: 화면 가운데(카메라)에서 쏘되, 플레이어 몸 앞에서 시작
        const eye = _v3.set(g.pos.x, g.pos.y + 1.45, g.pos.z);
        const t = Math.max(0, eye.sub(out).dot(dir) + 0.45);
        out.addScaledVector(dir, t);
      }
    }
    fire() {
      const g = this.g, w = this.w, M = this.M;
      if (!this.equipped || !w || !M) return;
      this.mag = this.mag - 1;
      const origin = new V3(), aim = new V3();
      this._aim(origin, aim);
      const spread = THREE.MathUtils.lerp(w.hipSpread, w.adsSpread, this.ads);
      const pellets = w.pellets || 1;
      const up0 = _v1.set(0, 1, 0), right = _v2.crossVectors(aim, up0).normalize(), up = new V3().crossVectors(right, aim).normalize();
      let firstHit = null;
      for (let p = 0; p < pellets; p++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
        const dir = aim.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
        const hit = this._rayWorld(origin, dir, RANGE);
        if (hit && (p < 3 || pellets === 1)) this._puff(hit.point);
        if (p === 0) firstHit = hit;
        if (g.onGunShot) {
          try { g.onGunShot(origin.clone(), dir, w.damage, { weapon: w.id, item: this.item, pellet: p, pellets, category: w.category, wallDist: hit ? hit.dist : Infinity, wallPoint: hit ? hit.point : null }); }
          catch (e) { console.error(e); }
        }
      }
      // 카메라 반동 (urban-fps: recoilPitch · recoilYaw)
      const now = performance.now();
      const mode = this.modes[this.cur];
      const single = mode !== 'AUTO' || now - (this._lastShotT || 0) > 260;
      const k = 1 - this.ads * 0.3;
      g.pitch = HC.clamp(g.pitch + w.recoilPitch * k * (0.85 + Math.random() * 0.3), -1.35, 1.0);
      g.yaw += (Math.random() - 0.5) * 2 * w.recoilYaw * k;
      // 총 자체 반동
      const heavy = w.damage >= 80 ? 1.0 : w.damage >= 45 ? 0.7 : 0.45, rr = 0.85 + Math.random() * 0.3;
      this.kickZ = Math.min(0.12, this.kickZ * 0.4 + 0.085 * heavy * rr);
      this.kickRX = Math.min(0.16, this.kickRX * 0.4 + 0.095 * heavy * rr);
      this.roll = (Math.random() - 0.5) * 0.05 * heavy;
      if (M.vm.slideMesh) this.slideKick = 0.045;
      // 총구 화염 · 조명
      const fs = flashScale(w);
      this.flashT = this.flashMax = 0.055 + Math.random() * 0.015;
      flashOn(M.vm.muzzleFlash, fs, w);
      flashOn(M.tp.muzzleFlash, fs * 1.4, w);
      this.supp = w.id === 'vss' || !!w.suppressed;
      this._lastShotT = now;
      this.shots = (this.shots || 0) + 1;
      if (w.rpm < 1500 || this.shots % 2 === 0) GA.shot(w.soundId || w.id, single);
      if (w.boltAction) this.boltT = w.boltTime || 0.9;
      return firstHit;
    }
    // 충돌 상자(AABB) · 땅과 광선 교차
    _rayWorld(o, d, maxD) {
      const S = this.g.space; if (!S) return null;
      let best = maxD, found = false;
      const step = 6;
      for (let t0 = 0; t0 < best; t0 += step) {
        const t1 = Math.min(best, t0 + step);
        const ax = o.x + d.x * t0, az = o.z + d.z * t0, bx = o.x + d.x * t1, bz = o.z + d.z * t1;
        const list = S.colliders.query(Math.min(ax, bx) - 0.05, Math.max(ax, bx) + 0.05, Math.min(az, bz) - 0.05, Math.max(az, bz) + 0.05, _q);
        for (const c of list) {
          if (c.tag === 'trigger' || c.tag === 'water') continue;
          let tn = 0, tf = best, ok = true;
          for (const [oo, dd, lo, hi] of [[o.x, d.x, c.x0, c.x1], [o.y, d.y, c.y0, c.y1], [o.z, d.z, c.z0, c.z1]]) {
            if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
            let ta = (lo - oo) / dd, tb = (hi - oo) / dd; if (ta > tb) { const x = ta; ta = tb; tb = x; }
            if (ta > tn) tn = ta; if (tb < tf) tf = tb; if (tn > tf) { ok = false; break; }
          }
          if (ok && tn > 0.05 && tn < best) { best = tn; found = true; }
        }
        if (S.groundAt && !found) {
          for (let t = t0; t <= t1; t += 0.5) {
            const px = o.x + d.x * t, pz = o.z + d.z * t, py = o.y + d.y * t;
            if (py < S.groundAt(px, pz)) { best = t; found = true; break; }
          }
        }
        if (found && best <= t1) break;
      }
      return found ? { dist: best, point: o.clone().addScaledVector(d, best) } : null;
    }
    _puff(p) {
      const scene = this.g.scene;
      if (!this._puffGeo) { this._puffGeo = new THREE.SphereGeometry(0.09, 6, 4); this._sparkGeo = new THREE.SphereGeometry(0.03, 4, 3); }
      const m = new THREE.Mesh(this._puffGeo, new THREE.MeshBasicMaterial({ color: 0xb8b2a6, transparent: true, opacity: 0.7, depthWrite: false }));
      m.position.copy(p);
      const sp = new THREE.Mesh(this._sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 1, depthWrite: false }));
      sp.position.copy(p);
      scene.add(m, sp);
      this.puffs.push({ m, sp, t: 0 });
      if (this.puffs.length > 40) this._killPuff(this.puffs.shift());
    }
    _killPuff(q) { q.m.parent && q.m.parent.remove(q.m); q.sp.parent && q.sp.parent.remove(q.sp); q.m.material.dispose(); q.sp.material.dispose(); }
    _updatePuffs(dt) {
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const q = this.puffs[i]; q.t += dt;
        const k = q.t / 0.6;
        q.m.scale.setScalar(1 + k * 3); q.m.position.y += dt * 0.3; q.m.material.opacity = 0.7 * (1 - k);
        q.sp.material.opacity = Math.max(0, 1 - q.t / 0.08);
        if (k >= 1) { this._killPuff(q); this.puffs.splice(i, 1); }
      }
    }
    // 다른 총(경찰 등)이 distance m 떨어진 곳에서 쏜 소리 (js/danger.js 가 사용) — urban-fps 거리 총성
    playShotAt(distance, id) { GA.shotAt(id || 'm4a1', distance); }

    // 조준 배율: 스코프 = urban-fps 처럼 기본 배율(defaultZoom)로 화면 확대, 그 외 = adsFov
    _scoped() { const w = this.w; return !!(w && w.opticType === 'scope'); }
    _setFov(adsK) {
      const cam = this.g.camera, w = this.w;
      const base = (HC.settings && HC.settings.fov) || 62;
      let want = base, vmf = 75;
      if (w && adsK > 0) {
        if (this._scoped()) {
          const z = w.defaultZoom || 4;
          const zf = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) / z));
          want = THREE.MathUtils.lerp(base, zf, adsK);
        } else want = base * THREE.MathUtils.lerp(1, w.adsFov / 75, adsK);
        vmf = THREE.MathUtils.lerp(75, Math.max(w.adsFov, 40), adsK);
      }
      if (Math.abs(cam.fov - want) > 0.04) { cam.fov = want; cam.updateProjectionMatrix(); }
      this.vmCam.fov = vmf;
    }

    // ---------- 매 프레임 ----------
    update(dt) {
      const g = this.g, I = g.input;
      if (!g.life || !g.life.s || g.state !== 'play') return;
      this._migrate();
      this._updatePuffs(dt);
      if (this.equipped && (this._why() || !this.has())) this.holster(true);
      const uiOpen = g.ui.isOpen();
      if (!uiOpen && I.hit('Digit1')) this.toggle();
      if (!uiOpen && I.hit('Digit2')) this.cycle();
      if (!this.equipped) return;
      const w = this.w, M = this.M;
      if (!uiOpen && I.hit('KeyR')) this.startReload();
      if (!uiOpen && I.hit('KeyB')) this.toggleMode();
      if (this.drawT > 0) this.drawT = Math.max(0, this.drawT - dt);
      const ready = !uiOpen && (I.locked || this.noLock);

      // 조준
      const wantAds = ready && I.mouseR && !this.reloading && this.drawT <= 0 ? 1 : 0;
      this.ads += (wantAds - this.ads) * Math.min(1, dt * (this._scoped() ? 9 : 12));
      this._setFov(this.ads);

      // 미니건: 총열 회전 예열
      if (w.spinUp) {
        const want = ready && (I.mouseL || I.mouseR) && !this.reloading && this.drawT <= 0;
        this.spin = HC.clamp(this.spin + (want ? dt / w.spinUp : -dt / (w.spinUp * 1.8)), 0, 1);
        if (M.vm.spinner) M.vm.spinner.rotation.z += dt * this.spin * 55;
        if (M.tp.spinner) M.tp.spinner.rotation.z += dt * this.spin * 55;
      }
      // 볼트액션: 쏜 뒤 노리쇠 조작
      if (this.boltT > 0) {
        const T0 = w.boltTime || 0.9, prev = this.boltT;
        this.boltT = Math.max(0, this.boltT - dt);
        if (prev > T0 * 0.6 && this.boltT <= T0 * 0.6) GA.reload('boltRack');
        const p = 1 - this.boltT / T0, rack = p > 0.15 && p < 0.85 ? Math.sin(((p - 0.15) / 0.7) * Math.PI) : 0;
        for (const P of [M.vm, M.tp]) if (P.chargingHandle) P.chargingHandle.position.z = P.handleRestZ + rack * (w.boltThrow || 0.07);
      }

      // 사격 (urban-fps: 연발 · 점사 3발 · 단발, 프레임레이트와 무관한 RPM)
      const mode = this.modes[this.cur];
      this.cool = Math.max(-0.05, this.cool - dt);
      const can = ready && !this.reloading && this.drawT <= 0 && this.boltT <= 0 && !(w.spinUp && this.spin < 1);
      if (!I.mouseL && this.burst <= 0 && this.cool < 0) this.cool = 0;
      if (can && I.clickL && mode === 'BURST' && this.burst <= 0) this.burst = Math.min(3, this.mag);
      let want = false;
      if (mode === 'AUTO') want = I.mouseL; else if (mode === 'BURST') want = this.burst > 0; else want = I.clickL;
      if (can && want) {
        let n = 0;
        while (this.cool <= 0 && n < 6) {
          if (this.mag <= 0) {
            this.burst = 0;
            if (I.clickL || !this._dry) { this._dry = true; GA.empty(); if (this.reserve > 0) this.startReload(); else g.ui.toast(`${w.ammoType} 탄약이 없어요`, 1.5); }
            break;
          }
          this.fire(); n++;
          if (mode === 'BURST') { this.burst = Math.max(0, this.burst - 1); this.cool = this.burst > 0 ? Math.min(0.07, 60 / w.rpm) : 0.22; }
          else if (mode === 'AUTO') this.cool = Math.max(-0.05, this.cool) + 60 / w.rpm;
          else this.cool = 60 / w.rpm;
          if (w.boltAction) { this.cool = Math.max(this.cool, w.boltTime || 0.9); break; }
          if (mode !== 'AUTO' && mode !== 'BURST') break;
        }
      }
      if (!I.mouseL) this._dry = false;

      // 재장전 진행 (urban-fps 와 같은 시점에 탄창 빼기 · 넣기 · 노리쇠 소리)
      const rp = { x: 0, y: 0, z: 0 }, rr = { x: 0, y: 0, z: 0 };
      if (this.reloading) {
        this.reloadT -= dt;
        const progress = Math.min(1, Math.max(0, 1 - this.reloadT / w.reloadTime));
        if (progress >= 0.08 && !this.stage.magOut) { this.stage.magOut = true; GA.reload('magOut'); }
        if (progress >= 0.56 && !this.stage.magIn) { this.stage.magIn = true; GA.reload('magIn'); }
        if (progress >= 0.78 && !this.stage.boltRack) { this.stage.boltRack = true; GA.reload('boltRack'); }
        const tilt = Math.sin(progress * Math.PI);
        rr.z = 0.42 * tilt; rr.y = 0.25 * tilt; rr.x = 0.14 * tilt;
        rp.x = -0.04 * tilt; rp.y = -0.05 * tilt;
        let drop = 0;
        if (progress < 0.3) drop = progress / 0.3; else if (progress < 0.4) drop = 1; else if (progress < 0.62) drop = 1 - (progress - 0.4) / 0.22;
        for (const P of [M.vm, M.tp]) if (P.magMesh) P.magMesh.position.y = P.magRestPos.y - drop * 0.24;
        if (progress >= 0.6 && progress <= 0.67) rp.y += 0.015;
        const rack = progress >= 0.72 && progress <= 0.94 ? Math.sin(((progress - 0.72) / 0.22) * Math.PI) : 0;
        for (const P of [M.vm, M.tp]) {
          if (P.chargingHandle) P.chargingHandle.position.z = P.handleRestZ + rack * 0.065;
          if (P.slideMesh) P.slideMesh.position.z = rack * 0.05;
        }
        rp.z += rack * 0.025;
        if (this.reloadT <= 0) { this._finishReload(); this._resetParts(); }
      } else if (M.vm.slideMesh) {
        this.slideKick += (0 - this.slideKick) * Math.min(1, dt * 24);
        M.vm.slideMesh.position.z = this.slideKick;
        if (M.tp.slideMesh) M.tp.slideMesh.position.z = this.slideKick;
      }

      // 총구 화염 사그라듦
      if (this.flashT > 0) {
        this.flashT -= dt;
        const k = this.flashT / this.flashMax, li = this.supp ? 0.15 : 1;
        if (this.flashT <= 0) { M.vm.muzzleFlash.visible = false; M.tp.muzzleFlash.visible = false; this.flashLight.intensity = 0; this.vmFlashLight.intensity = 0; }
        else { flashFade(M.vm.muzzleFlash, k); flashFade(M.tp.muzzleFlash, k); this.flashLight.intensity = 3.4 * k * k * li; this.vmFlashLight.intensity = 2.5 * k * k * li; }
      }

      // 뷰모델 위치 (urban-fps WeaponController.update 와 같은 식)
      const fp = g.firstPerson;
      const moving = Math.hypot(g.vel.x, g.vel.z) > 0.5 && g.onGround;
      const running = moving && I.down('ShiftLeft') && this.ads < 0.1;
      if (moving && !this.reloading) {
        this.bob += dt * (running ? 13 : 9.2);
        const bs = (1 - this.ads * 0.85) * (running ? 1.5 : 1);
        this.bobX = Math.cos(this.bob) * 0.008 * bs; this.bobY = Math.abs(Math.sin(this.bob)) * 0.009 * bs;
      } else { this.bobX = THREE.MathUtils.lerp(this.bobX || 0, 0, dt * 12); this.bobY = THREE.MathUtils.lerp(this.bobY || 0, 0, dt * 12); }
      const H = w.hipPos, A = w.adsPos, pos = this.vmRoot.position;
      pos.x = THREE.MathUtils.lerp(H.x, A.x, this.ads) + rp.x + this.bobX;
      pos.y = THREE.MathUtils.lerp(H.y, A.y, this.ads) + rp.y + this.bobY;
      pos.z = THREE.MathUtils.lerp(H.z, A.z, this.ads) + rp.z;
      let rotX = rr.x, rotY = rr.y;
      if (running && !this.reloading) { pos.x -= 0.06; pos.y -= 0.05; rotY += 0.35; rotX -= 0.18; }
      if (this.drawT > 0) { const p = this.drawT / (w.drawTime || 0.4); pos.y -= p * 0.22; rotX -= p * 0.5; }
      this.kickZ += (0 - this.kickZ) * Math.min(1, dt * 16);
      this.kickRX += (0 - this.kickRX) * Math.min(1, dt * 14);
      this.roll *= Math.max(0, 1 - dt * 12);
      pos.z += this.kickZ; rotX += this.kickRX;
      if (!uiOpen) { this.swayTX = Math.max(-0.06, Math.min(0.06, (this.swayTX || 0) - I.mdx * 0.00028)); this.swayTY = Math.max(-0.05, Math.min(0.05, (this.swayTY || 0) - I.mdy * 0.00028)); }
      this.swayTX = (this.swayTX || 0) * Math.max(0, 1 - dt * 9); this.swayTY = (this.swayTY || 0) * Math.max(0, 1 - dt * 9);
      this.swayX = THREE.MathUtils.lerp(this.swayX || 0, this.swayTX, Math.min(1, dt * 10));
      this.swayY = THREE.MathUtils.lerp(this.swayY || 0, this.swayTY, Math.min(1, dt * 10));
      const ss = 1 - this.ads * 0.8;
      rotY += this.swayX * ss; rotX += this.swayY * ss; pos.x += this.swayX * 0.25 * ss;
      this.breath += dt * 1.6;
      pos.y += Math.sin(this.breath) * 0.0016 * (1 - this.ads * 0.7);
      this.vmRoot.rotation.set(rotX, rotY, rr.z + this.roll);
      const scopeView = this._scoped() && this.ads > 0.78;
      this.vmRoot.visible = fp && !scopeView;

      // 3인칭: 카메라가 보는 쪽으로 몸을 돌리고 어깨에 견착 + 카메라를 오른쪽 어깨 너머로
      this._poseThirdPerson(dt, rr);
      this.shoulder = (this.shoulder || 0) + ((fp ? 0 : 1) - (this.shoulder || 0)) * Math.min(1, dt * 8);
      if (!fp && this.shoulder > 0.01) this._shoulderCam(this.shoulder);

      if (this.flashT > 0) {
        if (fp) { const cam = g.camera; cam.getWorldDirection(_v1); this.flashLight.position.copy(cam.position).addScaledVector(_v1, 0.7); }
        else M.tp.muzzleFlash.getWorldPosition(this.flashLight.position);
      }

      // HUD
      this.ammoEl.style.display = uiOpen ? 'none' : '';
      const res = this.reserve, mag = this.mag;
      const key = this.cur + '|' + mag + '|' + res + '|' + this.reloading + '|' + mode;
      if (key !== this._ammoKey) {
        this._ammoKey = key;
        const nm = (HC.DATA.items[this.item] || {}).name || gunName(w);
        this.ammoEl.innerHTML = `<div style="font-size:12px;opacity:.8;text-align:right">${nm} · ${modeLabel(mode)}</div><div style="text-align:right"><span style="font-size:24px;color:${mag <= Math.max(1, w.magSize / 6) ? '#fca5a5' : '#fff'}">${mag}</span><span style="font-size:15px;opacity:.8"> / ${res}</span></div>${this.reloading ? '<div style="font-size:11px;color:#fde68a;text-align:right">재장전 중…</div>' : ''}`;
      }
      this.scopeEl.style.display = scopeView && !uiOpen ? '' : 'none';
      this.crossEl.style.display = !uiOpen && !fp && !scopeView ? '' : 'none';
      const ch = document.getElementById('crosshair'); if (ch) ch.style.visibility = !fp || this.ads > 0.5 ? 'hidden' : '';
    }
    _poseThirdPerson(dt, rr) {
      const g = this.g, P = g.player, w = this.w, M = this.M;
      if (!this.tpRoot.parent) P.torso.add(this.tpRoot);
      P.root.rotation.y = g.yaw + Math.PI;
      const pitch = HC.clamp(g.pitch, -0.9, 0.9);
      const pistol = w.category === 'PISTOL';
      const T = this.tpRoot;
      T.position.set(pistol ? -0.06 : -0.11, pistol ? 0.4 : 0.46, 0.06);
      T.rotation.set(-pitch * 0.85 + this.kickRX * 0.6 - rr.x * 0.5, rr.y * 0.3, -rr.z * 0.3);
      M.tp.group.scale.setScalar(0.85); // 사람 모델(팔 길이 0.6m)에 맞춰 조금 작게
      M.tp.group.position.set(0, -0.012, (pistol ? 0.44 : 0.28) - this.kickZ * 0.5);
      T.updateMatrix(); M.tp.group.updateMatrix();
      // 두 손: 권총손잡이 · 총열덮개 뒤쪽 (권총은 두 손으로 손잡이)
      const grip = _v1.set(0, pistol ? -0.05 : -0.075, pistol ? 0.06 : 0.115).applyMatrix4(M.tp.group.matrix).applyMatrix4(T.matrix);
      const fore = pistol ? _v2.set(0.03, -0.06, 0.06) : _v2.set(0, -0.035, -0.14);
      fore.applyMatrix4(M.tp.group.matrix).applyMatrix4(T.matrix);
      for (const a of P.arms) this._ik(a, a.s < 0 ? grip : fore);
    }
    // 3인칭 카메라를 오른쪽으로 비켜 세움 (벽이 있으면 덜 비킴). 조준은 계속 화면 가운데
    _shoulderCam(k) {
      const g = this.g, cam = g.camera, S = g.space;
      cam.updateMatrixWorld();
      const right = _v1.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
      let off = 0.6 * k;
      for (let t = 0.15; t <= off; t += 0.15) {
        const px = cam.position.x + right.x * t, pz = cam.position.z + right.z * t, py = cam.position.y;
        let hit = false;
        for (const c of S.colliders.query(px - 0.15, px + 0.15, pz - 0.15, pz + 0.15, _q)) {
          if (c.tag === 'trigger' || c.tag === 'water') continue;
          if (py > c.y0 - 0.1 && py < c.y1 + 0.1) { hit = true; break; }
        }
        if (hit) { off = Math.max(0, t - 0.2); break; }
      }
      cam.position.addScaledVector(right, off);
      cam.position.y += 0.1 * k;
      cam.updateMatrixWorld();
    }
    // 어깨-팔꿈치-손 2관절 IK (몸통 좌표의 목표점으로 손을 가져감)
    _ik(a, target) {
      const L1 = 0.3, L2 = 0.3;
      const t = _v3.copy(target).sub(a.sh.position);
      let d = t.length();
      d = HC.clamp(d, 0.08, L1 + L2 - 0.001);
      t.normalize();
      const qa = new THREE.Quaternion().setFromUnitVectors(new V3(0, -1, 0), t);
      const cosA = HC.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), al = Math.acos(cosA);
      const cosE = HC.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1), be = Math.PI - Math.acos(cosE);
      const twist = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a.s * 0.9);
      const bend = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), al);
      a.sh.quaternion.copy(qa).multiply(twist).multiply(bend);
      a.el.rotation.set(-be, 0, 0);
    }

    _hud() {
      const mk = (css) => { const d = document.createElement('div'); d.style.cssText = css; (document.getElementById('hud') || document.body).appendChild(d); return d; };
      this.ammoEl = mk('position:absolute;right:18px;bottom:22px;background:rgba(15,23,42,.62);padding:8px 16px;border-radius:14px;font-weight:900;text-shadow:none;display:none;font-variant-numeric:tabular-nums;');
      this.crossEl = mk('position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;display:none;pointer-events:none;');
      this.crossEl.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><g stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"><line x1="13" y1="1" x2="13" y2="8"/><line x1="13" y1="18" x2="13" y2="25"/><line x1="1" y1="13" x2="8" y2="13"/><line x1="18" y1="13" x2="25" y2="13"/></g><circle cx="13" cy="13" r="1.4" fill="#fff"/></svg>';
      // 스코프 조준: 둥근 시야 바깥은 검게 + 십자선
      this.scopeEl = mk('position:absolute;inset:0;display:none;pointer-events:none;background:radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 0, rgba(0,0,0,0) 40vmin, rgba(0,0,0,.92) 41vmin, #000 60vmin);');
      this.scopeEl.innerHTML = '<svg style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)" width="82vmin" height="82vmin" viewBox="0 0 100 100"><g stroke="#000" stroke-width=".35"><line x1="0" y1="50" x2="44" y2="50"/><line x1="56" y1="50" x2="100" y2="50"/><line x1="50" y1="0" x2="50" y2="44"/><line x1="50" y1="56" x2="50" y2="100"/></g><g stroke="#000" stroke-width="1.6"><line x1="0" y1="50" x2="30" y2="50"/><line x1="70" y1="50" x2="100" y2="50"/><line x1="50" y1="70" x2="50" y2="100"/></g><circle cx="50" cy="50" r=".5" fill="#e11d48"/></svg>';
    }

    // ---------- 뷰모델 그리기 ----------
    renderViewmodel() {
      const g = this.g;
      if (!this.equipped || !this.M || !g.firstPerson || !this.vmRoot.visible || g.state !== 'play' || g.interior || g.vehicle) return;
      const r = g.renderer, cam = g.camera, sky = g.sky;
      // urban-fps 와 같은 조명 세기(하늘 0.85 · 해 0.92)로, 밤에는 어둡게. 해 방향은 이 도시의 해를 카메라 기준으로
      const day = 1 - 0.72 * ((sky && sky.nightLevel) || 0);
      this.vmHemi.intensity = 0.85 * day; this.vmSun.intensity = 0.92 * day;
      if (sky && sky.sun) {
        _v1.subVectors(sky.sun.position, sky.sun.target.position).normalize();
        if (_v1.y < 0.2) _v1.y = 0.2;
        _v1.transformDirection(cam.matrixWorldInverse);
        this.vmSun.position.copy(_v1);
      }
      this.vmCam.aspect = cam.aspect; this.vmCam.updateProjectionMatrix();
      // urban-fps 는 톤매핑·sRGB 출력 없이 그리므로 뷰모델만 똑같이 그려 같은 색으로 보이게 함
      const ac = r.autoClear, oe = r.outputEncoding, tm = r.toneMapping;
      r.autoClear = false; r.outputEncoding = THREE.LinearEncoding; r.toneMapping = THREE.NoToneMapping;
      r.clearDepth();
      r.render(this.vmScene, this.vmCam);
      r.autoClear = ac; r.outputEncoding = oe; r.toneMapping = tm;
    }
  };
  HC.Gun.of = (g) => g.gun || (g.gun = new HC.Gun(g));
  HC.Gun.CATALOG = CATALOG;
  HC.Gun.GUN_IDS = GUN_IDS;
  HC.Gun.AMMO_ITEM = AMMO_ITEM;
  HC.Gun.itemOf = itemOf;
  HC.Gun.gunOfItem = gunOfItem;
  HC.Gun.buildModel = buildModel;

  // ===================================================================
  // 총포사 (Life.prototype.services.gunshop → HC.gunShopMenu.call(life, point))
  // ===================================================================
  HC.gunShopMenu = function (point) {
    const life = this, g = this.g, ui = g.ui, s = this.s, el = HC.el, items = HC.DATA.items;
    const buy = (iid, n, price, label) => {
      if (s.money < price) { ui.toast(`돈이 부족해요 (${HC.won(price)} 필요)`); return false; }
      if (!life.addBag(iid, n)) return false; // 가방이 꽉 참 (안내는 addBag 이 띄움)
      if (!life.pay(price, `총포사: ${label}`)) { life.takeBag(iid, n); return false; }
      ui.toast(`🛒 ${label} 구매 — ${HC.won(price)}`, 2.5);
      return true;
    };
    ui.open({
      id: 'gunshop', title: `🔫 ${(point && point.name) || '하루 총포사'}`, wide: true,
      sub: '', tabs: SHOP_TABS.map(([id, label]) => ({ id, label })),
      tab: (point && point.data && point.data.tab) || 'pistol', // 탄약 진열대는 data.tab = 'ammo'
      render(b, p) {
        p.setSub && p.setSub(`현금 ${HC.won(s.money)} · 가방 ${life.bagUsed()} / ${s.bagCap}칸 · 모든 총기는 시가전 택티컬 사양`);
        const list = el('div', 'list');
        if (p.tab === 'ammo') {
          const types = Object.keys(AMMO_ITEM).filter((t) => GUN_IDS.some((id) => CATALOG[id].ammoType === t));
          for (const t of types) {
            const a = AMMO_INFO[t], iid = AMMO_ITEM[t];
            const users = GUN_IDS.filter((id) => CATALOG[id].ammoType === t).map((id) => CATALOG[id].shortName).join(', ');
            const row = el('div', 'card');
            row.style.cssText = 'display:flex;align-items:center;gap:12px;margin:6px 0;text-align:left';
            row.innerHTML = `<div class="em" style="font-size:26px">${a[1]}</div><div style="flex:1"><div class="nm"><b>${a[0]}</b> <span style="opacity:.7">· 보유 ${life.bagCount(iid)}발</span></div><div class="ds">발당 ${HC.won(a[2])} · 사용: ${users}</div></div>`;
            for (const n of [a[4], a[5]]) {
              const price = a[2] * n;
              const bt = el('button', 'btn small primary', `${n}발 ${HC.won(price)}`);
              bt.onclick = () => { if (buy(iid, n, price, `${a[0]} ${n}발`)) p.refresh(); };
              row.appendChild(bt);
            }
            list.appendChild(row);
          }
        } else {
          for (const id of GUN_IDS) {
            const w = CATALOG[id]; if (catOf(w)[2] !== p.tab) continue;
            const iid = itemOf(id), d = items[iid] || {};
            const row = el('div', 'card');
            row.style.cssText = 'display:flex;align-items:center;gap:12px;margin:6px 0;text-align:left';
            const own = life.bagCount(iid);
            row.innerHTML = `<div class="em" style="font-size:26px">${d.emoji || '🔫'}</div><div style="flex:1"><div class="nm"><b>${d.name || gunName(w)}</b> <span style="opacity:.65">${w.name}</span>${own ? ' <span style="color:#16a34a">· 보유 중</span>' : ''}</div>` +
              `<div class="ds">피해 ${w.damage}${w.pellets ? '×' + w.pellets : ''} · ${w.rpm}RPM · 탄창 ${w.magSize} · ${w.ammoType} · ${(w.fireModes || []).map(modeLabel).join('/')} · ${w.opticName || ''} · 무게 ${d.w}칸</div></div>`;
            const bt = el('button', 'btn small primary', `구매 ${HC.won(d.price)}`);
            bt.onclick = () => { if (buy(iid, 1, d.price, d.name)) { life.s.gunMags = life.s.gunMags || {}; life.s.gunMags[iid] = w.magSize; p.refresh(); } };
            row.appendChild(bt);
            list.appendChild(row);
          }
          list.insertAdjacentHTML('beforeend', '<p class="hint">총은 탄창이 가득 찬 채로 드려요. 예비 탄약은 "탄약" 탭에서. 1 꺼내기/넣기 · 2 다음 총 · B 사격 모드 · R 재장전</p>');
        }
        b.appendChild(list);
      }
    });
  };
  if (HC.Life && HC.Life.prototype) {
    const S = HC.Life.prototype.services = HC.Life.prototype.services || {};
    S.gunshop = function (p) { return HC.gunShopMenu.call(this, p); };
  }
})(window.HC);
