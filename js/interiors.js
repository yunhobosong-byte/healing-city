// =====================================================================
// 건물 실내: 문 Point → 별도 Scene (방 + 가구 + E 상호작용 지점)
//   반환 { scene, colliders, points, spawn, bounds, groundAt, name, isHome, pointId, update, dispose }
//   실내 좌표: 문은 +z 쪽 벽 가운데(z = D/2), 안쪽이 -z
// =====================================================================
(function (HC) {
  'use strict';
  const M = (c, o) => HC.mat(c, o);
  const D = () => HC.DATA || {};

  // ---------------- 작은 텍스처 ----------------
  const woodTex = () => HC.canvasTex('wood', 256, 256, (x, w, h) => {
    x.fillStyle = '#b98a5a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#a97b4d' : '#c49464'; x.fillRect(0, i * 32, w, 31); x.fillStyle = 'rgba(80,50,20,0.25)'; x.fillRect(0, i * 32 + 31, w, 1); for (let k = 0; k < 6; k++) { x.fillStyle = 'rgba(90,60,30,0.12)'; x.fillRect(Math.random() * w, i * 32 + Math.random() * 30, 40 + Math.random() * 60, 1); } }
  }, [4, 4]);
  const tileTex = (key, a, b) => HC.canvasTex('tile_' + key, 256, 256, (x, w, h) => {
    x.fillStyle = a; x.fillRect(0, 0, w, h); x.strokeStyle = b; x.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
  }, [6, 6]);
  const goodsTex = (key, seed) => HC.canvasTex('goods_' + key, 256, 128, (x, w, h) => {
    const r = HC.rng(seed); x.fillStyle = '#f8fafc'; x.fillRect(0, 0, w, h);
    const cols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#eab308', '#f97316', '#64748b', '#fde68a', '#bae6fd'];
    for (let row = 0; row < 2; row++) { let cx = 2; while (cx < w - 6) { const bw = 10 + r() * 22, bh = 30 + r() * 30; x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(cx, row * 64 + 62 - bh, bw, bh); x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(cx + 2, row * 64 + 62 - bh + 4, bw - 4, 4); cx += bw + 2; } }
  });
  const posterTex = (txt, bg) => HC.textTex(txt, { w: 256, h: 360, bg: bg || '#1e293b', fg: '#fff', size: 34 });

  // ---------------- 방 만들기 도우미 ----------------
  function makeCtx(point, game, conf) {
    const scene = new THREE.Scene();
    const col = new HC.Colliders(4);
    const group = new THREE.Group(); scene.add(group);
    const B = new HC.Builder(group, { colliders: col, chunk: 1000 });
    const W = conf.w, Dp = conf.d, H = conf.h || 3.2;
    const ctx = { floor: conf.floor || 'tile', scene, col, group, B, W, D: Dp, H, points: [], lights: [], anim: [], point, game, rng: HC.rng((point.id || 'x').split('').reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7)) };
    // 바닥 · 벽 · 천장
    const floorM = conf.floorMat || M(0xffffff, { map: conf.floor === 'wood' ? woodTex() : conf.floor === 'dark' ? tileTex('dark', '#3f3f46', '#27272a') : tileTex(conf.floor || 'white', '#e7e5e4', '#cfcac4'), rough: 0.7 });
    B.boxB(0, -0.2, 0, W + 0.6, 0.2, Dp + 0.6, floorM, { shadow: false });
    col.add(-W / 2 - 1, W / 2 + 1, -1, 0, -Dp / 2 - 1, Dp / 2 + 1, 'walk');
    const wallM = M(conf.wall || 0xf5f1ea, { rough: 0.95 });
    const T = 0.2;
    B.boxB(0, 0, -Dp / 2 - T / 2, W + T * 2, H, T, wallM, { collide: true, shadow: false });
    B.boxB(-W / 2 - T / 2, 0, 0, T, H, Dp, wallM, { collide: true, shadow: false });
    B.boxB(W / 2 + T / 2, 0, 0, T, H, Dp, wallM, { collide: true, shadow: false });
    // 앞벽(문 양옆)
    const dw = conf.doorW || 1.8;
    B.boxB(-(W / 2 + dw / 2) / 2, 0, Dp / 2 + T / 2, W / 2 - dw / 2, H, T, wallM, { collide: true, shadow: false });
    B.boxB((W / 2 + dw / 2) / 2, 0, Dp / 2 + T / 2, W / 2 - dw / 2, H, T, wallM, { collide: true, shadow: false });
    B.boxB(0, 2.3, Dp / 2 + T / 2, dw, H - 2.3, T, wallM, { shadow: false });
    // 문 (밝은 바깥이 보이는 유리문)
    const outside = M(0xbfe3ff, { emissive: 0xbfe3ff, emissiveIntensity: 0.6 });
    B.boxB(0, 0, Dp / 2 + T + 0.02, dw, 2.3, 0.04, outside, { shadow: false });
    col.add(-dw / 2, dw / 2, 0, 2.3, Dp / 2 + 0.05, Dp / 2 + 0.6);
    B.boxB(0, H, 0, W + T * 2, 0.15, Dp + T * 2, M(conf.ceil || 0xfafafa), { shadow: false });
    // 걸레받이
    const base = M(0xd6d3d1);
    B.boxB(0, 0, -Dp / 2 + 0.03, W, 0.1, 0.04, base, { shadow: false });
    // 출구
    ctx.points.push({ kind: 'exit', name: '나가기', x: 0, y: 0, z: Dp / 2 - 0.6, r: 1.4 });
    // 빛
    const hemi = new THREE.HemisphereLight(0xfff8ee, 0x8a8178, conf.dark ? 0.3 : 0.5); scene.add(hemi);
    const dl = new THREE.DirectionalLight(0xfff4e0, conf.dark ? 0.15 : 0.3); dl.position.set(3, 8, 4); scene.add(dl);
    scene.background = new THREE.Color(0x111111);
    // 천장 조명 패널
    const lightM = M(0xffffff, { emissive: 0xfffaf0, emissiveIntensity: conf.dark ? 0.4 : 1 });
    const nx = Math.max(1, Math.round(W / 6)), nz = Math.max(1, Math.round(Dp / 6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) B.boxB(-W / 2 + (i + 0.5) * W / nx, H - 0.05, -Dp / 2 + (j + 0.5) * Dp / nz, 1.2, 0.04, 0.6, lightM, { shadow: false });
    const nl = Math.min(4, nx * nz);
    for (let i = 0; i < nl; i++) { const L = new THREE.PointLight(conf.lightCol || 0xffe9cc, conf.dark ? 0.45 : 0.45, Math.max(W, Dp) * 0.9, 1.5); L.position.set(-W / 2 + ((i % nx) + 0.5) * W / nx, H - 0.4, -Dp / 2 + (Math.floor(i / nx) % nz + 0.5) * Dp / nz); scene.add(L); }
    // 도우미들
    ctx.box = (x, y0, z, w, h, d, c, o) => B.boxB(x, y0, z, w, h, d, typeof c === 'number' ? M(c) : c, Object.assign({ collide: true, shadow: false }, o || {}));
    ctx.deco = (x, y0, z, w, h, d, c, o) => B.boxB(x, y0, z, w, h, d, typeof c === 'number' ? M(c) : c, Object.assign({ shadow: false }, o || {}));
    ctx.pt = (kind, name, x, z, data, r) => { const p = { kind, name, x, y: 0, z, r: r || 1.5, data: data || {} }; ctx.points.push(p); return p; };
    ctx.sign = (txt, x, y, z, w, h, rotY, bg, fg) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: HC.textTex(txt, { bg: bg || '#111827', fg: fg || '#fff', w: 512, h: Math.round(512 * h / w) }) }));
      m.position.set(x, y, z); m.rotation.y = rotY || 0; group.add(m); return m;
    };
    ctx.counter = (x, z, w, rotY, c) => { ctx.box(x, 0, z, rotY ? 0.7 : w, 1.0, rotY ? w : 0.7, c || 0x8b5e3c); ctx.deco(x, 1.0, z, rotY ? 0.8 : w + 0.1, 0.05, rotY ? w + 0.1 : 0.8, 0xe7e5e4); };
    ctx.register = (x, z) => { ctx.deco(x, 1.05, z, 0.35, 0.25, 0.3, 0x1f2937); ctx.deco(x, 1.3, z - 0.05, 0.3, 0.2, 0.03, M(0x93c5fd, { emissive: 0x60a5fa, emissiveIntensity: 0.5 })); };
    ctx.clerk = (x, z, rotY, look) => { const P = HC.makePerson(look || HC.randomLook(ctx.rng)); P.root.position.set(x, 0, z); P.root.rotation.y = rotY || 0; group.add(P.root); ctx.anim.push((dt) => HC.animatePerson(P, dt, 0)); return P; };
    ctx.shelf = (x, z, len, rotY, seed) => {
      const t = goodsTex('s' + (seed % 6), seed % 6 + 1);
      const gm = M(0xffffff, { map: t });
      const along = rotY ? 'z' : 'x';
      const w = along === 'x' ? len : 0.5, d = along === 'x' ? 0.5 : len;
      ctx.box(x, 0, z, w, 1.9, d, 0xe5e7eb);
      for (let k = 0; k < 4; k++) {
        ctx.deco(x, 0.15 + k * 0.45, z, w + 0.02, 0.04, d + 0.02, 0xcbd5e1);
        // 상품 (양면)
        if (along === 'x') { ctx.deco(x, 0.2 + k * 0.45, z - 0.26, len - 0.1, 0.36, 0.02, gm); ctx.deco(x, 0.2 + k * 0.45, z + 0.26, len - 0.1, 0.36, 0.02, gm); }
        else { ctx.deco(x - 0.26, 0.2 + k * 0.45, z, 0.02, 0.36, len - 0.1, gm); ctx.deco(x + 0.26, 0.2 + k * 0.45, z, 0.02, 0.36, len - 0.1, gm); }
      }
    };
    ctx.fridgeCase = (x, z, len, rotY) => {
      const along = rotY ? 'z' : 'x';
      const w = along === 'x' ? len : 0.8, d = along === 'x' ? 0.8 : len;
      ctx.box(x, 0, z, w, 2.1, d, 0xf1f5f9);
      const gm = M(0xffffff, { map: goodsTex('f', 9), emissive: 0xffffff, emissiveIntensity: 0.25 });
      if (along === 'x') ctx.deco(x, 0.3, z + (rotY === 0 ? 0.41 : -0.41), len - 0.2, 1.6, 0.02, gm); else ctx.deco(x + 0.41, 0.3, z, 0.02, 1.6, len - 0.2, gm);
    };
    ctx.table = (x, z, w, d, c, chairs) => {
      ctx.box(x, 0, z, w, 0.75, d, c || 0x9a6b42, { tag: 'wall' });
      if (chairs) for (const [cx, cz] of chairs) { ctx.deco(x + cx, 0, z + cz, 0.42, 0.45, 0.42, 0x4b5563); ctx.deco(x + cx, 0.45, z + cz + (cz > 0 ? 0.19 : -0.19), 0.42, 0.45, 0.05, 0x4b5563); }
    };
    ctx.sofa = (x, z, w, rotY, c) => { const cc = c || 0x64748b; if (!rotY) { ctx.box(x, 0, z, w, 0.45, 0.9, cc); ctx.deco(x, 0.45, z - 0.38, w, 0.45, 0.18, cc); } else { ctx.box(x, 0, z, 0.9, 0.45, w, cc); ctx.deco(x - 0.38 * Math.sign(rotY), 0.45, z, 0.18, 0.45, w, cc); } };
    ctx.plant = (x, z) => { ctx.deco(x, 0, z, 0.4, 0.4, 0.4, 0x7c4a2d); const m = new THREE.Mesh(HC.geo.ico, M(0x2f7d32)); m.position.set(x, 0.85, z); m.scale.set(0.8, 1.1, 0.8); group.add(m); };
    ctx.window = (x, y, z, w, h, rotY) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M(0xcfe8ff, { emissive: 0xbfe0ff, emissiveIntensity: 0.55 })); m.position.set(x, y, z); m.rotation.y = rotY || 0; group.add(m); ctx.winMeshes = (ctx.winMeshes || []).concat(m); return m; };
    ctx.screen = (x, y, z, w, h, rotY, txt) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: HC.textTex(txt || '', { bg: '#0f172a', fg: '#e0f2fe', w: 512, h: Math.round(512 * h / w) }) })); m.position.set(x, y, z); m.rotation.y = rotY || 0; group.add(m); return m; };
    ctx.poster = (x, y, z, txt, bg, rotY) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), new THREE.MeshBasicMaterial({ map: posterTex(txt, bg) })); m.position.set(x, y, z); m.rotation.y = rotY || 0; group.add(m); };
    // 일하기 카운터 (알바/직원)
    ctx.jobDesk = (x, z, place) => ctx.pt('job', '💼 알바·직원 (일하기/지원)', x, z, { place: place || conf.type }, 1.4);
    return ctx;
  }

  // ---------------- 종류별 실내 ----------------
  const T = {};
  // 식당 메뉴 키(data.menus restaurant_*) — door data.menu 가 없으면 간판 이름으로 고르고, 그래도 모르면 biz 로 고정 배정
  HC.restaurantMenu = function (point) {
    const d = (point && point.data) || {};
    const M = D().menus || {};
    if (d.menu && M[d.menu]) return d.menu;
    const n = (point && point.name) || '';
    const rules = [[/국밥|해장|순대|설렁탕|곰탕/, 'restaurant_gukbap'], [/스시|초밥|라멘|우동|돈까스|돈카츠|이자카야|규동|일식/, 'restaurant_jp'], [/중화|짜장|짬뽕|마라|훠궈|반점|중식|탕수육/, 'restaurant_cn'],
      [/치킨|통닭/, 'restaurant_chicken'], [/피자/, 'restaurant_pizza'], [/분식|떡볶이|김밥/, 'restaurant_bunsik'], [/파스타|스테이크|양식|비스트로|레스토랑|브런치|버거/, 'restaurant_west'],
      [/한식|고깃집|갈비|칼국수|횟집|해물|백반|찌개|삼겹/, 'restaurant_kr']];
    for (const [re, k] of rules) if (re.test(n) && M[k]) return k;
    const keys = Object.keys(M).filter((k) => /^restaurant_/.test(k));
    if (!keys.length) return 'restaurant_kr';
    const h = String(d.biz || point.id || n).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    return keys[h % keys.length];
  };
  // 가게 공통: 진열대 + 계산대
  function shopFloor(ctx, store, opts) {
    opts = opts || {};
    const { W, D: Dp } = ctx;
    const rows = opts.rows || Math.max(1, Math.floor((W - 4) / 3));
    const len = Math.min(Dp - 6, opts.len || 6);
    for (let i = 0; i < rows; i++) ctx.shelf(-W / 2 + 3 + i * 3, -Dp / 2 + 2 + len / 2, len, 1, i + (opts.seed || 0));
    if (opts.fridge !== false) ctx.fridgeCase(0, -Dp / 2 + 0.5, W - 2, 0);
    ctx.counter(W / 2 - 1.6, Dp / 2 - 2.5, 3, 0);
    ctx.register(W / 2 - 1.2, Dp / 2 - 2.5);
    ctx.clerk(W / 2 - 1.4, Dp / 2 - 3.3, 0, opts.clerkLook);
    ctx.pt('shop', opts.label || '🛒 물건 사기', W / 2 - 1.6, Dp / 2 - 1.6, { store }, 1.6);
    ctx.pt('shop', opts.label || '🛒 진열대 둘러보기', -W / 2 + 3, -Dp / 2 + 2 + len + 0.8, { store }, 1.6);
    ctx.pt('sell', '💰 물건 팔기', W / 2 - 3.2, Dp / 2 - 1.6, { store }, 1.0);
    ctx.jobDesk(W / 2 - 0.6, Dp / 2 - 4.2, opts.place);
  }
  T.mart = { w: 22, d: 18, name: '마트', build: (c) => { shopFloor(c, 'mart', { rows: 6, len: 9 }); c.pt('lotto', '🎟️ 복권 사기', c.W / 2 - 4.6, c.D / 2 - 1.6, {}, 1.0); c.sign('하루마트 — 신선식품 · 생활용품 · 낚시용품', 0, 2.7, -c.D / 2 + 0.12, 9, 0.6, 0, '#15803d'); } };
  T.conv = { w: 12, d: 10, name: '편의점', build: (c) => { shopFloor(c, 'conv', { rows: 2, len: 4 }); c.pt('lotto', '🎟️ 복권 사기', c.W / 2 - 3.8, c.D / 2 - 1.6, {}, 1.0); c.pt('atm', '🏧 ATM', -c.W / 2 + 0.8, c.D / 2 - 1.2, {}, 1.0); c.deco(-c.W / 2 + 0.6, 0, c.D / 2 - 1.2, 0.6, 1.7, 0.7, 0x1e3a8a); c.table(-c.W / 2 + 1.5, 0, 2.2, 0.5, 0xe5e7eb); c.pt('eat', '🍜 먹고 가기 (컵라면 물)', -c.W / 2 + 1.5, 0.8, { store: 'conv' }); } };
  T.gas = T.conv;
  T.pharmacy = { w: 10, d: 9, name: '약국', build: (c) => { shopFloor(c, 'pharmacy', { rows: 2, len: 4, fridge: false, label: '💊 약 사기' }); c.sign('약국', 0, 2.6, -c.D / 2 + 0.12, 3, 0.6, 0, '#16a34a'); } };
  // 동네 작은 가게(과일·정육·철물·꽃집·휴대폰 등): 문 data.store / data.label 로 진열 상품 결정
  T.shop = { w: 11, d: 9, name: '가게', build: (c) => { const d = c.point.data || {}; shopFloor(c, d.store || 'mart', { rows: 2, len: 4, fridge: !!d.fridge, label: d.label || '🛒 물건 사기', seed: (d.biz || '').length }); c.sign(c.point.name || '가게', 0, 2.6, -c.D / 2 + 0.12, 3.4, 0.6, 0, '#334155'); } };
  T.stationery = { w: 12, d: 10, name: '문방구', build: (c) => { shopFloor(c, 'stationery', { rows: 3, len: 5, fridge: false, label: '✏️ 문구 사기', seed: 3 }); } };
  T.clothes = { w: 14, d: 12, name: '옷가게', floor: 'wood', build: (c) => {
    const { W, D: Dp } = c;
    for (let i = 0; i < 4; i++) { c.deco(-W / 2 + 2.5 + i * 3, 1.6, -Dp / 2 + 3, 2.2, 0.04, 0.04, 0x9ca3af); for (let k = 0; k < 7; k++) c.deco(-W / 2 + 1.6 + i * 3 + k * 0.3, 0.75, -Dp / 2 + 3, 0.04, 0.85, 0.45, [0xef4444, 0x3b82f6, 0xf5f5f4, 0x111827, 0x22c55e, 0xf59e0b, 0xec4899][(i + k) % 7]); c.col.add(-W / 2 + 1.4 + i * 3, -W / 2 + 3.6 + i * 3, 0, 1.7, -Dp / 2 + 2.7, -Dp / 2 + 3.3); }
    for (let i = 0; i < 3; i++) { const P = HC.makePerson(HC.randomLook(c.rng)); P.root.position.set(-W / 2 + 1 + i * 1.2, 0, -Dp / 2 + 0.8); c.group.add(P.root); }
    c.deco(W / 2 - 0.1, 0.2, -1, 0.05, 2, 1.2, M(0xdbeafe, { metal: 0.9, rough: 0.05 }));
    c.counter(W / 2 - 1.6, Dp / 2 - 2.5, 2.6, 0); c.register(W / 2 - 1.2, Dp / 2 - 2.5); c.clerk(W / 2 - 1.4, Dp / 2 - 3.3, 0);
    c.pt('clothes', '👕 옷 둘러보기 · 사기', 0, -Dp / 2 + 4.3, { store: 'clothes' }, 2.2);
    c.pt('clothes', '👕 옷 사기', W / 2 - 1.6, Dp / 2 - 1.6, { store: 'clothes' }, 1.6);
    c.pt('wardrobe', '🪞 피팅룸 (갈아입기)', W / 2 - 0.8, -1, {}, 1.2);
    // 🎒 가방 코너: 진열대 + 단계별 가방
    c.deco(-W / 2 + 0.5, 0.9, Dp / 2 - 3, 0.6, 1.8, 3.2, 0x8b6b4a);
    [[0xd6c7a1, 0.35], [0x3b82f6, 0.45], [0x6b4f3a, 0.45], [0xf97316, 0.55], [0x166534, 0.62], [0x4d5b2e, 0.7]].forEach(([col, s], i) =>
      c.deco(-W / 2 + 0.75, 1.9 - (i % 2) * 0.75 + s * 0.3, Dp / 2 - 4.2 + Math.floor(i / 2) * 1.1, s * 0.55, s, s * 0.8, col));
    c.sign('🎒 가방 코너', -W / 2 + 0.12, 2.6, Dp / 2 - 3, 2.4, 0.5, Math.PI / 2);
    c.pt('bagshop', '🎒 가방 코너 (가방 업그레이드)', -W / 2 + 1.6, Dp / 2 - 3, {}, 1.8);
    c.jobDesk(W / 2 - 0.6, Dp / 2 - 4.2);
  } };
  T.bakery = { w: 10, d: 9, name: '빵집', floor: 'wood', build: (c) => { const { W, D: Dp } = c; c.counter(0, -Dp / 2 + 2, W - 3, 0, 0xd6b38a); for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(HC.geo.sphere, M([0xd59a4a, 0xc07a32, 0xe8c07a][i % 3])); b.position.set(-W / 2 + 2 + i * 0.65, 1.1, -Dp / 2 + 2); b.scale.set(0.35, 0.18, 0.25); c.group.add(b); } c.clerk(0, -Dp / 2 + 1.2, 0); c.table(-2, 1.5, 1, 1, 0xf5f5f4, [[-0.7, 0], [0.7, 0]]); c.table(2, 1.5, 1, 1, 0xf5f5f4, [[-0.7, 0], [0.7, 0]]); c.pt('menu', '🥐 빵 고르기', 0, -Dp / 2 + 3.3, { menu: 'bakery', store: 'bakery' }, 1.8); c.jobDesk(W / 2 - 0.8, -Dp / 2 + 3.6, 'bakery'); } };
  T.cafe = { w: 12, d: 11, name: '카페', floor: 'wood', wall: 0xede4d6, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(-1, -Dp / 2 + 2, 6, 0, 0x5b3a26); c.deco(-3, 1.05, -Dp / 2 + 1.8, 0.6, 0.5, 0.5, 0x9ca3af); c.deco(-2.2, 1.05, -Dp / 2 + 1.8, 0.5, 0.4, 0.4, 0x1f2937);
    c.clerk(-1, -Dp / 2 + 1.2, 0, { top: 0x14532d, topStyle: 'shirt' });
    c.screen(-1, 2.5, -Dp / 2 + 0.11, 4, 0.9, 0, '아메리카노 · 라테 · 에이드 · 케이크');
    for (const [x, z] of [[-3.5, 1], [0, 1.5], [3.5, 1], [3.5, -1.8]]) c.table(x, z, 0.9, 0.9, 0xf5f5f4, [[-0.65, 0], [0.65, 0]]);
    c.plant(W / 2 - 0.6, -Dp / 2 + 0.6); c.plant(-W / 2 + 0.6, Dp / 2 - 1.5);
    c.pt('menu', '☕ 주문하기', -1, -Dp / 2 + 3.2, { menu: 'cafe', store: 'cafe' }, 1.8);
    c.pt('sit', '앉아서 쉬기', 0, 2.2, {}, 1.0);
    c.jobDesk(2.5, -Dp / 2 + 2.6, 'cafe');
  } };
  T.restaurant = { w: 16, d: 13, name: '식당', floor: 'wood', wall: 0xf3e9dc, build: (c) => {
    const { W, D: Dp } = c;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.table(-5 + i * 5, -2 + j * 4, 1.4, 0.9, 0x8b5e3c, [[-0.5, -0.7], [0.5, -0.7], [-0.5, 0.7], [0.5, 0.7]]);
    c.counter(0, -Dp / 2 + 1.2, W - 4, 0, 0x6b4226); c.clerk(-2, -Dp / 2 + 0.5, 0, { top: 0xffffff, hat: 0xffffff, hatStyle: 'sun' }); c.clerk(2, -Dp / 2 + 0.5, 0, { top: 0xffffff });
    const mk = HC.restaurantMenu(c.point);
    c.pt('menu', '🍽️ 주문하기', 0, -Dp / 2 + 2.4, { menu: mk, store: 'restaurant' }, 2.2);
    c.pt('menu', '🍽️ 테이블에서 주문', 0, 0, { menu: mk, store: 'restaurant' }, 2.5);
    c.jobDesk(W / 2 - 1, -Dp / 2 + 2.4, 'restaurant');
  } };
  T.bar = { w: 13, d: 11, name: '술집', floor: 'dark', wall: 0x3b2f2a, dark: true, lightCol: 0xffb36b, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(0, -Dp / 2 + 2, W - 3, 0, 0x3a2418);
    for (let i = 0; i < 14; i++) c.deco(-W / 2 + 2 + i * 0.6, 1.5 + (i % 2) * 0.5, -Dp / 2 + 0.3, 0.12, 0.35, 0.12, [0x16a34a, 0x92400e, 0xfef3c7, 0x1e3a8a][i % 4]);
    for (let i = 0; i < 6; i++) c.deco(-W / 2 + 2.5 + i * 1.3, 0, -Dp / 2 + 3, 0.4, 0.75, 0.4, 0x7c2d12);
    c.clerk(0, -Dp / 2 + 1.2, 0, { top: 0x111827, topStyle: 'shirt' });
    for (const x of [-3, 0, 3]) c.table(x, 2, 1, 1, 0x4b2e1f, [[-0.7, 0], [0.7, 0]]);
    c.pt('menu', '🍺 주문하기', 0, -Dp / 2 + 3.2, { menu: 'bar', store: 'bar' }, 2.4);
    c.jobDesk(W / 2 - 1, -Dp / 2 + 3, 'bar');
  } };
  T.gym = { w: 20, d: 16, name: '헬스장', floor: 'dark', build: (c) => {
    const { W, D: Dp } = c;
    for (let i = 0; i < 5; i++) { c.box(-W / 2 + 2 + i * 2.2, 0, -Dp / 2 + 1.5, 0.9, 1.4, 1.9, 0x27272a); c.deco(-W / 2 + 2 + i * 2.2, 1.4, -Dp / 2 + 0.8, 0.8, 0.45, 0.05, M(0x60a5fa, { emissive: 0x3b82f6, emissiveIntensity: 0.6 })); }
    c.pt('gym', '🏃 러닝머신', -W / 2 + 6, -Dp / 2 + 3.2, { ex: 'run' }, 2.5);
    for (let i = 0; i < 3; i++) { c.box(W / 2 - 3, 0, -Dp / 2 + 2 + i * 3, 2, 0.5, 0.6, 0x111827); c.deco(W / 2 - 3, 1.2, -Dp / 2 + 2 + i * 3, 1.8, 0.05, 0.05, 0x9ca3af); }
    c.pt('gym', '🏋️ 벤치프레스', W / 2 - 3, -Dp / 2 + 5, { ex: 'lift' }, 2.0);
    c.deco(0, 0, 0, 6, 0.04, 4, 0x2563eb); c.pt('gym', '🧘 요가 매트', 0, 0, { ex: 'yoga' }, 2.5);
    c.deco(-W / 2 + 0.11, 0.3, 0, 0.04, 2, 6, M(0xdbeafe, { metal: 0.9, rough: 0.05 }));
    c.counter(W / 2 - 2, Dp / 2 - 2.5, 2.5, 0, 0x1f2937); c.clerk(W / 2 - 2, Dp / 2 - 3.3, 0, { top: 0x111827, bottom: 0x111827 });
    c.pt('gymdesk', '🎫 회원권 · PT', W / 2 - 2, Dp / 2 - 1.6, {}, 1.6);
    c.pt('shower', '🚿 샤워실', -W / 2 + 1.5, Dp / 2 - 1.5, {}, 1.2);
    c.jobDesk(W / 2 - 4, Dp / 2 - 2, 'gym');
  } };
  T.hospital = { w: 20, d: 16, name: '병원', wall: 0xf0f9ff, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(0, Dp / 2 - 4, 5, 0, 0xe0f2fe); c.clerk(0, Dp / 2 - 4.8, 0, { top: 0xffffff, topStyle: 'shirt' });
    for (let i = 0; i < 4; i++) c.deco(-W / 2 + 2 + i * 1.2, 0, 2, 0.5, 0.45, 0.5, 0x60a5fa);
    for (let i = 0; i < 3; i++) { c.box(-W / 2 + 3 + i * 5, 0, -Dp / 2 + 2, 2, 0.6, 1, 0xffffff); c.deco(-W / 2 + 3 + i * 5, 0.6, -Dp / 2 + 1.6, 0.8, 0.12, 0.6, 0xe5e7eb); c.deco(-W / 2 + 4.5 + i * 5, 0, -Dp / 2 + 0.6, 0.1, 2.2, 3, 0x93c5fd); }
    c.sign('접수 · 진료 · 예방접종', 0, 2.6, Dp / 2 - 3.6, 4, 0.5, Math.PI, '#0369a1');
    c.pt('hospital', '🏥 접수 (진료·검진·예방접종)', 0, Dp / 2 - 3, {}, 1.8);
    c.pt('bed', '🛏️ 입원실에서 쉬기', -W / 2 + 3, -Dp / 2 + 3.2, { hospital: true }, 1.4);
    c.jobDesk(W / 2 - 1.5, Dp / 2 - 3, 'hospital');
  } };
  T.fire = { w: 18, d: 16, name: '소방서', build: (c) => {
    const { W, D: Dp } = c;
    const t = HC.makeCar('truck', 0xdc2626, { cabPaint: true }); t.position.set(-3, 0, -2); t.scale.setScalar(1.3); c.group.add(t); c.col.add(-4.6, -1.4, 0, 3, -6, 2);
    c.deco(W / 2 - 2, 0, -Dp / 2 + 0.5, 3, 2, 0.5, 0x7f1d1d); for (let i = 0; i < 4; i++) c.deco(W / 2 - 3 + i * 0.7, 1.2, -Dp / 2 + 0.8, 0.5, 0.8, 0.3, 0xf59e0b);
    c.counter(W / 2 - 2.5, Dp / 2 - 3, 3, 0, 0x991b1b); c.clerk(W / 2 - 2.5, Dp / 2 - 3.8, 0, { top: 0x1f2937, bottom: 0x1f2937 });
    c.pt('fire', '🚒 소방서 안내 (견학·의용소방대)', W / 2 - 2.5, Dp / 2 - 2, {}, 1.8);
    c.jobDesk(W / 2 - 1, 1, 'fire');
  } };
  T.police = { w: 16, d: 14, name: '경찰서', wall: 0xe5edf5, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(0, Dp / 2 - 4, 6, 0, 0x1e3a8a); c.clerk(-1, Dp / 2 - 4.8, 0, { top: 0x1e3a8a, topStyle: 'shirt', hat: 0x111827 }); c.clerk(1.5, Dp / 2 - 4.8, 0, { top: 0x1e3a8a, topStyle: 'shirt' });
    for (let i = 0; i < 4; i++) c.table(-W / 2 + 2.5 + i * 3.5, -Dp / 2 + 2.5, 1.6, 0.8, 0x6b7280, [[0, -0.7]]);
    c.sign('민원 · 분실물 · 신고', 0, 2.6, Dp / 2 - 3.6, 4, 0.5, Math.PI, '#1e3a8a');
    c.pt('police', '👮 민원실 (분실물·신고·운전면허)', 0, Dp / 2 - 3, {}, 1.8);
    c.jobDesk(W / 2 - 1, 0, 'police');
  } };
  T.military = { w: 18, d: 14, name: '군부대 본부', wall: 0xe7e5d8, build: (c) => {
    const { W, D: Dp } = c;
    const MIL = { top: 0x4b5320, topStyle: 'shirt', bottom: 0x4b5320, hat: 0x3f4f2a, hatStyle: 'cap' };
    c.counter(0, Dp / 2 - 4, 6, 0, 0x4b5320);
    c.clerk(-1.2, Dp / 2 - 4.8, 0, Object.assign(HC.randomLook(c.rng), MIL)); c.clerk(1.4, Dp / 2 - 4.8, 0, Object.assign(HC.randomLook(c.rng), MIL));
    c.sign('행정반 · 보급 · 사격 훈련', 0, 2.6, Dp / 2 - 3.6, 4.4, 0.5, Math.PI, '#3f4f2a');
    for (let i = 0; i < 6; i++) c.box(-W / 2 + 0.5, 0, -Dp / 2 + 2 + i * 1.1, 0.6, 2, 1, 0x556b2f);
    for (let i = 0; i < 3; i++) c.table(W / 2 - 3, -Dp / 2 + 2.5 + i * 3, 1.6, 0.8, 0x6b7280, [[0, -0.7]]);
    c.pt('military', '🪖 행정반 (탄약 보급 · 사격 훈련 · 체력 단련)', 0, Dp / 2 - 3, {}, 1.8);
    c.jobDesk(W / 2 - 1, Dp / 2 - 3, 'military');
  } };
  // 교도소: 감방 · 식당 · 작업장 · 운동장 · 순찰하는 교도관. 출입문은 출소일까지 잠김
  T.gunshop = { w: 16, d: 14, name: '하루 총포사', wall: 0x3f3f46, ceil: 0x27272a, floor: 'dark', build: (c) => {
    const { W, D: Dp } = c;
    c.sign('🔫 하루 총포사 · HARU ARMS', 0, 2.7, -Dp / 2 + 0.12, 7, 0.8, 0, '#7f1d1d');
    // 뒷벽 총기 거치대
    c.deco(0, 1.6, -Dp / 2 + 0.15, 12, 1.8, 0.1, 0x52525b);
    for (let k = 0; k < 9; k++) { const x = -5.6 + k * 1.4; c.deco(x, 1.25 + (k % 2) * 0.55, -Dp / 2 + 0.25, 1.1, 0.07, 0.05, 0x18181b); c.deco(x - 0.35, 1.18 + (k % 2) * 0.55, -Dp / 2 + 0.25, 0.25, 0.14, 0.05, 0x3f2a1a); }
    // 유리 진열대 + 카운터
    c.counter(0, -Dp / 2 + 2.6, 8, 0, 0x27272a);
    for (const x of [-2.6, 0, 2.6]) c.deco(x, 1.05, -Dp / 2 + 2.6, 2.2, 0.03, 0.7, M(0xbfdbfe, { metal: 0.1, rough: 0.05, transparent: true, opacity: 0.35 }));
    c.clerk(0, -Dp / 2 + 1.7, 0, { top: 0x1f2937 });
    c.pt('gunshop', '🔫 총기 · 탄약 사기', 0, -Dp / 2 + 3.6, {}, 2.2);
    // 탄약 선반
    for (const z of [-1, 1.5]) { c.deco(-W / 2 + 0.5, 0.9, z, 0.6, 1.8, 2, 0x44403c); for (let r = 0; r < 3; r++) c.deco(-W / 2 + 0.55, 0.45 + r * 0.55, z, 0.45, 0.18, 1.8, [0x65a30d, 0xb45309, 0x1d4ed8][r]); }
    c.pt('gunshop', '🧰 탄약 선반', -W / 2 + 1.6, 0.2, { tab: 'ammo' }, 1.8);
    // 사격장 (오른쪽)
    c.deco(W / 2 - 3, 1.4, 0, 0.1, 2.8, Dp - 4, M(0x94a3b8, { transparent: true, opacity: 0.4 }));
    for (const z of [-2, 0.5, 3]) { c.deco(W / 2 - 0.25, 1.4, z, 0.05, 0.9, 0.6, 0xf8fafc); c.deco(W / 2 - 0.27, 1.4, z, 0.05, 0.4, 0.3, 0xdc2626); }
    c.plant(-W / 2 + 0.7, Dp / 2 - 1);
  } };
  // ---------------- 교도소 ----------------
  // 일과표 (게임 분) — 시간마다 수감자·교도관이 그 방으로 이동
  HC.PRISON_SCHED = [
    [0, 390, 'sleep', '🌙 취침 (소등)'],
    [390, 420, 'cell', '⏰ 기상 · 감방 점호'],
    [420, 480, 'meal', '🍚 아침 식사'],
    [480, 720, 'work', '🔨 오전 작업'],
    [720, 780, 'meal', '🍱 점심 식사'],
    [780, 900, 'yard', '🏀 운동 시간'],
    [900, 1080, 'work', '🔨 오후 작업'],
    [1080, 1140, 'meal', '🍲 저녁 식사'],
    [1140, 1320, 'free', '📺 자유 시간'],
    [1320, 1440, 'sleep', '🌙 취침 (소등)']
  ];
  HC.prisonPeriod = (min) => { min = ((min % 1440) + 1440) % 1440; for (let i = 0; i < HC.PRISON_SCHED.length; i++) { const p = HC.PRISON_SCHED[i]; if (min >= p[0] && min < p[1]) return { i, from: p[0], to: p[1], act: p[2], label: p[3] }; } return { i: 0, from: 0, to: 390, act: 'sleep', label: '🌙 취침' }; };
  // 활동 → 있어야 할 구역
  HC.PRISON_ZONE = { sleep: 'mycell', cell: 'mycell', meal: 'caf', work: 'work', yard: 'yard', free: null };
  HC.PRISON_ZONE_NAME = { mycell: '내 감방(6번)', caf: '식당', work: '작업장', yard: '운동장', hall: '복도', lobby: '로비', tunnel: '땅굴' };
  // 배치 (x -28~28, z -22~22) — 북쪽 z<-14 는 땅 (땅굴이 지나가는 곳)
  const PR = { W: 56, D: 44, back: -14, cellZ: -9, cellW: 3.5, nCell: 8, my: 5, hallZ: -1.5, tunLen: 7.5, tunW: 1.3 };
  PR.cellX = (i) => -28 + PR.cellW * (i + 0.5);
  PR.tunX = PR.cellX(PR.my) + 0.85;
  HC.PRISON = PR;
  HC.prisonZoneOf = (x, z) => {
    if (z < PR.back) return 'tunnel';
    if (z < PR.cellZ && x < 0) { const i = Math.floor((x + 28) / PR.cellW); return i === PR.my ? 'mycell' : 'cell' + i; }
    if (z < -5 && x >= 0) return 'work';
    if (z > 2 && x < -2) return 'caf';
    if (z > 2 && x > 8) return 'yard';
    if (z > 2) return 'lobby';
    return 'hall';
  };
  T.prison = { w: 56, d: 44, h: 3.6, name: '하루교도소', wall: 0xb8bcc2, ceil: 0xd4d4d8, floor: 'dark', build: (c) => {
    const { H } = c;
    c.points = c.points.filter((p) => p.kind !== 'exit');
    const ORANGE = { top: 0xf97316, topStyle: 'shirt', bottom: 0xf97316, bottomStyle: 'pants', hat: null };
    const GUARD = { top: 0x334155, topStyle: 'shirt', bottom: 0x1f2937, bottomStyle: 'pants', hat: 0x1f2937, hatStyle: 'cap' };
    const WALL = 0xa8adb5, T2 = 0.25;
    // 벽 도우미 (gaps: [[가운데, 폭]])
    const cut = (a, b, gaps) => { let segs = [[a, b]]; for (const [g0, gw] of gaps || []) { const n = []; for (const [s0, s1] of segs) { const l = g0 - gw / 2, r = g0 + gw / 2; if (r <= s0 || l >= s1) n.push([s0, s1]); else { if (l > s0) n.push([s0, l]); if (r < s1) n.push([r, s1]); } } segs = n; } return segs; };
    const wallH = (x0, x1, z, gaps, lintel) => { for (const [a, b] of cut(x0, x1, gaps)) c.box((a + b) / 2, 0, z, b - a, H, T2, WALL); for (const [g0, gw] of gaps || []) c.deco(g0, lintel || 2.5, z, gw, H - (lintel || 2.5), T2, WALL); };
    const wallV = (z0, z1, x, gaps) => { for (const [a, b] of cut(z0, z1, gaps)) c.box(x, 0, (a + b) / 2, T2, H, b - a, WALL); for (const [g0, gw] of gaps || []) c.deco(x, 2.5, g0, T2, H - 2.5, gw, WALL); };
    // ---- 감방동 (북서) ----
    wallH(-28, 28, PR.back, [[PR.tunX, PR.tunW]], 1.9);       // 감방 뒷벽 = 땅과의 경계 (땅굴 자리만 비어 있음)
    for (let i = 0; i <= PR.nCell; i++) c.box(-28 + i * PR.cellW, 0, (PR.back + PR.cellZ) / 2, 0.2, H, PR.cellZ - PR.back, 0x9ca3af);
    const cellGap = (i) => PR.cellX(i) + 0.9;  // 창살 문 자리
    PR.cellDoor = cellGap;
    c.cellSpots = [];
    for (let i = 0; i < PR.nCell; i++) {
      const x0 = -28 + i * PR.cellW, cx = PR.cellX(i), gx = cellGap(i);
      for (let k = 0; k < 11; k++) { const bx = x0 + 0.2 + k * 0.31; if (Math.abs(bx - gx) < 0.5) continue; c.box(bx, 0, PR.cellZ, 0.05, 3.2, 0.05, 0x52525b); }
      c.deco(cx, 3.15, PR.cellZ, PR.cellW, 0.12, 0.12, 0x52525b);
      c.box(cx - 1.05, 0, PR.back + 1.3, 0.95, 0.5, 2.1, 0x64748b);      // 침대
      c.deco(cx - 1.05, 0.5, PR.back + 1.3, 0.9, 0.12, 2.0, i === PR.my ? 0xfef3c7 : 0xe5e7eb);
      c.deco(cx + 1.35, 0, PR.cellZ - 0.5, 0.45, 0.45, 0.5, 0xf8fafc);     // 변기 (앞쪽)
      c.sign(`${i + 1}`, gx, 3.0, PR.cellZ + 0.08, 0.5, 0.3, 0, '#334155');
      c.cellSpots.push({ x: cx - 0.6, z: PR.back + 2.6, in: [gx, PR.cellZ - 1.2], out: [gx, PR.cellZ + 1.4] });
    }
    const myX = PR.cellX(PR.my);
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.95), new THREE.MeshBasicMaterial({ map: HC.textTex('🌊 바다', { bg: '#0e7490', fg: '#fff', w: 256, h: 348 }) })); poster.position.set(PR.tunX, 1.15, PR.back + 0.15); c.group.add(poster); // 구멍을 가리는 포스터
    c.pt('prisonbed', '🛏️ 잠자기 (자유 시간 · 밤에만)', myX - 1.05, PR.back + 1.3, {}, 1.2);
    c.pt('prisoncal', '📅 일과표 · 출소일 확인', myX - 0.2, PR.cellZ - 0.8, {}, 0.8);
    c.spawn = { x: myX - 0.2, z: PR.cellZ - 1.6, rotY: 0 };
    c.mySpot = { x: myX - 0.4, z: PR.back + 2.6 };
    // ---- 땅굴 (뒷벽 너머 흙 속) ----
    const dirt = M(0x6b4a2f, { rough: 1 }), dirtDark = M(0x4a3220, { rough: 1 });
    const tz0 = PR.back, L = PR.tunLen, tw = PR.tunW;
    c.box(PR.tunX - tw / 2 - 0.2, 0, tz0 - L / 2 - 0.2, 0.4, 1.9, L + 0.4, dirt);
    c.box(PR.tunX + tw / 2 + 0.2, 0, tz0 - L / 2 - 0.2, 0.4, 1.9, L + 0.4, dirt);
    c.deco(PR.tunX, 1.9, tz0 - L / 2 - 0.2, tw + 0.8, 0.3, L + 0.4, dirtDark);
    c.deco(PR.tunX, 0.005, tz0 - L / 2 - 0.2, tw, 0.02, L + 0.4, dirtDark);
    for (let k = 1; k < 8; k++) c.deco(PR.tunX, 1.75, tz0 - k, tw, 0.15, 0.12, M(0x8b6b47)); // 버팀목
    const cap = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.05, 1.9, 0.2), dirt); cap.position.set(PR.tunX, 0.95, tz0); c.group.add(cap);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.02, 1.9, T2 + 0.02), M(WALL)); patch.position.set(PR.tunX, 0.95, tz0); c.group.add(patch);
    const tunLamp = new THREE.PointLight(0xffb366, 0, 6, 1.6); c.scene.add(tunLamp);
    const digPt = c.pt('prisondig', '🥄 숟가락으로 땅굴 파기', PR.tunX, tz0 + 0.6, {}, 1.0);
    const ladder = []; for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), M(0x8b6b47)); ladder.push(r); r.visible = false; c.group.add(r); }
    c.tunnel = { x: PR.tunX, z0: tz0, len: L, w: tw };
    c.setTunnel = (m) => {
      m = Math.max(0, Math.min(L, m || 0));
      cap.position.z = tz0 - m - 0.1; patch.visible = m < 0.05; poster.visible = m < 0.05;
      digPt.z = tz0 - m + 0.6; digPt.name = m >= L ? '🕳️ 끝까지 팠어요' : `🥄 숟가락으로 땅굴 파기 (${m.toFixed(1)} / ${L}m)`;
      tunLamp.intensity = m > 0.5 ? 0.5 : 0; tunLamp.position.set(PR.tunX, 1.6, tz0 - m / 2);
      for (let k = 0; k < ladder.length; k++) { ladder[k].visible = m >= L; ladder[k].position.set(PR.tunX, 0.3 + k * 0.32, tz0 - m + 0.05); }
      for (let k = c.points.length - 1; k >= 0; k--) if (c.points[k].kind === 'prisontunnel') c.points.splice(k, 1); // 같은 배열을 유지 (interior.points 와 공유)
      if (m >= L) c.points.push({ kind: 'prisontunnel', name: '🪜 사다리로 올라가 탈옥하기', x: PR.tunX, y: 0, z: tz0 - m + 0.7, r: 1.0, data: {} });
    };
    // ---- 작업장 (북동) ----
    wallV(-14, -5, 0, []);
    wallH(0, 28, -5, [[8, 2.4]]);
    c.sign('🔨 작업장', 8, 2.9, -5 + 0.14, 2.6, 0.45, 0, '#334155');
    c.workSpots = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const x = 6 + i * 6, z = -12 + r * 4.2;
      c.table(x, z, 3.2, 1.1, 0x78716c); c.deco(x - 0.6, 0.75, z, 0.6, 0.25, 0.5, 0x1d4ed8); c.deco(x + 0.7, 0.75, z, 0.4, 0.4, 0.4, 0xa16207);
      c.workSpots.push({ x: x - 0.5, z: z + 0.95, ry: Math.PI }, { x: x + 0.8, z: z + 0.95, ry: Math.PI });
    }
    c.pt('prisonwork', '🔨 교도 작업 (1시간 · 작업 시간에만)', 24, -6.6, {}, 1.4);
    // ---- 식당 (남서, 따로 된 방) ----
    wallH(-28, -2, 2, [[-14, 2.4]]); wallV(2, 22, -2, []);
    c.sign('🍽️ 식당', -14, 2.9, 2 - 0.14, 2.4, 0.45, Math.PI, '#334155');
    c.box(-24.5, 0, 12, 0.8, 1.0, 12, 0x9ca3af); c.deco(-24.5, 1.0, 12, 0.9, 0.05, 12.1, 0xe5e7eb);
    for (let k = 0; k < 5; k++) c.deco(-24.5, 1.05, 7.5 + k * 2.2, 0.6, 0.12, 0.9, M(0xd1d5db, { metal: 0.7, rough: 0.3 }));
    for (const z of [8, 13, 17]) c.clerk(-26.4, z, Math.PI / 2, Object.assign(HC.randomLook(c.rng), { top: 0xffffff, topStyle: 'shirt', bottom: 0x334155 }));
    c.pt('prisonmeal', '🍽️ 배식 받기 (식사 시간에만)', -23.2, 12, {}, 1.8);
    c.cafSpots = [];
    for (const x of [-18, -11.5, -5.5]) for (const z of [8, 13.5, 19]) {
      c.table(x, z, 3.6, 1.0, 0x94a3b8, [[-1, -0.75], [1, -0.75], [-1, 0.75], [1, 0.75]]);
      for (const [cx, cz] of [[-1, -0.75], [1, 0.75], [1, -0.75], [-1, 0.75]]) {
        // 식판 + 밥그릇 + 국그릇
        c.deco(x + cx, 0.75, z + cz * 0.42, 0.5, 0.03, 0.34, 0xa1a1aa);
        c.deco(x + cx - 0.12, 0.78, z + cz * 0.42, 0.13, 0.06, 0.13, 0xf5f5f4); c.deco(x + cx + 0.12, 0.78, z + cz * 0.42, 0.13, 0.06, 0.13, 0xb45309);
        // 의자에 앉는 자리 (의자 뒤에서 다가와 앉음)
        c.cafSpots.push({ x: x + cx, z: z + cz * 1.08, ry: cz < 0 ? 0 : Math.PI, sit: true, app: [x + cx, z + cz * 2.1] });
      }
    }
    // ---- 운동장 (남동, 하늘이 보이는 마당) ----
    wallH(8, 28, 2, [[18, 2.4]]); wallV(2, 22, 8, []);
    c.sign('🏀 운동장', 18, 2.9, 2 + 0.14, 2.4, 0.45, 0, '#334155');
    c.deco(18, 0.01, 12, 20, 0.02, 20, M(0x6b8e3d, { rough: 1 }));
    c.deco(22, 0.02, 12, 10, 0.02, 14, M(0x9a6b4a, { rough: 1 }));   // 농구 코트
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0x8ec5ff })); sky.rotation.x = Math.PI / 2; sky.position.set(18, H - 0.08, 12); c.group.add(sky);
    for (const x of [8.2, 27.8]) for (let k = 0; k < 3; k++) c.deco(x, H - 0.4 + k * 0.12, 12, 0.05, 0.03, 20, 0x71717a); // 철조망
    c.box(22, 0, 20.6, 0.15, 3.0, 0.15, 0x52525b); c.deco(22, 2.6, 20.3, 1.2, 0.8, 0.06, 0xffffff); c.deco(22, 2.4, 19.9, 0.5, 0.04, 0.5, 0xea580c);
    c.box(11, 0, 6, 0.12, 2.4, 0.12, 0x52525b); c.box(13, 0, 6, 0.12, 2.4, 0.12, 0x52525b); c.deco(12, 2.3, 6, 2.1, 0.06, 0.06, 0x52525b);
    for (const z of [9, 13, 17]) c.box(10, 0, z, 1.6, 0.45, 0.5, 0x78716c);
    c.pt('prisonyard', '🏋️ 운동하기 (운동·자유 시간)', 12, 7, {}, 1.8);
    c.yardSpots = []; for (let i = 0; i < 14; i++) c.yardSpots.push({ x: 12 + c.rng() * 14, z: 6 + c.rng() * 14 });
    // ---- 복도 · 로비 ----
    c.hallSpots = []; for (let i = 0; i < 10; i++) c.hallSpots.push({ x: -26 + c.rng() * 26, z: -4.2 + c.rng() * 5 });
    c.screen(-22, 2.3, 1.85, 2.4, 1.3, Math.PI, '📺 하루 뉴스');
    for (const x of [-25, -21, -17]) c.box(x, 0, -0.3, 1.6, 0.45, 0.5, 0x78716c);
    c.counter(3, 15, 4, 0, 0x334155);
    c.clerk(3, 15.8, Math.PI, Object.assign(HC.randomLook(c.rng), GUARD));
    c.sign('하루교도소 · 보안과', 3, 2.9, 21.85, 3.6, 0.45, Math.PI, '#334155');
    c.pt('prisonexit', '🔒 출입문 (출소일까지 잠김)', 0, 22 - 0.8, {}, 1.4);
    // ---- 조명 (방마다) ----
    const roomLights = [];
    for (const [x, z, col] of [[-14, -7, 0xfff1dc], [14, -9.5, 0xfff7e6], [0, -1.5, 0xfff1dc], [-14, 13, 0xfff7e6], [18, 12, 0xffffff], [3, 12, 0xfff1dc]]) {
      const L2 = new THREE.PointLight(col, 0.22, 22, 1.6); L2.position.set(x, H - 0.4, z); c.scene.add(L2); roomLights.push(L2);
    }
    const hemi2 = new THREE.HemisphereLight(0xffffff, 0x777777, 0); c.scene.add(hemi2);
    c.scene.traverse((o) => { if (o.isHemisphereLight && o !== hemi2) o.intensity *= 0.6; if (o.isDirectionalLight) o.intensity *= 0.5; if (o.isPointLight && !roomLights.includes(o) && o !== tunLamp) o.intensity *= 0.4; });
    // ---- 사람 이동 (일과표) ----
    const portals = { work: { in: [8, -6.6], out: [8, -3.4] }, caf: { in: [-14, 3.4], out: [-14, 0.2] }, yard: { in: [18, 3.4], out: [18, 0.2] }, lobby: { in: [3, 3.4], out: [3, 0.2] } };
    for (let i = 0; i < PR.nCell; i++) portals['cell' + i] = { in: c.cellSpots[i].in, out: c.cellSpots[i].out };
    const route = (from, to, spot, pos) => {
      const pts = [];
      if (from !== to) {
        const f = portals[from], t = portals[to];
        let lx = pos.x;
        if (f) { pts.push(f.in, f.out); lx = f.out[0]; }
        pts.push([lx, PR.hallZ]);
        if (t) pts.push([t.out[0], PR.hallZ], t.out, t.in);
      }
      if (spot.app) pts.push(spot.app);
      pts.push([spot.x, spot.z]);
      return pts;
    };
    const mover = (look, zone, spot) => {
      const P = HC.makePerson(look); P.root.position.set(spot.x, 0, spot.z); c.group.add(P.root);
      return { P, zone, spot, path: [], wait: 0, key: '' };
    };
    const go = (a, zone, spot) => {
      const R = a.P.root.position;
      let from = HC.prisonZoneOf(R.x, R.z); if (from === 'mycell') from = 'cell' + PR.my; if (from === 'tunnel') from = 'hall';
      // 감방 앞 복도(z -9~-5, x<0)는 복도로 본다
      a.path = route(from, zone, spot, R); a.zone = zone; a.spot = spot;
    };
    const stepMover = (a, dt, sp) => {
      if (a.wait > 0) { a.wait -= dt; HC.animatePerson(a.P, dt, 0); return false; }
      const t = a.path[0];
      if (!t) {
        if (a.spot.ry != null) a.P.root.rotation.y = a.spot.ry;
        if (a.spot.sit) {
          // 의자에 앉아 숟가락질
          HC.animatePerson(a.P, dt, 0, { sit: true });
          a.eatT = (a.eatT || Math.random() * 6) + dt;
          const arm = a.P.arms.find((q) => q.s > 0) || a.P.arms[0], up = Math.max(0, Math.sin(a.eatT * 2.2)) ** 3;
          arm.sh.rotation.x = -0.55 - up * 0.6; arm.el.rotation.x = -0.5 - up * 1.3;
        } else HC.animatePerson(a.P, dt, 0);
        return true;
      }
      const R = a.P.root.position, dx = t[0] - R.x, dz = t[1] - R.z, d = Math.hypot(dx, dz);
      if (d < 0.15) { a.path.shift(); return false; }
      const m = Math.min(sp * dt, d); R.x += dx / d * m; R.z += dz / d * m;
      a.P.root.rotation.y = Math.atan2(dx, dz); HC.animatePerson(a.P, dt, sp);
      return false;
    };
    const pick = (arr, i) => arr[i % arr.length];
    // 수감자 12명 (내 감방 빼고 7칸에 나눠서)
    const inmates = [];
    for (let k = 0; k < 12; k++) {
      let cell = k % (PR.nCell - 1); if (cell >= PR.my) cell++;
      const cs = c.cellSpots[cell], home = { x: cs.x + (k >= 7 ? 1.1 : 0), z: cs.z - (k >= 7 ? 0.6 : 0) };
      const a = mover(Object.assign(HC.randomLook(c.rng), ORANGE), 'cell' + cell, home);
      a.home = home; a.cell = cell; a.n = k; inmates.push(a);
    }
    // 교도관: 0 = 감방 복도 순찰(항상), 1·2 = 일과 감독
    const guards = [];
    const gPatrol = [{ x: -27, z: -7.2 }, { x: -1.5, z: -7.2 }];
    guards.push(Object.assign(mover(Object.assign(HC.randomLook(c.rng), GUARD), 'hall', gPatrol[0]), { patrol: gPatrol, pi: 0 }));
    guards.push(mover(Object.assign(HC.randomLook(c.rng), GUARD), 'lobby', { x: 1.5, z: 14 }));
    guards.push(mover(Object.assign(HC.randomLook(c.rng), GUARD), 'lobby', { x: 5, z: 14 }));
    c.guards = guards; c.inmates = inmates;
    const guardPost = {
      meal: [['caf', { x: -14, z: 5.2, ry: Math.PI }], ['caf', { x: -4, z: 21, ry: Math.PI }]],
      work: [['work', { x: 14, z: -6.4, ry: Math.PI }], ['work', { x: 26, z: -13, ry: -Math.PI / 4 }]],
      yard: [['yard', { x: 18, z: 4.6, ry: 0 }], ['yard', { x: 26.5, z: 20, ry: Math.PI }]],
      free: [['hall', { x: -6, z: -3, ry: 0 }], ['yard', { x: 18, z: 4.6, ry: 0 }]],
      cell: [['hall', { x: -14, z: -4.5, ry: Math.PI }], ['lobby', { x: 1.5, z: 14, ry: 0 }]],
      sleep: [['lobby', { x: 1.5, z: 14, ry: 0 }], ['lobby', { x: 5, z: 14, ry: 0 }]]
    };
    let lastKey = '', freeT = 0;
    c.anim.push((dt) => {
      const g = c.game, per = HC.prisonPeriod(g.clock.minute), key = per.i + ':' + g.clock.day;
      if (key !== lastKey) {
        lastKey = key;
        inmates.forEach((a, k) => {
          a.wait = (k % 6) * 0.7;
          if (per.act === 'sleep' || per.act === 'cell') go(a, 'cell' + a.cell, a.home);
          else if (per.act === 'meal') go(a, 'caf', pick(c.cafSpots, k * 3 + (k >= 12 ? 1 : 0)));
          else if (per.act === 'work') go(a, 'work', pick(c.workSpots, k + 1));
          else if (per.act === 'yard') go(a, 'yard', pick(c.yardSpots, k));
          else { const r = k % 3; if (r === 0) go(a, 'yard', pick(c.yardSpots, k + 3)); else if (r === 1) go(a, 'hall', pick(c.hallSpots, k)); else go(a, 'cell' + a.cell, a.home); }
        });
        const posts = guardPost[per.act] || guardPost.free;
        go(guards[1], posts[0][0], posts[0][1]); go(guards[2], posts[1][0], posts[1][1]);
        // 소등: 방 불을 줄인다
        const dark = per.act === 'sleep';
        roomLights.forEach((L2, i) => { L2.intensity = dark ? (i === 0 ? 0.08 : 0.03) : 0.22; }); c.scene.traverse((o) => { if (o.isHemisphereLight && o !== hemi2) { if (o.userData.b == null) o.userData.b = o.intensity; o.intensity = o.userData.b * (dark ? 0.35 : 1); } });
        sky.material.color.setHex(dark ? 0x0b1530 : 0x8ec5ff);
      }
      // 운동·자유 시간엔 운동장에서 어슬렁
      freeT -= dt;
      for (const a of inmates) {
        const idle = stepMover(a, dt, 1.25);
        if (idle && a.zone === 'yard' && Math.random() < dt * 0.15) go(a, 'yard', pick(c.yardSpots, Math.floor(Math.random() * 14)));
      }
      const gp = guards[0];
      if (stepMover(gp, dt, 1.0)) { gp.pi = (gp.pi + 1) % gp.patrol.length; gp.path = [[gp.patrol[gp.pi].x, gp.patrol[gp.pi].z]]; gp.wait = 2 + Math.random() * 2; }
      stepMover(guards[1], dt, 1.4); stepMover(guards[2], dt, 1.4);
    });
    // 땅굴 상태 복원
    const s = c.game.life && c.game.life.s;
    c.setTunnel(s && s.prison ? (s.prison.tun || 0) : 0);
  } };
  T.adopt = { w: 18, d: 14, name: '동물 입양센터', wall: 0xfff7ed, build: (c) => {
    const { W, D: Dp } = c;
    const P = D().pets || {};
    const ids = Object.keys(P);
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + 1.8 + i * 2.6, z = -Dp / 2 + 1.5;
      c.deco(x, 0, z, 2.2, 0.08, 2.2, 0xfde68a); c.deco(x - 1.1, 0, z, 0.05, 1.2, 2.2, 0xd1d5db); c.deco(x, 1.2, z + 1.1, 2.2, 0.05, 0.05, 0x9ca3af);
      const pd = P[ids[(i * 5) % Math.max(1, ids.length)]] || { species: ['dog', 'cat', 'rabbit', 'dog', 'cat', 'hamster'][i], color: 0xc49a6c, size: 1 };
      const pet = HC.petMesh(pd); pet.position.set(x, 0.08, z); pet.rotation.y = 0.3 * (i % 2 ? 1 : -1); c.group.add(pet);
      c.anim.push((dt) => { HC.animatePet(pet, dt, 0); });
    }
    c.col.add(-W / 2, W / 2, 0, 1.2, -Dp / 2, -Dp / 2 + 2.7);
    c.counter(W / 2 - 2.5, Dp / 2 - 3, 3, 0, 0xf59e0b); c.clerk(W / 2 - 2.5, Dp / 2 - 3.8, 0, { top: 0xf97316 });
    c.pt('adopt', '🐾 입양 상담 (동물 고르기)', 0, -Dp / 2 + 3.4, {}, 3);
    c.pt('adopt', '🐾 입양 접수', W / 2 - 2.5, Dp / 2 - 2, {}, 1.6);
    // 펫샵 코너 (왼쪽 앞): 사료·간식 / 장난감 / 용품 진열대 + 계산대
    c.sign('🦴 포근 펫샵 — 사료 · 간식 · 장난감 · 용품', -W / 2 + 0.12, 2.6, 1.8, 6.5, 0.7, Math.PI / 2, '#f97316');
    c.shelf(-W / 2 + 0.9, 0.6, 3.2, 1, 4); c.shelf(-W / 2 + 0.9, 4.0, 2.6, 1, 5);
    c.shelf(-W / 2 + 4.2, 2.6, 3.4, 1, 6);
    // 장난감 진열 (공·로프·캣타워 모형)
    c.deco(-W / 2 + 4.2, 1.95, 1.3, 0.28, 0.28, 0.28, 0x84cc16); c.deco(-W / 2 + 4.2, 1.95, 2.0, 0.5, 0.12, 0.12, 0xf59e0b); c.deco(-W / 2 + 4.2, 1.95, 3.0, 0.3, 0.28, 0.3, 0xef4444);
    c.box(-W / 2 + 6.5, 0, 0.6, 0.9, 1.7, 0.9, 0xd6b48a); c.deco(-W / 2 + 6.5, 1.7, 0.6, 1.1, 0.12, 1.1, 0xa8a29e);
    c.counter(-W / 2 + 3.2, Dp / 2 - 1.6, 2.4, Math.PI / 2, 0xf97316); c.register(-W / 2 + 3.2, Dp / 2 - 1.2); c.clerk(-W / 2 + 2.4, Dp / 2 - 1.6, Math.PI / 2, { top: 0x16a34a });
    c.pt('shop', '🦴 사료 · 간식 사기', -W / 2 + 2.2, 1.0, { store: 'pet', tab: '사료·간식' }, 1.6);
    c.pt('shop', '🧸 장난감 사기', -W / 2 + 5.6, 2.6, { store: 'pet', tab: '장난감' }, 1.6);
    c.pt('shop', '🛒 펫샵 계산대 (전체 상품)', -W / 2 + 4.6, Dp / 2 - 1.6, { store: 'pet' }, 1.6);
    c.jobDesk(W / 2 - 1, 0, 'adopt');
  } };
  T.realty = { w: 11, d: 9, name: '부동산', floor: 'wood', build: (c) => {
    const { W, D: Dp } = c;
    for (let i = 0; i < 8; i++) c.poster(-W / 2 + 1 + (i % 4) * 0.9, 1.4 + Math.floor(i / 4) * 1.1, -Dp / 2 + 0.12, ['원룸\n월세', '오피스텔\n매매', '아파트\n전세', '주택\n매매', '빌라\n월세', '펜트하우스', '해외 주택', '급매!'][i], ['#0f766e', '#1d4ed8', '#7c3aed', '#b45309', '#be123c', '#111827', '#0369a1', '#dc2626'][i]);
    c.table(1.5, -1, 2, 1, 0x7c4a2d, [[0, 0.8]]); c.clerk(1.5, -2, 0, { top: 0x1f2937, topStyle: 'suit' });
    c.sofa(-2.5, 2, 2.2, 0, 0x6b7280);
    c.pt('realty', '🏠 집 보기 · 계약하기', 1.5, 0.3, {}, 1.8);
    c.jobDesk(W / 2 - 1, Dp / 2 - 1.5, 'realty');
  } };
  T.motors = { w: 26, d: 20, name: '모터스', floor: 'white', build: (c) => {
    const { W, D: Dp } = c;
    const C = D().cars || {};
    const ids = Object.keys(C);
    for (let i = 0; i < 6; i++) {
      const cd = C[ids[(i * 3) % Math.max(1, ids.length)]] || { shape: ['sedan', 'suv', 'sport', 'ev', 'super', 'small'][i], color: [0xdc2626, 0x111827, 0xfacc15, 0x2563eb, 0xf1f5f9, 0x16a34a][i] };
      const car = HC.makeCar(cd.shape, cd.color);
      const x = -W / 2 + 4 + (i % 3) * 8, z = -Dp / 2 + 4 + Math.floor(i / 3) * 7;
      car.position.set(x, 0.15, z); car.rotation.y = 0.5; c.group.add(car);
      c.deco(x, 0, z, 6, 0.15, 6, 0xe5e7eb);
      c.col.add(x - 2.2, x + 2.2, 0, 1.6, z - 2.2, z + 2.2);
      c.anim.push((dt) => { car.rotation.y += dt * 0.15; });
    }
    c.counter(W / 2 - 3, Dp / 2 - 3, 3, 0, 0x111827); c.clerk(W / 2 - 3, Dp / 2 - 3.8, 0, { top: 0x111827, topStyle: 'suit' });
    c.pt('motors', '🚗 차 구경 · 구매 · 판매', 0, 0, {}, 3.5);
    c.pt('motors', '🚗 상담 데스크', W / 2 - 3, Dp / 2 - 2, {}, 1.6);
    c.jobDesk(W / 2 - 1, 0, 'motors');
  } };
  T.bank = { w: 16, d: 13, name: '은행', wall: 0xf1f5f9, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(0, -Dp / 2 + 2.5, W - 4, 0, 0x1e40af);
    for (let i = 0; i < 3; i++) { c.clerk(-4 + i * 4, -Dp / 2 + 1.7, 0, { top: 0x1f2937, topStyle: 'suit' }); c.deco(-4 + i * 4, 1.0, -Dp / 2 + 2.9, 1.2, 0.5, 0.04, M(0xdbeafe, { transparent: true, opacity: 0.4 })); }
    c.sign('예금 · 적금 · 대출 · 외환', 0, 2.6, -Dp / 2 + 0.12, 5, 0.55, 0, '#1e3a8a');
    for (let i = 0; i < 2; i++) { c.deco(-W / 2 + 0.6, 0, Dp / 2 - 2 - i * 1.4, 0.6, 1.7, 0.8, 0x1e3a8a); c.pt('atm', '🏧 ATM', -W / 2 + 1.4, Dp / 2 - 2 - i * 1.4, {}, 0.9); }
    for (let i = 0; i < 5; i++) c.deco(-3 + i * 1.3, 0, 2.5, 0.5, 0.45, 0.5, 0x64748b);
    c.pt('bank', '🏦 창구 (예금·적금·대출·환전)', 0, -Dp / 2 + 3.6, {}, 3);
    c.jobDesk(W / 2 - 1, 0, 'bank');
  } };
  T.library = { w: 20, d: 16, name: '도서관', floor: 'wood', wall: 0xf5efe6, build: (c) => {
    const { W, D: Dp } = c;
    const bookM = M(0xffffff, { map: HC.canvasTex('books', 256, 128, (x, w, h) => { const r = HC.rng(5); for (let row = 0; row < 2; row++) { let cx = 0; while (cx < w) { const bw = 6 + r() * 10; x.fillStyle = ['#7f1d1d', '#1e3a8a', '#14532d', '#78350f', '#4c1d95', '#334155', '#be123c', '#0f766e'][Math.floor(r() * 8)]; x.fillRect(cx, row * 64 + 4, bw - 1, 58); cx += bw; } } }) });
    for (let i = 0; i < 5; i++) { const x = -W / 2 + 2.5 + i * 3.4; c.box(x, 0, -Dp / 2 + 4, 0.6, 2.2, 6, 0x7c4a2d); for (let k = 0; k < 4; k++) { c.deco(x - 0.31, 0.2 + k * 0.5, -Dp / 2 + 4, 0.02, 0.42, 5.8, bookM); c.deco(x + 0.31, 0.2 + k * 0.5, -Dp / 2 + 4, 0.02, 0.42, 5.8, bookM); } }
    for (const x of [-4, 0, 4]) c.table(x, 3, 2.4, 1, 0x9a6b42, [[-0.6, -0.7], [0.6, -0.7], [-0.6, 0.7], [0.6, 0.7]]);
    c.counter(W / 2 - 2.5, Dp / 2 - 2.5, 3, 0, 0x7c4a2d); c.clerk(W / 2 - 2.5, Dp / 2 - 3.3, 0, { glasses: true, topStyle: 'shirt' });
    c.pt('library', '📚 책 고르기 · 읽기', 0, -Dp / 2 + 7.6, {}, 4);
    c.pt('library', '📚 대출 데스크', W / 2 - 2.5, Dp / 2 - 1.6, {}, 1.6);
    c.jobDesk(W / 2 - 1, 0, 'library');
  } };
  T.hair = { w: 10, d: 9, name: '미용실', build: (c) => {
    const { W, D: Dp } = c;
    for (let i = 0; i < 3; i++) { c.deco(-3 + i * 3, 0.9, -Dp / 2 + 0.12, 1.2, 1.4, 0.04, M(0xdbeafe, { metal: 0.9, rough: 0.05 })); c.box(-3 + i * 3, 0, -Dp / 2 + 1.4, 0.7, 0.9, 0.7, 0x111827); }
    c.clerk(-0.6, -Dp / 2 + 2, 0, { hair: 0xe58fb8, hairStyle: 'bob' });
    c.pt('hair', '💇 머리 하기 (스타일·염색·케어)', 0, -Dp / 2 + 2.6, {}, 2.4);
    c.pt('shop', '🧴 헤어 제품', -W / 2 + 1.2, Dp / 2 - 1.5, { store: 'hair' }, 1.2);
    c.jobDesk(W / 2 - 1, 1, 'hair');
  } };
  T.cinema = { w: 22, d: 26, name: '영화관', dark: true, floor: 'dark', wall: 0x1f1530, lightCol: 0xffc9a0, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(-W / 2 + 4, Dp / 2 - 4, 5, 0, 0xb91c1c); c.clerk(-W / 2 + 4, Dp / 2 - 4.8, 0, { top: 0xb91c1c });
    c.pt('menu', '🍿 매점 (팝콘·음료)', -W / 2 + 4, Dp / 2 - 3, { menu: 'cinema', store: 'cinema' }, 1.8);
    c.counter(W / 2 - 4, Dp / 2 - 4, 5, 0, 0x1f2937); c.clerk(W / 2 - 4, Dp / 2 - 4.8, 0);
    c.pt('cinema', '🎬 영화 예매 · 관람', W / 2 - 4, Dp / 2 - 3, {}, 1.8);
    for (let i = 0; i < 4; i++) c.poster(-W / 2 + 2 + i * 1.2, 1.6, Dp / 2 - 8, ['로맨스\n별빛 아래', '액션\n마지막 임무', '애니\n구름 고양이', '공포\n303호'][i], ['#be185d', '#1d4ed8', '#0891b2', '#111827'][i], 0);
    // 상영관 (뒤쪽)
    c.screen(0, 3.5, -Dp / 2 + 0.12, 14, 5.5, 0, '— 상영 대기 중 —');
    for (let r = 0; r < 6; r++) for (let k = 0; k < 10; k++) c.deco(-6.3 + k * 1.4, r * 0.25, -Dp / 2 + 7 + r * 1.2, 1.1, 0.5, 0.6, 0x7f1d1d);
    c.col.add(-7, 7, 0, 0.6, -Dp / 2 + 6.5, -Dp / 2 + 14);
    c.jobDesk(W / 2 - 1, Dp / 2 - 6, 'cinema');
  } };
  T.karaoke = { w: 12, d: 10, name: '노래방', dark: true, floor: 'dark', wall: 0x2e1065, lightCol: 0xd8b4fe, build: (c) => {
    const { W, D: Dp } = c;
    c.screen(0, 1.8, -Dp / 2 + 0.12, 4.5, 2.5, 0, '♪ 하루 노래방 ♪\n번호를 입력하세요');
    c.sofa(-W / 2 + 1, 0, 6, 1, 0x7c3aed); c.sofa(W / 2 - 1, 0, 6, -1, 0x7c3aed);
    c.table(0, 0.5, 2.5, 1, 0x1f2937);
    const disco = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), M(0xffffff, { metal: 1, rough: 0.2 })); disco.position.set(0, c.H - 0.5, 0); c.group.add(disco);
    const L = new THREE.PointLight(0xff00ff, 0.8, 12); L.position.set(0, c.H - 1, 0); c.scene.add(L);
    c.anim.push((dt) => { disco.rotation.y += dt; L.color.setHSL((performance.now() * 0.0002) % 1, 1, 0.5); });
    c.pt('karaoke', '🎤 노래 부르기', 0, -1.2, {}, 2.4);
    c.counter(W / 2 - 2, Dp / 2 - 2.5, 2, 0, 0x4c1d95); c.pt('karaoke', '🎤 카운터 (방 빌리기)', W / 2 - 2, Dp / 2 - 1.6, {}, 1.4);
    c.jobDesk(-W / 2 + 1.2, Dp / 2 - 1.6, 'karaoke');
  } };
  T.casino = { w: 26, d: 22, name: '카지노', dark: true, floor: 'dark', wall: 0x3f0d12, lightCol: 0xffd28a, build: (c) => {
    const { W, D: Dp } = c;
    const felt = M(0x166534);
    for (let i = 0; i < 3; i++) { const x = -7 + i * 7; c.box(x, 0, -2, 3.2, 0.85, 1.8, 0x3b1d0a); c.deco(x, 0.85, -2, 3, 0.03, 1.6, felt); c.clerk(x, -3.4, 0, { top: 0x111827, topStyle: 'suit' }); }
    c.pt('casino', '🃏 블랙잭', -7, -0.4, { game: 'blackjack' }, 1.8);
    c.pt('casino', '🎡 룰렛', 0, -0.4, { game: 'roulette' }, 1.8);
    c.pt('casino', '🂡 바카라', 7, -0.4, { game: 'baccarat' }, 1.8);
    for (let i = 0; i < 8; i++) { const x = -W / 2 + 2 + i * 2.6; c.box(x, 0, -Dp / 2 + 1, 1.2, 1.8, 0.9, 0x7f1d1d); c.deco(x, 1.0, -Dp / 2 + 1.46, 0.8, 0.5, 0.02, M(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.6 })); }
    c.pt('casino', '🎰 슬롯머신', 0, -Dp / 2 + 2.6, { game: 'slots' }, W / 2);
    c.counter(0, Dp / 2 - 4, 5, 0, 0x78350f); c.clerk(0, Dp / 2 - 4.8, 0, { top: 0x111827, topStyle: 'suit' });
    c.pt('casino', '💰 칩 교환소', 0, Dp / 2 - 3, { game: 'cage' }, 1.8);
    c.jobDesk(W / 2 - 1.5, Dp / 2 - 3, 'casino');
  } };
  T.pcbang = { w: 14, d: 12, name: 'PC방', dark: true, floor: 'dark', wall: 0x111827, lightCol: 0x93c5fd, build: (c) => {
    const { W, D: Dp } = c;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const x = -W / 2 + 1.5 + k * 1.6, z = -Dp / 2 + 1.5 + r * 3; c.box(x, 0, z, 1.3, 0.75, 0.7, 0x1f2937); c.deco(x, 0.75, z - 0.15, 0.8, 0.5, 0.05, M(0x60a5fa, { emissive: [0x3b82f6, 0x22c55e, 0xef4444][(r + k) % 3], emissiveIntensity: 0.7 })); c.deco(x, 0, z + 0.7, 0.55, 0.9, 0.55, 0xdc2626); }
    c.counter(W / 2 - 2, Dp / 2 - 2.5, 2.5, 0, 0x111827); c.clerk(W / 2 - 2, Dp / 2 - 3.3, 0);
    c.pt('pcbang', '🖥️ 게임하기 (시간당 요금)', 0, -Dp / 2 + 4.3, {}, 4);
    c.pt('menu', '🍜 PC방 먹거리', W / 2 - 2, Dp / 2 - 1.6, { menu: 'pcbang', store: 'conv' }, 1.4);
    c.jobDesk(-W / 2 + 1, Dp / 2 - 1.5, 'pcbang');
  } };
  T.post = { w: 12, d: 10, name: '우체국', build: (c) => { const { W, D: Dp } = c; c.counter(0, -Dp / 2 + 2, 6, 0, 0xdc2626); c.clerk(-1.5, -Dp / 2 + 1.2, 0); c.clerk(1.5, -Dp / 2 + 1.2, 0); c.pt('post', '📮 택배·편지·용돈', 0, -Dp / 2 + 3.2, {}, 2.5); c.pt('shop', '✉️ 우표·상자', -W / 2 + 1.5, 1, { store: 'post' }, 1.2); c.jobDesk(W / 2 - 1, 1, 'post'); } };
  T.school = { w: 18, d: 14, name: '학교', floor: 'wood', build: (c) => { const { W, D: Dp } = c; c.deco(0, 1, -Dp / 2 + 0.12, 6, 1.8, 0.05, 0x14532d); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) c.table(-4.5 + k * 3, -2 + r * 2.5, 1.2, 0.6, 0x9a6b42, [[0, 0.6]]); c.pt('school', '🎓 평생교육원 (자격증·강의)', 0, -Dp / 2 + 2, {}, 3); c.jobDesk(W / 2 - 1, Dp / 2 - 1.5, 'school'); } };
  T.office = { w: 22, d: 16, name: '회사', wall: 0xf8fafc, build: (c) => {
    const { W, D: Dp } = c;
    const co = (D().companies || {})[c.point.data && c.point.data.company] || { name: c.point.name || '회사' };
    c.sign(co.name, 0, 2.6, -Dp / 2 + 0.12, 6, 0.8, 0, '#0f172a');
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { const x = -W / 2 + 3 + k * 4.5, z = -Dp / 2 + 3 + r * 4; c.table(x, z, 1.8, 0.8, 0xe5e7eb, [[0, 0.7]]); c.deco(x, 0.75, z - 0.2, 0.7, 0.45, 0.04, M(0x93c5fd, { emissive: 0x3b82f6, emissiveIntensity: 0.5 })); if ((r + k) % 2) c.clerk(x, z + 0.9, Math.PI, { topStyle: 'shirt', top: [0xffffff, 0xdbeafe, 0x1f2937][k % 3] }); }
    c.counter(0, Dp / 2 - 4, 4, 0, 0x334155); c.clerk(0, Dp / 2 - 4.8, 0, { topStyle: 'suit', top: 0x1f2937 });
    c.pt('office', '🏢 안내 데스크 (면접·출근)', 0, Dp / 2 - 3, { company: c.point.data && c.point.data.company }, 1.8);
    c.pt('office', '💻 내 자리에서 일하기', -W / 2 + 3, -Dp / 2 + 4.2, { company: c.point.data && c.point.data.company, desk: true }, 1.6);
    c.plant(W / 2 - 0.6, Dp / 2 - 1); c.plant(-W / 2 + 0.6, Dp / 2 - 1);
  } };
  T.observatory = { w: 14, d: 12, name: '전망대', wall: 0xe2e8f0, build: (c) => {
    const { W, D: Dp } = c;
    c.counter(-3, Dp / 2 - 3.5, 3, 0, 0x0f172a); c.clerk(-3, Dp / 2 - 4.3, 0);
    for (const x of [2, 4.5]) { c.deco(x, 0, -Dp / 2 + 0.2, 1.8, 2.4, 0.3, M(0xcbd5e1, { metal: 0.8, rough: 0.3 })); }
    c.pt('elevator', '🛗 전망대 올라가기', 3.2, -Dp / 2 + 1.6, {}, 2);
    c.pt('menu', '🍦 간식', -3, Dp / 2 - 2.6, { menu: 'observatory', store: 'observatory' }, 1.6);
    c.pt('shop', '🎁 기념품점', W / 2 - 1.5, Dp / 2 - 2.6, { store: 'observatory' }, 1.4);
    c.jobDesk(-W / 2 + 1.2, Dp / 2 - 1.5, 'observatory');
  } };
  T.airport = { w: 40, d: 26, name: '공항', wall: 0xf1f5f9, h: 7, build: (c) => {
    const { W, D: Dp } = c;
    for (let i = 0; i < 4; i++) { c.counter(-W / 2 + 6 + i * 9, -Dp / 2 + 4, 5, 0, 0x1e3a8a); c.clerk(-W / 2 + 6 + i * 9, -Dp / 2 + 3.2, 0, { top: 0x1e40af, topStyle: 'suit' }); }
    c.screen(0, 5, -Dp / 2 + 0.12, 16, 2.4, 0, '출발 DEPARTURES · 취리히 · 도쿄 · 밴쿠버 · 오클랜드 · 오슬로');
    for (let i = 0; i < 4; i++) c.pt('airport', '✈️ 항공권 · 출국 수속', -W / 2 + 6 + i * 9, -Dp / 2 + 5.4, {}, 2.4);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) c.deco(-12 + k * 3, 0, 3 + r * 2.5, 2.4, 0.45, 0.55, 0x334155);
    c.shelf(W / 2 - 4, 4, 6, 1, 2); c.pt('shop', '🛍️ 면세점', W / 2 - 4, 8, { store: 'airport' }, 2);
    c.pt('menu', '🍔 푸드코트', -W / 2 + 4, Dp / 2 - 3, { menu: 'airport', store: 'airport' }, 2.2);
    c.jobDesk(W / 2 - 2, Dp / 2 - 3, 'airport');
  } };
  T.mall = { w: 46, d: 34, name: '쇼핑몰', wall: 0xf8fafc, h: 6, build: (c) => {
    const { W, D: Dp } = c;
    // 가운데 분수 · 양옆에 작은 가게들
    const f = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.6, 24), M(0xe5e7eb)); f.position.set(0, 0.3, 0); c.group.add(f); c.col.add(-3, 3, 0, 0.6, -3, 3);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.05, 24), M(0x60a5fa, { transparent: true, opacity: 0.7, emissive: 0x3b82f6, emissiveIntensity: 0.2 })); water.position.set(0, 0.6, 0); c.group.add(water);
    // store: data.stores id 또는 services.js 가상 가게(books · electronics · cosmetics), 패션관은 옷 가게 'mall'
    const shops = [['mall', '👕 패션관', 0xec4899], ['mart', '🛒 식품관', 0x16a34a], ['books', '✏️ 문구·서점', 0xf59e0b], ['outdoor', '⛺ 아웃도어·낚시', 0x0f766e], ['electronics', '📱 전자제품', 0x2563eb], ['furniture', '🛋️ 가구·인테리어', 0x92400e], ['pet', '🐶 펫샵', 0xf97316], ['cosmetics', '💄 화장품·선물', 0xdb2777]];
    shops.forEach(([store, label, col], i) => {
      const side = i < 4 ? -1 : 1, k = i % 4;
      const x = side * (W / 2 - 4), z = -Dp / 2 + 5 + k * 7.5;
      c.box(x + side * 2.5, 0, z, 0.3, 4, 6, M(col));
      c.sign(label.replace(/^\S+ /, ''), x + side * 2.3, 3.4, z, 5, 0.8, side > 0 ? -Math.PI / 2 : Math.PI / 2, '#' + col.toString(16).padStart(6, '0'));
      c.shelf(x + side * 1.2, z, 4.5, 1, i);
      c.pt(store === 'mall' ? 'clothes' : store === 'furniture' ? 'furnishop' : 'shop', label, x - side * 0.6, z, { store }, 2.2);
      if (store === 'outdoor') c.pt('clothes', '🧥 아웃도어 의류', x - side * 0.6, z + 2.6, { store: 'outdoor' }, 1.4);
    });
    c.pt('menu', '🍱 푸드코트', 0, Dp / 2 - 5, { menu: 'restaurant_bunsik+restaurant_kr+restaurant_cn+restaurant_jp', store: 'restaurant' }, 3);
    c.pt('shop', '🛍️ 잡화 매장', 0, -Dp / 2 + 5, { store: 'mall' }, 2);
    for (const x of [-6, -2, 2, 6]) c.table(x, Dp / 2 - 7, 1.2, 1.2, 0xf5f5f4, [[-0.8, 0], [0.8, 0]]);
    c.pt('job', '💼 몰 아르바이트 (판매·안내)', 0, -Dp / 2 + 2, { place: 'mall' }, 2);
    c.plant(-6, -6); c.plant(6, -6); c.plant(-6, 6); c.plant(6, 6);
  } };
  T.amuse = { w: 14, d: 10, name: '놀이공원 매표소', build: (c) => { const { W, D: Dp } = c; c.counter(0, -Dp / 2 + 2, 6, 0, 0xdb2777); c.clerk(0, -Dp / 2 + 1.2, 0, { top: 0xf472b6 }); c.pt('ticket', '🎢 자유이용권 · 입장권', 0, -Dp / 2 + 3.2, { park: 'amuse' }, 2.4); c.pt('menu', '🍭 간식', W / 2 - 2, 1, { menu: 'amuse', store: 'amuse' }, 1.6); c.pt('shop', '🧸 기념품점', W / 2 - 2, -1.4, { store: 'amuse' }, 1.4); c.jobDesk(-W / 2 + 1.2, 1, 'amuse'); } };
  T.waterpark = { w: 14, d: 10, name: '워터파크 매표소', build: (c) => { const { W, D: Dp } = c; c.counter(0, -Dp / 2 + 2, 6, 0, 0x0891b2); c.clerk(0, -Dp / 2 + 1.2, 0, { top: 0x22d3ee }); c.pt('ticket', '🌊 입장권 · 수영복 대여', 0, -Dp / 2 + 3.2, { park: 'waterpark' }, 2.4); c.pt('shop', '🩱 수영용품', W / 2 - 2, 1, { store: 'waterpark' }, 1.6); c.pt('clothes', '👙 수영복 사기', W / 2 - 2, -1.4, { store: 'waterpark' }, 1.4); c.pt('menu', '🌭 매점', -W / 2 + 2.6, -1.4, { menu: 'waterpark', store: 'waterpark' }, 1.4); c.pt('wardrobe', '🚪 탈의실 (갈아입기)', -W / 2 + 1.2, -Dp / 2 + 1.2, {}, 1.2); c.jobDesk(-W / 2 + 1.2, 1, 'waterpark'); } };
  T.subway = { w: 30, d: 12, name: '지하철역', wall: 0xe5e7eb, build: (c) => { const { W, D: Dp } = c; c.deco(0, 0, -Dp / 2 + 2, W, 0.02, 0.3, 0xfacc15); c.screen(0, 2.4, -Dp / 2 + 0.12, 8, 0.8, 0, '🚇 하루 도시철도 — 열차가 곧 도착합니다'); c.pt('subway', '🚇 열차 타기', 0, -Dp / 2 + 3, { station: c.point.data && c.point.data.station }, 4); } };
  T.motel = T.oneroom = null; // 집은 아래 buildHome

  // ---------------- 집 ----------------
  function buildHome(point, game, homeRec) {
    const kind = homeRec ? homeRec.kind : 'oneroom';
    const size = { oneroom: [8, 9], officetel: [10, 10], apt: [16, 13], house: [18, 14], villa: [14, 12], penthouse: [24, 18] }[kind] || [8, 9];
    const c = makeCtx(point, game, { w: size[0], d: size[1], floor: 'wood', wall: kind === 'penthouse' ? 0xf8fafc : 0xf6f0e6, type: 'home' });
    const { W, D: Dp } = c;
    const L = game.life, F = D().furniture || {};
    const owned = (L.s.homeFurniture[homeRec ? homeRec.id : 'start_oneroom'] || []);
    const has = (kind2) => owned.some((id) => (F[id] ? F[id].kind === kind2 : id.indexOf(kind2) === 0));
    const tier = (kind2) => { let t = 0; for (const id of owned) if (F[id] && F[id].kind === kind2) t = Math.max(t, F[id].tier || 1); return t || 1; };
    // 침대
    c.box(-W / 2 + 1.2, 0, -Dp / 2 + 1.3, kind === 'oneroom' ? 1.2 : 1.8, 0.5, 2.1, 0x8b5e3c);
    c.deco(-W / 2 + 1.2, 0.5, -Dp / 2 + 1.3, kind === 'oneroom' ? 1.1 : 1.7, 0.15, 2.0, 0xf8fafc);
    c.deco(-W / 2 + 1.2, 0.65, -Dp / 2 + 0.55, 0.9, 0.15, 0.4, 0xffffff);
    c.deco(-W / 2 + 1.2, 0.66, -Dp / 2 + 1.6, kind === 'oneroom' ? 1.12 : 1.72, 0.05, 1.3, [0x93c5fd, 0xfda4af, 0xa7f3d0][tier('bed') % 3]);
    c.pt('bed', '🛏️ 자기 · 쉬기', -W / 2 + 1.6, -Dp / 2 + 2.8, {}, 1.4);
    // 부엌 (싱크·인덕션·냉장고)
    const kx = W / 2 - 0.45;
    c.box(kx, 0, -Dp / 2 + 2.5, 0.8, 0.9, 3, 0xe7e5e4); c.deco(kx, 0.9, -Dp / 2 + 2.5, 0.85, 0.04, 3.05, 0x44403c);
    c.deco(kx, 0.94, -Dp / 2 + 1.8, 0.6, 0.02, 0.6, 0x111111);
    c.deco(kx, 0.92, -Dp / 2 + 3.2, 0.55, 0.03, 0.45, 0x9ca3af);
    c.box(kx, 0, -Dp / 2 + 0.5, 0.8, kind === 'oneroom' ? 1.4 : 1.9, 0.7, 0xf1f5f9);
    c.pt('fridge', '🧊 냉장고', kx - 0.8, -Dp / 2 + 0.6, {}, 1.0);
    c.pt('stove', '🍳 요리하기', kx - 0.8, -Dp / 2 + 1.8, {}, 1.0);
    // TV · 소파
    c.box(0.5, 0, -Dp / 2 + 0.3, 1.8, 0.5, 0.45, 0x1f2937);
    const tvW = [1.1, 1.4, 1.8, 2.4][Math.min(3, tier('tv') - 1)] || 1.1;
    c.deco(0.5, 0.55, -Dp / 2 + 0.25, tvW, tvW * 0.58, 0.05, 0x0a0a0a);
    const tvScr = c.screen(0.5, 0.55 + tvW * 0.29, -Dp / 2 + 0.28, tvW * 0.95, tvW * 0.52, 0, '');
    tvScr.visible = false; c.tvScreen = tvScr;
    c.pt('tv', '📺 TV 보기', 0.5, -Dp / 2 + 2.2, {}, 1.3);
    if (kind !== 'oneroom' || has('sofa')) { c.sofa(0.5, -Dp / 2 + 3.2, 2.2, 0, 0x6b7280); c.pt('sit', '🛋️ 소파에 앉기', 0.5, -Dp / 2 + 3.9, {}, 0.9); }
    // 책상 · 컴퓨터
    c.box(-W / 2 + 0.45, 0, 1, 0.8, 0.75, 1.4, 0xd6c7a1);
    c.deco(-W / 2 + 0.35, 0.75, 1, 0.05, 0.4, 0.6, M(0x93c5fd, { emissive: 0x3b82f6, emissiveIntensity: 0.5 }));
    c.pt('pc', '💻 컴퓨터 (주식·구직·쇼핑·배달)', -W / 2 + 1.2, 1, {}, 1.0);
    // 옷장 · 달력 · 욕실 문
    c.box(W / 2 - 0.4, 0, 1.6, 0.7, 2.1, 1.6, 0xb08a5a);
    c.pt('wardrobe', '👔 옷장 (갈아입기)', W / 2 - 1.1, 1.6, {}, 1.0);
    const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    cal.position.set(-1.3, 1.6, -Dp / 2 + 0.11); c.group.add(cal); c.calMesh = cal;
    c.pt('calendar', '📅 달력 보기', -1.3, -Dp / 2 + 1.0, {}, 0.9);
    c.deco(-W / 2 + 2.6, 0, Dp / 2 - 0.08, 0.9, 2.1, 0.05, 0xe5e7eb);
    c.pt('shower', '🚿 씻기', -W / 2 + 2.6, Dp / 2 - 0.9, {}, 0.9);
    c.window(-W / 2 + 0.11, 1.6, -1.5, 1.6, 1.1, Math.PI / 2);
    c.window(W / 2 - 0.11, 1.6, -0.6, 1.2, 1.1, -Math.PI / 2);
    c.pt('storage', '📦 수납장', W / 2 - 1.1, Dp / 2 - 1.3, {}, 0.9); c.box(W / 2 - 0.4, 0, Dp / 2 - 1.3, 0.6, 1.2, 1, 0xa37a50);
    // 쇼핑몰·홈쇼핑에서 산 가구 보이기 (기본 방에 없는 종류 — 걸리적거리지 않게 장식으로)
    if (has('rug')) c.deco(0.5, 0.005, 0.4, 2.4, 0.012, 1.6, 0xb45309);
    if (has('plant')) c.plant(-W / 2 + 0.45, 2.6);
    if (has('lamp')) { c.deco(-W / 2 + 0.35, 0, -Dp / 2 + 2.75, 0.06, 1.4, 0.06, 0x334155); c.deco(-W / 2 + 0.35, 1.4, -Dp / 2 + 2.75, 0.42, 0.3, 0.42, M(0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.7 })); }
    if (has('aircon')) c.deco(-1.9, 2.2, -Dp / 2 + 0.15, 1.0, 0.32, 0.22, 0xf8fafc);
    if (has('console')) c.deco(0.5, 0, -Dp / 2 + 0.8, 0.42, 0.08, 0.3, 0x111827);
    if (has('audio')) for (const s of [-1, 1]) c.deco(0.5 + s * (Math.max(tvW, 1.8) / 2 + 0.25), 0, -Dp / 2 + 0.3, 0.3, 0.95, 0.3, 0x1f2937);
    if (has('bookshelf')) { c.deco(-W / 2 + 0.2, 0, -0.2, 0.35, 1.8, 0.8, 0x8b5e3c); for (let k = 0; k < 3; k++) c.deco(-W / 2 + 0.3, 0.25 + k * 0.55, -0.2, 0.2, 0.3, 0.7, [0x1d4ed8, 0xb91c1c, 0x15803d][k]); }
    if (has('mirror')) c.deco(W / 2 - 0.05, 0.35, 0.25, 0.04, 1.5, 0.5, M(0xdbeafe, { metal: 0.6, rough: 0.1 }));
    if (has('washer')) { c.deco(-W / 2 + 0.45, 0, Dp / 2 - 0.5, 0.65, 0.85, 0.65, 0xf8fafc); c.deco(-W / 2 + 0.45, 0.25, Dp / 2 - 0.84, 0.4, 0.4, 0.03, 0x64748b); }
    if (has('heater')) c.deco(W / 2 - 2.2, 0, Dp / 2 - 0.18, 0.9, 0.6, 0.15, 0xe5e7eb);
    if (has('curtain')) for (const s of [-1, 1]) c.deco(-W / 2 + 0.15, 0.9, -1.5 + s * 0.95, 0.05, 1.5, 0.35, 0xbe8a6a);
    if (has('coffee')) c.deco(kx, 0.94, -Dp / 2 + 3.75, 0.3, 0.35, 0.3, 0x292524);
    if (has('massage')) { c.deco(1.9, 0, 0.9, 0.8, 0.5, 1.0, 0x7f1d1d); c.deco(1.9, 0.5, 1.32, 0.8, 0.75, 0.2, 0x7f1d1d); }
    if (has('fitness')) { c.deco(-1.7, 0, 2.3, 0.7, 0.15, 1.5, 0x1f2937); c.deco(-1.7, 0.15, 1.6, 0.6, 1.0, 0.06, 0x374151); }
    if (kind === 'oneroom' && has('table')) c.table(1.9, -0.4, 0.9, 0.7, 0x8b5e3c, [[0, 0.55]]);
    // 넓은 집: 식탁·화분·추가 가구
    if (kind !== 'oneroom') { c.table(2.5, 1.5, 1.6, 0.9, 0x8b5e3c, [[-0.5, -0.7], [0.5, -0.7], [-0.5, 0.7], [0.5, 0.7]]); c.plant(W / 2 - 0.6, Dp / 2 - 3); }
    if (kind === 'penthouse' || kind === 'house') { c.pt('view', '🌇 창밖 보기', 0, Dp / 2 - 2, {}, 1.0); }
    // 반려동물 (집에 있는 아이들)
    c.petMeshes = [];
    c.refreshPets = (gone) => {
      for (const m of c.petMeshes) c.group.remove(m);
      c.petMeshes = [];
      if (gone || game.pets.length) return;
      const P = D().pets || {};
      L.s.pets.forEach((pet, i) => {
        const m = HC.petMesh(P[pet.id]);
        m.position.set(-1 + (i % 3) * 1.1, 0, 0.5 + Math.floor(i / 3));
        m.userData.home = { x: m.position.x, z: m.position.z, t: Math.random() * 10 };
        c.group.add(m); c.petMeshes.push(m);
      });
    };
    c.refreshPets();
    c.anim.push((dt) => { for (const m of c.petMeshes) { const h = m.userData.home; h.t += dt; const tx = h.x + Math.sin(h.t * 0.3) * 1.2, tz = h.z + Math.cos(h.t * 0.23) * 1; const dx = tx - m.position.x, dz = tz - m.position.z; const d = Math.hypot(dx, dz); if (d > 0.05) { m.position.x += dx * dt * 0.5; m.position.z += dz * dt * 0.5; m.rotation.y = Math.atan2(dx, dz); } HC.animatePet(m, dt, Math.min(1, d)); } });
    c.pt('petcare', '🐾 반려동물 돌보기', -1, 0.5, {}, 1.6);
    c.isHome = true; c.homeId = homeRec ? homeRec.id : 'start_oneroom';
    return c;
  }

  // ---------------- 진입점 ----------------
  HC.INTERIOR_TYPES = T;
  HC.buildInterior = function (point, game) {
    const t = (point.data && point.data.type) || 'conv';
    let c;
    const L = game.life;
    if (t === 'oneroom' || t === 'apt' || t === 'house') {
      const wid = game.worldId || 'korea';
      const rec = L.s.homes.find((h) => (h.world || 'korea') === wid && (h.point === point.id || (h.houseId && h.houseId === (point.data && point.data.houseId)))) || (t === 'oneroom' && wid === 'korea' ? L.s.homes.find((h) => h.id === 'start_oneroom') : null);
      if (rec && !rec.point) rec.point = point.id;
      if (!rec) { game.ui.toast('내 집이 아니에요'); return null; }
      c = buildHome(point, game, rec);
      c.name = rec.name;
    } else {
      const conf = T[t] || T.conv;
      c = makeCtx(point, game, Object.assign({ type: t }, conf));
      conf.build(c);
      c.name = point.name || conf.name;
      // 간판
      c.sign(point.name || conf.name, 0, (conf.h || 3.2) - 0.55, c.D / 2 - 0.12, Math.min(6, c.W * 0.5), 0.6, Math.PI, '#0f172a');
    }
    const merged = c.B.finish();
    const it = {
      scene: c.scene, colliders: c.col, points: c.points, name: c.name, pointId: point.id, type: t, isHome: !!c.isHome, homeId: c.homeId, ctx: c,
      spawn: c.spawn ? Object.assign({ y: 0 }, c.spawn) : { x: 0, y: 0, z: c.D / 2 - 1.3, rotY: Math.PI },
      bounds: { x0: -c.W / 2 + 0.3, x1: c.W / 2 - 0.3, z0: -c.D / 2 + 0.3, z1: c.D / 2 - 0.3 },
      groundAt: () => 0,
      refreshPets: c.refreshPets,
      update(dt) { for (const f of c.anim) f(dt); },
      dispose() { for (const m of merged) m.geometry.dispose(); }  // 합쳐 만든 것만 해제 (공용 지오메트리는 유지)
    };
    return it;
  };
})(window.HC);
