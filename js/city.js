// =====================================================================
// 하루 시티 — 한국 도시 월드  HC.buildCity(scene) → World (ARCHITECTURE.md 규약)
//  · 약 1400m x 1400m 도시 (x -700..700, z -700..700) + 남쪽 바다(z > 700) + 서쪽 공항(x < -690)
//  · 강: x = 150 중심, 폭 70m, 북쪽 산에서 남쪽 바다로 흐름 (river.axis = 'z')
//  · 북쪽 = -z, 남쪽(바다) = +z, 동쪽 = +x
// 모든 가게·회사 이름은 가상의 이름입니다.
// =====================================================================
window.HC = window.HC || {};
(function (HC) {
  'use strict';
  const T = THREE, PI = Math.PI, HP = Math.PI / 2;

  // ---------------- 레이아웃 상수 ----------------
  const WY = -1.5;                                   // 물 표면 높이(강·바다)
  const RX0 = 115, RX1 = 185, RC = 150;              // 강 수로(물+둑 경사)
  const RBANK = 8, RBED = -5;                        // 둑 경사 폭, 강바닥
  const COAST = 700;                                 // 방파제(이 남쪽은 바다)
  const BX0 = 250, BX1 = 470, BZ0 = 655;             // 해수욕장 모래사장
  const SEABED = -7;
  const SW = 5;                                      // 인도 폭
  const SLAB = 0.15;                                 // 인도/블록 높이
  const XS = [-680, -560, -440, -320, -200, -80, 60, 240, 360, 480, 600, 700];   // 남북 도로(x 고정)
  const ZS = [-680, -560, -440, -320, -200, -80, 40, 160, 280, 400, 520, 640];   // 동서 도로(z 고정)
  const VW = { '-680': 12, '-560': 12, '-440': 12, '-320': 20, '-200': 12, '-80': 12, '60': 16, '240': 16, '360': 20, '480': 12, '600': 12, '700': 12 };
  const HW = { '-680': 12, '-560': 12, '-440': 12, '-320': 12, '-200': 20, '-80': 12, '40': 12, '160': 12, '280': 20, '400': 12, '520': 12, '640': 16 };
  const VNAME = { '-680': '서부로', '-560': '은행나무길', '-440': '햇살로', '-320': '하루대로', '-200': '시청로', '-80': '강서로', '60': '강변서로', '240': '강변동로', '360': '타워대로', '480': '미래로', '600': '놀이공원로', '700': '동부로' };
  const HNAME = { '-680': '북부로', '-560': '숲길', '-440': '병원로', '-320': '원룸길', '-200': '중앙대로', '-80': '다리길', '40': '공원로', '160': '학교로', '280': '바다대로', '400': '주택로', '520': '해변로', '640': '해안로' };
  const BRIDGES = [-440, -80, 280, 520, 640];
  const BOUNDS = { x0: -1060, x1: 760, z0: -760, z1: 1300 };
  // 여러 칸을 합친 큰 구역 (칸 i = XS[i]..XS[i+1], j = ZS[j]..ZS[j+1])
  const AREAS = [
    { i0: 9, i1: 10, j0: 0, j1: 1, type: 'amuse' },
    { i0: 9, i1: 10, j0: 9, j1: 10, type: 'waterpark' },
    { i0: 4, i1: 5, j0: 0, j1: 1, type: 'aptA' },
    { i0: 7, i1: 8, j0: 0, j1: 1, type: 'aptB' },
    { i0: 7, i1: 7, j0: 4, j1: 5, type: 'mall' }
  ];

  function groundAt(x, z) {
    let g = 0;
    if (z > BZ0 && x > BX0 && x < BX1) g = Math.max(SEABED, -(z - BZ0) * 0.05);
    else if (z > COAST) g = SEABED;
    if (x > RX0 && x < RX1 && z < COAST + 5) {
      const d = Math.min(x - RX0, RX1 - x);
      const p = d < RBANK ? -d * (-RBED) / RBANK : RBED;
      if (p < g) g = p;
    }
    return g;
  }
  function waterAt(x, z) { return groundAt(x, z) < WY - 0.02 ? WY : null; }

  // ---------------- 작은 유틸 ----------------
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function speckle(x, w, h, n, amp, seed, size) {
    const r = HC.rng(seed);
    for (let i = 0; i < n; i++) {
      const v = (r() - 0.5) * amp;
      x.fillStyle = v > 0 ? 'rgba(255,255,255,' + v.toFixed(3) + ')' : 'rgba(0,0,0,' + (-v).toFixed(3) + ')';
      const s = (size || 2) * (0.5 + r());
      x.fillRect(r() * w, r() * h, s, s);
    }
  }
  function tex(key, w, h, draw) { return HC.canvasTex('hc_' + key, w, h, draw, [1, 1]); }
  function stdMat(o) { return new T.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o)); }

  // ---------------- 텍스처 ----------------
  function drawAsphalt(x, w, h, seed) {
    x.fillStyle = '#4a4c50'; x.fillRect(0, 0, w, h);
    speckle(x, w, h, 5000, 0.28, seed || 3, 1.6);
    const r = HC.rng((seed || 3) + 11);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(20,20,24,0.10)'; x.beginPath(); x.ellipse(r() * w, r() * h, 10 + r() * 30, 6 + r() * 20, r() * 3, 0, 7); x.fill(); }
  }
  const TX = { road: {} };
  function makeTextures() {
  TX.asphalt = tex('asph', 256, 256, (x, w, h) => drawAsphalt(x, w, h, 3));
  }
  function roadTex(W) {
    if (TX.road[W]) return TX.road[W];
    return (TX.road[W] = tex('road' + W, 256, 512, (x, w, h) => {
      drawAsphalt(x, w, h, 5 + W);
      const px = (m) => m / W * w, L = 16, py = (m) => m / L * h;
      // 바퀴 자국
      x.fillStyle = 'rgba(15,15,18,0.10)';
      for (const c of [W * 0.25, W * 0.75]) { x.fillRect(px(c - 1.1), 0, px(0.5), h); x.fillRect(px(c + 0.6), 0, px(0.5), h); }
      x.fillStyle = '#e8b923'; // 중앙 황색 복선
      x.fillRect(px(W / 2 - 0.32), 0, px(0.15), h); x.fillRect(px(W / 2 + 0.17), 0, px(0.15), h);
      x.fillStyle = '#ececec'; // 가장자리 실선
      x.fillRect(px(0.45), 0, px(0.15), h); x.fillRect(px(W - 0.6), 0, px(0.15), h);
      const lanes = W >= 20 ? [3.2, 6.4] : W >= 16 ? [3.6] : [];
      for (const o of lanes) for (const s of [-1, 1]) x.fillRect(px(W / 2 + s * o - 0.075), py(3), px(0.15), py(6));
    }));
  }
  function makeTextures2() {
  TX.paver = tex('paver', 256, 256, (x, w, h) => {
    x.fillStyle = '#8a8781'; x.fillRect(0, 0, w, h);
    const r = HC.rng(7), bw = 32, bh = 16;
    for (let row = 0; row < h / bh; row++) for (let c = -1; c < w / bw + 1; c++) {
      const off = (row % 2) * bw / 2, v = (150 + r() * 36) | 0, red = r() < 0.12;
      x.fillStyle = red ? `rgb(${v + 14},${v - 42},${v - 52})` : `rgb(${v},${v - 4},${v - 10})`;
      x.fillRect(c * bw + off + 1, row * bh + 1, bw - 2, bh - 2);
    }
    speckle(x, w, h, 2500, 0.14, 8, 1.4);
  });
  TX.concrete = tex('concrete', 256, 256, (x, w, h) => {
    x.fillStyle = '#b9b7b1'; x.fillRect(0, 0, w, h); speckle(x, w, h, 4000, 0.16, 9, 2);
    x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
  });
  TX.grass = tex('grass', 256, 256, (x, w, h) => {
    x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, w, h);
    const r = HC.rng(12);
    for (let i = 0; i < 2600; i++) { const v = r(); x.fillStyle = v < 0.5 ? 'rgba(60,70,40,0.22)' : 'rgba(255,255,230,0.22)'; x.fillRect(r() * w, r() * h, 1.5, 3 + r() * 4); }
    for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(80,70,40,0.08)'; x.beginPath(); x.arc(r() * w, r() * h, 10 + r() * 25, 0, 7); x.fill(); }
  });
  TX.sand = tex('sand', 256, 256, (x, w, h) => { x.fillStyle = '#dccaa0'; x.fillRect(0, 0, w, h); speckle(x, w, h, 6000, 0.22, 13, 1.5); });
  TX.stone = tex('stone', 256, 256, (x, w, h) => {
    x.fillStyle = '#6f6c66'; x.fillRect(0, 0, w, h);
    const r = HC.rng(14);
    for (let row = 0; row < 8; row++) for (let c = 0; c < 6; c++) { const v = (110 + r() * 50) | 0; x.fillStyle = `rgb(${v},${v - 3},${v - 8})`; x.fillRect(c * 44 + (row % 2) * 22 - 10 + 2, row * 32 + 2, 40, 28); }
    speckle(x, w, h, 2000, 0.2, 15, 2);
  });
  TX.parking = tex('parking', 256, 256, (x, w, h) => {
    drawAsphalt(x, w, h, 21);
    x.fillStyle = '#e6e6e6';
    // 10m x 10m: 위쪽 5m 는 주차칸(2.5m 간격), 아래 5m 통로
    for (let i = 0; i <= 4; i++) x.fillRect(i * 64 - 2, 0, 4, 128);
    x.fillRect(0, 126, w, 3);
  });
  TX.track = tex('track', 256, 256, (x, w, h) => { x.fillStyle = '#b4523e'; x.fillRect(0, 0, w, h); speckle(x, w, h, 3000, 0.2, 16, 1.5); x.fillStyle = '#eeeeee'; for (let i = 0; i < 4; i++) x.fillRect(0, i * 64 + 31, w, 2); });
  TX.dirt = tex('dirt', 256, 256, (x, w, h) => { x.fillStyle = '#b89c74'; x.fillRect(0, 0, w, h); speckle(x, w, h, 5000, 0.2, 17, 2); });
  TX.tile = tex('pooltile', 128, 128, (x, w, h) => { x.fillStyle = '#e9eef0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9c7cc'; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } });
  TX.runway = tex('runway', 256, 512, (x, w, h) => {
    drawAsphalt(x, w, h, 31);
    x.fillStyle = '#efefef';
    x.fillRect(w / 2 - 3, 40, 6, 200);                  // 중앙선 (64m 반복 중 30m)
    x.fillRect(8, 0, 5, h); x.fillRect(w - 13, 0, 5, h); // 가장자리
  });
  TX.water = tex('water', 256, 256, (x, w, h) => {
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, w, h);
    const r = HC.rng(19);
    for (let i = 0; i < 380; i++) { x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.12)'; x.lineWidth = 1 + r() * 1.5; x.beginPath(); const X = r() * w, Y = r() * h, L = 6 + r() * 18; x.moveTo(X, Y); x.quadraticCurveTo(X + L / 2, Y - 2, X + L, Y); x.stroke(); }
  });
  }

  // ---------------- 건물 외벽 텍스처 (창문 4칸 x 4층 한 타일, 밤 불빛 맵 포함) ----------------
  const NIGHT = [];
  function facade(name, c) {
    const W = 256, H = 256, bays = c.bays || 4, fl = c.floors || 4, cw = W / bays, ch = H / fl;
    const r = HC.rng(hashStr(name));
    const lit = []; for (let i = 0; i < bays * fl; i++) lit.push(r() < (c.lit == null ? 0.42 : c.lit) ? 0.75 + r() * 0.25 : 0);
    const draw = (night) => (x) => {
      x.fillStyle = night ? '#000' : c.wall; x.fillRect(0, 0, W, H);
      if (!night && c.brick) { x.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 0; y < H; y += 4) { x.fillRect(0, y, W, 1); for (let xx = ((y / 4) % 2) * 5; xx < W; xx += 10) x.fillRect(xx, y, 1, 4); } }
      if (!night) speckle(x, W, H, 600, 0.08, hashStr(name) + 1, 2);
      for (let f = 0; f < fl; f++) for (let b = 0; b < bays; b++) {
        const X = b * cw, Y = f * ch, L = lit[f * bays + b];
        let wx, wy, ww, wh;
        if (c.curtain) { wx = X + 1.5; wy = Y + 1; ww = cw - 3; wh = ch * 0.8 - 1; }
        else { ww = cw * c.ww; wh = ch * c.wh; wx = X + (cw - ww) / 2; wy = Y + ch * (c.wt == null ? 0.2 : c.wt); }
        if (night) {
          if (L) { const g = x.createLinearGradient(0, wy, 0, wy + wh); const lc = c.litColor || [255, 214, 150]; g.addColorStop(0, `rgba(${lc[0]},${lc[1]},${lc[2]},${L})`); g.addColorStop(1, `rgba(${lc[0] * 0.8 | 0},${lc[1] * 0.75 | 0},${lc[2] * 0.6 | 0},${L})`); x.fillStyle = g; }
          else x.fillStyle = 'rgba(10,14,22,1)';
          x.fillRect(wx, wy, ww, wh);
          continue;
        }
        if (!c.curtain) { x.fillStyle = c.frame || '#eeeeee'; x.fillRect(wx - 2, wy - 2, ww + 4, wh + 4); }
        const g = x.createLinearGradient(wx, wy, wx + ww * 0.3, wy + wh);
        g.addColorStop(0, c.glass[0]); g.addColorStop(1, c.glass[1]);
        x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
        // 반사 줄
        x.fillStyle = 'rgba(255,255,255,0.10)'; x.beginPath(); x.moveTo(wx + ww * 0.15, wy + wh); x.lineTo(wx + ww * 0.45, wy); x.lineTo(wx + ww * 0.6, wy); x.lineTo(wx + ww * 0.3, wy + wh); x.fill();
        // 커튼/블라인드 느낌
        if (r() < 0.35) { x.fillStyle = r() < 0.5 ? 'rgba(240,230,210,0.35)' : 'rgba(30,30,35,0.25)'; x.fillRect(wx, wy, ww * (0.3 + r() * 0.7), wh * (0.3 + r() * 0.6)); }
        x.fillStyle = c.mullion || c.frame || '#dddddd';
        if (c.curtain) { x.fillRect(X, Y, 1.5, ch); x.fillRect(X + cw - 1.5, Y, 1.5, ch); }
        else if (ww > 24) x.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        if (c.balcony) { x.fillStyle = 'rgba(230,236,240,0.45)'; x.fillRect(wx - 2, wy + wh * 0.55, ww + 4, wh * 0.45 + 2); x.fillStyle = c.frame || '#ccc'; x.fillRect(wx - 3, wy + wh * 0.55 - 2, ww + 6, 3); }
        if (c.sill) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(wx - 3, wy + wh + 2, ww + 6, 3); }
      }
      if (!night && c.curtain) { x.fillStyle = c.band || c.wall; for (let f = 0; f < fl; f++) x.fillRect(0, f * ch + ch * 0.8, W, ch * 0.2); x.fillStyle = 'rgba(0,0,0,0.15)'; for (let f = 0; f < fl; f++) x.fillRect(0, f * ch + ch * 0.8, W, 1.5); }
      if (!night && c.bandLine) { x.fillStyle = c.bandLine; for (let f = 0; f < fl; f++) x.fillRect(0, f * ch + ch - 3, W, 3); }
    };
    const map = tex('fa_' + name, W, H, draw(false));
    const emap = tex('fan_' + name, W, H, draw(true));
    const m = stdMat({ map, emissiveMap: emap, emissive: new T.Color(0xffffff), emissiveIntensity: 0, roughness: c.rough == null ? 0.75 : c.rough, metalness: c.metal || 0 });
    NIGHT.push(m);
    return { m, tu: bays * (c.bayW || 3), tv: fl * (c.floorH || 3.3), name };
  }
  function storefront(name, c) {
    const W = 256, H = 128;
    const draw = (night) => (x) => {
      x.fillStyle = night ? '#000' : c.frame; x.fillRect(0, 0, W, H);
      const top = H * 0.24, bot = H * 0.92;
      for (let i = 0; i < 2; i++) {
        const X = i * 128 + 6, Wd = 116;
        if (night) { const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(1, 'rgba(255,215,160,0.85)'); x.fillStyle = g; x.fillRect(X, top, Wd, bot - top); continue; }
        const g = x.createLinearGradient(X, top, X + 40, bot); g.addColorStop(0, '#a9c3d4'); g.addColorStop(1, '#41566a'); x.fillStyle = g; x.fillRect(X, top, Wd, bot - top);
        x.fillStyle = 'rgba(255,250,235,0.25)'; x.fillRect(X + 6, top + 18, Wd - 12, (bot - top) * 0.5); // 가게 안
        x.fillStyle = 'rgba(255,255,255,0.12)'; x.beginPath(); x.moveTo(X + 20, bot); x.lineTo(X + 55, top); x.lineTo(X + 70, top); x.lineTo(X + 35, bot); x.fill();
        x.fillStyle = c.frame; x.fillRect(X + Wd / 2 - 1.5, top, 3, bot - top);
      }
      if (!night) { x.fillStyle = c.band; x.fillRect(0, 0, W, top - 4); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, top - 4, W, 4); }
    };
    const map = tex('sf_' + name, W, H, draw(false));
    const emap = tex('sfn_' + name, W, H, draw(true));
    const m = stdMat({ map, emissiveMap: emap, emissive: new T.Color(0xffffff), emissiveIntensity: 0, roughness: 0.5 });
    NIGHT.push(m);
    return { m, tu: 8, tv: 4.5, name };
  }
  // 필로티(1층 주차장) 텍스처
  function pilotis() {
    const map = tex('pilotis', 256, 128, (x, w, h) => {
      x.fillStyle = '#2c2d30'; x.fillRect(0, 0, w, h);
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(80,80,80,0.2)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c9c4ba'; x.fillRect(0, 0, w, 14); x.fillRect(0, 0, 14, h); x.fillRect(w / 2 - 7, 0, 14, h);
      x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(30, 18, 30, 3); x.fillRect(158, 18, 30, 3);
    });
    const m = stdMat({ map, roughness: 0.9 });
    return { m, tu: 8, tv: 3, name: 'pilotis' };
  }

  // ---------------- 지오메트리 도우미 ----------------
  // 실제 크기 상자 + 면마다 월드 크기 기준 UV (tu, tv = 텍스처 한 장이 덮는 m)
  function uvBox(w, h, d, tu, tv, vOff) {
    const g = new T.BoxGeometry(w, h, d);
    const uv = g.attributes.uv; tv = tv || tu; vOff = vOff || 0;
    for (let f = 0; f < 6; f++) {
      let su, sv, off = vOff;
      if (f < 2) { su = d / tu; sv = h / tv; }
      else if (f < 4) { su = w / tu; sv = d / tu; off = 0; }
      else { su = w / tu; sv = h / tv; }
      for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv + off); }
    }
    return g;
  }
  // 수평 사각형(로컬 x=폭, z=길이), uv 0..su, 0..sv
  const _quadCache = new Map();
  function quadGeo(su, sv) {
    const k = su.toFixed(3) + ',' + sv.toFixed(3);
    let g = _quadCache.get(k); if (g) return g;
    g = new T.PlaneGeometry(1, 1); g.rotateX(-HP);
    const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    _quadCache.set(k, g); return g;
  }
  // 기울어진 사각형: 네 꼭짓점 직접 (p0..p3 = [x,y,z], 순서: 좌상,우상,좌하,우하), uv 크기
  function quad4(p0, p1, p2, p3, su, sv) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([].concat(p0, p1, p2, p3), 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, sv, su, sv, 0, 0, su, 0], 2));
    g.setIndex([0, 2, 1, 2, 3, 1]); g.computeVertexNormals(); return g;
  }
  // 박공 지붕(단위): 폭 x 1, 높이 1, 깊이 z 1, 용마루는 z 방향
  const prismGeo = (() => {
    const p = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5];
    const tri = (a, b, c) => [p[a * 3], p[a * 3 + 1], p[a * 3 + 2], p[b * 3], p[b * 3 + 1], p[b * 3 + 2], p[c * 3], p[c * 3 + 1], p[c * 3 + 2]];
    const pos = [].concat(tri(0, 1, 2), tri(3, 4, 5), tri(1, 3, 5), tri(1, 5, 2), tri(4, 0, 2), tri(4, 2, 5));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    g.computeVertexNormals(); return g;
  })();
  // 둘레·높이 기준 UV 원기둥 (외벽 텍스처용)
  function cylUV(r0, r1, h, seg, tu, tv) {
    const g = new T.CylinderGeometry(r0, r1, h, seg);
    const uv = g.attributes.uv, su = 2 * Math.PI * Math.max(r0, r1) / tu, sv = h / tv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    return g;
  }
  // 여러 부품을 하나의 지오메트리로
  const _e = new T.Euler(), _q = new T.Quaternion(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  function mat4(x, y, z, ry, sx, sy, sz, rx, rz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
    return new T.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  }
  function mergeParts(parts) { return HC.mergeGeos(parts.map((p) => ({ geo: p[0], m: mat4(p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], p[9]) }))); }

  // ---------------- 간판 아틀라스(간판 여러 개를 큰 캔버스 몇 장에 모아 드로콜 절약) ----------------
  const ACW = 400, ACH = 100, APW = 2048, APH = 2048, ACOLS = 5, AROWS = 20;
  function makeAtlas(nightList) {
    const pages = [], cache = new Map();
    function page() {
      const c = document.createElement('canvas'); c.width = APW; c.height = APH;
      const t = new T.CanvasTexture(c); t.anisotropy = 4;
      const m = stdMat({ map: t, emissiveMap: t, emissive: new T.Color(0xffffff), emissiveIntensity: 0, roughness: 0.6 });
      nightList.push(m);
      const pg = { c, x: c.getContext('2d'), t, m, n: 0 }; pages.push(pg); return pg;
    }
    function cell(text, st) {
      st = st || {};
      const key = text + '|' + (st.bg || '') + '|' + (st.fg || '') + '|' + (st.border || '') + '|' + (st.icon || '');
      if (cache.has(key)) return cache.get(key);
      let pg = pages[pages.length - 1];
      if (!pg || pg.n >= ACOLS * AROWS) pg = page();
      const i = pg.n++, X = (i % ACOLS) * ACW, Y = Math.floor(i / ACOLS) * ACH, x = pg.x;
      x.save(); x.beginPath(); x.rect(X, Y, ACW, ACH); x.clip();
      x.fillStyle = st.bg || '#1f2937'; x.fillRect(X, Y, ACW, ACH);
      if (st.grad) { const g = x.createLinearGradient(0, Y, 0, Y + ACH); g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.18)'); x.fillStyle = g; x.fillRect(X, Y, ACW, ACH); }
      if (st.border) { x.strokeStyle = st.border; x.lineWidth = 7; x.strokeRect(X + 6, Y + 6, ACW - 12, ACH - 12); }
      let tx = X + ACW / 2, avail = ACW * 0.86;
      if (st.icon) { // 왼쪽 원형 아이콘
        x.fillStyle = st.iconBg || st.fg || '#fff'; x.beginPath(); x.arc(X + 50, Y + ACH / 2, 32, 0, 7); x.fill();
        x.fillStyle = st.iconFg || st.bg || '#000'; x.font = '900 40px "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(st.icon, X + 50, Y + ACH / 2 + 2);
        tx = X + 50 + (ACW - 50) / 2 + 12; avail = ACW - 120;
      }
      x.fillStyle = st.fg || '#ffffff';
      const lines = String(text).split('\n');
      let fs = Math.floor((st.size || 0.62) * ACH / lines.length);
      const font = (s) => `${st.weight || 800} ${s}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
      x.font = font(fs);
      let mw = 0; for (const l of lines) mw = Math.max(mw, x.measureText(l).width);
      if (mw > avail) { fs = Math.floor(fs * avail / mw); x.font = font(fs); }
      x.textAlign = 'center'; x.textBaseline = 'middle';
      lines.forEach((l, k) => x.fillText(l, tx, Y + ACH / 2 + 3 + (k - (lines.length - 1) / 2) * fs * 1.1));
      x.restore();
      const u0 = (X + 3) / APW, u1 = (X + ACW - 3) / APW, v1 = 1 - (Y + 3) / APH, v0 = 1 - (Y + ACH - 3) / APH;
      const geo = new T.PlaneGeometry(1, 1); const uv = geo.attributes.uv;
      uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
      const out = { mat: pg.m, geo, aspect: ACW / ACH };
      cache.set(key, out); return out;
    }
    return { cell, pages, done() { for (const p of pages) p.t.needsUpdate = true; } };
  }

  // ---------------- 인스턴싱(가로수·가로등·벤치·소화전 등), 구역별로 나눠 컬링 ----------------
  class Inst {
    constructor(geo, mat, o) { this.geo = geo; this.mat = mat; this.o = o || {}; this.ch = new Map(); this.n = 0; }
    add(x, y, z, ry, sx, sy, sz, col) {
      const k = Math.floor(x / 900) + ',' + Math.floor(z / 900);
      let a = this.ch.get(k); if (!a) { a = []; this.ch.set(k, a); }
      a.push({ m: mat4(x, y, z, ry, sx, sy == null ? sx : sy, sz == null ? sx : sz), c: col });
      this.n++;
    }
    finish(parent) {
      const out = [], tmp = new T.Vector3();
      for (const a of this.ch.values()) {
        const g = this.geo.clone();
        const im = new T.InstancedMesh(g, this.mat, a.length);
        const bb = new T.Box3();
        a.forEach((it, i) => {
          im.setMatrixAt(i, it.m); tmp.setFromMatrixPosition(it.m); bb.expandByPoint(tmp);
          if (this.o.color) im.setColorAt(i, _c.set(it.c == null ? 0xffffff : it.c));
        });
        bb.expandByScalar(this.o.pad || 12);
        g.boundingBox = bb; g.boundingSphere = bb.getBoundingSphere(new T.Sphere());
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = !!this.o.shadow; im.receiveShadow = true;
        im.matrixAutoUpdate = false; im.updateMatrix();
        parent.add(im); out.push(im);
      }
      return out;
    }
  }

  // =====================================================================
  //  도시 만들기
  // =====================================================================
  HC.buildCity = function (scene) {
    const tStart = performance.now();
    makeTextures(); makeTextures2();
    NIGHT.length = 0;
    const group = new T.Group(); group.name = 'city'; scene.add(group);
    const C = new HC.Colliders(8);
    const B = new HC.Builder(group, { chunk: 900, colliders: C });   // 큰 정적 물체
    const D = new HC.Builder(group, { chunk: 5000, colliders: C });  // 작은 디테일(간판·도색·소품)
    const snow = new T.Group(); snow.name = 'snow'; snow.visible = false; group.add(snow);
    const S = new HC.Builder(snow, { chunk: 5000 });
    const R = HC.rng(20261219);
    const rr = (a, b) => a + (b - a) * R();
    const ri = (a, b) => Math.floor(rr(a, b + 1));
    const pick = (arr) => arr[Math.floor(R() * arr.length)];
    const points = [], roads = [], walks = [], lamps = [], night = NIGHT, anim = [];
    const seasonal = { leaf: [], blossom: [], grass: [], snow, water: [], ice: [] };
    const atlas = makeAtlas(night);
    const NOSH = { shadow: false };

    // ---------------- 재질 ----------------
    const off = (m, f) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f; return m; };
    const M = {
      asph: stdMat({ map: TX.asphalt, roughness: 0.95 }),
      paver: stdMat({ map: TX.paver, roughness: 0.92 }),
      curb: HC.mat(0xcfccc4, { rough: 0.8 }),
      concrete: stdMat({ map: TX.concrete }),
      plaza: stdMat({ map: TX.concrete, color: 0xe6e0d6 }),
      roofGrey: stdMat({ map: TX.concrete, color: 0x9c9c98 }),
      roofGreen: stdMat({ map: TX.concrete, color: 0x86b593 }),
      roofDetail: HC.mat(0xc4c6c8, { rough: 0.6, metal: 0.3 }),
      tank: HC.mat(0x4f8fbf, { rough: 0.5 }),
      paint: off(stdMat({ color: 0xf2f2f2, roughness: 0.7 }), -2),
      paintY: off(stdMat({ color: 0xe8b923, roughness: 0.7 }), -2),
      land: off(stdMat({ map: TX.grass, color: 0x7da65c }), 6),
      grass: stdMat({ map: TX.grass, color: 0x7da65c }),
      sand: off(stdMat({ map: TX.sand }), 3),
      stone: stdMat({ map: TX.stone }),
      mud: stdMat({ color: 0x5b5446, roughness: 1 }),
      parking: off(stdMat({ map: TX.parking, roughness: 0.95 }), -1),
      track: stdMat({ map: TX.track }),
      dirt: stdMat({ map: TX.dirt }),
      tile: stdMat({ map: TX.tile, roughness: 0.4 }),
      runway: stdMat({ map: TX.runway, roughness: 0.95 }),
      bikePath: off(stdMat({ map: TX.asphalt, color: 0xc98a7a }), -1),
      walkPath: off(stdMat({ map: TX.paver, color: 0xe4ddd0 }), -1),
      riverWater: stdMat({ map: TX.water, color: 0x3d7c8c, roughness: 0.12, metalness: 0.25 }),
      seaWater: stdMat({ map: TX.water, color: 0x2f6f8e, roughness: 0.12, metalness: 0.25 }),
      poolWater: stdMat({ map: TX.water, color: 0x48c6d8, roughness: 0.1, metalness: 0.1, emissive: new T.Color(0x0a3a44), emissiveIntensity: 0.4 }),
      ice: stdMat({ color: 0xdcecf4, roughness: 0.25, metalness: 0.05 }),
      snow: HC.mat(0xf6f8fa, { rough: 0.9 }),
      snowGround: off(stdMat({ color: 0xf3f6f9, roughness: 0.95 }), 3),
      glassDark: HC.mat(0x26323d, { rough: 0.15, metal: 0.6 }),
      glass: stdMat({ color: 0x9cc4d8, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.45, depthWrite: false }),
      metal: HC.mat(0x8d949b, { rough: 0.35, metal: 0.7 }),
      darkMetal: HC.mat(0x33373c, { rough: 0.5, metal: 0.5 }),
      white: HC.mat(0xf1f1ee), offwhite: HC.mat(0xe2ddd2),
      red: HC.mat(0xc8332b), blue: HC.mat(0x2a62b8), yellow: HC.mat(0xf2c230), green: HC.mat(0x2e8b57), orange: HC.mat(0xf07a2a),
      pink: HC.mat(0xf06aa8), purple: HC.mat(0x7a4bc4), teal: HC.mat(0x1fa3a3),
      wood: HC.mat(0x8a5a35), woodLight: HC.mat(0xb98a5a), trunk: HC.mat(0x5d4532),
      signBoard: HC.mat(0x2a2d31, { rough: 0.5, metal: 0.3 }),
      hedge: HC.matU(0x3f7a3a),
      rail: HC.mat(0x6d747b, { rough: 0.4, metal: 0.6 }),
      fence: HC.mat(0x3d5a4a, { rough: 0.6, metal: 0.3 }),
      tire: HC.mat(0x1b1b1d),
      lampHead: stdMat({ color: 0xfff3d6, emissive: new T.Color(0xffe2a8), emissiveIntensity: 0, roughness: 0.3 }),
      sigRed: stdMat({ color: 0x5a1a1a, emissive: new T.Color(0xff2a1a), emissiveIntensity: 0.6 }),
      sigGreen: stdMat({ color: 0x163a1e, emissive: new T.Color(0x22ff77), emissiveIntensity: 0.6 }),
      sigOff: stdMat({ color: 0x1c1f24, roughness: 0.4 }),
      redLight: stdMat({ color: 0xff3020, emissive: new T.Color(0xff2010), emissiveIntensity: 0 }),
      vend: stdMat({ color: 0xffffff, emissive: new T.Color(0xffffff), emissiveIntensity: 0, roughness: 0.4 })
    };
    night.push(M.lampHead, M.redLight, M.vend);
    seasonal.grass.push(M.land, M.grass);
    seasonal.water.push(); // 아래에서 강 물 메시 추가
    const roadMats = {};
    const roadMat = (w) => roadMats[w] || (roadMats[w] = stdMat({ map: roadTex(w), roughness: 0.95 }));
    // 외벽
    const FA = {
      glassBlue: facade('glassBlue', { curtain: true, wall: '#9fb3c4', band: '#8ea4b6', glass: ['#b8d3e8', '#46698a'], mullion: '#cfd8df', floorH: 4, lit: 0.55, litColor: [225, 236, 255], rough: 0.25, metal: 0.35 }),
      glassTeal: facade('glassTeal', { curtain: true, wall: '#a7c9c4', band: '#94b9b3', glass: ['#a9dcd4', '#2d6763'], mullion: '#e2ecea', floorH: 4, lit: 0.5, litColor: [225, 245, 240], rough: 0.25, metal: 0.35 }),
      glassDark: facade('glassDark', { curtain: true, wall: '#56616c', band: '#4a545e', glass: ['#7f8fa0', '#1c2631'], mullion: '#9aa5b0', floorH: 4, lit: 0.5, litColor: [230, 235, 250], rough: 0.2, metal: 0.45 }),
      office: facade('office', { wall: '#d9d6cf', ww: 0.92, wh: 0.52, wt: 0.24, glass: ['#97b3c9', '#3c536a'], frame: '#8e959c', floorH: 3.8, lit: 0.5, litColor: [235, 240, 255] }),
      officeWarm: facade('officeWarm', { wall: '#cbb79a', ww: 0.58, wh: 0.6, glass: ['#8fa6b8', '#33475a'], frame: '#efe8dc', floorH: 3.6, sill: true }),
      brick: facade('brick', { wall: '#99573f', brick: true, ww: 0.52, wh: 0.55, glass: ['#9ab0c0', '#38495a'], frame: '#efefef', floorH: 3.4, sill: true }),
      apt: facade('apt', { wall: '#efebe2', ww: 0.86, wh: 0.62, wt: 0.18, glass: ['#a9c0cf', '#4b6478'], frame: '#c9c4ba', floorH: 2.9, bayW: 3.5, balcony: true, bandLine: '#dcd6ca', lit: 0.5 }),
      apt2: facade('apt2', { wall: '#f3efe8', ww: 0.8, wh: 0.6, wt: 0.2, glass: ['#b4c8d4', '#556c7d'], frame: '#9fb7c6', floorH: 2.9, bayW: 3.5, balcony: true, bandLine: '#c7d6df', lit: 0.45 }),
      villaBeige: facade('villaBeige', { wall: '#d9c6a6', ww: 0.46, wh: 0.46, glass: ['#a7bccb', '#46596a'], frame: '#f2efe8', floorH: 2.9, sill: true, lit: 0.5 }),
      villaWhite: facade('villaWhite', { wall: '#e9e7e1', ww: 0.5, wh: 0.48, glass: ['#9fb6c6', '#405466'], frame: '#8c8f93', floorH: 2.9, lit: 0.5 }),
      villaBrick: facade('villaBrick', { wall: '#a9694f', brick: true, ww: 0.46, wh: 0.46, glass: ['#a5b9c7', '#3f5163'], frame: '#f0ede6', floorH: 2.9, sill: true, lit: 0.5 }),
      villaGrey: facade('villaGrey', { wall: '#b8bcc0', ww: 0.5, wh: 0.46, glass: ['#a1b8c9', '#435668'], frame: '#f5f5f5', floorH: 2.9, lit: 0.45 }),
      house: facade('house', { wall: '#f1ebdf', bays: 2, floors: 2, ww: 0.55, wh: 0.5, glass: ['#a9bfcf', '#4a5d6f'], frame: '#7b5a3c', floorH: 3, sill: true, lit: 0.6 }),
      hospital: facade('hospital', { wall: '#f4f5f6', ww: 0.8, wh: 0.5, glass: ['#a8cde0', '#4a7a96'], frame: '#c9d4db', floorH: 3.8, lit: 0.7, litColor: [235, 245, 255], bandLine: '#4a8fc0' }),
      school: facade('school', { wall: '#efe3cf', ww: 0.78, wh: 0.55, glass: ['#a8c2d3', '#4b6476'], frame: '#7a8b98', floorH: 3.6, bandLine: '#c56a4a', lit: 0.2 })
    };
    const SF = {
      dark: storefront('dark', { frame: '#33383e', band: '#3f454c' }),
      light: storefront('light', { frame: '#d9d6cf', band: '#c9c5bd' }),
      wood: storefront('wood', { frame: '#6b4a32', band: '#7a5639' })
    };
    const PIL = pilotis();
    const VILLA_FA = [FA.villaBeige, FA.villaWhite, FA.villaBrick, FA.villaGrey];
    const COMM_FA = [FA.brick, FA.officeWarm, FA.office, FA.villaBeige, FA.glassTeal, FA.villaGrey, FA.villaWhite];
    const TOWER_FA = [FA.glassBlue, FA.glassTeal, FA.glassDark, FA.office, FA.glassBlue];

    // ---------------- 인스턴스 소품 ----------------
    const trunkGeo = new T.CylinderGeometry(0.13, 0.2, 1, 6); trunkGeo.translate(0, 0.5, 0);
    const crownGeo = new T.IcosahedronGeometry(1, 1);
    const pineGeo = new T.ConeGeometry(1, 1, 7); pineGeo.translate(0, 0.5, 0);
    const leafMat = HC.matU(0x4f8f3c, { rough: 0.9 });
    const cherryLeafMat = HC.matU(0x5f9a45, { rough: 0.9 });
    const blossomMat = HC.matU(0xf6bfd0, { rough: 0.9 });
    const pineMat = HC.mat(0x2f5e3a, { rough: 0.9 });
    seasonal.leaf.push(leafMat, cherryLeafMat);
    const I = {
      trunk: new Inst(trunkGeo, M.trunk, { shadow: true }),
      crown: new Inst(crownGeo, leafMat, { shadow: true, color: true }),
      cherry: new Inst(crownGeo, cherryLeafMat, { shadow: true, color: true }),
      blossom: new Inst(crownGeo, blossomMat, { shadow: false, color: true }),
      pine: new Inst(pineGeo, pineMat, { shadow: true, color: true }),
      lampPole: new Inst(mergeParts([[new T.CylinderGeometry(0.09, 0.13, 8, 8), 0, 4, 0], [new T.BoxGeometry(0.08, 0.08, 1.9), 0, 7.85, 0.9], [new T.CylinderGeometry(0.2, 0.22, 0.5, 8), 0, 0.25, 0]]), M.darkMetal, { shadow: true }),
      lampHead: new Inst(mergeParts([[new T.BoxGeometry(0.36, 0.14, 0.75), 0, 7.74, 1.75]]), M.lampHead, {}),
      parkLamp: new Inst(mergeParts([[new T.CylinderGeometry(0.06, 0.08, 3.6, 6), 0, 1.8, 0], [new T.SphereGeometry(0.25, 10, 8), 0, 3.75, 0]]), M.darkMetal, {}),
      parkLampHead: new Inst(new T.SphereGeometry(0.24, 10, 8), M.lampHead, {}),
      bench: new Inst(mergeParts([[HC.geo.box, 0, 0.45, 0, 0, 1.8, 0.07, 0.45], [HC.geo.box, 0, 0.75, -0.23, 0, 1.8, 0.45, 0.06], [HC.geo.box, -0.75, 0.22, 0, 0, 0.08, 0.44, 0.42], [HC.geo.box, 0.75, 0.22, 0, 0, 0.08, 0.44, 0.42]]), M.wood, { shadow: true }),
      hydrant: new Inst(mergeParts([[new T.CylinderGeometry(0.16, 0.18, 0.7, 8), 0, 0.35, 0], [new T.SphereGeometry(0.17, 8, 6), 0, 0.72, 0], [new T.CylinderGeometry(0.07, 0.07, 0.42, 6), 0, 0.5, 0, 0, 1, 1, 1, 0, HP]]), M.red, {}),
      bin: new Inst(mergeParts([[new T.CylinderGeometry(0.28, 0.25, 0.9, 8), 0, 0.45, 0]]), HC.mat(0x5b6f63), {}),
      bollard: new Inst(new T.CylinderGeometry(0.1, 0.1, 0.9, 6).translate(0, 0.45, 0), HC.mat(0x8b9096), {})
    };
    // 나무 하나: kind 'street'|'cherry'|'park'|'pine'
    function tree(x, z, kind, y, s) {
      y = y == null ? SLAB : y; s = s || 1;
      if (kind === 'pine') {
        const h = rr(7, 11) * s;
        I.trunk.add(x, y, z, 0, 1.4 * s, 1.6, 1.4 * s);
        I.pine.add(x, y + 1.3, z, R() * 6, 2.3 * s, h, 2.3 * s, new T.Color().setHSL(0.33, 0.35, rr(0.75, 1)).getHex());
        C.add(x - 0.25, x + 0.25, y, y + 3, z - 0.25, z + 0.25);
        return;
      }
      const th = (kind === 'cherry' ? rr(2.0, 2.6) : rr(2.6, 3.4)) * s;
      I.trunk.add(x, y, z, R() * 6, 1.1 * s, th + 1.2 * s, 1.1 * s);
      const cr = (kind === 'cherry' ? rr(2.4, 3.0) : kind === 'park' ? rr(2.6, 3.6) : rr(2.0, 2.5)) * s;
      const ch = cr * (kind === 'cherry' ? 0.8 : rr(1.1, 1.35));
      const col = new T.Color().setHSL(0.0, 0, rr(0.82, 1.08)).getHex();
      if (kind === 'cherry') {
        I.cherry.add(x, y + th + ch * 0.75, z, R() * 6, cr, ch, cr, col);
        I.blossom.add(x, y + th + ch * 0.75, z, R() * 6, cr * 1.08, ch * 1.08, cr * 1.08, new T.Color().setHSL(0.0, 0, rr(0.9, 1.05)).getHex());
      } else I.crown.add(x, y + th + ch * 0.8, z, R() * 6, cr, ch, cr, col);
      C.add(x - 0.22, x + 0.22, y, y + 2.5, z - 0.22, z + 0.22);
    }
    function lamp(x, z, rot, y) {
      y = y == null ? SLAB : y;
      I.lampPole.add(x, y, z, rot, 1); I.lampHead.add(x, y, z, rot, 1);
      lamps.push({ x: x + Math.sin(rot) * 1.75, y: y + 7.6, z: z + Math.cos(rot) * 1.75 });
      C.add(x - 0.15, x + 0.15, y, y + 8, z - 0.15, z + 0.15);
    }
    function parkLamp(x, z, y) {
      y = y == null ? SLAB : y;
      I.parkLamp.add(x, y, z, 0, 1); I.parkLampHead.add(x, y + 3.75, z, 0, 1);
      lamps.push({ x, y: y + 3.75, z });
      C.add(x - 0.1, x + 0.1, y, y + 3.5, z - 0.1, z + 0.1);
    }
    let benchN = 0;
    function bench(x, z, rot, y, asPoint) {
      y = y == null ? SLAB : y;
      I.bench.add(x, y, z, rot, 1);
      if (asPoint !== false && (asPoint || benchN++ % 2 === 0)) P('bench', '벤치', x + Math.sin(rot) * 0.3, y, z + Math.cos(rot) * 0.3, rot, {}, 1.4);
    }

    // ---------------- 포인트 ----------------
    let pid = 0;
    function P(kind, name, x, y, z, rotY, data, r, id) {
      const p = { kind, id: id || (kind + '_' + (++pid)), name, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: r || 2, rotY: rotY || 0, data: data || {} };
      points.push(p); return p;
    }
    const DOORS = [];
    const rideCurves = {}; // 놀이기구 탑승 카메라용 경로
    function door(type, biz, name, fx, fz, rot, extra, y) {
      y = y == null ? SLAB : y;
      const ox = Math.sin(rot), oz = Math.cos(rot);
      D.add(HC.geo.box, M.glassDark, fx + ox * 0.05, y + 1.35, fz + oz * 0.05, rot, 2.2, 2.7, 0.14);
      D.add(HC.geo.box, M.metal, fx + ox * 0.03, y + 1.4, fz + oz * 0.03, rot, 2.6, 2.9, 0.1);
      const p = P('door', name, fx + ox * 1.3, y, fz + oz * 1.3, rot, Object.assign({ type, biz }, extra || {}), 2, biz);
      DOORS.push(p); return p;
    }
    // 간판: (fx,fz) 벽면 위 한 점, rot = 바깥 방향
    function sign(text, st, fx, y, fz, rot, w, o) {
      o = o || {};
      const c = atlas.cell(text, st), h = o.h || w / c.aspect;
      const ox = Math.sin(rot), oz = Math.cos(rot), d = o.off == null ? 0.2 : o.off;
      D.add(c.geo, c.mat, fx + ox * d, y, fz + oz * d, rot, w, h, 1, NOSH);
      if (o.board !== false) D.add(HC.geo.box, M.signBoard, fx + ox * (d - 0.1), y, fz + oz * (d - 0.1), rot, w + 0.16, h + 0.16, 0.16, NOSH);
      if (o.back) D.add(c.geo, c.mat, fx + ox * (d - 0.2), y, fz + oz * (d - 0.2), rot + PI, w, h, 1, NOSH);
    }
    const nearPts = (x, z, r, kinds) => points.some((p) => (!kinds || kinds.includes(p.kind)) && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r);
    const clearSpots = []; // 나무·가로등 피할 곳 (문 앞, 정류장 등)
    const isClear = (x, z, r) => !clearSpots.some((c) => Math.abs(c[0] - x) < r + c[2] && Math.abs(c[1] - z) < r + c[2]);

    // =====================================================================
    //  도로망
    // =====================================================================
    const nodes = new Map(), edges = [];
    const nd = (x, z) => { const k = x + ',' + z; let n = nodes.get(k); if (!n) { n = { x, z, e: [], vw: 0, hw: 0 }; nodes.set(k, n); } return n; };
    function inArea(kind, k, s) { // 큰 구역 안의 내부 도로인지
      for (const a of AREAS) {
        if (kind === 'v' && k > a.i0 && k <= a.i1 && s >= a.j0 && s <= a.j1) return true;
        if (kind === 'h' && k > a.j0 && k <= a.j1 && s >= a.i0 && s <= a.i1) return true;
      }
      return false;
    }
    function addEdge(x0, z0, x1, z1, w, extra) {
      const a = nd(x0, z0), b = nd(x1, z1), v = x0 === x1;
      const e = Object.assign({ a, b, w, v }, extra || {});
      a.e.push(e); b.e.push(e);
      if (v) { a.vw = Math.max(a.vw, w); b.vw = Math.max(b.vw, w); } else { a.hw = Math.max(a.hw, w); b.hw = Math.max(b.hw, w); }
      edges.push(e); return e;
    }
    for (let k = 0; k < XS.length; k++) for (let s = 0; s < ZS.length - 1; s++) if (!inArea('v', k, s)) addEdge(XS[k], ZS[s], XS[k], ZS[s + 1], VW[XS[k]], { name: VNAME[XS[k]] });
    for (let k = 0; k < ZS.length; k++) for (let s = 0; s < XS.length - 1; s++) {
      if (inArea('h', k, s)) continue;
      const bridge = s === 6;
      if (bridge && !BRIDGES.includes(ZS[k])) continue;
      addEdge(XS[s], ZS[k], XS[s + 1], ZS[k], HW[ZS[k]], { name: HNAME[ZS[k]], bridge });
    }
    addEdge(-770, -80, -680, -80, 12, { name: '공항로' });   // 공항 진입로
    for (const n of nodes.values()) n.deg = n.e.length;

    // 차도 면
    for (const e of edges) {
      const a = e.a, b = e.b;
      if (e.v) {
        const z0 = a.z + a.hw / 2, z1 = b.z - b.hw / 2, L = z1 - z0;
        B.add(quadGeo(1, L / 16), roadMat(e.w), a.x, 0.03, (z0 + z1) / 2, 0, e.w, 1, L, NOSH);
      } else {
        const x0 = a.x + a.vw / 2, x1 = b.x - (b.deg ? b.vw / 2 : 0), L = x1 - x0;
        B.add(quadGeo(1, L / 16), roadMat(e.w), (x0 + x1) / 2, 0.03, a.z, HP, e.w, 1, L, NOSH);
      }
      roads.push({ x0: a.x, z0: a.z, x1: b.x, z1: b.z, w: e.w });
    }
    // 교차로 + 횡단보도 + 정지선 + 신호등
    const sigPole = mergeParts([[new T.CylinderGeometry(0.12, 0.15, 6.2, 8), 0, 3.1, 0]]);
    // 신호등 불빛: 세로 도로(V) / 가로 도로(H) 별로 빨강·노랑·초록 위치를 모아 두었다가 InstancedMesh 로 켜고 끔
    const sigLamps = { V: { r: [], y: [], g: [] }, H: { r: [], y: [], g: [] } };
    const sigNodes = new Map();
    for (const n of nodes.values()) {
      if (n.vw > 0 && n.hw > 0) B.add(quadGeo(n.vw / 8, n.hw / 8), M.asph, n.x, 0.03, n.z, 0, n.vw, 1, n.hw, NOSH);
      if (n.deg < 3) continue;
      sigNodes.set(Math.round(n.x) + ',' + Math.round(n.z), { x: n.x, z: n.z, hw: n.hw, vw: n.vw });
      for (const e of n.e) {
        const o = e.a === n ? e.b : e.a;
        const dx = Math.sign(o.x - n.x), dz = Math.sign(o.z - n.z);
        const half = (e.v ? n.hw : n.vw) / 2;
        if (!half) continue;
        const c0 = half + 2.8, px = -dz, pz = dx, w = e.w;
        const cx = n.x + dx * c0, cz = n.z + dz * c0, rot = e.v ? 0 : HP;
        const ns = Math.floor((w - 1.2) / 1.0);
        for (let k = 0; k < ns; k++) { const t = (k - (ns - 1) / 2) * 1.0; D.add(quadGeo(1, 1), M.paint, cx + px * t, 0.04, cz + pz * t, rot, 0.5, 1, 3.6, NOSH); }
        // 정지선 (우측통행: 다가오는 차의 오른쪽 = (dz,-dx))
        const sx = dz, sz = -dx, sd = c0 + 2.6;
        D.add(quadGeo(1, 1), M.paint, n.x + dx * sd + sx * w / 4, 0.04, n.z + dz * sd + sz * w / 4, rot, w / 2 - 0.6, 1, 0.45, NOSH);
        walks.push({ x0: cx + px * (w / 2 + 2.5), z0: cz + pz * (w / 2 + 2.5), x1: cx - px * (w / 2 + 2.5), z1: cz - pz * (w / 2 + 2.5), cross: e.v ? 'V' : 'H' }); // 횡단보도: 이 도로 차들이 빨간불일 때만 건넘
        // 신호등: 다가오는 차 오른쪽 모퉁이, 팔이 차도 위로
        const bx = n.x + dx * (half + 1.0) + sx * (w / 2 + 0.8), bz = n.z + dz * (half + 1.0) + sz * (w / 2 + 0.8);
        if (e.bridge && Math.abs(bx - RC) < 80) continue;
        const armRot = Math.atan2(-sx, -sz); // 팔 방향 = 차도 쪽(-s)
        D.add(sigPole, M.darkMetal, bx, SLAB, bz, 0, 1, 1, 1);
        const armL = Math.min(w / 2 + 0.5, 6.5);
        D.add(HC.geo.box, M.darkMetal, bx - sx * armL / 2, SLAB + 5.9, bz - sz * armL / 2, armRot, 0.12, 0.12, armL);
        const hx = bx - sx * (armL - 0.6), hz = bz - sz * (armL - 0.6), faceRot = Math.atan2(dx, dz);
        D.add(HC.geo.box, M.signBoard, hx, SLAB + 5.55, hz, faceRot, 1.25, 0.42, 0.3);
        const LG = sigLamps[e.v ? 'V' : 'H'];
        [['r', -0.4], ['y', 0], ['g', 0.4]].forEach(([k, o]) => {
          const lx = hx + dx * 0.16 + sx * o, lz = hz + dz * 0.16 + sz * o;
          D.add(HC.geo.sphere, M.sigOff, lx, SLAB + 5.55, lz, 0, 0.26, 0.26, 0.12);
          LG[k].push([lx + dx * 0.02, SLAB + 5.55, lz + dz * 0.02]);
        });
        // 도로 이름 표지판 (교차하는 길 이름)
        const cross = n.e.find((f) => f.v !== e.v);
        if (cross) sign(cross.name, { bg: '#1f6f4a', fg: '#ffffff', border: '#ffffff' }, bx - sx * 1.6, SLAB + 6.4, bz - sz * 1.6, faceRot, 2.6, { off: 0.0, back: true });
        C.add(bx - 0.18, bx + 0.18, 0, 6, bz - 0.18, bz + 0.18);
        clearSpots.push([bx, bz, 1.5]);
      }
    }

    // =====================================================================
    //  블록(도로로 둘러싸인 땅) 계획
    // =====================================================================
    const PLAN = {};
    for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) {
      if (i === 6) continue;
      let t;
      if (i <= 2) t = j >= 9 ? 'house' : 'villa';
      else if (i <= 5) t = 'commercial';
      else if (i === 10) t = 'mixed';
      else t = (j >= 2 && j <= 6) ? 'cbd' : (j >= 9 ? 'beach' : 'mixed');
      PLAN[i + ',' + j] = t;
    }
    Object.assign(PLAN, {
      '3,0': 'park', '3,1': 'hospital', '1,7': 'school', '2,6': 'library', '3,5': 'civic', '3,6': 'park', '4,5': 'mart',
      '0,0': 'military', '1,0': 'prison', '3,8': 'motors', '2,7': 'fire', '0,6': 'adopt', '8,5': 'observatory', '7,3': 'cinema', '3,9': 'park', '8,6': 'casino', '5,8': 'park'
    });
    const COMPANY = {
      // [회사 id(data.js companies), 이름, 외관, 같은 건물에 입주한 두 번째 회사]
      '8,3': ['haneul_elec', '하늘전자', FA.glassBlue, ['pixel_games', '픽셀게임즈']], '9,3': ['nuri_soft', '누리소프트', FA.glassTeal, ['bada_shipping', '바다해운']], '8,4': ['hangang_bank', '한강금융', FA.glassDark, ['pureun_energy', '푸른에너지']],
      '9,4': ['daeyang_motors', '대양자동차', FA.office, ['tunton_const', '튼튼건설']], '9,5': ['byeolbit_ent', '별빛엔터', FA.glassBlue], '7,6': ['matna_foods', '맛나식품', FA.glassTeal]
    };
    // 작은 가게 (블록별)
    const SHOPS = {
      '2,3': [['conv', '모아24 원룸촌점'], ['cafe', '구름카페'], ['realty', '든든부동산'], ['hair', '가위손 미용실']],
      '1,3': [['restaurant', '할매국밥']],
      '2,4': [['bakery', '빵굽는마을'], ['pharmacy', '새날약국'], ['pcbang', '레벨업 PC방']],
      '3,3': [['gym', '튼튼 피트니스'], ['restaurant', '도란도란 고깃집'], ['pcbang', '게임존 PC방'], ['cafe', '달콤커피']],
      '3,4': [['bank', '하루은행 하루역지점'], ['conv', '늘봄편의점 하루역점'], ['clothes', '데일리룩'], ['restaurant', '면사랑 칼국수']],
      '4,3': [['karaoke', '노래하는고래 코인노래방'], ['bar', '달빛포차'], ['clothes', '하루옷장']],
      '4,4': [['restaurant', '스시하루'], ['cafe', '숲속다방'], ['hair', '헤어살롱 봄']],
      '5,4': [['pharmacy', '푸른약국'], ['cafe', '모카하우스'], ['conv', '데일리샵 강서점']],
      '4,6': [['restaurant', '진미한식당'], ['clothes', '스타일온']],
      '5,6': [['conv', '모아24 강변점'], ['bar', '블루문 바']],
      '4,7': [['bank', '새싹은행 공원지점']],
      '1,6': [['stationery', '연필나라 문구'], ['conv', '늘봄편의점 학교앞점']],
      '7,2': [['bank', '하루은행 강변지점'], ['cafe', '커피한잔']],
      '8,2': [['conv', '모아24 타워점'], ['restaurant', '마라향 훠궈']],
      '7,7': [['restaurant', '바다횟집'], ['cafe', '파도소리 카페']],
      '10,4': [['realty', '행복공인중개사']],
      '4,10': [['restaurant', '갯마을 해물탕']],
      '8,9': [['conv', '데일리샵 해변점'], ['bar', '선셋 비치펍']]
    };
    const ST = {
      cafe: { bg: '#4b2e1f', fg: '#f5e6c8', border: '#c9a77a' }, restaurant: { bg: '#b3261e', fg: '#ffe9a8' }, bank: { bg: '#123c7a', fg: '#ffffff' },
      pharmacy: { bg: '#ffffff', fg: '#1a7f37', icon: '약', iconBg: '#1a7f37', iconFg: '#ffffff' }, hair: { bg: '#f7e1ea', fg: '#a2295a' },
      realty: { bg: '#fff8e1', fg: '#8a5a00', border: '#8a5a00' }, pcbang: { bg: '#111827', fg: '#38e1ff', border: '#38e1ff' }, gym: { bg: '#111111', fg: '#ffcc00' },
      karaoke: { bg: '#3b0a57', fg: '#ff7ad9', border: '#ff7ad9' }, bar: { bg: '#1a1a2e', fg: '#ffd166' }, clothes: { bg: '#fafafa', fg: '#222222', border: '#222222' },
      bakery: { bg: '#f6e3c1', fg: '#8b4513' }, stationery: { bg: '#ffde59', fg: '#1d3557' }
    };
    const convSt = (name) => name.indexOf('모아24') >= 0 ? { bg: '#1f8f4e', fg: '#ffffff', grad: true } : name.indexOf('늘봄') >= 0 ? { bg: '#f4f4f4', fg: '#7a3fb0', border: '#7a3fb0' } : { bg: '#e94e1b', fg: '#ffffff', grad: true };
    const shopSt = (type, name) => type === 'conv' ? convSt(name) : (ST[type] || { bg: '#333', fg: '#fff' });
    const DECOR = ['세탁나라', '밝은안경', '꽃담 플라워', '하루치킨', '맛나분식', '든든국밥', '폰마을', '해피네일', '튼튼철물', '엄마반찬', '싱싱정육', '과일천국',
      '떡방앗간', '수선의 달인', '만두공방', '족발명가', '24시 국수', '사진관 하루', '열쇠·도장', '동네빨래방', '왕돈까스', '골목떡볶이', '꼬치구이', '하루반점'];
    const DECOR_KIND = {
      '하루치킨': ['restaurant', {}], '맛나분식': ['restaurant', {}], '든든국밥': ['restaurant', {}], '만두공방': ['restaurant', {}], '족발명가': ['restaurant', {}],
      '24시 국수': ['restaurant', {}], '왕돈까스': ['restaurant', {}], '골목떡볶이': ['restaurant', {}], '꼬치구이': ['restaurant', {}], '하루반점': ['restaurant', {}],
      '엄마반찬': ['shop', { store: 'mart', fridge: true, label: '🍱 반찬 사기' }], '싱싱정육': ['shop', { store: 'mart', fridge: true, label: '🥩 고기 사기' }],
      '과일천국': ['shop', { store: 'mart', fridge: true, label: '🍎 과일 사기' }], '떡방앗간': ['shop', { store: 'bakery', label: '🍡 떡 사기' }],
      '꽃담 플라워': ['shop', { store: 'cosmetics', label: '💐 꽃·선물 사기' }], '폰마을': ['shop', { store: 'electronics', label: '📱 전자기기 사기' }],
      '해피네일': ['hair', {}], '밝은안경': ['shop', { store: 'mall', label: '👓 둘러보기' }], '사진관 하루': ['shop', { store: 'mall', label: '📷 둘러보기' }],
      '튼튼철물': ['shop', { store: 'mart', label: '🔧 생활용품 사기' }], '열쇠·도장': ['shop', { store: 'stationery', label: '🔑 둘러보기' }],
      '수선의 달인': ['clothes', {}], '세탁나라': ['shop', { store: 'conv', label: '🧺 세탁용품 사기' }], '동네빨래방': ['shop', { store: 'conv', label: '🧺 세탁용품 사기' }],
    };
    const DECOR_UP = ['바른치과', '하루한의원', '우리소아과', '하늘수학학원', '세계로 영어', '꿈나무 미술', '열공독서실', '하루태권도', '도레미 피아노', '하루 정형외과', '하루 세무회계', '튼튼 내과'];
    const DECOR_COL = [['#c0392b', '#ffffff'], ['#1f4e79', '#ffffff'], ['#f5f5f5', '#1b5e20'], ['#ffd54f', '#3e2723'], ['#2e7d32', '#ffffff'], ['#6a1b9a', '#ffffff'], ['#ffffff', '#c62828'], ['#263238', '#ffeb3b'], ['#ff7043', '#ffffff'], ['#00838f', '#ffffff']];
    const decorSt = (name) => { const c = DECOR_COL[hashStr(name) % DECOR_COL.length]; return { bg: c[0], fg: c[1], grad: true }; };
    const landmarks = []; // 정류장 이름용
    let bizN = {};
    const bizId = (type) => { bizN[type] = (bizN[type] || 0) + 1; return type + '_' + bizN[type]; };

    // ---------------- 블록 목록 ----------------
    const blocks = [], covered = new Set();
    function mkBlock(i0, i1, j0, j1, type) {
      const x0 = XS[i0] + VW[XS[i0]] / 2, x1 = XS[i1 + 1] - VW[XS[i1 + 1]] / 2, z0 = ZS[j0] + HW[ZS[j0]] / 2, z1 = ZS[j1 + 1] - HW[ZS[j1 + 1]] / 2;
      const b = { i0, i1, j0, j1, type, key: i0 + ',' + j0, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2,
        in: { x0: x0 + SW, x1: x1 - SW, z0: z0 + SW, z1: z1 - SW }, reserve: [], r: HC.rng(hashStr(type + i0 + ',' + j0) + 99),
        roadW: { N: HW[ZS[j0]], S: HW[ZS[j1 + 1]], W: VW[XS[i0]], E: VW[XS[i1 + 1]] } };
      blocks.push(b); return b;
    }
    for (const a of AREAS) { for (let i = a.i0; i <= a.i1; i++) for (let j = a.j0; j <= a.j1; j++) covered.add(i + ',' + j); mkBlock(a.i0, a.i1, a.j0, a.j1, a.type); }
    for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) if (i !== 6 && !covered.has(i + ',' + j)) mkBlock(i, i, j, j, PLAN[i + ',' + j]);
    const blockAt = (x, z) => blocks.find((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);

    // 블록 바닥(인도 포함, 높이 0.15) + 연석 + 인도 중심선
    function slab(x0, x1, z0, z1, mat, curb) {
      const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      B.add(uvBox(w, SLAB, d, 4), mat || M.paver, cx, SLAB / 2, cz, 0, 1, 1, 1, NOSH);
      C.add(x0, x1, -0.5, SLAB, z0, z1, 'walk');
      if (curb !== false) {
        D.add(HC.geo.box, M.curb, cx, 0.085, z0 + 0.12, 0, w, 0.17, 0.25, NOSH); D.add(HC.geo.box, M.curb, cx, 0.085, z1 - 0.12, 0, w, 0.17, 0.25, NOSH);
        D.add(HC.geo.box, M.curb, x0 + 0.12, 0.085, cz, 0, 0.25, 0.17, d, NOSH); D.add(HC.geo.box, M.curb, x1 - 0.12, 0.085, cz, 0, 0.25, 0.17, d, NOSH);
      }
    }
    for (const b of blocks) {
      slab(b.x0, b.x1, b.z0, b.z1);
      const h = SW / 2;
      walks.push({ x0: b.x0 + h, z0: b.z0 + h, x1: b.x1 - h, z1: b.z0 + h }, { x0: b.x1 - h, z0: b.z0 + h, x1: b.x1 - h, z1: b.z1 - h },
        { x0: b.x1 - h, z0: b.z1 - h, x1: b.x0 + h, z1: b.z1 - h }, { x0: b.x0 + h, z0: b.z1 - h, x1: b.x0 + h, z1: b.z0 + h });
    }

    // ---------------- 건물 ----------------
    function rooftop(cx, y, cz, w, d, kind, r) {
      r = r || R;
      if (kind === 'none') return;
      const n = Math.min(4, 1 + Math.floor(w * d / 250));
      for (let k = 0; k < n; k++) {
        const bw = 1.5 + r() * 3, bd = 1.5 + r() * 3, bh = 1 + r() * 1.6;
        const x = cx + (r() - 0.5) * (w - bw - 2), z = cz + (r() - 0.5) * (d - bd - 2);
        B.add(HC.geo.box, M.roofDetail, x, y + bh / 2, z, 0, bw, bh, bd);
      }
      if (kind === 'villa' && w > 6) { // 옥상 물탱크
        const x = cx + (r() - 0.5) * (w - 4), z = cz + (r() - 0.5) * (d - 4);
        B.add(HC.geo.cyl, M.tank, x, y + 1.0, z, 0, 1.8, 2.0, 1.8);
      }
      if (kind === 'stair' || (kind !== 'villa' && w * d > 300)) {
        const x = cx + (r() - 0.5) * (w - 6), z = cz + (r() - 0.5) * (d - 6);
        B.add(uvBox(3.5, 3, 4.5, 8), M.roofGrey, x, y + 1.5, z);
      }
    }
    // 축 정렬 건물: 1층(ground) + 윗층(F) + 옥상
    function building(x0, z0, x1, z1, H, F, o) {
      o = o || {};
      const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y0 = o.y0 == null ? SLAB : o.y0;
      let yb = y0;
      if (o.ground) { const gh = o.gh || 4.5; B.add(uvBox(w, gh, d, o.ground.tu, o.ground.tv), o.ground.m, cx, yb + gh / 2, cz); yb += gh; }
      if (H - yb > 0.3) B.add(uvBox(w, H - yb, d, F.tu, F.tv), F.m, cx, (H + yb) / 2, cz);
      if (o.ground && o.ledge !== false) B.add(HC.geo.box, M.offwhite, cx, yb + 0.1, cz, 0, w + 0.5, 0.25, d + 0.5);
      B.add(uvBox(w + 0.3, 0.9, d + 0.3, 8), o.roof || M.roofGrey, cx, H + 0.35, cz);
      rooftop(cx, H + 0.8, cz, w, d, o.rooftop, o.r);
      S.add(HC.geo.box, M.snow, cx, H + 0.86, cz, 0, w + 0.24, 0.14, d + 0.24);
      if (o.collide !== false) C.add(x0, x1, -0.5, H + 0.8, z0, z1);
      return H + 0.8;
    }
    function front(l) {
      const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2;
      if (l.f === 'N') return { fx: cx, fz: l.z0, rot: PI, w: l.x1 - l.x0 };
      if (l.f === 'S') return { fx: cx, fz: l.z1, rot: 0, w: l.x1 - l.x0 };
      if (l.f === 'W') return { fx: l.x0, fz: cz, rot: -HP, w: l.z1 - l.z0 };
      return { fx: l.x1, fz: cz, rot: HP, w: l.z1 - l.z0 };
    }
    // 벽면 위에서 오른쪽(밖에서 볼 때 왼쪽)으로 t 만큼
    const along = (fr, t) => ({ x: fr.fx + Math.cos(fr.rot) * t, z: fr.fz - Math.sin(fr.rot) * t });
    function atm(x, z, rot, bank) {
      const ox = Math.sin(rot), oz = Math.cos(rot);
      D.add(HC.geo.box, bank ? M.blue : M.darkMetal, x + ox * 0.35, SLAB + 0.9, z + oz * 0.35, rot, 0.9, 1.8, 0.7);
      D.add(HC.geo.box, M.glassDark, x + ox * 0.71, SLAB + 1.25, z + oz * 0.71, rot, 0.6, 0.45, 0.04, NOSH);
      sign('ATM', { bg: '#0b5394', fg: '#ffffff' }, x + ox * 0.5, SLAB + 2.0, z + oz * 0.5, rot, 0.9, { off: 0.22, board: false });
      P('atm', bank ? '은행 ATM' : 'ATM', x + ox * 1.2, SLAB, z + oz * 1.2, rot, {}, 1.4);
      C.add(x - 0.5, x + 0.5, 0, 2, z - 0.5, z + 0.5);
    }
    // 가게 하나(문 + 간판 + ATM)
    function shop(type, name, fr, signY, sw, extra) {
      const biz = (extra && extra.biz) || bizId(type);
      const p = door(type, biz, name, fr.fx, fr.fz, fr.rot, extra);
      sign(name, shopSt(type, name), fr.fx, signY, fr.fz, fr.rot, sw);
      if (type === 'bank' || type === 'conv') { const a = along(fr, Math.min(fr.w / 2 - 0.8, 3.2)); atm(a.x, a.z, fr.rot, type === 'bank'); }
      clearSpots.push([p.x, p.z, 2.5]);
      landmarks.push({ name, x: p.x, z: p.z, prio: 1 });
      return p;
    }
    // 블록 둘레에 필지 나누기
    function lotsPerim(b, o) {
      const I = b.in, r = b.r, lots = [];
      const rr2 = (a, c) => a + (c - a) * r();
      const ov = (l) => b.reserve.some((q) => l.x0 < q.x1 + 0.5 && l.x1 > q.x0 - 0.5 && l.z0 < q.z1 + 0.5 && l.z1 > q.z0 - 0.5);
      const sides = [['N', I.x0, I.x1], ['S', I.x0, I.x1], ['W', I.z0 + o.dMax + 2, I.z1 - o.dMax - 2], ['E', I.z0 + o.dMax + 2, I.z1 - o.dMax - 2]];
      for (const [f, a0, a1] of sides) {
        let a = a0;
        while (a1 - a >= o.wMin) {
          let w = rr2(o.wMin, o.wMax); if (a1 - (a + w) < o.wMin) w = a1 - a;
          const d = rr2(o.dMin, o.dMax), sb = o.setback ? rr2(0, o.setback) : 0;
          let l;
          if (f === 'N') l = { x0: a, x1: a + w, z0: I.z0 + sb, z1: I.z0 + sb + d };
          else if (f === 'S') l = { x0: a, x1: a + w, z0: I.z1 - sb - d, z1: I.z1 - sb };
          else if (f === 'W') l = { z0: a, z1: a + w, x0: I.x0 + sb, x1: I.x0 + sb + d };
          else l = { z0: a, z1: a + w, x0: I.x1 - sb - d, x1: I.x1 - sb };
          l.f = f; l.w = w; l.d = d;
          if (!ov(l)) lots.push(l);
          a += w + rr2(o.gMin || 0, o.gMax || 0);
        }
      }
      return lots;
    }
    function assignShops(b, lots) {
      const list = SHOPS[b.key]; if (!list) return;
      const cand = lots.filter((l) => l.w >= 9 && !l.poi);
      for (let k = cand.length - 1; k > 0; k--) { const m = Math.floor(b.r() * (k + 1)); const t = cand[k]; cand[k] = cand[m]; cand[m] = t; }
      for (const s of list) { const l = cand.shift(); if (!l) { console.warn('[city] 자리 부족', b.key, s[1]); break; } l.poi = { type: s[0], name: s[1] }; }
    }
    // 필지 하나에 건물
    function lotBuilding(b, l, style) {
      const r = b.r, fr = front(l), poi = l.poi;
      let F, ground, gh, fh, fl, roof = M.roofGrey, rt = 'box';
      if (style === 'villa') { fl = 4 + Math.floor(r() * 2); F = VILLA_FA[Math.floor(r() * 4)]; fh = 2.9; roof = r() < 0.6 ? M.roofGreen : M.roofGrey; rt = 'villa';
        if (poi || r() < 0.22) { ground = [SF.light, SF.wood, SF.dark][Math.floor(r() * 3)]; gh = 3.8; } else { ground = PIL; gh = 3.0; } }
      else if (style === 'commercial') { fl = 3 + Math.floor(r() * 7); F = COMM_FA[Math.floor(r() * COMM_FA.length)]; fh = F.tv / 4; ground = [SF.light, SF.dark, SF.wood][Math.floor(r() * 3)]; gh = 4.5; }
      else if (style === 'beach') { fl = 2 + Math.floor(r() * 3); F = [FA.villaWhite, FA.villaBeige, FA.officeWarm, FA.villaGrey][Math.floor(r() * 4)]; fh = F.tv / 4; ground = [SF.light, SF.wood][Math.floor(r() * 2)]; gh = 4.2; }
      else { fl = 5 + Math.floor(r() * 10); F = [FA.office, FA.officeWarm, FA.villaWhite, FA.apt2, FA.glassTeal, FA.brick][Math.floor(r() * 6)]; fh = F.tv / 4; ground = [SF.light, SF.dark][Math.floor(r() * 2)]; gh = 4.5; }
      const H = SLAB + gh + (fl - 1) * fh;
      building(l.x0, l.z0, l.x1, l.z1, H, F, { ground, gh, roof, rooftop: rt, r });
      const signY = SLAB + gh + 0.95, sw = Math.min(fr.w * 0.78, 7.2);
      if (poi) shop(poi.type, poi.name, fr, signY, sw);
      else if (ground !== PIL) {
        // 동네 가게도 전부 들어갈 수 있게: 간판 이름으로 가게 종류 결정
        const nm = DECOR[Math.floor(r() * DECOR.length)], k = DECOR_KIND[nm] || ['shop', { store: 'mart' }];
        const biz = bizId(k[0]);
        door(k[0], biz, nm, fr.fx, fr.fz, fr.rot, Object.assign({ local: true }, k[1]));
        sign(nm, decorSt(nm), fr.fx, signY, fr.fz, fr.rot, sw);
      }
      // 윗층 간판(학원·병원 등)
      if ((style === 'commercial' || style === 'mixed') && fl >= 3 && r() < 0.6) {
        const n = 1 + Math.floor(r() * Math.min(3, fl - 2));
        for (let k = 0; k < n; k++) {
          const nm = DECOR_UP[Math.floor(r() * DECOR_UP.length)], a = along(fr, (k % 2 ? -1 : 1) * fr.w * 0.22);
          sign(nm, decorSt(nm), a.x, SLAB + gh + fh * (1.5 + k), a.z, fr.rot, Math.min(fr.w * 0.4, 4.2), { off: 0.12 });
        }
      }
      // 차양
      if (ground !== PIL && r() < 0.45) {
        const ox = Math.sin(fr.rot), oz = Math.cos(fr.rot), aw = Math.min(fr.w - 1, 8);
        D.add(HC.geo.box, [M.red, M.green, M.blue, M.orange, M.offwhite][Math.floor(r() * 5)], fr.fx + ox * 0.8, SLAB + gh - 0.6, fr.fz + oz * 0.8, fr.rot, aw, 0.08, 1.6, { rotX: 0 });
      }
      return H;
    }
    // 블록 가운데: 주차장
    function centerParking(b, m) {
      const I = b.in, x0 = I.x0 + m, x1 = I.x1 - m, z0 = I.z0 + m, z1 = I.z1 - m;
      if (x1 - x0 < 12 || z1 - z0 < 12) return;
      B.add(quadGeo((x1 - x0) / 10, (z1 - z0) / 10), M.parking, (x0 + x1) / 2, SLAB + 0.02, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, NOSH);
    }

    // ---------------- 작은 소품 ----------------
    const loc = (x, z, rot, lx, lz) => ({ x: x + lx * Math.cos(rot) + lz * Math.sin(rot), z: z - lx * Math.sin(rot) + lz * Math.cos(rot) });
    const CAR_COL = [0xf2f2f2, 0x1d1f22, 0x9aa1a8, 0x2b4c7e, 0xb22222, 0x5c6b73, 0xe8e2d0, 0x30523c];
    function carDecor(x, z, rot, col, y, collide) {
      y = y == null ? SLAB : y;
      const body = HC.mat(col == null ? pick(CAR_COL) : col, { rough: 0.35, metal: 0.45 });
      D.add(HC.geo.box, body, x, y + 0.62, z, rot, 1.82, 0.62, 4.4);
      const c = loc(x, z, rot, 0, -0.25);
      D.add(HC.geo.box, M.glassDark, c.x, y + 1.18, c.z, rot, 1.6, 0.52, 2.3);
      for (const [lx, lz] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.4], [0.86, -1.4]]) { const w = loc(x, z, rot, lx, lz); D.add(HC.geo.cyl, M.tire, w.x, y + 0.34, w.z, rot, 0.66, 0.26, 0.66, { rotZ: HP }); }
      if (collide !== false) { const a = Math.abs(Math.sin(rot)) > 0.5; C.add(x - (a ? 2.2 : 0.95), x + (a ? 2.2 : 0.95), 0, y + 1.5, z - (a ? 0.95 : 2.2), z + (a ? 0.95 : 2.2)); }
    }
    function grassPatch(x0, x1, z0, z1, y) {
      y = y == null ? SLAB : y;
      const w = x1 - x0, d = z1 - z0;
      B.add(uvBox(w, 0.08, d, 8), M.grass, (x0 + x1) / 2, y + 0.04, (z0 + z1) / 2, 0, 1, 1, 1, NOSH);
      S.add(quadGeo(1, 1), M.snow, (x0 + x1) / 2, y + 0.1, (z0 + z1) / 2, 0, w, 1, d);
    }
    function pathQuad(x0, x1, z0, z1, y, mat) {
      B.add(quadGeo((x1 - x0) / 4, (z1 - z0) / 4), mat || M.walkPath, (x0 + x1) / 2, (y == null ? SLAB : y) + 0.11, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, NOSH);
    }
    function fenceLine(x0, z0, x1, z1, h, mat, gaps) { // 축 방향 울타리, gaps: [[a,b]] 구간 비움(축 좌표)
      const v = x0 === x1, a0 = v ? Math.min(z0, z1) : Math.min(x0, x1), a1 = v ? Math.max(z0, z1) : Math.max(x0, x1);
      const segs = []; let s = a0;
      for (const g of (gaps || []).slice().sort((p, q) => p[0] - q[0])) { if (g[0] > s) segs.push([s, g[0]]); s = Math.max(s, g[1]); }
      if (a1 > s) segs.push([s, a1]);
      for (const [p, q] of segs) {
        const L = q - p, m = (p + q) / 2;
        if (v) { D.add(HC.geo.box, mat || M.fence, x0, SLAB + h / 2, m, 0, 0.12, h, L); C.add(x0 - 0.1, x0 + 0.1, 0, SLAB + h, p, q); }
        else { D.add(HC.geo.box, mat || M.fence, m, SLAB + h / 2, z0, 0, L, h, 0.12); C.add(p, q, 0, SLAB + h, z0 - 0.1, z0 + 0.1); }
      }
    }
    function playground(x, z) {
      D.add(HC.geo.box, M.sand, x, SLAB + 0.05, z, 0, 14, 0.1, 10, NOSH);
      D.add(HC.geo.box, M.red, x - 3, SLAB + 2.2, z, 0, 3, 0.2, 3); D.add(HC.geo.box, M.yellow, x - 3, SLAB + 1.1, z, 0, 2.6, 2.2, 2.6);
      D.add(HC.geo.box, M.blue, x - 0.2, SLAB + 1.2, z, 0, 3, 0.1, 1.2, { rotZ: -0.6 });
      for (const k of [-1, 1]) D.add(HC.geo.box, M.darkMetal, x + 4, SLAB + 1.3, z + k * 1.5, 0, 0.12, 2.6, 0.12);
      D.add(HC.geo.box, M.darkMetal, x + 4, SLAB + 2.6, z, 0, 0.12, 0.12, 3.2);
      D.add(HC.geo.box, M.orange, x + 4, SLAB + 0.6, z, 0, 0.5, 0.06, 0.9);
      C.add(x - 4.5, x - 1.5, 0, SLAB + 2.3, z - 1.5, z + 1.5);
    }
    function vending(x, z, rot) {
      const o = loc(x, z, rot, 0, 0);
      D.add(HC.geo.box, M.red, o.x, SLAB + 0.95, o.z, rot, 1.0, 1.9, 0.75);
      const f = loc(x, z, rot, 0, 0.38);
      sign('음료', { bg: '#f8f8f8', fg: '#c62828' }, f.x, SLAB + 1.65, f.z, rot, 0.85, { off: 0.01, board: false });
      D.add(HC.geo.box, M.vend, f.x, SLAB + 1.0, f.z, rot, 0.8, 0.9, 0.04, NOSH);
      P('vending', '자판기', x + Math.sin(rot) * 1.1, SLAB, z + Math.cos(rot) * 1.1, rot, {}, 1.3);
      C.add(x - 0.55, x + 0.55, 0, 2, z - 0.55, z + 0.55);
    }

    // =====================================================================
    //  예약 구역: 주유소 · 지하철 입구 (필지 나누기 전에)
    // =====================================================================
    const stations = [];
    function reserveGas(key, corner, name, convName) {
      const b = blocks.find((q) => q.key === key), I = b.in;
      const N = corner[0] === 'N', Wc = corner[1] === 'W';
      const z0 = N ? I.z0 : I.z1 - 36, z1 = z0 + 36, x0 = Wc ? I.x0 : I.x1 - 46, x1 = x0 + 46;
      b.reserve.push({ x0, x1, z0, z1 }); stations.push({ b, N, Wc, x0, x1, z0, z1, name, convName });
    }
    reserveGas('1,4', 'NW', '하루주유소', '모아24 주유소점');
    reserveGas('9,7', 'NW', '바다주유소', '늘봄편의점 바다주유소점');
    reserveGas('4,8', 'NW', '고속주유소', '데일리샵 고속주유소점');
    const subways = [];
    function reserveSubway(key, corner, station) {
      const b = blocks.find((q) => q.key === key), I = b.in;
      const N = corner[0] === 'N', Wc = corner[1] === 'W';
      const x0 = Wc ? I.x0 + 2 : I.x1 - 6, z0 = N ? I.z0 + 1 : I.z1 - 11;
      b.reserve.push({ x0: x0 - 1, x1: x0 + 5, z0: z0 - 1, z1: z0 + 11 }); subways.push({ x0, z0, N, station });
    }
    reserveSubway('3,4', 'NW', '하루역');
    reserveSubway('3,5', 'NE', '시청역');
    reserveSubway('7,2', 'SW', '강변역');
    reserveSubway('8,4', 'SE', '하루타워역');
    reserveSubway('8,9', 'NE', '바닷가역');

    // =====================================================================
    //  블록 종류별 생성
    // =====================================================================
    const LOTCFG = {
      villa: { wMin: 11, wMax: 16, dMin: 12, dMax: 17, gMin: 1.5, gMax: 4, setback: 1 },
      commercial: { wMin: 10, wMax: 18, dMin: 14, dMax: 22, gMin: 0, gMax: 1.2 },
      beach: { wMin: 11, wMax: 16, dMin: 12, dMax: 18, gMin: 1.5, gMax: 5 },
      mixed: { wMin: 14, wMax: 24, dMin: 16, dMax: 24, gMin: 1, gMax: 4 }
    };
    function genericBlock(b, style) {
      const o = LOTCFG[style];
      const lots = lotsPerim(b, o);
      assignShops(b, lots);
      for (const l of lots) lotBuilding(b, l, style);
      if (style === 'villa') {
        const I = b.in, m = o.dMax + 4, x0 = I.x0 + m, x1 = I.x1 - m, z0 = I.z0 + m, z1 = I.z1 - m;
        if (x1 - x0 > 10 && z1 - z0 > 10) {
          if (b.r() < 0.5) centerParking(b, m);
          else { grassPatch(x0, x1, z0, z1); for (let k = 0; k < 5; k++) tree(rr(x0 + 2, x1 - 2), rr(z0 + 2, z1 - 2), R() < 0.3 ? 'cherry' : 'park', SLAB + 0.08); playground((x0 + x1) / 2, (z0 + z1) / 2); }
        }
      } else centerParking(b, o.dMax + 3);
    }
    // ---- 시작 원룸 건물 ----
    let SPAWN = null, PRISON_OUT = null;
    function oneroomBlock(b) {
      const I = b.in, x0 = I.x0 + 37, x1 = x0 + 14, z0 = I.z0, z1 = z0 + 16;
      b.reserve.push({ x0, x1: x1 + 9, z0, z1 });
      const H = SLAB + 3.0 + 4 * 2.9;
      building(x0, z0, x1, z1, H, FA.villaWhite, { ground: PIL, gh: 3.0, roof: M.roofGreen, rooftop: 'villa' });
      const fr = { fx: (x0 + x1) / 2, fz: z0, rot: PI, w: 14 };
      const p = door('oneroom', 'oneroom_start', '햇살원룸', fr.fx, fr.fz, PI, {});
      sign('햇살원룸', { bg: '#fff7e0', fg: '#e07b00', border: '#e07b00' }, fr.fx, SLAB + 3.0 + 1.3, fr.fz, PI, 5.2);
      sign('203호 · 원룸 임대 문의', { bg: '#ffffff', fg: '#333333' }, x1 - 2.6, SLAB + 2.3, z0, PI, 3.2, { off: 0.12 });
      landmarks.push({ name: '햇살원룸', x: p.x, z: p.z, prio: 2 });
      clearSpots.push([p.x, p.z, 3]);
      SPAWN = { x: fr.fx, y: SLAB, z: z0 - 2.6, rotY: PI };
      // 옆 주차장 (내 차 자리 2칸)
      B.add(quadGeo(0.9, 1.6), M.parking, x1 + 4.5, SLAB + 0.02, z0 + 8, PI, 9, 1, 16, NOSH);
      for (const k of [0, 1]) { const cx = x1 + 2.2 + k * 4.5; P('carlot', '원룸 주차장 ' + (k + 1) + '번', cx, SLAB, z0 + 7, PI, { home: 'oneroom', slot: k + 1 }, 2.5); clearSpots.push([cx, z0 - 1, 2.5]); }
      carDecor(x1 + 6.7, z0 + 12.5, PI, 0x9aa1a8);
    }
    // ---- 단독주택 ----
    let houseN = 0;
    const ROOF_COL = [0x8b3a2e, 0x3d5a80, 0x5a5a5a, 0x2f5d3a, 0x7a4a2a, 0x6b2f2f];
    function houseBlock(b) {
      const I = b.in, n = 4, lw = (I.x1 - I.x0) / n, half = (I.z1 - I.z0) / 2;
      grassPatch(I.x0, I.x1, I.z0, I.z1);
      for (const f of ['N', 'S']) for (let k = 0; k < n; k++) {
        const lx0 = I.x0 + k * lw, lx1 = lx0 + lw, rot = f === 'N' ? PI : 0, sgn = f === 'N' ? -1 : 1;
        const fz = f === 'N' ? I.z0 + 7 : I.z1 - 7, bz0 = f === 'N' ? fz : fz - 9, bz1 = bz0 + 9;
        const hw = 11, hx0 = lx0 + 2, hx1 = hx0 + hw, cx = (hx0 + hx1) / 2, cz = (bz0 + bz1) / 2;
        const F = [FA.house, FA.villaBeige, FA.villaBrick, FA.house][Math.floor(b.r() * 4)];
        const H = SLAB + 6;
        B.add(uvBox(hw, 6, 9, F.tu, F.tv), F.m, cx, SLAB + 3, cz);
        const rm = HC.mat(ROOF_COL[Math.floor(b.r() * ROOF_COL.length)], { rough: 0.7 });
        B.add(prismGeo, rm, cx, H, cz, HP, 10.2, 2.8, hw + 1.2);
        S.add(prismGeo, M.snow, cx, H + 0.12, cz, HP, 10.3, 2.82, hw + 1.25);
        B.add(HC.geo.box, M.offwhite, cx, SLAB + 0.15, cz, 0, hw + 0.4, 0.3, 9.4);
        C.add(hx0, hx1, -0.5, H + 2.8, bz0, bz1);
        houseN++;
        const hid = 'house_' + houseN, nm = '하루마을 ' + houseN + '호';
        const p = door('house', hid, nm, cx, fz, rot, { houseId: hid });
        landmarks.push({ name: '하루마을', x: p.x, z: p.z, prio: 0 });
        clearSpots.push([p.x, p.z, 2.5]);
        // 문패
        sign(houseN + '호', { bg: '#3b2a1a', fg: '#f3e3c3' }, cx + 2.2, SLAB + 2.2, fz, rot, 1.2, { off: 0.08 });
        // 진입로 + 내 차 자리
        const dx = hx1 + 3.2, dz = f === 'N' ? I.z0 + 6 : I.z1 - 6;
        B.add(quadGeo(1, 3), M.concrete, dx, SLAB + 0.13, dz, 0, 4.2, 1, 12, NOSH);
        P('carlot', nm + ' 주차', dx, SLAB, dz + sgn * 1, rot, { home: 'house', houseId: hid }, 2.5);
        clearSpots.push([dx, f === 'N' ? I.z0 - 2 : I.z1 + 2, 3]);
        // 앞 울타리(생울타리), 대문·진입로 비움
        const hz = f === 'N' ? I.z0 + 0.4 : I.z1 - 0.4;
        const segs = [[lx0 + 0.3, cx - 1.2], [cx + 1.2, dx - 2.3], [dx + 2.3, lx1 - 0.3]];
        for (const [a, c] of segs) if (c - a > 0.5) { D.add(HC.geo.box, M.hedge, (a + c) / 2, SLAB + 0.55, hz, 0, c - a, 1.1, 0.7); C.add(a, c, 0, SLAB + 1.1, hz - 0.35, hz + 0.35); }
        // 대문까지 길
        pathQuad(cx - 0.9, cx + 0.9, Math.min(hz, fz), Math.max(hz, fz), SLAB - 0.02);
        if (b.r() < 0.8) tree(lx0 + lw - 3, cz + (f === 'N' ? 22 : -22), b.r() < 0.35 ? 'cherry' : 'park', SLAB + 0.08, 0.85);
      }
      // 블록 가운데 뒷마당 경계(생울타리)
      D.add(HC.geo.box, M.hedge, (I.x0 + I.x1) / 2, SLAB + 0.5, (I.z0 + I.z1) / 2, 0, I.x1 - I.x0 - 1, 1.0, 0.6);
    }
    // ---- 아파트 단지 ----
    function aptBlock(b, cname, prefix, color) {
      const I = b.in, n = 4, tw = 42, gap = (I.x1 - I.x0 - n * tw) / (n + 1);
      grassPatch(I.x0 + 2, I.x1 - 2, I.z0 + 2, I.z1 - 2);
      const rows = [I.z0 + 22, I.z0 + 100];
      let num = 0;
      rows.forEach((rz, ri2) => {
        for (let k = 0; k < n; k++) {
          num = (ri2 + 1) * 100 + k + 1;
          const x0 = I.x0 + gap + k * (tw + gap), x1 = x0 + tw, z0 = rz, z1 = rz + 14, cx = (x0 + x1) / 2;
          const fl = 18 + Math.floor(b.r() * 8), H = SLAB + fl * 2.9;
          building(x0, z0, x1, z1, H, ri2 ? FA.apt2 : FA.apt, { roof: M.roofGrey, rooftop: 'stair' });
          // 동 번호(옆벽) + 단지 이름(앞 위)
          const ns = { bg: ri2 ? '#f3efe8' : '#efebe2', fg: '#4a4a4a', size: 0.8 };
          sign(String(num), ns, x0, H - 6, (z0 + z1) / 2, -HP, 8, { off: 0.03, board: false });
          sign(String(num), ns, x1, H - 6, (z0 + z1) / 2, HP, 8, { off: 0.03, board: false });
          sign(cname, { bg: ri2 ? '#f3efe8' : '#efebe2', fg: color, size: 0.7 }, cx, H - 3, z1, 0, 14, { off: 0.03, board: false });
          // 현관
          D.add(HC.geo.box, M.offwhite, cx, SLAB + 3.2, z1 + 1.5, 0, 5, 0.3, 3);
          const p = door('apt', prefix + '_' + num, cname + ' ' + num + '동', cx, z1, 0, { complex: prefix, dong: num });
          clearSpots.push([p.x, p.z, 3]);
          // 앞 주차장 + 내 차 자리
          const pz = z1 + 10;
          B.add(quadGeo(tw / 10, 1), M.parking, cx, SLAB + 0.12, pz + 2.5, PI, tw, 1, 10, NOSH);
          for (let s = 0; s < 4; s++) { if (b.r() < 0.6) carDecor(x0 + 1.25 + s * 2.5 + (s > 1 ? 25 : 0), pz, PI, null, SLAB + 0.1); }
          P('carlot', cname + ' ' + num + '동 주차', cx + 3.75, SLAB, pz, PI, { home: 'apt', complex: prefix, dong: num }, 2.5);
          for (let t = 0; t < 3; t++) tree(x0 + 4 + t * 17, z0 - 6, b.r() < 0.4 ? 'cherry' : 'park', SLAB + 0.08);
        }
      });
      landmarks.push({ name: cname, x: b.cx, z: b.in.z1, prio: 2 });
      // 놀이터 · 정자 · 벤치 · 나무
      playground(b.cx - 30, I.z1 - 25); playground(b.cx + 40, I.z0 + 70);
      D.add(HC.geo.box, M.wood, b.cx + 5, SLAB + 2.8, I.z1 - 25, PI / 4, 5, 0.3, 5); for (const [a, c] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) D.add(HC.geo.box, M.wood, b.cx + 5 + a, SLAB + 1.4, I.z1 - 25 + c, 0, 0.2, 2.8, 0.2);
      for (let k = 0; k < 6; k++) bench(b.cx - 60 + k * 22, I.z1 - 12, PI);
      for (let k = 0; k < 26; k++) { const x = rr(I.x0 + 4, I.x1 - 4), z = rr(I.z1 - 40, I.z1 - 4); if (isClear(x, z, 4) && Math.abs(x - b.cx + 30) > 9) tree(x, z, R() < 0.4 ? 'cherry' : 'park', SLAB + 0.08); }
      // 단지 입구 간판
      sign(cname, { bg: '#2f4f3a', fg: '#ffffff', border: '#d4c48a' }, b.cx + 20, SLAB + 2.4, I.z1 - 2, 0, 6, { back: true });
      D.add(HC.geo.box, M.stone, b.cx + 20, SLAB + 1.2, I.z1 - 2.1, 0, 7, 2.4, 0.6); C.add(b.cx + 16.5, b.cx + 23.5, 0, 2.4, I.z1 - 2.4, I.z1 - 1.8);
    }
    // ---- 도심 업무지구 ----
    function mainFace(b) { let best = 'S', bw = -1; for (const f of ['S', 'E', 'W', 'N']) if (b.roadW[f] > bw) { bw = b.roadW[f]; best = f; } return best; }
    const TOWER_NAMES = ['하루트레이드타워', '센트럴스퀘어', '리버뷰타워', '하루비즈센터', '그린오피스', '스카이밸리', '한빛빌딩', '은하타워'];
    let towerNameN = 0;
    function plazaTrees(b, rect, m) {
      const I = b.in;
      for (const f of ['N', 'S', 'W', 'E']) {
        const v = f === 'W' || f === 'E', a0 = v ? I.z0 : I.x0, a1 = v ? I.z1 : I.x1;
        for (let a = a0 + 8; a < a1 - 8; a += 13) {
          const x = v ? (f === 'W' ? I.x0 + m / 2 : I.x1 - m / 2) : a, z = v ? a : (f === 'N' ? I.z0 + m / 2 : I.z1 - m / 2);
          if (isClear(x, z, 3.5) && !b.reserve.some((q) => x > q.x0 - 2 && x < q.x1 + 2 && z > q.z0 - 2 && z < q.z1 + 2)) tree(x, z, b.r() < 0.3 ? 'cherry' : 'street');
        }
      }
    }
    function cbdBlock(b, o) {
      o = o || {};
      const I = b.in, r = b.r, comp = COMPANY[b.key], mf = mainFace(b), m = 7;
      const P0 = { x0: I.x0 + m, x1: I.x1 - m, z0: I.z0 + m, z1: I.z1 - m };
      const pF = TOWER_FA[Math.floor(r() * TOWER_FA.length)];
      const pH = SLAB + 4.5 + 2 * 4;
      building(P0.x0, P0.z0, P0.x1, P0.z1, pH, pF, { ground: SF.dark, gh: 4.5, rooftop: 'none' });
      const cx = (P0.x0 + P0.x1) / 2, cz = (P0.z0 + P0.z1) / 2, pw = P0.x1 - P0.x0;
      const towers = [];
      if (comp || o.hotel || r() < 0.45) towers.push({ w: 36, d: 30, H: comp ? 140 + r() * 50 : o.hotel ? 125 : 90 + r() * 70, cx, cz, F: comp ? comp[2] : o.hotel ? FA.glassDark : TOWER_FA[Math.floor(r() * TOWER_FA.length)] });
      else { towers.push({ w: 26, d: 28, H: 70 + r() * 90, cx: cx - pw / 4, cz, F: TOWER_FA[Math.floor(r() * TOWER_FA.length)] }); towers.push({ w: 26, d: 28, H: 45 + r() * 60, cx: cx + pw / 4, cz, F: TOWER_FA[Math.floor(r() * TOWER_FA.length)] }); }
      const ty0 = pH + 0.8;
      let topH = 0;
      for (const t of towers) {
        const H = ty0 + t.H;
        const top = building(t.cx - t.w / 2, t.cz - t.d / 2, t.cx + t.w / 2, t.cz + t.d / 2, H, t.F, { y0: ty0, rooftop: 'stair', r });
        t.top = top; topH = Math.max(topH, top);
        if (t.H > 150) { B.add(HC.geo.cyl, M.metal, t.cx, top + 8, t.cz, 0, 0.5, 16, 0.5); D.add(HC.geo.sphere, M.redLight, t.cx, top + 16.3, t.cz, 0, 0.7, 0.7, 0.7); }
      }
      const fr = front({ x0: P0.x0, x1: P0.x1, z0: P0.z0, z1: P0.z1, f: mf });
      const t0 = towers[0], tfr = front({ x0: t0.cx - t0.w / 2, x1: t0.cx + t0.w / 2, z0: t0.cz - t0.d / 2, z1: t0.cz + t0.d / 2, f: mf });
      const back = { fx: 2 * t0.cx - tfr.fx, fz: 2 * t0.cz - tfr.fz, rot: tfr.rot + PI };
      if (comp) {
        const st = { bg: '#0d1b2a', fg: '#ffffff', size: 0.66 };
        sign(comp[1], st, tfr.fx, t0.top - 6, tfr.fz, tfr.rot, 24, { board: false, off: 0.05 });
        sign(comp[1], st, back.fx, t0.top - 6, back.fz, back.rot, 24, { board: false, off: 0.05 });
        const p = door('office', comp[0], comp[1] + ' 본사', fr.fx, fr.fz, fr.rot, { company: comp[0] });
        sign(comp[1], { bg: '#0d1b2a', fg: '#ffffff', border: '#9fb3c4' }, fr.fx, SLAB + 5.6, fr.fz, fr.rot, 8);
        D.add(HC.geo.box, M.metal, fr.fx + Math.sin(fr.rot) * 2.5, SLAB + 4.2, fr.fz + Math.cos(fr.rot) * 2.5, fr.rot, 9, 0.3, 5);
        clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: comp[1], x: p.x, z: p.z, prio: 3 });
        if (comp[3]) { // 같은 건물 두 번째 회사: 옆 출입구
          const a2 = along(fr, -Math.min(9, (P0.x1 - P0.x0) * 0.3));
          const p2 = door('office', comp[3][0], comp[3][1] + ' 사무소', a2.x, a2.z, fr.rot, { company: comp[3][0] });
          sign(comp[3][1], { bg: '#1e293b', fg: '#ffffff', border: '#9fb3c4' }, a2.x, SLAB + 3.4, a2.z, fr.rot, 5);
          clearSpots.push([p2.x, p2.z, 3]); landmarks.push({ name: comp[3][1], x: p2.x, z: p2.z, prio: 2 });
        }
      } else if (o.hotel) {
        sign('그랜드하루 호텔', { bg: '#1b1b1b', fg: '#e8c872', size: 0.6 }, tfr.fx, t0.top - 6, tfr.fz, tfr.rot, 24, { board: false, off: 0.05 });
        sign('그랜드하루 호텔', { bg: '#1b1b1b', fg: '#e8c872', size: 0.6 }, back.fx, t0.top - 6, back.fz, back.rot, 24, { board: false, off: 0.05 });
        const p = door('casino', 'casino_1', '럭키세븐 카지노', fr.fx, fr.fz, fr.rot, {});
        sign('럭키세븐 카지노', { bg: '#7a0019', fg: '#ffd700', border: '#ffd700', grad: true }, fr.fx, SLAB + 6.2, fr.fz, fr.rot, 12);
        D.add(HC.geo.box, M.yellow, fr.fx + Math.sin(fr.rot) * 3, SLAB + 4.2, fr.fz + Math.cos(fr.rot) * 3, fr.rot, 12, 0.35, 6);
        clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: '럭키세븐 카지노', x: p.x, z: p.z, prio: 3 });
      } else {
        const nm = TOWER_NAMES[towerNameN++ % TOWER_NAMES.length];
        sign(nm, { bg: '#e9edf1', fg: '#22303c' }, fr.fx, SLAB + 5.6, fr.fz, fr.rot, 8);
        landmarks.push({ name: nm, x: fr.fx, z: fr.fz, prio: 1 });
      }
      // 저층부 가게
      const list = SHOPS[b.key] || [];
      const faces = [mf, ...['S', 'E', 'W', 'N'].filter((f) => f !== mf)];
      list.forEach((s, k) => {
        const f = front({ x0: P0.x0, x1: P0.x1, z0: P0.z0, z1: P0.z1, f: faces[k % 4] });
        const a = along(f, (k < 4 ? 1 : -1) * 22);
        shop(s[0], s[1], { fx: a.x, fz: a.z, rot: f.rot, w: 10 }, SLAB + 3.6, 6);
      });
      // 모든 면에 장식 간판 몇 개
      for (const f of ['S', 'E', 'W', 'N']) {
        const ff = front({ x0: P0.x0, x1: P0.x1, z0: P0.z0, z1: P0.z1, f });
        for (const t of [-34, 34]) { const a = along(ff, t); if (isClear(a.x + Math.sin(ff.rot), a.z + Math.cos(ff.rot), 5)) { const nm = DECOR[Math.floor(r() * DECOR.length)], k = DECOR_KIND[nm] || ['shop', { store: 'mart' }]; door(k[0], bizId(k[0]), nm, a.x, a.z, ff.rot, Object.assign({ local: true }, k[1])); sign(nm, decorSt(nm), a.x, SLAB + 3.6, a.z, ff.rot, 5.5); } }
      }
      plazaTrees(b, P0, m);
      for (let k = 0; k < 3; k++) { const a = along(fr, -12 + k * 12); bench(a.x + Math.sin(fr.rot) * 4.5, a.z + Math.cos(fr.rot) * 4.5, fr.rot + PI); }
    }
    // ---- 공원 ----
    const pondMat = stdMat({ map: TX.water, color: 0x3f7f86, roughness: 0.1, metalness: 0.2 });
    function parkBlock(b, name, big) {
      const I = b.in, cx = b.cx, cz = b.cz;
      grassPatch(I.x0, I.x1, I.z0, I.z1);
      pathQuad(I.x0, I.x1, cz - 2, cz + 2); pathQuad(cx - 2, cx + 2, I.z0, I.z1);
      pathQuad(I.x0 + 10, I.x1 - 10, I.z0 + 10, I.z0 + 13); pathQuad(I.x0 + 10, I.x1 - 10, I.z1 - 13, I.z1 - 10);
      pathQuad(I.x0 + 10, I.x0 + 13, I.z0 + 10, I.z1 - 10); pathQuad(I.x1 - 13, I.x1 - 10, I.z0 + 10, I.z1 - 10);
      // 분수
      B.add(HC.geo.cyl, M.stone, cx, SLAB + 0.35, cz, 0, 10, 0.7, 10); B.add(HC.geo.cyl, pondMat, cx, SLAB + 0.62, cz, 0, 9, 0.1, 9, NOSH);
      B.add(HC.geo.cyl, M.stone, cx, SLAB + 1.3, cz, 0, 1.2, 2, 1.2); B.add(HC.geo.cyl, pondMat, cx, SLAB + 2.4, cz, 0, 0.7, 0.8, 0.7);
      C.add(cx - 5, cx + 5, 0, SLAB + 0.7, cz - 5, cz + 5);
      if (big) { // 연못 + 정자
        const px = cx + 25, pz = cz - 25;
        B.add(HC.geo.cyl, M.stone, px, SLAB + 0.12, pz, 0, 30, 0.24, 30, NOSH); B.add(HC.geo.cyl, pondMat, px, SLAB + 0.2, pz, 0, 28, 0.06, 28, NOSH);
        P('view', '연못 전망', px - 16, SLAB, pz + 2, -HP, { name }, 2);
        const gx = cx - 25, gz = cz + 25;
        B.add(new T.ConeGeometry(1, 1, 8), HC.mat(0x8a3324), gx, SLAB + 4.4, gz, PI / 8, 6.5, 2, 6.5);
        for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; D.add(HC.geo.cyl, M.wood, gx + Math.cos(a) * 4.2, SLAB + 1.7, gz + Math.sin(a) * 4.2, 0, 0.3, 3.4, 0.3); }
        B.add(HC.geo.cyl, M.woodLight, gx, SLAB + 0.3, gz, 0, 9, 0.3, 9, NOSH);
      }
      let tries = 0, made = 0;
      while (made < (big ? 55 : 34) && tries++ < 400) {
        const x = rr(I.x0 + 3, I.x1 - 3), z = rr(I.z0 + 3, I.z1 - 3);
        if (Math.abs(x - cx) < 5 || Math.abs(z - cz) < 5) continue;
        if (Math.abs(x - cx) < 9 && Math.abs(z - cz) < 9) continue;
        if (big && (Math.hypot(x - cx - 25, z - cz + 25) < 18 || Math.hypot(x - cx + 25, z - cz - 25) < 8)) continue;
        if ((Math.abs(z - I.z0 - 11.5) < 3.5 || Math.abs(z - I.z1 + 11.5) < 3.5) && x > I.x0 + 8 && x < I.x1 - 8) continue;
        if ((Math.abs(x - I.x0 - 11.5) < 3.5 || Math.abs(x - I.x1 + 11.5) < 3.5) && z > I.z0 + 8 && z < I.z1 - 8) continue;
        const k = R(); tree(x, z, k < 0.4 ? 'cherry' : k < 0.55 ? 'pine' : 'park', SLAB + 0.08); made++;
      }
      for (const [x, z, rot] of [[cx - 12, cz + 3.2, PI], [cx + 12, cz + 3.2, PI], [cx - 12, cz - 3.2, 0], [cx + 12, cz - 3.2, 0], [cx - 3.2, cz + 15, -HP], [cx + 3.2, cz - 15, HP], [cx - 3.2, cz - 25, -HP], [cx + 3.2, cz + 25, HP]]) bench(x, z, rot + PI, SLAB + 0.08, true);
      for (const [x, z] of [[cx - 20, cz + 2.6], [cx + 20, cz - 2.6], [cx + 2.6, cz - 20], [cx - 2.6, cz + 20], [cx - 40, cz + 2.6], [cx + 40, cz - 2.6], [cx + 2.6, cz + 40], [cx - 2.6, cz - 40]]) parkLamp(x, z, SLAB + 0.08);
      vending(cx + 6, cz + 6, PI / 4 + PI);
      landmarks.push({ name, x: cx, z: cz, prio: 2 });
      for (const f of ['N', 'S']) sign(name, { bg: '#2e5d34', fg: '#ffffff' }, cx + 6, SLAB + 1.6, f === 'N' ? I.z0 + 0.5 : I.z1 - 0.5, f === 'N' ? PI : 0, 3.6, { back: true });
    }
    // ---- 병원 ----
    function hospitalBlock(b) {
      const I = b.in;
      const x0 = I.x0 + 15, x1 = I.x1 - 15, z0 = I.z0 + 12, z1 = z0 + 46;
      const H = building(x0, z0, x1, z1, SLAB + 4.5 + 9 * 3.8, FA.hospital, { ground: SF.light, gh: 4.5, rooftop: 'stair' });
      const fr = { fx: (x0 + x1) / 2, fz: z1, rot: 0, w: x1 - x0 };
      const p = door('hospital', 'hospital_1', '하루종합병원', fr.fx, fr.fz, 0, {});
      sign('하루종합병원', { bg: '#ffffff', fg: '#0b5aa6', icon: '+', iconBg: '#d62828', iconFg: '#ffffff' }, fr.fx, H - 4, fr.fz, 0, 22, { board: false, off: 0.05 });
      sign('응급실', { bg: '#d62828', fg: '#ffffff' }, x1, SLAB + 3.5, (z0 + z1) / 2, HP, 4);
      D.add(HC.geo.box, M.white, fr.fx, SLAB + 4.0, z1 + 3, 0, 12, 0.4, 6);
      for (const k of [-1, 1]) D.add(HC.geo.cyl, M.white, fr.fx + k * 5.5, SLAB + 2, z1 + 5.6, 0, 0.35, 4, 0.35);
      // 헬기장
      D.add(HC.geo.cyl, M.darkMetal, fr.fx + 12, H + 0.05, (z0 + z1) / 2, 0, 16, 0.1, 16, NOSH);
      sign('H', { bg: '#33373c', fg: '#ffffff' }, fr.fx + 12, H + 0.12, (z0 + z1) / 2, 0, 6, { board: false, off: 0 });
      clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: '하루종합병원', x: p.x, z: p.z, prio: 3 });
      // 주차장 + 구급차
      B.add(quadGeo(6, 2), M.parking, fr.fx, SLAB + 0.02, z1 + 22, PI, 60, 1, 20, NOSH);
      for (let k = 0; k < 7; k++) if (R() < 0.7) carDecor(fr.fx - 28.75 + k * 2.5 * 2, z1 + 19.5, PI);
      carDecor(x1 + 6, z1 - 6, 0, 0xffffff);
      D.add(HC.geo.box, M.red, x1 + 6, SLAB + 0.95, z1 - 6, 0, 1.86, 0.15, 4.45);
      // 옆 약국
      const lx0 = I.x1 - 13, lz1 = I.z1;
      building(lx0, lz1 - 12, I.x1, lz1, SLAB + 4.2 + 2.9, FA.villaWhite, { ground: SF.light, gh: 4.2 });
      shop('pharmacy', '하루건강약국', { fx: lx0 + 6.5, fz: lz1, rot: 0, w: 13 }, SLAB + 4.2 + 0.9, 6);
      for (let k = 0; k < 6; k++) tree(I.x0 + 4 + k * 14, I.z1 - 3, 'street');
    }
    // ---- 학교 ----
    function schoolBlock(b) {
      const I = b.in, x0 = I.x0 + 4, x1 = I.x1 - 4, z0 = I.z0 + 4, z1 = z0 + 20;
      const H = building(x0, z0, x1, z1, SLAB + 4 * 3.6, FA.school, { roof: M.roofGreen, rooftop: 'stair' });
      const fr = { fx: (x0 + x1) / 2, fz: z1, rot: 0, w: x1 - x0 };
      const p = door('school', 'school_1', '하루고등학교', fr.fx, fr.fz, 0, {});
      sign('하루고등학교', { bg: '#efe3cf', fg: '#1d3557', size: 0.7 }, fr.fx, H - 2.4, fr.fz, 0, 16, { board: false, off: 0.05 });
      D.add(HC.geo.box, M.white, fr.fx, H + 2.5, z0 + 10, 0, 3, 3, 3); // 시계탑
      sign('12:00', { bg: '#ffffff', fg: '#222222' }, fr.fx, H + 2.5, z0 + 11.55, 0, 2.6, { board: false, off: 0 });
      // 운동장
      const tz0 = z1 + 6, tz1 = I.z1 - 3;
      B.add(quadGeo((x1 - x0) / 8, (tz1 - tz0) / 8), M.dirt, (x0 + x1) / 2, SLAB + 0.02, (tz0 + tz1) / 2, 0, x1 - x0, 1, tz1 - tz0, NOSH);
      B.add(quadGeo((x1 - x0 - 10) / 16, 0.4), M.track, (x0 + x1) / 2, SLAB + 0.04, tz0 + 3, 0, x1 - x0 - 10, 1, 4.5, NOSH);
      B.add(quadGeo((x1 - x0 - 10) / 16, 0.4), M.track, (x0 + x1) / 2, SLAB + 0.04, tz1 - 3, 0, x1 - x0 - 10, 1, 4.5, NOSH);
      for (const gx of [x0 + 8, x1 - 8]) { const gz = (tz0 + tz1) / 2; D.add(HC.geo.box, M.white, gx, SLAB + 1.2, gz - 3.6, 0, 0.15, 2.4, 0.15); D.add(HC.geo.box, M.white, gx, SLAB + 1.2, gz + 3.6, 0, 0.15, 2.4, 0.15); D.add(HC.geo.box, M.white, gx, SLAB + 2.4, gz, 0, 0.15, 0.15, 7.3); }
      D.add(HC.geo.cyl, M.metal, fr.fx - 30, SLAB + 5, z1 + 3, 0, 0.15, 10, 0.15);
      // 울타리 (정문 비움)
      const gx0 = fr.fx - 6, gx1 = fr.fx + 6;
      fenceLine(I.x0 + 0.5, I.z1 - 0.5, I.x1 - 0.5, I.z1 - 0.5, 1.8, M.fence, [[gx0, gx1]]);
      fenceLine(I.x0 + 0.5, z1 + 2, I.x0 + 0.5, I.z1 - 0.5, 1.8); fenceLine(I.x1 - 0.5, z1 + 2, I.x1 - 0.5, I.z1 - 0.5, 1.8);
      sign('하루고등학교', { bg: '#f2efe6', fg: '#1d3557', border: '#1d3557' }, gx0 - 3, SLAB + 2.4, I.z1 - 0.3, 0, 4.4);
      for (let k = 0; k < 8; k++) tree(I.x0 + 6 + k * 12.5, z1 + 3, k % 2 ? 'cherry' : 'street');
      clearSpots.push([p.x, p.z, 3]); landmarks.push({ name: '하루고등학교', x: fr.fx, z: I.z1, prio: 3 });
      // 학교 정문 앞 포인트까지 (문이 운동장 건너편이므로 정문에도 같은 문 하나 더 두지 않음)
    }
    // ---- 도서관 ----
    function libraryBlock(b) {
      const I = b.in, x0 = b.cx - 35, x1 = b.cx + 20, z0 = b.cz - 22, z1 = b.cz + 22;
      grassPatch(I.x0, I.x1, I.z0, I.z1);
      const H = building(x0, z0, x1, z1, SLAB + 3 * 4, FA.officeWarm, { ground: SF.wood, gh: 4.5, rooftop: 'box' });
      const fr = { fx: x1, fz: b.cz, rot: HP, w: z1 - z0 };
      const p = door('library', 'library_1', '하루시립도서관', fr.fx, fr.fz, HP, {});
      sign('하루시립도서관', { bg: '#f5efe2', fg: '#4a3b2a', border: '#4a3b2a' }, fr.fx, H - 2.6, fr.fz, HP, 14, { board: false, off: 0.05 });
      pathQuad(x1, I.x1, b.cz - 3, b.cz + 3); pathQuad(I.x0, I.x1, I.z1 - 4, I.z1 - 1);
      for (let k = 0; k < 4; k++) bench(x1 + 8 + k * 4, b.cz + 6, 0, SLAB + 0.08, k % 2 === 0);
      for (let k = 0; k < 24; k++) { const x = rr(I.x0 + 3, I.x1 - 3), z = rr(I.z0 + 3, I.z1 - 6); if ((x < x0 - 3 || x > x1 + 3 || z < z0 - 3 || z > z1 + 3) && Math.abs(z - b.cz) > 5) tree(x, z, R() < 0.5 ? 'cherry' : 'park', SLAB + 0.08); }
      clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: '하루시립도서관', x: p.x, z: p.z, prio: 3 });
    }
    // ---- 시청 · 우체국 · 경찰서 ----
    function civicBlock(b) {
      const I = b.in;
      const hx0 = b.cx - 30, hx1 = b.cx + 30, hz0 = I.z0 + 14, hz1 = hz0 + 36;
      const H = building(hx0, hz0, hx1, hz1, SLAB + 4.5 + 7 * 3.6, FA.officeWarm, { ground: SF.light, gh: 4.5, rooftop: 'stair' });
      sign('하루시청', { bg: '#e8e0d0', fg: '#203a5c', size: 0.7 }, b.cx, H - 3, hz1, 0, 14, { board: false, off: 0.05 });
      D.add(HC.geo.box, M.offwhite, b.cx, SLAB + 5.2, hz1 + 3, 0, 18, 0.5, 6);
      for (const k of [-8, -3, 3, 8]) D.add(HC.geo.cyl, M.offwhite, b.cx + k, SLAB + 2.6, hz1 + 5.6, 0, 0.7, 5.2, 0.7);
      landmarks.push({ name: '하루시청', x: b.cx, z: hz1, prio: 4 });
      for (const k of [-6, 0, 6]) { D.add(HC.geo.cyl, M.metal, b.cx + k, SLAB + 5, hz1 + 14, 0, 0.12, 10, 0.12); D.add(HC.geo.box, [M.white, M.blue, M.green][k / 6 + 1], b.cx + k + 0.9, SLAB + 9.2, hz1 + 14, 0, 1.8, 1.1, 0.03); }
      // 우체국
      const px0 = I.x0, px1 = I.x0 + 24, pz1 = I.z1, pz0 = pz1 - 18;
      const H2 = building(px0, pz0, px1, pz1, SLAB + 4.5 + 3.4, FA.brick, { ground: SF.light, gh: 4.5 });
      shop('post', '하루우체국', { fx: (px0 + px1) / 2, fz: pz1, rot: 0, w: 24 }, SLAB + 5.4, 8);
      D.add(HC.geo.box, M.red, px1 - 1.5, SLAB + 0.7, pz1 + 1.2, 0, 0.7, 1.4, 0.6);
      // 경찰서
      const qx1 = I.x1, qx0 = qx1 - 30, qz1 = I.z1, qz0 = qz1 - 22;
      building(qx0, qz0, qx1, qz1, SLAB + 4.5 + 2 * 3.6, FA.office, { ground: SF.light, gh: 4.5 });
      shop('police', '하루경찰서', { fx: (qx0 + qx1) / 2, fz: qz1, rot: 0, w: 30 }, SLAB + 5.4, 9, {});
      carDecor(qx0 - 4, qz1 - 4, 0, 0xffffff); D.add(HC.geo.box, M.blue, qx0 - 4, SLAB + 1.0, qz1 - 4, 0, 1.86, 0.15, 4.45);
      D.add(HC.geo.box, M.red, qx0 - 4, SLAB + 1.55, qz1 - 4, 0, 1.0, 0.15, 0.3);
      grassPatch(b.cx - 22, b.cx + 22, hz1 + 9, hz1 + 30);
      for (let k = 0; k < 6; k++) tree(b.cx - 25 + k * 10, I.z1 - 4, 'cherry');
    }
    ST.post = { bg: '#d62828', fg: '#ffffff' }; ST.police = { bg: '#1d3557', fg: '#ffffff', border: '#e9c46a' }; ST.fire = { bg: '#c1121f', fg: '#ffffff' };
    ST.adopt = { bg: '#fff4e6', fg: '#d9480f', border: '#d9480f' }; ST.mart = { bg: '#ffcc00', fg: '#c1121f' };
    // ---- 대형마트 ----
    function martBlock(b) {
      const I = b.in, x0 = I.x0 + 4, x1 = I.x1 - 4, z0 = I.z0 + 4, z1 = z0 + 58;
      const H = building(x0, z0, x1, z1, SLAB + 13, FA.officeWarm, { ground: SF.light, gh: 5, rooftop: 'box' });
      const fr = { fx: (x0 + x1) / 2, fz: z1, rot: 0, w: x1 - x0 };
      const p = door('mart', 'mart_1', '하루마트', fr.fx, fr.fz, 0, {});
      sign('하루마트', { bg: '#ffcc00', fg: '#c1121f', size: 0.72 }, fr.fx, H - 3.5, fr.fz, 0, 22, { off: 0.1 });
      sign('하루마트', { bg: '#ffcc00', fg: '#c1121f', size: 0.72 }, x0, H - 3.5, (z0 + z1) / 2, -HP, 18, { off: 0.1 });
      D.add(HC.geo.box, M.yellow, fr.fx, SLAB + 5.4, z1 + 2.5, 0, 26, 0.4, 5);
      B.add(quadGeo((x1 - x0) / 10, 3), M.parking, fr.fx, SLAB + 0.02, (z1 + I.z1) / 2 + 1, PI, x1 - x0, 1, I.z1 - z1 - 6, NOSH);
      for (let k = 0; k < 30; k++) if (R() < 0.55) carDecor(x0 + 1.25 + (k % 15) * 2.5 * 2.3, z1 + 12 + Math.floor(k / 15) * 12, k < 15 ? PI : 0);
      atm(fr.fx + 15, z1, 0, false);
      clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: '하루마트', x: p.x, z: p.z, prio: 3 });
    }
    // ---- 자동차 전시장 ----
    function motorsBlock(b) {
      const I = b.in, x0 = I.x0 + 6, x1 = I.x1 - 6, z0 = I.z0 + 4, z1 = z0 + 34, H = SLAB + 9;
      B.add(quadGeo((x1 - x0) / 4, (z1 - z0) / 4), M.tile, (x0 + x1) / 2, SLAB + 0.03, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, NOSH);
      B.add(uvBox(x1 - x0 + 0.6, 1.2, z1 - z0 + 0.6, 8), M.white, (x0 + x1) / 2, H + 0.6, (z0 + z1) / 2);
      S.add(HC.geo.box, M.snow, (x0 + x1) / 2, H + 1.28, (z0 + z1) / 2, 0, x1 - x0 + 0.6, 0.14, z1 - z0 + 0.6);
      for (const [px, pz, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.1], [(x0 + x1) / 2, z1, x1 - x0, 0.1], [x0, (z0 + z1) / 2, 0.1, z1 - z0], [x1, (z0 + z1) / 2, 0.1, z1 - z0]]) {
        D.add(HC.geo.box, M.glass, px, SLAB + (H - SLAB) / 2, pz, 0, w, H - SLAB, d, NOSH);
      }
      for (let k = 0; k <= 8; k++) { const x = x0 + (x1 - x0) * k / 8; D.add(HC.geo.box, M.metal, x, (H + SLAB) / 2, z0, 0, 0.3, H - SLAB, 0.3); D.add(HC.geo.box, M.metal, x, (H + SLAB) / 2, z1, 0, 0.3, H - SLAB, 0.3); }
      C.add(x0, x1, 0, H + 1.2, z0, z0 + 0.3); C.add(x0, x1, 0, H + 1.2, z1 - 0.3, z1); C.add(x0, x0 + 0.3, 0, H + 1.2, z0, z1); C.add(x1 - 0.3, x1, 0, H + 1.2, z0, z1);
      const cols = [0xd62828, 0x1d3557, 0xf1faee, 0x111111, 0xf4a261, 0x2a9d8f];
      for (let k = 0; k < 6; k++) carDecor(x0 + 10 + k * ((x1 - x0 - 20) / 5), (z0 + z1) / 2 + (k % 2 ? 6 : -4), 0.5 + k * 0.4, cols[k], SLAB + 0.03, false);
      const fr = { fx: (x0 + x1) / 2, fz: z0, rot: PI, w: x1 - x0 };
      const p = door('motors', 'motors_1', '하루모터스 전시장', fr.fx, fr.fz, PI, {});
      sign('하루모터스', { bg: '#111111', fg: '#ffffff', border: '#c0c0c0' }, fr.fx, H + 0.6, fr.fz, PI, 12, { off: 0.4 });
      // 야외 전시
      B.add(quadGeo((x1 - x0) / 10, 4), M.parking, (x0 + x1) / 2, SLAB + 0.02, (z1 + I.z1) / 2, 0, x1 - x0, 1, I.z1 - z1 - 4, NOSH);
      for (let k = 0; k < 24; k++) carDecor(x0 + 1.25 + (k % 12) * 2.5 * 3.1, z1 + 10 + Math.floor(k / 12) * 18, k < 12 ? 0 : PI);
      for (let k = 0; k < 6; k++) { D.add(HC.geo.cyl, M.metal, x0 + k * 16, SLAB + 3, z1 + 3, 0, 0.1, 6, 0.1); D.add(HC.geo.box, [M.red, M.blue, M.yellow][k % 3], x0 + k * 16, SLAB + 5, z1 + 3, 0, 0.05, 2, 0.8); }
      clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: '하루모터스', x: p.x, z: p.z, prio: 3 });
    }
    // ---- 소방서 / 입양센터 (나머지는 빌라) ----
    function fireBlock(b) {
      const I = b.in, x0 = I.x0 + 10, x1 = x0 + 40, z1 = I.z1 - 12, z0 = z1 - 22;
      b.reserve.push({ x0: x0 - 4, x1: x1 + 4, z0, z1: I.z1 });
      const H = building(x0, z0, x1, z1, SLAB + 4 * 3.6, FA.brick, { rooftop: 'stair' });
      for (let k = 0; k < 3; k++) { D.add(HC.geo.box, M.red, x0 + 8 + k * 9, SLAB + 2.4, z1 + 0.06, 0, 7, 4.8, 0.1, NOSH); carDecor(x0 + 8 + k * 9, z1 + 5, 0, 0xc1121f, SLAB, true); }
      const p = door('fire', 'fire_1', '하루소방서', x1 - 4, z1, 0, {});
      sign('하루소방서', ST.fire, (x0 + x1) / 2, H - 2, z1, 0, 12);
      B.add(quadGeo(4, 1.2), M.concrete, (x0 + x1) / 2, SLAB + 0.03, (z1 + I.z1) / 2, 0, x1 - x0, 1, I.z1 - z1, NOSH);
      clearSpots.push([p.x, p.z, 3], [(x0 + x1) / 2, I.z1 + 2, 18]); landmarks.push({ name: '하루소방서', x: p.x, z: p.z, prio: 3 });
      genericBlock(b, 'villa');
    }
    // ---- 교도소 ----
    function prisonBlock(b) {
      const I = b.in, wallH = 5.5;
      const wall = (x0, z0, x1, z1) => { D.add(HC.geo.box, M.concrete, (x0 + x1) / 2, SLAB + wallH / 2, (z0 + z1) / 2, 0, Math.max(0.6, x1 - x0), wallH, Math.max(0.6, z1 - z0)); C.add(Math.min(x0, x1) - 0.3, Math.max(x0, x1) + 0.3, 0, wallH + 0.5, Math.min(z0, z1) - 0.3, Math.max(z0, z1) + 0.3); };
      const wx0 = I.x0 + 6, wx1 = I.x1 - 6, wz0 = I.z0 + 6, wz1 = I.z1 - 14;
      wall(wx0, wz0, wx1, wz0); wall(wx0, wz0, wx0, wz1); wall(wx1, wz0, wx1, wz1); wall(wx0, wz1, wx1, wz1);
      // 철조망 · 감시탑
      for (const [x, z] of [[wx0, wz0], [wx1, wz0], [wx0, wz1], [wx1, wz1]]) {
        D.add(HC.geo.box, M.concrete, x, SLAB + 5, z, 0, 2.6, 10, 2.6);
        D.add(HC.geo.box, M.darkMetal, x, SLAB + 10.6, z, 0, 3.4, 1.4, 3.4);
        C.add(x - 1.4, x + 1.4, 0, 11, z - 1.4, z + 1.4);
      }
      D.add(HC.geo.box, M.darkMetal, (wx0 + wx1) / 2, SLAB + wallH + 0.4, wz1, 0, wx1 - wx0, 0.8, 0.15);
      // 본관 (담장 안) — 정문은 남쪽 담장에 붙어 있음
      const bx0 = (wx0 + wx1) / 2 - 18, bx1 = (wx0 + wx1) / 2 + 18, bz1 = wz1 - 0.4, bz0 = bz1 - 20;
      const H = building(bx0, bz0, bx1, bz1, SLAB + 4.5 + 2 * 3.6, FA.office, { ground: SF.light, gh: 4.5 });
      const cxp = (wx0 + wx1) / 2;
      // 정문 (담장 바깥쪽에서 들어가는 문)
      D.add(HC.geo.box, M.darkMetal, cxp, SLAB + 2, wz1 + 0.35, 0, 5, 4, 0.2);
      const p = door('prison', 'prison_1', '하루교도소', cxp, wz1 + 0.3, 0, {});
      sign('하루교도소', { bg: '#334155', fg: '#ffffff' }, cxp, SLAB + 6.4, wz1 + 0.35, 0, 10, { back: true });
      clearSpots.push([p.x, p.z, 5]); landmarks.push({ name: '하루교도소', x: p.x, z: p.z, prio: 3 });
      // 총포사 (교도소 앞 오른쪽)
      { const gx1 = I.x1 - 4, gx0 = gx1 - 16, gz1 = I.z1 - 1, gz0 = wz1 + 2;
        building(gx0, gz0, gx1, gz1, SLAB + 4.4, FA.brick, { ground: SF.dark || SF.light, gh: 4.4 });
        shop('gunshop', '하루 총포사', { fx: (gx0 + gx1) / 2, fz: gz1, rot: 0, w: 16 }, SLAB + 3.8, 8); }
      // 탈옥 땅굴이 나오는 곳: 북쪽 담장 바깥
      PRISON_OUT = { x: cxp + 8, z: I.z0 + 2.5 };
    }
    // ---- 군부대 ----
    function militaryBlock(b) {
      const I = b.in, wallH = 2.6, gate = 12, MIL = { bg: '#3f4f2a', fg: '#f5f0d8', border: '#c9b458' };
      const wall = (x0, z0, x1, z1) => { D.add(HC.geo.box, M.concrete, (x0 + x1) / 2, SLAB + wallH / 2, (z0 + z1) / 2, 0, Math.max(0.4, x1 - x0), wallH, Math.max(0.4, z1 - z0)); C.add(Math.min(x0, x1) - 0.2, Math.max(x0, x1) + 0.2, 0, wallH + 0.2, Math.min(z0, z1) - 0.2, Math.max(z0, z1) + 0.2); };
      wall(I.x0, I.z0, I.x1, I.z0); wall(I.x0, I.z0, I.x0, I.z1); wall(I.x1, I.z0, I.x1, I.z1);
      wall(I.x0, I.z1, b.cx - gate / 2, I.z1); wall(b.cx + gate / 2, I.z1, I.x1, I.z1);
      // 정문 · 위병소
      for (const k of [-1, 1]) D.add(HC.geo.box, M.darkMetal, b.cx + k * (gate / 2 + 0.4), SLAB + 1.8, I.z1, 0, 0.8, 3.6, 0.8);
      sign('하루 육군 제7사단', MIL, b.cx, SLAB + 4.3, I.z1 + 0.4, 0, 12, { back: true });
      building(b.cx + gate / 2 + 2, I.z1 - 6, b.cx + gate / 2 + 6, I.z1 - 1.5, SLAB + 3, FA.brick, { ground: SF.light, gh: 3 });
      // 본부 건물
      const hx0 = b.cx - 26, hx1 = b.cx + 26, hz0 = I.z0 + 8, hz1 = hz0 + 22;
      const H = building(hx0, hz0, hx1, hz1, SLAB + 4.2 + 2 * 3.4, FA.brick, { ground: SF.light, gh: 4.2 });
      const p = door('military', 'military_1', '하루 육군 제7사단 본부', b.cx, hz1, 0, {});
      sign('제7사단 본부', MIL, b.cx, H - 2, hz1, 0, 14);
      // 연병장 · 국기 게양대
      B.add(quadGeo(6, 3), M.concrete, b.cx, SLAB + 0.02, (hz1 + I.z1) / 2 - 4, 0, 60, 1, 30, NOSH);
      D.add(HC.geo.cyl, M.metal, b.cx - 20, SLAB + 6, hz1 + 6, 0, 0.12, 12, 0.12);
      D.add(HC.geo.box, M.white, b.cx - 19.1, SLAB + 11.2, hz1 + 6, 0, 1.8, 1.2, 0.03);
      // 막사 2동 · 군용 트럭 · 모래주머니
      for (const k of [-1, 1]) building(b.cx + k * 36 - 7, hz1 + 4, b.cx + k * 36 + 7, hz1 + 30, SLAB + 3.2 + 3.2, FA.office, { ground: SF.light, gh: 3.2 });
      for (let k = 0; k < 4; k++) carDecor(b.cx + 14 + k * 3.4, I.z1 - 14, PI, 0x4b5320, SLAB, true);
      for (let k = 0; k < 6; k++) D.add(HC.geo.box, M.sand || M.concrete, b.cx - 6 + k * 0.9, SLAB + 0.35, I.z1 - 3, 0, 0.85, 0.7, 0.5);
      clearSpots.push([p.x, p.z, 4], [b.cx, I.z1 + 2, 8]); landmarks.push({ name: '하루 육군 부대', x: p.x, z: p.z, prio: 3 });
    }
    function adoptBlock(b) {
      const I = b.in, x0 = I.x0 + 10, x1 = x0 + 32, z1 = I.z1, z0 = z1 - 16;
      b.reserve.push({ x0: x0 - 3, x1: x1 + 12, z0: z0 - 28, z1 });
      const H = building(x0, z0, x1, z1, SLAB + 4.2 + 3, FA.villaWhite, { ground: SF.wood, gh: 4.2, roof: M.roofGreen });
      shop('adopt', '포근 동물입양센터', { fx: (x0 + x1) / 2, fz: z1, rot: 0, w: 32 }, SLAB + 5.2, 10);
      // 뒷마당 운동장 + 개집
      const yz0 = z0 - 26, yz1 = z0 - 1;
      grassPatch(x0, x1 + 10, yz0, yz1);
      fenceLine(x0, yz0, x1 + 10, yz0, 1.3, M.woodLight); fenceLine(x0, yz0, x0, yz1, 1.3, M.woodLight); fenceLine(x1 + 10, yz0, x1 + 10, z1, 1.3, M.woodLight);
      for (let k = 0; k < 4; k++) { const hx = x0 + 5 + k * 8, hz = yz0 + 5; D.add(HC.geo.box, [M.red, M.blue, M.yellow, M.green][k], hx, SLAB + 0.6, hz, 0, 1.6, 1.2, 1.6); D.add(prismGeo, M.wood, hx, SLAB + 1.2, hz, 0, 1.9, 0.8, 1.9); }
      landmarks.push({ name: '포근 동물입양센터', x: (x0 + x1) / 2, z: z1, prio: 3 });
      genericBlock(b, 'villa');
    }
    // ---- 전망대 타워 ----
    const towerAnim = {};
    function observatoryBlock(b) {
      const I = b.in, cx = b.cx, cz = b.cz - 6;
      const cyl = (r, h, seg) => new T.CylinderGeometry(r, r, h, seg || 24);
      B.add(cylUV(22, 22, 12, 32, FA.glassBlue.tu, FA.glassBlue.tv), FA.glassBlue.m, cx, SLAB + 6, cz, 0, 1, 1, 1);
      B.add(cyl(23, 0.8), M.white, cx, SLAB + 12.4, cz, 0, 1, 1, 1);
      C.add(cx - 18, cx + 18, 0, SLAB + 12.8, cz - 18, cz + 18);
      B.add(new T.CylinderGeometry(6, 8.5, 220, 16), M.offwhite, cx, SLAB + 12 + 110, cz, 0, 1, 1, 1);
      B.add(new T.CylinderGeometry(15, 11, 6, 24), M.white, cx, 228, cz, 0, 1, 1, 1);
      B.add(cylUV(16, 16, 12, 24, FA.glassDark.tu, FA.glassDark.tv), FA.glassDark.m, cx, 237, cz, 0, 1, 1, 1);
      B.add(new T.CylinderGeometry(12, 16.5, 4, 24), M.white, cx, 245, cz, 0, 1, 1, 1);
      B.add(new T.CylinderGeometry(1.2, 3, 50, 12), M.metal, cx, 272, cz, 0, 1, 1, 1);
      D.add(HC.geo.sphere, M.redLight, cx, 298, cz, 0, 1.4, 1.4, 1.4);
      for (let k = 0; k < 4; k++) D.add(HC.geo.sphere, M.redLight, cx + Math.cos(k * HP) * 16.6, 243, cz + Math.sin(k * HP) * 16.6, 0, 0.8, 0.8, 0.8);
      S.add(new T.CylinderGeometry(12.2, 16.6, 4.1, 24), M.snow, cx, 245.15, cz, 0, 1, 1, 1);
      C.add(cx - 6, cx + 6, 0, 240, cz - 6, cz + 6);
      const p = door('observatory', 'observatory_1', '하루타워 전망대', cx, cz + 22, 0, {});
      sign('하루타워', { bg: '#0d1b2a', fg: '#ffffff', border: '#9fb3c4' }, cx, SLAB + 9.5, cz + 22.2, 0, 12, { off: 0.1 });
      sign('하루타워', { bg: '#0d1b2a', fg: '#e8f1ff' }, cx, 236, cz + 16.1, 0, 16, { board: false, off: 0.05 });
      sign('하루타워', { bg: '#0d1b2a', fg: '#e8f1ff' }, cx, 236, cz - 16.1, PI, 16, { board: false, off: 0.05 });
      clearSpots.push([p.x, p.z, 5]); landmarks.push({ name: '하루타워', x: p.x, z: p.z, prio: 5 });
      plazaTrees(b, null, 8);
      for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + 0.3; bench(cx + Math.cos(a) * 30, cz + Math.sin(a) * 30, -a + HP + PI); }
      vending(cx + 26, cz + 26, PI);
    }
    // ---- 영화관 ----
    function cinemaBlock(b) {
      const I = b.in, x0 = I.x0 + 6, x1 = I.x1 - 6, z0 = I.z0 + 6, z1 = I.z1 - 26;
      const H = building(x0, z0, x1, z1, SLAB + 26, FA.glassDark, { ground: SF.dark, gh: 5, rooftop: 'box' });
      const fr = { fx: (x0 + x1) / 2, fz: z1, rot: 0, w: x1 - x0 };
      const p = door('cinema', 'cinema_1', '별빛시네마', fr.fx, fr.fz, 0, {});
      sign('별빛시네마', { bg: '#14002b', fg: '#ffd84d', border: '#ffd84d', grad: true }, fr.fx, H - 5, fr.fz, 0, 26, { off: 0.12 });
      const posters = ['우주 고양이', '바다의 노래', '하루의 기적', '용감한 우리'];
      posters.forEach((t, k) => sign(t + '\n상영중', { bg: ['#264653', '#e76f51', '#2a9d8f', '#6d597a'][k], fg: '#ffffff' }, fr.fx - 30 + k * 20 - (k > 1 ? 0 : 0), SLAB + 10, fr.fz, 0, 7, { h: 9, off: 0.1 }));
      sign('별빛시네마', { bg: '#14002b', fg: '#ffd84d' }, x1, H - 5, (z0 + z1) / 2, HP, 18, { off: 0.1 });
      clearSpots.push([p.x, p.z, 4]); landmarks.push({ name: '별빛시네마', x: p.x, z: p.z, prio: 3 });
      for (let k = 0; k < 6; k++) bench(fr.fx - 30 + k * 12, I.z1 - 8, PI);
      plazaTrees(b, null, 6);
      vending(x1 - 4, z1 + 4, 0);
    }
    // ---- 대형 쇼핑몰 ----
    function mallBlock(b) {
      const I = b.in, x0 = I.x0 + 4, x1 = I.x1 - 6, z0 = I.z0 + 8, z1 = I.z1 - 8;
      const H = building(x0, z0, x1, z1, SLAB + 5.5 + 3 * 6, FA.glassTeal, { ground: SF.light, gh: 5.5, rooftop: 'box' });
      const fr = { fx: x1, fz: b.cz, rot: HP, w: z1 - z0 };
      // 아트리움
      B.add(uvBox(6, 16, 30, 3, 4), FA.glassBlue.m, x1 + 3, SLAB + 8, b.cz, 0, 1, 1, 1); C.add(x1, x1 + 6, 0, SLAB + 16, b.cz - 15, b.cz + 15);
      const p = door('mall', 'mall_1', '하루스퀘어 몰', x1 + 6, b.cz, HP, {});
      sign('하루스퀘어 몰', { bg: '#ffffff', fg: '#d63384', size: 0.66 }, x1 + 6, SLAB + 13, b.cz, HP, 18, { off: 0.1 });
      sign('하루스퀘어 몰', { bg: '#ffffff', fg: '#d63384', size: 0.66 }, x0, H - 5, b.cz, -HP, 30, { off: 0.1 });
      sign('하루스퀘어', { bg: '#ffffff', fg: '#d63384', size: 0.66 }, (x0 + x1) / 2, H - 5, z0, PI, 24, { off: 0.1 });
      sign('하루스퀘어', { bg: '#ffffff', fg: '#d63384', size: 0.66 }, (x0 + x1) / 2, H - 5, z1, 0, 24, { off: 0.1 });
      const brands = ['모던걸', '스포츠하루', '키즈랜드', '북스토리', '푸드코트', '리빙하우스', '뷰티샵 하루', '슈즈갤러리'];
      brands.forEach((t, k) => { const zz = z0 + 14 + k * ((z1 - z0 - 28) / 7); if (Math.abs(zz - b.cz) > 18) sign(t, decorSt(t), x1, SLAB + 9, zz, HP, 7, { off: 0.1 }); });
      clearSpots.push([p.x, p.z, 5]); landmarks.push({ name: '하루스퀘어', x: p.x, z: p.z, prio: 4 });
      for (const zz of [I.z0 + 3, I.z1 - 3]) for (let k = 0; k < 7; k++) tree(x0 + 6 + k * 14, zz, 'street');
      for (let k = 0; k < 4; k++) bench(I.x1 - 2.5, b.cz - 30 + k * 20 + (k > 1 ? 20 : 0) - 10, HP);
    }
    // ---- 주유소 ----
    let gasN = 0;
    function buildGas(s) {
      const { x0, x1, z0, z1, N, Wc } = s;
      B.add(quadGeo((x1 - x0) / 8, (z1 - z0) / 8), M.concrete, (x0 + x1) / 2, SLAB + 0.03, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, NOSH);
      const ccx = Wc ? x0 + 17 : x1 - 17, ccz = N ? z0 + 13 : z1 - 13;
      B.add(HC.geo.box, M.white, ccx, SLAB + 6, ccz, 0, 26, 0.8, 16);
      D.add(HC.geo.box, M.red, ccx, SLAB + 6, ccz, 0, 26.1, 0.3, 16.1, NOSH);
      S.add(HC.geo.box, M.snow, ccx, SLAB + 6.47, ccz, 0, 26, 0.12, 16);
      for (const [a, c] of [[-10, -5], [10, -5], [-10, 5], [10, 5]]) { D.add(HC.geo.box, M.white, ccx + a, SLAB + 3, ccz + c, 0, 0.6, 6, 0.6); C.add(ccx + a - 0.3, ccx + a + 0.3, 0, 6, ccz + c - 0.3, ccz + c + 0.3); }
      gasN++;
      for (const ia of [-6, 6]) {
        D.add(HC.geo.box, M.concrete, ccx + ia, SLAB + 0.12, ccz, 0, 1.6, 0.24, 7);
        for (const ic of [-2, 2]) {
          const px = ccx + ia, pz = ccz + ic;
          D.add(HC.geo.box, M.offwhite, px, SLAB + 1.0, pz, 0, 0.8, 1.8, 1.0); D.add(HC.geo.box, M.glassDark, px, SLAB + 1.4, pz, 0, 0.84, 0.5, 0.6, NOSH);
          D.add(HC.geo.box, M.red, px, SLAB + 1.95, pz, 0, 0.84, 0.2, 1.04, NOSH);
          C.add(px - 0.4, px + 0.4, 0, 2, pz - 0.5, pz + 0.5);
          for (const sd of [-1, 1]) P('gas', s.name + ' 주유기', px + sd * 2.0, SLAB, pz, sd > 0 ? HP : -HP, { station: 'gas_' + gasN, name: s.name }, 1.6);
        }
      }
      sign(s.name, { bg: '#c1121f', fg: '#ffffff' }, ccx, SLAB + 6, N ? ccz + 8.05 : ccz - 8.05, N ? 0 : PI, 9, { board: false, off: 0.02 });
      sign(s.name, { bg: '#c1121f', fg: '#ffffff' }, ccx, SLAB + 6, N ? ccz - 8.05 : ccz + 8.05, N ? PI : 0, 9, { board: false, off: 0.02 });
      // 가격 기둥
      const gx = Wc ? x0 + 2 : x1 - 2, gz = N ? z1 - 3 : z0 + 3;
      D.add(HC.geo.box, M.darkMetal, gx, SLAB + 3.5, gz, 0, 0.5, 7, 0.5);
      sign(s.name.replace('주유소', '') + '\n휘발유 1,689\n경유 1,559', { bg: '#1b1b1b', fg: '#ffde59' }, gx, SLAB + 5.5, gz, N ? PI : 0, 2.6, { h: 2.6, back: true });
      // 편의점 매장
      const kx0 = Wc ? x1 - 16 : x0, kx1 = kx0 + 16, kz0 = N ? z1 - 11 : z0, kz1 = kz0 + 11;
      building(kx0, kz0, kx1, kz1, SLAB + 4.5, FA.office, { ground: SF.light, gh: 4.5, ledge: false });
      const fr = { fx: (kx0 + kx1) / 2, fz: N ? kz0 : kz1, rot: N ? PI : 0, w: 16 };
      shop('conv', s.convName, fr, SLAB + 3.9, 6, { gas: true });
      landmarks.push({ name: s.name, x: ccx, z: ccz, prio: 3 });
      clearSpots.push([(x0 + x1) / 2, N ? z0 - 2.5 : z1 + 2.5, 22], [Wc ? x0 - 2.5 : x1 + 2.5, (z0 + z1) / 2, 18]);
    }
    // ---- 지하철 입구 ----
    function buildSubway(s) {
      const x = s.x0 + 2, z = s.z0 + 5, rot = s.N ? PI : 0, dz = s.N ? -1 : 1;
      D.add(HC.geo.box, M.darkMetal, x - 2, SLAB + 1.4, z, 0, 0.12, 2.8, 10); D.add(HC.geo.box, M.darkMetal, x + 2, SLAB + 1.4, z, 0, 0.12, 2.8, 10);
      D.add(HC.geo.box, M.glass, x - 2, SLAB + 1.4, z, 0, 0.05, 2.6, 9.8, NOSH); D.add(HC.geo.box, M.glass, x + 2, SLAB + 1.4, z, 0, 0.05, 2.6, 9.8, NOSH);
      D.add(HC.geo.box, M.glass, x, SLAB + 2.9, z, 0, 4.4, 0.1, 10.2, NOSH);
      D.add(HC.geo.box, M.darkMetal, x, SLAB + 2.85, z - dz * 5, 0, 4.2, 2.8, 0.2);
      for (let k = 0; k < 8; k++) D.add(HC.geo.box, M.concrete, x, SLAB + 0.02 - k * 0.0, z + dz * (4 - k * 1.0), 0, 3.6, 0.05 + k * 0.0, 0.9, NOSH);
      D.add(HC.geo.box, M.glassDark, x, SLAB + 0.03, z - dz * 1, 0, 3.6, 0.02, 7.5, NOSH);
      C.add(x - 2.1, x - 1.9, 0, 3, z - 5, z + 5); C.add(x + 1.9, x + 2.1, 0, 3, z - 5, z + 5); C.add(x - 2, x + 2, 0, 3, Math.min(z - dz * 5, z - dz * 4.8), Math.max(z - dz * 5, z - dz * 4.8));
      sign(s.station, { bg: '#1d4ed8', fg: '#ffffff', icon: '역', iconBg: '#ffffff', iconFg: '#1d4ed8' }, x, SLAB + 3.4, z + dz * 5, rot, 3.6, { back: true });
      P('subway', s.station + ' 입구', x, SLAB, z + dz * 5.6, rot, { station: s.station, type: 'subway' }, 2.2);
      clearSpots.push([x, z + dz * 6.5, 3]); landmarks.push({ name: s.station, x, z, prio: 4 });
    }

    // ---------------- 블록 만들기 ----------------
    for (const s of stations) buildGas(s);
    for (const s of subways) buildSubway(s);
    for (const b of blocks) {
      switch (b.type) {
        case 'villa': if (b.key === '2,3') oneroomBlock(b); genericBlock(b, 'villa'); break;
        case 'commercial': case 'mixed': case 'beach': genericBlock(b, b.type); break;
        case 'house': houseBlock(b); break;
        case 'cbd': cbdBlock(b); break;
        case 'casino': cbdBlock(b, { hotel: true }); break;
        case 'park': parkBlock(b, { '3,0': '북쪽숲공원', '3,6': '하루중앙공원', '3,9': '바다마을공원', '5,8': '강변소공원' }[b.key], b.key === '3,6'); break;
        case 'hospital': hospitalBlock(b); break;
        case 'school': schoolBlock(b); break;
        case 'library': libraryBlock(b); break;
        case 'civic': civicBlock(b); break;
        case 'mart': martBlock(b); break;
        case 'motors': motorsBlock(b); break;
        case 'fire': fireBlock(b); break;
        case 'military': militaryBlock(b); break;
        case 'prison': prisonBlock(b); break;
        case 'adopt': adoptBlock(b); break;
        case 'observatory': observatoryBlock(b); break;
        case 'cinema': cinemaBlock(b); break;
        case 'mall': mallBlock(b); break;
        case 'aptA': aptBlock(b, '하루숲 아파트', 'apt_haru', '#2f6b3a'); break;
        case 'aptB': aptBlock(b, '물빛마을 아파트', 'apt_mulbit', '#1f5f8b'); break;
        case 'amuse': case 'waterpark': break; // 아래에서
      }
    }

    // =====================================================================
    //  놀이공원 (하루랜드)
    // =====================================================================
    const dyn = new T.Group(); dyn.name = 'rides'; group.add(dyn);
    function meshOf(parts, mat) { const m = new T.Mesh(mergeParts(parts), mat); m.castShadow = true; m.receiveShadow = true; return m; }
    function amusePark(b) {
      const I = b.in;
      B.add(quadGeo((I.x1 - I.x0) / 4, (I.z1 - I.z0) / 4), stdMat({ map: TX.paver, color: 0xf0d9c8 }), b.cx, SLAB + 0.02, b.cz, 0, I.x1 - I.x0, 1, I.z1 - I.z0, NOSH);
      const gx = 590;
      fenceLine(I.x0, I.z0, I.x1, I.z0, 2.2, M.fence); fenceLine(I.x0, I.z0, I.x0, I.z1, 2.2, M.fence); fenceLine(I.x1, I.z0, I.x1, I.z1, 2.2, M.fence);
      fenceLine(I.x0, I.z1, I.x1, I.z1, 2.2, M.fence, [[gx - 7, gx + 7]]);
      // 정문 아치
      for (const k of [-1, 1]) { B.add(HC.geo.box, M.pink, gx + k * 7.5, SLAB + 4.5, I.z1, 0, 1.6, 9, 1.6); C.add(gx + k * 7.5 - 0.8, gx + k * 7.5 + 0.8, 0, 9, I.z1 - 0.8, I.z1 + 0.8); }
      B.add(HC.geo.box, M.purple, gx, SLAB + 9.5, I.z1, 0, 17, 1.6, 1.8);
      sign('하루랜드', { bg: '#7a4bc4', fg: '#fff35c', border: '#ff9ad5', grad: true }, gx, SLAB + 9.5, I.z1 + 0.9, 0, 12, { board: false, off: 0.05 });
      sign('하루랜드', { bg: '#7a4bc4', fg: '#fff35c', border: '#ff9ad5', grad: true }, gx, SLAB + 9.5, I.z1 - 0.9, PI, 12, { board: false, off: 0.05 });
      // 매표소
      building(gx + 10, I.z1 - 6, gx + 18, I.z1, SLAB + 3.4, FA.villaWhite, { ground: SF.light, gh: 3.25, rooftop: 'none', ledge: false });
      const p = door('amuse', 'amuse_1', '하루랜드 매표소', gx + 14, I.z1, 0, {});
      sign('매표소', { bg: '#ff6fae', fg: '#ffffff' }, gx + 14, SLAB + 3.0, I.z1, 0, 3.2);
      clearSpots.push([p.x, p.z, 4], [gx, I.z1 + 3, 8]); landmarks.push({ name: '하루랜드', x: gx, z: I.z1, prio: 5 });
      // ---- 관람차 ----
      const fx = 642, fz = -612, fy = SLAB + 37, FR = 30;
      const wheel = new T.Group(); wheel.position.set(fx, fy, fz); dyn.add(wheel);
      const rimParts = [], spokeParts = [];
      for (const dz of [-1.3, 1.3]) rimParts.push([new T.TorusGeometry(FR, 0.35, 6, 64), 0, 0, dz]);
      for (const dz of [-1.3, 1.3]) rimParts.push([new T.TorusGeometry(FR * 0.55, 0.2, 5, 48), 0, 0, dz]);
      for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; for (const dz of [-1.3, 1.3]) spokeParts.push([HC.geo.box, Math.cos(a) * FR / 2, Math.sin(a) * FR / 2, dz, 0, FR, 0.18, 0.18, 0, a]); spokeParts.push([HC.geo.box, Math.cos(a) * FR, Math.sin(a) * FR, 0, 0, 0.2, 0.2, 2.8]); }
      wheel.add(meshOf(rimParts, M.white)); wheel.add(meshOf(spokeParts, M.metal));
      wheel.add(meshOf([[HC.geo.cyl, 0, 0, 0, 0, 2.6, 4, 2.6, HP]], M.darkMetal));
      const gond = new T.InstancedMesh(mergeParts([[HC.geo.box, 0, -1.6, 0, 0, 2.2, 2.0, 2.2], [new T.CylinderGeometry(1.3, 1.3, 0.25, 12), 0, -0.45, 0]]), HC.mat(0xffffff, { rough: 0.5 }), 16);
      const gcols = [0xff5d8f, 0x4cc9f0, 0xffd166, 0x06d6a0, 0x9b5de5, 0xf15bb5, 0x00bbf9, 0xfee440];
      for (let k = 0; k < 16; k++) gond.setColorAt(k, _c.set(gcols[k % 8]));
      gond.frustumCulled = false; gond.castShadow = true; dyn.add(gond);
      for (const s of [-1, 1]) for (const dz of [-4, 4]) { // A자 다리
        const bx = fx + s * 16, len = Math.hypot(16, fy - SLAB), ang = Math.atan2(16, fy - SLAB);
        B.add(HC.geo.box, M.white, (fx + bx) / 2, (fy + SLAB) / 2, fz + dz * 0.9, 0, 1.0, len, 1.0, { rotZ: s * ang });
      }
      C.add(fx - 18, fx - 14, 0, 6, fz - 5, fz + 5); C.add(fx + 14, fx + 18, 0, 6, fz - 5, fz + 5);
      B.add(HC.geo.box, M.concrete, fx, SLAB + 0.4, fz + 5, 0, 10, 0.8, 5); C.add(fx - 5, fx + 5, 0, SLAB + 0.8, fz + 2.5, fz + 7.5, 'walk');
      P('ride', '대관람차', fx, SLAB, fz + 9, PI, { ride: 'ferris', park: 'amuse_1' }, 3);
      sign('대관람차', { bg: '#ffffff', fg: '#7a4bc4' }, fx + 7, SLAB + 3, fz + 8, 0, 4, { back: true });
      anim.push((dt, t) => {
        const a0 = t * 0.045;
        wheel.rotation.z = a0;
        for (let k = 0; k < 16; k++) { const a = a0 + k / 16 * PI * 2; gond.setMatrixAt(k, mat4(fx + Math.cos(a) * FR, fy + Math.sin(a) * FR, fz, 0, 1)); }
        gond.instanceMatrix.needsUpdate = true;
      });
      // ---- 롤러코스터 ----
      const cp = [[505, 1.4, -572], [505, 1.4, -605], [507, 14, -632], [516, 31, -655], [540, 33, -664], [562, 14, -655], [575, 24, -632], [594, 9, -612], [596, 18, -585], [580, 8, -566], [556, 12, -560], [530, 4, -560]];
      const curve = new T.CatmullRomCurve3(cp.map((q) => new T.Vector3(q[0], q[1] + SLAB, q[2])), true, 'catmullrom', 0.5);
      rideCurves.coaster = curve;
      const N = 260, L = [], Rr = [], up = new T.Vector3(0, 1, 0);
      const ties = [];
      for (let k = 0; k < N; k++) {
        const u = k / N, p0 = curve.getPointAt(u), tg = curve.getTangentAt(u), sd = new T.Vector3().crossVectors(tg, up).normalize();
        L.push(p0.clone().addScaledVector(sd, 0.6)); Rr.push(p0.clone().addScaledVector(sd, -0.6));
        if (k % 2 === 0) ties.push([HC.geo.box, p0.x, p0.y - 0.15, p0.z, Math.atan2(sd.x, sd.z), 0.25, 0.12, 1.5]);
        if (k % 5 === 0 && p0.y > SLAB + 2) { D.add(HC.geo.cyl, M.white, p0.x, (p0.y + SLAB) / 2 - 0.2, p0.z, 0, 0.4, p0.y - SLAB - 0.4, 0.4); C.add(p0.x - 0.3, p0.x + 0.3, 0, p0.y - 0.6, p0.z - 0.3, p0.z + 0.3); }
      }
      const railMat = HC.mat(0xe63946, { rough: 0.4, metal: 0.4 });
      dyn.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(L, true), 500, 0.14, 5, true), railMat));
      dyn.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Rr, true), 500, 0.14, 5, true), railMat));
      dyn.add(meshOf(ties.map((q) => [q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]]), M.darkMetal));
      const cars = [];
      for (let k = 0; k < 4; k++) { const m = meshOf([[HC.geo.box, 0, 0.55, 0, 0, 1.7, 0.8, 2.3], [HC.geo.box, 0, 1.05, -0.9, 0, 1.7, 0.6, 0.3]], [M.yellow, M.blue, M.yellow, M.blue][k]); dyn.add(m); cars.push(m); }
      const _p = new T.Vector3(), _t2 = new T.Vector3();
      rideCurves.coasterCars = cars;
      anim.push((dt, t) => {
        if (rideCurves.coasterRiding) return; // 플레이어가 타는 중이면 main.js 가 열차를 움직임
        const u0 = (t * 0.022) % 1;
        cars.forEach((m, k) => { const u = (u0 - k * 0.0095 + 1) % 1; curve.getPointAt(u, _p); curve.getTangentAt(u, _t2); m.position.copy(_p); m.lookAt(_p.x + _t2.x, _p.y + _t2.y, _p.z + _t2.z); });
      });
      // 승강장
      B.add(HC.geo.box, M.concrete, 499.5, SLAB + 0.5, -590, 0, 5, 1, 34); C.add(497, 502, 0, SLAB + 1, -607, -573, 'walk');
      B.add(HC.geo.box, M.red, 502, SLAB + 5, -590, 0, 10, 0.4, 36);
      for (const z of [-606, -574]) for (const x of [498, 506]) D.add(HC.geo.cyl, M.white, x, SLAB + 2.5, z, 0, 0.3, 5, 0.3);
      P('ride', '롤러코스터', 494.5, SLAB, -590, -HP, { ride: 'coaster', park: 'amuse_1' }, 3);
      sign('번개 롤러코스터', { bg: '#e63946', fg: '#ffffff' }, 502, SLAB + 5.9, -572, 0, 8, { back: true });
      // ---- 회전목마 ----
      const kx = 538, kz = -505;
      B.add(HC.geo.cyl, M.white, kx, SLAB + 0.3, kz, 0, 19, 0.6, 19); C.add(kx - 9, kx + 9, 0, SLAB + 0.6, kz - 9, kz + 9, 'walk');
      const caro = new T.Group(); caro.position.set(kx, SLAB + 0.6, kz); dyn.add(caro);
      caro.add(meshOf([[new T.ConeGeometry(10.5, 4, 16), 0, 7.6, 0], [HC.geo.cyl, 0, 5.4, 0, 0, 21, 0.6, 21]], M.red));
      caro.add(meshOf([[new T.ConeGeometry(10.6, 3.9, 16, 1, true), 0, 7.62, 0, PI / 16], [HC.geo.cyl, 0, 2.8, 0, 0, 2.2, 5.6, 2.2]], M.yellow));
      const poles = [], horses = [];
      for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2, x = Math.cos(a) * 6.5, z = Math.sin(a) * 6.5; poles.push([HC.geo.cyl, x, 2.6, z, 0, 0.12, 5.2, 0.12]); horses.push([HC.geo.box, x, 1.4 + (k % 2) * 0.5, z, -a, 0.5, 0.9, 1.7], [HC.geo.box, x + Math.cos(a + HP) * 0.9, 2.1 + (k % 2) * 0.5, z + Math.sin(a + HP) * 0.9, -a, 0.4, 0.8, 0.5]); }
      caro.add(meshOf(poles, M.metal)); caro.add(meshOf(horses, M.white));
      anim.push((dt) => { caro.rotation.y += dt * 0.5; });
      P('ride', '회전목마', kx, SLAB, kz + 12, 0, { ride: 'carousel', park: 'amuse_1' }, 3);
      sign('회전목마', { bg: '#ffd166', fg: '#7a4bc4' }, kx + 6, SLAB + 2.4, kz + 12, 0, 4, { back: true });
      // ---- 자이로드롭 ----
      const dx = 664, dz = -490;
      B.add(HC.geo.cyl, M.white, dx, SLAB + 0.3, dz, 0, 12, 0.6, 12);
      B.add(HC.geo.cyl, M.purple, dx, SLAB + 34, dz, 0, 3, 68, 3); B.add(HC.geo.cyl, M.yellow, dx, SLAB + 69, dz, 0, 4.5, 2.5, 4.5);
      D.add(HC.geo.sphere, M.redLight, dx, SLAB + 71, dz, 0, 1, 1, 1);
      C.add(dx - 1.6, dx + 1.6, 0, SLAB + 70, dz - 1.6, dz + 1.6);
      const ring = meshOf([[new T.CylinderGeometry(4, 4, 1.4, 16, 1, true), 0, 0, 0], [new T.CylinderGeometry(4.6, 4.6, 0.3, 16), 0, -0.6, 0]], M.pink);
      ring.material = HC.mat(0xff5d8f, { side: 'double' });
      ring.position.set(dx, SLAB + 2, dz); dyn.add(ring);
      anim.push((dt, t) => {
        const c = t % 22; let y;
        if (c < 12) y = 2 + 60 * HC.smooth(c / 12); else if (c < 15) y = 62; else if (c < 16.6) { const q = (c - 15) / 1.6; y = 62 - 60 * q * q; } else y = 2;
        ring.position.y = SLAB + y;
      });
      P('ride', '자이로드롭', dx, SLAB, dz + 8, 0, { ride: 'drop', park: 'amuse_1' }, 3);
      sign('하늘 자이로드롭', { bg: '#7a4bc4', fg: '#ffffff' }, dx - 6, SLAB + 2.6, dz + 7, 0, 5, { back: true });
      // ---- 매점 · 벤치 · 나무 ----
      const stalls = [['츄러스', '#f4a261'], ['솜사탕', '#ff9ad5'], ['핫도그', '#e63946'], ['아이스크림', '#4cc9f0']];
      stalls.forEach(([t, c], k) => {
        const x = 560 + k * 26, z = -470;
        B.add(HC.geo.box, M.white, x, SLAB + 1.4, z, 0, 4, 2.8, 3); D.add(prismGeo, HC.mat(parseInt(c.slice(1), 16)), x, SLAB + 2.8, z, HP, 3.6, 1.2, 4.6);
        sign(t, { bg: c, fg: '#ffffff' }, x, SLAB + 2.3, z + 1.5, 0, 3, { off: 0.05, board: false });
        C.add(x - 2, x + 2, 0, 3, z - 1.5, z + 1.5);
      });
      for (let k = 0; k < 8; k++) bench(505 + k * 22, -458, PI);
      for (let k = 0; k < 3; k++) vending(I.x1 - 2, -560 + k * 30, -HP);
      let made = 0, tries = 0;
      while (made < 45 && tries++ < 600) {
        const x = rr(I.x0 + 3, I.x1 - 3), z = rr(I.z0 + 3, I.z1 - 3);
        if (Math.hypot(x - fx, (z - fz) * 2) < 40 || (x < 605 && z < -550) || Math.hypot(x - kx, z - kz) < 15 || Math.hypot(x - dx, z - dz) < 12 || (z > -478 && z < -462) || Math.abs(x - gx) < 12) continue;
        tree(x, z, R() < 0.5 ? 'cherry' : 'park', SLAB); made++;
      }
      for (let k = 0; k < 10; k++) parkLamp(500 + k * 20, -464);
    }
    // =====================================================================
    //  워터파크
    // =====================================================================
    function waterPark(b) {
      const I = b.in;
      B.add(quadGeo((I.x1 - I.x0) / 4, (I.z1 - I.z0) / 4), stdMat({ map: TX.paver, color: 0xf3e6cf }), b.cx, SLAB + 0.02, b.cz, 0, I.x1 - I.x0, 1, I.z1 - I.z0, NOSH);
      const gx = 590;
      fenceLine(I.x0, I.z1, I.x1, I.z1, 2.2, M.fence); fenceLine(I.x0, I.z0, I.x0, I.z1, 2.2, M.fence); fenceLine(I.x1, I.z0, I.x1, I.z1, 2.2, M.fence);
      fenceLine(I.x0, I.z0, I.x1, I.z0, 2.2, M.fence, [[gx - 6, gx + 6]]);
      for (const k of [-1, 1]) { B.add(HC.geo.box, M.teal, gx + k * 6.5, SLAB + 4, I.z0, 0, 1.4, 8, 1.4); C.add(gx + k * 6.5 - 0.7, gx + k * 6.5 + 0.7, 0, 8, I.z0 - 0.7, I.z0 + 0.7); }
      B.add(HC.geo.box, M.blue, gx, SLAB + 8.5, I.z0, 0, 15, 1.4, 1.6);
      sign('물방울 워터파크', { bg: '#0077b6', fg: '#ffffff', border: '#90e0ef', grad: true }, gx, SLAB + 8.5, I.z0 - 0.85, PI, 12, { board: false, off: 0.05 });
      building(gx - 18, I.z0, gx - 9, I.z0 + 6, SLAB + 3.4, FA.villaWhite, { ground: SF.light, gh: 3.25, rooftop: 'none', ledge: false });
      const p = door('waterpark', 'waterpark_1', '물방울 워터파크 매표소', gx - 13.5, I.z0, PI, {});
      sign('매표소', { bg: '#00b4d8', fg: '#ffffff' }, gx - 13.5, SLAB + 3.0, I.z0, PI, 3.2);
      clearSpots.push([p.x, p.z, 4], [gx, I.z0 - 3, 8]); landmarks.push({ name: '물방울 워터파크', x: gx, z: I.z0, prio: 5 });
      const pool = (x0, x1, z0, z1) => {
        B.add(quadGeo((x1 - x0) / 6, (z1 - z0) / 6), M.poolWater, (x0 + x1) / 2, SLAB + 0.08, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, NOSH);
        for (const [a, c, w, d] of [[(x0 + x1) / 2, z0 - 0.4, x1 - x0 + 1.6, 0.8], [(x0 + x1) / 2, z1 + 0.4, x1 - x0 + 1.6, 0.8], [x0 - 0.4, (z0 + z1) / 2, 0.8, z1 - z0], [x1 + 0.4, (z0 + z1) / 2, 0.8, z1 - z0]]) B.add(uvBox(w, 0.3, d, 2), M.tile, a, SLAB + 0.15, c, 0, 1, 1, 1, NOSH);
      };
      // 파도풀
      pool(605, 682, 520, 620);
      B.add(HC.geo.box, M.white, 643, SLAB + 3, 622, 0, 40, 6, 2); sign('파도풀', { bg: '#0096c7', fg: '#ffffff' }, 643, SLAB + 4, 620.9, PI, 8, { board: false, off: 0.05 });
      C.add(623, 663, 0, 6, 621, 623);
      P('ride', '파도풀', 643, SLAB, 516, PI, { ride: 'wave', park: 'waterpark_1' }, 4);
      // 유수풀(사각 고리)
      const lx0 = 500, lx1 = 590, lz0 = 432, lz1 = 515, cw = 6;
      pool(lx0, lx1, lz0, lz0 + cw); pool(lx0, lx1, lz1 - cw, lz1); pool(lx0, lx0 + cw, lz0 + cw + 0.8, lz1 - cw - 0.8); pool(lx1 - cw, lx1, lz0 + cw + 0.8, lz1 - cw - 0.8);
      P('ride', '유수풀', (lx0 + lx1) / 2, SLAB, lz0 - 2, PI, { ride: 'lazy', park: 'waterpark_1' }, 4);
      sign('유수풀', { bg: '#48cae4', fg: '#ffffff' }, (lx0 + lx1) / 2 + 8, SLAB + 2, lz0 - 2.5, PI, 4, { back: true });
      for (let k = 0; k < 7; k++) tree(rr(lx0 + 12, lx1 - 12), rr(lz0 + 12, lz1 - 12), 'park', SLAB);
      // 미끄럼틀 탑 + 미끄럼틀 3개 + 착수풀
      const tx = 540, tz = 575, th = 16;
      B.add(HC.geo.box, M.orange, tx, SLAB + th / 2, tz, 0, 6, th, 6); C.add(tx - 3, tx + 3, 0, th, tz - 3, tz + 3);
      B.add(HC.geo.box, M.yellow, tx, SLAB + th + 0.3, tz, 0, 8, 0.6, 8); B.add(new T.ConeGeometry(6, 3, 4), M.blue, tx, SLAB + th + 3.5, tz, PI / 4, 1, 1, 1);
      pool(505, 578, 600, 624);
      const slideCols = [M.yellow, M.blue, M.red];
      for (let s = 0; s < 3; s++) {
        const pts = [], a0 = s * 2.1, ex = 515 + s * 25;
        for (let k = 0; k <= 30; k++) { const u = k / 30, a = a0 + u * 5.5, r2 = 6 + u * 6; pts.push(new T.Vector3(HC.lerp(tx + Math.cos(a) * r2, ex, u * u), SLAB + th - u * (th - 1.2), HC.lerp(tz + Math.sin(a) * r2, 612, u * u))); }
        const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, 0.9, 8, false), slideCols[s]); m.castShadow = true; dyn.add(m);
      }
      P('ride', '워터슬라이드', tx, SLAB, tz - 5, PI, { ride: 'slide', park: 'waterpark_1' }, 3);
      sign('워터슬라이드', { bg: '#f77f00', fg: '#ffffff' }, tx, SLAB + 5, tz - 3.05, PI, 5, { board: false, off: 0.02 });
      // 선베드 + 파라솔
      const umb = [M.red, M.yellow, M.blue, M.white];
      for (let k = 0; k < 24; k++) {
        const x = 610 + (k % 8) * 9, z = 430 + Math.floor(k / 8) * 22;
        D.add(HC.geo.box, M.white, x, SLAB + 0.35, z, 0, 0.8, 0.2, 2); D.add(HC.geo.box, M.white, x + 1.4, SLAB + 0.35, z, 0, 0.8, 0.2, 2);
        D.add(HC.geo.cyl, M.metal, x + 0.7, SLAB + 1.3, z - 1.4, 0, 0.08, 2.6, 0.08); D.add(new T.ConeGeometry(1.6, 0.7, 8), umb[k % 4], x + 0.7, SLAB + 2.8, z - 1.4, 0, 1, 1, 1);
      }
      for (let k = 0; k < 6; k++) bench(498 + k * 15, 588, 0);
      vending(I.x0 + 2, 560, HP); vending(I.x1 - 2, 470, -HP);
      for (let k = 0; k < 10; k++) tree(I.x1 - 3, I.z0 + 8 + k * 11, 'park', SLAB);
    }
    for (const b of blocks) { if (b.type === 'amuse') amusePark(b); if (b.type === 'waterpark') waterPark(b); }

    // =====================================================================
    //  강 · 다리 · 강변공원
    // =====================================================================
    const RZ0 = -1600;
    B.add(quad4([RX0, 0, RZ0], [RX0 + RBANK, RBED, RZ0], [RX0, 0, COAST], [RX0 + RBANK, RBED, COAST], 2.5, (COAST - RZ0) / 4), M.stone, 0, 0, 0, 0, 1, 1, 1, NOSH);
    B.add(quad4([RX1 - RBANK, RBED, RZ0], [RX1, 0, RZ0], [RX1 - RBANK, RBED, COAST], [RX1, 0, COAST], 2.5, (COAST - RZ0) / 4), M.stone, 0, 0, 0, 0, 1, 1, 1, NOSH);
    B.add(quadGeo(1, 1), M.mud, RC, RBED, (RZ0 + COAST) / 2, 0, RX1 - RX0 - 2 * RBANK, 1, COAST - RZ0, NOSH);
    const riverGeo = new T.PlaneGeometry(RX1 - RX0, BZ0 - RZ0); riverGeo.rotateX(-HP);
    { const uv = riverGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (RX1 - RX0) / 24, uv.getY(i) * (BZ0 - RZ0) / 24); }
    const riverMesh = new T.Mesh(riverGeo, M.riverWater); riverMesh.position.set(RC, WY, (RZ0 + BZ0) / 2); riverMesh.receiveShadow = true; riverMesh.name = 'river';
    group.add(riverMesh); seasonal.water.push(riverMesh);
    M.riverWater.map.wrapS = M.riverWater.map.wrapT = T.RepeatWrapping;
    const iceMesh = new T.Mesh(new T.PlaneGeometry(RX1 - RX0 - 3, BZ0 - RZ0).rotateX(-HP), M.ice); iceMesh.position.set(RC, WY + 0.08, (RZ0 + BZ0) / 2); iceMesh.visible = false; iceMesh.receiveShadow = true; iceMesh.name = 'riverIce';
    group.add(iceMesh); seasonal.ice.push(iceMesh);
    C.add(RX0 + 2.2, RX1 - 2.2, WY - 0.4, WY + 0.08, BOUNDS.z0, BZ0, 'ice');
    for (const [x, z] of [[138, -380], [160, -250], [145, -150], [158, 60], [140, 200], [162, 420]]) P('icefish', '얼음낚시 자리', x, WY + 0.08, z, 0, { river: true }, 2.2);
    const BRNAME = { '-440': '북하루교', '-80': '하루대교', '280': '바다대교', '520': '해변교', '640': '하구교' };
    for (const zb of BRIDGES) {
      const w = HW[zb], hw = w / 2;
      B.add(uvBox(RX1 - RX0 + 6, 1.2, w + 6.6, 4), M.concrete, RC, -0.6, zb, 0, 1, 1, 1);
      C.add(RX0 - 3, RX1 + 3, -1.2, 0, zb - hw, zb + hw, 'walk');
      for (const s of [-1, 1]) {
        const sz = zb + s * (hw + 1.5);
        B.add(uvBox(XS[7] - XS[6] - VW[XS[6]] / 2 - VW[XS[7]] / 2, 1.2 + SLAB, 3, 4), M.paver, RC, (SLAB - 1.2) / 2, sz, 0, 1, 1, 1, NOSH);
        C.add(XS[6] + VW[XS[6]] / 2, XS[7] - VW[XS[7]] / 2, -1.2, SLAB, sz - 1.5, sz + 1.5, 'walk');
        D.add(HC.geo.box, M.curb, RC, 0.08, zb + s * (hw + 0.1), 0, 164, 0.17, 0.25, NOSH);
        const rz = zb + s * (hw + 3.1);
        D.add(HC.geo.box, M.rail, RC, SLAB + 1.05, rz, 0, 96, 0.1, 0.12); D.add(HC.geo.box, M.rail, RC, SLAB + 0.55, rz, 0, 96, 0.06, 0.06);
        for (let x = RC - 48; x <= RC + 48; x += 3) D.add(HC.geo.box, M.rail, x, SLAB + 0.55, rz, 0, 0.08, 1.1, 0.08);
        C.add(RC - 48, RC + 48, 0, SLAB + 1.1, rz - 0.1, rz + 0.1);
        walks.push({ x0: XS[6] + VW[XS[6]] / 2, z0: sz, x1: XS[7] - VW[XS[7]] / 2, z1: sz });
        for (let x = 80; x <= 220; x += 28) lamp(x, zb + s * (hw + 2.6), s > 0 ? PI : 0);
        P('fish', BRNAME[zb] + ' 낚시 자리', RC + s * 12, SLAB, zb + s * (hw + 2.4), s > 0 ? 0 : PI, { water: 'river', bridge: BRNAME[zb] }, 1.8);
        sign(BRNAME[zb], { bg: '#e8e6e0', fg: '#203a5c', border: '#203a5c' }, RC - 50, SLAB + 1.6, rz, s > 0 ? 0 : PI, 3.6, { back: true, off: 0 });
      }
      for (const px of [128, 150, 172]) for (const s of [-1, 1]) B.add(HC.geo.cyl, M.concrete, px, (RBED - 1.2) / 2, zb + s * (hw - 1), 0, 2.2, -RBED - 1.0, 2.2);
      if (zb === -80) { // 하루대교 아치
        for (const s of [-1, 1]) {
          B.add(new T.TorusGeometry(42, 0.7, 6, 40, PI), M.white, RC, 0, zb + s * (hw + 3.6), 0, 1, 0.5, 1);
          for (let x = -36; x <= 36; x += 6) { const y = Math.sqrt(42 * 42 - x * x) * 0.5; D.add(HC.geo.box, M.white, RC + x, y / 2, zb + s * (hw + 3.6), 0, 0.12, y, 0.12); }
        }
        for (let x = -30; x <= 30; x += 15) { const y = Math.sqrt(42 * 42 - x * x) * 0.5; B.add(HC.geo.box, M.white, RC + x, y - 0.5, zb, 0, 0.5, 0.5, w + 7.2); }
      }
      landmarks.push({ name: BRNAME[zb], x: RC, z: zb, prio: 2 });
    }
    // 강변공원 (서쪽 x 73..113, 동쪽 187..227)
    const bridgeGap = (z) => BRIDGES.some((zb) => Math.abs(z - zb) < HW[zb] / 2 + 4.5);
    const zSegs = []; { let z = BOUNDS.z0; for (const zb of BRIDGES) { zSegs.push([z, zb - HW[zb] / 2 - 3.2]); z = zb + HW[zb] / 2 + 3.2; } }
    for (const side of [-1, 1]) {
      const bx = side < 0 ? 96 : 204, wx = side < 0 ? 104 : 196, edge = side < 0 ? RX0 : RX1, tx = side < 0 ? 110 : 190, inward = side < 0 ? 1 : -1;
      for (const [z0, z1] of zSegs) {
        if (z1 - z0 < 4) continue;
        B.add(quadGeo(0.75, (z1 - z0) / 4), M.bikePath, bx, 0.04, (z0 + z1) / 2, 0, 3, 1, z1 - z0, NOSH);
        B.add(quadGeo(0.6, (z1 - z0) / 4), M.walkPath, wx, 0.04, (z0 + z1) / 2, 0, 2.4, 1, z1 - z0, NOSH);
        walks.push({ x0: wx, z0, x1: wx, z1 });
      }
      for (let z = BOUNDS.z0 + 6; z < 640; z += 11) {
        if (bridgeGap(z)) continue;
        tree(tx, z, 'cherry', 0);
        if ((z | 0) % 3 === 0) tree(side < 0 ? 83 : 217, z + 5, 'park', 0);
      }
      for (let z = BOUNDS.z0 + 20; z < 636; z += 40) { if (!bridgeGap(z)) parkLamp(wx + side * 2, z, 0); }
      for (let z = BOUNDS.z0 + 30; z < 630; z += 55) { if (!bridgeGap(z) && !bridgeGap(z + 3)) bench(tx + inward * 2.5, z + 5.5, inward > 0 ? HP : -HP, 0); }
      for (const z of [-520, -300, 120, 360]) P('fish', '강변 낚시 자리', edge - inward * 0.6, 0, z, inward > 0 ? HP : -HP, { water: 'river' }, 1.8);
      vending(side < 0 ? 88 : 212, -180, side < 0 ? HP : -HP); vending(side < 0 ? 88 : 212, 330, side < 0 ? HP : -HP);
    }
    P('view', '강변 전망대', 112, 0, -200, HP, { name: '하루강 전망' }, 3);
    P('view', '강변 전망대', 188, 0, 150, -HP, { name: '하루강 전망' }, 3);
    for (const [x, z, r2] of [[112, -200, HP], [188, 150, -HP]]) { B.add(HC.geo.box, M.woodLight, x - Math.sin(r2) * 2, 0.15, z, 0, 5, 0.3, 8, NOSH); C.add(x - Math.sin(r2) * 2 - 2.5, x - Math.sin(r2) * 2 + 2.5, -0.5, 0.3, z - 4, z + 4, 'walk'); }

    // =====================================================================
    //  해안: 방파제 · 산책로 · 해수욕장 · 마리나 · 낚시 부두
    // =====================================================================
    const SEA_FACE = [[-1600, RX0], [RX1, BX0], [BX1, 1600]];
    for (const [a, c] of SEA_FACE) B.add(uvBox(c - a, -SEABED + 0.2, 1, 4), M.stone, (a + c) / 2, SEABED / 2, COAST + 0.5, 0, 1, 1, 1, NOSH);
    for (const x of [BX0, BX1]) B.add(uvBox(1, 4.5, COAST - BZ0 + 1, 4), M.stone, x, -2.1, (BZ0 + COAST) / 2, 0, 1, 1, 1, NOSH);
    const PROM = [[-686, RX0 - 2], [RX1 + 2, BX0], [BX1, 706]];
    const pz0 = ZS[11] + HW[ZS[11]] / 2;
    for (const [a, c] of PROM) {
      slab(a, c, pz0, COAST, M.paver);
      walks.push({ x0: a, z0: pz0 + 2.5, x1: c, z1: pz0 + 2.5 }, { x0: a, z0: COAST - 4, x1: c, z1: COAST - 4 });
    }
    slab(BX0, BX1, pz0, BZ0);
    walks.push({ x0: BX0, z0: pz0 + 3.5, x1: BX1, z1: pz0 + 3.5 });
    for (const x of [RX0 - 2, RX1 + 2]) fenceLine(x, pz0 + 3, x, COAST, 1.1, M.rail);
    const MARX = -50, PIERX = -400;
    fenceLine(-686, COAST - 0.5, RX0 - 2, COAST - 0.5, 1.1, M.rail, [[MARX - 3, MARX + 3], [PIERX - 3.5, PIERX + 3.5]]);
    fenceLine(RX1 + 2, COAST - 0.5, BX0, COAST - 0.5, 1.1, M.rail); fenceLine(BX1, COAST - 0.5, 706, COAST - 0.5, 1.1, M.rail);
    fenceLine(BX0 + 0.3, BZ0 + 0.3, BX0 + 0.3, COAST, 1.1, M.rail); fenceLine(BX1 - 0.3, BZ0 + 0.3, BX1 - 0.3, COAST, 1.1, M.rail);
    for (const [a, c] of PROM) {
      for (let x = a + 12; x < c - 6; x += 30) { if (Math.abs(x - MARX) > 6 && Math.abs(x - PIERX) > 6) lamp(x, COAST - 2, PI); }
      for (let x = a + 26; x < c - 10; x += 30) { if (Math.abs(x - MARX) > 8 && Math.abs(x - PIERX) > 8) bench(x, COAST - 2.6, 0); }
      for (let x = a + 6; x < c - 4; x += 20) { if (isClear(x, pz0 + 3, 3)) tree(x, pz0 + 6, R() < 0.5 ? 'cherry' : 'street'); }
    }
    for (const x of [-600, -250, 330 - 0, 620]) { if (x > BX0 && x < BX1) continue; P('fish', '방파제 낚시 자리', x, SLAB, COAST - 1.4, 0, { water: 'sea' }, 1.8); }
    P('view', '바다 전망', -150, SLAB, COAST - 1.5, 0, { name: '하루항 전망' }, 3);
    // 해수욕장
    B.add(quad4([BX0, 0, BZ0], [BX1, 0, BZ0], [BX0, -5.25, BZ0 + 105], [BX1, -5.25, BZ0 + 105], (BX1 - BX0) / 8, 105 / 8), M.sand, 0, 0, 0, 0, 1, 1, 1, NOSH);
    for (let k = 0; k < 18; k++) {
      const x = BX0 + 15 + (k % 9) * 24, z = BZ0 + 8 + Math.floor(k / 9) * 9, y = groundAt(x, z);
      D.add(HC.geo.cyl, M.white, x, y + 1.3, z, 0, 0.08, 2.6, 0.08); D.add(new T.ConeGeometry(1.7, 0.7, 8), [M.red, M.yellow, M.blue, M.orange][k % 4], x, y + 2.75, z, 0, 1, 1, 1);
      D.add(HC.geo.box, M.white, x + 1.2, y + 0.25, z + 0.6, 0, 0.8, 0.12, 1.9);
    }
    B.add(HC.geo.box, M.white, BX0 + 110, 2.3, BZ0 + 14, 0, 2.4, 0.2, 2.4); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) D.add(HC.geo.box, M.wood, BX0 + 110 + a, 1.2 - 0.6, BZ0 + 14 + c, 0, 0.12, 3.5, 0.12);
    sign('하루 해수욕장', { bg: '#0096c7', fg: '#ffffff', border: '#ffffff' }, (BX0 + BX1) / 2, SLAB + 3, pz0 + 1, 0, 8, { back: true });
    D.add(HC.geo.box, M.wood, (BX0 + BX1) / 2 - 4.2, SLAB + 1.5, pz0 + 1, 0, 0.2, 3, 0.2); D.add(HC.geo.box, M.wood, (BX0 + BX1) / 2 + 4.2, SLAB + 1.5, pz0 + 1, 0, 0.2, 3, 0.2);
    P('view', '해수욕장 전망', (BX0 + BX1) / 2, groundAt(360, 672), 672, 0, { name: '하루 해수욕장' }, 3);
    landmarks.push({ name: '하루 해수욕장', x: 360, z: pz0, prio: 4 });
    // 부두 (윗면 0.15, 걸을 수 있음)
    function pier(x0, x1, z0, z1) {
      B.add(uvBox(x1 - x0, 1.0, z1 - z0, 3), M.woodLight, (x0 + x1) / 2, SLAB - 0.5, (z0 + z1) / 2, 0, 1, 1, 1);
      C.add(x0, x1, -1.2, SLAB, z0, z1, 'walk');
      const nx = Math.max(1, Math.round((x1 - x0) / 8)), nz = Math.max(1, Math.round((z1 - z0) / 8));
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (i === 0 || j === 0 || i === nx || j === nz) B.add(HC.geo.cyl, M.wood, x0 + (x1 - x0) * i / nx, (SEABED - 0.5) / 2, z0 + (z1 - z0) * j / nz, 0, 0.45, -SEABED, 0.45);
    }
    function boat(x, z, rot, col, big) {
      const s = big ? 1.8 : 1, y = WY;
      D.add(HC.geo.box, HC.mat(col, { rough: 0.5 }), x, y + 0.3 * s, z, rot, 2.6 * s, 1.2 * s, 6 * s);
      const b2 = loc(x, z, rot, 0, 3.6 * s); D.add(HC.geo.cone, HC.mat(col, { rough: 0.5 }), b2.x, y + 0.3 * s, b2.z, rot, 2.6 * s, 1.2 * s, 2.6 * s, { rotX: HP });
      const c2 = loc(x, z, rot, 0, -0.8 * s); D.add(HC.geo.box, M.white, c2.x, y + 1.3 * s, c2.z, rot, 2.0 * s, 1.0 * s, 2.4 * s);
      D.add(HC.geo.box, M.glassDark, c2.x, y + 1.45 * s, c2.z, rot, 2.04 * s, 0.4 * s, 1.8 * s, NOSH);
    }
    // 마리나
    pier(MARX - 2, MARX + 2, COAST, COAST + 92);
    for (const fz of [722, 744, 766, 788]) { pier(MARX - 56, MARX - 2, fz - 1.2, fz + 1.2); pier(MARX + 2, MARX + 56, fz - 1.2, fz + 1.2); }
    const bcols = [0xffffff, 0x1d3557, 0xe63946, 0xf1faee, 0x2a9d8f];
    for (const fz of [711, 733, 755, 777]) for (let k = 0; k < 6; k++) { const x = MARX - 50 + k * 9 + (k > 2 ? 18 : 0); if (R() < 0.75) boat(x, fz, 0, bcols[(k + fz) % 5]); }
    P('boat', '하루 마리나 (보트 대여)', MARX, SLAB, COAST + 90, 0, { marina: 'haru_marina' }, 3);
    for (const fz of [744, 788]) P('fish', '마리나 낚시 자리', MARX + 54, SLAB, fz, HP, { water: 'sea' }, 1.8);
    building(MARX - 30, 660, MARX - 12, 678, SLAB + 4.4, FA.villaWhite, { ground: SF.wood, gh: 4.2, rooftop: 'none' });
    sign('하루 마리나 · 보트 대여', { bg: '#023e8a', fg: '#ffffff' }, MARX - 21, SLAB + 3.5, 678, 0, 7.5);
    landmarks.push({ name: '하루 마리나', x: MARX, z: COAST, prio: 4 });
    // 낚시 부두 + 등대
    pier(PIERX - 3, PIERX + 3, COAST, COAST + 140); pier(PIERX - 9, PIERX + 9, COAST + 140, COAST + 154);
    for (const s of [-1, 1]) { D.add(HC.geo.box, M.rail, PIERX + s * 2.9, SLAB + 1.05, COAST + 70, 0, 0.1, 0.1, 140); for (let z = COAST + 2; z < COAST + 140; z += 3) D.add(HC.geo.box, M.rail, PIERX + s * 2.9, SLAB + 0.55, z, 0, 0.08, 1.1, 0.08); C.add(PIERX + s * 2.9 - 0.08, PIERX + s * 2.9 + 0.08, 0, SLAB + 1.1, COAST + 1, COAST + 140); }
    fenceLine(PIERX - 9, COAST + 154, PIERX + 9, COAST + 154, 1.1, M.rail);
    for (let k = 0; k < 6; k++) P('fish', '바다낚시 부두', PIERX + (k % 2 ? 2.2 : -2.2), SLAB, COAST + 25 + k * 20, k % 2 ? HP : -HP, { water: 'sea' }, 1.8);
    P('fish', '부두 끝 낚시 자리', PIERX - 7, SLAB, COAST + 152, 0, { water: 'sea' }, 1.8); P('fish', '부두 끝 낚시 자리', PIERX + 7, SLAB, COAST + 152, 0, { water: 'sea' }, 1.8);
    P('view', '등대 전망', PIERX, SLAB, COAST + 150, 0, { name: '하루 등대' }, 3);
    B.add(HC.geo.cyl, M.white, PIERX + 5, SLAB + 6, COAST + 145, 0, 3, 12, 3); B.add(HC.geo.cyl, M.red, PIERX + 5, SLAB + 9, COAST + 145, 0, 3.05, 2, 3.05); B.add(HC.geo.cyl, M.red, PIERX + 5, SLAB + 4, COAST + 145, 0, 3.05, 2, 3.05);
    D.add(HC.geo.cyl, M.redLight, PIERX + 5, SLAB + 13, COAST + 145, 0, 1.8, 2, 1.8); B.add(HC.geo.cone, M.red, PIERX + 5, SLAB + 14.8, COAST + 145, 0, 2.6, 1.6, 2.6);
    C.add(PIERX + 3.5, PIERX + 6.5, 0, SLAB + 15, COAST + 143.5, COAST + 146.5);
    landmarks.push({ name: '하루 등대 낚시부두', x: PIERX, z: COAST, prio: 4 });
    // 바다 위 배들
    boat(300, 1100, 0.6, 0x1d3557, true); boat(-700, 1300, -0.4, 0xe76f51, true);
    const fishBoat = new T.Group(); dyn.add(fishBoat);
    fishBoat.add(meshOf([[HC.geo.box, 0, 0.3, 0, 0, 2.6, 1.2, 6], [HC.geo.box, 0, 1.3, -0.8, 0, 2, 1, 2.4]], M.white)); fishBoat.add(meshOf([[HC.geo.box, 0, 0.2, 0, 0, 2.64, 0.4, 6.04]], M.blue));
    anim.push((dt, t) => { const a = t * 0.012; fishBoat.position.set(-200 + Math.cos(a) * 260, WY + Math.sin(t * 1.3) * 0.12, 1000 + Math.sin(a) * 160); fishBoat.rotation.y = -a; fishBoat.rotation.z = Math.sin(t * 1.1) * 0.04; });

    // =====================================================================
    //  공항 (서쪽 끝)
    // =====================================================================
    const RWX = -985, RWZ0 = -460, RWZ1 = 420;
    B.add(quadGeo(1, (RWZ1 - RWZ0) / 64), M.runway, RWX, 0.03, (RWZ0 + RWZ1) / 2, 0, 45, 1, RWZ1 - RWZ0, NOSH);
    for (const zz of [RWZ0 + 12, RWZ1 - 12]) for (let k = 0; k < 8; k++) for (const s of [-1, 1]) D.add(quadGeo(1, 1), M.paint, RWX + s * (4 + k * 2.2), 0.05, zz, 0, 1.2, 1, 18, NOSH);
    B.add(quadGeo(20 / 8, 800 / 8), M.asph, -935, 0.03, -20, 0, 20, 1, 800, NOSH);
    D.add(quadGeo(1, 1), M.paintY, -935, 0.05, -20, 0, 0.3, 1, 800, NOSH);
    for (const zz of [-400, 0, 360]) B.add(quadGeo(27.5 / 8, 20 / 8), M.asph, (RWX + 22.5 - 925) / 2, 0.031, zz, 0, -925 - RWX - 22.5 + 0.1, 1, 20, NOSH);
    B.add(quadGeo(55 / 8, 360 / 8), M.concrete, -897.5, 0.035, -80, 0, 55, 1, 360, NOSH);
    // 터미널
    const TX0 = -866, TX1 = -776, TZ0 = -190, TZ1 = 30;
    const tH = building(TX0, TZ0, TX1, TZ1, SLAB + 20, FA.glassBlue, { ground: SF.light, gh: 6, rooftop: 'box' });
    B.add(HC.geo.box, M.white, (TX0 + TX1) / 2 + 6, tH + 0.6, (TZ0 + TZ1) / 2, 0, TX1 - TX0 + 16, 1.0, TZ1 - TZ0 + 10);
    for (let z = TZ0; z <= TZ1; z += 22) D.add(HC.geo.cyl, M.white, TX1 + 12, (tH + SLAB) / 2, z, 0, 0.6, tH - SLAB, 0.6);
    slab(TX1, TX1 + 6, TZ0, TZ1);
    walks.push({ x0: TX1 + 3, z0: TZ0, x1: TX1 + 3, z1: TZ1 });
    const ap = door('airport', 'airport_1', '하루국제공항', TX1, -80, HP, {});
    sign('하루국제공항', { bg: '#ffffff', fg: '#0b3d91', size: 0.62 }, TX1, tH - 4, -40, HP, 26, { board: false, off: 0.05 });
    sign('하루국제공항', { bg: '#ffffff', fg: '#0b3d91', size: 0.62 }, TX0, tH - 4, -80, -HP, 26, { board: false, off: 0.05 });
    sign('출발 · 국제선', { bg: '#0b3d91', fg: '#ffffff' }, TX1, SLAB + 5, -110, HP, 6);
    clearSpots.push([ap.x, ap.z, 6]); landmarks.push({ name: '하루국제공항', x: ap.x, z: ap.z, prio: 5 });
    for (const [z0, z1] of [[TZ0, -86], [-74, TZ1]]) B.add(quadGeo(64 / 10, (z1 - z0) / 10), M.parking, -738, 0.03, (z0 + z1) / 2, HP, z1 - z0, 1, 64, NOSH);
    for (let k = 0; k < 40; k++) if (R() < 0.6) { const z = TZ0 + 4 + (k % 20) * 5.2 * (k % 20 > 9 ? 1 : 1) + (k % 20 > 9 ? 12 : 0); carDecor(-752 + Math.floor(k / 20) * 30, z, HP, null, 0.03); }
    buildSubway({ x0: TX1 + 1, z0: 6, N: false, station: '공항역' });
    // 관제탑
    B.add(HC.geo.cyl, M.offwhite, -885, 22, 70, 0, 6, 44, 6); B.add(new T.CylinderGeometry(6, 4.5, 6, 12), FA.glassDark.m, -885, 47, 70, 0, 1, 1, 1);
    B.add(HC.geo.cyl, M.white, -885, 50.5, 70, 0, 13, 1, 13); D.add(HC.geo.sphere, M.redLight, -885, 53, 70, 0, 0.8, 0.8, 0.8);
    C.add(-888, -882, 0, 50, 67, 73);
    // 전용기 격납고 (관제탑 북쪽, 서쪽으로 열린 큰 창고) — 전용기는 js/jet.js
    {
      const hx0 = -903, hx1 = -858, hz0 = 128, hz1 = 192, hh = 13;
      B.add(quadGeo(72 / 8, 80 / 8), M.concrete, (hx1 - 72 + hx1) / 2 - 0, 0.036, (hz0 + hz1) / 2, 0, 72 + 0, 1, 80, NOSH);
      const HM = HC.mat(0xcfd6dd, { metal: 0.4, rough: 0.6 }), HR = HC.mat(0x8a96a3, { metal: 0.5, rough: 0.5 });
      for (const [z0, z1] of [[hz0, hz0 + 0.6], [hz1 - 0.6, hz1]]) { B.add(HC.geo.box, HM, (hx0 + hx1) / 2, hh / 2, (z0 + z1) / 2, 0, hx1 - hx0, hh, z1 - z0); C.add(hx0, hx1, 0, hh, z0, z1); }
      B.add(HC.geo.box, HM, hx1 - 0.3, hh / 2, (hz0 + hz1) / 2, 0, 0.6, hh, hz1 - hz0); C.add(hx1 - 0.6, hx1, 0, hh, hz0, hz1);
      B.add(HC.geo.box, HR, (hx0 + hx1) / 2, hh + 0.4, (hz0 + hz1) / 2, 0, hx1 - hx0 + 1, 0.8, hz1 - hz0 + 1); C.add(hx0, hx1, hh, hh + 0.8, hz0, hz1);
      B.add(HC.geo.box, HM, hx0 + 0.3, hh - 1.2, (hz0 + hz1) / 2, 0, 0.6, 2.4, hz1 - hz0);
      for (let k = 0; k < 4; k++) D.add(HC.geo.box, HC.mat(0xfff7e0, { emissive: 0xfff7e0, emissiveIntensity: 0.8 }), (hx0 + hx1) / 2, hh - 0.1, hz0 + 10 + k * 14, 0, 30, 0.1, 0.8);
      for (const z of [146, 164, 182]) D.add(quadGeo(1, 1), M.paintY, -892, 0.05, z, 0, 30, 1, 0.3, NOSH);
      sign('HARU JET 하루 전용기 격납고', { bg: '#0b3d91', fg: '#ffffff' }, hx0, hh - 1.2, (hz0 + hz1) / 2, -HP, 22, { board: false, off: 0.35 });
      const hp = P('jethangar', '✈️ 전용기 격납고 (구매 · 관리)', hx0 - 3, 0, hz0 + 4, -HP, { slots: [{ x: -885, z: 146, rotY: -HP }, { x: -885, z: 164, rotY: -HP }, { x: -885, z: 182, rotY: -HP }], out: { x: hx0 - 6, z: hz0 + 4, rotY: -HP } }, 3, 'jethangar_1');
      clearSpots.push([hp.x, hp.z, 4]); landmarks.push({ name: '전용기 격납고', x: hx0, z: (hz0 + hz1) / 2, prio: 3 });
    }
    // 비행기
    const planeParts = (big) => {
      const s = big || 1;
      return [[new T.CylinderGeometry(2, 2, 34, 14), 0, 3.4, 0, 0, s, s, s, HP], [new T.SphereGeometry(2, 14, 8), 0, 3.4, 17 * s, 0, s, s, 1.6 * s], [new T.ConeGeometry(2, 7, 14), 0, 3.4 + 0.6, -20 * s, 0, s, s, s, -HP],
        [HC.geo.box, 0, 2.8, 1 * s, 0, 34 * s, 0.5, 5.5 * s], [HC.geo.box, 0, 4.2, -21 * s, 0, 12 * s, 0.4, 3 * s], [HC.geo.box, 0, 8, -21 * s, 0, 0.4, 8 * s, 4 * s],
        [new T.CylinderGeometry(1.1, 1.1, 4, 10), -7 * s, 1.6, 3 * s, 0, s, s, s, HP], [new T.CylinderGeometry(1.1, 1.1, 4, 10), 7 * s, 1.6, 3 * s, 0, s, s, s, HP]];
    };
    const planeGeo = mergeParts(planeParts(1));
    const tailMat = HC.mat(0x0b3d91);
    for (const [z, rot] of [[-150, HP], [-80, HP], [-10, HP]]) {
      const m = new T.Mesh(planeGeo, M.white); m.position.set(-895, 0, z); m.rotation.y = rot; m.castShadow = true; group.add(m);
      D.add(HC.geo.box, tailMat, -895 - 21, 8, z, 0, 4, 8, 0.45);
      D.add(HC.geo.box, M.offwhite, (TX0 - 895 + 10) / 2 + 3, 4.5, z + 5, 0, (TX0 - (-895 + 10)) - 6, 3, 3);
      C.add(-915, -875, 0, 10, z - 3, z + 3);
    }
    const flyer = new T.Mesh(planeGeo, M.white); flyer.castShadow = true; dyn.add(flyer);
    anim.push((dt, t) => {
      const c = t % 80;
      if (c < 26) { const q = c / 26, z = RWZ1 - 20 - 560 * q * q; flyer.position.set(RWX, 0.03, z); flyer.rotation.set(0, PI, 0); flyer.visible = true; }
      else if (c < 50) { const q = (c - 26) / 24; flyer.position.set(RWX - q * q * 400, 0.03 + 260 * q * q, RWZ1 - 580 - 1400 * q); flyer.rotation.set(-0.18 * Math.min(1, q * 4), PI, 0); flyer.visible = true; }
      else flyer.visible = false;
    });
    // 공항 울타리
    fenceLine(-870, RWZ0 - 20, -870, TZ0 - 10, 2.2, M.fence); fenceLine(-870, TZ1 + 10, -870, RWZ1 + 20, 2.2, M.fence);

    // =====================================================================
    //  땅 · 산 · 바다
    // =====================================================================
    const FAR = 3200;
    const landRects = [[-FAR, RX0, -FAR, COAST], [RX1, FAR, -FAR, BZ0], [RX1, BX0, BZ0, COAST], [BX1, FAR, BZ0, COAST]];
    for (const [x0, x1, z0, z1] of landRects) {
      B.add(quadGeo((x1 - x0) / 8, (z1 - z0) / 8), M.land, (x0 + x1) / 2, 0, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, NOSH);
      S.add(quadGeo(1, 1), M.snowGround, (x0 + x1) / 2, 0.01, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0);
    }
    const seaGeo = new T.PlaneGeometry(12000, 9000); seaGeo.rotateX(-HP);
    { const uv = seaGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 400, uv.getY(i) * 300); }
    const sea = new T.Mesh(seaGeo, M.seaWater); sea.position.set(0, WY, BZ0 + 4500); sea.receiveShadow = true; sea.name = 'sea'; group.add(sea);
    M.seaWater.map.wrapS = M.seaWater.map.wrapT = T.RepeatWrapping;
    B.add(quadGeo(1, 1), M.mud, 0, SEABED, COAST + 2000, 0, 8000, 1, 4000, NOSH);
    const mtnMat = stdMat({ color: 0x5a7a4f, flatShading: true, roughness: 1 });
    const mtnGeo = new T.IcosahedronGeometry(1, 2);
    const MR = HC.rng(4242);
    const mtn = (x, z, r, h) => {
      B.add(mtnGeo, mtnMat, x, -h * 0.25, z, MR() * 6, r, h, r * (0.8 + MR() * 0.4));
      if (h > 170) S.add(mtnGeo, M.snow, x, -h * 0.25 + h * 0.6, z, MR() * 6, r * 0.36, h * 0.42, r * 0.36);
    };
    for (let x = -1500; x <= 1300; x += 170) { if (x > 0 && x < 300) continue; mtn(x + MR() * 60, -1000 - MR() * 250, 200 + MR() * 150, 120 + MR() * 180); }
    mtn(-80, -1400, 300, 260); mtn(420, -1450, 300, 280);
    for (let z = -1200; z <= 500; z += 180) mtn(1050 + MR() * 200, z + MR() * 60, 220 + MR() * 120, 120 + MR() * 160);
    for (let z = -1200; z <= 500; z += 200) mtn(-1500 - MR() * 200, z + MR() * 60, 240 + MR() * 120, 120 + MR() * 150);

    // =====================================================================
    //  도로변 인도 띠 (블록이 없는 쪽: 외곽·강변·공항로)
    // =====================================================================
    const strips = [];
    for (const e of edges) {
      if (e.bridge) continue;
      const a = e.a, b = e.b, hw = e.w / 2;
      for (const s of [-1, 1]) {
        let x0, x1, z0, z1, nx = 0, nz = 0;
        if (e.v) { const za = a.z + a.hw / 2, zb = b.z - b.hw / 2; x0 = s < 0 ? a.x - hw - SW : a.x + hw; x1 = x0 + SW; z0 = za; z1 = zb; nx = -s; }
        else { const xa = a.x + a.vw / 2, xb = b.x - b.vw / 2; z0 = s < 0 ? a.z - hw - SW : a.z + hw; z1 = z0 + SW; x0 = xa; x1 = xb; nz = -s; }
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        if (blockAt(mx, mz)) continue;
        if (!e.v && a.z === ZS[11] && s > 0) continue; // 해안 산책로가 대신
        if (e.v && a.x === -770) continue;
        slab(x0, x1, z0, z1);
        const sx = e.v ? (s < 0 ? x1 - 2.5 : x0 + 2.5) : 0, sz = e.v ? 0 : (s < 0 ? z1 - 2.5 : z0 + 2.5);
        walks.push(e.v ? { x0: sx, z0, x1: sx, z1 } : { x0, z0: sz, x1, z1: sz });
        // 연석선(차도쪽 가장자리) + 바깥 방향
        const cl = e.v ? { x0: s < 0 ? x1 : x0, z0, x1: s < 0 ? x1 : x0, z1 } : { x0, z0: s < 0 ? z1 : z0, x1, z1: s < 0 ? z1 : z0 };
        strips.push({ cl, nx: e.v ? -s : 0, nz: e.v ? 0 : -s, e });
      }
    }

    // =====================================================================
    //  거리 소품: 가로수 · 가로등 · 소화전 · 휴지통 · 버스 정류장
    // =====================================================================
    const CHERRY_ROADS = { v: [-440, 60, 240], h: [160, 400] };
    const BUSLINE = { 'v-320': '101', 'h-200': '202', 'v360': '303', 'h280': '404', 'v60': '505', 'v240': '606', 'h640': '707', 'v-680': '808' };
    const busStops = [];
    let hydN = 0;
    function sideFurniture(x0, z0, x1, z1, nx, nz, roadKey, busOK, roadName) {
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 16) return;
      const ux = (x1 - x0) / L, uz = (z1 - z0) / L, lrot = Math.atan2(nx, nz);
      const cherry = (roadKey[0] === 'v' ? CHERRY_ROADS.v : CHERRY_ROADS.h).includes(+roadKey.slice(1));
      const at = (t, d) => ({ x: x0 + ux * t - nx * d, z: z0 + uz * t - nz * d });
      // 버스 정류장
      if (busOK && BUSLINE[roadKey]) {
        let t = L / 2; for (let k = 0; k < 6 && !isClear(at(t, 2).x, at(t, 2).z, 4); k++) t += 6;
        const c = at(t, 2.6), q = at(t, 0.9);
        busStops.push({ x: q.x, z: q.z, rot: lrot, c, line: BUSLINE[roadKey], roadName });
        clearSpots.push([c.x, c.z, 4]);
      }
      for (let t = 9; t < L - 8; t += 14) { const p = at(t, 1.5); if (isClear(p.x, p.z, 2.0)) tree(p.x, p.z, cherry ? 'cherry' : 'street'); }
      for (let t = 16; t < L - 6; t += 32) {
        let p = at(t, 0.6); if (!isClear(p.x, p.z, 1.2)) { p = at(t + 5, 0.6); if (!isClear(p.x, p.z, 1.2)) continue; }
        lamp(p.x, p.z, lrot);
        if ((hydN++) % 4 === 0) { const h2 = at(t + 3, 0.5); I.hydrant.add(h2.x, SLAB, h2.z, 0, 1); C.add(h2.x - 0.2, h2.x + 0.2, 0, 1, h2.z - 0.2, h2.z + 0.2); }
        else if (hydN % 4 === 2) { const b2 = at(t + 2.5, 0.7); I.bin.add(b2.x, SLAB, b2.z, 0, 1); }
      }
    }
    for (const b of blocks) {
      const busOK = (hashStr(b.key) % 2) === 0 || b.type === 'amuse' || b.type === 'waterpark' || b.type === 'mall';
      sideFurniture(b.x0, b.z0, b.x1, b.z0, 0, -1, 'h' + ZS[b.j0], busOK, HNAME[ZS[b.j0]]);
      sideFurniture(b.x1, b.z1, b.x0, b.z1, 0, 1, 'h' + ZS[b.j1 + 1], !busOK, HNAME[ZS[b.j1 + 1]]);
      sideFurniture(b.x0, b.z1, b.x0, b.z0, -1, 0, 'v' + XS[b.i0], busOK, VNAME[XS[b.i0]]);
      sideFurniture(b.x1, b.z0, b.x1, b.z1, 1, 0, 'v' + XS[b.i1 + 1], !busOK, VNAME[XS[b.i1 + 1]]);
    }
    for (const s of strips) { const e = s.e, k = (e.v ? 'v' + e.a.x : 'h' + e.a.z); sideFurniture(s.cl.x0, s.cl.z0, s.cl.x1, s.cl.z1, s.nx, s.nz, k, Math.round(e.v ? e.a.z : e.a.x) % 240 === 0, e.name); }
    // 공항 정류장
    busStops.push({ x: TX1 + 5.2, z: -40, rot: HP, c: { x: TX1 + 3.4, z: -40 }, line: '6000', roadName: '공항로', name: '하루국제공항' });
    // 정류장 이름 + 정류장 구조물
    const usedStop = new Set();
    for (const s of busStops) {
      let nm = s.name;
      if (!nm) {
        let best = null, bd = 1e9;
        for (const l of landmarks) { const d = Math.hypot(l.x - s.x, l.z - s.z) - l.prio * 25; if (d < bd && Math.hypot(l.x - s.x, l.z - s.z) < 170) { bd = d; best = l; } }
        nm = best ? best.name + ' 앞' : s.roadName + ' 정류장';
      }
      let n2 = nm, k = 2; while (usedStop.has(n2)) n2 = nm + (k === 2 ? ' 건너편' : ' ' + k), k++;
      usedStop.add(n2);
      const { c, rot } = s, ux = Math.cos(rot), uz = -Math.sin(rot), ox = Math.sin(rot), oz = Math.cos(rot);
      D.add(HC.geo.box, M.darkMetal, c.x, SLAB + 2.55, c.z, rot, 4.6, 0.12, 1.8);
      D.add(HC.geo.box, M.glass, c.x - ox * 0.8, SLAB + 1.3, c.z - oz * 0.8, rot, 4.4, 2.3, 0.06, NOSH);
      for (const sd of [-1, 1]) { D.add(HC.geo.box, M.darkMetal, c.x + ux * sd * 2.25 - ox * 0.8, SLAB + 1.3, c.z + uz * sd * 2.25 - oz * 0.8, rot, 0.1, 2.5, 0.1); D.add(HC.geo.box, M.glass, c.x + ux * sd * 2.25 - ox * 0.1, SLAB + 1.3, c.z + uz * sd * 2.25 - oz * 0.1, rot, 0.05, 2.3, 1.3, NOSH); }
      I.bench.add(c.x - ox * 0.35, SLAB, c.z - oz * 0.35, rot, 1);
      sign(n2, { bg: '#0b6e4f', fg: '#ffffff' }, c.x, SLAB + 2.85, c.z, rot, 2.4, { off: 0.0, back: true });
      sign(s.line + '번 버스', { bg: '#1565c0', fg: '#ffffff' }, c.x - ux * 1.5 - ox * 0.85, SLAB + 1.5, c.z - uz * 1.5 - oz * 0.85, rot, 1.4, { off: 0.0, board: false, h: 0.35 });
      C.add(Math.min(c.x - ox * 0.8 - ux * 2.3, c.x - ox * 0.8 + ux * 2.3) - 0.05, Math.max(c.x - ox * 0.8 - ux * 2.3, c.x - ox * 0.8 + ux * 2.3) + 0.05, 0, 2.6, Math.min(c.z - oz * 0.8 - uz * 2.3, c.z - oz * 0.8 + uz * 2.3) - 0.05, Math.max(c.z - oz * 0.8 - uz * 2.3, c.z - oz * 0.8 + uz * 2.3) + 0.05);
      P('bus', n2 + ' 정류장', s.x, SLAB, s.z, rot, { line: s.line, stop: n2 }, 2.2);
    }
    // 편의점 앞 자판기 몇 개
    DOORS.filter((p) => p.data.type === 'conv' && !p.data.gas).slice(0, 4).forEach((p) => { const x = p.x + Math.cos(p.rotY) * -3.2 - Math.sin(p.rotY) * 0.9, z = p.z - Math.sin(p.rotY) * -3.2 - Math.cos(p.rotY) * 0.9; vending(x, z, p.rotY); });

    // =====================================================================
    //  마무리
    // =====================================================================
    for (const k in I) I[k].finish(group).forEach((m) => { if (k === 'blossom') seasonal.blossom.push(m); });
    B.finish(); D.finish(); S.finish();
    atlas.done();
    for (const m of night) { m.userData.nightMax = m.userData.nightMax || 1; }
    M.lampHead.userData.nightMax = 1.4; M.redLight.userData.nightMax = 1.5;
    // 신호등 켜진 불빛 (축 × 색 = 6개 InstancedMesh, 매 프레임 보이기만 바꿈)
    const sigOn = { V: {}, H: {} };
    const sigCol = { r: 0xff2a1a, y: 0xffc21a, g: 0x22ff77 };
    for (const ax of ['V', 'H']) for (const k of ['r', 'y', 'g']) {
      const list = sigLamps[ax][k];
      if (!list.length) continue;
      const mat = new T.MeshBasicMaterial({ color: sigCol[k] });
      const im = new T.InstancedMesh(HC.geo.sphere, mat, list.length);
      const mm = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(0.27, 0.27, 0.13);
      list.forEach((pp, i) => { mm.compose(new T.Vector3(pp[0], pp[1], pp[2]), q, sc); im.setMatrixAt(i, mm); });
      im.frustumCulled = false; im.visible = false;
      group.add(im); sigOn[ax][k] = im;
    }
    // 32초 주기: 세로 초록 12 · 노랑 3 · 모두 빨강 1 · 가로 초록 12 · 노랑 3 · 모두 빨강 1
    const SIG_T = 32;
    const signals = {
      t: 0, nodes: sigNodes,
      state(axis, t) {
        const u = ((t == null ? this.t : t) % SIG_T + SIG_T) % SIG_T, ph = axis === 'V' ? u : (u + 16) % SIG_T;
        return ph < 12 ? 'g' : ph < 15 ? 'y' : 'r';
      },
      // 이 축 차들의 빨간불이 앞으로 몇 초 남았는지 (빨간불이 아니면 0)
      redLeft(axis) {
        const u = (this.t % SIG_T + SIG_T) % SIG_T, ph = axis === 'V' ? u : (u + 16) % SIG_T;
        return ph >= 15 ? SIG_T - ph : 0;
      },
      update(dt) {
        this.t += dt;
        for (const ax of ['V', 'H']) { const st = this.state(ax); for (const k of ['r', 'y', 'g']) if (sigOn[ax][k]) sigOn[ax][k].visible = st === k; }
      }
    };
    signals.update(0);
    let clock = 0;
    const world = {
      id: 'korea', rideCurves, group, colliders: C, groundAt, waterAt, signals, prisonOut: PRISON_OUT,
      bounds: Object.assign({}, BOUNDS),
      spawn: SPAWN || { x: 0, y: SLAB, z: 0, rotY: 0 },
      points, roads, walks,
      river: { axis: 'z', c: RC, half: (RX1 - RX0) / 2, y: WY, x0: RX0, x1: RX1, z0: BOUNDS.z0 - 800, z1: BZ0 },
      seasonal, night, lamps,
      update(dt) {
        clock += Math.min(dt, 0.1);
        signals.update(Math.min(dt, 0.1));
        for (const f of anim) f(dt, clock);
        M.riverWater.map.offset.set(0, (clock * 0.01) % 1);
      },
      stats: { buildMs: 0 }
    };
    world.update(0);
    world.stats.buildMs = Math.round(performance.now() - tStart);
    return world;
  };
})(window.HC);
