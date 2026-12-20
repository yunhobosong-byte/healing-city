// =====================================================================
// 하루 시티 — M4A1 소총 (시가전 택티컬 urban-fps 에서 모델·소리 그대로 가져옴)
//  · 1: 꺼내기/넣기 · 좌클릭: 연사(760rpm) · 우클릭: 조준 · R: 재장전(2.0초, 가방의 5.56mm 탄약 사용)
//  · 1인칭: 카메라에 붙은 뷰모델(별도 장면으로 그려 벽에 파묻히지 않음) · 3인칭: 플레이어가 어깨에 견착
//  · 한 발마다 g.onGunShot(origin, dir, damage, info) 호출 — 사람·차 명중 처리는 그쪽에서
//  · 차 안 · 건물 안 · 앉아 있을 때 · 구경(viewing) 중에는 자동으로 넣음
// =====================================================================
(function (HC) {
  'use strict';
  const V3 = THREE.Vector3;

  // urban-fps WEAPON_CATALOG.m4a1 그대로
  const CFG = {
    id: 'm4a1', name: 'M4A1', rpm: 760, damage: 30, magSize: 30, reloadTime: 2.0, adsFov: 56,
    hipSpread: 0.017, adsSpread: 0.0019, recoilPitch: 0.02, recoilYaw: 0.01, drawTime: 0.34,
    hipPos: { x: 0.24, y: -0.22, z: -0.44 }, adsPos: { x: 0, y: -0.092, z: -0.30 }, muzzleZ: -0.55
  };
  const AMMO = 'ammo_556', ITEM = 'm4a1';
  const RANGE = 300;

  // ===================================================================
  // 아래는 urban-fps js/weapons.js · js/vfx.js 에서 그대로 옮긴 모델 코드
  // ===================================================================
  // ---- vfx.js: 총구 화염 텍스처 (절차적 캔버스) ----
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.needsUpdate = true;
    return t;
  }

  // ------------------------------------------------------------------
  // 총구 화염 텍스처
  // ------------------------------------------------------------------
  const FLASH = {};
  function flashTextures() {
    if (FLASH.ready) return FLASH;
    // 정면 별 모양 (꽃잎 5~7개, 중심은 흰색)
    FLASH.stars = [0, 1, 2, 3].map((v) => canvasTex(256, 256, (ctx, W) => {
      const r = rng(31 + v * 977);
      const c = W / 2;
      ctx.globalCompositeOperation = 'lighter';
      const petals = 5 + ((r() * 3) | 0);
      const rot = r() * Math.PI;
      for (let i = 0; i < petals; i++) {
        const a = rot + (i / petals) * Math.PI * 2 + (r() - 0.5) * 0.5;
        const len = W * (0.26 + r() * 0.22);
        const wid = W * (0.035 + r() * 0.04);
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(a);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, 'rgba(255,250,225,0.95)');
        g.addColorStop(0.25, 'rgba(255,210,110,0.85)');
        g.addColorStop(0.6, 'rgba(255,130,30,0.55)');
        g.addColorStop(1, 'rgba(220,60,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -wid);
        ctx.quadraticCurveTo(len * 0.45, -wid * 1.3, len, 0);
        ctx.quadraticCurveTo(len * 0.45, wid * 1.3, 0, wid);
        ctx.closePath();
        ctx.fill();
        // 작은 갈래 불꽃
        if (r() < 0.6) {
          ctx.rotate((r() - 0.5) * 0.7);
          ctx.beginPath();
          ctx.moveTo(len * 0.3, -wid * 0.4);
          ctx.quadraticCurveTo(len * 0.6, -wid * 0.6, len * 0.75, 0);
          ctx.quadraticCurveTo(len * 0.6, wid * 0.6, len * 0.3, wid * 0.4);
          ctx.fill();
        }
        ctx.restore();
      }
      const core = ctx.createRadialGradient(c, c, 0, c, c, W * 0.22);
      core.addColorStop(0, 'rgba(255,255,245,1)');
      core.addColorStop(0.35, 'rgba(255,235,170,0.9)');
      core.addColorStop(0.7, 'rgba(255,150,40,0.4)');
      core.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, W);
      // 불티
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2;
        const d = W * (0.15 + r() * 0.3);
        ctx.fillStyle = `rgba(255,${190 + (r() * 60) | 0},120,${0.5 + r() * 0.5})`;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 1 + r() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }));
    // 측면 불꽃 (왼쪽 = 총구, 오른쪽으로 뻗음) + 충격파 다이아몬드
    FLASH.sides = [0, 1, 2].map((v) => canvasTex(256, 64, (ctx, W, H) => {
      const r = rng(71 + v * 331);
      const cy = H / 2;
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const len = W * (0.55 + r() * 0.45);
        const wid = H * (0.18 + r() * 0.2);
        const off = (r() - 0.5) * H * 0.12;
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, 'rgba(255,245,210,0.9)');
        g.addColorStop(0.3, 'rgba(255,190,80,0.7)');
        g.addColorStop(0.75, 'rgba(255,100,20,0.35)');
        g.addColorStop(1, 'rgba(200,40,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, cy + off - wid * 0.4);
        ctx.bezierCurveTo(len * 0.3, cy + off - wid * 1.1, len * 0.7, cy + off - wid * 0.5, len, cy + off);
        ctx.bezierCurveTo(len * 0.7, cy + off + wid * 0.5, len * 0.3, cy + off + wid * 1.1, 0, cy + off + wid * 0.4);
        ctx.closePath();
        ctx.fill();
      }
      // 충격파 다이아몬드 (밝은 마디)
      for (let i = 0; i < 3; i++) {
        const x = W * (0.16 + i * 0.17 + r() * 0.04);
        const g = ctx.createRadialGradient(x, cy, 0, x, cy, H * 0.32);
        g.addColorStop(0, `rgba(255,255,235,${0.85 - i * 0.2})`);
        g.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, cy, H * 0.34, H * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }));
    FLASH.glow = canvasTex(128, 128, (ctx, W) => {
      const g = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
      g.addColorStop(0, 'rgba(255,230,170,0.9)');
      g.addColorStop(0.3, 'rgba(255,170,70,0.45)');
      g.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, W);
    });
    FLASH.ready = true;
    return FLASH;
  }

  // ---- weapons.js: 둥근 상자 ----
