// =====================================================================
// 하루 시티 — 공통 코어: 유틸 · 재질 · 지오메트리 합치기(Builder) · 충돌 · 입력
// 전역 네임스페이스: window.HC
// =====================================================================
window.HC = window.HC || {};
(function (HC) {
  'use strict';

  // ---------------- 유틸 ----------------
  HC.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  HC.lerp = (a, b, t) => a + (b - a) * t;
  HC.smooth = (t) => t * t * (3 - 2 * t);
  HC.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; };
  };
  HC.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  // 돈 표시: 52,300,000원
  HC.won = (n) => (n < 0 ? '-' : '') + Math.round(Math.abs(n)).toLocaleString('ko-KR') + '원';
  // 짧은 돈 표시: 5,230만원 / 1억 2,000만원
  HC.wonShort = (n) => {
    const neg = n < 0; n = Math.abs(Math.round(n));
    let s;
    if (n >= 1e8) { const e = Math.floor(n / 1e8), m = Math.floor((n % 1e8) / 1e4); s = e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') + '만' : '') + '원'; }
    else if (n >= 1e4) s = Math.floor(n / 1e4).toLocaleString('ko-KR') + '만' + (n % 1e4 ? ' ' + (n % 1e4).toLocaleString('ko-KR') : '') + '원';
    else s = n.toLocaleString('ko-KR') + '원';
    return (neg ? '-' : '') + s;
  };
  // 받침 있으면 a, 없으면 b  (josa('사과','을','를'))
  HC.josa = (w, a, b) => { const c = (w || '').charCodeAt((w || '').length - 1); if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? a : b; return a; };
  HC.$ = (id) => document.getElementById(id);
  // 차 생명(HP): 차마다 다름 — 일반 200, 스파이더 S 300. 저장은 손상도(%)로 하고 HP 로 환산
  HC.CAR_HP = { car_convertible: 300 };
  HC.carMaxHp = (car) => (car && HC.CAR_HP[car.id]) || 200;
  HC.carHp = (car) => Math.max(0, Math.round(HC.carMaxHp(car) * (1 - Math.min(100, (car && car.damage) || 0) / 100)));
  HC.hurtCar = (car, hp) => { if (car) car.damage = Math.min(100, (car.damage || 0) + hp * 100 / HC.carMaxHp(car)); return car; };
  HC.el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  // ---------------- 재질 ----------------
  const matCache = new Map();
  // HC.mat(0xffffff, {rough, metal, emissive, emissiveIntensity, transparent, opacity, map, side, lambert})
  HC.mat = function (color, o) {
    o = o || {};
    const key = color + '|' + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v));
    let m = matCache.get(key);
    if (m) return m;
    const p = { color };
    if (o.map) p.map = o.map;
    if (o.transparent) { p.transparent = true; p.opacity = o.opacity == null ? 0.5 : o.opacity; p.depthWrite = o.depthWrite === undefined ? false : o.depthWrite; }
    if (o.side === 'double') p.side = THREE.DoubleSide;
    if (o.emissive != null) { p.emissive = new THREE.Color(o.emissive); p.emissiveIntensity = o.emissiveIntensity == null ? 1 : o.emissiveIntensity; }
    if (o.basic) m = new THREE.MeshBasicMaterial(p);
    else if (o.lambert) m = new THREE.MeshLambertMaterial(p);
    else { p.roughness = o.rough == null ? 0.85 : o.rough; p.metalness = o.metal || 0; m = new THREE.MeshStandardMaterial(p); }
    matCache.set(key, m);
    return m;
  };
  // 고유(공유되지 않는) 재질 — 계절 등으로 색을 바꿀 재질은 이걸로
  HC.matU = function (color, o) { o = Object.assign({}, o, { _u: Math.random() }); return HC.mat(color, o); };

  // 캔버스 글자 텍스처 (간판 · 표지판)
  const texCache = new Map();
  HC.textTex = function (text, o) {
    o = o || {};
    const key = text + JSON.stringify(o);
    if (texCache.has(key)) return texCache.get(key);
    const w = o.w || 512, h = o.h || 128;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = o.bg || '#1f2937'; x.fillRect(0, 0, w, h);
    if (o.border) { x.strokeStyle = o.border; x.lineWidth = Math.max(4, h * 0.06); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth); }
    x.fillStyle = o.fg || '#ffffff';
    const lines = String(text).split('\n');
    let fs = o.size || Math.floor(h * 0.62 / lines.length);
    x.font = `${o.weight || 800} ${fs}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    let maxW = 0; for (const l of lines) maxW = Math.max(maxW, x.measureText(l).width);
    if (maxW > w * 0.92) { fs = Math.floor(fs * (w * 0.92) / maxW); x.font = `${o.weight || 800} ${fs}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.15));
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = HC.maxAniso || 4;
    texCache.set(key, t);
    return t;
  };
  // 캔버스 패턴 텍스처 (draw(ctx,w,h) 로 그림)
  HC.canvasTex = function (key, w, h, draw, repeat) {
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    t.anisotropy = HC.maxAniso || 4;
    texCache.set(key, t);
    return t;
  };

  // ---------------- 공유 지오메트리 ----------------
  HC.geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    cone: new THREE.ConeGeometry(0.5, 1, 8),
    sphere: new THREE.SphereGeometry(0.5, 12, 8),
    ico: new THREE.IcosahedronGeometry(0.5, 1),
    plane: new THREE.PlaneGeometry(1, 1)
  };

  // ---------------- Builder: 정적 지오메트리를 재질·구역별로 합쳐 드로콜을 줄임 ----------------
  // const B = new HC.Builder(group, {chunk: 120});
  // B.box(cx, cy, cz, w, h, d, mat, {rotY, collide, shadow, recv})   // cy = 바닥 기준이 아닌 '중심'
  // B.add(geometry, mat, x, y, z, rotY, sx, sy, sz, {shadow})
  // B.finish()  → 합쳐진 Mesh 들을 group 에 추가
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  HC.Builder = class {
    constructor(group, opts) {
      opts = opts || {};
      this.group = group;
      this.chunk = opts.chunk || 120;
      this.colliders = opts.colliders || null; // HC.Colliders
      this.batches = new Map();
    }
    _batch(mat, x, z, shadow) {
      const cx = Math.floor(x / this.chunk), cz = Math.floor(z / this.chunk);
      const key = mat.uuid + '|' + cx + '|' + cz + '|' + (shadow ? 1 : 0);
      let b = this.batches.get(key);
      if (!b) { b = { mat, shadow, list: [], verts: 0 }; this.batches.set(key, b); }
      if (b.verts > 60000) { // 너무 크면 새 배치
        const k2 = key + '|' + Math.random();
        b = { mat, shadow, list: [], verts: 0 }; this.batches.set(k2, b);
      }
      return b;
    }
    add(geo, mat, x, y, z, rotY, sx, sy, sz, o) {
      o = o || {};
      _e.set(o.rotX || 0, rotY || 0, o.rotZ || 0);
      _q.setFromEuler(_e);
      _m4.compose(_v.set(x, y, z), _q, _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
      const b = this._batch(mat, x, z, o.shadow !== false);
      b.list.push({ geo, m: _m4.clone() });
      b.verts += geo.attributes.position.count;
    }
    box(cx, cy, cz, w, h, d, mat, o) {
      o = o || {};
      this.add(HC.geo.box, mat, cx, cy, cz, o.rotY || 0, w, h, d, o);
      if (o.collide && this.colliders) {
        if (o.rotY) {
          // 회전된 상자는 감싸는 AABB 로 근사
          const c = Math.abs(Math.cos(o.rotY)), s = Math.abs(Math.sin(o.rotY));
          const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
          this.colliders.add(cx - hw, cx + hw, cy - h / 2, cy + h / 2, cz - hd, cz + hd, o.tag);
        } else this.colliders.add(cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, cz - d / 2, cz + d / 2, o.tag);
      }
    }
    // 바닥(y0)부터 높이 h 인 상자
    boxB(cx, y0, cz, w, h, d, mat, o) { this.box(cx, y0 + h / 2, cz, w, h, d, mat, o); }
    finish() {
      const out = [];
      for (const b of this.batches.values()) {
        if (!b.list.length) continue;
        const geo = HC.mergeGeos(b.list);
        const mesh = new THREE.Mesh(geo, b.mat);
        mesh.castShadow = !!b.shadow;
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        this.group.add(mesh);
        out.push(mesh);
      }
      this.batches.clear();
      return out;
    }
  };

  // 여러 지오메트리(+변환행렬)를 하나로: position · normal · uv
  HC.mergeGeos = function (list) {
    let nv = 0, ni = 0;
    for (const it of list) { nv += it.geo.attributes.position.count; ni += it.geo.index ? it.geo.index.count : it.geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    const nm = new THREE.Matrix3(), p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const it of list) {
      const g = it.geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      nm.getNormalMatrix(it.m);
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(it.m);
        pos[(vo + i) * 3] = p.x; pos[(vo + i) * 3 + 1] = p.y; pos[(vo + i) * 3 + 2] = p.z;
        if (N) { n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[(vo + i) * 3] = n.x; nor[(vo + i) * 3 + 1] = n.y; nor[(vo + i) * 3 + 2] = n.z; }
        if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
      }
      if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; io += g.index.count; }
      else { for (let i = 0; i < P.count; i++) idx[io + i] = vo + i; io += P.count; }
      vo += P.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  };

  // ---------------- 충돌: AABB + 격자 ----------------
  // tag: 'wall'(기본) · 'walk'(위를 걸을 수 있는 바닥/계단; 옆은 막지 않음) · 'water'
  HC.Colliders = class {
    constructor(cell) { this.cell = cell || 8; this.list = []; this.grid = new Map(); this._stamp = 0; }
    add(x0, x1, y0, y1, z0, z1, tag) {
      const c = { x0, x1, y0, y1, z0, z1, tag: tag || 'wall', _s: 0 };
      this.list.push(c);
      const C = this.cell;
      const i0 = Math.floor(x0 / C), i1 = Math.floor(x1 / C), j0 = Math.floor(z0 / C), j1 = Math.floor(z1 / C);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4000) { (this.big = this.big || []).push(c); return c; }
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = i * 73856093 ^ j * 19349663;
        let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); }
        a.push(c);
      }
      return c;
    }
    query(x0, x1, z0, z1, out) {
      out = out || []; out.length = 0;
      const st = ++this._stamp, C = this.cell;
      const i0 = Math.floor(x0 / C), i1 = Math.floor(x1 / C), j0 = Math.floor(z0 / C), j1 = Math.floor(z1 / C);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const a = this.grid.get(i * 73856093 ^ j * 19349663); if (!a) continue;
        for (const c of a) { if (c._s === st) continue; c._s = st; if (c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1) out.push(c); }
      }
      if (this.big) for (const c of this.big) if (c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1) out.push(c);
      return out;
    }
    remove(c) {
      const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1);
      for (const a of this.grid.values()) { const k = a.indexOf(c); if (k >= 0) a.splice(k, 1); }
      if (this.big) { const k = this.big.indexOf(c); if (k >= 0) this.big.splice(k, 1); }
    }
  };

  // 원기둥(반지름 r, 발 y, 키 h) 이동 + 충돌.  world = {colliders, groundAt(x,z)}
  // pos(Vector3, 발 위치) · vel(Vector3) 를 갱신하고 onGround 를 반환
  const _q1 = [];
  HC.moveBody = function (world, pos, vel, dt, r, h, step) {
    step = step == null ? 0.45 : step;
    const C = world.colliders;
    // 수평 이동 (두 번에 나눠 터널링 줄임)
    const n = Math.max(1, Math.ceil(Math.hypot(vel.x, vel.z) * dt / (r * 0.8)));
    for (let k = 0; k < n; k++) {
      pos.x += vel.x * dt / n; pos.z += vel.z * dt / n;
      const list = C.query(pos.x - r, pos.x + r, pos.z - r, pos.z + r, _q1);
      for (const c of list) {
        if (c.tag === 'walk' || c.tag === 'water' || c.tag === 'trigger' || c.tag === 'ice') continue; // 얼음은 바닥으로만 씀
        if (c.y1 <= pos.y + step || c.y0 >= pos.y + h) continue; // 올라설 수 있거나 머리 위
        // 원 vs AABB
        const nx = HC.clamp(pos.x, c.x0, c.x1), nz = HC.clamp(pos.z, c.z0, c.z1);
        let dx = pos.x - nx, dz = pos.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), p = r - d; pos.x += dx / d * p; pos.z += dz / d * p; }
        else { // 중심이 상자 안: 가장 가까운 면으로
          const l = pos.x - c.x0, rr = c.x1 - pos.x, f = pos.z - c.z0, b = c.z1 - pos.z, m = Math.min(l, rr, f, b);
          if (m === l) pos.x = c.x0 - r; else if (m === rr) pos.x = c.x1 + r; else if (m === f) pos.z = c.z0 - r; else pos.z = c.z1 + r;
        }
      }
    }
    // 바닥 높이: 지형 + 발밑 상자 윗면(올라설 수 있는 높이까지)
    let gy = world.groundAt ? world.groundAt(pos.x, pos.z) : 0;
    const under = C.query(pos.x - r * 0.5, pos.x + r * 0.5, pos.z - r * 0.5, pos.z + r * 0.5, _q1);
    for (const c of under) {
      if (c.tag === 'water' || c.tag === 'trigger' || (c.tag === 'ice' && !world.frozen)) continue; // 얼음은 겨울(얼었을 때)만 밟힘
      if (c.y1 <= pos.y + step + 0.01 && c.y1 > gy) gy = c.y1;
    }
    // 천장
    for (const c of under) {
      if (c.tag === 'walk' || c.tag === 'water' || c.tag === 'trigger' || c.tag === 'ice') continue;
      if (c.y0 > pos.y + 0.5 && c.y0 < pos.y + h && vel.y > 0) { vel.y = 0; }
    }
    vel.y -= 22 * dt;
    pos.y += vel.y * dt;
    let onGround = false;
    if (pos.y <= gy) {
      // 계단: 부드럽게 올라감
      if (gy - pos.y > 0.05 && gy - pos.y <= step) pos.y = Math.min(gy, pos.y + Math.max(0.12, (gy - pos.y) * 0.6));
      else pos.y = gy;
      if (pos.y >= gy - 0.001) { vel.y = 0; onGround = true; }
      else { vel.y = Math.max(vel.y, 0); onGround = true; }
    }
    return onGround;
  };

  // ---------------- 입력 ----------------
  HC.Input = class {
    constructor(canvas) {
      this.keys = Object.create(null);
      this.pressed = Object.create(null); // 이번 프레임에 눌림
      this.mdx = 0; this.mdy = 0; this.wheel = 0;
      this.mouseL = false; this.mouseR = false; this.clickL = false;
      this.canvas = canvas;
      this.locked = false;
      this.blocked = false; // UI 열림 → 게임 입력 무시
      addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (!this.keys[e.code]) this.pressed[e.code] = true;
        this.keys[e.code] = true;
        if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'F1'].includes(e.code)) e.preventDefault();
        if (this.onKey) this.onKey(e.code, e);
      });
      addEventListener('keyup', (e) => { this.keys[e.code] = false; });
      addEventListener('blur', () => { this.keys = Object.create(null); });
      document.addEventListener('mousemove', (e) => { if (this.locked) { this.mdx += e.movementX; this.mdy += e.movementY; } });
      canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0) { this.mouseL = true; this.clickL = true; }
        if (e.button === 2) this.mouseR = true;
        if (!this.locked && !this.blocked && this.wantLock) this.lock();
      });
      addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 2) this.mouseR = false; });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
      document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (this.onLockChange) this.onLockChange(this.locked); });
    }
    lock() { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
    endFrame() { this.pressed = Object.create(null); this.mdx = 0; this.mdy = 0; this.wheel = 0; this.clickL = false; }
    down(c) { return !this.blocked && !!this.keys[c]; }
    hit(c) { return !this.blocked && !!this.pressed[c]; }
  };
})(window.HC);
