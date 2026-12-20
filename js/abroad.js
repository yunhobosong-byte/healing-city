// =====================================================================
// 하루 시티 — 해외 월드: 산(걸어서 오르는 지형) · 지그재그 등산로 · 케이블카 · 호수 · 작은 마을 · 공항
// HC.buildAbroad(scene, countryId) → World (ARCHITECTURE.md 의 World 규약)
// 나라별 스타일(집 모양·색·지붕·간판·나무·산 모양)은 PRESET, 모르는 나라는 generic
// =====================================================================
(function (HC) {
  'use strict';
  const D = () => HC.DATA || {};
  const PI = Math.PI;
  const sstep = (a, b, x) => { const t = HC.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---------------- 노이즈 ----------------
  function hash2(i, j, s) {
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, z, s) {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, s, oct) { let t = 0, a = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += a * vnoise(x * f, z * f, s + o * 17); n += a; a *= 0.5; f *= 2.03; } return t / n; }
  function ridged(x, z, s, oct) { let t = 0, a = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += a * (1 - Math.abs(2 * vnoise(x * f, z * f, s + o * 31) - 1)); n += a; a *= 0.5; f *= 2.1; } return t / n; }

  // ---------------- 나라별 프리셋 ----------------
  const STYLES = {
    chalet: { wall: [0xf1e6d0, 0xe9dcc3, 0xf5efe2], wood: 0x6b4226, roof: [0x4a3b30, 0x5a4636, 0x3e3129], pitch: 0.42, ridgeZ: true, oh: 1.6, band: true, flower: 0xd23a3a, shutter: 0x2f5d3a, stone: true },
    japanese: { wall: [0xece6da, 0xd9d2c4, 0xf2efe8], wood: 0x5a3d2b, roof: [0x3a4250, 0x2f3640, 0x4a4a4a], pitch: 0.32, ridgeZ: false, oh: 1.0, noren: true, band: true },
    cabin: { wall: [0x8b5a2b, 0x7a4b22, 0x9a6a3a], wood: 0x4a2f1a, roof: [0x3f5f3a, 0x5a3a2a, 0x34495e], pitch: 0.5, ridgeZ: false, oh: 1.0, stone: true },
    weatherboard: { wall: [0xf5f5f0, 0xdfe9ef, 0xf3e7c9, 0xd8e8d0], wood: 0xffffff, roof: [0xa33b2c, 0x2f5f4a, 0x4b5563], pitch: 0.28, ridgeZ: false, oh: 0.6 },
    nordic: { wall: [0xa83226, 0xd9a441, 0xf2efe6, 0x8a2b22, 0x3f6f8a], wood: 0xffffff, roof: [0x2a2a2a, 0x3a3a3a], pitch: 0.8, ridgeZ: true, oh: 0.5 },
    savoyard: { wall: [0xf3ead6, 0xe8dcc0, 0xd9cbb0], wood: 0x6b4a2e, roof: [0x4b5563, 0x52525b], pitch: 0.55, ridgeZ: true, oh: 1.4, shutter: 0x3b6ea5, stone: true, band: true },
    generic: { wall: [0xf1e6d0, 0xdfe9ef, 0xf3e7c9, 0xe5d5c5], wood: 0x6b4a2e, roof: [0xa33b2c, 0x4b5563, 0x7c2d12], pitch: 0.45, ridgeZ: false, oh: 0.8 }
  };
  const NAMES = {
    switzerland: { mart: '알펜 마르크트', conv: '베르크 24', cafe: '에델바이스 카페', restaurant: '퐁듀 슈투베', bakery: '브로트 하우스', clothes: '알파인 아웃도어', ski: '글레처 스키 렌탈', bank: '알프 은행', realty: '샬레 부동산', office: '하이알프 투어', gym: '알펜 스파 & 헬스', bar: '라클렛 펍', pharmacy: '아포테케 약국', apt: '호수 아파트', house: '샬레', studio: '베르크 스튜디오' },
    japan: { mart: '후지 마켓', conv: '하루노 24', cafe: '깃사 코모레비', restaurant: '라멘 야마노유', bakery: '빵 공방 사쿠라', clothes: '야마 아웃도어', ski: '후지 스키 렌탈', bank: '미나미 은행', realty: '스미카 부동산', office: '후지야마 트래블', gym: '온천 스파 유모야', bar: '이자카야 츠키', pharmacy: '구스리 약국', apt: '맨션 미즈베', house: '일본식 주택', studio: '1K 맨션 히카리' },
    canada: { mart: '트레일 마켓', conv: '로키 24', cafe: '엘크 커피', restaurant: '로지 그릴', bakery: '메이플 베이커리', clothes: '무스 아웃도어', ski: '노스릿지 스키 렌탈', bank: '노던 파인 은행', realty: '캐빈 리얼티', office: '로키 어드벤처', gym: '핫스프링 스파', bar: '비버 펍', pharmacy: '파인 약국', apt: '다운타운 아파트', house: '통나무 오두막', studio: '트레일 스튜디오' },
    newzealand: { mart: '키위 프레시', conv: '코너 데어리 24', cafe: '플랫화이트 카페', restaurant: '레이크 피시앤칩스', bakery: '파이 키친', clothes: '서던 아웃도어', ski: '서던 스노 렌탈', bank: '쿠루 은행', realty: '레이크뷰 부동산', office: '키아 오라 투어', gym: '레이크 핏 짐', bar: '양털 펍', pharmacy: '케미스트 약국', apt: '셰어 플랫', house: '호숫가 집', studio: '백패커 스튜디오' },
    norway: { mart: '피오르 마켓', conv: '노르 24', cafe: '카페 하이', restaurant: '라크스 연어 식당', bakery: '바케리 솔', clothes: '노르딕 아웃도어', ski: '빈터 스키 렌탈', bank: '노르드 은행', realty: '하브 부동산', office: '오로라 트래블', gym: '사우나 & 헬스 바름', bar: '바이킹 펍', pharmacy: '아포텍 약국', apt: '항구 아파트', house: '빨간 목조 주택', studio: '부두 스튜디오' },
    france: { mart: '마르셰 몽타뉴', conv: '프티 마트 24', cafe: '카페 뒤 글라시에', restaurant: '라 타르티플레트', bakery: '불랑주리 솔레유', clothes: '알피니스트 아웃도어', ski: '네주 스키 렌탈', bank: '방크 알팽', realty: '샬레 이모 부동산', office: '몽블뢰 투어', gym: '스파 알프', bar: '비스트로 르 피크', pharmacy: '파르마시 블랑슈', apt: '산장 아파트', house: '산장', studio: '몽블뢰 스튜디오' },
    generic: { mart: '여행자 마켓', conv: '24시 편의점', cafe: '산마루 카페', restaurant: '산골 식당', bakery: '아침 빵집', clothes: '트레일 아웃도어', ski: '스노 렌탈', bank: '마운틴 은행', realty: '마을 부동산', office: '산마을 관광 안내소', gym: '산마을 헬스', bar: '산장 펍', pharmacy: '마을 약국', apt: '마을 아파트', house: '산마을 주택', studio: '여행자 스튜디오' }
  };
  const PRESET = {
    switzerland: { style: 'chalet', H: 320, shape: 'alp', con: 0.75, tl: 0.42, sl: 0.7, lake: { cx: 225, cz: 140, rx: 95, rz: 70 }, water: 0x3a9bb0, lakeName: '브리엔츠 호수', animals: 'cow', mtnName: '융프라우', mtnH: 4158 },
    japan: { style: 'japanese', H: 300, shape: 'cone', con: 0.4, tl: 0.38, sl: 0.74, lake: { cx: 225, cz: 145, rx: 100, rz: 65 }, water: 0x3d6f8f, lakeName: '가와구치 호수', blossom: true, torii: true, mtnName: '후지산', mtnH: 3776 },
    canada: { style: 'cabin', H: 280, shape: 'alp', con: 0.92, tl: 0.48, sl: 0.78, lake: { cx: 220, cz: 140, rx: 90, rz: 72 }, water: 0x2fa6a3, lakeName: '보우 호수', mtnName: '설퍼산', mtnH: 2451 },
    newzealand: { style: 'weatherboard', H: 240, shape: 'dome', con: 0.25, tl: 0.55, sl: 0.86, lake: { cx: 230, cz: 140, rx: 105, rz: 75 }, water: 0x2f7fb0, lakeName: '와카티푸 호수', animals: 'sheep', mtnName: '벤 로몬드', mtnH: 1748 },
    norway: { style: 'nordic', H: 230, shape: 'dome', con: 0.7, tl: 0.45, sl: 0.88, lake: { cx: 270, cz: 140, rx: 140, rz: 58 }, water: 0x27506b, lakeName: '피오르', fjord: true, mtnName: '울리켄', mtnH: 643 },
    france: { style: 'savoyard', H: 340, shape: 'alp', con: 0.8, tl: 0.4, sl: 0.62, lake: { cx: 225, cz: 140, rx: 80, rz: 62 }, water: 0x5aa5b5, lakeName: '빙하 호수', animals: 'cow', mtnName: '몽블랑', mtnH: 4808 },
    generic: { style: 'generic', H: 270, shape: 'alp', con: 0.6, tl: 0.45, sl: 0.75, lake: { cx: 225, cz: 140, rx: 90, rz: 70 }, water: 0x3a8fb0, lakeName: '산정 호수', animals: 'sheep', mtnName: '큰 산', mtnH: 2500 }
  };

  // 삼각 지붕(용마루가 x 축, 밑면 y=0 폭 z -0.5~0.5, 꼭대기 y=1)
  let PRISM = null;
  function prismGeo() {
    if (PRISM) return PRISM;
    const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], C = [0.5, 0, 0.5], Dd = [-0.5, 0, 0.5], E = [-0.5, 1, 0], F = [0.5, 1, 0];
    const tris = [A, F, B, A, E, F, Dd, C, F, Dd, F, E, A, Dd, E, B, F, C, A, B, C, A, C, Dd];
    const pos = new Float32Array(tris.length * 3); tris.forEach((p, i) => pos.set(p, i * 3));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tris.length * 2), 2));
    g.computeVertexNormals();
    return (PRISM = g);
  }

  // =====================================================================
  HC.buildAbroad = function (scene, countryId) {
    const t0 = performance.now();
    const cid = countryId || 'generic';
    const C = (D().countries || {})[cid] || {};
    const PR = Object.assign({}, PRESET.generic, PRESET[cid] || {});
    const ST = STYLES[PR.style] || STYLES.generic;
    const NM = NAMES[cid] || NAMES.generic;
    const city = C.city || '산마을';
    const mtnName = (C.mountain && C.mountain.name) || PR.mtnName;
    const mtnHreal = (C.mountain && C.mountain.height) || PR.mtnH;
    const cableName = (C.cablecar && C.cablecar.name) || '산악 케이블카';
    const cablePrice = Math.round(((C.cablecar && C.cablecar.price) || 60000) / 2 / 100) * 100; // 편도
    const cableMin = (C.cablecar && C.cablecar.minutes) || 12;
    let seed = 0; for (const ch of cid) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = HC.rng(seed || 7);

    const group = new THREE.Group(); group.name = 'abroad_' + cid; scene.add(group);
    const col = new HC.Colliders(8);
    const B = new HC.Builder(group, { chunk: 1000, colliders: col });
    const snowGroup = new THREE.Group(); group.add(snowGroup);
    const SB = new HC.Builder(snowGroup, { chunk: 400 });
    const blossomGroup = new THREE.Group(); group.add(blossomGroup);
    const BB = new HC.Builder(blossomGroup, { chunk: 400 });
    const points = [], roads = [], walks = [], lamps = [], night = [];
    const M = HC.mat;

    // ---------------- 지형 함수 ----------------
    const H = PR.H;
    const SUM0 = { x: -40, z: -235 };               // 주봉(대략)
    const peaks = [
      { x: SUM0.x, z: SUM0.z, h: H, r: 370, main: true },
      { x: -270, z: -215, h: H * 0.62, r: 200 },
      { x: 190, z: -250, h: H * 0.72, r: 220 },
      { x: 420, z: -60, h: H * 0.5, r: 220 }
    ];
    const lake = PR.lake, WY = -0.4;
    function peakShape(u) {
      // 오목한 산 모양(아래는 완만, 위로 갈수록 가파름) + 꼭대기는 둥글게
      const cap = u < 0.06 ? 1 - (0.06 - u) * (0.06 - u) * 4 : 1;
      if (PR.shape === 'cone') return Math.pow(1 - u, 1.75) * cap;
      if (PR.shape === 'dome') return Math.pow(1 - sstep(0, 1, u), 1.6);
      return Math.pow(1 - u, 1.55) * (0.75 + 0.25 * (1 - sstep(0, 1, u))) * cap;
    }
    function rawH(x, z) {
      let h = 0;
      for (const p of peaks) {
        const d = Math.hypot(x - p.x, z - p.z), u = d / p.r;
        if (u >= 1) continue;
        let v = peakShape(u) * p.h;
        if (PR.shape === 'alp') v *= 0.88 + 0.2 * ridged(x / 150, z / 150, 5, 3) * sstep(0.05, 0.3, u);
        else if (PR.shape === 'dome') v *= 0.88 + 0.22 * fbm(x / 90, z / 90, 9, 3);
        else v *= 0.97 + 0.05 * fbm(x / 60, z / 60, 3, 2);
        h = h > v ? h + v * 0.12 : v + h * 0.12;
      }
      // 바깥 테두리 언덕(맵을 둘러싼 산줄기)
      const e = Math.max(Math.abs(x), Math.abs(z));
      h += sstep(250, 500, e) * (110 + H * 0.35) * (0.45 + 0.8 * fbm(x / 140, z / 140, 21, 3));
      h += (fbm(x / 55, z / 55, 41, 3) - 0.5) * 6;
      return h;
    }
    // 평탄 구역(마을·공항·정거장) — target 높이로 맞춤
    const flats = [
      { x0: -300, x1: 128, z0: 55, z1: 262, h: 0, f: 60 },      // 마을
      { x0: -345, x1: -135, z0: 140, z1: 345, h: 0, f: 30 },    // 공항
      { x0: 100, x1: 330, z0: 222, z1: 285, h: 0, f: 26 }       // 호숫가 남쪽
    ];
    // 정상 위치 찾기(원지형 기준)
    let SX = SUM0.x, SZ = SUM0.z, SH = -1e9;
    for (let dz = -40; dz <= 40; dz += 2) for (let dx = -40; dx <= 40; dx += 2) { const h = rawH(SUM0.x + dx, SUM0.z + dz); if (h > SH) { SH = h; SX = SUM0.x + dx; SZ = SUM0.z + dz; } }
    // 케이블카 정거장: 골짜기(마을 북쪽) ↔ 정상 남쪽 어깨
    const VAL = { x: SX, z: 64 };
    const TOP = { x: SX, z: SZ + 48 };
    TOP.h = rawH(TOP.x, TOP.z);
    flats.push({ x0: VAL.x - 12, x1: VAL.x + 12, z0: VAL.z - 10, z1: VAL.z + 10, h: 0, f: 10 });
    flats.push({ x0: TOP.x - 13, x1: TOP.x + 13, z0: TOP.z - 11, z1: TOP.z + 11, h: TOP.h, f: 14 });
    flats.push({ x0: SX - 5, x1: SX + 5, z0: SZ - 5, z1: SZ + 5, h: SH, f: 8 });  // 정상 평평한 바위
    function lakeS(x, z) { const dx = (x - lake.cx) / lake.rx, dz = (z - lake.cz) / lake.rz; return (Math.sqrt(dx * dx + dz * dz) - 1) * Math.min(lake.rx, lake.rz); }
    function finalH(x, z) {
      let h = rawH(x, z);
      for (const f of flats) {
        const dx = Math.max(f.x0 - x, 0, x - f.x1), dz = Math.max(f.z0 - z, 0, z - f.z1);
        const m = 1 - sstep(0, f.f, Math.hypot(dx, dz));
        if (m > 0) h += (f.h - h) * m;
      }
      const s = lakeS(x, z);
      // 호수 그릇: 물가에서 멀어질수록 점점 가파르게 (끊김 없음)
      const lh = s < 0 ? Math.max(PR.fjord ? -13 : -7, WY - 0.6 + s * (PR.fjord ? 0.5 : 0.22)) : WY - 0.6 + s * 0.25 + (s > 12 ? (s - 12) * (s - 12) * (PR.fjord ? 0.03 : 0.012) : 0);
      if (lh < h) h = lh;
      return h;
    }

    // ---------------- 지형 격자 ----------------
    const EXT = 500, CELL = 5, N = Math.round(EXT * 2 / CELL) + 1, X0 = -EXT;
    const HG = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) HG[j * N + i] = finalH(X0 + i * CELL, X0 + j * CELL);
    function groundAt(x, z) {
      let fx = (x - X0) / CELL, fz = (z - X0) / CELL;
      fx = HC.clamp(fx, 0, N - 1.0001); fz = HC.clamp(fz, 0, N - 1.0001);
      const i = Math.floor(fx), j = Math.floor(fz); fx -= i; fz -= j;
      const h00 = HG[j * N + i], h10 = HG[j * N + i + 1], h01 = HG[(j + 1) * N + i], h11 = HG[(j + 1) * N + i + 1];
      if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
      return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
    }
    const terrainGeo = new THREE.BufferGeometry();
    {
      const pos = new Float32Array(N * N * 3), colr = new Float32Array(N * N * 3);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; pos[k * 3] = X0 + i * CELL; pos[k * 3 + 1] = HG[k]; pos[k * 3 + 2] = X0 + j * CELL; }
      const idx = N * N < 65536 ? new Uint16Array((N - 1) * (N - 1) * 6) : new Uint32Array((N - 1) * (N - 1) * 6); let o = 0;
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
        const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
        idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = b; idx[o++] = c; idx[o++] = d;
      }
      terrainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      terrainGeo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
      terrainGeo.setIndex(new THREE.BufferAttribute(idx, 1));
      terrainGeo.computeVertexNormals();
      terrainGeo.computeBoundingSphere();
    }
    const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true; terrain.matrixAutoUpdate = false; terrain.name = 'terrain';
    group.add(terrain);
    // 정점별 경사·잡음 미리 계산
    const VSL = new Float32Array(N * N), VNZ = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const hx = HG[j * N + Math.min(N - 1, i + 1)] - HG[j * N + Math.max(0, i - 1)], hz = HG[Math.min(N - 1, j + 1) * N + i] - HG[Math.max(0, j - 1) * N + i];
      VSL[k] = Math.hypot(hx, hz) / (2 * CELL);
      VNZ[k] = fbm((X0 + i * CELL) / 23, (X0 + j * CELL) / 23, 77, 2);
    }
    const grassProxy = HC.matU(0x4f9a3c); // sky.js 가 계절색을 넣어 줌 → 지형 색에 반영
    const cGrass = new THREE.Color(), cTmp = new THREE.Color();
    const cRock = new THREE.Color(0x7d7872), cRockD = new THREE.Color(0x5f5a55), cSnow = new THREE.Color(0xf3f6fa), cSand = new THREE.Color(0xb9a98a), cForest = new THREE.Color(), cAlp = new THREE.Color();
    let terrainSeason = null;
    function seasonFromGrass(hex) { return hex === 0xdfe6ea ? 'winter' : hex === 0x9a9a4a ? 'autumn' : hex === 0x7cbf4e ? 'spring' : 'summer'; }
    function recolorTerrain() {
      const hex = grassProxy.color.getHex();
      const season = seasonFromGrass(hex);
      terrainSeason = hex;
      const winter = season === 'winter';
      cGrass.setHex(winter ? 0x6f9a4a : hex);
      cForest.copy(cGrass).multiplyScalar(0.72);
      cAlp.setHex(season === 'autumn' ? 0x9a8a5a : 0x8a9a5a);
      const arr = terrainGeo.attributes.color.array;
      const snowLine = PR.sl * SH, treeLine = PR.tl * SH;
      for (let k = 0; k < N * N; k++) {
        const h = HG[k], sl = VSL[k], nz = VNZ[k];
        const rockW = sstep(0.85, 1.35, sl + (nz - 0.5) * 0.4);
        cTmp.copy(cGrass).lerp(cForest, sstep(0.2, 0.8, nz) * sstep(4, 30, h));
        cTmp.lerp(cAlp, sstep(treeLine, treeLine + SH * 0.15, h));
        cTmp.lerp(nz > 0.5 ? cRock : cRockD, Math.max(rockW, sstep(treeLine + SH * 0.12, treeLine + SH * 0.3, h) * 0.75));
        let snowW = sstep(snowLine, snowLine + SH * 0.06, h + (nz - 0.5) * SH * 0.12) * (1 - rockW * 0.55);
        if (winter) snowW = Math.max(snowW, 0.97 - rockW * 0.75);
        else if (season === 'spring' || season === 'autumn') snowW = Math.max(snowW, sstep(snowLine - SH * 0.12, snowLine, h) * (1 - rockW * 0.6));
        cTmp.lerp(cSnow, snowW);
        if (h < WY + 0.5) cTmp.lerp(cSand, HC.clamp((WY + 0.5 - h) * 1.2, 0, 1));
        arr[k * 3] = cTmp.r; arr[k * 3 + 1] = cTmp.g; arr[k * 3 + 2] = cTmp.b;
      }
      terrainGeo.attributes.color.needsUpdate = true;
    }
    recolorTerrain();

    // ---------------- 보조 함수 ----------------
    const toW = (x, z, rot, lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];
    function P(kind, id, name, x, y, z, rotY, data, r) {
      const p = { kind, id: cid + '_' + id, name, x, y: y == null ? groundAt(x, z) : y, z, r: r || 2, rotY: rotY || 0, data: data || {} };
      points.push(p); return p;
    }
    const segList = [];  // 회전된 원기둥(케이블 등) → 하나로 합침
    const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
    function seg(list, ax, ay, az, bx, by, bz, r, geo) {
      _d.set(bx - ax, by - ay, bz - az); const L = _d.length(); _d.divideScalar(L);
      _q.setFromUnitVectors(_up, _d);
      const m = new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, new THREE.Vector3(r * 2, L, r * 2));
      list.push({ geo: geo || HC.geo.cyl6, m });
    }

    // 공용 재질
    const mats = {
      road: M(0x44474d, { rough: 0.95 }), line: M(0xf5f5f0), walk: M(0xb7b2a8), curb: M(0x9a958c),
      winLit: HC.matU(0x2a3442, { emissive: 0xffd49a, emissiveIntensity: 0, rough: 0.3 }), winDark: M(0x34404e, { rough: 0.25, metal: 0.2 }),
      door: M(0x4a3020), stone: M(0x8c8780), wood: M(ST.wood), dark: M(0x2b2b2b), metal: M(0x9ca3af, { metal: 0.6, rough: 0.4 }),
      snow: M(0xf6f9fc, { rough: 0.9 }), lampHead: HC.matU(0xfff1d0, { emissive: 0xffd9a0, emissiveIntensity: 0 }), pole: M(0x2f3336, { metal: 0.4, rough: 0.5 }),
      glass: M(0x9ec9e0, { transparent: true, opacity: 0.28, rough: 0.05, metal: 0.1, side: 'double' }), concrete: M(0xc9c6bf), white: M(0xf8fafc), red: M(0xc0392b), trunk: M(0x5a4030),
      conifer: M(cid === 'canada' ? 0x234a32 : 0x2b5a3a, { rough: 0.95 }), conifer2: M(0x1f4630, { rough: 0.95 }), fence: M(0x8a6a4a), flower: M(ST.flower || 0xe05a7a)
    };
    mats.winLit.userData.nightMax = 0.7; mats.lampHead.userData.nightMax = 1;
    night.push(mats.winLit, mats.lampHead);
    const leafMats = [HC.matU(0x3f8f3a, { rough: 0.9 }), HC.matU(0x4a9a40, { rough: 0.9 }), HC.matU(0x377f34, { rough: 0.9 })];
    const blossomMat = M(0xf7b6cf, { rough: 0.9 });

    // ---------------- 건물 ----------------
    const keep = [];  // 나무를 심지 않을 사각형
    function noTree(x0, x1, z0, z1) { keep.push([x0, x1, z0, z1]); }
    let winIdx = 0;
    function windowRow(x, z, rot, lx0, lx1, y, faceZ, cnt, ww, wh) {
      for (let k = 0; k < cnt; k++) {
        const lx = cnt === 1 ? (lx0 + lx1) / 2 : lx0 + (lx1 - lx0) * k / (cnt - 1);
        const [wx, wz] = toW(x, z, rot, lx, faceZ);
        const lit = ((winIdx++ * 7919) % 10) < 6;
        B.add(HC.geo.box, lit ? mats.winLit : mats.winDark, wx, y, wz, rot, ww, wh, 0.12);
        if (ST.shutter) for (const s of [-1, 1]) { const [sx, sz] = toW(x, z, rot, lx + s * (ww / 2 + 0.3), faceZ); B.add(HC.geo.box, M(ST.shutter), sx, y, sz, rot, 0.5, wh, 0.1); }
        if (ST.flower && y < 6) { const [fx, fz] = toW(x, z, rot, lx, faceZ + 0.25); B.add(HC.geo.box, mats.flower, fx, y - wh / 2 - 0.15, fz, rot, ww, 0.3, 0.35); }
      }
    }
    function sideWindows(x, z, rot, faceX, d, y, cnt) {
      for (let k = 0; k < cnt; k++) {
        const lz = -d / 2 + d * (k + 0.5) / cnt;
        const [wx, wz] = toW(x, z, rot, faceX, lz);
        B.add(HC.geo.box, ((winIdx++ * 7919) % 10) < 6 ? mats.winLit : mats.winDark, wx, y, wz, rot + PI / 2, 1.2, 1.3, 0.12);
      }
    }
    // o: {x,z,w,d,h,rot,floors,wall,roof,sign,signBg,door:{kind,type,id,name,data}, flat, shop}
    function building(o) {
      const { x, z, w, d, rot } = o;
      const floors = o.floors || 2, h = o.h || floors * 3.2;
      const wall = M(o.wall != null ? o.wall : HC.pick(rnd, ST.wall), { rough: 0.9 });
      const roofC = o.roof != null ? o.roof : HC.pick(rnd, ST.roof);
      const y0 = groundAt(x, z);
      // 몸체 (충돌)
      B.box(x, y0 + h / 2, z, w, h, d, wall, { rotY: rot, collide: true });
      if (ST.stone && !o.flat) B.add(HC.geo.box, mats.stone, x, y0 + 0.5, z, rot, w + 0.2, 1.0, d + 0.2);
      if (ST.band && floors > 1) { const [bx, bz] = toW(x, z, rot, 0, 0); B.add(HC.geo.box, mats.wood, bx, y0 + 3.2, bz, rot, w + 0.12, 0.25, d + 0.12); }
      if (PR.style === 'chalet' && floors > 1) { const [bx, bz] = toW(x, z, rot, 0, 0); B.add(HC.geo.box, mats.wood, bx, y0 + 3.3 + (h - 3.3) / 2, bz, rot, w + 0.06, h - 3.3, d + 0.06); }
      // 지붕
      if (o.flat) {
        B.add(HC.geo.box, M(0x5b5f66), x, y0 + h + 0.2, z, rot, w + 0.4, 0.4, d + 0.4);
        SB.add(HC.geo.box, mats.snow, x, y0 + h + 0.48, z, rot, w + 0.3, 0.16, d + 0.3);
      } else {
        const ridgeZ = o.ridgeZ != null ? o.ridgeZ : ST.ridgeZ;
        const span = ridgeZ ? w : d, len = ridgeZ ? d : w;
        const rh = Math.max(1.2, span / 2 * (o.pitch || ST.pitch) * 2);
        const oh = ST.oh;
        const rr = rot + (ridgeZ ? PI / 2 : 0);
        B.add(prismGeo(), M(roofC, { rough: 0.8 }), x, y0 + h, z, rr, len + oh * 2, rh, span + oh * 2);
        SB.add(prismGeo(), mats.snow, x, y0 + h + 0.18, z, rr, len + oh * 2 + 0.1, rh, span + oh * 2 + 0.1);
        if (o.chimney !== false && rnd() < 0.6) { const [cx, cz] = toW(x, z, rot, w * 0.25, -d * 0.15); B.add(HC.geo.box, mats.stone, cx, y0 + h + rh * 0.6, cz, rot, 0.8, rh * 0.9, 0.8); }
      }
      // 창문
      const fz = d / 2 + 0.03;
      for (let f = 0; f < floors; f++) {
        const wy = y0 + 1.7 + f * 3.2;
        const n = Math.max(1, Math.floor(w / 3.4));
        if (f === 0 && o.door) {
          if (o.shop) { // 큰 진열창
            for (const s of [-1, 1]) { const [sx, sz] = toW(x, z, rot, s * (w / 4 + 0.6), fz); B.add(HC.geo.box, mats.winLit, sx, y0 + 1.6, sz, rot, w / 2 - 2.6, 2.0, 0.12); }
          } else windowRow(x, z, rot, -w / 2 + 1.6, -1.8, wy, fz, Math.max(1, Math.floor(n / 2)), 1.2, 1.3);
        } else windowRow(x, z, rot, -w / 2 + 1.6, w / 2 - 1.6, wy, fz, n, 1.2, 1.3);
        windowRow(x, z, rot, -w / 2 + 1.6, w / 2 - 1.6, wy, -fz, n, 1.2, 1.3);
        sideWindows(x, z, rot, w / 2 + 0.03, d, wy, Math.max(1, Math.floor(d / 4)));
        sideWindows(x, z, rot, -w / 2 - 0.03, d, wy, Math.max(1, Math.floor(d / 4)));
        if (o.balcony && f > 0) {
          const [bx, bz] = toW(x, z, rot, 0, d / 2 + 0.7), [rx, rz] = toW(x, z, rot, 0, d / 2 + 1.35);
          B.add(HC.geo.box, mats.wood, bx, y0 + f * 3.2 + 0.05, bz, rot, w * 0.7, 0.15, 1.4);
          B.add(HC.geo.box, mats.wood, rx, y0 + f * 3.2 + 0.6, rz, rot, w * 0.7, 1.0, 0.08);
        }
      }
      // 문·간판·차양
      if (o.door) {
        const [dx, dz] = toW(x, z, rot, 0, d / 2 + 0.05);
        B.add(HC.geo.box, mats.door, dx, y0 + 1.25, dz, rot, 1.8, 2.5, 0.12);
        const [sx, sz] = toW(x, z, rot, 0, d / 2 + 0.75);
        B.add(HC.geo.box, mats.stone, sx, y0 + 0.08, sz, rot, 3.0, 0.16, 1.4);
        if (o.sign) {
          const tex = HC.textTex(o.sign, { bg: o.signBg || '#2b2118', fg: o.signFg || '#fff7e6', w: 512, h: 128, border: o.signBorder || '#c8a46a' });
          const sm = M(0xffffff, { map: tex, rough: 0.7, emissive: 0x222222, emissiveIntensity: 0.4 });
          // 간판은 차양·처마보다 앞으로 내밀어 가려지지 않게
          const sw = Math.min(w - 1, 5.2), out = o.shop ? 2.0 : 1.2;
          const [gx, gz] = toW(x, z, rot, 0, d / 2 + out);
          const [bx2, bz2] = toW(x, z, rot, 0, d / 2 + out - 0.06);
          B.add(HC.geo.box, M(0x2b2118), bx2, y0 + 3.15, bz2, rot, sw + 0.2, sw / 4 + 0.2, 0.08);
          B.add(HC.geo.plane, sm, gx, y0 + 3.15, gz, rot, sw, sw / 4, 1);
          if (o.shop) { const [ax, az] = toW(x, z, rot, 0, d / 2 + 0.9); B.add(HC.geo.box, M(o.awning || HC.pick(rnd, [0x8b1e1e, 0x1e4d2b, 0x1e3a5f, 0x7c4a12])), ax, y0 + 2.75, az, rot, w - 1.2, 0.18, 1.8, { rotX: 0.25 }); }
          if (ST.noren && o.shop) { const [nx, nz] = toW(x, z, rot, 0, d / 2 + 0.2); B.add(HC.geo.box, M(0x1e3a5f), nx, y0 + 2.2, nz, rot, 2.0, 0.6, 0.04); }
        }
        const dd = o.door;
        const [px, pz] = toW(x, z, rot, 0, d / 2 + 1.0);
        return P(dd.kind || 'door', dd.id, dd.name, px, y0, pz, rot, dd.data, 2);
      }
      return null;
    }

    // ---------------- 도로·인도 ----------------
    function road(x0, z0, x1, z1, w) {
      roads.push({ x0, z0, x1, z1, w });
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0);
      // 긴 상자는 잘게 나눔 (가까이서 보면 큰 삼각형이 깨지는 GPU 가 있음)
      const nseg = Math.ceil((L + w) / 20);
      for (let k = 0; k < nseg; k++) { const s0 = -(L + w) / 2 + (k + 0.5) * (L + w) / nseg; B.add(HC.geo.box, mats.road, cx + Math.sin(rot) * s0, 0.02, cz + Math.cos(rot) * s0, rot, w, 0.04, (L + w) / nseg + 0.02, { shadow: false }); }
      // 중앙선 점선
      for (let s = -L / 2 + 3; s < L / 2 - 3; s += 8) B.add(HC.geo.box, mats.line, cx + Math.sin(rot) * s, 0.045, cz + Math.cos(rot) * s, rot, 0.18, 0.01, 3.5, { shadow: false });
      // 양쪽 인도(걸을 수 있는 바닥)
      for (const sd of [-1, 1]) {
        const ox = Math.cos(rot) * sd * (w / 2 + 1.5), oz = -Math.sin(rot) * sd * (w / 2 + 1.5);
        const ns2 = Math.ceil((L - w * 0.2) / 20);
        for (let k = 0; k < ns2; k++) { const s0 = -(L - w * 0.2) / 2 + (k + 0.5) * (L - w * 0.2) / ns2; B.add(HC.geo.box, mats.walk, cx + ox + Math.sin(rot) * s0, 0.07, cz + oz + Math.cos(rot) * s0, rot, 3, 0.14, (L - w * 0.2) / ns2 + 0.01, { shadow: false }); }
        const ax = cx + ox - Math.sin(rot) * (L / 2 - w * 0.1), az = cz + oz - Math.cos(rot) * (L / 2 - w * 0.1), bx = cx + ox + Math.sin(rot) * (L / 2 - w * 0.1), bz = cz + oz + Math.cos(rot) * (L / 2 - w * 0.1);
        col.add(Math.min(ax, bx) - (Math.abs(Math.cos(rot)) * 1.5), Math.max(ax, bx) + (Math.abs(Math.cos(rot)) * 1.5), -0.2, 0.14, Math.min(az, bz) - (Math.abs(Math.sin(rot)) * 1.5), Math.max(az, bz) + (Math.abs(Math.sin(rot)) * 1.5), 'walk');
        walks.push({ x0: ax, z0: az, x1: bx, z1: bz });
      }
      noTree(Math.min(x0, x1) - w / 2 - 4, Math.max(x0, x1) + w / 2 + 4, Math.min(z0, z1) - w / 2 - 4, Math.max(z0, z1) + w / 2 + 4);
    }
    function lamp(x, z, rot) {
      const y = groundAt(x, z);
      B.add(HC.geo.cyl6, mats.pole, x, y + 2.4, z, 0, 0.16, 4.8, 0.16);
      const [hx, hz] = [x + Math.sin(rot) * 0.6, z + Math.cos(rot) * 0.6];
      B.add(HC.geo.box, mats.pole, (x + hx) / 2, y + 4.75, (z + hz) / 2, rot, 0.08, 0.08, 0.7);
      B.add(HC.geo.box, mats.lampHead, hx, y + 4.6, hz, rot, 0.45, 0.25, 0.45);
      col.add(x - 0.12, x + 0.12, y, y + 4.8, z - 0.12, z + 0.12);
      lamps.push({ x: hx, y: y + 4.6, z: hz });
    }
    function bench(id, x, z, rotY, name) {
      const y = groundAt(x, z);
      B.add(HC.geo.box, mats.wood, x, y + 0.45, z, rotY, 1.8, 0.08, 0.5);
      const [bx, bz] = [x - Math.sin(rotY) * 0.25, z - Math.cos(rotY) * 0.25];
      B.add(HC.geo.box, mats.wood, bx, y + 0.75, bz, rotY, 1.8, 0.45, 0.06);
      for (const s of [-0.75, 0.75]) { const [lx, lz] = toW(x, z, rotY, s, 0); B.add(HC.geo.box, mats.pole, lx, y + 0.22, lz, rotY, 0.08, 0.44, 0.45); }
      return P('bench', id, name || '벤치', x, y + 0.45, z, rotY, {}, 1.4);
    }
    function signPost(x, z, rot, text, w) {
      const y = groundAt(x, z);
      w = w || 3;
      for (const s of [-1, 1]) { const [px, pz] = toW(x, z, rot, s * w * 0.42, 0); B.add(HC.geo.box, mats.wood, px, y + 1.1, pz, rot, 0.14, 2.2, 0.14); }
      const tex = HC.textTex(text, { bg: '#3b2a1a', fg: '#fff3d6', w: 512, h: 160, border: '#d6b27a' });
      const m = M(0xffffff, { map: tex, rough: 0.8 });
      B.add(HC.geo.box, mats.wood, x, y + 1.75, z, rot, w + 0.1, w * 0.32 + 0.1, 0.08);
      B.add(HC.geo.plane, m, x + Math.sin(rot) * 0.05, y + 1.75, z + Math.cos(rot) * 0.05, rot, w, w * 0.31, 1);
      B.add(HC.geo.plane, m, x - Math.sin(rot) * 0.05, y + 1.75, z - Math.cos(rot) * 0.05, rot + PI, w, w * 0.31, 1);
    }

    // 도로망 (평평한 마을 바닥 y=0)
    road(-245, 150, -100, 150, 10); road(-100, 150, -20, 150, 10); road(-20, 150, 60, 150, 10); road(60, 150, 118, 150, 10);
    for (const x of [-100, -20, 60]) { road(x, 76, x, 150, 8); road(x, 150, x, 230, 8); }
    road(-100, 76, -20, 76, 8); road(-20, 76, 60, 76, 8);
    road(-100, 230, -20, 230, 8); road(-20, 230, 60, 230, 8); road(60, 230, 150, 230, 8); road(150, 230, 290, 230, 8);
    road(-245, 150, -245, 172, 10);   // 공항 앞
    // 호숫가 산책로
    const promX = lake.cx - lake.rx - 9;
    for (let z = lake.cz - 50; z < 222; z += 18) B.add(HC.geo.box, mats.walk, promX, 0.06, Math.min(z + 9, 222 - 9 + 0), 0, 3, 0.12, 18, { shadow: false });
    col.add(promX - 1.5, promX + 1.5, -0.2, 0.12, lake.cz - 50, 222, 'walk');
    walks.push({ x0: promX, z0: lake.cz - 50, x1: promX, z1: 150 }, { x0: promX, z0: 150, x1: promX, z1: 224 });
    // 마을 광장(작은 분수)
    {
      const fx = -60, fz = 190;
      B.add(HC.geo.cyl, mats.stone, fx, 0.35, fz, 0, 7, 0.7, 7); col.add(fx - 3.4, fx + 3.4, 0, 0.7, fz - 3.4, fz + 3.4);
      B.add(HC.geo.cyl, M(PR.water, { rough: 0.15 }), fx, 0.62, fz, 0, 6.2, 0.1, 6.2);
      B.add(HC.geo.cyl, mats.stone, fx, 1.4, fz, 0, 0.8, 2.0, 0.8);
      bench('plaza_b1', fx - 7, fz, -PI / 2, '광장 벤치'); bench('plaza_b2', fx + 7, fz, PI / 2, '광장 벤치');
    }

    // ---------------- 가게·집 배치 ----------------
    const sb = { mart: '#14532d', conv: '#1e3a8a', cafe: '#5b3a1e', restaurant: '#7c2d12', bakery: '#92400e', clothes: '#1f2937', ski: '#0c4a6e', bank: '#1e3a5f', realty: '#3f3f46', office: '#0f172a', gym: '#4c1d95', bar: '#3b0d0d', pharmacy: '#166534' };
    const shop = (key, type, x, z, w, d, rot, floors, extra) => building(Object.assign({ x, z, w, d, rot, floors, shop: true, sign: NM[key], signBg: sb[key], door: { id: key, name: NM[key], data: Object.assign({ type, biz: cid + '_' + key }, extra || {}) } }, {}));
    // 큰길 북쪽(앞=+z) · 남쪽(앞=-z)
    const N0 = 141, S0 = 159;
    const north = [['mart', 'mart', -160, 22, 16, 1], ['bakery', 'bakery', -130, 12, 11, 2], ['cafe', 'cafe', -80, 13, 12, 2], ['restaurant', 'restaurant', -50, 16, 13, 2, { menu: 'abroad_' + cid }], ['bank', 'bank', 0, 16, 13, 2], ['pharmacy', 'pharmacy', 28, 11, 10, 2], ['conv', 'conv', 80, 12, 10, 1], ['bar', 'bar', 104, 12, 11, 2]];
    for (const [key, type, x, w, d, fl, ex] of north) shop(key, type, x, N0 - d / 2, w, d, 0, fl, ex);
    const south = [['clothes', 'clothes', -165, 16, 13, 2], ['ski', 'clothes', -132, 14, 12, 2, { ski: true }], ['realty', 'realty', -82, 12, 10, 2], ['office', 'office', -48, 18, 14, 3, { company: cid + '_tourism' }], ['gym', 'gym', 5, 18, 14, 2]];
    for (const [key, type, x, w, d, fl, ex] of south) shop(key, type, x, S0 + d / 2, w, d, PI, fl, ex);
    // 호텔(외관만) + 기념품 건물들
    building({ x: 30, z: S0 + 9, w: 22, d: 18, rot: PI, floors: 4, balcony: true, sign: city + ' 호텔', signBg: '#3f2a14' , door: null });
    // 아파트 (apt)
    const apts = [[88, S0 + 9, PI], [-160, 92, PI], [20, 92, PI]];
    apts.forEach(([x, z, rot], i) => {
      const nm = NM.apt + ' ' + 'ABC'[i] + '동';
      building({ x, z, w: 20, d: 13, rot, floors: 4, balcony: true, sign: nm, signBg: '#334155', door: { id: 'apt_' + i, name: nm, data: { type: 'apt', biz: cid + '_apt_' + i } } });
      const [cx, cz] = toW(x, z, rot, 13, 7);
      P('carlot', 'apt_lot_' + i, nm + ' 주차장', cx, 0, cz, rot, { home: 'apt' }, 2.5);
    });
    // 스튜디오(원룸)
    building({ x: -130, z: 92, w: 14, d: 11, rot: PI, floors: 3, sign: NM.studio, signBg: '#475569', door: { id: 'studio', name: NM.studio, data: { type: 'oneroom', biz: cid + '_studio' } } });
    // 주택 (house) — 남쪽 주택가 + 호숫가
    const houses = [[-80, 216, 0], [-45, 216, 0], [5, 216, 0], [35, 216, 0], [-80, 244, PI], [-45, 244, PI], [5, 244, PI], [35, 244, PI], [180, 244, PI], [215, 244, PI], [250, 244, PI]];
    houses.forEach(([x, z, rot], i) => {
      const hid = cid + '_house_' + i;
      const nm = NM.house + ' ' + (i + 1) + '호';
      building({ x, z, w: 12, d: 10, rot, floors: 2, door: { id: 'house_' + i, name: nm, data: { type: 'house', houseId: hid, biz: hid } } });
      const [cx, cz] = toW(x, z, rot, 8.5, 6.5);
      P('carlot', 'house_lot_' + i, nm + ' 주차', cx, 0, cz, rot, { home: 'house', houseId: hid }, 2.5);
      // 낮은 울타리
      for (const s of [-1, 1]) { const [fx, fz] = toW(x, z, rot, s * 7.5, 0); B.add(HC.geo.box, mats.fence, fx, 0.45, fz, rot, 0.1, 0.9, 12); }
    });
    // ATM
    P('atm', 'atm_bank', NM.bank + ' ATM', 9, 0, N0 + 1.2, 0, {}, 1.4);
    P('atm', 'atm_conv', 'ATM', 88, 0, N0 + 1.2, 0, {}, 1.4);
    P('atm', 'atm_airport', 'ATM', -228, 0, 176, PI, {}, 1.4);
    B.boxB(9, 0, N0 + 0.6, 0.9, 1.8, 0.6, M(0x1e3a8a)); B.boxB(88, 0, N0 + 0.6, 0.9, 1.8, 0.6, M(0x1e3a8a)); B.boxB(-228, 0, 175.4, 0.9, 1.8, 0.6, M(0x1e3a8a));
    // 가로등
    for (let x = -235; x <= 115; x += 26) { lamp(x, 144.3, PI); lamp(x + 13, 155.7, 0); }
    for (const x of [-100, -20, 60]) for (let z = 86; z <= 222; z += 24) if (Math.abs(z - 150) > 10) lamp(x + 5.3, z, -PI / 2);
    for (let x = 75; x <= 285; x += 28) lamp(x, 235.3, PI);
    for (let z = lake.cz - 45; z <= 220; z += 24) lamp(promX - 2, z, PI / 2);
    // 버스 정류장
    const busStop = (id, name, x, z, rot, stop) => {
      const y = groundAt(x, z);
      B.add(HC.geo.box, M(0x1f6f8b), x, y + 1.4, z, rot, 0.12, 2.8, 0.12);
      const tex = HC.textTex('🚌 ' + name, { bg: '#0f5d7a', fg: '#ffffff', w: 512, h: 128 });
      B.add(HC.geo.plane, M(0xffffff, { map: tex }), x + Math.sin(rot) * 0.08, y + 2.6, z + Math.cos(rot) * 0.08, rot, 1.6, 0.4, 1);
      return P('bus', id, name, x, y, z, rot, { line: cid + '_bus', stop }, 2);
    };
    busStop('bus_airport', city + ' 공항', -215, 143.5, PI, 0);
    busStop('bus_center', '마을 중심', -35, 143.5, PI, 1);
    busStop('bus_lake', promX > 0 ? '호숫가' : '호숫가', 112, 156.5, 0, 2);
    busStop('bus_cable', '케이블카 · 등산로 입구', VAL.x + 14, 82, PI, 3);

    // ---------------- 공항 ----------------
    {
      const tx = -245, tz = 196, tw = 58, td = 22;
      B.box(tx, 5, tz, tw, 10, td, M(0xe5e7eb), { collide: true });
      B.add(HC.geo.box, mats.winLit, tx, 4.5, tz - td / 2 - 0.05, 0, tw - 4, 5, 0.1);
      B.add(HC.geo.box, M(0x9ca3af, { metal: 0.5, rough: 0.4 }), tx, 10.4, tz, 0, tw + 3, 0.8, td + 4);
      SB.add(HC.geo.box, mats.snow, tx, 10.9, tz, 0, tw + 2.8, 0.2, td + 3.8);
      B.add(HC.geo.box, M(0x9ca3af), tx, 3.6, tz - td / 2 - 2.5, 0, 12, 0.3, 5);
      const tex = HC.textTex('✈️ ' + city + ' 국제공항', { bg: '#0c4a6e', fg: '#ffffff', w: 1024, h: 128 });
      B.add(HC.geo.plane, M(0xffffff, { map: tex, emissive: 0x333333, emissiveIntensity: 0.5 }), tx, 8.6, tz - td / 2 - 0.12, PI, 20, 2.5, 1);
      B.add(HC.geo.box, mats.door, tx, 1.3, tz - td / 2 - 0.08, 0, 4, 2.6, 0.1);
      P('door', 'airport', city + ' 국제공항', tx, 0, tz - td / 2 - 1.2, PI, { type: 'airport', biz: cid + '_airport' }, 2.6);
      // 관제탑
      B.box(tx - 40, 11, tz + 8, 5, 22, 5, M(0xd1d5db), { collide: true });
      B.add(HC.geo.box, mats.winLit, tx - 40, 23, tz + 8, 0, 7, 3, 7);
      B.add(HC.geo.box, M(0x4b5563), tx - 40, 24.8, tz + 8, 0, 7.6, 0.6, 7.6);
      // 활주로
      const rz = 290;
      for (let x = -340; x < -130; x += 21) B.add(HC.geo.box, M(0x3a3c40), x + 10.5, 0.03, rz, 0, 21.02, 0.05, 30, { shadow: false });
      for (let x = -330; x < -140; x += 16) B.add(HC.geo.box, mats.line, x, 0.06, rz, 0, 8, 0.01, 0.6, { shadow: false });
      B.add(HC.geo.box, M(0x3a3c40), -205, 0.03, 245, 0, 14, 0.05, 60, { shadow: false });
      SB.add(HC.geo.box, mats.snow, -235, 0.07, rz - 17, 0, 210, 0.04, 3);
      SB.add(HC.geo.box, mats.snow, -235, 0.07, rz + 17, 0, 210, 0.04, 3);
      // 세워 둔 비행기
      const px = -205, pz = 238, pm = M(0xf8fafc, { rough: 0.4 });
      B.add(HC.geo.cyl, pm, px, 3, pz, 0, 3.4, 30, 3.4, { rotX: PI / 2 });
      B.add(HC.geo.sphere, pm, px, 3, pz - 15, 0, 3.4, 3.4, 5);
      B.add(HC.geo.box, pm, px, 2.6, pz + 1, 0, 30, 0.4, 5);
      B.add(HC.geo.box, M(0xc0392b), px, 7, pz + 13.5, 0, 0.4, 6, 4);
      B.add(HC.geo.box, pm, px, 3.4, pz + 14, 0, 10, 0.3, 2.5);
      for (const s of [-1, 1]) B.add(HC.geo.cyl, M(0x9ca3af), px + s * 7, 1.8, pz, 0, 1.6, 3.5, 1.6, { rotX: PI / 2 });
      col.add(px - 2, px + 2, 0, 5, pz - 16, pz + 16);
      noTree(-345, -135, 140, 345);
      P('carlot', 'airport_lot', '공항 주차장', -268, 0, 178, PI, { home: 'airport' }, 3);
    }

    // ---------------- 호수 ----------------
    const lakeBox = { x0: lake.cx - lake.rx - 3, x1: lake.cx + lake.rx + 3, z0: lake.cz - lake.rz - 3, z1: lake.cz + lake.rz + 3 };
    const waterMat = M(PR.water, { rough: 0.12, metal: 0.25, transparent: true, opacity: 0.86, depthWrite: true });
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(lakeBox.x1 - lakeBox.x0 + 10, lakeBox.z1 - lakeBox.z0 + 10), waterMat);
    waterMesh.rotation.x = -PI / 2; waterMesh.position.set((lakeBox.x0 + lakeBox.x1) / 2, WY, (lakeBox.z0 + lakeBox.z1) / 2);
    waterMesh.receiveShadow = true; group.add(waterMesh);
    const iceMesh = new THREE.Mesh(waterMesh.geometry, M(0xb4d4e8, { rough: 0.3, metal: 0.1 }));
    iceMesh.rotation.x = -PI / 2; iceMesh.position.copy(waterMesh.position); iceMesh.position.y = WY + 0.03; iceMesh.visible = false; iceMesh.receiveShadow = true;
    group.add(iceMesh);
    function waterAt(x, z) {
      if (x < lakeBox.x0 - 5 || x > lakeBox.x1 + 5 || z < lakeBox.z0 - 5 || z > lakeBox.z1 + 5) return null;
      return groundAt(x, z) < WY ? WY : null;
    }
    const river = { axis: 'x', c: lake.cz, half: lake.rz + 3, y: WY, x0: lakeBox.x0, x1: lakeBox.x1, z0: lakeBox.z0, z1: lakeBox.z1 };
    // 선착장(부두) — 호수 서쪽
    {
      const shoreX = lake.cx - lake.rx, pz = lake.cz;
      const px0 = shoreX - 6, px1 = shoreX + 22, top = 0.35;
      B.add(HC.geo.box, mats.wood, (px0 + px1) / 2, top - 0.15, pz, 0, px1 - px0, 0.3, 4);
      for (let x = px0 + 4; x <= px1; x += 4) for (const s of [-1.8, 1.8]) B.add(HC.geo.cyl6, mats.trunk, x, -1.5, pz + s, 0, 0.3, 3.8, 0.3);
      col.add(px0, px1, top - 0.3, top, pz - 2, pz + 2, 'walk');
      SB.add(HC.geo.box, mats.snow, (px0 + px1) / 2, top + 0.03, pz, 0, px1 - px0, 0.05, 3.9);
      P('fish', 'fish_pier', '부두 낚시터', px1 - 1, top, pz, PI / 2, { where: 'lake' }, 2);
      P('boat', 'boat_dock', '보트 대여소', px0 + 4, top, pz + 1, PI / 2, { spawn: { x: px1 + 7, z: pz + 6, rotY: PI / 2 } }, 2.5);
      bench('pier_bench', px0 + 10, pz - 1.3, 0, '부두 벤치');
      building({ x: px0 - 4, z: pz - 12, w: 8, d: 6, rot: PI / 2, floors: 1, sign: '⛵ 보트 · 낚시', signBg: '#0c4a6e', door: null, chimney: false });
    }
    // 호숫가 낚시 자리 + 얼음낚시 자리
    {
      const angs = [PI * 0.62, PI * 0.85, PI * 1.25, PI * 1.55, PI * 0.35];
      angs.forEach((a, i) => {
        const ex = Math.cos(a), ez = Math.sin(a);
        // 물가 (호수 바깥으로 s≈3.5)
        let x = lake.cx + ex * lake.rx, z = lake.cz + ez * lake.rz;
        for (let k = 0; k < 80 && (lakeS(x, z) < 3.2 || waterAt(x, z) != null); k++) { x += ex * 0.7; z += ez * 0.7; }
        if (x < -340 || x > 340 || z < -340 || z > 340) return;
        P('fish', 'fish_' + i, PR.lakeName + ' 낚시터', x, null, z, Math.atan2(-ex, -ez), { where: 'lake' }, 2);
        if (i < 3) bench('lake_bench_' + i, x + ez * 3, z - ex * 3, Math.atan2(-ex, -ez), '호숫가 벤치');
        const ix = lake.cx + ex * lake.rx * 0.7, iz = lake.cz + ez * lake.rz * 0.7;
        if (ix < 330 && i < 4) P('icefish', 'ice_' + i, '얼음낚시 자리', ix, WY + 0.05, iz, 0, { lake: true }, 2.2);
      });
      P('view', 'lake_view', PR.lakeName + ' 전망', promX, 0.12, lake.cz - 40, -PI / 2, {}, 2);
    }

    // ---------------- 등산로 (지그재그) ----------------
    const TH = { x: -128, z: 66 };
    let trail = [];
    {
      const a0 = Math.atan2(TH.z - SZ, TH.x - SX), r0 = Math.hypot(TH.x - SX, TH.z - SZ);
      const raw = [];
      const legs = 13;
      for (let i = 0; i <= 900; i++) {
        const t = i / 900;
        const r = r0 * (1 - t) + 3 * t;
        const tri = 2 * Math.abs(((t * legs + 0.5) % 2) - 1) - 1;  // 삼각파 = 지그재그
        const amp = Math.min(0.9, 70 / Math.max(r, 20)) * sstep(0, 0.06, t) * (1 - sstep(0.9, 1, t));
        const a = a0 + amp * tri;
        raw.push([SX + Math.cos(a) * r, SZ + Math.sin(a) * r]);
      }
      raw.unshift([TH.x, TH.z + 6]);
      // 2m 간격으로 다시 샘플
      trail.push(raw[0]);
      let acc = 0;
      for (let i = 1; i < raw.length; i++) {
        const [ax, az] = raw[i - 1], [bx, bz] = raw[i];
        let L = Math.hypot(bx - ax, bz - az), s = 0;
        while (acc + L - s >= 2) { s += 2 - acc; acc = 0; const t = s / L; trail.push([ax + (bx - ax) * t, az + (bz - az) * t]); }
        acc += L - s;
      }
      trail.push([SX, SZ]);
    }
    // 정상 → 케이블카 정거장 연결 길
    const spur = [];
    { const n = Math.ceil(Math.hypot(TOP.x - SX, TOP.z + 8 - SZ) / 2); for (let i = 0; i <= n; i++) spur.push([SX + (TOP.x + 9 - SX) * i / n, SZ + (TOP.z - SZ) * i / n]); }
    let trailLen = 0; for (let i = 1; i < trail.length; i++) trailLen += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
    const trailGrid = new Set();
    function ribbon(path, width, mat, lift) {
      const n = path.length, pos = new Float32Array(n * 2 * 3), idx = [];
      for (let i = 0; i < n; i++) {
        const [x, z] = path[i], [px, pz] = path[Math.max(0, i - 1)], [nx, nz] = path[Math.min(n - 1, i + 1)];
        let dx = nx - px, dz = nz - pz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        for (const s of [-1, 1]) {
          const ex = x + dz * s * width / 2, ez = z - dx * s * width / 2, k = (i * 2 + (s > 0 ? 1 : 0)) * 3;
          pos[k] = ex; pos[k + 1] = groundAt(ex, ez) + lift; pos[k + 2] = ez;
        }
        trailGrid.add(Math.round(x / 6) + ',' + Math.round(z / 6));
        if (i < n - 1) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      // 감김 방향이 아래를 향하면 뒤집기
      if (g.attributes.normal.array[1] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
      return m;
    }
    const trailMat = new THREE.MeshLambertMaterial({ color: 0x9a7b55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    ribbon(trail, 2.0, trailMat, 0.08);
    ribbon(spur, 2.0, trailMat, 0.08);
    const nearTrail = (x, z) => { const i = Math.round(x / 6), j = Math.round(z / 6); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (trailGrid.has((i + a) + ',' + (j + b))) return true; return false; };
    // 등산로 표지 · 지점
    const kmTxt = (trailLen / 1000).toFixed(1) + 'km';
    const thP = P('trail', 'trailhead', mtnName + ' 등산로 입구', TH.x, 0, TH.z + 4, PI, { desc: `지그재그 길을 따라 ${mtnName} 정상까지 올라가요. 길이 ${kmTxt}, 오르막이 꽤 길어요. 물과 간식을 챙기세요!`, length: kmTxt, mountain: mtnName }, 2.4);
    signPost(TH.x + 4, TH.z + 3, PI, `⛰️ ${mtnName} 등산로\n정상 ${mtnHreal.toLocaleString('ko-KR')}m · ${kmTxt}`, 3.4);
    if (PR.torii) {
      const tm = M(0xc0392b), tx = TH.x, tz = TH.z - 2, ty = groundAt(tx, tz);
      for (const s of [-1, 1]) B.add(HC.geo.cyl, tm, tx + s * 2.2, ty + 2.6, tz, 0, 0.4, 5.2, 0.4);
      B.add(HC.geo.box, tm, tx, ty + 5.3, tz, 0, 6.4, 0.4, 0.5); B.add(HC.geo.box, M(0x222222), tx, ty + 5.6, tz, 0, 6.9, 0.25, 0.6); B.add(HC.geo.box, tm, tx, ty + 4.4, tz, 0, 5.2, 0.3, 0.35);
    }
    const tIdx = (f) => Math.min(trail.length - 1, Math.floor(trail.length * f));
    const viewPts = [[0.33, '중턱 쉼터 전망대'], [0.66, '능선 전망대']];
    viewPts.forEach(([f, nm], i) => {
      const [x, z] = trail[tIdx(f)];
      const [x2, z2] = trail[Math.min(trail.length - 1, tIdx(f) + 3)];
      const dirA = Math.atan2(x2 - x, z2 - z);
      // 길 옆(바깥 = 골짜기 쪽)으로 조금
      const ox = x + Math.cos(dirA) * 2.6, oz = z - Math.sin(dirA) * 2.6;
      const out = Math.atan2(VAL.x - SX, VAL.z - SZ);
      P('view', 'trail_view_' + i, mtnName + ' ' + nm, ox, null, oz, out, { trail: true }, 2.2);
      bench('trail_bench_' + i, ox + Math.sin(out) * 1.5, oz + Math.cos(out) * 1.5, out, nm + ' 벤치');
      P('trail', 'trail_mid_' + i, nm + ' (' + Math.round(f * 100) + '% 지점)', x, null, z, 0, { desc: `정상까지 ${((1 - f) * trailLen / 1000).toFixed(1)}km 남았어요. 조금만 더 힘내요!`, length: kmTxt }, 1.6);
      signPost(x - Math.cos(dirA) * 2.4, z + Math.sin(dirA) * 2.4, dirA + PI / 2, `${nm}\n정상까지 ${((1 - f) * trailLen / 1000).toFixed(1)}km`, 2.6);
    });
    // 길 표지 기둥
    for (let i = 20; i < trail.length - 10; i += 45) { const [x, z] = trail[i]; const y = groundAt(x + 1.6, z); B.add(HC.geo.box, M(0xd9480f), x + 1.6, y + 0.6, z, 0, 0.15, 1.2, 0.15); B.add(HC.geo.box, M(0xffffff), x + 1.6, y + 1.05, z, 0, 0.17, 0.2, 0.17); }
    // 정상
    const summitY = groundAt(SX, SZ);
    P('trail', 'summit', mtnName + ' 정상', SX, summitY, SZ, PI, { summit: true, mountain: mtnName, height: mtnHreal }, 3);
    {
      B.add(HC.geo.cyl6, mats.stone, SX + 3, summitY + 0.7, SZ - 2, 0, 2.4, 1.4, 2.4);
      B.add(HC.geo.cyl6, mats.stone, SX + 3, summitY + 1.8, SZ - 2, 0, 1.4, 1, 1.4);
      B.add(HC.geo.cyl6, mats.pole, SX + 3, summitY + 4, SZ - 2, 0, 0.12, 4, 0.12);
      const flag = HC.textTex(mtnName + '\n' + mtnHreal.toLocaleString('ko-KR') + 'm', { bg: '#b91c1c', fg: '#ffffff', w: 256, h: 160 });
      B.add(HC.geo.plane, M(0xffffff, { map: flag, side: 'double' }), SX + 3.9, summitY + 5.3, SZ - 2, 0, 1.6, 1.0, 1);
      col.add(SX + 1.8, SX + 4.2, summitY - 1, summitY + 1.4, SZ - 3.2, SZ - 0.8);
      signPost(SX - 3, SZ + 2, PI, `${mtnName} 정상\n${mtnHreal.toLocaleString('ko-KR')}m`, 2.6);
      bench('summit_bench', SX - 2, SZ - 3, PI, '정상 벤치');
    }
    noTree(TH.x - 10, TH.x + 10, TH.z - 10, TH.z + 12);

    // ---------------- 케이블카 ----------------
    const cable = (function () {
      const vy = groundAt(VAL.x, VAL.z), ty = groundAt(TOP.x, TOP.z);
      const L = TOP.z - VAL.z; // 음수 (북쪽으로)
      const prof = [];
      const n = Math.ceil(Math.abs(L) / 4);
      for (let i = 0; i <= n; i++) {
        const z = VAL.z + L * i / n;
        let y = Math.max(groundAt(VAL.x - 4, z), groundAt(VAL.x + 4, z), groundAt(VAL.x, z)) + 16;
        if (i === 0) y = vy + 7; if (i === n) y = ty + 7;
        prof.push([Math.abs(z - VAL.z), y, z]);
      }
      // 위쪽 볼록 껍질 → 철탑 위치
      const hull = [];
      for (const p of prof) {
        while (hull.length >= 2) {
          const a = hull[hull.length - 2], b = hull[hull.length - 1];
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0) hull.pop(); else break;
        }
        hull.push(p);
      }
      const pts = hull.map((h) => new THREE.Vector3(VAL.x, h[1], h[2]));
      const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
      return { pts, lens, total: lens[lens.length - 1], vy, ty, towers: hull.slice(1, -1) };
    })();
    function cableAt(s, off, out) { // s: 0(골짜기)~1(산), off: 옆으로(m)
      const d = HC.clamp(s, 0, 1) * cable.total, L = cable.lens; let i = 1;
      while (i < L.length - 1 && L[i] < d) i++;
      const a = cable.pts[i - 1], b = cable.pts[i], t = (d - L[i - 1]) / (L[i] - L[i - 1] || 1);
      // 처짐
      const sag = Math.sin(t * PI) * Math.min(4, (L[i] - L[i - 1]) * 0.02);
      out.set(a.x + (b.x - a.x) * t + off, a.y + (b.y - a.y) * t - sag, a.z + (b.z - a.z) * t);
      return out;
    }
    {
      const cl = [], v = new THREE.Vector3(), w = new THREE.Vector3();
      for (const off of [-3.5, 3.5]) for (let k = 0; k < 60; k++) { cableAt(k / 60, off, v); cableAt((k + 1) / 60, off, w); seg(cl, v.x, v.y + 0.02, v.z, w.x, w.y + 0.02, w.z, 0.05); }
      // 철탑
      for (const t of cable.towers) {
        const z = t[2], gy = Math.min(groundAt(VAL.x - 3, z), groundAt(VAL.x + 3, z)) - 0.5, top = t[1];
        for (const s of [-1, 1]) seg(cl, VAL.x + s * 2.5, gy, z, VAL.x + s * 1.2, top - 1, z, 0.35, HC.geo.box);
        seg(cl, VAL.x - 4.5, top - 0.6, z, VAL.x + 4.5, top - 0.6, z, 0.3, HC.geo.box);
        col.add(VAL.x - 3, VAL.x + 3, gy, top, z - 0.6, z + 0.6);
        noTree(VAL.x - 8, VAL.x + 8, z - 8, z + 8);
      }
      const geo = HC.mergeGeos(cl); const m = new THREE.Mesh(geo, M(0x4b5563, { metal: 0.6, rough: 0.4 })); m.castShadow = true; group.add(m);
      noTree(VAL.x - 9, VAL.x + 9, Math.min(VAL.z, TOP.z) - 10, Math.max(VAL.z, TOP.z) + 10);
    }
    // 정거장(지붕+기둥+서쪽 벽, 나머지는 열려 있음)
    function station(cx, cz, gy, nm, pointId, toId, rotY, label) {
      const w = 16, d = 18, h = 10;
      B.box(cx, gy + 0.4, cz, w - 2, 0.8, d - 2, mats.concrete, { collide: true, tag: 'walk' });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(cx + sx * (w / 2 - 0.5), gy + h / 2, cz + sz * (d / 2 - 0.5), 0.8, h, 0.8, mats.concrete, { collide: true });
      B.box(cx - w / 2 + 0.3, gy + h / 2, cz, 0.5, h, d - 1, M(ST.wall[0]), { collide: true });
      B.add(HC.geo.box, M(0x7f1d1d), cx, gy + h + 0.4, cz, 0, w + 1.5, 0.8, d + 1.5);
      SB.add(HC.geo.box, mats.snow, cx, gy + h + 0.88, cz, 0, w + 1.4, 0.16, d + 1.4);
      B.add(HC.geo.cyl, mats.metal, cx + 3.5, gy + 7.5, cz, 0, 4, 0.6, 4); B.add(HC.geo.cyl, mats.metal, cx - 3.5, gy + 7.5, cz, 0, 4, 0.6, 4);
      const tex = HC.textTex('🚡 ' + label, { bg: '#7f1d1d', fg: '#ffffff', w: 1024, h: 160 });
      const [sx, sz] = [cx + Math.sin(rotY) * (d / 2 + 0.85), cz + Math.cos(rotY) * (d / 2 + 0.85)];
      B.add(HC.geo.plane, M(0xffffff, { map: tex, emissive: 0x333333, emissiveIntensity: 0.4 }), sx, gy + h - 0.9, sz, rotY, 10, 1.56, 1);
      lamps.push({ x: cx, y: gy + h - 0.5, z: cz });
      noTree(cx - w, cx + w, cz - d, cz + d);
      const px = cx + Math.sin(rotY) * (d / 2 + 1.5) + 4, pz = cz + Math.cos(rotY) * (d / 2 + 1.5);
      return P('cablecar', pointId, nm, px, gy, pz, rotY, { to: cid + '_' + toId, price: cablePrice, minutes: cableMin, station: label }, 2.4);
    }
    const valP = station(VAL.x, VAL.z, cable.vy, cableName + ' (산 위로)', 'cable_valley', 'cable_top', 0, cableName + ' · 골짜기역');
    const topP = station(TOP.x, TOP.z, cable.ty, cableName + ' (마을로)', 'cable_top', 'cable_valley', PI, cableName + ' · 산정역');
    // 산정역 앞 → 정상 길 표지
    signPost(TOP.x + 9, TOP.z - 12, PI / 2, `⛰️ 정상까지 ${Math.round(Math.hypot(TOP.x - SX, TOP.z - SZ))}m`, 2.4);
    P('view', 'top_view', '산정역 전망 테라스', TOP.x + 6, null, TOP.z + 13, 0, {}, 2.2);
    bench('top_bench', TOP.x - 4, TOP.z + 12, 0, '전망 테라스 벤치');
    // 곤돌라 객실 2대
    function makeCabin(color) {
      const g = new THREE.Group();
      const fm = M(color, { rough: 0.5, metal: 0.2 });
      const add = (geo, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
      add(HC.geo.box, fm, 0, -6.4, 0, 3.0, 0.2, 3.4);           // 바닥
      add(HC.geo.box, fm, 0, -3.5, 0, 3.1, 0.25, 3.5);          // 지붕
      add(HC.geo.box, M(0xf8fafc), 0, -3.25, 0, 2.2, 0.25, 2.6);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(HC.geo.box, fm, sx * 1.45, -4.95, sz * 1.65, 0.1, 2.9, 0.1);
      for (const sx of [-1, 1]) add(HC.geo.box, fm, sx * 1.47, -6.1, 0, 0.06, 0.45, 3.3);
      for (const sz of [-1, 1]) add(HC.geo.box, fm, 0, -6.1, sz * 1.67, 2.9, 0.45, 0.06);
      add(HC.geo.box, mats.glass, 0, -4.85, 0, 2.95, 2.6, 3.35);
      add(HC.geo.box, mats.wood, 0, -5.95, -1.35, 2.6, 0.1, 0.45);   // 의자
      add(HC.geo.cyl6, mats.pole, 0, -1.6, 0, 0.12, 3.6, 0.12);
      add(HC.geo.box, mats.pole, 0, 0, 0, 0.5, 0.4, 1.4);
      group.add(g);
      return g;
    }
    const cabins = [makeCabin(0xc0392b), makeCabin(0xc0392b)];
    const CAB_OFF = [3.5, -3.5];
    const tmpV = new THREE.Vector3();
    const cab = { s: 0, dir: 1, wait: 4, ride: null };
    const RIDE_T = 26;
    function placeCabins() {
      const ss = [cab.s, 1 - cab.s];
      for (let i = 0; i < 2; i++) {
        cableAt(ss[i], CAB_OFF[i], tmpV);
        cabins[i].position.copy(tmpV);
        cableAt(Math.min(1, ss[i] + 0.01), CAB_OFF[i], tmpV);
        const dz = tmpV.z - cabins[i].position.z;
        cabins[i].rotation.y = dz >= 0 ? 0 : PI;
      }
    }
    placeCabins();
    function rideCable(from, to, game) {
      const up = from.id === valP.id;
      cab.s = up ? 0 : 1;
      placeCabins();
      const yaw = up ? 0 : PI; // 진행 방향을 봄 (위로 = -z → yaw 0)
      const view = { x: cabins[0].position.x, y: cabins[0].position.y - 4.6, z: cabins[0].position.z, yaw, pitch: up ? -0.05 : -0.3, label: '🚡 ' + cableName };
      cab.ride = { from, to, game, up, t: 0, view };
      game.viewing = view;
      if (game.ui) game.ui.toast(`🚡 ${cableName} 출발! 마우스로 둘러보세요 · E/Esc 바로 도착`, 5);
    }
    function endRide(r) {
      const g = r.game, to = r.to;
      cab.ride = null;
      if (g.viewing === r.view) g.viewing = null;
      const ox = Math.sin(to.rotY || 0), oz = Math.cos(to.rotY || 0);
      if (g.placeAt) g.placeAt({ x: to.x + ox * 1.5, z: to.z + oz * 1.5, rotY: to.rotY });
      if (g.player) g.player.root.visible = true;
      if (g.life) {
        if (g.life._petsTo) g.life._petsTo(g.pos);
        if (g.life.s) g.life.s.mood = Math.min(100, (g.life.s.mood || 0) + 10);
      }
      if (g.clock && g.clock.advance) g.clock.advance(cableMin, g.life && g.life.onNewDay ? (d) => g.life.onNewDay(d) : undefined);
      if (g.ui) g.ui.toast(r.up ? `🚡 산정역 도착! 정상까지 조금만 걸어가요 ⛰️ (기분 +10)` : '🚡 골짜기역 도착! (기분 +10)', 4);
    }

    // ---------------- 스키 슬로프 (겨울에만 보임) ----------------
    {
      const sp = [], a = { x: TOP.x + 40, z: TOP.z + 20 }, b = { x: 95, z: 48 };
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3);
      for (let i = 0; i <= n; i++) { const t = i / n; sp.push([a.x + (b.x - a.x) * t + Math.sin(t * PI * 3) * 22 * (1 - t), a.z + (b.z - a.z) * t]); }
      const pm = new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const r = ribbon(sp, 26, pm, 0.25); group.remove(r); snowGroup.add(r);
      for (let i = 4; i < sp.length; i += 8) for (const s of [-1, 1]) {
        const [x, z] = sp[i], [nx, nz] = sp[Math.min(sp.length - 1, i + 1)]; const L = Math.hypot(nx - x, nz - z) || 1;
        const px = x + (nz - z) / L * 13.5 * s, pz = z - (nx - x) / L * 13.5 * s;
        SB.add(HC.geo.cyl6, M(s > 0 ? 0xf97316 : 0x2563eb), px, groundAt(px, pz) + 1, pz, 0, 0.1, 2, 0.1);
      }
      for (const [x, z] of sp) noTree(x - 15, x + 15, z - 15, z + 15);
      P('view', 'ski_top', '스키 슬로프 출발점 (겨울)', sp[0][0], null, sp[0][1], 0, { ski: true }, 2.4);
    }

    // ---------------- 나무 ----------------
    const TB = new HC.Builder(group, { chunk: 500 });
    const kept = (x, z) => { for (const k of keep) if (x > k[0] && x < k[1] && z > k[2] && z < k[3]) return true; return false; };
    let nTrees = 0;
    function tree(x, z, conifer, s, townTree) {
      const y = groundAt(x, z);
      if (conifer) {
        TB.add(HC.geo.cyl6, mats.trunk, x, y + 1 * s, z, 0, 0.35 * s, 2 * s, 0.35 * s);
        const cm = (nTrees & 1) ? mats.conifer : mats.conifer2;
        TB.add(HC.geo.cone, cm, x, y + 3.6 * s, z, nTrees, 3.6 * s, 4.4 * s, 3.6 * s);
        TB.add(HC.geo.cone, cm, x, y + 6.2 * s, z, nTrees, 2.5 * s, 3.6 * s, 2.5 * s);
        SB.add(HC.geo.cone, mats.snow, x, y + 6.75 * s, z, nTrees, 2.0 * s, 2.6 * s, 2.0 * s, { shadow: false });
      } else {
        TB.add(HC.geo.cyl6, mats.trunk, x, y + 1.4 * s, z, 0, 0.4 * s, 2.8 * s, 0.4 * s);
        const blossom = PR.blossom && townTree && (nTrees % 3 === 0);
        TB.add(HC.geo.ico, leafMats[nTrees % 3], x, y + 3.9 * s, z, nTrees, 3.8 * s, 3.2 * s, 3.8 * s);
        if (blossom) BB.add(HC.geo.ico, blossomMat, x, y + 3.95 * s, z, nTrees, 3.95 * s, 3.35 * s, 3.95 * s);
        else if (PR.blossom && nTrees % 7 === 0) BB.add(HC.geo.ico, blossomMat, x, y + 3.95 * s, z, nTrees, 3.95 * s, 3.35 * s, 3.95 * s);
      }
      if (Math.abs(x) < 350 && Math.abs(z) < 350) col.add(x - 0.25 * s, x + 0.25 * s, y, y + 3, z - 0.25 * s, z + 0.25 * s);
      nTrees++;
    }
    {
      const treeLine = PR.tl * SH * 1.15;
      let tries = 0;
      while (nTrees < 1500 && tries++ < 9000) {
        const far = rnd() < 0.3;
        const x = (rnd() * 2 - 1) * (far ? 480 : 345), z = (rnd() * 2 - 1) * (far ? 480 : 345);
        if (kept(x, z) || nearTrail(x, z)) continue;
        if (x > -305 && x < 132 && z > 50 && z < 266) continue;   // 마을
        if (lakeS(x, z) < 5) continue;
        const h = groundAt(x, z);
        if (h > treeLine * (0.8 + 0.4 * vnoise(x / 40, z / 40, 3))) continue;
        const k = Math.floor((x - X0) / CELL), j = Math.floor((z - X0) / CELL);
        if (VSL[j * N + k] > 1.1) continue;
        // 숲 덩어리
        if (fbm(x / 70, z / 70, 13, 2) < 0.42) continue;
        tree(x, z, rnd() < PR.con + (h > 40 ? 0.2 : 0), 0.8 + rnd() * 0.7, false);
      }
      // 마을 가로수
      for (let x = -228; x <= 110; x += 18) { if (Math.abs(x + 100) < 6 || Math.abs(x + 20) < 6 || Math.abs(x - 60) < 6) continue; tree(x + 6, 136.5 - 0.1, false, 0.7, true); }
      for (let z = 95; z <= 215; z += 30) tree(promX + 4, z, rnd() < 0.3, 0.85, true);
      for (const [x, z] of [[-75, 185], [-45, 185], [-75, 195], [-45, 195]]) tree(x, z, false, 0.75, true);
      houses.forEach(([x, z, rot]) => { const [tx, tz] = toW(x, z, rot, -8.5, -2); tree(tx, tz, rnd() < PR.con * 0.6, 0.75, true); });
    }

    // ---------------- 동물(목장) ----------------
    if (PR.animals) {
      const AB = TB;
      const body = M(PR.animals === 'sheep' ? 0xf1efe8 : 0xf4f1ea), head = M(PR.animals === 'sheep' ? 0x2b2b2b : 0x7a4a2a);
      let n = 0, tries = 0;
      while (n < 26 && tries++ < 600) {
        const cx = -200 + rnd() * 160, cz = -10 + rnd() * 50;
        const x = cx + (rnd() - 0.5) * 30, z = cz;
        if (nearTrail(x, z) || kept(x, z)) continue;
        const y = groundAt(x, z), r = rnd() * PI * 2, s = PR.animals === 'sheep' ? 0.9 : 1.4;
        AB.add(HC.geo.sphere, body, x, y + 0.75 * s, z, r, 0.9 * s, 0.75 * s, 1.4 * s);
        const [hx, hz] = [x + Math.sin(r) * 0.8 * s, z + Math.cos(r) * 0.8 * s];
        AB.add(HC.geo.sphere, head, hx, y + 0.9 * s, hz, r, 0.4 * s, 0.45 * s, 0.55 * s);
        if (PR.animals === 'cow') AB.add(HC.geo.sphere, head, x - Math.sin(r) * 0.2, y + 0.9 * s, z - Math.cos(r) * 0.2, r, 0.7 * s, 0.4 * s, 0.6 * s);
        for (const [lx, lz] of [[-0.25, 0.4], [0.25, 0.4], [-0.25, -0.4], [0.25, -0.4]]) { const [px, pz] = toW(x, z, r, lx * s, lz * s); AB.add(HC.geo.cyl6, head, px, y + 0.25 * s, pz, 0, 0.12 * s, 0.5 * s, 0.12 * s); }
        n++;
      }
    }

    // ---------------- 먼 산 (배경) ----------------
    {
      const farMat = M(0x6b7a8a, { rough: 1 }), capMat = M(0xf3f6fa, { rough: 1 });
      const geo = new THREE.ConeGeometry(1, 1, 10, 1);
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * PI * 2 + rnd() * 0.2, r = 640 + rnd() * 180;
        const x = Math.cos(a) * r, z = Math.sin(a) * r, hh = 220 + rnd() * 260 + (z < 0 ? 120 : 0), rr = 200 + rnd() * 120;
        B.add(geo, farMat, x, hh / 2 - 20, z, rnd() * 3, rr, hh, rr, { shadow: false });
        B.add(geo, capMat, x, hh - 20 - hh * 0.14, z, 0, rr * 0.28 + 1, hh * 0.28, rr * 0.28 + 1, { shadow: false });
      }
    }

    // ---------------- 등산객 + 반려견 (등산로 왕복) ----------------
    const hikers = [];
    if (HC.makePerson && HC.makePet) {
      const r2 = HC.rng(seed + 5);
      const dogCols = [0xc49a6c, 0x222222, 0xf1e1c6, 0x8b5a2b, 0xe8e8e8];
      for (let i = 0; i < 5; i++) {
        let P0;
        try { P0 = HC.makePerson(HC.randomLook ? HC.randomLook(r2) : undefined); } catch (e) { continue; }
        group.add(P0.root);
        const dog = HC.makePet('dog', dogCols[i], 0.8 + r2() * 0.5);
        group.add(dog);
        hikers.push({ P: P0, dog, s: (0.1 + i * 0.18) * trailLen, dir: i % 2 ? 1 : -1, v: 0.9 + r2() * 0.4, wait: 0 });
      }
    }
    const trailCum = [0]; for (let i = 1; i < trail.length; i++) trailCum.push(trailCum[i - 1] + Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]));
    function trailPos(s, side) {
      s = HC.clamp(s, 0, trailLen);
      let i = Math.min(trail.length - 1, Math.max(1, Math.floor(s / 2)));
      while (i > 1 && trailCum[i - 1] > s) i--; while (i < trail.length - 1 && trailCum[i] < s) i++;
      const a = trail[i - 1], b = trail[i], L = trailCum[i] - trailCum[i - 1] || 1, t = (s - trailCum[i - 1]) / L;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      const x = a[0] + (b[0] - a[0]) * t + dz * side, z = a[1] + (b[1] - a[1]) * t - dx * side;
      return { x, z, dx, dz };
    }

    // ---------------- 마무리 ----------------
    B.finish(); SB.finish(); BB.finish(); TB.finish();
    snowGroup.visible = false;

    // 이름 붙이기 (지도)
    function placeName(x, z) {
      if (x < -140 && z > 140) return city + ' 공항';
      if (lakeS(x, z) < 15) return PR.lakeName;
      if (Math.hypot(x - SX, z - SZ) < 25) return mtnName + ' 정상';
      if (Math.hypot(x - TOP.x, z - TOP.z) < 30) return cableName + ' 산정역';
      if (Math.hypot(x - VAL.x, z - VAL.z) < 20) return cableName + ' 골짜기역';
      if (x > -305 && x < 300 && z > 55 && z < 265) return city + ' 마을';
      if (nearTrail(x, z)) return mtnName + ' 등산로';
      return groundAt(x, z) > 30 ? mtnName + ' 산자락' : city + ' 교외';
    }

    const world = {
      id: cid, group, colliders: col, groundAt, waterAt,
      bounds: { x0: -345, x1: 345, z0: -345, z1: 345 },
      spawn: (() => { const a = points.find((p) => p.data && p.data.type === 'airport'); return { x: a.x, y: 0, z: a.z - 9, rotY: PI }; })(),
      points, roads, walks, river,
      seasonal: { leaf: leafMats, blossom: PR.blossom ? [blossomGroup] : [], grass: [grassProxy], snow: snowGroup, water: [waterMesh], ice: [iceMesh] },
      night, lamps, placeName,
      country: C, mountain: { name: mtnName, x: SX, y: summitY, z: SZ }, trail, trailLength: trailLen,
      cableStations: { valley: valP, top: topP },
      rideCable,
      update(dt) {
        // 계절 바뀌면 지형 색 (sky.js 가 grassProxy 색을 바꿈)
        if (grassProxy.color.getHex() !== terrainSeason) recolorTerrain();
        // 케이블카
        const r = cab.ride;
        if (r) {
          r.t += dt;
          if (r.game.viewing !== r.view || r.t >= RIDE_T) { endRide(r); }
          else {
            const u = r.t / RIDE_T, e = u < 0.12 ? (u / 0.12) * (u / 0.12) * 0.06 : u > 0.88 ? 1 - ((1 - u) / 0.12) * ((1 - u) / 0.12) * 0.06 : 0.06 + (u - 0.12) / 0.76 * 0.88;
            cab.s = r.up ? e : 1 - e;
            placeCabins();
            const c0 = cabins[0].position;
            r.view.x = c0.x; r.view.y = c0.y - 4.6; r.view.z = c0.z + (r.up ? 0.5 : -0.5);
          }
        } else {
          if (cab.wait > 0) cab.wait -= dt;
          else {
            cab.s += cab.dir * dt / (RIDE_T * 1.4);
            if (cab.s >= 1 || cab.s <= 0) { cab.s = HC.clamp(cab.s, 0, 1); cab.dir = -cab.dir; cab.wait = 8; }
          }
          placeCabins();
        }
        // 등산객 + 강아지
        const cam = HC.game && HC.game.camera ? HC.game.camera.position : null;
        for (const h of hikers) {
          if (h.wait > 0) h.wait -= dt; else h.s += h.v * h.dir * dt;
          if (h.s > trailLen - 3 || h.s < 2) { h.dir = -h.dir; h.s = HC.clamp(h.s, 2, trailLen - 3); h.wait = 5 + Math.random() * 10; }
          const p = trailPos(h.s, 0.45);
          const vis = !cam || Math.hypot(cam.x - p.x, cam.z - p.z) < 180;
          h.P.root.visible = vis; h.dog.visible = vis;
          if (!vis) continue;
          h.P.root.position.set(p.x, groundAt(p.x, p.z), p.z);
          h.P.root.rotation.y = Math.atan2(p.dx * h.dir, p.dz * h.dir);
          const q = trailPos(h.s - h.dir * 1.6, -0.5);
          h.dog.position.set(q.x, groundAt(q.x, q.z), q.z);
          h.dog.rotation.y = h.P.root.rotation.y;
          const sp = h.wait > 0 ? 0 : h.v;
          if (HC.animatePerson) HC.animatePerson(h.P, dt, sp);
          if (HC.animatePet) HC.animatePet(h.dog, dt, sp);
        }
      }
    };
    world._stats = { buildMs: performance.now() - t0, trees: nTrees, trailLen, summit: { x: SX, y: summitY, z: SZ }, cableTowers: cable.towers.length };
    return world;
  };
})(window.HC);