const _roundedCache = new Map();
function roundedBoxGeo(w, h, d, rIn) {
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${rIn.toFixed(4)}`;
  if (_roundedCache.has(key)) return _roundedCache.get(key);
  let geo;
  const r = Math.min(rIn, w * 0.45, h * 0.45, d * 0.45);
  if (r < 0.0015) {
    geo = new THREE.BoxGeometry(w, h, d);
  } else {
    const b = r * 0.5;
    const sw = w - 2 * b;
    const sh = h - 2 * b;
    const cr = Math.max(0.0004, Math.min(r - b, sw * 0.45, sh * 0.45));
    const s = new THREE.Shape();
    const x0 = -sw / 2;
    const y0 = -sh / 2;
    s.moveTo(x0 + cr, y0);
    s.lineTo(x0 + sw - cr, y0);
    s.quadraticCurveTo(x0 + sw, y0, x0 + sw, y0 + cr);
    s.lineTo(x0 + sw, y0 + sh - cr);
    s.quadraticCurveTo(x0 + sw, y0 + sh, x0 + sw - cr, y0 + sh);
    s.lineTo(x0 + cr, y0 + sh);
    s.quadraticCurveTo(x0, y0 + sh, x0, y0 + sh - cr);
    s.lineTo(x0, y0 + cr);
    s.quadraticCurveTo(x0, y0, x0 + cr, y0);
    const depth = Math.max(0.0005, d - 2 * b);
    geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 3 });
    geo.translate(0, 0, -depth / 2);
  }
  _roundedCache.set(key, geo);
  return geo;
}
// 부품 크기에 맞춘 둥근 상자 (아주 얇은 부품은 일반 상자)
function softBox(w, h, d) {
  const m = Math.min(w, h, d);
  return m < 0.009 ? new THREE.BoxGeometry(w, h, d) : roundedBoxGeo(w, h, d, Math.min(0.012, m * 0.32));
}

  // ---- weapons.js: 수직 손잡이 ----
function buildVerticalGrip(mat, darkMat) {
  const g = new THREE.Group();
  // 클램프 받침: 레일 양옆을 감싸는 립 + 앞뒤로 벌어진 받침
  const base = new THREE.Mesh(softBox(0.03, 0.009, 0.046), mat);
  base.position.y = -0.0045;
  g.add(base);
  for (const sx of [-1, 1]) {
    const lip = new THREE.Mesh(softBox(0.004, 0.008, 0.044), mat);
    lip.position.set(sx * 0.0145, 0.003, 0);
    g.add(lip);
  }
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 10), darkMat);
  screw.rotation.z = Math.PI / 2;
  screw.position.set(0.016, -0.002, 0);
  g.add(screw);
  // 받침에서 몸통으로 이어지는 목 (앞뒤로 넓은 사다리꼴)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.016, 0.012, 18), mat);
  neck.scale.set(1, 1, 1.45);
  neck.position.y = -0.014;
  g.add(neck);
  // 몸통 (회전체, 앞뒤로 약간 긴 타원)
  const prof = [[0.0, -0.1], [0.0095, -0.1], [0.0108, -0.096], [0.0108, -0.086], [0.0124, -0.084], [0.0127, -0.07], [0.0127, -0.05], [0.013, -0.035], [0.0136, -0.02], [0.0, -0.02]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(q[0], q[1])), 20), mat);
  body.scale.set(1, 1, 1.15);
  g.add(body);
  // 아래쪽 가로 홈 5줄
  for (let i = 0; i < 5; i++) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.0127, 0.0012, 4, 20), darkMat);
    groove.rotation.x = Math.PI / 2;
    groove.scale.set(1, 1.15, 1);
    groove.position.y = -0.056 - i * 0.0062;
    g.add(groove);
  }
  // 마개 세로 홈
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.009, 0.0016), darkMat);
    k.position.set(Math.cos(a) * 0.0108, -0.091, Math.sin(a) * 0.0108 * 1.15);
    g.add(k);
  }
  return g;
}

  // ---- weapons.js: M4A1 ----
function buildM4A1(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, len, mat, x, y, z, seg = 14, parent = group) => add(new THREE.CylinderGeometry(r1, r2, len, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const sideShape = (outer, holes, thick, mat, x = 0, parent = group, bevMax = 0.004) => {
    const sh = new THREE.Shape();
    sh.moveTo(-outer[0][0], outer[0][1]);
    for (let i = 1; i < outer.length; i++) sh.lineTo(-outer[i][0], outer[i][1]);
    sh.closePath();
    for (const h of holes || []) {
      const ph = new THREE.Path();
      ph.moveTo(-h[0][0], h[0][1]);
      for (let i = 1; i < h.length; i++) ph.lineTo(-h[i][0], h[i][1]);
      ph.closePath();
      sh.holes.push(ph);
    }
    const bev = Math.min(bevMax, thick * 0.2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.012;

  // ---- 상부 리시버 ----
  sideShape([[-0.13, -0.002], [-0.13, 0.03], [-0.12, 0.04], [0.118, 0.04], [0.128, 0.03], [0.128, -0.002]], [], 0.05, D);
  // 위 레일 + 이빨
  box(0.024, 0.008, 0.235, D, 0, 0.044, -0.005);
  for (let i = 0; i < 17; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.05, -0.115 + i * 0.0135);
  // 배출구 덮개 (오른쪽) · 탄피 막이 · 전진기
  box(0.003, 0.016, 0.07, D, 0.0262, 0.016, -0.005);
  box(0.002, 0.003, 0.068, Mt, 0.0275, 0.022, -0.005);
  const defl = [[0.06, 0.008], [0.082, 0.008], [0.09, 0.03], [0.07, 0.036], [0.06, 0.03]];
  sideShape(defl, [], 0.01, D, 0.03);
  cylZ(0.0075, 0.0075, 0.028, Mt, 0.03, 0.03, 0.1, 12);
  // (뒤 접이식 가늠자 제거)
  // T자 장전손잡이 (뒤로 당겨지는 부분)
  const chargingHandle = new THREE.Group();
  const chBar = new THREE.Mesh(softBox(0.05, 0.008, 0.012), Mt);
  const chStem = new THREE.Mesh(softBox(0.012, 0.007, 0.03), Mt);
  chStem.position.z = -0.015;
  chargingHandle.add(chBar, chStem);
  const handleRestZ = 0.134;
  chargingHandle.position.set(0, 0.034, handleRestZ);
  group.add(chargingHandle);

  // ---- 하부 리시버 (탄창 삽입구가 아래로 벌어짐) ----
  sideShape([
    [-0.112, -0.002], [0.13, -0.002], [0.13, -0.03], [0.07, -0.03], [0.05, -0.034], [-0.03, -0.034], [-0.035, -0.054], [-0.11, -0.054], [-0.116, -0.03]
  ], [], 0.048, D);
  // 탄창 멈치(오른쪽) · 노리쇠 멈치(왼쪽) · 조정간(왼쪽) · 분해 핀
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), Mt, 0.026, -0.016, -0.02, 0, 0, Math.PI / 2);
  box(0.004, 0.018, 0.012, Mt, -0.026, -0.008, -0.03);
  box(0.004, 0.006, 0.024, Mt, -0.027, -0.012, 0.06, 0.3);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 10), Mt, -0.026, -0.012, 0.07, 0, 0, Math.PI / 2);
  for (const z of [-0.11, 0.11]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.054, 8), Mt, 0, 0.0, z, 0, 0, Math.PI / 2);
  // 방아쇠울 + 방아쇠
  sideShape([[0.0, -0.03], [0.075, -0.03], [0.08, -0.04], [0.07, -0.058], [0.01, -0.058], [0.0, -0.05]],
    [[[0.008, -0.034], [0.068, -0.034], [0.064, -0.053], [0.012, -0.053]]], 0.01, D);
  box(0.005, 0.022, 0.006, Mt, 0, -0.04, 0.03, 0.25);
  // A2 권총손잡이 (손가락 돌기 + 미끄럼 방지 격자)
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.028, 0.095);
  gripTilt.rotation.x = -0.38;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.022, 0.0], [0.026, -0.04], [0.024, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.02, -0.075], [-0.027, -0.062], [-0.02, -0.05], [-0.024, -0.02]
  ], [], 0.03, P, 0, gripTilt);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0315, 0.002, 0.034), P);
    r.position.set(0, -0.03 - i * 0.011, 0.002);
    gripTilt.add(r);
  }

  // ---- PMAG 폴리머 탄창 (덜 휨 · 잔탄 확인 창 · 아래 미끄럼 방지 격자 · 넓은 바닥판) ----
  const magMesh = new THREE.Group();
  const magPts = [];
  const steps = 10;
  const len = 0.168;
  const wM = 0.062;
  const curve = 0.22;
  const fr = [];
  const bk = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = curve * t * t;
    const cy = -len * t;
    const cz = -Math.sin(a) * len * 0.5 * t;
    fr.push([cz - (wM / 2) * Math.cos(a), cy - (wM / 2) * Math.sin(a) * 0.6]);
    bk.push([cz + (wM / 2) * Math.cos(a), cy + (wM / 2) * Math.sin(a) * 0.6]);
  }
  magPts.push(...fr, ...bk.reverse());
  sideShape(magPts, [], 0.029, P, 0, magMesh);
  const winMat = new THREE.MeshStandardMaterial({ color: 0x3a3a34, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.85 });
  for (const sx of [-1, 1]) {
    // 위쪽 테두리 턱
    add(softBox(0.002, 0.012, 0.058), P, sx * 0.0148, -0.012, 0, 0, 0, 0, magMesh);
    // 잔탄 확인 창 (세로 띠)
    add(new THREE.BoxGeometry(0.0012, 0.1, 0.008), winMat, sx * 0.0147, -0.072, 0.014, 0.1, 0, 0, magMesh);
    // 아래쪽 미끄럼 방지 격자
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      add(new THREE.BoxGeometry(0.0016, 0.005, 0.005), P, sx * 0.0153, -0.128 - r * 0.009, -0.03 + c * 0.011 + r * 0.0018, 0.18, 0, 0, magMesh);
    }
  }
  // 넓은 바닥판 (앞으로 살짝 튀어나옴)
  box(0.034, 0.012, 0.07, P, 0, -0.173, -0.026, -0.14, magMesh);
  box(0.028, 0.004, 0.06, D, 0, -0.18, -0.027, -0.14, magMesh);
  const magRestPos = { x: 0, y: -0.03, z: -0.072 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 네 면 레일 총열덮개 ----
  const hgZ0 = -0.13;
  const hgLen = 0.2;
  const hgC = hgZ0 - hgLen / 2;
  box(0.05, 0.05, hgLen, D, 0, axisY, hgC);
  box(0.054, 0.054, 0.012, D, 0, axisY, hgZ0 - 0.004); // 델타링 쪽 테두리
  for (const [x, y, w, h] of [[0, axisY + 0.029, 0.022, 0.008], [0, axisY - 0.029, 0.022, 0.008], [0.029, axisY, 0.008, 0.022], [-0.029, axisY, 0.008, 0.022]]) {
    box(w, h, hgLen - 0.01, D, x, y, hgC);
    for (let i = 0; i < 14; i++) {
      const tz = hgZ0 - 0.012 - i * 0.0132;
      if (y > axisY) box(0.024, 0.004, 0.006, Mt, x, y + 0.005, tz);
      else if (y < axisY) box(0.024, 0.004, 0.006, Mt, x, y - 0.005, tz);
      else box(0.004, 0.024, 0.006, Mt, x + Math.sign(x) * 0.005, y, tz);
    }
  }
  // 아래 레일 덮개 (뒤쪽) + 앞쪽에 수직 손잡이
  box(0.02, 0.006, 0.07, P, 0, axisY - 0.04, hgZ0 - 0.045);
  const vgrip = buildVerticalGrip(P, D);
  vgrip.position.set(0, axisY - 0.037, hgZ0 - 0.14);
  group.add(vgrip);
  // 옆 레일 갈비형 덮개 (왼쪽 전체, 오른쪽은 PEQ 뒤쪽까지)
  const coverMat = P;
  const ribCover = (sx, z0, z1) => {
    const cl = z0 - z1;
    box(0.006, 0.026, cl, coverMat, sx * 0.0345, axisY, (z0 + z1) / 2);
    for (let k = 0; k < Math.floor(cl / 0.011); k++) box(0.0035, 0.027, 0.004, coverMat, sx * 0.0385, axisY, z0 - 0.007 - k * 0.011);
  };
  ribCover(-1, hgZ0 - 0.012, hgZ0 - hgLen + 0.012);
  ribCover(1, hgZ0 - 0.012, hgZ0 - 0.1);
  // 오른쪽 레일 앞쪽 PEQ 레이저 박스
  const peqMat = new THREE.MeshStandardMaterial({ color: 0x2a2b28, roughness: 0.75, metalness: 0.1 });
  const peqZ = hgZ0 - 0.15;
  box(0.008, 0.024, 0.05, D, 0.037, axisY, peqZ); // 레일 클램프
  box(0.026, 0.038, 0.07, peqMat, 0.054, axisY + 0.004, peqZ);
  box(0.022, 0.006, 0.03, D, 0.054, axisY + 0.025, peqZ + 0.01); // 위 버튼 · 스위치
  for (const [dy, r] of [[0.011, 0.0068], [-0.006, 0.0058]]) {
    cylZ(r, r, 0.006, Mt, 0.054, axisY + 0.004 + dy, peqZ - 0.037, 14);
    cylZ(r * 0.7, r * 0.7, 0.002, mats.glass || Mt, 0.054, axisY + 0.004 + dy, peqZ - 0.041, 14);
  }
  cylZ(0.004, 0.004, 0.012, D, 0.054, axisY - 0.017, peqZ + 0.02, 10); // 리모트 단자

  // ---- 총열 · 삼각 가늠쇠 · 소염기 ----
  const fsbZ = hgZ0 - hgLen - 0.03;
  cylZ(0.0095, 0.0095, 0.05, Mt, 0, axisY, hgZ0 - hgLen - 0.01, 12);
  // FSB: 총열을 감싼 고리 + 삼각 기둥 + 보호 날개 + 가늠쇠 기둥 + 아래 착검 돌기
  box(0.02, 0.022, 0.024, D, 0, axisY, fsbZ);
  sideShape([[fsbZ - 0.012, axisY + 0.01], [fsbZ + 0.014, axisY + 0.01], [fsbZ + 0.006, axisY + 0.05], [fsbZ - 0.006, axisY + 0.05]], [], 0.012, D);
  for (const sx of [-1, 1]) box(0.003, 0.02, 0.012, D, sx * 0.0075, axisY + 0.058, fsbZ);
  box(0.003, 0.016, 0.003, Mt, 0, axisY + 0.056, fsbZ);
  box(0.008, 0.012, 0.016, D, 0, axisY - 0.016, fsbZ + 0.004);
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, 0, axisY - 0.026, fsbZ + 0.004, 0, Math.PI / 2, 0); // 멜빵 고리
  // 단 있는 총열 (M203 홈)
  cylZ(0.0088, 0.0088, 0.06, Mt, 0, axisY, fsbZ - 0.042, 12);
  cylZ(0.0078, 0.0078, 0.04, Mt, 0, axisY, fsbZ - 0.092, 12);
  cylZ(0.0085, 0.0085, 0.035, Mt, 0, axisY, fsbZ - 0.13, 12);
  // 새장형 소염기 (홈 5개)
  const fhZ = fsbZ - 0.165;
  cylZ(0.0105, 0.0105, 0.04, D, 0, axisY, fhZ, 14);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.026), port, Math.cos(a) * 0.0104, axisY + Math.sin(a) * 0.0104, fhZ - 0.004);
    slot.rotation.z = a;
  }
  const muzzleZ = fhZ - 0.022;

  // ---- 버퍼튜브 + 6단 신축식 개머리판 ----
  cylZ(0.0145, 0.0145, 0.2, D, 0, 0.012, 0.23, 16);
  for (let i = 0; i < 6; i++) box(0.006, 0.004, 0.006, Mt, 0, -0.003, 0.18 + i * 0.024);
  box(0.03, 0.03, 0.016, D, 0, 0.012, 0.136); // 캐슬 너트 · 엔드 플레이트
  sideShape([
    [0.215, 0.032], [0.35, 0.034], [0.362, 0.03], [0.364, -0.072], [0.352, -0.078], [0.33, -0.06], [0.26, -0.022], [0.215, -0.012]
  ], [], 0.04, P);
  for (let i = 0; i < 4; i++) {
    for (const sx of [-1, 1]) box(0.0015, 0.004, 0.1, port, sx * 0.0202, 0.012 - i * 0.009, 0.29 - i * 0.008);
  }
  box(0.012, 0.012, 0.05, P, 0, -0.02, 0.238, 0.25); // 조절 레버
  box(0.044, 0.112, 0.012, mats.rubber || P, 0, -0.021, 0.366); // 버트패드
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, 0, -0.088, 0.355, 0, Math.PI / 2, 0); // 멜빵 고리

  // ---- 위 레일에 RMR 도트사이트 ----
  addRoundRedDotOptic(group, 0.092, -0.03, false, D, mats.glass, Mt);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

  // ---- weapons.js: 총구 화염 (텍스처 버전) ----
function createEnhancedMuzzleFlash(x, y, z) {
  const T = flashTextures();
  if (T) {
    // 절차적 텍스처 + 가산 합성 (블룸과 어울려 실제 발광처럼 보임)
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const mk = (tex, opacity) => new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    });
    // 정면 별 (총열과 수직) 2장: 큰 것 + 작은 것을 엇갈려 겹침
    const starMat = mk(T.stars[0], 1);
    const star = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), starMat);
    star.position.z = -0.025;
    const star2Mat = mk(T.stars[1], 0.85);
    const star2 = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), star2Mat);
    star2.position.z = -0.07;
    star2.rotation.z = 0.6;
    g.add(star, star2);
    // 측면 불꽃 3장 (총열 축을 따라 60°씩 회전) → 옆에서 봐도 입체적인 원뿔 화염
    const sideMats = [];
    const sideGeo = new THREE.PlaneGeometry(0.42, 0.105);
    sideGeo.translate(0.21, 0, 0); // 왼쪽 끝이 총구
    for (let i = 0; i < 3; i++) {
      const m = mk(T.sides[i % T.sides.length], 0.95);
      sideMats.push(m);
      const holder = new THREE.Group();
      holder.rotation.z = (i * Math.PI) / 3;
      const p = new THREE.Mesh(sideGeo, m);
      p.rotation.y = Math.PI / 2; // +x(텍스처 길이) → -z (총구 앞)
      holder.add(p);
      g.add(holder);
    }
    // 은은한 빛 번짐
    const glowMat = mk(T.glow, 0.55);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), glowMat);
    glow.position.z = -0.05;
    g.add(glow);
    g.userData = { star, star2, starMat, star2Mat, sideMats, glowMat, glow, stars: T.stars, sides: T.sides };
    g.visible = false;
    return g;
  }
}

  // ---- weapons.js: RMR 도트사이트 ----
function buildRMR(s, darkMetal, matteMetal, glassMat, dotColor = 0xff1e1e) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x * s, y * s, z * s);
    m.rotation.set(rx, ry, rz);
    m.scale.setScalar(s);
    g.add(m);
    return m;
  };
  const L = 0.046;            // 전체 길이
  const front = -0.02;        // 후드 앞면 z
  // 받침 (밑판)
  add(softBox(0.03, 0.009, L), darkMetal, 0, -0.0135, 0);
  // 앞 후드: 정면 실루엣(어깨가 꺾인 사다리꼴 + 둥근 정수리) 에 렌즈창 구멍
  const sh = new THREE.Shape();
  sh.moveTo(-0.015, -0.018);
  sh.lineTo(0.015, -0.018);
  sh.lineTo(0.015, 0.004);
  sh.lineTo(0.0105, 0.0125);
  sh.quadraticCurveTo(0, 0.0185, -0.0105, 0.0125);
  sh.lineTo(-0.015, 0.004);
  sh.closePath();
  const hole = new THREE.Path();
  const hw = 0.0115;
  const hb = -0.0085;
  const ht = 0.0095;
  hole.moveTo(-hw + 0.003, hb);
  hole.lineTo(hw - 0.003, hb);
  hole.quadraticCurveTo(hw, hb, hw, hb + 0.003);
  hole.lineTo(hw - 0.0015, ht - 0.004);
  hole.quadraticCurveTo(0, ht + 0.002, -hw + 0.0015, ht - 0.004);
  hole.lineTo(-hw, hb + 0.003);
  hole.quadraticCurveTo(-hw, hb, -hw + 0.003, hb);
  sh.holes.push(hole);
  const hood = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.001, bevelSegments: 2, curveSegments: 6 });
  add(hood, darkMetal, 0, 0, front - 0.004);
  // 측면 날개: 후드 어깨에서 뒤로 내려가는 쐐기 (위에서 보면 렌즈를 감싸는 모양)
  const wing = new THREE.Shape();
  wing.moveTo(0, -0.012);
  wing.lineTo(0, 0.006);
  wing.lineTo(0.016, -0.004);
  wing.lineTo(0.03, -0.009);
  wing.lineTo(0.03, -0.012);
  wing.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wing, { depth: 0.0035, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1 });
  for (const sx of [-1, 1]) add(wingGeo, darkMetal, sx * 0.0128 + 0.00175, 0, front + 0.006, 0, -Math.PI / 2, 0);
  // 렌즈 (호박빛이 살짝 도는 반사 코팅)
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xd8c9a0, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
  const lens = add(new THREE.PlaneGeometry(0.022, 0.017), lensMat, 0, 0.0005, front + 0.001);
  lens.renderOrder = 3;
  // 뒤쪽 발광부(LED 하우징) + 배터리 받침 홈
  add(softBox(0.012, 0.006, 0.009), darkMetal, 0, -0.0105, 0.017);
  add(new THREE.CircleGeometry(0.0016, 10), new THREE.MeshBasicMaterial({ color: 0x220000 }), 0, -0.0095, 0.0124, 0, Math.PI, 0);
  // 양옆 밝기 버튼 (+/−)
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 10), matteMetal, sx * 0.0156, -0.012, 0.006, 0, 0, Math.PI / 2);
  // 조절 나사: 위(고저) · 오른쪽(편차)
  add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0015, 8), matteMetal, 0, -0.0088, 0.009);
  add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0015, 8), matteMetal, 0.0155, -0.0135, -0.004, 0, 0, Math.PI / 2);
  // 받침 고정 나사 2개
  for (const sz of [-0.014, 0.014]) add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.001, 8), matteMetal, 0, -0.009, sz);
  // 빨간 점 (렌즈 바로 뒤, 원점)
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.00052, 12), new THREE.MeshBasicMaterial({ color: dotColor }));
  dot.position.set(0, 0, front * s + 0.0025);
  g.add(dot);
  g.userData.baseBottom = -0.018 * s;
  return g;
}

  // ---- weapons.js: 레드닷 얹기 (RMR + 라이저) ----
function addRoundRedDotOptic(group, yCenter, zPos, isGreenCircle, darkMetal, glassMat, matteMetal) {
  // RMR + 라이저 마운트 (레일 위로 렌즈 높이를 맞춤)
  const rmr = buildRMR(1, darkMetal, matteMetal || darkMetal, glassMat);
  rmr.position.set(0, yCenter, zPos);
  group.add(rmr);
  const railTop = 0.052;
  const baseY = yCenter - 0.018;
  const rh = Math.max(0.004, baseY - railTop);
  const riser = new THREE.Mesh(softBox(0.028, rh, 0.05), darkMetal);
  riser.position.set(0, railTop + rh / 2, zPos);
  group.add(riser);
  const clamp = new THREE.Mesh(softBox(0.034, 0.008, 0.036), darkMetal);
  clamp.position.set(0, railTop - 0.002, zPos);
  group.add(clamp);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10), matteMetal || darkMetal);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(-0.02, railTop - 0.002, zPos);
  group.add(knob);
  return;
}

  // ---- weapons.js: 총 금속 반사용 환경 맵 ----
function createWeaponEnvMap(renderer) {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const colors = [];
  const pos = geo.attributes.position;
  const top = new THREE.Color(0xdfe6ee);
  const mid = new THREE.Color(0x8a919a);
  const bottom = new THREE.Color(0x2a2c30);
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 10;
    const c = t > 0 ? mid.clone().lerp(top, t) : mid.clone().lerp(bottom, -t);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const light = new THREE.Mesh(new THREE.PlaneGeometry(6, 2), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  light.position.set(3, 7, -4);
  light.lookAt(0, 0, 0);
  scene.add(light);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  return rt.texture;
}
  // ===================================================================

  // urban-fps buildWeaponMesh('m4a1') 와 같은 재질 · 같은 후처리(두께 3/4, 둥근 부품 굵기 유지, 환경 반사)
  function buildM4A1Mesh(env) {
    const group = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2127, roughness: 0.38, metalness: 0.82 });
    const matteMetal = new THREE.MeshStandardMaterial({ color: 0x2e343d, roughness: 0.48, metalness: 0.65 });
    const steelGray = new THREE.MeshStandardMaterial({ color: 0x7c848e, roughness: 0.28, metalness: 0.88 });
    const polymer = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.78, metalness: 0.12 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false });
    const mats = {
      black: polymer, matte: matteMetal, steel: steelGray, dark: darkMetal, glass: glassMat,
      port: new THREE.MeshBasicMaterial({ color: 0x050607 })
    };
    const lg = buildM4A1(group, mats);
    {
      const body = new THREE.Group();
      while (group.children.length) body.add(group.children[0]);
      body.scale.set(0.75, 1, 1);
      group.add(body);
      const ROUND = ['CylinderGeometry', 'TorusGeometry', 'SphereGeometry', 'LatheGeometry', 'ConeGeometry', 'CircleGeometry', 'RingGeometry'];
      const targets = [];
      const visit = (o, insideOptic) => {
        for (const c of o.children) {
          if (insideOptic) continue;
          if (c.userData && c.userData.optic) { targets.push(c); continue; }
          if (c.isMesh && c.geometry && ROUND.includes(c.geometry.type)) targets.push(c);
          visit(c, false);
        }
      };
      visit(body, false);
      const q = new THREE.Quaternion();
      const v = new THREE.Vector3();
      for (const t of targets) {
        q.identity();
        for (let o = t; o && o !== body; o = o.parent) q.premultiply(o.quaternion);
        v.set(1, 0, 0).applyQuaternion(q.clone().invert());
        const ax = Math.abs(v.x) >= Math.abs(v.y) && Math.abs(v.x) >= Math.abs(v.z) ? 'x' : (Math.abs(v.y) >= Math.abs(v.z) ? 'y' : 'z');
        t.scale[ax] /= 0.75;
      }
    }
    if (env) {
      group.traverse((o) => {
        if (o.isMesh && o.material && o.material.isMeshStandardMaterial && !o.material.envMap) {
          o.material.envMap = env;
          o.material.envMapIntensity = o.material.metalness > 0.5 ? 1.0 : 0.55;
          o.material.needsUpdate = true;
        }
      });
    }
    const muzzleFlash = createEnhancedMuzzleFlash(0, lg.muzzleY, lg.muzzleZ);
    group.add(muzzleFlash);
    const out = { group, magMesh: lg.magMesh, magRestPos: lg.magRestPos, chargingHandle: lg.chargingHandle, handleRestZ: lg.handleRestZ, muzzleFlash, muzzleY: lg.muzzleY, muzzleZ: lg.muzzleZ };
    mergeStatic(out);
    return out;
  }

  // 움직이지 않는 부품을 재질별로 합쳐 드로콜을 줄임 (모양은 그대로; 탄창 · 장전손잡이 · 화염은 따로 둠)
  function mergeStatic(M) {
    mergeInto(M.group, [M.magMesh, M.chargingHandle, M.muzzleFlash]);
    mergeInto(M.magMesh, []);
  }
  function mergeInto(root, keep) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map(), dead = [];
    root.traverse((o) => {
      if (!o.isMesh || o.material.transparent || o.renderOrder) return;
      for (let p = o; p && p !== root; p = p.parent) if (keep.includes(p)) return;
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      let b = buckets.get(o.material); if (!b) buckets.set(o.material, (b = []));
      b.push({ geo: o.geometry, m });
      dead.push(o);
    });
    for (const o of dead) o.parent.remove(o);
    for (const [mat, list] of buckets) root.add(new THREE.Mesh(HC.mergeGeos(list), mat));
  }

  // 총구 화염 한 발 (urban-fps WeaponController.fire 의 화염 처리)
  function flashOn(mf, fs) {
    mf.visible = true;
    mf.rotation.z = Math.random() * Math.PI * 2;
    mf.scale.setScalar(fs * (0.8 + Math.random() * 0.45));
    const U = mf.userData;
    U.starMat.map = U.stars[(Math.random() * U.stars.length) | 0];
    U.star2Mat.map = U.stars[(Math.random() * U.stars.length) | 0];
    U.star2.rotation.z = Math.random() * Math.PI * 2;
    U.star.scale.setScalar(0.75 + Math.random() * 0.5);
    U.sideMats.forEach((m) => { m.map = U.sides[(Math.random() * U.sides.length) | 0]; });
    mf.children.forEach((ch) => { if (ch.isGroup) ch.scale.set(0.7 + Math.random() * 0.6, 0.8 + Math.random() * 0.5, 1); });
    U.glow.scale.setScalar(0.8 + Math.random() * 0.4);
  }
  function flashFade(mf, k) {
    const U = mf.userData, a = Math.pow(Math.max(0, k), 0.6);
    U.starMat.opacity = a; U.star2Mat.opacity = a * 0.85;
    U.sideMats.forEach((m) => { m.opacity = a * 0.95; });
    U.glowMat.opacity = a * 0.55;
  }

  // ===================================================================
  // 소리: urban-fps js/audio.js 의 녹음 총성 · 장전음 재생 (HC.sound 의 AudioContext · 효과음 버스로)
  // ===================================================================
  const SHOT_CUTS = {
    A: { buf: 'single2', off: 0.018, len: 1.25 }, // 날카롭고 긴 잔향
    B: { buf: 'single', off: 0.272, len: 1.1 },   // 묵직한 단발
    C: { buf: 'multi', off: 1.87, len: 0.95 }     // 중간 톤 단발
  };
  const RIFLE = { cuts: ['A', 'C'], rate: 1.0, head: 0.36, gain: 0.82, auto: true }; // _shotProfile('m4a1')
  const RELOAD_CUTS = {
    magOut: [{ buf: 'reload', off: 0.14, len: 0.4 }, { buf: 'reload2', off: 0.05, len: 0.28 }],
    magIn: [{ buf: 'reload', off: 2.11, len: 0.4 }, { buf: 'reload2', off: 0.88, len: 0.24 }],
    boltRack: [{ buf: 'reload', off: 3.83, len: 0.48 }, { buf: 'reload2', off: 3.51, len: 0.94 }]
  };
  const GA = {
    samples: {}, ctx: null, out: null, _decoding: false,
    // 첫 클릭/키 입력 뒤 HC.sound 의 오디오가 생기면 한 번만 디코딩
    ready() {
      const S = HC.sound;
      if (!S || S.muted) return false;
      // HC.sound.bus() → { ctx, sfx, amb, master, noise } (효과음 볼륨 설정을 그대로 따름)
      const b = S.bus ? S.bus() : null;
      const ctx = b && b.ctx, out = b && (b.sfx || b.master);
      if (!ctx || !out) return false;
      this.ctx = ctx; this.out = out;
      if (!this._decoding) {
        this._decoding = true;
        const src = HC.GUN_SAMPLES || {};
        for (const key of Object.keys(src)) {
          try {
            const bin = atob(src[key]);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            const p = ctx.decodeAudioData(arr.buffer, (buf) => { this.samples[key] = buf; }, () => {});
            if (p && p.catch) p.catch(() => {});
          } catch (e) { /* 디코딩 실패 → 합성음 */ }
        }
      }
      return true;
    },
    noise() {
      const ctx = this.ctx;
      if (!this._nb) { const n = ctx.sampleRate | 0; this._nb = ctx.createBuffer(1, n, ctx.sampleRate); const d = this._nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
      const s = ctx.createBufferSource(); s.buffer = this._nb; return s;
    },
    // _playSampledShot('m4a1', 0, single)
    shot(single) {
      if (!this.ready()) return;
      let prof = RIFLE;
      const singleTail = prof.auto && single;
      if (singleTail) prof = Object.assign({}, prof, { cuts: ['B'], rate: Math.min(prof.rate, 0.92), head: 1.1, gain: Math.max(prof.gain, 0.95) });
      const ctx = this.ctx;
      if (this._lastMine) {
        const lm = this._lastMine, tt = ctx.currentTime;
        try { lm.gain.cancelScheduledValues(tt); lm.gain.setValueAtTime(Math.max(0.0008, lm.gain.value), tt); lm.gain.exponentialRampToValueAtTime(0.0008, tt + 0.05); } catch (e) { /* */ }
        this._lastMine = null;
      }
      const cutKey = prof.cuts[(this._cutRR = ((this._cutRR || 0) + 1)) % prof.cuts.length];
      const cut = SHOT_CUTS[cutKey];
      const buf = this.samples[cut.buf];
      if (!buf) { this.synthShot(); return; }
      const t = ctx.currentTime;
      const rate = prof.rate * (0.96 + Math.random() * 0.08);
      const len = Math.min(cut.len, prof.head) / rate;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.playbackRate.value = rate;
      const g = ctx.createGain();
      const vol = prof.gain * 1.25 * 0.7; // 하루 시티 효과음 크기에 맞춰 조금 줄임
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.003);
      g.gain.setValueAtTime(vol, t + len * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      s.connect(g); g.connect(this.out);
      if (singleTail) this._lastMine = g;
      s.start(t, cut.off, len * rate + 0.02);
      s.stop(t + len + 0.03);
      // 연사를 멈추면 녹음된 연사 잔향(메아리)
      const nowMs = performance.now();
      this._burstCount = nowMs - (this._lastAutoMs || 0) < 260 ? (this._burstCount || 0) + 1 : 1;
      this._lastAutoMs = nowMs;
      clearTimeout(this._tailTimer);
      if (this._burstCount >= 3) this._tailTimer = setTimeout(() => this.burstTail(prof, rate), 170);
    },
    // 멀리서 들리는 같은 총성 (_playSampledShot 의 distance > 0 경로: 음속 지연 · 음량 감쇠 · 고음 감쇠 · 긴 꼬리)
    shotAt(distance) {
      if (!this.ready()) return;
      const prof = RIFLE, ctx = this.ctx;
      distance = Math.max(0.5, distance || 0);
      const cut = SHOT_CUTS[prof.cuts[(this._cutRR2 = ((this._cutRR2 || 0) + 1)) % prof.cuts.length]];
      const buf = this.samples[cut.buf];
      const delay = Math.min(0.45, distance / 343);
      const t = ctx.currentTime + delay;
      const att = Math.max(0.035, 1 / (1 + distance * 0.03));
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.max(650, 17000 / (1 + distance * 0.045));
      const g = ctx.createGain();
      if (!buf) { // 디코딩 전: 합성
        const n = this.noise();
        g.gain.setValueAtTime(0.5 * att, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        n.connect(lp); lp.connect(g); g.connect(this.out); n.start(t); n.stop(t + 0.32);
        return;
      }
      const rate = prof.rate * (0.96 + Math.random() * 0.08);
      const head = distance > 30 ? Math.max(prof.head, 0.55) : prof.head;
      const len = Math.min(cut.len, head) / rate;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.playbackRate.value = rate;
      const vol = prof.gain * att * 1.25 * 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.003);
      g.gain.setValueAtTime(vol, t + len * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      s.connect(lp); lp.connect(g); g.connect(this.out);
      s.start(t, cut.off, len * rate + 0.02);
      s.stop(t + len + 0.03);
    },
    burstTail(prof, rate) {
      const buf = this.samples.auto2 || this.samples.auto;
      if (!buf || !this.ctx) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.playbackRate.value = rate * 0.98;
      const g = ctx.createGain();
      const v = 0.5 * prof.gain * Math.min(1, this._burstCount / 8) * 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.5);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 160;
      s.connect(hp); hp.connect(g); g.connect(this.out);
      const off = buf === this.samples.auto2 ? 3.42 : 3.7;
      s.start(t, off, 1.6);
      s.stop(t + 1.6);
      this._burstCount = 0;
    },
    // 녹음이 아직 디코딩 전이면 짧은 합성 총성
    synthShot() {
      const ctx = this.ctx, t = ctx.currentTime;
      const n = this.noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.2);
      g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      n.connect(f); f.connect(g); g.connect(this.out); n.start(t); n.stop(t + 0.27);
    },
    // _playReloadSample(stage)
    reload(stage) {
      if (!this.ready()) return;
      const cuts = RELOAD_CUTS[stage];
      const avail = cuts.filter((c) => this.samples[c.buf]);
      const ctx = this.ctx, t = ctx.currentTime;
      if (!avail.length) { // 합성 딸깍
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(stage === 'magIn' ? 580 : 650, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.05);
        g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.12);
        return;
      }
      const cut = avail[(Math.random() * avail.length) | 0];
      const s = ctx.createBufferSource();
      s.buffer = this.samples[cut.buf];
      s.playbackRate.value = 0.97 + Math.random() * 0.06;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.85, t + 0.006);
      g.gain.setValueAtTime(0.85, t + cut.len * 0.75);
      g.gain.exponentialRampToValueAtTime(0.001, t + cut.len);
      s.connect(g); g.connect(this.out);
      s.start(t, cut.off, cut.len + 0.02);
      s.stop(t + cut.len + 0.03);
    },
    // 빈 탄창 딸깍 (urban-fps playEmptyClick 느낌)
    empty() {
      if (!this.ready()) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.03);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.07);
    }
  };
  HC.gunAudio = GA;

  // ===================================================================
  // HC.Gun
  // ===================================================================
  const _v1 = new V3(), _v2 = new V3(), _v3 = new V3(), _q = [];
  HC.Gun = class {
    constructor(g) {
      this.g = g;
      this.cfg = CFG;
      this.equipped = false;
      this.ads = 0; this.cool = 0; this.drawT = 0;
      this.reloading = false; this.reloadT = 0; this.stage = {};
      this.kickZ = 0; this.kickRX = 0; this.roll = 0; this.bob = 0; this.breath = 0;
      this.flashT = 0; this.flashMax = 0.06;
      this._built = false;
      this.puffs = [];
      // 뷰모델: 별도 장면 + 카메라 (본 장면을 그린 뒤 깊이만 지우고 덧그림 → 벽에 총이 파묻히지 않음)
      this.vmScene = new THREE.Scene();
      this.vmCam = new THREE.PerspectiveCamera(75, 1, 0.01, 20);
      this.vmHemi = new THREE.HemisphereLight(0xd2d7de, 0x3b3d40, 0.85);
      this.vmSun = new THREE.DirectionalLight(0xeef1f5, 0.92);
      this.vmAmb = new THREE.AmbientLight(0xffffff, 0.12);
      this.vmFlashLight = new THREE.PointLight(0xffaa44, 0, 3);
      this.vmScene.add(this.vmHemi, this.vmSun, this.vmAmb, this.vmFlashLight);
      this.vmRoot = new THREE.Group();
      this.vmScene.add(this.vmRoot);
      this._hud();
      // 본 render 뒤에 뷰모델을 덧그림 (main.js 를 건드리지 않고 인스턴스에서만 감쌈)
      const orig = g.render;
      g.render = (...a) => { orig.apply(g, a); this.renderViewmodel(); };
    }

    // ---------- 준비 ----------
    _build() {
      if (this._built) return;
      this._built = true;
      try { this.env = createWeaponEnvMap(this.g.renderer); } catch (e) { this.env = null; }
      this.vm = buildM4A1Mesh(this.env);
      this.vmRoot.add(this.vm.group);
      this.vmFlashLight.position.set(0, this.vm.muzzleY, this.vm.muzzleZ);
      this.vm.group.add(this.vmFlashLight);
      // 3인칭: 몸통에 붙여 어깨 견착 (같은 모델)
      this.tp = buildM4A1Mesh(this.env);
      // 본 장면은 sRGB 출력이라 같은 색으로 보이도록 재질 색을 선형으로 바꿔 둠
      const seen = new Set();
      this.tp.group.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        const m = o.material;
        if (m && !seen.has(m) && m.color && !m.map) { seen.add(m); m.color.convertSRGBToLinear(); }
      });
      this.tp.muzzleFlash.traverse((o) => { o.castShadow = false; });
      this.tpRoot = new THREE.Group();
      this.tpRoot.add(this.tp.group);
      this.tp.group.rotation.y = Math.PI; // 총의 앞(-z) → 사람의 앞(+z)
      // 본 장면의 총구 섬광 조명 (처음 한 번만 추가 → 셰이더 재컴파일 한 번)
      this.flashLight = new THREE.PointLight(0xffaa44, 0, 14, 2);
    }
    _hud() {
      const mk = (css) => { const d = document.createElement('div'); d.style.cssText = css; (document.getElementById('hud') || document.body).appendChild(d); return d; };
      this.ammoEl = mk('position:absolute;right:18px;bottom:22px;background:rgba(15,23,42,.62);padding:8px 16px;border-radius:14px;font-weight:900;text-shadow:none;display:none;font-variant-numeric:tabular-nums;');
      this.crossEl = mk('position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;display:none;pointer-events:none;');
      this.crossEl.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><g stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"><line x1="13" y1="1" x2="13" y2="8"/><line x1="13" y1="18" x2="13" y2="25"/><line x1="1" y1="13" x2="8" y2="13"/><line x1="18" y1="13" x2="25" y2="13"/></g><circle cx="13" cy="13" r="1.4" fill="#fff"/></svg>';
      this.reloadEl = null;
    }
    get life() { return this.g.life; }
    get mag() { const s = this.life.s; return s && s.gunMag != null ? s.gunMag : CFG.magSize; }
    set mag(n) { if (this.life.s) this.life.s.gunMag = n; }
    get reserve() { return this.life.s ? this.life.bagCount(AMMO) : 0; }
    has() { return !!(this.life.s && this.life.bagCount(ITEM) > 0); }

    // ---------- 꺼내기 / 넣기 ----------
    canUse(msg) {
      const g = this.g;
      let why = null;
      if (!this.has()) why = '가방에 소총이 없어요';
      else if (g.vehicle) why = '차를 타고 있을 때는 총을 꺼낼 수 없어요';
      else if (g.interior) why = '건물 안에서는 총을 꺼낼 수 없어요';
      else if (g.viewing || g.sitting) why = '지금은 총을 꺼낼 수 없어요';
      if (why && msg) g.ui.toast(why, 2);
      return !why;
    }
    toggle() { if (this.equipped) this.holster(); else this.equip(); }
    equip() {
      if (this.equipped || !this.canUse(true)) return false;
      this._build();
      GA.ready();
      this.equipped = true;
      this.drawT = CFG.drawTime;
      this.reloading = false; this.ads = 0;
      this.g.player.torso.add(this.tpRoot);
      if (!this.flashLight.parent) this.g.scene.add(this.flashLight);
      GA.reload('boltRack');
      this.g.ui.toast('🔫 M4A1 — 좌클릭 사격 · 우클릭 조준 · R 재장전 · 1 넣기', 3);
      return true;
    }
    holster(silent) {
      if (!this.equipped) return;
      this.equipped = false;
      this.reloading = false; // 장전 중이었으면 취소 (탄은 그대로)
      for (const M of [this.vm, this.tp]) if (M) { const r = M.magRestPos; M.magMesh.position.set(r.x, r.y, r.z); M.chargingHandle.position.z = M.handleRestZ; }
      if (this.tpRoot && this.tpRoot.parent) this.tpRoot.parent.remove(this.tpRoot);
      for (const a of this.g.player.arms) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); } // IK 자세 풀기 (걷기 애니메이션이 다시 잡음)
      if (this.flashLight) this.flashLight.intensity = 0;
      this._setFov(0);
      this.ammoEl.style.display = 'none'; this.crossEl.style.display = 'none';
      const ch = document.getElementById('crosshair'); if (ch) ch.style.visibility = '';
      if (!silent) this.g.ui.toast('총을 가방에 넣었어요', 1.5);
    }

    // 다른 총(경찰 등)이 distance m 떨어진 곳에서 쏜 소리 — 같은 M4 녹음을 거리감 있게 (js/danger.js 가 사용)
    playShotAt(distance) { GA.shotAt(distance); }

    // ---------- 재장전 ----------
    startReload() {
      if (!this.equipped || this.reloading || this.mag >= CFG.magSize) return;
      if (this.reserve <= 0) { this.g.ui.toast('5.56mm 탄약이 없어요', 2); GA.empty(); return; }
      this.reloading = true; this.reloadT = CFG.reloadTime;
      this.stage = { magOut: false, magIn: false, boltRack: false };
    }
    _finishReload() {
      const need = CFG.magSize - this.mag;
      const take = Math.min(need, this.reserve);
      if (take > 0 && this.life.takeBag(AMMO, take)) this.mag = this.mag + take;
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
      const g = this.g;
      this.mag = this.mag - 1;
      const origin = new V3(), dir = new V3();
      this._aim(origin, dir);
      // 탄 퍼짐 (지향사격 ↔ 조준)
      const spread = THREE.MathUtils.lerp(CFG.hipSpread, CFG.adsSpread, this.ads);
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      const up = _v1.set(0, 1, 0), right = _v2.crossVectors(dir, up).normalize(); up.crossVectors(right, dir).normalize();
      dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
      // 카메라 반동 (urban-fps: recoilPitch 0.02 · recoilYaw 0.01)
      const now = performance.now();
      const single = now - (this._lastShotT || 0) > 260;
      this.spray = single ? 0 : (this.spray || 0) + 1;
      const k = 1 - this.ads * 0.3;
      g.pitch = HC.clamp(g.pitch + CFG.recoilPitch * k * (0.85 + Math.random() * 0.3), -1.35, 1.0);
      g.yaw += (Math.random() - 0.5) * 2 * CFG.recoilYaw * k;
      // 총 자체 반동 (heavy 0.45 = 30 데미지 소총)
      const heavy = 0.45, rr = 0.85 + Math.random() * 0.3;
      this.kickZ = Math.min(0.12, this.kickZ * 0.4 + 0.085 * heavy * rr);
      this.kickRX = Math.min(0.16, this.kickRX * 0.4 + 0.095 * heavy * rr);
      this.roll = (Math.random() - 0.5) * 0.05 * heavy;
      // 총구 화염 · 조명
      const fs = 0.75 + Math.min(1, CFG.damage / 120) * 0.75;
      this.flashT = this.flashMax = 0.055 + Math.random() * 0.015;
      flashOn(this.vm.muzzleFlash, fs);
      flashOn(this.tp.muzzleFlash, fs * 1.4);
      this._lastShotT = now;
      GA.shot(single);
      // 벽·땅에 맞은 곳 (사람·차 명중은 g.onGunShot 쪽에서)
      const hit = this._rayWorld(origin, dir, RANGE);
      if (hit) this._puff(hit.point);
      if (g.onGunShot) { try { g.onGunShot(origin, dir, CFG.damage, { weapon: 'm4a1', wallDist: hit ? hit.dist : Infinity, wallPoint: hit ? hit.point : null }); } catch (e) { console.error(e); } }
      this.shots = (this.shots || 0) + 1;
    }
    // 충돌 상자(AABB) · 땅과 광선 교차 (슬랩 방식, 격자를 따라 조금씩 조회)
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
        // 땅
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
      if (!this._puffGeo) {
        this._puffGeo = new THREE.SphereGeometry(0.09, 6, 4);
        this._sparkGeo = new THREE.SphereGeometry(0.03, 4, 3);
      }
      const m = new THREE.Mesh(this._puffGeo, new THREE.MeshBasicMaterial({ color: 0xb8b2a6, transparent: true, opacity: 0.7, depthWrite: false }));
      m.position.copy(p);
      const sp = new THREE.Mesh(this._sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 1, depthWrite: false }));
      sp.position.copy(p);
      scene.add(m, sp);
      this.puffs.push({ m, sp, t: 0 });
      if (this.puffs.length > 40) this._killPuff(this.puffs.shift());
    }
    _killPuff(q) { q.m.parent && q.m.parent.remove(q.m); q.sp.parent && q.sp.parent.remove(q.sp); q.m.material.dispose(); q.sp.material.dispose(); }

    _setFov(adsK) {
      const cam = this.g.camera;
      const base = (HC.settings && HC.settings.fov) || 62;
      const want = base * THREE.MathUtils.lerp(1, CFG.adsFov / 75, adsK);
      if (Math.abs(cam.fov - want) > 0.04) { cam.fov = want; cam.updateProjectionMatrix(); }
      this.vmCam.fov = THREE.MathUtils.lerp(75, CFG.adsFov, adsK);
    }

    // ---------- 매 프레임 ----------
    update(dt) {
      const g = this.g, I = g.input;
      if (!g.life || !g.life.s || g.state !== 'play') return;
      this._updatePuffs(dt);
      if (this.equipped && (g.vehicle || g.interior || g.viewing || g.sitting || !this.has())) this.holster(true);
      const uiOpen = g.ui.isOpen();
      if (!uiOpen && I.hit('Digit1')) this.toggle();
      if (!this.equipped) return;
      if (!uiOpen && I.hit('KeyR')) this.startReload();
      if (this.drawT > 0) this.drawT = Math.max(0, this.drawT - dt);

      // 조준
      const wantAds = !uiOpen && I.mouseR && !this.reloading && this.drawT <= 0 ? 1 : 0;
      this.ads += (wantAds - this.ads) * Math.min(1, dt * 12);
      this._setFov(this.ads);

      // 사격 (프레임레이트와 무관하게 정확한 RPM)
      this.cool = Math.max(-0.05, this.cool - dt);
      const trig = !uiOpen && I.mouseL && (I.locked || this.noLock) && !this.reloading && this.drawT <= 0;
      if (trig) {
        let n = 0;
        while (this.cool <= 0 && n < 4) {
          if (this.mag <= 0) {
            if (!this._dry) { this._dry = true; GA.empty(); if (this.reserve > 0) this.startReload(); else g.ui.toast('탄약이 없어요', 1.5); }
            break;
          }
          this.fire(); n++;
          this.cool = Math.max(-0.05, this.cool) + 60 / CFG.rpm;
        }
      } else { this._dry = false; if (this.cool < 0) this.cool = 0; }

      // 재장전 진행 (urban-fps 와 같은 시점에 탄창 빼기 · 넣기 · 노리쇠 소리)
      const rp = { x: 0, y: 0, z: 0 }, rr = { x: 0, y: 0, z: 0 };
      const V = this.vm;
      if (this.reloading) {
        this.reloadT -= dt;
        const progress = Math.min(1, Math.max(0, 1 - this.reloadT / CFG.reloadTime));
        if (progress >= 0.08 && !this.stage.magOut) { this.stage.magOut = true; GA.reload('magOut'); }
        if (progress >= 0.56 && !this.stage.magIn) { this.stage.magIn = true; GA.reload('magIn'); }
        if (progress >= 0.78 && !this.stage.boltRack) { this.stage.boltRack = true; GA.reload('boltRack'); }
        const tilt = Math.sin(progress * Math.PI);
        rr.z = 0.42 * tilt; rr.y = 0.25 * tilt; rr.x = 0.14 * tilt;
        rp.x = -0.04 * tilt; rp.y = -0.05 * tilt;
        let drop = 0;
        if (progress < 0.3) drop = progress / 0.3; else if (progress < 0.4) drop = 1; else if (progress < 0.62) drop = 1 - (progress - 0.4) / 0.22;
        for (const M of [V, this.tp]) M.magMesh.position.y = M.magRestPos.y - drop * 0.24;
        if (progress >= 0.6 && progress <= 0.67) rp.y += 0.015;
        if (progress >= 0.72 && progress <= 0.94) {
          const rackT = Math.sin(((progress - 0.72) / 0.22) * Math.PI);
          V.chargingHandle.position.z = V.handleRestZ + rackT * 0.065;
          rp.z += rackT * 0.025;
        } else V.chargingHandle.position.z = V.handleRestZ;
        if (this.reloadT <= 0) {
          this._finishReload();
          for (const M of [V, this.tp]) { const r = M.magRestPos; M.magMesh.position.set(r.x, r.y, r.z); }
          V.chargingHandle.position.z = V.handleRestZ;
        }
      }

      // 총구 화염 사그라듦
      if (this.flashT > 0) {
        this.flashT -= dt;
        const k = this.flashT / this.flashMax;
        if (this.flashT <= 0) { V.muzzleFlash.visible = false; this.tp.muzzleFlash.visible = false; this.flashLight.intensity = 0; this.vmFlashLight.intensity = 0; }
        else { flashFade(V.muzzleFlash, k); flashFade(this.tp.muzzleFlash, k); this.flashLight.intensity = 3.4 * k * k; this.vmFlashLight.intensity = 2.5 * k * k; }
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
      const H = CFG.hipPos, A = CFG.adsPos, pos = this.vmRoot.position;
      pos.x = THREE.MathUtils.lerp(H.x, A.x, this.ads) + rp.x + this.bobX;
      pos.y = THREE.MathUtils.lerp(H.y, A.y, this.ads) + rp.y + this.bobY;
      pos.z = THREE.MathUtils.lerp(H.z, A.z, this.ads) + rp.z;
      let rotX = rr.x, rotY = rr.y;
      if (running && !this.reloading) { pos.x -= 0.06; pos.y -= 0.05; rotY += 0.35; rotX -= 0.18; }
      if (this.drawT > 0) { const p = this.drawT / CFG.drawTime; pos.y -= p * 0.22; rotX -= p * 0.5; }
      this.kickZ += (0 - this.kickZ) * Math.min(1, dt * 16);
      this.kickRX += (0 - this.kickRX) * Math.min(1, dt * 14);
      this.roll *= Math.max(0, 1 - dt * 12);
      pos.z += this.kickZ; rotX += this.kickRX;
      // 관성 흔들림
      if (!uiOpen) { this.swayTX = Math.max(-0.06, Math.min(0.06, (this.swayTX || 0) - I.mdx * 0.00028)); this.swayTY = Math.max(-0.05, Math.min(0.05, (this.swayTY || 0) - I.mdy * 0.00028)); }
      this.swayTX = (this.swayTX || 0) * Math.max(0, 1 - dt * 9); this.swayTY = (this.swayTY || 0) * Math.max(0, 1 - dt * 9);
      this.swayX = THREE.MathUtils.lerp(this.swayX || 0, this.swayTX, Math.min(1, dt * 10));
      this.swayY = THREE.MathUtils.lerp(this.swayY || 0, this.swayTY, Math.min(1, dt * 10));
      const ss = 1 - this.ads * 0.8;
      rotY += this.swayX * ss; rotX += this.swayY * ss; pos.x += this.swayX * 0.25 * ss;
      this.breath += dt * 1.6;
      pos.y += Math.sin(this.breath) * 0.0016 * (1 - this.ads * 0.7);
      this.vmRoot.rotation.set(rotX, rotY, rr.z + this.roll);
      this.vmRoot.visible = fp;

      // 3인칭: 카메라가 보는 쪽으로 몸을 돌리고 어깨에 견착 + 카메라를 오른쪽 어깨 너머로 (총이 몸에 가리지 않게)
      this._poseThirdPerson(dt, rr);
      this.shoulder = (this.shoulder || 0) + ((fp ? 0 : 1) - (this.shoulder || 0)) * Math.min(1, dt * 8);
      if (!fp && this.shoulder > 0.01) this._shoulderCam(this.shoulder);

      // 본 장면 섬광 조명 위치
      if (this.flashT > 0) {
        if (fp) { const cam = g.camera; cam.getWorldDirection(_v1); this.flashLight.position.copy(cam.position).addScaledVector(_v1, 0.7); }
        else { this.tp.muzzleFlash.getWorldPosition(this.flashLight.position); }
      }

      // HUD
      this.ammoEl.style.display = uiOpen ? 'none' : '';
      const res = this.reserve;
      const key = this.mag + '|' + res + '|' + this.reloading;
      if (key !== this._ammoKey) this._ammoKey = key, this.ammoEl.innerHTML = `<span style="font-size:13px;opacity:.75;margin-right:8px">M4A1</span><span style="font-size:24px;color:${this.mag <= 5 ? '#fca5a5' : '#fff'}">${this.mag}</span><span style="font-size:15px;opacity:.8"> / ${res}</span>${this.reloading ? '<div style="font-size:11px;color:#fde68a;text-align:right">재장전 중…</div>' : ''}`;
      this.crossEl.style.display = !uiOpen && !fp ? '' : 'none';
      const ch = document.getElementById('crosshair'); if (ch) ch.style.visibility = !fp || this.ads > 0.5 ? 'hidden' : '';
    }
    _poseThirdPerson(dt, rr) {
      const g = this.g, P = g.player;
      if (!this.tpRoot.parent) P.torso.add(this.tpRoot);
      // 몸 방향 = 카메라 방향
      P.root.rotation.y = g.yaw + Math.PI;
      const pitch = HC.clamp(g.pitch, -0.9, 0.9);
      // 총: 오른쪽 어깨(사람의 오른쪽 = -x)에 개머리판, 앞으로 겨눔
      const T = this.tpRoot;
      T.position.set(-0.11, 0.46, 0.06);
      T.rotation.set(-pitch * 0.85 + this.kickRX * 0.6 - rr.x * 0.5, rr.y * 0.3, -rr.z * 0.3);
      this.tp.group.scale.setScalar(0.85); // 사람 모델(팔 길이 0.6m)에 맞춰 조금 작게
      this.tp.group.position.set(0, -0.012, 0.28 - this.kickZ * 0.5);
      T.updateMatrix(); this.tp.group.updateMatrix();
      // 두 손: 권총손잡이 · 총열덮개 뒤쪽 (총 좌표 → 몸통 좌표)
      const grip = _v1.set(0, -0.075, 0.115).applyMatrix4(this.tp.group.matrix).applyMatrix4(T.matrix);
      const fore = _v2.set(0, -0.035, -0.14).applyMatrix4(this.tp.group.matrix).applyMatrix4(T.matrix);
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
      // 팔꿈치가 아래·바깥으로 가도록 비틀기
      const cosA = HC.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), al = Math.acos(cosA);
      const cosE = HC.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1), be = Math.PI - Math.acos(cosE);
      const twist = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), a.s * 0.9);
      const bend = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), al);
      a.sh.quaternion.copy(qa).multiply(twist).multiply(bend);
      a.el.rotation.set(-be, 0, 0);
    }
    _updatePuffs(dt) {
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const q = this.puffs[i]; q.t += dt;
        const k = q.t / 0.6;
        q.m.scale.setScalar(1 + k * 3); q.m.position.y += dt * 0.3; q.m.material.opacity = 0.7 * (1 - k);
        q.sp.material.opacity = Math.max(0, 1 - q.t / 0.08);
        if (k >= 1) { this._killPuff(q); this.puffs.splice(i, 1); }
      }
    }

    // ---------- 뷰모델 그리기 ----------
    renderViewmodel() {
      const g = this.g;
      if (!this.equipped || !this.vm || !g.firstPerson || g.state !== 'play' || g.interior || g.vehicle) return;
      const r = g.renderer, cam = g.camera, sky = g.sky;
      // urban-fps 와 같은 조명 세기(하늘 0.85 · 해 0.92)로, 밤에는 어둡게. 해 방향은 이 도시의 해를 카메라 기준으로
      const day = 1 - 0.72 * ((sky && sky.nightLevel) || 0);
      this.vmHemi.intensity = 0.85 * day; this.vmSun.intensity = 0.92 * day; this.vmAmb.intensity = 0.06;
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

  // 가방에서 꺼낼 때 (life.openBag 의 버튼)
  HC.Gun.ITEM = ITEM; HC.Gun.AMMO = AMMO;
  HC.Gun.of = (g) => g.gun || (g.gun = new HC.Gun(g));
})(window.HC);
