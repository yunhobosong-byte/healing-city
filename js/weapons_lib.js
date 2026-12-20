// =====================================================================
// 시가전 택티컬(urban-fps) js/weapons.js 의 총기 모델 · 카탈로그를 그대로 옮긴 라이브러리
//  (WeaponController 는 빼고, vfx.js 의 총구 화염 텍스처를 함께 넣음)
//  → window.UrbanFPS.WEAPON_CATALOG · buildWeaponMesh(id) · createWeaponEnvMap(renderer) …  (js/gun.js 가 사용)
//  원본을 고치면 여기도 같이 바꿔 주세요. 전역 이름이 새지 않게 함수 하나로 감쌈
// =====================================================================
window.UrbanFPS = window.UrbanFPS || {};
(function () {
  // ---- vfx.js: 총구 화염 텍스처 ----
(function () {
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
  window.UrbanFPS.flashTextures = flashTextures;
})();

window.UrbanFPS = window.UrbanFPS || {};

// =====================================================================
// 저격수 위장: 위장 도색 · 천 감기(스크림) · 삼베 술 텍스처 (총 · 길리슈트 공용)
// =====================================================================
(function () {
  const cache = {};
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 불규칙한 얼룩 하나 (가장자리가 울퉁불퉁한 다각형)
  function blob(x, cx, cy, r, col) {
    x.fillStyle = col;
    x.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (0.6 + Math.random() * 0.6);
      const px = cx + Math.cos(a) * rr * 1.35, py = cy + Math.sin(a) * rr * 0.8;
      if (i === 0) x.moveTo(px, py); else x.quadraticCurveTo(cx + Math.cos(a - 0.2) * rr * 1.5, cy + Math.sin(a - 0.2) * rr * 0.9, px, py);
    }
    x.fill();
  }
  function tile(fn, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  // 손으로 칠한 위장 도색 (올리브 바탕 + 황토 · 갈색 · 짙은 녹색 얼룩)
  window.UrbanFPS.camoPaintTex = function () {
    if (cache.paint) return cache.paint;
    cache.paint = tile((x, w, h) => {
      x.fillStyle = '#6c7442'; x.fillRect(0, 0, w, h);
      const cols = ['#a8904f', '#6b4a2c', '#3c4628', '#8f8a55', '#55402a', '#2f3622'];
      for (let i = 0; i < 70; i++) {
        const cx = Math.random() * w, cy = Math.random() * h, r = rnd(14, 42);
        const col = cols[i % cols.length];
        // 이음매가 보이지 않게 가장자리 넘어간 얼룩은 반대편에도
        for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) blob(x, cx + ox, cy + oy, r, col);
      }
      // 붓자국 · 닳은 자국
      for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '20,18,10' : '200,190,150'},0.06)`; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 6), 1); }
    }, 256, 256);
    return cache.paint;
  };
  // 총에 감는 녹색 천: 평직 올 + 주름 그림자 + 흙 · 기름때 (256px 반복)
  window.UrbanFPS.scrimClothTex = function () {
    if (cache.cloth) return cache.cloth;
    cache.cloth = tile((x, w, h) => {
      x.fillStyle = '#566f3a'; x.fillRect(0, 0, w, h);
      // 큰 색 얼룩 (빛바램)
      for (let i = 0; i < 30; i++) {
        const cx = Math.random() * w, cy = Math.random() * h, r = rnd(20, 60);
        const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        const c = Math.random() < 0.5 ? '120,140,80' : '40,52,24';
        gr.addColorStop(0, `rgba(${c},0.28)`); gr.addColorStop(1, `rgba(${c},0)`);
        x.fillStyle = gr; x.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      // 평직: 가로 · 세로 올
      for (let y = 0; y < h; y += 2) { x.fillStyle = `rgba(20,30,10,${rnd(0.06, 0.16)})`; x.fillRect(0, y, w, 1); }
      for (let xx = 0; xx < w; xx += 2) { x.fillStyle = `rgba(150,170,110,${rnd(0.04, 0.12)})`; x.fillRect(xx, 0, 1, h); }
      // 주름 (감긴 방향으로 길게 · 어두운 골 + 밝은 등)
      for (let i = 0; i < 26; i++) {
        const y = Math.random() * h, amp = rnd(3, 12), lw = rnd(2, 6);
        for (const [c, off] of [['rgba(18,26,8,0.35)', 0], ['rgba(170,185,130,0.18)', lw]]) {
          x.strokeStyle = c; x.lineWidth = lw;
          x.beginPath(); x.moveTo(-10, y + off);
          x.bezierCurveTo(w * 0.33, y + off + rnd(-amp, amp), w * 0.66, y + off + rnd(-amp, amp), w + 10, y + off);
          x.stroke();
        }
      }
      // 흙 · 기름때
      for (let i = 0; i < 40; i++) blob(x, Math.random() * w, Math.random() * h, rnd(4, 18), `rgba(${Math.random() < 0.5 ? '80,62,36' : '30,24,14'},${rnd(0.08, 0.22)})`);
      for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '10,15,5' : '170,180,130'},0.08)`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    }, 256, 256);
    return cache.cloth;
  };
  // 삼베 술 한 가닥 (64×256): 굵은 올 · 성긴 짜임 구멍 · 올 풀린 가장자리 · 너덜한 끝. 흰 계열이라 색은 인스턴스 색으로 입힘
  window.UrbanFPS.burlapStripTex = function () {
    if (cache.strip) return cache.strip;
    const W = 64, H = 256;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.clearRect(0, 0, W, H);
    const edgeL = [], edgeR = [];
    for (let y = 0; y < H; y++) {
      const t = y / H;
      const half = 27 * (1 - t * 0.5) + Math.sin(y * 0.21) * 1.6 + Math.sin(y * 0.047) * 2.5;
      edgeL.push(32 - half + rnd(-1.8, 1.8)); edgeR.push(32 + half + rnd(-1.8, 1.8));
    }
    // 본체 (위는 촘촘, 아래로 갈수록 갈라지고 너덜함)
    for (let y = 0; y < H; y++) {
      const t = y / H;
      for (let xx = Math.floor(edgeL[y]); xx < edgeR[y]; xx++) {
        if (t > 0.72 && Math.random() < (t - 0.72) * 2.6) continue;
        // 성긴 짜임: 격자 사이 구멍
        if ((xx % 5 === 0 && y % 4 === 0) && Math.random() < 0.55) continue;
        const v = 175 + Math.floor(rnd(-40, 45)) + ((xx % 5 === 2) ? 18 : 0) + ((y % 4 === 1) ? -14 : 0);
        x.fillStyle = `rgb(${v},${v},${v - 6})`;
        x.fillRect(xx, y, 1, 1);
      }
    }
    // 세로 굵은 올 (밝 · 어두운 줄무늬)
    for (let i = 0; i < 26; i++) { const xx = rnd(6, 58); x.fillStyle = `rgba(${Math.random() < 0.5 ? '70,70,60' : '235,232,220'},${rnd(0.12, 0.35)})`; x.fillRect(xx, 0, rnd(1, 2), rnd(150, 256)); }
    // 가운데 접힌 골 (그늘)
    const gr = x.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(0.52, 'rgba(0,0,0,0.2)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
    // 올이 풀린 실 (끝 · 옆)
    for (let i = 0; i < 26; i++) {
      const sx = rnd(8, 56), sy = rnd(170, 230), l = rnd(18, 40);
      x.strokeStyle = `rgba(${Math.random() < 0.5 ? '215,210,195' : '150,145,130'},0.95)`;
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + rnd(-6, 6), sy + l * 0.5, sx + rnd(-8, 8), Math.min(H - 1, sy + l)); x.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const y = rnd(10, 200), left = Math.random() < 0.5;
      const ex = left ? edgeL[Math.floor(y)] : edgeR[Math.floor(y)];
      x.strokeStyle = 'rgba(200,195,180,0.9)';
      x.beginPath(); x.moveTo(ex, y); x.lineTo(ex + (left ? -1 : 1) * rnd(3, 7), y + rnd(4, 12)); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    cache.strip = t;
    return t;
  };
  // 술 그림자: 투명한 부분은 그림자를 만들지 않게 (알파 테스트 깊이 재질)
  window.UrbanFPS.burlapDepthMat = function () {
    if (cache.depth) return cache.depth;
    cache.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: window.UrbanFPS.burlapStripTex(), alphaTest: 0.45, side: THREE.DoubleSide });
    return cache.depth;
  };
  // 흩날리는 잔 실오라기 (가는 섬유 몇 가닥)
  window.UrbanFPS.burlapFiberTex = function () {
    if (cache.fiber) return cache.fiber;
    const c = document.createElement('canvas');
    c.width = 32; c.height = 128;
    const x = c.getContext('2d');
    for (let i = 0; i < 7; i++) {
      x.strokeStyle = `rgba(${200 + Math.floor(rnd(-30, 30))},${195 + Math.floor(rnd(-30, 30))},${180 + Math.floor(rnd(-30, 20))},1)`;
      x.lineWidth = rnd(1, 1.8);
      const x0 = rnd(6, 26);
      x.beginPath(); x.moveTo(x0, 0); x.bezierCurveTo(x0 + rnd(-8, 8), 40, x0 + rnd(-10, 10), 80, x0 + rnd(-12, 12), rnd(90, 128)); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    cache.fiber = t;
    return t;
  };

  // 저격총 위장: paintMats = 칠할 재질 목록 (나무 · 총열 등), fore = 천을 감을 구간들 [z0, z1, cy, hw, hh], butt = 개머리 구간
  window.UrbanFPS.dressSniperRifle = function (group, spec) {
    const paint = new THREE.MeshStandardMaterial({ map: window.UrbanFPS.camoPaintTex(), roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide });
    paint.map.repeat.set(4, 4);
    const paintShade = paint.clone(); paintShade.color.setHex(0x8a8a8a);
    const paintMetal = new THREE.MeshStandardMaterial({ map: paint.map, roughness: 0.7, metalness: 0.25, color: 0xb0b0b0 });
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (spec.wood.includes(o.material)) o.material = paint;
      else if (spec.woodShade && spec.woodShade.includes(o.material)) o.material = paintShade;
      else if (spec.metal.includes(o.material)) o.material = paintMetal;
    });
    const clothTex = window.UrbanFPS.scrimClothTex();
    const cloth = new THREE.MeshStandardMaterial({ map: clothTex, bumpMap: clothTex, bumpScale: 0.0006, roughness: 0.96, side: THREE.DoubleSide });
    const twine = new THREE.MeshStandardMaterial({ color: 0xa88a58, roughness: 0.95 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x8a5a2c, roughness: 0.7 });
    // 붕대처럼 나선으로 겹쳐 감은 천 리본 (앞 바퀴 위에 다음 바퀴가 겹쳐 올라가는 비늘 모양 · 가운데가 볼록)
    const ribbon = (zA, zB, cy, hw, hh, pitch, width, lift) => {
      const len = zB - zA;
      const turns = len / pitch;
      const segs = Math.max(24, Math.round(turns * 30));
      const rows = 5;
      const pos = [], uv = [], idx = [];
      const phase = Math.random() * 6;
      for (let i = 0; i <= segs; i++) {
        const th = (i / segs) * turns * Math.PI * 2;
        const zc = zA + (i / segs) * len;
        const wob = Math.sin(th * 2.3 + phase) * 0.012 + Math.sin(th * 5.1) * 0.006; // 손으로 감은 불규칙함
        for (let k = 0; k < rows; k++) {
          const v = k / (rows - 1);
          let z = zc + (v - 0.5) * width;
          z = Math.max(zA - 0.004, Math.min(zB + 0.004, z));
          // 리본 단면: 가운데 볼록 + 앞쪽 가장자리가 이전 바퀴 위로 올라탐
          const r = 1 + lift + Math.sin(v * Math.PI) * 0.06 + v * 0.07 + wob;
          pos.push(Math.cos(th) * hw * r, cy + Math.sin(th) * hh * r, z);
          uv.push(th / (Math.PI * 2) * 0.7, v * 0.35);
        }
      }
      for (let i = 0; i < segs; i++) for (let k = 0; k < rows - 1; k++) {
        const a = i * rows + k, b = a + rows;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, cloth);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    };
    const tube = (pts, r) => {
      const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 3), r, 5, false), twine);
      t.castShadow = true;
      group.add(t);
      return t;
    };
    const sleeve = (z0, z1, cy, hw, hh, twineTurns) => {
      const zA = Math.min(z0, z1), zB = Math.max(z0, z1), len = zB - zA;
      // 두 겹: 안쪽 촘촘히 + 바깥쪽 성기게 반대로 (천이 두툼하게)
      ribbon(zA, zB, cy, hw, hh, 0.034, 0.05, 0.04);
      ribbon(zA + 0.01, zB - 0.01, cy, hw, hh, 0.07, 0.055, 0.13);
      const R = (k) => 1.27 + k;
      // 노끈: 서로 반대로 감긴 나선 두 줄 → X자 교차, 가끔 느슨하게 처짐
      const helix = (dir, phase) => {
        const pts = [];
        const steps = Math.round(twineTurns * 16);
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const a = phase + dir * u * twineTurns * Math.PI * 2;
          const slack = Math.sin(u * Math.PI * twineTurns) * 0.02;
          pts.push(new THREE.Vector3(Math.cos(a) * hw * (R(slack)), cy + Math.sin(a) * hh * R(slack), zA + 0.012 + u * (len - 0.024)));
        }
        tube(pts, 0.0015);
      };
      helix(1, 0.3); helix(-1, 2.1);
      // 양 끝: 노끈 세 바퀴 + 매듭 + 늘어진 끝
      for (const zz of [zA + 0.008, zB - 0.008]) {
        for (let r = 0; r < 3; r++) {
          const pts = [];
          for (let s = 0; s <= 24; s++) { const a = s / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * hw * 1.26, cy + Math.sin(a) * hh * 1.26, zz + (r - 1) * 0.0035 + s / 24 * 0.002)); }
          tube(pts, 0.0015);
        }
        const kx = hw * 1.22, ky = cy - hh * 0.95;
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), twine);
        knot.position.set(kx * 0.3, ky, zz);
        knot.scale.set(1.3, 1, 1);
        group.add(knot);
        tube([new THREE.Vector3(kx * 0.3, ky, zz), new THREE.Vector3(kx * 0.4, ky - 0.02, zz + 0.004), new THREE.Vector3(kx * 0.2, ky - 0.045, zz - 0.003)], 0.0012);
        tube([new THREE.Vector3(kx * 0.3, ky, zz), new THREE.Vector3(kx * 0.1, ky - 0.015, zz - 0.006), new THREE.Vector3(kx * 0.25, ky - 0.03, zz - 0.01)], 0.0012);
      }
      // 가죽 띠 (한쪽 끝, 버클)
      const lb = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.013, 24, 1, true).rotateX(Math.PI / 2), leather);
      lb.scale.set(hw * 1.33, hh * 1.33, 1);
      lb.position.set(0, cy, zB - 0.03);
      group.add(lb);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.016, 0.016), new THREE.MeshStandardMaterial({ color: 0x6d6a5e, roughness: 0.4, metalness: 0.8 }));
      buckle.position.set(hw * 1.36, cy, zB - 0.03);
      group.add(buckle);
    };
    for (const f of spec.fore) sleeve(f[0], f[1], f[2], f[3], f[4], f[5] || 3);
    if (spec.butt) sleeve(spec.butt[0], spec.butt[1], spec.butt[2], spec.butt[3], spec.butt[4], 2);
    // 천 사이에 묶어 끼운 삼베 술: 앞 총몸 · 개머리에서 아래 · 옆으로 늘어져 총의 곧은 윤곽을 깨뜨림
    const stripMat = new THREE.MeshStandardMaterial({ map: window.UrbanFPS.burlapStripTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });
    const cols = [0x8a7a55, 0x5b5a3c, 0x6b5537, 0x7d7650, 0x3c4a2c, 0x9a8a62];
    const tuft = (sec, n, lmin, lmax) => {
      const zA = Math.min(sec[0], sec[1]), zB = Math.max(sec[0], sec[1]);
      for (let i = 0; i < n; i++) {
        const l = rnd(lmin, lmax), w = rnd(0.012, 0.024);
        const geo = new THREE.PlaneGeometry(w, l, 1, 4);
        geo.translate(0, -l / 2, 0);
        const p = geo.attributes.position;
        for (let k = 0; k < p.count; k++) { const yy = p.getY(k) / l; p.setZ(k, yy * yy * l * 0.35); }
        geo.computeVertexNormals();
        const mat = stripMat.clone();
        mat.color.setHex(cols[Math.floor(Math.random() * cols.length)]).multiplyScalar(rnd(0.8, 1.1));
        const m = new THREE.Mesh(geo, mat);
        m.customDepthMaterial = window.UrbanFPS.burlapDepthMat();
        m.castShadow = true;
        const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05); // 아래쪽 반 둘레에서
        m.position.set(Math.cos(a) * sec[3] * 1.3, sec[2] + Math.sin(a) * sec[4] * 1.3, zA + Math.random() * (zB - zA));
        m.rotation.set(rnd(-0.35, 0.35), Math.PI / 2 + rnd(-0.6, 0.6), Math.cos(a) * rnd(0.2, 0.7));
        group.add(m);
      }
    };
    for (const f of spec.fore) tuft(f, 10, 0.05, 0.13);
    if (spec.butt) tuft(spec.butt, 6, 0.04, 0.1);
  };
})();

window.UrbanFPS.AMMO_LABELS = {
  '5.56mm': '5.56x45mm',
  '7.62x51mm': '7.62x51mm NATO',
  '7.62x39mm': '7.62x39mm',
  '9mm': '9x19mm',
  '.45ACP': '.45 ACP',
  '9x39mm': '9x39mm 아음속탄',
  '.408': '.408 CheyTac',
  '12ga': '12 Gauge 벅샷',
  '.50AE': '.50 AE',
  '.50BMG': '.50 BMG',
  '7.62x54R': '7.62x54mmR',
  // 2차 세계대전 탄약
  '.30-06': '.30-06 Springfield',
  '.30Carbine': '.30 Carbine',
  '7.92x57mm': '7.92x57mm Mauser',
  '7.92x33mm': '7.92x33mm Kurz'
};

// 탄약 종류별 디자인 (맵 드롭 모델 · 인벤토리 아이콘 색상)
window.UrbanFPS.AMMO_STYLES = {
  '5.56mm': { kind: 'can', size: [0.28, 0.18, 0.13], body: 0x4b5a3a, rough: 0.6, metal: 0.4, accent: 0xfacc15, r: 0.0057, caseL: 0.045, bulletL: 0.019, count: 3, glow: 0xfacc15, css: '#facc15' },
  '7.62x51mm': { kind: 'can', size: [0.32, 0.22, 0.15], body: 0x3f4a30, rough: 0.6, metal: 0.4, accent: 0xf97316, r: 0.0075, caseL: 0.051, bulletL: 0.026, count: 4, glow: 0xf97316, css: '#fb923c' },
  '7.62x39mm': { kind: 'crate', size: [0.3, 0.16, 0.2], body: 0x5d6b3a, rough: 0.85, metal: 0, accent: 0xdc2626, r: 0.0076, caseL: 0.039, bulletL: 0.02, caseMat: 'steel', count: 3, glow: 0xef4444, css: '#f87171' },
  '9mm': { kind: 'carton', size: [0.17, 0.06, 0.11], body: 0x2563eb, rough: 0.9, metal: 0, accent: 0xf8fafc, r: 0.0049, caseL: 0.019, bulletL: 0.011, count: 3, glow: 0x60a5fa, css: '#60a5fa' },
  '.45ACP': { kind: 'carton', size: [0.17, 0.065, 0.12], body: 0xb91c1c, rough: 0.9, metal: 0, accent: 0xfef3c7, r: 0.006, caseL: 0.023, bulletL: 0.012, tip: 'lead', count: 3, glow: 0xf87171, css: '#fca5a5' },
  '9x39mm': { kind: 'can', size: [0.24, 0.14, 0.12], body: 0x6b7280, rough: 0.5, metal: 0.6, accent: 0x22c55e, r: 0.0046, caseL: 0.039, bulletL: 0.028, tip: 'lead', count: 3, glow: 0x4ade80, css: '#4ade80' },
  '.408': { kind: 'crate', size: [0.36, 0.13, 0.16], body: 0x8a6a42, rough: 0.75, metal: 0, accent: 0xe5e7eb, r: 0.0105, caseL: 0.077, bulletL: 0.04, count: 2, glow: 0xe5e7eb, css: '#e5e7eb' },
  '12ga': { kind: 'shells', size: [0.17, 0.09, 0.13], body: 0x7f1d1d, rough: 0.85, metal: 0, accent: 0xfde047, glow: 0xf472b6, css: '#f472b6' },
  '.50AE': { kind: 'carton', size: [0.16, 0.07, 0.1], body: 0x111827, rough: 0.5, metal: 0.2, accent: 0xd4a72c, r: 0.0068, caseL: 0.033, bulletL: 0.014, count: 3, glow: 0xd4a72c, css: '#eab308' },
  '.50BMG': { kind: 'can', size: [0.36, 0.25, 0.17], body: 0x38422c, rough: 0.6, metal: 0.4, accent: 0xfde047, r: 0.0105, caseL: 0.099, bulletL: 0.05, count: 2, glow: 0xfde047, css: '#fde047' },
  '7.62x54R': { kind: 'spam', body: 0xa8b0b8, rough: 0.35, metal: 0.85, accent: 0x15803d, r: 0.0075, caseL: 0.054, bulletL: 0.027, count: 3, glow: 0xa3e635, css: '#a3e635' },
  '.30-06': { kind: 'can', size: [0.3, 0.2, 0.14], body: 0x5a5a3a, rough: 0.65, metal: 0.35, accent: 0xd4a72c, r: 0.0078, caseL: 0.063, bulletL: 0.027, count: 4, glow: 0xd9b45a, css: '#d9b45a' },
  '.30Carbine': { kind: 'carton', size: [0.17, 0.07, 0.11], body: 0x6b5a3a, rough: 0.9, metal: 0, accent: 0xfef3c7, r: 0.0057, caseL: 0.033, bulletL: 0.013, count: 3, glow: 0xcab07a, css: '#cab07a' },
  '7.92x57mm': { kind: 'crate', size: [0.3, 0.15, 0.2], body: 0x4b5240, rough: 0.85, metal: 0, accent: 0xe5e7eb, r: 0.0082, caseL: 0.057, bulletL: 0.028, count: 3, glow: 0x94a3b8, css: '#94a3b8' },
  '7.92x33mm': { kind: 'can', size: [0.24, 0.15, 0.12], body: 0x55604a, rough: 0.6, metal: 0.4, accent: 0x93c5fd, r: 0.0082, caseL: 0.033, bulletL: 0.024, count: 3, glow: 0x93c5fd, css: '#93c5fd' }
};

window.UrbanFPS.WEAPON_CATALOG = {
  m4a1: {
    id: 'm4a1', name: 'M4A1 CARBINE', shortName: 'M4A1', ammoType: '5.56mm',
    opticName: '1x Round Reflex Red Dot', opticType: 'reddot',
    fireModes: ['AUTO', 'BURST', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 760, damage: 30, headMultiplier: 2.2, magSize: 30, reserveMax: 180,
    reloadTime: 2.0, adsFov: 56, hipSpread: 0.017, adsSpread: 0.0019,
    recoilPitch: 0.02, recoilYaw: 0.01, drawTime: 0.34,
    hipPos: { x: 0.24, y: -0.22, z: -0.44 }, adsPos: { x: 0, y: -0.092, z: -0.30 }, muzzleZ: -0.55
  },
  ar15: {
    id: 'ar15', name: 'AR-15 DMR', shortName: 'AR-15', ammoType: '5.56mm',
    opticName: '6x Variable Scope (1.5-8x)', opticType: 'scope',
    defaultZoom: 6.0, minZoom: 1.5, maxZoom: 8.0, zoomAdjustable: true,
    fireModes: ['SEMI', 'BURST', 'AUTO'], defaultFireMode: 'SEMI',
    rpm: 520, damage: 55, headMultiplier: 2.5, magSize: 20, reserveMax: 120,
    reloadTime: 2.2, adsFov: 14.6, hipSpread: 0.025, adsSpread: 0.0003,
    recoilPitch: 0.038, recoilYaw: 0.012, drawTime: 0.42,
    hipPos: { x: 0.25, y: -0.23, z: -0.48 }, adsPos: { x: 0, y: -0.098, z: -0.28 }, muzzleZ: -0.713
  },
  p320: {
    id: 'p320', name: 'SIG P320', shortName: 'P320', ammoType: '9mm',
    opticName: 'Enclosed Red Dot', opticType: 'reddot',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 430, damage: 28, headMultiplier: 2.0, magSize: 17, reserveMax: 102,
    reloadTime: 1.45, adsFov: 62, hipSpread: 0.014, adsSpread: 0.0024,
    recoilPitch: 0.023, recoilYaw: 0.008, drawTime: 0.22,
    hipPos: { x: 0.22, y: -0.21, z: -0.38 }, adsPos: { x: 0, y: -0.0563, z: -0.32 }, muzzleZ: -0.52
  },
  scar: {
    id: 'scar', name: 'FN SCAR-H', shortName: 'SCAR', ammoType: '7.62x51mm',
    opticName: 'ACOG TA01NSN 4×32', opticType: 'scope', acog: true,
    defaultZoom: 4.0, minZoom: 4.0, maxZoom: 4.0, zoomAdjustable: false,
    fireModes: ['AUTO', 'BURST', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 625, damage: 45, headMultiplier: 2.35, magSize: 20, reserveMax: 140,
    reloadTime: 2.15, adsFov: 27.5, hipSpread: 0.018, adsSpread: 0.001,
    recoilPitch: 0.027, recoilYaw: 0.011, drawTime: 0.36,
    hipPos: { x: 0.24, y: -0.22, z: -0.45 }, adsPos: { x: 0, y: -0.1, z: -0.30 }, muzzleZ: -0.58, suppressed: true
  },
  psg1: {
    id: 'psg1', name: 'HK PSG-1', shortName: 'PSG-1', ammoType: '7.62x51mm',
    opticName: '8x Variable Scope (3-12x)', opticType: 'scope',
    defaultZoom: 8.0, minZoom: 3.0, maxZoom: 12.0, zoomAdjustable: true,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 240, damage: 85, headMultiplier: 2.6, magSize: 10, reserveMax: 60,
    reloadTime: 2.45, adsFov: 11.0, hipSpread: 0.032, adsSpread: 0.00018,
    recoilPitch: 0.048, recoilYaw: 0.01, drawTime: 0.48,
    hipPos: { x: 0.25, y: -0.23, z: -0.49 }, adsPos: { x: 0, y: -0.098, z: -0.28 }, muzzleZ: -0.782
  },
  m24: {
    id: 'm24', name: 'M24 SWS', shortName: 'M24', ammoType: '7.62x51mm',
    opticName: '8x Variable Sniper Scope (4-14x)', opticType: 'scope',
    defaultZoom: 8.0, minZoom: 4.0, maxZoom: 14.0, zoomAdjustable: true,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 58, damage: 108, headMultiplier: 2.8, magSize: 5, reserveMax: 45,
    reloadTime: 2.6, adsFov: 11.0, hipSpread: 0.036, adsSpread: 0.00012,
    recoilPitch: 0.062, recoilYaw: 0.012, drawTime: 0.48,
    hipPos: { x: 0.25, y: -0.23, z: -0.48 }, adsPos: { x: 0, y: -0.096, z: -0.28 }, muzzleZ: -0.75
  },
  cheytac: {
    id: 'cheytac', name: 'CheyTac M200', shortName: 'CheyTac', ammoType: '.408',
    opticName: '15x Long-Range Scope (5-25x)', opticType: 'scope',
    defaultZoom: 15.0, minZoom: 5.0, maxZoom: 25.0, zoomAdjustable: true,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 46, damage: 155, headMultiplier: 3.0, magSize: 7, reserveMax: 35,
    reloadTime: 2.9, adsFov: 5.8, hipSpread: 0.042, adsSpread: 0.00008,
    recoilPitch: 0.08, recoilYaw: 0.015, drawTime: 0.56,
    hipPos: { x: 0.26, y: -0.24, z: -0.5 }, adsPos: { x: 0, y: -0.102, z: -0.28 }, muzzleZ: -0.89
  },
  ump45: {
    id: 'ump45', name: 'HK UMP45', shortName: 'UMP45', ammoType: '.45ACP',
    opticName: 'Green Circle-Dot Sight', opticType: 'greencircle',
    fireModes: ['AUTO', 'BURST', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 620, damage: 31, headMultiplier: 2.0, magSize: 25, reserveMax: 175,
    reloadTime: 1.85, adsFov: 58, hipSpread: 0.014, adsSpread: 0.002,
    recoilPitch: 0.018, recoilYaw: 0.01, drawTime: 0.28,
    hipPos: { x: 0.23, y: -0.21, z: -0.42 }, adsPos: { x: 0, y: -0.09, z: -0.29 }, muzzleZ: -0.44, suppressed: true
  },
  m16: {
    id: 'm16', name: 'M16A4', shortName: 'M16', ammoType: '5.56mm',
    opticName: 'ACOG TA01NSN 4×32', opticType: 'scope', acog: true,
    defaultZoom: 4.0, minZoom: 4.0, maxZoom: 4.0, zoomAdjustable: false,
    fireModes: ['BURST', 'SEMI'], defaultFireMode: 'BURST',
    rpm: 800, damage: 33, headMultiplier: 2.3, magSize: 30, reserveMax: 180,
    reloadTime: 2.05, adsFov: 27.5, hipSpread: 0.019, adsSpread: 0.001,
    recoilPitch: 0.022, recoilYaw: 0.009, drawTime: 0.36,
    hipPos: { x: 0.24, y: -0.22, z: -0.46 }, adsPos: { x: 0, y: -0.135, z: -0.3 }, muzzleZ: -0.61
  },
  uzi: {
    id: 'uzi', name: 'IMI UZI', shortName: 'UZI', ammoType: '9mm',
    opticName: 'Iron Sight (기계식 조준기)', opticType: 'ironsight',
    fireModes: ['AUTO', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 900, damage: 22, headMultiplier: 1.9, magSize: 32, reserveMax: 224,
    reloadTime: 1.7, adsFov: 61, hipSpread: 0.016, adsSpread: 0.0032,
    recoilPitch: 0.016, recoilYaw: 0.013, drawTime: 0.24,
    hipPos: { x: 0.22, y: -0.21, z: -0.39 }, adsPos: { x: 0, y: -0.068, z: -0.30 }, muzzleZ: -0.27
  },
  glock19: {
    id: 'glock19', name: 'GLOCK 19', shortName: 'G19', ammoType: '9mm',
    opticName: 'Round Micro Red Dot', opticType: 'reddot',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 460, damage: 26, headMultiplier: 2.0, magSize: 15, reserveMax: 105,
    reloadTime: 1.35, adsFov: 62, hipSpread: 0.013, adsSpread: 0.0022,
    recoilPitch: 0.02, recoilYaw: 0.008, drawTime: 0.2,
    hipPos: { x: 0.22, y: -0.21, z: -0.38 }, adsPos: { x: 0, y: -0.056, z: -0.32 }, muzzleZ: -0.5
  },
  sks: {
    id: 'sks', name: 'SKS CARBINE', shortName: 'SKS', ammoType: '7.62x39mm',
    opticName: '4x Variable Scope (1.5-6x)', opticType: 'scope',
    defaultZoom: 4.0, minZoom: 1.5, maxZoom: 6.0, zoomAdjustable: true,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 330, damage: 52, headMultiplier: 2.45, magSize: 20, reserveMax: 120,
    reloadTime: 2.35, adsFov: 21.0, hipSpread: 0.023, adsSpread: 0.0007,
    recoilPitch: 0.036, recoilYaw: 0.011, drawTime: 0.4,
    hipPos: { x: 0.24, y: -0.22, z: -0.47 }, adsPos: { x: 0, y: -0.092, z: -0.29 }, muzzleZ: -0.77
  },
  vss: {
    id: 'vss', name: 'VSS VINTOREZ', shortName: 'VSS', ammoType: '9x39mm',
    opticName: '3x PSO Variable Scope (1-4x, 소음기)', opticType: 'scope',
    defaultZoom: 3.0, minZoom: 1.0, maxZoom: 4.0, zoomAdjustable: true,
    fireModes: ['SEMI', 'AUTO'], defaultFireMode: 'SEMI',
    rpm: 680, damage: 46, headMultiplier: 2.4, magSize: 20, reserveMax: 120,
    reloadTime: 2.1, adsFov: 27.5, hipSpread: 0.018, adsSpread: 0.0008,
    recoilPitch: 0.024, recoilYaw: 0.009, drawTime: 0.36,
    hipPos: { x: 0.24, y: -0.22, z: -0.46 }, adsPos: { x: 0, y: -0.094, z: -0.29 }, muzzleZ: -0.713
  },
  akm: {
    id: 'akm', name: 'AKM 7.62', shortName: 'AKM', ammoType: '7.62x39mm',
    opticName: 'Iron Sight (기계식 조준기)', opticType: 'ironsight',
    fireModes: ['AUTO', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 600, damage: 38, headMultiplier: 2.25, magSize: 30, reserveMax: 180,
    reloadTime: 2.25, adsFov: 58, hipSpread: 0.02, adsSpread: 0.0024,
    recoilPitch: 0.029, recoilYaw: 0.014, drawTime: 0.36,
    hipPos: { x: 0.24, y: -0.22, z: -0.45 }, adsPos: { x: 0, y: -0.068, z: -0.30 }, muzzleZ: -0.66
  },
  mpx: {
    id: 'mpx', name: 'SIG MPX', shortName: 'MPX', ammoType: '9mm',
    opticName: 'RMR 리플렉스 도트사이트', opticType: 'reddot',
    fireModes: ['AUTO', 'BURST', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 850, damage: 25, headMultiplier: 2.05, magSize: 30, reserveMax: 210,
    reloadTime: 1.75, adsFov: 40.0, hipSpread: 0.013, adsSpread: 0.0014,
    recoilPitch: 0.015, recoilYaw: 0.008, drawTime: 0.26,
    hipPos: { x: 0.23, y: -0.21, z: -0.41 }, adsPos: { x: 0, y: -0.092, z: -0.29 }, muzzleZ: -0.37
  },
  m249: {
    id: 'm249', name: 'M249 SAW', shortName: 'M249', ammoType: '5.56mm',
    opticName: 'Iron Sight (기계식 조준기)', opticType: 'ironsight',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 800, damage: 32, headMultiplier: 2.1, magSize: 100, reserveMax: 300,
    reloadTime: 3.1, adsFov: 58, hipSpread: 0.026, adsSpread: 0.0036,
    recoilPitch: 0.021, recoilYaw: 0.015, drawTime: 0.52,
    hipPos: { x: 0.25, y: -0.24, z: -0.48 }, adsPos: { x: 0, y: -0.072, z: -0.32 }, muzzleZ: -0.78
  },
  // ---------- 신규 총기 ----------
  hk416: {
    id: 'hk416', name: 'HK416 A5', shortName: 'HK416', ammoType: '5.56mm',
    opticName: '1x Holographic Red Dot', opticType: 'reddot',
    fireModes: ['AUTO', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 850, damage: 31, headMultiplier: 2.2, magSize: 30, reserveMax: 180,
    reloadTime: 2.0, adsFov: 55, hipSpread: 0.016, adsSpread: 0.0017,
    recoilPitch: 0.019, recoilYaw: 0.0095, drawTime: 0.34,
    hipPos: { x: 0.24, y: -0.22, z: -0.44 }, adsPos: { x: 0, y: -0.092, z: -0.30 }, muzzleZ: -0.52
  },
  mk14: {
    id: 'mk14', name: 'Mk 14 EBR', shortName: 'Mk14', ammoType: '7.62x51mm',
    opticName: '4x Variable Scope (2-9x)', opticType: 'scope',
    defaultZoom: 4.0, minZoom: 2.0, maxZoom: 9.0, zoomAdjustable: true,
    fireModes: ['SEMI', 'AUTO'], defaultFireMode: 'SEMI',
    rpm: 600, damage: 58, headMultiplier: 2.45, magSize: 20, reserveMax: 120,
    reloadTime: 2.4, adsFov: 21, hipSpread: 0.022, adsSpread: 0.0006,
    recoilPitch: 0.04, recoilYaw: 0.013, drawTime: 0.44,
    hipPos: { x: 0.25, y: -0.23, z: -0.48 }, adsPos: { x: 0, y: -0.098, z: -0.28 }, muzzleZ: -0.701
  },
  m82: {
    id: 'm82', name: 'Barrett M82A1', shortName: 'M82', ammoType: '.50BMG',
    opticName: '10x Anti-Materiel Scope (6-20x)', opticType: 'scope',
    defaultZoom: 10.0, minZoom: 6.0, maxZoom: 20.0, zoomAdjustable: true,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 105, damage: 190, headMultiplier: 2.6, magSize: 10, reserveMax: 30,
    reloadTime: 3.4, adsFov: 7.5, hipSpread: 0.05, adsSpread: 0.0001,
    recoilPitch: 0.1, recoilYaw: 0.02, drawTime: 0.7,
    hipPos: { x: 0.27, y: -0.25, z: -0.52 }, adsPos: { x: 0, y: -0.104, z: -0.28 }, muzzleZ: -0.93
  },
  benelli: {
    id: 'benelli', name: 'Benelli M4 Super 90', shortName: 'M4 SG', ammoType: '12ga',
    opticName: 'Ghost Ring Iron Sight', opticType: 'ironsight',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 260, damage: 17, pellets: 9, headMultiplier: 1.6, magSize: 7, reserveMax: 42,
    reloadTime: 2.8, adsFov: 60, hipSpread: 0.05, adsSpread: 0.032,
    recoilPitch: 0.065, recoilYaw: 0.02, drawTime: 0.45,
    hipPos: { x: 0.24, y: -0.22, z: -0.46 }, adsPos: { x: 0, y: -0.068, z: -0.31 }, muzzleZ: -0.8
  },
  mp5: {
    id: 'mp5', name: 'HK MP5A3', shortName: 'MP5', ammoType: '9mm',
    opticName: 'Diopter Iron Sight', opticType: 'ironsight',
    fireModes: ['AUTO', 'BURST', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 800, damage: 24, headMultiplier: 2.0, magSize: 30, reserveMax: 210,
    reloadTime: 1.9, adsFov: 60, hipSpread: 0.014, adsSpread: 0.0022,
    recoilPitch: 0.014, recoilYaw: 0.008, drawTime: 0.28,
    hipPos: { x: 0.23, y: -0.21, z: -0.41 }, adsPos: { x: 0, y: -0.068, z: -0.30 }, muzzleZ: -0.34
  },
  vector: {
    id: 'vector', name: 'KRISS Vector', shortName: 'Vector', ammoType: '.45ACP',
    opticName: 'Compact Red Dot', opticType: 'reddot',
    fireModes: ['AUTO', 'BURST', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 1100, damage: 27, headMultiplier: 2.0, magSize: 25, reserveMax: 175,
    reloadTime: 1.9, adsFov: 58, hipSpread: 0.015, adsSpread: 0.002,
    recoilPitch: 0.012, recoilYaw: 0.009, drawTime: 0.26,
    hipPos: { x: 0.23, y: -0.21, z: -0.41 }, adsPos: { x: 0, y: -0.092, z: -0.29 }, muzzleZ: -0.42, suppressed: true
  },
  deagle: {
    id: 'deagle', name: 'Desert Eagle .50', shortName: 'DEagle', ammoType: '.50AE',
    opticName: 'Iron Sight (기계식 조준기)', opticType: 'ironsight',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 200, damage: 62, headMultiplier: 2.2, magSize: 7, reserveMax: 42,
    reloadTime: 1.9, adsFov: 60, hipSpread: 0.02, adsSpread: 0.003,
    recoilPitch: 0.06, recoilYaw: 0.015, drawTime: 0.3,
    hipPos: { x: 0.22, y: -0.22, z: -0.4 }, adsPos: { x: 0, y: -0.05, z: -0.34 }, muzzleZ: -0.58
  },
  m1911: {
    id: 'm1911', name: 'Colt M1911A1', shortName: 'M1911', ammoType: '.45ACP',
    opticName: 'Iron Sight (기계식 조준기)', opticType: 'ironsight',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 400, damage: 34, headMultiplier: 2.0, magSize: 8, reserveMax: 64,
    reloadTime: 1.5, adsFov: 62, hipSpread: 0.015, adsSpread: 0.0026,
    recoilPitch: 0.028, recoilYaw: 0.009, drawTime: 0.22,
    hipPos: { x: 0.22, y: -0.21, z: -0.38 }, adsPos: { x: 0, y: -0.0334, z: -0.32 }, muzzleZ: -0.52
  },
  // ---------- 기관총 (보급 · 사격장) ----------
  rpk: {
    id: 'rpk', name: 'RPK 경기관총', shortName: 'RPK', ammoType: '7.62x39mm',
    opticName: 'Iron Sight (기계식 조준기) · 75발 드럼', opticType: 'ironsight',
    fireModes: ['AUTO', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 600, damage: 39, headMultiplier: 2.25, magSize: 75, reserveMax: 225,
    reloadTime: 3.3, adsFov: 57, hipSpread: 0.024, adsSpread: 0.0026,
    recoilPitch: 0.025, recoilYaw: 0.015, drawTime: 0.5, moveMul: 0.9,
    hipPos: { x: 0.24, y: -0.23, z: -0.47 }, adsPos: { x: 0, y: -0.068, z: -0.31 }, muzzleZ: -0.88
  },
  pkm: {
    id: 'pkm', name: 'PKM 다목적기관총', shortName: 'PKM', ammoType: '7.62x54R',
    opticName: 'Iron Sight · 100발 탄통', opticType: 'ironsight',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 650, damage: 47, headMultiplier: 2.3, magSize: 100, reserveMax: 300,
    reloadTime: 4.4, adsFov: 56, hipSpread: 0.032, adsSpread: 0.0032,
    recoilPitch: 0.029, recoilYaw: 0.02, drawTime: 0.68, moveMul: 0.8,
    hipPos: { x: 0.25, y: -0.25, z: -0.5 }, adsPos: { x: 0, y: -0.068, z: -0.33 }, muzzleZ: -0.95
  },
  m240: {
    id: 'm240', name: 'M240B 다목적기관총', shortName: 'M240B', ammoType: '7.62x51mm',
    opticName: '1x Holographic Sight · 100발 벨트', opticType: 'reddot',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 700, damage: 46, headMultiplier: 2.3, magSize: 100, reserveMax: 300,
    reloadTime: 4.7, adsFov: 55, hipSpread: 0.034, adsSpread: 0.003,
    recoilPitch: 0.03, recoilYaw: 0.019, drawTime: 0.72, moveMul: 0.77,
    hipPos: { x: 0.25, y: -0.25, z: -0.5 }, adsPos: { x: 0, y: -0.092, z: -0.32 }, muzzleZ: -0.87
  },
  m60: {
    id: 'm60', name: 'M60E4 기관총', shortName: 'M60', ammoType: '7.62x51mm',
    opticName: '2x Variable Scope (1-4x) · 100발 벨트', opticType: 'scope',
    defaultZoom: 2.0, minZoom: 1.0, maxZoom: 4.0, zoomAdjustable: true,
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 600, damage: 45, headMultiplier: 2.3, magSize: 100, reserveMax: 300,
    reloadTime: 4.6, adsFov: 40, hipSpread: 0.033, adsSpread: 0.0026,
    recoilPitch: 0.028, recoilYaw: 0.018, drawTime: 0.7, moveMul: 0.79,
    hipPos: { x: 0.25, y: -0.25, z: -0.5 }, adsPos: { x: 0, y: -0.096, z: -0.3 }, muzzleZ: -0.9
  },
  mg3: {
    id: 'mg3', name: 'MG3 기관총', shortName: 'MG3', ammoType: '7.62x51mm',
    opticName: 'Iron Sight · 1200RPM · 100발 벨트', opticType: 'ironsight',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 1150, damage: 42, headMultiplier: 2.25, magSize: 100, reserveMax: 300,
    reloadTime: 4.5, adsFov: 56, hipSpread: 0.036, adsSpread: 0.0036,
    recoilPitch: 0.022, recoilYaw: 0.021, drawTime: 0.72, moveMul: 0.77,
    hipPos: { x: 0.25, y: -0.25, z: -0.5 }, adsPos: { x: 0, y: -0.088, z: -0.33 }, muzzleZ: -0.862
  },
  m134: {
    id: 'm134', name: 'M134 MINIGUN', shortName: 'M134', ammoType: '7.62x51mm',
    opticName: '6연장 회전식 · 3000RPM (회전 예열 필요)', opticType: 'none',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 3000, damage: 34, headMultiplier: 2.0, magSize: 500, reserveMax: 1000,
    reloadTime: 6.2, adsFov: 68, hipSpread: 0.014, adsSpread: 0.006, heatMul: 0.35,
    recoilPitch: 0.0035, recoilYaw: 0.005, drawTime: 1.15, moveMul: 0.55, spinUp: 0.6,
    hipPos: { x: 0.2, y: -0.34, z: -0.42 }, adsPos: { x: 0.1, y: -0.27, z: -0.4 }, muzzleZ: -0.92
  },
  // ---------- 2차 세계대전 (노르망디 상륙작전 전용 · 사격장에서도 사용 가능) ----------
  garand: {
    id: 'garand', name: 'M1 GARAND', shortName: 'M1 개런드', ammoType: '.30-06', ww2: true,
    opticName: 'Iron Sight (기계식) · 8발 클립', opticType: 'ironsight',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 300, damage: 66, headMultiplier: 2.5, magSize: 8, reserveMax: 240,
    reloadTime: 2.1, adsFov: 52, hipSpread: 0.011, adsSpread: 0.00012, heatMul: 0.25,
    recoilPitch: 0.034, recoilYaw: 0.007, drawTime: 0.42,
    hipPos: { x: 0.25, y: -0.23, z: -0.47 }, adsPos: { x: 0, y: -0.0456, z: -0.3 }, muzzleZ: -0.72
  },
  m1carbine: {
    id: 'm1carbine', name: 'M1 CARBINE', shortName: 'M1 카빈', ammoType: '.30Carbine', ww2: true,
    opticName: 'Iron Sight (기계식) · 15발 탄창', opticType: 'ironsight',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 450, damage: 34, headMultiplier: 2.2, magSize: 15, reserveMax: 300,
    reloadTime: 1.8, adsFov: 54, hipSpread: 0.013, adsSpread: 0.0007,
    recoilPitch: 0.026, recoilYaw: 0.009, drawTime: 0.34,
    hipPos: { x: 0.24, y: -0.22, z: -0.45 }, adsPos: { x: 0, y: -0.042, z: -0.3 }, muzzleZ: -0.46
  },
  thompson: {
    id: 'thompson', name: 'THOMPSON M1A1', shortName: '톰슨', ammoType: '.45ACP', ww2: true,
    opticName: 'Iron Sight (기계식) · 30발 탄창', opticType: 'ironsight',
    fireModes: ['AUTO', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 700, damage: 30, headMultiplier: 2.0, magSize: 30, reserveMax: 390,
    reloadTime: 2.2, adsFov: 58, hipSpread: 0.02, adsSpread: 0.003,
    recoilPitch: 0.022, recoilYaw: 0.012, drawTime: 0.36,
    hipPos: { x: 0.23, y: -0.22, z: -0.42 }, adsPos: { x: 0, y: -0.0382, z: -0.3 }, muzzleZ: -0.4
  },
  bar: {
    id: 'bar', name: 'BAR M1918A2', shortName: 'BAR', ammoType: '.30-06', ww2: true,
    opticName: 'Iron Sight · 40발 탄창 · 양각대', opticType: 'ironsight',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 550, damage: 52, headMultiplier: 2.3, magSize: 40, reserveMax: 400,
    reloadTime: 2.8, adsFov: 54, hipSpread: 0.03, adsSpread: 0.0028,
    recoilPitch: 0.032, recoilYaw: 0.018, drawTime: 0.6, moveMul: 0.86,
    hipPos: { x: 0.25, y: -0.24, z: -0.5 }, adsPos: { x: 0, y: -0.046, z: -0.31 }, muzzleZ: -0.82
  },
  m1903: {
    id: 'm1903', name: 'M1903A4 SPRINGFIELD', shortName: 'M1903A4', ammoType: '.30-06', ww2: true,
    opticName: '2.5x Weaver M73B1 Scope', opticType: 'scope',
    defaultZoom: 2.5, minZoom: 2.5, maxZoom: 2.5, zoomAdjustable: false,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 52, damage: 100, headMultiplier: 2.8, magSize: 5, reserveMax: 100,
    reloadTime: 2.5, adsFov: 26, hipSpread: 0.034, adsSpread: 0.0003,
    recoilPitch: 0.06, recoilYaw: 0.012, drawTime: 0.46,
    hipPos: { x: 0.25, y: -0.23, z: -0.48 }, adsPos: { x: 0, y: -0.074, z: -0.28 }, muzzleZ: -0.706
  },
  kar98k: {
    id: 'kar98k', name: 'KARABINER 98k', shortName: 'Kar98k', ammoType: '7.92x57mm', ww2: true,
    opticName: '2.5x Scope (M1903과 동일)', opticType: 'scope',
    defaultZoom: 2.5, minZoom: 2.5, maxZoom: 2.5, zoomAdjustable: false,
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 55, damage: 96, headMultiplier: 2.8, magSize: 5, reserveMax: 100,
    reloadTime: 2.4, adsFov: 26, hipSpread: 0.032, adsSpread: 0.0006,
    recoilPitch: 0.06, recoilYaw: 0.012, drawTime: 0.44,
    hipPos: { x: 0.25, y: -0.23, z: -0.48 }, adsPos: { x: 0, y: -0.074, z: -0.28 }, muzzleZ: -0.716
  },
  mp40: {
    id: 'mp40', name: 'MP40', shortName: 'MP40', ammoType: '9mm', ww2: true,
    opticName: 'Iron Sight (기계식) · 32발 탄창', opticType: 'ironsight',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 520, damage: 27, headMultiplier: 2.0, magSize: 32, reserveMax: 384,
    reloadTime: 2.1, adsFov: 58, hipSpread: 0.018, adsSpread: 0.0028,
    recoilPitch: 0.018, recoilYaw: 0.01, drawTime: 0.32,
    hipPos: { x: 0.23, y: -0.22, z: -0.42 }, adsPos: { x: 0, y: -0.038, z: -0.3 }, muzzleZ: -0.362
  },
  stg44: {
    id: 'stg44', name: 'StG 44', shortName: 'StG44', ammoType: '7.92x33mm', ww2: true,
    opticName: 'Iron Sight (기계식) · 30발 탄창', opticType: 'ironsight',
    fireModes: ['AUTO', 'SEMI'], defaultFireMode: 'AUTO',
    rpm: 560, damage: 36, headMultiplier: 2.2, magSize: 30, reserveMax: 390,
    reloadTime: 2.3, adsFov: 56, hipSpread: 0.02, adsSpread: 0.002,
    recoilPitch: 0.026, recoilYaw: 0.014, drawTime: 0.38,
    hipPos: { x: 0.24, y: -0.22, z: -0.46 }, adsPos: { x: 0, y: -0.084, z: -0.3 }, muzzleZ: -0.483
  },
  mg42: {
    id: 'mg42', name: 'MG42 기관총', shortName: 'MG42', ammoType: '7.92x57mm', ww2: true,
    opticName: 'Iron Sight · 1200RPM · 50발 벨트', opticType: 'ironsight',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 1200, damage: 44, headMultiplier: 2.25, magSize: 50, reserveMax: 500,
    reloadTime: 4.2, adsFov: 56, hipSpread: 0.036, adsSpread: 0.0036,
    recoilPitch: 0.022, recoilYaw: 0.021, drawTime: 0.72, moveMul: 0.78,
    hipPos: { x: 0.25, y: -0.25, z: -0.5 }, adsPos: { x: 0, y: -0.088, z: -0.33 }, muzzleZ: -0.862
  },
  luger: {
    id: 'luger', name: 'Luger P08', shortName: 'P08 루거', ammoType: '9mm', ww2: true,
    opticName: 'Iron Sight (기계식 조준기)', opticType: 'ironsight',
    fireModes: ['SEMI'], defaultFireMode: 'SEMI',
    rpm: 420, damage: 31, headMultiplier: 2.0, magSize: 8, reserveMax: 64,
    reloadTime: 1.5, adsFov: 62, hipSpread: 0.015, adsSpread: 0.0026,
    recoilPitch: 0.024, recoilYaw: 0.008, drawTime: 0.22,
    hipPos: { x: 0.22, y: -0.21, z: -0.38 }, adsPos: { x: 0, y: -0.0404, z: -0.32 }, muzzleZ: -0.52
  },
  // M2-2 화염방사기 (노르망디 화염방사병 전용). 탄창 = 연료 100 (연속 분사 약 10초)
  m2flame: {
    id: 'm2flame', name: 'M2-2 FLAMETHROWER', shortName: 'M2-2 화염방사기', ammoType: 'fuel', ww2: true, flame: true,
    opticName: '네이팜 연료 · 사거리 약 20m · 불붙은 적은 계속 피해', opticType: 'none',
    fireModes: ['AUTO'], defaultFireMode: 'AUTO',
    rpm: 600, damage: 9, headMultiplier: 1, magSize: 100, reserveMax: 300,
    reloadTime: 3.4, adsFov: 68, hipSpread: 0, adsSpread: 0,
    recoilPitch: 0, recoilYaw: 0, drawTime: 0.7, moveMul: 0.82,
    hipPos: { x: 0.2, y: -0.25, z: -0.42 }, adsPos: { x: 0.12, y: -0.2, z: -0.4 }, muzzleZ: -0.98
  }
};

// 2차 세계대전 총기 · 탄약 (노르망디 상륙작전에서는 이것만 사용)
window.UrbanFPS.WW2_WEAPON_IDS = ['garand', 'm1carbine', 'thompson', 'bar', 'm1903', 'kar98k', 'mp40', 'stg44', 'mg42', 'm1911', 'luger'];
window.UrbanFPS.WW2_AMMO_TYPES = ['.30-06', '.30Carbine', '.45ACP', '9mm', '7.92x57mm', '7.92x33mm'];

// 총기 분류 (HUD · 바닥 라벨 · 총기 측면 컬러 밴드로 구별)
window.UrbanFPS.WEAPON_CATEGORIES = {
  AR: { label: '돌격소총', short: 'AR', css: '#60a5fa', hex: 0x60a5fa },
  BR: { label: '전투소총', short: 'BR', css: '#fbbf24', hex: 0xfbbf24 },
  DMR: { label: '지정사수', short: 'DMR', css: '#c084fc', hex: 0xc084fc },
  SR: { label: '저격소총', short: 'SR', css: '#f87171', hex: 0xf87171 },
  SMG: { label: '기관단총', short: 'SMG', css: '#34d399', hex: 0x34d399 },
  LMG: { label: '경기관총', short: 'LMG', css: '#fb923c', hex: 0xfb923c },
  SG: { label: '산탄총', short: 'SG', css: '#f472b6', hex: 0xf472b6 },
  GPMG: { label: '다목적기관총', short: 'GPMG', css: '#a3e635', hex: 0xa3e635 },
  MINIGUN: { label: '미니건', short: 'MINI', css: '#f43f5e', hex: 0xf43f5e },
  PISTOL: { label: '권총', short: 'HG', css: '#e5e7eb', hex: 0xe5e7eb },
  FT: { label: '화염방사기', short: 'FT', css: '#f97316', hex: 0xf97316 }
};

(function assignCategories() {
  const CAT = {
    m4a1: 'AR', m16: 'AR', akm: 'AR', hk416: 'AR',
    scar: 'BR',
    ar15: 'DMR', psg1: 'DMR', sks: 'DMR', vss: 'DMR', mk14: 'DMR',
    m24: 'SR', cheytac: 'SR', m82: 'SR',
    ump45: 'SMG', uzi: 'SMG', mpx: 'SMG', mp5: 'SMG', vector: 'SMG',
    m249: 'LMG', rpk: 'LMG',
    pkm: 'GPMG', m240: 'GPMG', m60: 'GPMG', mg3: 'GPMG',
    m134: 'MINIGUN',
    benelli: 'SG',
    p320: 'PISTOL', glock19: 'PISTOL', deagle: 'PISTOL', m1911: 'PISTOL',
    garand: 'BR', m1carbine: 'AR', thompson: 'SMG', bar: 'LMG', m1903: 'SR',
    kar98k: 'SR', mp40: 'SMG', stg44: 'AR', mg42: 'GPMG', luger: 'PISTOL', m2flame: 'FT'
  };
  for (const id of Object.keys(CAT)) window.UrbanFPS.WEAPON_CATALOG[id].category = CAT[id];
  // 모든 총기 반동을 기존의 2/3로 조정
  for (const w of Object.values(window.UrbanFPS.WEAPON_CATALOG)) {
    w.recoilPitch *= 2 / 3;
    w.recoilYaw *= 2 / 3;
  }
  // 유효 사거리(range, m)와 사거리 밖 최소 피해 배율(minDmg) · 원거리 탄 퍼짐(longSpread)
  //  - 유효 사거리까지는 100% 피해, 그 뒤로 서서히 줄어 minDmg 까지
  //  - 저격총이 아닌 총은 멀리 쏠수록 탄이 퍼짐 (longSpread: 100m 당 추가 퍼짐)
  const RANGE = {
    PISTOL: { range: 22, minDmg: 0.4, longSpread: 0.012 },
    SMG: { range: 35, minDmg: 0.45, longSpread: 0.01 },
    SG: { range: 15, minDmg: 0.15, longSpread: 0.012 },
    AR: { range: 85, minDmg: 0.6, longSpread: 0.0045 },
    BR: { range: 110, minDmg: 0.65, longSpread: 0.0035 },
    LMG: { range: 100, minDmg: 0.6, longSpread: 0.005 },
    GPMG: { range: 130, minDmg: 0.65, longSpread: 0.0045 },
    MINIGUN: { range: 95, minDmg: 0.6, longSpread: 0.0035 },
    DMR: { range: 180, minDmg: 0.75, longSpread: 0.0012 },
    SR: { range: 450, minDmg: 0.9, longSpread: 0 },
    FT: { range: 20, minDmg: 0, longSpread: 0 }
  };
  const PER = { kar98k: { range: 260, minDmg: 0.85 }, m1carbine: { range: 75, longSpread: 0.0025 }, garand: { range: 230, longSpread: 0.0005 }, stg44: { range: 80 }, vss: { range: 90 }, sks: { range: 140 }, mpx: { range: 40 }, vector: { range: 30 }, deagle: { range: 35, minDmg: 0.5 }, akm: { range: 75 }, m82: { range: 600 }, cheytac: { range: 650 } };
  for (const w of Object.values(window.UrbanFPS.WEAPON_CATALOG)) {
    Object.assign(w, RANGE[w.category] || RANGE.AR, PER[w.id] || {});
    // 권총은 더 약하게
    if (w.category === 'PISTOL') {
      w.damage = Math.round(w.damage * 0.7);
      // 권총 정확도 향상: 기본 퍼짐 · 원거리 퍼짐 · 연사 퍼짐 증가를 줄임
      w.hipSpread *= 0.6;
      w.adsSpread *= 0.45;
      w.longSpread *= 0.5;
      w.heatMul = 0.5;
    }
  }
  // 볼트액션: 한 발 쏠 때마다 노리쇠 조작(boltTime 초, 손잡이 후퇴 boltThrow) · 그때 탄피 배출
  //  singleLoad: 노리쇠를 열고 한 발씩 밀어 넣는 장전 (perRound 초/발)
  const BOLT = {
    m24: { boltTime: 0.95, boltThrow: 0.075 },
    cheytac: { boltTime: 1.1, boltThrow: 0.09 },
    m1903: { boltTime: 0.85, boltThrow: 0.07, singleLoad: true, perRound: 0.52, boltUnscope: true },
    kar98k: { boltTime: 0.8, boltThrow: 0.07, singleLoad: true, perRound: 0.5, boltUnscope: true }
  };
  for (const id of Object.keys(BOLT)) Object.assign(window.UrbanFPS.WEAPON_CATALOG[id], { boltAction: true }, BOLT[id]);
})();

// 배율 표기: 고정배율은 "4x 고정", 가변은 "1-4x"
window.UrbanFPS.zoomLabel = function zoomLabel(w) {
  return w.zoomAdjustable === false ? `${w.maxZoom}x 고정` : `${w.minZoom}-${w.maxZoom}x`;
};

// 거리 d 에서의 피해 배율
window.UrbanFPS.damageFalloff = function damageFalloff(w, d) {
  const r = w.range || 100;
  if (d <= r) return 1;
  const min = w.minDmg == null ? 0.6 : w.minDmg;
  return Math.max(min, 1 - ((d - r) / (r * 1.5)) * (1 - min));
};

// 각 총기별 고유 외형 정의 (색상 · 총열 · 개머리판 · 탄창 · 부착물)
const LONG_GUN_LOOKS = {
  m4a1: { rec: 'black', recLen: 0.27, hg: 'quad', hgLen: 0.2, hgMat: 'black', barrel: 0.2, muzzle: 'birdcage', stock: 'collapsible', stockMat: 'black', mag: 'stanag', frontPost: true },
  ar15: { rec: 'gray', recLen: 0.28, hg: 'mlok', hgLen: 0.34, hgMat: 'gray', barrel: 0.24, barrelMat: 'steel', muzzle: 'brake', stock: 'precision', stockMat: 'black', mag: 'stanag20' },
  m16: { rec: 'black', recLen: 0.28, hg: 'round', hgLen: 0.3, hgMat: 'black', barrel: 0.3, muzzle: 'birdcage', stock: 'fixed', stockMat: 'black', mag: 'stanag', frontPost: true },
  scar: { rec: 'tan', recLen: 0.31, recH: 0.092, hg: 'quad', hgLen: 0.24, hgMat: 'tan', barrel: 0.2, muzzle: 'brake', stock: 'scar', stockMat: 'tan', mag: 'scar' },
  psg1: { rec: 'black', recLen: 0.36, hg: 'tube', hgLen: 0.3, hgMat: 'black', barrel: 0.42, muzzle: 'crown', stock: 'thumbhole', stockMat: 'black', mag: 'short', cheek: true },
  m24: { rec: 'olive', recLen: 0.32, hg: 'sniperStock', hgLen: 0.42, hgMat: 'olive', barrel: 0.48, barrelMat: 'steel', muzzle: 'crown', stock: 'sniper', stockMat: 'olive', mag: 'floor', bolt: true, bipod: true },
  cheytac: { rec: 'sand', recLen: 0.36, recH: 0.09, hg: 'tube', hgLen: 0.44, hgMat: 'dark', barrel: 0.6, barrelR: 0.017, muzzle: 'bigbrake', stock: 'skeleton', stockMat: 'sand', mag: 'short', bolt: true, bipod: true },
  sks: { rec: 'black', recLen: 0.3, hg: 'wood', hgLen: 0.3, hgMat: 'woodLight', barrel: 0.34, muzzle: 'crown', stock: 'woodFull', stockMat: 'woodLight', mag: 'fixedBox', bayonet: true, gasTube: true, noGrip: true },
  vss: { rec: 'black', recLen: 0.26, hg: 'wood', hgLen: 0.16, hgMat: 'wood', barrel: 0, muzzle: 'suppressor', stock: 'skeletonWood', stockMat: 'wood', mag: 'vss' },
  akm: { rec: 'black', recLen: 0.3, hg: 'wood', hgLen: 0.22, hgMat: 'woodRed', barrel: 0.26, muzzle: 'akbrake', stock: 'woodFull', stockMat: 'woodRed', mag: 'ak', frontPost: true, gasTube: true },
  ump45: { rec: 'black', recLen: 0.32, recH: 0.1, hg: 'none', hgLen: 0, barrel: 0.08, muzzle: 'crown', stock: 'folding', stockMat: 'black', mag: 'ump' },
  mpx: { rec: 'gunmetal', recLen: 0.25, hg: 'mlok', hgLen: 0.16, hgMat: 'gunmetal', barrel: 0.08, muzzle: 'birdcage', stock: 'folding', stockMat: 'gunmetal', mag: 'smg' },
  m249: { rec: 'black', recLen: 0.36, recH: 0.1, hg: 'heat', hgLen: 0.2, hgMat: 'black', barrel: 0.34, muzzle: 'birdcage', stock: 'fixed', stockMat: 'olive', mag: 'box', carryHandle: 'side', bipod: true, feedCover: true },
  hk416: { rec: 'tan', recLen: 0.27, hg: 'quad', hgLen: 0.25, hgMat: 'tan', barrel: 0.17, muzzle: 'brake', stock: 'collapsible', stockMat: 'tan', mag: 'stanag', forwardAssist: true },
  mk14: { rec: 'dark', recLen: 0.3, hg: 'quad', hgLen: 0.3, hgMat: 'black', barrel: 0.34, barrelMat: 'steel', muzzle: 'brake', stock: 'precision', stockMat: 'tan', mag: 'scar', cheek: true },
  m82: { rec: 'dark', recLen: 0.44, recH: 0.11, hg: 'm82', hgLen: 0.4, hgMat: 'dark', barrel: 0.46, barrelR: 0.02, muzzle: 'm82brake', stock: 'fixed', stockMat: 'dark', mag: 'big', bipod: true },
  benelli: { rec: 'black', recLen: 0.3, hg: 'pump', hgLen: 0.22, hgMat: 'black', barrel: 0.42, barrelR: 0.013, muzzle: 'crown', stock: 'fixed', stockMat: 'black', mag: 'shell', tubeMag: true, ghostRing: true },
  mp5: { rec: 'black', recLen: 0.3, recH: 0.08, hg: 'slim', hgLen: 0.16, hgMat: 'black', barrel: 0.06, muzzle: 'mp5', stock: 'collapsible', stockMat: 'black', mag: 'curved9', hkHood: true },
  vector: { rec: 'black', recLen: 0.32, recH: 0.12, hg: 'none', hgLen: 0, barrel: 0.12, muzzle: 'crown', stock: 'folding', stockMat: 'black', mag: 'smg', vectorBody: true },
  // 기관총
  rpk: { rec: 'black', recLen: 0.31, hg: 'wood', hgLen: 0.24, hgMat: 'woodRed', barrel: 0.42, muzzle: 'akbrake', stock: 'woodFull', stockMat: 'woodRed', mag: 'drum', frontPost: true, gasTube: true, bipod: true },
  pkm: { rec: 'dark', recLen: 0.36, recH: 0.098, hg: 'tube', hgLen: 0.12, hgMat: 'dark', barrel: 0.44, barrelR: 0.013, fluted: true, muzzle: 'akbrake', stock: 'skeletonWood', stockMat: 'woodRed', mag: 'pkbox', feedCover: true, bipod: true, carryHandle: 'side', gasTube: true, frontPost: true },
  m240: { rec: 'black', recLen: 0.42, recH: 0.106, hg: 'heat', hgLen: 0.24, hgMat: 'black', barrel: 0.4, barrelR: 0.014, muzzle: 'birdcage', stock: 'fixed', stockMat: 'black', mag: 'beltbox', feedCover: true, bipod: true, carryHandle: 'side' },
  m60: { rec: 'dark', recLen: 0.38, recH: 0.1, hg: 'round', hgLen: 0.26, hgMat: 'black', barrel: 0.36, barrelR: 0.014, muzzle: 'birdcage', stock: 'fixed', stockMat: 'black', mag: 'beltbox', feedCover: true, bipod: true, carryHandle: 'side' },
  mg3: { rec: 'black', recLen: 0.4, recH: 0.1, hg: 'mg3', hgLen: 0.42, hgMat: 'black', barrel: 0.05, muzzle: 'mg3', stock: 'fixed', stockMat: 'black', mag: 'drumLeft', feedCover: true, bipod: true }
};

// M134 미니건: 6연장 회전 총열 + 모터 하우징 + 스페이드 그립
function buildMinigun(group, mats) {
  const add = (geo, mat, x, y, z, parent = group) => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(x, y, z);
    parent.add(me);
    return me;
  };
  const zCyl = (r1, r2, len, seg = 12) => new THREE.CylinderGeometry(r1, r2, len, seg).rotateX(Math.PI / 2);
  add(new THREE.BoxGeometry(0.13, 0.13, 0.26), mats.dark, 0, 0, 0.08);           // 리시버/모터 하우징
  add(zCyl(0.05, 0.05, 0.12, 14), mats.matte, 0, 0, -0.1);                         // 로터 하우징
  add(zCyl(0.035, 0.035, 0.14, 12), mats.olive, -0.08, 0.02, 0.1);                 // 전기 모터
  add(new THREE.BoxGeometry(0.03, 0.04, 0.2), mats.black, 0, 0.09, -0.05);          // 상단 운반 손잡이
  add(new THREE.BoxGeometry(0.03, 0.05, 0.03), mats.black, 0, 0.07, -0.13);
  add(new THREE.BoxGeometry(0.03, 0.05, 0.03), mats.black, 0, 0.07, 0.03);

  // 회전 총열 묶음 (발사 시 회전)
  const spinner = new THREE.Group();
  spinner.position.set(0, 0, -0.16);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(zCyl(0.0105, 0.0105, 0.7, 16), mats.steel, Math.cos(a) * 0.034, Math.sin(a) * 0.034, -0.35, spinner);
  }
  add(zCyl(0.05, 0.05, 0.03, 28), mats.dark, 0, 0, -0.18, spinner);
  add(zCyl(0.048, 0.048, 0.03, 28), mats.dark, 0, 0, -0.62, spinner);
  add(zCyl(0.012, 0.012, 0.7, 8), mats.dark, 0, 0, -0.35, spinner);
  // 회전하는 묶음은 두께(x) 압축을 받으면 원이 타원으로 찌그러지며 돌아감 →
  //  회전하지 않는 바깥 그룹에서 압축을 되돌려(optic 표시) 안쪽은 균일한 비율로 회전
  const spinHolder = new THREE.Group();
  spinHolder.userData.optic = true;
  spinHolder.add(spinner);
  group.add(spinHolder);

  // 스페이드 그립 + 방아쇠
  for (const sx of [-0.085, 0.085]) {
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), mats.black, sx, -0.02, 0.25);
    add(new THREE.BoxGeometry(0.06, 0.016, 0.02), mats.matte, sx * 0.6, 0.04, 0.25);
    add(new THREE.BoxGeometry(0.06, 0.016, 0.02), mats.matte, sx * 0.6, -0.08, 0.25);
  }
  add(new THREE.BoxGeometry(0.02, 0.02, 0.06), mats.steel, 0.085, 0.05, 0.22);
  // 급탄 슈트 (왼쪽에서 아래로)
  for (let i = 0; i < 5; i++) {
    const seg = add(new THREE.BoxGeometry(0.07, 0.03, 0.08), mats.olive, -0.09 - i * 0.03, -0.04 - i * 0.05, 0.06 + i * 0.02);
    seg.rotation.z = 0.5 + i * 0.12;
  }
  return { spinner, muzzleZ: -0.88, muzzleY: 0 };
}

// ---------------------------------------------------------------------
// 곡선 형상 도우미
//  roundedBoxGeo: 모서리가 둥근 상자 (가로·세로 모서리는 둥근 사각형, 앞뒤 모서리는 베벨)
//  같은 크기는 캐시해서 재사용
// ---------------------------------------------------------------------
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
window.UrbanFPS.softBox = softBox;

// ---------------------------------------------------------------------
// 수직 손잡이 (사진 참고) — 원점 = 레일 밑면에 닿는 클램프 윗면
//  위: 앞뒤로 넓게 벌어진 레일 클램프 받침 + 고정 나사 · 몸통: 아래로 살짝 가늘어지는 타원 단면
//  아래쪽: 가로 홈 5줄 · 끝: 한 단 가는 마개(배터리 캡) + 세로 홈
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// 구멍 뚫린 다각 총열덮개: 면마다 얇은 판을 만들고 실제로 뚫린 구멍(둥근 슬롯)을 냄
//  sides: 면 수 · R: 외접 반지름 · len: 길이(뒤 끝 = 그룹 원점, 앞 = -z)
//  angle0: 0번 면의 바깥 방향 각도 (0 = 위, +면 오른쪽으로)
//  holes(k, nx, ny, faceW): 그 면의 구멍 목록 [[u, v, w, h, r], ...] (u: 면 가로, v: 뒤에서 앞으로 거리)
// ---------------------------------------------------------------------
function buildVentedPrism(opt) {
  const g = new THREE.Group();
  const n = opt.sides;
  const half = Math.PI / n;
  const t = opt.thick || 0.0025;
  const apo = opt.R * Math.cos(half);
  const fw = 2 * opt.R * Math.sin(half) + 2 * t * Math.tan(half);
  const slot = (path, uc, vc, w, h, r) => {
    r = Math.min(r, w / 2 - 0.0002, h / 2 - 0.0002);
    path.moveTo(uc - w / 2 + r, vc - h / 2);
    path.lineTo(uc + w / 2 - r, vc - h / 2);
    path.absarc(uc + w / 2 - r, vc - h / 2 + r, r, -Math.PI / 2, 0, false);
    path.lineTo(uc + w / 2, vc + h / 2 - r);
    path.absarc(uc + w / 2 - r, vc + h / 2 - r, r, 0, Math.PI / 2, false);
    path.lineTo(uc - w / 2 + r, vc + h / 2);
    path.absarc(uc - w / 2 + r, vc + h / 2 - r, r, Math.PI / 2, Math.PI, false);
    path.lineTo(uc - w / 2, vc - h / 2 + r);
    path.absarc(uc - w / 2 + r, vc - h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  };
  for (let k = 0; k < n; k++) {
    const ang = (opt.angle0 || 0) + k * 2 * half;
    const sh = new THREE.Shape();
    sh.moveTo(-fw / 2, 0);
    sh.lineTo(fw / 2, 0);
    sh.lineTo(fw / 2, opt.len);
    sh.lineTo(-fw / 2, opt.len);
    sh.closePath();
    const hl = opt.holes ? opt.holes(k, Math.sin(ang), Math.cos(ang), fw) : [];
    for (const [u, v, w, h, r] of hl || []) {
      const ph = new THREE.Path();
      slot(ph, u, v, w, h, r);
      sh.holes.push(ph);
    }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 5 });
    const m = new THREE.Mesh(geo, opt.mat);
    m.rotation.x = -Math.PI / 2; // v -> 앞(-z), 두께 -> 바깥(+y)
    m.position.y = apo - t;
    const holder = new THREE.Group();
    holder.rotation.z = -ang;
    holder.add(m);
    g.add(holder);
  }
  // 안쪽 어두운 안감 (안쪽 면만 그려서 구멍 너머가 깊고 어둡게 보임)
  const liner = new THREE.Mesh(
    new THREE.CylinderGeometry(apo - t - 0.0006, apo - t - 0.0006, opt.len, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.9, metalness: 0.1, side: THREE.BackSide })
  );
  liner.rotation.x = Math.PI / 2;
  liner.position.z = -opt.len / 2;
  g.add(liner);
  return g;
}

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

// ---------------------------------------------------------------------
// Benelli M4 Super 90 (사진 참고)
//  둥근 리시버 + 위 레일 · 뒤쪽 고스트링 가늠자(보호 날개) · 오른쪽 큰 장전손잡이
//  긴 총열 + 아래 관형 탄창 · 앞 고정 밴드 · 총구 가늠쇠(보호 귀) · 합성수지 앞손잡이
//  아래 장전구 · 권총손잡이 · 접이식/신축 스켈레톤 개머리판(볼받침)
// ---------------------------------------------------------------------
function buildBenelliM4(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const shellMat = mats.shell || new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.3, metalness: 0.85 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.016;

  // ---- 둥근 리시버 ----
  sideShape([[-0.13, -0.034], [-0.13, 0.026], [-0.12, 0.036], [0.1, 0.036], [0.12, 0.028], [0.13, 0.0], [0.13, -0.034]], [], 0.046, P, 0, group, 0.008);
  box(0.003, 0.018, 0.07, port, 0.0232, 0.012, -0.05); // 배출구
  // 위 레일 (리시버 전체 길이)
  box(0.022, 0.008, 0.2, D, 0, 0.04, -0.01);
  for (let i = 0; i < 14; i++) box(0.024, 0.004, 0.006, Mt, 0, 0.045, -0.1 + i * 0.0137);
  // 뒤쪽 고스트링 가늠자: 보호 날개 + 구멍 판 (구멍 중심 = 조준선 y 0.068)
  const rsZ = 0.095;
  box(0.03, 0.008, 0.03, D, 0, 0.048, rsZ);
  for (const sx of [-1, 1]) {
    const wing = add(softBox(0.005, 0.03, 0.022), D, sx * 0.014, 0.064, rsZ);
    wing.rotation.z = sx * -0.12;
  }
  {
    const ps = new THREE.Shape();
    ps.moveTo(-0.009, 0.0);
    ps.lineTo(0.009, 0.0);
    ps.lineTo(0.009, 0.022);
    ps.lineTo(-0.009, 0.022);
    ps.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0.068 - 0.052, 0.0052, 0, Math.PI * 2, true);
    ps.holes.push(hole);
    add(new THREE.ExtrudeGeometry(ps, { depth: 0.004, bevelEnabled: false, curveSegments: 18 }), D, 0, 0.052, rsZ).userData.optic = true; // 조준 구멍: 두께 압축 제외
  }
  // 오른쪽 큰 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.016, 8), Mt);
  chStem.rotation.z = Math.PI / 2;
  chStem.position.set(0.03, 0, 0);
  const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 12), Mt);
  chKnob.rotation.z = Math.PI / 2;
  chKnob.position.set(0.042, 0, 0);
  chargingHandle.add(chStem, chKnob);
  const handleRestZ = -0.06;
  chargingHandle.position.set(0, 0.012, handleRestZ);
  group.add(chargingHandle);
  // 버튼들 (탄창 해제 · 안전장치)
  add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), Mt, 0.0235, -0.018, 0.02, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.05, 8), Mt, 0, -0.026, 0.07, 0, 0, Math.PI / 2); // 안전 버튼 (관통)

  // ---- 긴 총열 + 아래 관형 탄창 ----
  const bEnd = -0.79;
  cylZ(0.0122, 0.0118, -0.13 - bEnd, D, 0, axisY, (-0.13 + bEnd) / 2, 16);
  cylZ(0.009, 0.009, 0.004, port, 0, axisY, bEnd - 0.001, 12);
  const tubeY = axisY - 0.03;
  const tubeEnd = -0.69;
  cylZ(0.0135, 0.0135, -0.13 - tubeEnd, Mt, 0, tubeY, (-0.13 + tubeEnd) / 2, 16);
  cylZ(0.015, 0.015, 0.022, D, 0, tubeY, tubeEnd - 0.008, 16); // 탄창 끝 캡
  // 앞 고정 밴드 (총열 + 탄창 묶음, 멜빵 고리)
  const bandZ = tubeEnd + 0.03;
  sideShape([[bandZ - 0.012, axisY + 0.014], [bandZ + 0.012, axisY + 0.014], [bandZ + 0.012, tubeY - 0.016], [bandZ - 0.012, tubeY - 0.016]], [], 0.032, D);
  add(new THREE.TorusGeometry(0.007, 0.0018, 6, 12), Mt, -0.018, tubeY, bandZ, 0, Math.PI / 2, 0);

  // ---- 총구 가늠쇠 (보호 귀) — 기둥 끝 = 조준선 y 0.066 ----
  const fsZ = bEnd + 0.02;
  box(0.016, 0.01, 0.026, D, 0, axisY + 0.016, fsZ);
  box(0.004, 0.032, 0.008, D, 0, axisY + 0.034, fsZ); // 기둥 (끝 0.066)
  box(0.0045, 0.004, 0.005, mats.glow || Mt, 0, axisY + 0.048, fsZ); // 야광점
  for (const sx of [-1, 1]) {
    const ear = add(softBox(0.004, 0.03, 0.02), D, sx * 0.011, axisY + 0.03, fsZ);
    ear.rotation.z = sx * -0.15;
  }

  // ---- 합성수지 앞손잡이 (탄창 관을 감쌈, 홈) ----
  const fz0 = -0.135;
  const fLen = 0.27;
  sideShape([[fz0, axisY - 0.006], [fz0 - fLen + 0.02, axisY - 0.006], [fz0 - fLen, axisY - 0.014], [fz0 - fLen, tubeY - 0.012], [fz0 - fLen + 0.03, tubeY - 0.02], [fz0, tubeY - 0.022]], [], 0.044, P, 0, group, 0.01);
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) box(0.002, 0.016, 0.004, D, sx * 0.0222, tubeY - 0.002, fz0 - 0.04 - i * 0.022);

  // ---- 아래 장전구 + 장전 중인 탄 (탄창 역할) ----
  box(0.03, 0.006, 0.07, port, 0, -0.034, -0.05); // 장전구
  const magMesh = new THREE.Group();
  const elev = new THREE.Mesh(softBox(0.026, 0.006, 0.06), Mt); // 엘리베이터
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.052, 14), shellMat);
  shell.rotation.x = Math.PI / 2;
  shell.position.set(0, 0.014, 0.0); // 평소엔 리시버 안에 숨음
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0102, 0.0102, 0.014, 14), brass);
  head.rotation.x = Math.PI / 2;
  head.position.set(0, 0.014, 0.03);
  magMesh.add(elev, shell, head);
  const magRestPos = { x: 0, y: -0.036, z: -0.05 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 방아쇠울 + 권총손잡이 ----
  sideShape([[0.03, -0.034], [0.1, -0.034], [0.1, -0.042], [0.09, -0.064], [0.04, -0.064], [0.03, -0.05]],
    [[[0.04, -0.038], [0.092, -0.038], [0.084, -0.058], [0.044, -0.058]]], 0.012, P);
  box(0.005, 0.022, 0.007, Mt, 0, -0.046, 0.058, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.032, 0.115);
  gripTilt.rotation.x = -0.28;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.024, 0.0], [0.028, -0.05], [0.026, -0.1], [0.02, -0.11], [-0.018, -0.11], [-0.022, -0.075], [-0.028, -0.06], [-0.022, -0.045], [-0.024, -0.02]], [], 0.034, P, 0, gripTilt, 0.006);
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.004, 0.03), D);
    r.position.set(sx * 0.0172, -0.028 - i * 0.012, 0.002);
    gripTilt.add(r);
  }

  // ---- 신축 스켈레톤 개머리판 (위 막대 + 대각 지지대 + 볼받침 + 개머리판 끝) ----
  box(0.03, 0.04, 0.03, P, 0, 0.0, 0.14); // 힌지
  cylZ(0.009, 0.009, 0.2, D, 0, 0.01, 0.24, 12); // 위 막대
  const strut = add(softBox(0.016, 0.012, 0.2), P, 0, -0.05, 0.25);
  strut.rotation.x = 0.32;
  sideShape([[0.3, 0.04], [0.37, 0.04], [0.38, 0.032], [0.38, 0.016], [0.3, 0.016]], [], 0.03, P); // 볼받침
  sideShape([[0.33, 0.016], [0.37, 0.016], [0.375, -0.13], [0.355, -0.134], [0.34, -0.1], [0.33, -0.02]],
    [[[0.345, -0.01], [0.362, -0.01], [0.364, -0.09], [0.352, -0.09]]], 0.032, P);
  box(0.036, 0.17, 0.012, mats.rubber || P, 0, -0.058, 0.383); // 개머리판 패드
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.036, 8), Mt, 0, -0.03, 0.335, 0, 0, Math.PI / 2); // 잠금 버튼

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ: bEnd, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// MG3 (사진 참고)
//  긴 총열 덮개(양옆 타원 구멍 줄 · 오른쪽 총열 교환 큰 구멍) · 원뿔형 총구 증폭기
//  총구 쪽 접이식 가늠쇠 · 덮개 뒤쪽 높은 가늠자 · 앞쪽 양각대
//  상자형 리시버 + 위 급탄 덮개 · 왼쪽 50발 드럼 + 탄띠 · 권총손잡이 · 물고기 꼬리 개머리판
// ---------------------------------------------------------------------
function buildMG3(group, mats, isMG42 = false) {
  // MG42 / MG3 공용: 사진(MG42 왼쪽 옆모습, 총구가 왼쪽) 픽셀 좌표를 따라 그림
  //  사진이 오른쪽으로 내려가게 약간 기울어 있어 y 를 x 에 따라 보정(0.04). 총열 중심선(보정 y 49) = axisY
  //  MG42: 닳은 흑색 강철 · 호두나무 개머리 · 적갈색 베이클라이트 손잡이 · 회녹색 탄띠 드럼
  //  MG3 : 같은 모양 · 검정 합성수지 개머리/손잡이 · 올리브색 드럼
  const port = mats.port;
  const axisY = 0.012;
  const K = 0.0018;
  const XS = 1 / 0.75; // 총 전체 x 0.75 압축 보정 (옆면 부품 위치 · 실제 두께)
  const Z = (x) => -0.86 + (x - 6) * K;
  const Yr = (x, y) => axisY - (y - 0.04 * (x - 6) - 49) * K;
  const P = (pts) => pts.map(([x, y]) => [Z(x), Yr(x, y)]);
  const zc = (x0, x1) => Z((x0 + x1) / 2);
  const len = (a, b) => Math.abs(b - a) * K;
  const SY = axisY + 0.076; // 조준선 (adsPos.y = -SY)
  // ---- 재질 ----
  const paint = akPaintTexture();
  const D = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: isMG42 ? 0xa4a6aa : 0x8a8c90, roughness: 0.62, metalness: 0.6 });
  const Mt = new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.32, metalness: 0.88 }); // 닳은 모서리 · 작은 부품
  const hole = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 });
  let stockMat, gripMat, drumMat;
  if (isMG42) {
    const wt = woodGrainTexture('walnut');
    stockMat = new THREE.MeshStandardMaterial({ map: wt, color: 0x6e5a52, bumpMap: wt, bumpScale: 0.0003, roughness: 0.6, side: THREE.DoubleSide });
    gripMat = new THREE.MeshPhysicalMaterial({ color: 0x40201a, roughness: 0.45, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
    drumMat = new THREE.MeshStandardMaterial({ color: 0x565e4e, roughness: 0.62, metalness: 0.35 });
  } else {
    stockMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.72, metalness: 0.1, side: THREE.DoubleSide });
    gripMat = stockMat;
    drumMat = new THREE.MeshStandardMaterial({ color: 0x4d5242, roughness: 0.64, metalness: 0.3 });
  }
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.3, metalness: 0.85 });
  const tipMat = new THREE.MeshStandardMaterial({ color: isMG42 ? 0x8a8070 : 0xb08a3e, roughness: 0.35, metalness: 0.8 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, l, mat, x, y, z, seg = 14, parent = group) => add(new THREE.CylinderGeometry(r1, r2, l, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const piece = (pts, thick, bev, mat) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0);
  const disc = (r, t, mat, x, y, z, seg = 16) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2);
  const ringSide = (outer, inner, thick, mat) => {
    const sh = new THREE.Shape();
    const o = P(outer), h = P(inner);
    sh.moveTo(-o[0][0], o[0][1]);
    for (let i = 1; i < o.length; i++) sh.lineTo(-o[i][0], o[i][1]);
    sh.closePath();
    const hp = new THREE.Path();
    hp.moveTo(-h[0][0], h[0][1]);
    for (let i = 1; i < h.length; i++) hp.lineTo(-h[i][0], h[i][1]);
    hp.closePath();
    sh.holes.push(hp);
    const b = 0.001;
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.9, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -(thick - b * 2) / 2);
    return add(g, mat, 0, 0, 0, 0, Math.PI / 2, 0);
  };
  const HR = 0.021; // 리시버 실제 반폭
  const JR = 0.026, JW = 0.82; // 총열 덮개 반지름 · 옆 납작 비율

  // ---- 총구: 앞으로 가늘어지는 원뿔 + 고리 홈 4줄 증폭기 몸통 ----
  cylZ(0.0098, 0.0148, len(6, 30), D, 0, axisY, zc(6, 30), 20);
  cylZ(0.0062, 0.0062, 0.004, hole, 0, axisY, Z(6) - 0.0005, 14);
  cylZ(0.0235, 0.0235, len(30, 62), D, 0, axisY, zc(30, 62), 24);
  for (const x of [37, 44, 51, 58]) cylZ(0.0215, 0.0215, len(0, 3), hole, 0, axisY, Z(x), 24);
  cylZ(0.0175, 0.0175, len(62, 72), D, 0, axisY, zc(62, 72), 20);
  // ---- 총열 덮개: 옆 납작한 관 · 왼쪽 둥근 구멍 + 긴 타원 구멍 6개 · 오른쪽 총열 교환 큰 구멍 · 위 작은 구멍 ----
  const jx0 = 72, jx1 = 326;
  const jacket = cylZ(JR, JR, len(jx0, jx1), D, 0, axisY, zc(jx0, jx1), 22);
  jacket.scale.set(JW, 1, 1);
  cylZ(JR + 0.0018, JR + 0.0018, len(72, 80), D, 0, axisY, zc(72, 80), 22).scale.set(JW, 1, 1); // 앞 고리
  cylZ(JR + 0.0022, JR + 0.0022, len(316, 328), D, 0, axisY, zc(316, 328), 22).scale.set(JW, 1, 1); // 뒤 고정 고리
  const sideX = JR * JW + 0.0004;
  {
    add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 16), hole, -sideX * XS, axisY + 0.002, Z(117), 0, 0, Math.PI / 2);
    const slots = [[126, 158], [163, 193], [198, 228], [233, 263], [268, 298], [302, 314]];
    for (const sx of [-1, 1]) {
      for (const [a, b] of slots) {
        if (sx > 0 && a >= 163 && a <= 268) continue; // 오른쪽 큰 교환 구멍 자리
        const s = add(new THREE.CylinderGeometry(0.0078, 0.0078, 0.004, 16), hole, sx * sideX * XS, axisY + 0.001, zc(a, b), 0, 0, Math.PI / 2);
        s.scale.set(1, 1, len(a, b) / 2 / 0.0078);
      }
    }
    box(0.004, 0.024, len(163, 298), hole, sideX * XS, axisY, zc(163, 298)); // 오른쪽 총열 교환 구멍
    cylZ(0.0105, 0.0105, len(165, 296), Mt, 0.006, axisY, zc(165, 296), 14); // 구멍 속 총열
    for (let i = 0; i < 8; i++) {
      const x = 92 + i * 28;
      box(0.007, 0.004, 0.012, hole, 0, axisY + JR - 0.0013, Z(x));
    }
    for (let i = 0; i < 7; i++) {
      const x = 105 + i * 30;
      box(0.007, 0.004, 0.01, hole, 0, axisY - JR + 0.0013, Z(x));
    }
  }
  // ---- 가늠쇠: 덮개 앞 위 접이식 기둥 (끝 = 조준선 살짝 위) ----
  {
    const fz = Z(113), top = axisY + JR;
    box(0.016, 0.008, 0.02, D, 0, top + 0.003, fz);
    disc(0.0045, 0.018 , Mt, 0, top + 0.006, fz);
    const tip = SY + 0.0012;
    box(0.005, tip - top - 0.006, 0.006, D, 0, (tip + top + 0.006) / 2, fz);
    for (const sx of [-1, 1]) box(0.0026, 0.012, 0.008, D, sx * 0.0068, tip - 0.006, fz); // 끝 갈래(보호 귀)
  }
  const muzzleZ = Z(6) - 0.002;

  // ---- 양각대: 덮개 앞 아래 고정 고리 + 경첩 + 두 다리(관 + 뻗는 아래 다리 + 삽 모양 발) ----
  const bpZ = Z(104);
  cylZ(JR + 0.003, JR + 0.003, 0.016, D, 0, axisY, bpZ, 22).scale.set(JW, 1, 1);
  box(0.03, 0.016, 0.024, D, 0, axisY - JR - 0.006, bpZ);
  disc(0.0055, 0.034, Mt, 0, axisY - JR - 0.01, bpZ);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.012, axisY - JR - 0.012, bpZ);
    leg.rotation.set(0.28, 0, sx * 0.3);
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.17, 12), D);
    l1.position.y = -0.085;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0082, 0.014, 12), Mt);
    col.position.y = -0.165;
    const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.13, 10), D);
    l2.position.y = -0.225;
    const lock = new THREE.Mesh(softBox(0.004, 0.016, 0.01), Mt);
    lock.position.set(sx * 0.008, -0.12, 0);
    const foot = new THREE.Mesh(softBox(0.024, 0.005, 0.042), D);
    foot.position.set(0, -0.292, -0.01);
    foot.rotation.x = -0.28;
    const footT = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.012, 8), D);
    footT.position.set(0, -0.3, -0.03);
    footT.rotation.x = Math.PI;
    leg.add(l1, col, l2, lock, foot, footT);
    group.add(leg);
  }

  // ---- 리시버: 앞(가늠자 받침) ~ 개머리 · 위 덮개 이음선 · 보강 줄 · 리벳 ----
  piece([[318, 40], [380, 44], [400, 46], [560, 52], [640, 58], [650, 60], [650, 98], [600, 96], [560, 100], [505, 100], [470, 98], [400, 86], [330, 80], [318, 78]], 0.042 * XS, 0.006, D);
  for (const sx of [-1, 1]) {
    box(0.0016, 0.0014, len(384, 640), hole, sx * (HR + 0.0002) * XS, Yr(512, 58), zc(384, 640)); // 덮개 이음선
    cylZ(0.0016, 0.0016, len(486, 620), D, sx * (HR + 0.0002) * XS, Yr(553, 76), zc(486, 620), 8); // 보강 줄
    for (const [x, y] of [[492, 66], [565, 78], [622, 84], [628, 66], [340, 62], [372, 70]]) disc(0.0026, 0.002, Mt, sx * (HR + 0.0006) * XS, Yr(x, y), Z(x));
  }
  box(0.024, 0.006, len(596, 612), Mt, 0, Yr(604, 56) + 0.002, Z(604)); // 덮개 걸쇠
  box(0.016, 0.008, len(600, 624), D, 0, Yr(612, 98) - 0.003, Z(612)); // 아래 멜빵 걸이
  box(0.026 * XS * 0.75, 0.003, len(420, 470), hole, 0, Yr(445, 88) - 0.001, zc(420, 470)); // 아래 탄피 배출구
  // 왼쪽 급탄판 (덮개 아래, 드럼 쪽)
  box(0.012 * XS, 0.022, len(410, 476), D, -(HR + 0.005) * XS, axisY + 0.002, zc(410, 476));
  // 오른쪽 장전 손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chStem = new THREE.Mesh(softBox(0.012, 0.007, 0.01), Mt);
  chStem.position.set(0.006, 0, 0);
  const chKnob = new THREE.Mesh(softBox(0.008, 0.016, 0.018), Mt);
  chKnob.position.set(0.013, 0, 0);
  chargingHandle.add(chStem, chKnob);
  const handleRestZ = Z(520);
  chargingHandle.position.set(HR * XS, Yr(520, 70), handleRestZ);
  group.add(chargingHandle);
  box(0.0016, 0.005, len(470, 600), hole, (HR + 0.0002) * XS, Yr(535, 70), zc(470, 600));

  // ---- 가늠자: 리시버 앞 위 받침 + 세운 판(U홈, 홈 바닥 = 조준선) + 거리 조절 손잡이 ----
  {
    const base = Yr(348, 44);
    const bt = Yr(348, 33);
    box(0.026, bt - base, len(324, 372), D, 0, (bt + base) / 2, zc(324, 372));
    box(0.02, 0.004, len(330, 366), Mt, 0, bt + 0.002, zc(330, 366));
    const rsZ = Z(374);
    const nY = SY - 0.0008;
    const ns = new THREE.Shape();
    ns.moveTo(-0.012, bt - 0.002);
    ns.lineTo(0.012, bt - 0.002);
    ns.lineTo(0.012, nY + 0.0075);
    ns.lineTo(0.0045, nY + 0.0075);
    ns.lineTo(0.0045, nY + 0.0045);
    ns.absarc(0, nY + 0.0045, 0.0045, 0, Math.PI, true);
    ns.lineTo(-0.0045, nY + 0.0075);
    ns.lineTo(-0.012, nY + 0.0075);
    ns.closePath();
    const g = new THREE.ExtrudeGeometry(ns, { depth: 0.004, bevelEnabled: false, curveSegments: 10 });
    g.translate(0, 0, -0.002);
    add(g, Mt, 0, 0, rsZ).userData.optic = true; // 조준 홈: 두께 압축 제외
    disc(0.0055, 0.008, Mt, 0.017 * XS, bt - 0.003, Z(350)); // 거리 조절 손잡이 (오른쪽)
  }

  // ---- 방아쇠울 · 방아쇠 · 권총손잡이 ----
  ringSide([[465, 98], [465, 112], [471, 122], [485, 127], [500, 125], [507, 115], [507, 98]],
    [[472, 102], [473, 113], [480, 119], [494, 120], [500, 113], [500, 102]], 0.011 * XS, D);
  piece([[484, 101], [491, 101], [494, 110], [491, 118], [486, 120], [487, 110]], 0.006 * XS, 0.0014, Mt);
  piece([[505, 97], [560, 99], [557, 108], [549, 122], [542, 140], [540, 152], [532, 157], [514, 156], [507, 148], [511, 134], [515, 118], [510, 106]], 0.03 * XS, 0.008, gripMat);
  for (const sx of [-1, 1]) disc(0.0034, 0.002, Mt, sx * 0.0156 * XS, Yr(530, 140), Z(530));

  // ---- 개머리: 리시버 뒤 고정 고리 + 물고기 꼬리 (아래 엄지 걸이) ----
  piece([[624, 57], [652, 59], [652, 100], [624, 98]], 0.044 * XS, 0.005, D);
  piece([[648, 62], [690, 61], [714, 55], [733, 51], [739, 57], [731, 90], [723, 120], [716, 131], [700, 128], [685, 123], [669, 122], [662, 114], [660, 100], [648, 99]],
    0.046 * XS, 0.011, stockMat);
  box(0.044 * XS * 0.75, 0.004, len(726, 740), Mt, 0, Yr(735, 54) - 0.001, Z(734)); // 뒤 위 덧판

  // ---- 왼쪽 탄띠 드럼 (둥근 면이 앞뒤를 향함) + 띠 홈 · 뚜껑 · 손잡이 + 급탄 탄띠 ----
  const magMesh = new THREE.Group();
  const R = 0.064, T = 0.13;
  const drumG = new THREE.Group();
  drumG.rotation.y = Math.PI / 2;
  magMesh.add(drumG);
  add(new THREE.CylinderGeometry(R, R, T, 36), drumMat, 0, 0, 0, 0, 0, Math.PI / 2, drumG);
  for (let i = 0; i < 13; i++) {
    const t = -T / 2 + 0.012 + i * ((T - 0.024) / 12);
    add(new THREE.TorusGeometry(R + 0.0004, 0.0011, 4, 40), drumMat, t, 0, 0, 0, Math.PI / 2, 0, drumG);
  }
  for (const sx of [-1, 1]) {
    add(new THREE.TorusGeometry(R - 0.002, 0.0032, 6, 36), drumMat, sx * T / 2, 0, 0, 0, Math.PI / 2, 0, drumG);
    add(new THREE.TorusGeometry(R * 0.6, 0.0018, 6, 28), drumMat, sx * (T / 2 + 0.001), 0, 0, 0, Math.PI / 2, 0, drumG);
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.006, 14), Mt, sx * (T / 2 + 0.003), 0, 0, 0, 0, Math.PI / 2, drumG);
  }
  // 위 접이 손잡이 · 뚜껑 걸쇠
  add(softBox(0.012, 0.006, 0.03), drumMat, 0.0, R + 0.002, 0.0, 0, 0, 0, magMesh);
  add(softBox(0.006, 0.014, 0.01), Mt, 0.0, R - 0.004, -T / 2 + 0.006, 0, 0, 0, magMesh);
  // 드럼 위 → 리시버 왼쪽 급탄판으로 들어가는 탄띠 (탄 6발)
  const drumX = -(HR + R + 0.004) * XS;
  const drumY = Yr(441, 80);
  const pts = [[0.006, R + 0.002], [0.019, R + 0.0], [0.032, R - 0.006], [0.044, R - 0.014], [0.054, R - 0.024], [0.062, R - 0.034]];
  for (const [rx, ry] of pts) {
    const rnd = new THREE.Group();
    rnd.position.set(rx * XS, ry, 0);
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0052, 0.048, 8), brass);
    caseM.rotation.x = Math.PI / 2;
    caseM.position.z = 0.008;
    const bul = new THREE.Mesh(new THREE.ConeGeometry(0.0039, 0.022, 8), tipMat);
    bul.rotation.x = -Math.PI / 2;
    bul.position.z = -0.027;
    const link = new THREE.Mesh(softBox(0.008, 0.0055, 0.009), Mt);
    link.position.set(-0.001, -0.002, 0.014);
    rnd.add(caseM, bul, link);
    magMesh.add(rnd);
  }
  const magRestPos = { x: drumX, y: drumY, z: Z(441) };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// M60 (사진 참고)
//  긴 리시버 + 위 급탄 덮개(레일 · 가늠자) · 큰 고정 개머리판(위 어깨받침 고리)
//  총열 위 높은 운반 손잡이(검정 손잡이) · 세로 홈 파인 아래 총열덮개 + 위 홈 덮개
//  가스 실린더 + 구멍 뚫린 접힌 양각대 · 비스듬한 높은 가늠쇠 · 갈퀴 소염기
//  가운데 아래 권총손잡이 · 왼쪽 탄띠 + 탄약 주머니 · 2배 가변 스코프
// ---------------------------------------------------------------------
function buildM60(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const olive = new THREE.MeshStandardMaterial({ color: 0x3b3f33, roughness: 0.55, metalness: 0.45 });
  const odGreen = new THREE.MeshStandardMaterial({ color: 0x3f4636, roughness: 0.85, metalness: 0.05 });
  const odDark = new THREE.MeshStandardMaterial({ color: 0x2d3227, roughness: 0.9, metalness: 0.05 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.3, metalness: 0.85 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xa8743a, roughness: 0.35, metalness: 0.8 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.012;

  // ---- 긴 리시버 ----
  sideShape([[-0.14, -0.036], [-0.14, 0.032], [0.12, 0.032], [0.13, 0.024], [0.13, -0.036]], [], 0.054, olive);
  for (const sx of [-1, 1]) {
    box(0.002, 0.006, 0.24, port, sx * 0.0275, 0.012, -0.01);
    box(0.002, 0.004, 0.2, Mt, sx * 0.0275, -0.022, 0.0);
    for (const [y, z] of [[-0.012, -0.12], [-0.012, -0.06], [0.02, -0.1], [-0.026, 0.06], [0.02, 0.1], [-0.012, 0.11]]) {
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.003, 8), Mt, sx * 0.0278, y, z, 0, 0, Math.PI / 2);
    }
  }
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 12), Mt, 0.028, -0.024, -0.03, 0, 0, Math.PI / 2); // 오른쪽 둥근 핀
  // 급탄 덮개 + 레일 (레일 윗면 y 0.051)
  sideShape([[-0.13, 0.032], [-0.13, 0.042], [-0.12, 0.046], [0.04, 0.046], [0.05, 0.04], [0.05, 0.032]], [], 0.056, P);
  box(0.024, 0.005, 0.17, D, 0, 0.0485, -0.04);
  for (let i = 0; i < 12; i++) box(0.026, 0.003, 0.006, Mt, 0, 0.051, -0.115 + i * 0.0137);
  box(0.03, 0.014, 0.02, D, 0, 0.04, 0.06); // 덮개 걸쇠
  box(0.022, 0.012, 0.03, D, 0, 0.044, 0.09); // 뒤 가늠자 받침
  // 오른쪽 장전손잡이 (리시버 아래쪽, 앞뒤로)
  const chargingHandle = new THREE.Group();
  const chRod = new THREE.Mesh(softBox(0.016, 0.008, 0.012), Mt);
  chRod.position.set(0.034, 0, 0);
  const chKnob = new THREE.Mesh(softBox(0.008, 0.018, 0.014), Mt);
  chKnob.position.set(0.044, -0.004, 0);
  chargingHandle.add(chRod, chKnob);
  const handleRestZ = -0.06;
  chargingHandle.position.set(0, -0.02, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.005, 0.15, port, 0.0278, -0.02, -0.02);

  // ---- 세로 홈 파인 아래 총열덮개 + 위 홈 덮개 ----
  const hz0 = -0.14;
  const hLen = 0.27;
  box(0.05, 0.05, hLen, P, 0, axisY - 0.026, hz0 - hLen / 2);
  for (const sx of [-1, 1]) for (let i = 0; i < 26; i++) {
    box(0.003, 0.04, 0.004, D, sx * 0.0255, axisY - 0.026, hz0 - 0.012 - i * 0.0095);
  }
  box(0.042, 0.022, hLen, olive, 0, axisY + 0.014, hz0 - hLen / 2);
  for (let i = 0; i < 15; i++) box(0.044, 0.008, 0.006, D, 0, axisY + 0.024, hz0 - 0.014 - i * 0.017); // 위 홈

  // ---- 높은 운반 손잡이 (총열 위, 검정 손잡이) ----
  const chZ = hz0 - 0.12; // 스코프 대물렌즈보다 앞
  box(0.03, 0.012, 0.03, D, 0.012, axisY + 0.03, chZ);
  sideShape([[chZ - 0.012, axisY + 0.03], [chZ + 0.004, axisY + 0.03], [chZ + 0.004, axisY + 0.09], [chZ - 0.07, axisY + 0.09], [chZ - 0.07, axisY + 0.08], [chZ - 0.006, axisY + 0.08], [chZ - 0.006, axisY + 0.03]], [], 0.008, olive, 0.022);
  const grip = cylZ(0.0095, 0.0095, 0.06, P, 0.022, axisY + 0.096, chZ - 0.036, 12);
  grip.userData.grip = 1;
  for (let i = 0; i < 5; i++) cylZ(0.0101, 0.0101, 0.003, D, 0.022, axisY + 0.096, chZ - 0.012 - i * 0.012, 12);

  // ---- 총열 · 가스 실린더 · 접힌 양각대 ----
  const bEnd = -0.84;
  const bStart = hz0 - hLen;
  cylZ(0.0115, 0.0105, bStart - bEnd, D, 0, axisY, (bStart + bEnd) / 2, 14);
  cylZ(0.013, 0.013, 0.24, olive, 0, axisY - 0.028, bStart - 0.12, 14); // 가스 실린더
  box(0.028, 0.05, 0.026, olive, 0, axisY - 0.012, bStart - 0.245); // 가스 블록
  box(0.04, 0.02, 0.026, D, 0, axisY - 0.04, bStart - 0.235); // 양각대 받침
  for (const sx of [-1, 1]) {
    // 앞으로 접어 총열 밑에 붙인 구멍 뚫린 다리
    sideShape([[bStart - 0.24, axisY - 0.038], [bStart - 0.02, axisY - 0.026], [bStart - 0.01, axisY - 0.034], [bStart - 0.01, axisY - 0.054], [bStart - 0.24, axisY - 0.058]],
      [[[bStart - 0.2, axisY - 0.042], [bStart - 0.05, axisY - 0.036], [bStart - 0.05, axisY - 0.05], [bStart - 0.2, axisY - 0.052]]], 0.006, olive, sx * 0.02);
    for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.007, 10), D, sx * 0.02, axisY - 0.045, bStart - 0.045 - i * 0.017, 0, 0, Math.PI / 2);
    box(0.008, 0.012, 0.02, P, sx * 0.02, axisY - 0.05, bStart - 0.005); // 발
  }

  // ---- 비스듬한 높은 가늠쇠 + 갈퀴 소염기 ----
  const fsZ = bEnd + 0.04;
  box(0.022, 0.022, 0.024, olive, 0, axisY + 0.004, fsZ);
  const post = add(softBox(0.008, 0.06, 0.01), D, 0, axisY + 0.04, fsZ - 0.008);
  post.rotation.x = 0.22;
  box(0.0035, 0.012, 0.0035, Mt, 0, axisY + 0.07, fsZ - 0.016);
  cylZ(0.0125, 0.0125, 0.012, D, 0, axisY, bEnd - 0.006, 14);
  for (let i = 0; i < 4; i++) { // 갈퀴 4개
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    add(softBox(0.005, 0.005, 0.05), D, Math.cos(a) * 0.0095, axisY + Math.sin(a) * 0.0095, bEnd - 0.037);
  }
  const muzzleZ = bEnd - 0.062;

  // ---- 가운데 아래 권총손잡이 + 방아쇠 ----
  sideShape([[-0.05, -0.036], [0.05, -0.036], [0.05, -0.046], [0.03, -0.05], [-0.05, -0.05]], [], 0.04, olive);
  sideShape([[-0.04, -0.05], [0.02, -0.05], [0.02, -0.058], [0.008, -0.078], [-0.034, -0.078], [-0.04, -0.066]],
    [[[-0.032, -0.054], [0.012, -0.054], [0.004, -0.072], [-0.028, -0.072]]], 0.012, olive);
  box(0.005, 0.02, 0.007, Mt, 0, -0.06, -0.012, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.048, 0.03);
  gripTilt.rotation.x = -0.3;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.022, 0.0], [0.026, -0.05], [0.026, -0.1], [0.02, -0.11], [-0.018, -0.11], [-0.022, -0.06]], [], 0.032, P, 0, gripTilt, 0.006);
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0325, 0.002, 0.03), D);
    r.position.set(0, -0.022 - i * 0.012, 0.002);
    gripTilt.add(r);
  }

  // ---- 큰 고정 개머리판 + 어깨받침 ----
  sideShape([
    [0.125, 0.034], [0.3, 0.034], [0.36, 0.04], [0.42, 0.044], [0.43, 0.036], [0.43, -0.12], [0.415, -0.126], [0.36, -0.12], [0.26, -0.07], [0.125, -0.04]
  ], [], 0.05, P, 0, group, 0.01);
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) box(0.002, 0.004, 0.06, D, sx * 0.0252, -0.06 - i * 0.01, 0.39);
  box(0.054, 0.17, 0.01, olive, 0, -0.04, 0.436); // 뒤판
  const rest = add(softBox(0.03, 0.008, 0.05), olive, 0, 0.05, 0.41); // 위 어깨받침 (접힘)
  rest.rotation.x = -0.15;
  add(new THREE.TorusGeometry(0.008, 0.002, 6, 12), Mt, 0, 0.05, 0.37, 0, Math.PI / 2, 0); // 멜빵 고리

  // ---- 왼쪽 탄띠 + 탄약 주머니 (탄창 역할) ----
  const magMesh = new THREE.Group();
  const pouch = new THREE.Mesh(softBox(0.06, 0.1, 0.12), odGreen);
  pouch.position.set(0, -0.05, 0);
  const flap = new THREE.Mesh(softBox(0.062, 0.012, 0.1), odDark);
  const strap = new THREE.Mesh(softBox(0.062, 0.08, 0.012), odDark);
  strap.position.set(0, -0.05, -0.03);
  const strap2 = strap.clone();
  strap2.position.z = 0.03;
  magMesh.add(pouch, flap, strap, strap2);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const inward = t > 0.7 ? (t - 0.7) * 0.05 : 0;
    const rnd = new THREE.Group();
    rnd.position.set(0.018 + inward, 0.008 + t * 0.072, 0.01);
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.005, 0.036, 8), brass);
    caseM.rotation.x = Math.PI / 2;
    caseM.position.z = 0.006;
    const bul = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 8), tipMat);
    bul.rotation.x = -Math.PI / 2;
    bul.position.z = -0.021;
    const link = new THREE.Mesh(softBox(0.012, 0.007, 0.014), D);
    link.position.set(-0.001, 0, 0.008);
    rnd.add(caseM, bul, link);
    magMesh.add(rnd);
  }
  // 급탄판 (리시버 왼쪽 위, 덮개 아래) — 총에 고정
  box(0.012, 0.014, 0.07, D, -0.031, 0.032, -0.06);
  box(0.004, 0.024, 0.07, Mt, -0.038, 0.024, -0.06);
  const magRestPos = { x: -0.06, y: -0.044, z: -0.07 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 2배 가변 스코프 (덮개 레일 위) ----
  addScopeMesh(group, 0.096, -0.035, 0.16, D, Mt, 0.028);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// M240B (사진 참고)
//  리벳 박힌 긴 상자형 리시버 · 위 급탄 덮개 + 레일(레드닷) · 오른쪽 장전손잡이
//  둥근 회전 운반 손잡이 · 구멍 줄 뚫린 사각 총열덮개 + 옆 레일
//  가스 실린더 아래 넓은 양각대(발판) · 높은 가늠쇠 · 홈 소염기
//  분리된 방아쇠 뭉치 + 비스듬한 손잡이 · 홈 파인 고정 개머리판 · 왼쪽 탄띠 + 탄약 주머니
// ---------------------------------------------------------------------
function buildM240(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const odGreen = new THREE.MeshStandardMaterial({ color: 0x3f4636, roughness: 0.85, metalness: 0.05 });
  const odDark = new THREE.MeshStandardMaterial({ color: 0x2d3227, roughness: 0.9, metalness: 0.05 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.3, metalness: 0.85 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xa8743a, roughness: 0.35, metalness: 0.8 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.012;

  // ---- 리벳 박힌 상자형 리시버 ----
  sideShape([[-0.21, -0.04], [-0.21, 0.03], [0.13, 0.03], [0.14, 0.02], [0.14, -0.04]], [], 0.056, D);
  for (const sx of [-1, 1]) {
    box(0.002, 0.04, 0.3, Mt, sx * 0.0285, -0.008, -0.04); // 옆 판
    for (let i = 0; i < 9; i++) for (const y of [-0.03, 0.016]) {
      add(new THREE.CylinderGeometry(0.0026, 0.0026, 0.003, 8), Mt, sx * 0.03, y, -0.18 + i * 0.036, 0, 0, Math.PI / 2);
    }
    box(0.002, 0.004, 0.26, port, sx * 0.0295, -0.004, -0.05);
  }
  // 아래 앞쪽 둥근 피벗 (사진의 큰 원형 핀)
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 14), Mt, sx * 0.03, -0.03, -0.2, 0, 0, Math.PI / 2);
  // 급탄 덮개 + 위 레일 (레일 윗면 y 0.052)
  sideShape([[-0.2, 0.03], [-0.2, 0.042], [-0.19, 0.046], [0.1, 0.046], [0.11, 0.038], [0.11, 0.03]], [], 0.058, D);
  box(0.024, 0.006, 0.2, D, 0, 0.049, -0.02);
  for (let i = 0; i < 14; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.052, -0.11 + i * 0.0137);
  box(0.03, 0.012, 0.02, D, 0, 0.044, 0.11); // 덮개 걸쇠
  // 뒤 가늠자 (접힌 상태)
  box(0.02, 0.008, 0.03, D, 0, 0.05, 0.125);
  // 오른쪽 장전손잡이 (리시버 가운데, 앞뒤로)
  const chargingHandle = new THREE.Group();
  const chRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 8), Mt);
  chRod.rotation.z = Math.PI / 2;
  chRod.position.set(0.04, 0, 0);
  const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 10), Mt);
  chKnob.rotation.z = Math.PI / 2;
  chKnob.position.set(0.056, 0, 0);
  chargingHandle.add(chRod, chKnob);
  const handleRestZ = -0.09;
  chargingHandle.position.set(0, -0.006, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.006, 0.16, port, 0.03, -0.006, -0.06);

  // ---- 둥근 회전 운반 손잡이 (리시버 앞, 오른쪽으로 눕힘 — 조준선 가리지 않게) ----
  const carry = new THREE.Group();
  carry.position.set(0, axisY, -0.23);
  carry.rotation.z = -0.95;
  group.add(carry);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 14), D, 0, 0.03, 0, 0, 0, Math.PI / 2, carry); // 회전축 원판
  add(softBox(0.012, 0.04, 0.014), D, 0, 0.05, 0.012, 0.5, 0, 0, carry);
  const hg = add(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 14), P, 0, 0.068, 0.06, Math.PI / 2, 0, 0, carry);
  hg.userData.grip = 1;

  // ---- 구멍 줄 뚫린 사각 총열덮개 + 옆 레일 ----
  const hz0 = -0.215;
  const hLen = 0.22;
  box(0.05, 0.052, hLen, D, 0, axisY + 0.004, hz0 - hLen / 2);
  for (let i = 0; i < 11; i++) {
    const z = hz0 - 0.015 - i * 0.019;
    add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12), port, 0, axisY + 0.03, z); // 위 구멍 줄
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), port, sx * 0.0252, axisY + 0.02, z, 0, 0, Math.PI / 2);
  }
  for (const sx of [-1, 1]) {
    box(0.008, 0.016, 0.1, D, sx * 0.028, axisY - 0.006, hz0 - 0.07); // 옆 레일
    for (let i = 0; i < 7; i++) box(0.01, 0.018, 0.005, Mt, sx * 0.029, axisY - 0.006, hz0 - 0.03 - i * 0.0137);
  }
  box(0.054, 0.056, 0.01, D, 0, axisY + 0.004, hz0 - hLen); // 앞 끝 판

  // ---- 총열 · 가스 실린더 · 양각대 ----
  const bEnd = -0.79;
  cylZ(0.0115, 0.0105, hz0 - hLen - bEnd, Mt, 0, axisY, (hz0 - hLen + bEnd) / 2, 14);
  const gcZ = -0.5;
  cylZ(0.012, 0.012, 0.12, D, 0, axisY - 0.03, -0.47, 14); // 가스 실린더
  box(0.03, 0.05, 0.03, D, 0, axisY - 0.012, gcZ - 0.03); // 가스 블록
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 12), Mt, 0.02, axisY - 0.03, gcZ - 0.03, 0, 0, Math.PI / 2); // 조절기
  box(0.04, 0.02, 0.03, D, 0, axisY - 0.05, gcZ + 0.01); // 양각대 받침
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.016, axisY - 0.056, gcZ + 0.01);
    leg.rotation.set(-0.05, 0, sx * 0.32);
    const l1 = new THREE.Mesh(softBox(0.014, 0.2, 0.01), D);
    l1.position.y = -0.1;
    const pad = new THREE.Mesh(softBox(0.02, 0.008, 0.05), P);
    pad.position.set(0, -0.204, -0.012);
    pad.rotation.x = 0.1;
    leg.add(l1, pad);
    group.add(leg);
  }

  // ---- 높은 가늠쇠 + 홈 소염기 ----
  const fsZ = bEnd + 0.03;
  box(0.022, 0.024, 0.024, D, 0, axisY + 0.004, fsZ);
  sideShape([[fsZ - 0.012, axisY + 0.012], [fsZ + 0.012, axisY + 0.012], [fsZ + 0.007, axisY + 0.05], [fsZ - 0.007, axisY + 0.05]], [], 0.012, D);
  for (const sx of [-1, 1]) box(0.003, 0.024, 0.012, D, sx * 0.0085, axisY + 0.056, fsZ);
  box(0.0035, 0.016, 0.0035, Mt, 0, axisY + 0.058, fsZ);
  cylZ(0.0125, 0.0125, 0.06, D, 0, axisY, bEnd - 0.03, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.04), port, Math.cos(a) * 0.0124, axisY + Math.sin(a) * 0.0124, bEnd - 0.036);
    slot.rotation.z = a;
  }
  const muzzleZ = bEnd - 0.062;

  // ---- 분리된 방아쇠 뭉치 + 비스듬한 손잡이 ----
  sideShape([[0.0, -0.04], [0.12, -0.04], [0.12, -0.05], [0.1, -0.056], [0.02, -0.056], [0.0, -0.05]], [], 0.04, D);
  sideShape([[0.05, -0.056], [0.11, -0.056], [0.11, -0.064], [0.1, -0.086], [0.058, -0.086], [0.05, -0.072]],
    [[[0.058, -0.06], [0.104, -0.06], [0.096, -0.08], [0.062, -0.08]]], 0.012, D);
  box(0.005, 0.022, 0.007, Mt, 0, -0.068, 0.078, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.054, 0.035);
  gripTilt.rotation.x = -0.42;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.022, 0.0], [0.026, -0.05], [0.024, -0.1], [0.018, -0.11], [-0.018, -0.11], [-0.022, -0.06]], [], 0.032, P, 0, gripTilt, 0.006);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0325, 0.002, 0.03), Mt);
    r.position.set(0, -0.025 - i * 0.013, 0.002);
    gripTilt.add(r);
  }

  // ---- 홈 파인 고정 개머리판 ----
  sideShape([
    [0.135, 0.03], [0.44, 0.024], [0.455, 0.016], [0.458, -0.11], [0.44, -0.116], [0.34, -0.1], [0.26, -0.06], [0.2, -0.05], [0.135, -0.04]
  ], [], 0.046, P, 0, group, 0.01);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) box(0.002, 0.07 - i * 0.004, 0.006, Mt, sx * 0.0232, -0.05, 0.36 + i * 0.016);
  box(0.05, 0.13, 0.012, mats.rubber || P, 0, -0.044, 0.46);
  add(new THREE.TorusGeometry(0.008, 0.002, 6, 12), Mt, 0, 0.034, 0.44, 0, Math.PI / 2, 0); // 위 멜빵 고리

  // ---- 왼쪽 탄띠 + 탄약 주머니 (탄창 역할) ----
  const magMesh = new THREE.Group();
  const pouch = new THREE.Mesh(softBox(0.06, 0.1, 0.12), odGreen);
  pouch.position.set(0, -0.05, 0);
  const flap = new THREE.Mesh(softBox(0.062, 0.012, 0.1), odDark);
  flap.position.set(0, 0.0, 0);
  const strap = new THREE.Mesh(softBox(0.062, 0.08, 0.012), odDark);
  strap.position.set(0, -0.05, -0.03);
  const strap2 = strap.clone();
  strap2.position.z = 0.03;
  magMesh.add(pouch, flap, strap, strap2);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const inward = t > 0.7 ? (t - 0.7) * 0.05 : 0;
    const rnd = new THREE.Group();
    rnd.position.set(0.018 + inward, 0.008 + t * 0.072, 0.01);
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.005, 0.036, 8), brass);
    caseM.rotation.x = Math.PI / 2;
    caseM.position.z = 0.006;
    const bul = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 8), tipMat);
    bul.rotation.x = -Math.PI / 2;
    bul.position.z = -0.021;
    const link = new THREE.Mesh(softBox(0.012, 0.007, 0.014), D);
    link.position.set(-0.001, 0, 0.008);
    rnd.add(caseM, bul, link);
    magMesh.add(rnd);
  }
  // 급탄판 (리시버 왼쪽 위, 덮개 아래) — 총에 고정
  box(0.012, 0.014, 0.07, D, -0.032, 0.032, -0.06);
  box(0.004, 0.024, 0.07, Mt, -0.039, 0.024, -0.06);
  const magRestPos = { x: -0.06, y: -0.044, z: -0.07 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 위 레일에 레드닷 ----
  addRoundRedDotOptic(group, 0.092, 0.0, false, D, mats.glass, Mt);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// PKM (사진 참고)
//  긴 프레스 리시버 + 급탄 덮개 · 앞쪽 접이식 가늠자 · 오른쪽 아래 장전손잡이
//  홈 파인 긴 총열 + 아래 가스관 · 가스 블록에 양각대 · 두 귀 달린 가늠쇠 · 홈 소염기
//  총열 위 기울어진 나무 운반 손잡이 · 아래 100발 탄통 + 오른쪽으로 올라가는 탄띠
//  검정 권총손잡이 · 큰 구멍 뚫린 스켈레톤 나무 개머리판
// ---------------------------------------------------------------------
function buildPKM(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a2f16, roughness: 0.45, metalness: 0.05 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x4f1d0c, roughness: 0.5, metalness: 0.05 });
  const khaki = new THREE.MeshStandardMaterial({ color: 0x4e5a2c, roughness: 0.6, metalness: 0.25 });
  const khakiDark = new THREE.MeshStandardMaterial({ color: 0x38411f, roughness: 0.7, metalness: 0.2 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8913f, roughness: 0.35, metalness: 0.8 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.014;

  // ---- 긴 프레스 리시버 ----
  sideShape([[-0.17, -0.034], [-0.17, 0.03], [0.14, 0.03], [0.155, 0.018], [0.155, -0.034]], [], 0.052, D);
  // 급탄 덮개 (위로 볼록, 뒤쪽 걸쇠)
  sideShape([[-0.09, 0.03], [-0.085, 0.046], [0.11, 0.046], [0.125, 0.036], [0.125, 0.03]], [], 0.054, D);
  box(0.04, 0.012, 0.022, D, 0, 0.05, 0.12); // 덮개 걸쇠
  for (const sx of [-1, 1]) {
    box(0.002, 0.004, 0.17, port, sx * 0.0272, 0.04, 0.02); // 덮개 홈
    box(0.002, 0.006, 0.26, port, sx * 0.0262, -0.012, -0.01); // 리시버 프레스 홈
    for (const [y, z] of [[-0.022, -0.15], [-0.022, -0.1], [0.012, -0.14], [-0.022, 0.08], [-0.022, 0.12], [0.012, 0.13]]) {
      add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.003, 8), Mt, sx * 0.0265, y, z, 0, 0, Math.PI / 2);
    }
  }
  // 앞쪽 접이식 가늠자 (덮개 앞)
  box(0.03, 0.02, 0.05, D, 0, 0.042, -0.125);
  const leaf = add(softBox(0.022, 0.004, 0.06), Mt, 0, 0.056, -0.125);
  leaf.rotation.x = 0.04;
  // 가늠자 판: 가운데 U자 홈(노치) — 홈 바닥 = 조준선 바로 아래, 홈 사이로 가늠쇠가 보임
  {
    const ns = new THREE.Shape();
    ns.moveTo(-0.012, 0.0);
    ns.lineTo(0.012, 0.0);
    ns.lineTo(0.012, 0.016);
    ns.lineTo(0.0032, 0.016);
    ns.lineTo(0.0032, 0.0115);
    ns.absarc(0, 0.0115, 0.0032, 0, Math.PI, true);
    ns.lineTo(-0.0032, 0.016);
    ns.lineTo(-0.012, 0.016);
    ns.closePath();
    add(new THREE.ExtrudeGeometry(ns, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }), Mt, 0, 0.054, -0.1).userData.optic = true; // 조준 구멍: 두께 압축 제외
  }
  // 오른쪽 아래 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chStem = new THREE.Mesh(softBox(0.012, 0.01, 0.014), Mt);
  chStem.position.set(0.032, 0, 0);
  const chKnob = new THREE.Mesh(softBox(0.01, 0.024, 0.016), Mt);
  chKnob.position.set(0.04, -0.008, 0);
  chargingHandle.add(chStem, chKnob);
  const handleRestZ = -0.06;
  chargingHandle.position.set(0, -0.016, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.006, 0.12, port, 0.0265, -0.016, -0.03);

  // ---- 홈 파인 긴 총열 + 가스관 ----
  const bStart = -0.17;
  const bEnd = -0.9;
  cylZ(0.0115, 0.0105, bStart - bEnd, Mt, 0, axisY, (bStart + bEnd) / 2, 14);
  for (let i = 0; i < 6; i++) { // 총열 앞쪽 홈 (fluting)
    const a = (i / 6) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.0025, 0.0025, 0.2), port, Math.cos(a) * 0.0108, axisY + Math.sin(a) * 0.0108, -0.36);
  }
  cylZ(0.0145, 0.0145, 0.03, D, 0, axisY, bStart - 0.02, 14); // 총열 고정 고리
  cylZ(0.009, 0.009, 0.34, D, 0, axisY - 0.026, -0.36, 12); // 가스관
  for (const z of [-0.26, -0.4]) box(0.03, 0.01, 0.012, D, 0, axisY - 0.014, z); // 가스관 고정 띠
  const gbZ = -0.53;
  box(0.026, 0.048, 0.032, D, 0, axisY - 0.012, gbZ); // 가스 블록

  // ---- 가스 블록 양각대 ----
  box(0.034, 0.016, 0.026, D, 0, axisY - 0.044, gbZ + 0.01);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.013, axisY - 0.05, gbZ + 0.01);
    leg.rotation.set(0.05, 0, sx * 0.22);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.17, 8), D);
    upper.position.y = -0.085;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 8), Mt);
    lower.position.y = -0.2;
    const foot = new THREE.Mesh(softBox(0.03, 0.006, 0.016), D);
    foot.position.y = -0.247;
    const spur = new THREE.Mesh(softBox(0.004, 0.004, 0.03), D);
    spur.position.set(0, -0.17, 0.015);
    leg.add(upper, lower, foot, spur);
    group.add(leg);
  }

  // ---- 두 귀 달린 가늠쇠 + 홈 소염기 ----
  const fsZ = bEnd + 0.03;
  box(0.022, 0.024, 0.026, D, 0, axisY + 0.004, fsZ);
  sideShape([[fsZ - 0.012, axisY + 0.012], [fsZ + 0.012, axisY + 0.012], [fsZ + 0.008, axisY + 0.03], [fsZ - 0.008, axisY + 0.03]], [], 0.014, D);
  for (const sx of [-1, 1]) box(0.003, 0.034, 0.014, D, sx * 0.0085, axisY + 0.042, fsZ);
  box(0.0035, 0.026, 0.0035, Mt, 0, axisY + 0.039, fsZ); // 기둥 (끝 = 조준선 y 0.066)
  cylZ(0.0125, 0.0125, 0.055, D, 0, axisY, bEnd - 0.022, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.036), port, Math.cos(a) * 0.0124, axisY + Math.sin(a) * 0.0124, bEnd - 0.026);
    slot.rotation.z = a;
  }
  const muzzleZ = bEnd - 0.05;

  // ---- 총열 위 기울어진 나무 운반 손잡이 (뒤쪽이 높게, 조준선 가리지 않게 오른쪽으로 눕힘) ----
  const cz0 = bStart - 0.03;
  cylZ(0.0165, 0.0165, 0.03, D, 0, axisY, cz0, 14); // 총열 고리
  const carry = new THREE.Group();
  carry.position.set(0, axisY, cz0);
  carry.rotation.z = -0.85;
  group.add(carry);
  const cArm = add(softBox(0.012, 0.04, 0.012), D, 0, 0.032, 0.006, 0.3, 0, 0, carry);
  const cWood = add(softBox(0.022, 0.024, 0.12), wood, 0, 0.06, 0.062, -0.38, 0, 0, carry);
  const cCap = add(softBox(0.024, 0.028, 0.01), D, 0, 0.038, 0.004, -0.38, 0, 0, carry);
  for (const sx of [-1, 1]) add(softBox(0.002, 0.004, 0.1), woodDark, sx * 0.0112, 0.06, 0.062, -0.38, 0, 0, carry);
  cArm.userData.c = cWood.userData.c = cCap.userData.c = 1;

  // ---- 아래 100발 탄통 + 오른쪽 탄띠 ----
  const magMesh = new THREE.Group();
  // 100발 탄통: 총열 방향으로 긴 상자가 리시버 아래 똑바로 매달림 (사진 참고)
  //  옆면에 가로로 긴 볼록 패널 3줄 · 뒤쪽 세로 걸쇠 · 위 뚜껑 경계선
  const boxR = new THREE.Group(); // 세로축 기준 90° 돌림 (긴 면이 옆으로)
  boxR.rotation.y = Math.PI / 2;
  magMesh.add(boxR);
  const bL = 0.18; // 길이 (z)
  const bH = 0.12; // 높이 (y)
  const bW = 0.07; // 두께 (x)
  box(bW, bH, bL, khaki, 0, -bH / 2 - 0.004, 0, 0, boxR);
  box(bW + 0.002, 0.004, bL + 0.002, khakiDark, 0, -0.016, 0, 0, boxR); // 뚜껑 경계선
  box(bW - 0.01, 0.006, bL - 0.012, khakiDark, 0, -0.002, 0, 0, boxR); // 뚜껑
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(softBox(0.004, 0.018, bL - 0.04), khaki);
      rib.position.set(sx * (bW / 2 + 0.001), -0.036 - r * 0.03, -0.008);
      boxR.add(rib);
    }
    const clasp = new THREE.Mesh(softBox(0.004, 0.06, 0.012), D); // 뒤쪽 세로 걸쇠
    clasp.position.set(sx * (bW / 2 + 0.002), -0.058, bL / 2 - 0.016);
    const claspTop = new THREE.Mesh(softBox(0.006, 0.01, 0.016), D);
    claspTop.position.set(sx * (bW / 2 + 0.003), -0.018, bL / 2 - 0.016);
    boxR.add(clasp, claspTop);
  }
  const handle = new THREE.Mesh(softBox(0.008, 0.004, 0.06), D); // 뚜껑 손잡이
  handle.position.set(-0.02, 0.002, 0);
  boxR.add(handle);
  const hook = new THREE.Mesh(softBox(0.03, 0.018, 0.03), D); // 리시버 걸이
  hook.position.set(0, 0.01, 0.0);
  magMesh.add(hook);
  // 탄띠: 탄통 위 왼쪽에서 리시버 왼쪽을 따라 올라가 급탄구(덮개 아래)로 들어감
  //  탄은 총열과 평행(탄두가 총구 쪽), 링크로 이어져 세로로 쌓임 (magMesh 기준 좌표)
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.35, metalness: 0.8 });
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const inward = t > 0.7 ? (t - 0.7) * 0.05 : 0;
    const rnd = new THREE.Group();
    rnd.position.set(-0.042 + inward, 0.006 + t * 0.07, 0.02); // 왼쪽
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0054, 0.04, 8), brass);
    caseM.rotation.x = Math.PI / 2;
    caseM.position.z = 0.006;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 8), brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.z = 0.027;
    const bul = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 8), tipMat);
    bul.rotation.x = -Math.PI / 2;
    bul.position.z = -0.023;
    const link = new THREE.Mesh(softBox(0.012, 0.007, 0.016), D);
    link.position.set(-0.001, 0, 0.008);
    rnd.add(caseM, rim, bul, link);
    magMesh.add(rnd);
  }
  // 급탄구 (리시버 왼쪽 위, 덮개 아래) — 총에 고정
  box(0.012, 0.014, 0.07, D, -0.03, 0.034, -0.03);
  box(0.004, 0.024, 0.07, Mt, -0.037, 0.026, -0.03);
  const magRestPos = { x: 0.008, y: -0.036, z: -0.04 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 방아쇠울 · 방아쇠 · 검정 권총손잡이 ----
  sideShape([[0.04, -0.034], [0.11, -0.034], [0.112, -0.044], [0.1, -0.066], [0.046, -0.066], [0.038, -0.052]],
    [[[0.048, -0.038], [0.104, -0.038], [0.094, -0.06], [0.052, -0.06]]], 0.012, D);
  box(0.005, 0.022, 0.007, Mt, 0, -0.046, 0.072, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.032, 0.13);
  gripTilt.rotation.x = -0.28;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.022, 0.0], [0.026, -0.05], [0.026, -0.1], [0.02, -0.11], [-0.018, -0.11], [-0.022, -0.06]], [], 0.032, P, 0, gripTilt, 0.006);
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.006, 0.006), Mt);
    d.position.set(sx * 0.0165, -0.03 - i * 0.012, -0.01 + j * 0.01);
    d.rotation.x = Math.PI / 4;
    gripTilt.add(d);
  }

  // ---- 큰 구멍 뚫린 스켈레톤 나무 개머리판 ----
  box(0.04, 0.054, 0.02, D, 0, -0.002, 0.16); // 결합부
  sideShape([
    [0.16, 0.026], [0.45, 0.022], [0.462, 0.014], [0.465, -0.11], [0.45, -0.116], [0.42, -0.11], [0.3, -0.07], [0.16, -0.032]
  ], [
    [[0.22, 0.004], [0.4, 0.0], [0.41, -0.012], [0.41, -0.07], [0.395, -0.082], [0.33, -0.06], [0.22, -0.024]]
  ], 0.044, wood, 0, group, 0.008);
  box(0.046, 0.128, 0.01, D, 0, -0.046, 0.468); // 뒤판
  add(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 8), Mt, 0, 0.026, 0.45); // 뒤판 위 핀
  for (const sx of [-1, 1]) box(0.002, 0.003, 0.2, woodDark, sx * 0.0222, 0.012, 0.32);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// M249 SAW (사진 참고)
//  긴 총열 + 소염기 · 총열 위 접이식 운반 손잡이 · 가늠쇠 · 총열 아래 가스 실린더 · 펼친 양각대
//  질감 패널이 붙은 총열덮개 · 리시버 + 급탄 덮개(뒤 가늠자) · 오른쪽 장전손잡이
//  아래 매달린 둥근 탄약통 · 권총손잡이 · 접이식 관형 개머리판
// ---------------------------------------------------------------------
function buildM249(group, mats) {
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.014;

  // ---- 리시버 + 급탄 덮개 ----
  sideShape([[-0.13, -0.03], [-0.13, 0.034], [0.15, 0.034], [0.16, 0.024], [0.16, -0.03]], [], 0.058, D);
  sideShape([[-0.06, 0.034], [-0.06, 0.05], [-0.04, 0.058], [0.13, 0.058], [0.14, 0.048], [0.14, 0.034]], [], 0.06, D); // 급탄 덮개
  for (const sx of [-1, 1]) {
    box(0.002, 0.004, 0.18, port, sx * 0.0302, 0.046, 0.04);
    for (const z of [-0.1, 0.0, 0.12]) add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 8), Mt, sx * 0.0292, 0.0, z, 0, 0, Math.PI / 2);
  }
  box(0.034, 0.012, 0.03, D, 0, 0.064, -0.06); // 덮개 걸쇠 / 레일 블록
  box(0.004, 0.02, 0.006, Mt, -0.031, -0.014, 0.1); // 탄피 배출 (왼쪽 아래)
  // 뒤 가늠자 (급탄 덮개 뒤쪽)
  // 구멍 뚫린 가늠자(피프) — 구멍 중심 = 조준선 y 0.072, 구멍 너머로 가늠쇠가 보임
  box(0.03, 0.01, 0.026, D, 0, 0.062, 0.11);
  {
    const ps = new THREE.Shape();
    ps.moveTo(-0.014, 0.0);
    ps.lineTo(0.014, 0.0);
    ps.lineTo(0.014, 0.012);
    ps.lineTo(0.011, 0.026);
    ps.lineTo(-0.011, 0.026);
    ps.lineTo(-0.014, 0.012);
    ps.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0.072 - 0.064, 0.0068, 0, Math.PI * 2, true);
    ps.holes.push(hole);
    const pg = new THREE.ExtrudeGeometry(ps, { depth: 0.005, bevelEnabled: false, curveSegments: 20 });
    add(pg, D, 0, 0.064, 0.112).userData.optic = true; // 조준 구멍: 두께 압축 제외
  }
  for (const sx of [-1, 1]) box(0.004, 0.024, 0.016, D, sx * 0.017, 0.072, 0.112); // 보호 귀
  // 오른쪽 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(softBox(0.022, 0.012, 0.026), D);
  chK.position.set(0.04, 0, 0);
  chargingHandle.add(chK);
  const handleRestZ = -0.04;
  chargingHandle.position.set(0, 0.004, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.006, 0.14, port, 0.0302, 0.004, -0.02);

  // ---- 질감 총열덮개 ----
  box(0.06, 0.05, 0.16, D, 0, 0.006, -0.21);
  for (const sx of [-1, 1]) {
    box(0.002, 0.032, 0.11, P, sx * 0.0302, 0.004, -0.21);
    for (let i = 0; i < 8; i++) box(0.0025, 0.03, 0.004, Mt, sx * 0.0305, 0.004, -0.255 + i * 0.013);
  }
  box(0.05, 0.02, 0.04, D, 0, -0.03, -0.29); // 가스 블록 받침

  // ---- 총열 · 가스 실린더 · 운반 손잡이 · 가늠쇠 · 소염기 ----
  const bz0 = -0.29;
  cylZ(0.0115, 0.0105, 0.44, Mt, 0, axisY, bz0 - 0.22, 14);
  cylZ(0.009, 0.009, 0.2, D, 0, axisY - 0.026, bz0 - 0.1, 12); // 가스 실린더
  box(0.022, 0.034, 0.026, D, 0, axisY - 0.012, bz0 - 0.2); // 가스 블록
  // 운반 손잡이 (총열 고리에서 오른쪽 대각선 위로 눕힘)
  cylZ(0.016, 0.016, 0.032, D, 0, axisY, bz0 - 0.03, 14); // 총열 고리
  const carry = new THREE.Group();
  carry.position.set(0, axisY, bz0 - 0.03);
  carry.rotation.z = -0.75; // 위쪽이 오른쪽(+x)으로 기울어짐
  group.add(carry);
  const arm = new THREE.Mesh(softBox(0.014, 0.05, 0.016), D);
  arm.position.set(0, 0.038, 0);
  const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.085, 12), P);
  hg.rotation.x = Math.PI / 2;
  hg.position.set(0, 0.066, 0.012);
  const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 12), D);
  cap1.rotation.x = Math.PI / 2;
  cap1.position.set(0, 0.066, -0.032);
  const cap2 = cap1.clone();
  cap2.position.z = 0.056;
  carry.add(arm, hg, cap1, cap2);
  // 가늠쇠
  const fsZ = bz0 - 0.36;
  // 가늠쇠: 원형 후드(링) + 가운데 기둥 (사진 참고)
  box(0.024, 0.024, 0.022, D, 0, axisY + 0.006, fsZ);
  sideShape([[fsZ - 0.012, axisY + 0.016], [fsZ + 0.012, axisY + 0.016], [fsZ + 0.008, axisY + 0.046], [fsZ - 0.008, axisY + 0.046]], [], 0.014, D);
  add(new THREE.TorusGeometry(0.0135, 0.0032, 10, 22), D, 0, axisY + 0.06, fsZ);
  add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.014, 22, 1, true), D, 0, axisY + 0.06, fsZ, Math.PI / 2, 0, 0);
  box(0.0035, 0.016, 0.0035, Mt, 0, axisY + 0.054, fsZ); // 기둥 (끝 = 조준선)
  // 소염기
  cylZ(0.012, 0.012, 0.05, D, 0, axisY, bz0 - 0.465, 14);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.034), port, Math.cos(a) * 0.012, axisY + Math.sin(a) * 0.012, bz0 - 0.47);
    slot.rotation.z = a;
  }
  const muzzleZ = bz0 - 0.49;

  // ---- 펼친 양각대 ----
  const bpZ = bz0 - 0.26;
  box(0.03, 0.016, 0.026, D, 0, axisY - 0.04, bpZ);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.012, axisY - 0.046, bpZ);
    leg.rotation.set(-0.08, 0, sx * 0.2);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.15, 8), D);
    upper.position.y = -0.075;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 8), Mt);
    lower.position.y = -0.18;
    const foot = new THREE.Mesh(softBox(0.026, 0.006, 0.014), D);
    foot.position.y = -0.222;
    leg.add(upper, lower, foot);
    group.add(leg);
  }

  // ---- 아래 매달린 초록 탄약통 (각진 상자 · 앞 아래 모서리 비스듬) ----
  const magMesh = new THREE.Group();
  const odGreen = new THREE.MeshStandardMaterial({ color: 0x3e4a3b, roughness: 0.7, metalness: 0.15 });
  const odDark = new THREE.MeshStandardMaterial({ color: 0x2c3529, roughness: 0.75, metalness: 0.1 });
  // 상자 방향: 세로축 90° + 가로축(옆) 기준 180° 뒤집기 (상자 가운데를 중심으로)
  const boxFlip = new THREE.Group();
  boxFlip.position.y = -0.078;
  boxFlip.rotation.x = Math.PI;
  magMesh.add(boxFlip);
  const boxG = new THREE.Group();
  boxG.position.y = 0.078;
  boxG.rotation.y = Math.PI / 2; // 세로축 기준 180° 더 돌림
  boxFlip.add(boxG);
  sideShape([[-0.075, 0.0], [0.07, 0.0], [0.074, -0.012], [0.074, -0.15], [0.062, -0.156], [-0.03, -0.156], [-0.082, -0.09], [-0.082, -0.012]], [], 0.092, odGreen, 0, boxG, 0.008);
  // 뚜껑 경계선 · 옆 보강 홈 · 걸쇠
  for (const sx of [-1, 1]) {
    const lid = new THREE.Mesh(softBox(0.002, 0.003, 0.15), odDark);
    lid.position.set(sx * 0.0465, -0.022, 0.0);
    const rib = new THREE.Mesh(softBox(0.002, 0.09, 0.004), odDark);
    rib.position.set(sx * 0.0465, -0.085, 0.03);
    const rib2 = rib.clone();
    rib2.position.z = -0.02;
    boxG.add(lid, rib, rib2);
  }
  const latch = new THREE.Mesh(softBox(0.03, 0.022, 0.006), odDark);
  latch.position.set(0, -0.03, 0.077);
  boxG.add(latch);
  // 탄띠: 상자 위에서 리시버 왼쪽을 따라 올라가 급탄판으로 들어감
  //  탄은 총열과 평행(탄두가 총구 쪽), 링크로 이어져 세로로 쌓임 (magMesh 기준 좌표)
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.3, metalness: 0.85 });
  const tip = new THREE.MeshStandardMaterial({ color: 0xb8703a, roughness: 0.35, metalness: 0.8 });
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const inward = t > 0.7 ? (t - 0.7) * 0.05 : 0; // 위쪽은 급탄판으로 휘어 들어감
    const rnd = new THREE.Group();
    rnd.position.set(0.021 + inward, 0.006 + t * 0.07, 0.02);
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0046, 0.03, 8), brass);
    caseM.rotation.x = Math.PI / 2;
    caseM.position.z = 0.004;
    const bul = new THREE.Mesh(new THREE.ConeGeometry(0.0036, 0.014, 8), tip);
    bul.rotation.x = -Math.PI / 2;
    bul.position.z = -0.018;
    const link = new THREE.Mesh(softBox(0.0105, 0.006, 0.012), D);
    link.position.set(-0.001, 0, 0.006);
    rnd.add(caseM, bul, link);
    magMesh.add(rnd);
  }
  // 급탄판 (리시버 왼쪽 위, 덮개 아래) — 총에 고정
  box(0.012, 0.014, 0.06, D, -0.034, 0.036, -0.035);
  box(0.004, 0.022, 0.06, Mt, -0.04, 0.03, -0.035);
  // M249 탄약통은 몸통 왼쪽 아래(급탄구 쪽)에 매달림
  const magRestPos = { x: -0.06, y: -0.036, z: -0.05 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 방아쇠울 · 권총손잡이 ----
  sideShape([[0.06, -0.03], [0.13, -0.03], [0.132, -0.04], [0.12, -0.062], [0.066, -0.062], [0.058, -0.048]],
    [[[0.068, -0.034], [0.124, -0.034], [0.114, -0.056], [0.072, -0.056]]], 0.012, D);
  box(0.005, 0.022, 0.007, Mt, 0, -0.042, 0.095, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.028, 0.15);
  gripTilt.rotation.x = -0.34;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.028, -0.04], [0.026, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.02, -0.075], [-0.027, -0.062], [-0.02, -0.05], [-0.024, -0.02]
  ], [], 0.034, P, 0, gripTilt, 0.006);

  // ---- 접이식 관형 개머리판 ----
  box(0.04, 0.05, 0.02, D, 0, 0.0, 0.168);
  cylZ(0.008, 0.008, 0.26, D, 0, 0.012, 0.3, 12);
  const brace = add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.27, 10), D, 0, -0.04, 0.3, Math.PI / 2 - 0.22, 0, 0);
  brace.userData.b = 1;
  box(0.03, 0.12, 0.02, P, 0, -0.04, 0.43); // 뒤판
  box(0.03, 0.02, 0.05, D, 0, 0.016, 0.415);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// KRISS Vector (사진 참고)
//  검정 상부(긴 위 레일 · 앞뒤 접이식 가늠자 · 왼쪽 장전손잡이) · 긴 검정 소음기
//  탄색 하부: 앞으로 비스듬히 꺾인 탄창 하우징 + 일체형 각진 방아쇠울 · 검정 손잡이
//  손잡이 뒤 큰 상자형 하우징 · 각진 접이식 개머리판 · 위 레일에 레드닷
// ---------------------------------------------------------------------
function buildVector(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const fde = new THREE.MeshStandardMaterial({ color: 0x9a8668, roughness: 0.75, metalness: 0.05 });
  const fdeDark = new THREE.MeshStandardMaterial({ color: 0x7f6d52, roughness: 0.8, metalness: 0.05 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.012;

  // ---- 검정 상부 ----
  sideShape([[-0.13, -0.002], [-0.13, 0.034], [-0.12, 0.042], [0.13, 0.042], [0.14, 0.034], [0.14, -0.01], [0.11, -0.018], [-0.13, -0.014]], [], 0.05, P);
  box(0.024, 0.008, 0.27, D, 0, 0.046, 0.0);
  for (let i = 0; i < 19; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.052, -0.125 + i * 0.0137);
  for (const sx of [-1, 1]) for (const [y, z] of [[0.02, -0.1], [0.02, 0.0], [0.02, 0.1], [-0.006, 0.05]]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 8), Mt, sx * 0.0252, y, z, 0, 0, Math.PI / 2);
  box(0.003, 0.016, 0.05, port, 0.0255, 0.018, 0.0); // 배출구
  // 접이식 가늠쇠 (앞) · 가늠자 (뒤) — 세운 상태
  for (const z of [-0.12, 0.12]) {
    box(0.02, 0.008, 0.018, D, 0, 0.054, z);
    for (const sx of [-1, 1]) box(0.003, 0.018, 0.01, D, sx * 0.007, 0.066, z);
  }
  box(0.003, 0.014, 0.003, Mt, 0, 0.064, -0.12);
  add(new THREE.TorusGeometry(0.0035, 0.0014, 6, 10), Mt, 0, 0.068, 0.12);
  // 왼쪽 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(softBox(0.018, 0.01, 0.024), D);
  chK.position.set(-0.034, 0, 0);
  chargingHandle.add(chK);
  const handleRestZ = -0.08;
  chargingHandle.position.set(0, 0.012, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.004, 0.1, port, -0.0255, 0.012, -0.05);

  // ---- 긴 검정 소음기 ----
  cylZ(0.022, 0.022, 0.28, P, 0, axisY, -0.27, 22);
  cylZ(0.0205, 0.022, 0.008, D, 0, axisY, -0.412, 22);
  cylZ(0.0225, 0.0225, 0.012, D, 0, axisY, -0.136, 22);
  const muzzleZ = -0.416;

  // ---- 탄색 하부: 비스듬히 꺾인 탄창 하우징 + 각진 방아쇠울 ----
  sideShape([
    [-0.13, -0.012], [0.03, -0.012], [0.06, -0.03], [0.07, -0.03], [0.065, -0.042], [0.03, -0.042], [-0.02, -0.16], [-0.065, -0.16], [-0.07, -0.15],
    [-0.105, -0.06], [-0.13, -0.04]
  ], [[[-0.015, -0.05], [0.02, -0.05], [-0.012, -0.12], [-0.04, -0.12]]], 0.05, fde, 0, group, 0.006);
  for (const sx of [-1, 1]) {
    box(0.002, 0.004, 0.05, fdeDark, sx * 0.0252, -0.03, -0.1); // 앞쪽 홈
    const slot = add(softBox(0.002, 0.05, 0.006), fdeDark, sx * 0.0252, -0.11, -0.06);
    slot.rotation.x = -0.45;
  }
  // 아래 각진 방아쇠울 (손잡이까지 이어짐)
  sideShape([[0.03, -0.042], [0.11, -0.042], [0.105, -0.05], [0.04, -0.05], [-0.015, -0.155], [-0.025, -0.15]], [], 0.014, fde);
  box(0.005, 0.02, 0.006, Mt, 0, -0.028, 0.06, 0.2);
  // 탄창 (하우징 아래로 살짝 나옴)
  const magMesh = new THREE.Group();
  const magBody = add(softBox(0.028, 0.03, 0.04), P, 0, -0.012, 0, 0, 0, 0, magMesh);
  magBody.rotation.x = -0.45;
  box(0.032, 0.008, 0.046, D, 0, -0.026, 0.004, 0, magMesh);
  const magRestPos = { x: 0, y: -0.148, z: -0.042 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 검정 손잡이 + 뒤 상자형 하우징 ----
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.016, 0.1);
  gripTilt.rotation.x = -0.18;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.022, 0.0], [0.026, -0.05], [0.024, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.022, -0.06]], [], 0.032, P, 0, gripTilt, 0.006);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0325, 0.002, 0.03), Mt);
    r.position.set(0, -0.025 - i * 0.012, 0.002);
    gripTilt.add(r);
  }
  sideShape([[0.13, -0.015], [0.2, -0.015], [0.21, -0.03], [0.21, -0.1], [0.19, -0.12], [0.14, -0.12], [0.13, -0.1]], [], 0.05, P);
  for (const sx of [-1, 1]) box(0.002, 0.06, 0.04, Mt, sx * 0.0252, -0.068, 0.17);

  // ---- 각진 접이식 개머리판 ----
  box(0.03, 0.024, 0.02, D, 0, 0.026, 0.15); // 힌지
  sideShape([
    [0.16, 0.04], [0.29, 0.04], [0.3, 0.032], [0.36, -0.06], [0.36, -0.1], [0.344, -0.104], [0.336, -0.07], [0.29, -0.0], [0.27, 0.02], [0.16, 0.02]
  ], [], 0.03, P);
  box(0.03, 0.05, 0.01, mats.rubber || P, 0, -0.082, 0.36);

  // ---- 위 레일에 레드닷 ----
  addRoundRedDotOptic(group, 0.092, 0.0, false, D, mats.glass, Mt);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// HK MP5 (사진 참고)
//  프레스 리시버(옆 홈 · 위 장전관) · 왼쪽 앞 장전손잡이 · 뒤 드럼 가늠자 · 앞 링 가늠쇠 후드
//  가는 총열덮개 · 트라이러그 총구 + 널링 링 · 하부(방아쇠 뭉치 · 빨간 조정간 표시 · 레버)
//  권총손잡이 + 방아쇠울 · 휜 30발 탄창 · 접이식 스켈레톤 개머리판(멜빵 고리)
// ---------------------------------------------------------------------
function buildMP5(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const red = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.008;

  // ---- 프레스 리시버 + 위 장전관 ----
  sideShape([[-0.13, -0.006], [-0.13, 0.03], [0.12, 0.03], [0.13, 0.024], [0.13, -0.006]], [], 0.044, D);
  cylZ(0.012, 0.012, 0.22, D, 0, 0.036, -0.13, 14); // 장전관 (앞으로)
  for (const sx of [-1, 1]) {
    box(0.003, 0.006, 0.12, port, sx * 0.0222, 0.012, 0.03); // 옆 긴 홈
    box(0.002, 0.003, 0.24, Mt, sx * 0.0222, 0.024, 0.0);
    for (const z of [-0.06, 0.09]) add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.003, 8), Mt, sx * 0.0225, -0.0, z, 0, 0, Math.PI / 2);
  }
  box(0.003, 0.014, 0.05, port, 0.0225, 0.012, -0.02); // 배출구
  // 왼쪽 앞 장전손잡이 (장전관을 따라 앞뒤로)
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.012, 12), Mt);
  chK.position.set(-0.016, 0.006, 0);
  const chS = new THREE.Mesh(softBox(0.012, 0.006, 0.008), Mt);
  chS.position.set(-0.01, 0.0, 0);
  chargingHandle.add(chK, chS);
  const handleRestZ = -0.17;
  chargingHandle.position.set(0, 0.042, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.004, 0.08, port, -0.0122, 0.04, -0.14); // 장전손잡이 홈
  // 뒤 드럼 가늠자
  box(0.026, 0.012, 0.024, D, 0, 0.034, 0.11);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 14), Mt, 0, 0.052, 0.112);
  add(new THREE.TorusGeometry(0.0035, 0.0014, 6, 10), D, 0, 0.066, 0.106);
  // 앞 링 가늠쇠 후드 (장전관 끝)
  const fsZ = -0.25;
  box(0.022, 0.036, 0.018, D, 0, 0.032, fsZ);
  add(new THREE.TorusGeometry(0.012, 0.003, 8, 16), D, 0, 0.064, fsZ);
  box(0.003, 0.014, 0.003, Mt, 0, 0.06, fsZ);

  // ---- 가는 총열덮개 ----
  box(0.042, 0.042, 0.13, P, 0, -0.004, -0.19);
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.003, 8), Mt, sx * 0.0212, 0.006, -0.245, 0, 0, Math.PI / 2);

  // ---- 트라이러그 총구 + 널링 링 ----
  cylZ(0.0095, 0.0095, 0.05, Mt, 0, axisY, -0.28, 12);
  cylZ(0.013, 0.013, 0.018, D, 0, axisY, -0.27, 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.0018, 0.0018, 0.016), Mt, Math.cos(a) * 0.013, axisY + Math.sin(a) * 0.013, -0.27);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    add(softBox(0.006, 0.006, 0.016), D, Math.cos(a) * 0.012, axisY + Math.sin(a) * 0.012, -0.292); // 트라이러그
  }
  cylZ(0.011, 0.011, 0.04, D, 0, axisY, -0.32, 14);
  for (const sx of [-1, 1]) box(0.004, 0.012, 0.016, port, sx * 0.011, axisY, -0.322);
  const muzzleZ = -0.34;

  // ---- 하부 (방아쇠 뭉치) + 빨간 조정간 표시 ----
  sideShape([[-0.06, -0.006], [0.1, -0.006], [0.1, -0.032], [0.06, -0.036], [-0.06, -0.036]], [], 0.044, D);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(0.001, 0.003, 0.03 - i * 0.008, red, sx * 0.0222, -0.012 - i * 0.008, 0.02);
    const lever = add(softBox(0.003, 0.004, 0.026), Mt, sx * 0.0235, -0.016, 0.038);
    lever.rotation.x = -0.7;
  }
  // 탄창 삽입구 + 멈치 레버
  box(0.034, 0.03, 0.05, D, 0, -0.02, -0.09);
  box(0.03, 0.006, 0.014, Mt, 0, -0.03, -0.058);
  // 방아쇠울 + 방아쇠
  sideShape([[0.0, -0.036], [0.064, -0.036], [0.068, -0.046], [0.058, -0.064], [0.006, -0.064], [0.0, -0.054]],
    [[[0.008, -0.04], [0.058, -0.04], [0.054, -0.058], [0.012, -0.058]]], 0.01, D);
  box(0.005, 0.02, 0.006, Mt, 0, -0.045, 0.03, 0.25);
  // 권총손잡이
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.034, 0.082);
  gripTilt.rotation.x = -0.32;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.022, 0.0], [0.026, -0.05], [0.026, -0.098], [0.02, -0.108], [-0.016, -0.108], [-0.022, -0.06]], [], 0.032, P, 0, gripTilt, 0.006);

  // ---- 휜 30발 탄창 ----
  const magMesh = new THREE.Group();
  const fr = [];
  const bk = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const a = 0.32 * t * t;
    const cy = -0.16 * t;
    const cz = -Math.sin(a) * 0.08 * t;
    fr.push([cz - 0.019 * Math.cos(a), cy - 0.019 * Math.sin(a)]);
    bk.push([cz + 0.019 * Math.cos(a), cy + 0.019 * Math.sin(a)]);
  }
  sideShape([...fr, ...bk.reverse()], [], 0.024, Mt, 0, magMesh);
  box(0.026, 0.008, 0.042, D, 0, -0.164, -0.026, -0.32, magMesh);
  const magRestPos = { x: 0, y: -0.034, z: -0.09 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 접이식 스켈레톤 개머리판 ----
  box(0.044, 0.05, 0.03, D, 0, 0.004, 0.142); // 개머리판 받침
  add(new THREE.TorusGeometry(0.007, 0.0016, 6, 10), Mt, -0.024, 0.0, 0.14, 0, 0, Math.PI / 2); // 멜빵 고리
  sideShape([
    [0.155, 0.026], [0.36, 0.026], [0.37, 0.016], [0.37, -0.102], [0.358, -0.108], [0.34, -0.108], [0.335, -0.04], [0.28, -0.036], [0.2, -0.034], [0.155, -0.02]
  ], [
    [[0.3, 0.012], [0.35, 0.012], [0.35, -0.09], [0.344, -0.096], [0.344, -0.022], [0.3, -0.02]],
    [[0.2, 0.012], [0.28, 0.012], [0.28, -0.02], [0.2, -0.018]]
  ], 0.026, P);
  for (let i = 0; i < 5; i++) box(0.0265, 0.003, 0.006, Mt, 0, -0.01 - i * 0.02, 0.372); // 뒤 홈

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// SIG MPX (사진 참고)
//  상부(뒤 장전손잡이 · 큰 배출구 · 앞까지 이어진 긴 위 레일) · 짧은 키모드 총열덮개(구멍 줄) + 손 멈춤쇠
//  짧은 총열 + 새장형 소염기 · 하부(양손 조정간 · 방아쇠울) · 질감 손잡이
//  살짝 휜 9mm 탄창(볼록 무늬) · 막대 하나로 이어진 접이식 스켈레톤 개머리판(구멍 2개)
// ---------------------------------------------------------------------
function buildMPX(group, mats) {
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.012;

  // ---- 상부 ----
  sideShape([[-0.1, -0.004], [-0.1, 0.032], [-0.09, 0.042], [0.11, 0.042], [0.12, 0.032], [0.12, -0.004]], [], 0.05, D);
  box(0.003, 0.018, 0.05, port, 0.026, 0.016, -0.02); // 큰 배출구
  box(0.002, 0.008, 0.03, Mt, 0.0272, 0.016, -0.02);
  for (const sx of [-1, 1]) box(0.002, 0.003, 0.18, port, sx * 0.0252, 0.032, 0.0);
  // 뒤 장전손잡이 (T자)
  const chargingHandle = new THREE.Group();
  const chBar = new THREE.Mesh(softBox(0.046, 0.008, 0.012), Mt);
  const chStem = new THREE.Mesh(softBox(0.012, 0.007, 0.028), Mt);
  chStem.position.z = -0.014;
  chargingHandle.add(chBar, chStem);
  const handleRestZ = 0.124;
  chargingHandle.position.set(0, 0.036, handleRestZ);
  group.add(chargingHandle);

  // ---- 짧은 키모드 총열덮개 + 긴 위 레일 ----
  const hz0 = -0.1;
  const hLen = 0.2;
  box(0.052, 0.054, hLen, D, 0, axisY + 0.004, hz0 - hLen / 2);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = hz0 - 0.02 - i * 0.022;
      box(0.003, 0.008, 0.012, port, sx * 0.0262, axisY + 0.014, z); // 위 구멍 줄
      box(0.003, 0.006, 0.012, port, sx * 0.0262, axisY - 0.008, z); // 아래 구멍 줄
      add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 10), port, sx * 0.0262, axisY + 0.014, z - 0.006, 0, 0, Math.PI / 2);
    }
  }
  box(0.024, 0.008, 0.32, D, 0, 0.046, -0.03 - 0.07); // 위 레일 (상부~덮개 끝)
  for (let i = 0; i < 23; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.052, 0.11 - i * 0.0137);
  // 손 멈춤쇠 (덮개 앞쪽 아래)
  const stop = add(softBox(0.014, 0.03, 0.012), D, 0, axisY - 0.034, hz0 - hLen + 0.02);
  stop.rotation.x = 0.35;

  // ---- 짧은 총열 + 새장형 소염기 ----
  cylZ(0.009, 0.009, 0.03, Mt, 0, axisY, hz0 - hLen - 0.015, 12);
  const fhZ = hz0 - hLen - 0.045;
  cylZ(0.0115, 0.0115, 0.032, D, 0, axisY, fhZ, 14);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.02), port, Math.cos(a) * 0.0114, axisY + Math.sin(a) * 0.0114, fhZ - 0.003);
    slot.rotation.z = a;
  }
  const muzzleZ = fhZ - 0.018;

  // ---- 하부 ----
  sideShape([[-0.08, -0.004], [0.11, -0.004], [0.11, -0.032], [0.06, -0.032], [0.04, -0.036], [-0.02, -0.036], [-0.025, -0.06], [-0.075, -0.06], [-0.082, -0.03]], [], 0.048, D);
  for (const sx of [-1, 1]) {
    box(0.004, 0.006, 0.022, Mt, sx * 0.027, -0.014, 0.06, 0.3);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 10), Mt, sx * 0.026, -0.014, 0.07, 0, 0, Math.PI / 2);
  }
  box(0.004, 0.014, 0.012, Mt, 0.026, -0.02, -0.01); // 탄창 멈치
  sideShape([[0.0, -0.032], [0.07, -0.032], [0.075, -0.042], [0.064, -0.06], [0.008, -0.06], [0.0, -0.05]],
    [[[0.008, -0.036], [0.064, -0.036], [0.06, -0.054], [0.012, -0.054]]], 0.01, D);
  box(0.005, 0.02, 0.006, Mt, 0, -0.04, 0.03, 0.2);
  // 질감 손잡이
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.03, 0.09);
  gripTilt.rotation.x = -0.36;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.03, -0.015], [0.028, -0.06], [0.031, -0.095], [0.022, -0.108], [-0.016, -0.106], [-0.02, -0.07], [-0.024, -0.025]
  ], [], 0.032, P, 0, gripTilt, 0.006);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.0335, 0.004, 0.004), Mt);
    d.position.set(0, -0.03 - i * 0.013, -0.008 + j * 0.01);
    gripTilt.add(d);
  }

  // ---- 살짝 휜 9mm 탄창 (볼록 무늬) ----
  const magMesh = new THREE.Group();
  const fr = [];
  const bk = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = 0.26 * t * t;
    const cy = -0.16 * t;
    const cz = -Math.sin(a) * 0.08 * t;
    fr.push([cz - 0.02 * Math.cos(a), cy - 0.02 * Math.sin(a)]);
    bk.push([cz + 0.02 * Math.cos(a), cy + 0.02 * Math.sin(a)]);
  }
  sideShape([...fr, ...bk.reverse()], [], 0.026, P, 0, magMesh);
  for (const sx of [-1, 1]) for (let r = 0; r < 10; r++) for (let c = 0; c < 2; c++) {
    const t = 0.1 + r * 0.08;
    const a = 0.26 * t * t;
    const dimple = add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 8), Mt, sx * 0.0132, -0.16 * t, -Math.sin(a) * 0.08 * t - 0.007 + c * 0.014, 0, 0, Math.PI / 2, magMesh);
    dimple.userData.d = 1;
  }
  box(0.03, 0.01, 0.046, D, 0, -0.165, -0.018, -0.24, magMesh);
  const magRestPos = { x: 0, y: -0.034, z: -0.05 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 막대 하나 + 접이식 스켈레톤 개머리판 ----
  box(0.03, 0.03, 0.018, D, 0, 0.022, 0.128); // 힌지
  cylZ(0.0075, 0.0075, 0.2, D, 0, 0.026, 0.235, 12);
  sideShape([[0.32, 0.04], [0.36, 0.04], [0.37, 0.03], [0.37, -0.1], [0.355, -0.106], [0.338, -0.1], [0.33, -0.02], [0.32, 0.01]],
    [
      [[0.341, 0.02], [0.358, 0.02], [0.358, 0.0], [0.341, 0.0]],
      [[0.345, -0.03], [0.358, -0.03], [0.356, -0.088], [0.348, -0.088]]
    ], 0.036, P);
  box(0.036, 0.14, 0.008, mats.rubber || P, 0, -0.033, 0.374);
  add(new THREE.TorusGeometry(0.006, 0.0016, 6, 10), Mt, 0, 0.004, 0.14, 0, Math.PI / 2, 0); // 멜빵 고리

  // ---- 위 레일에 RMR ----
  addRoundRedDotOptic(group, 0.092, -0.0, false, D, mats.glass, Mt);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// Barrett M82A1 (사진 참고)
//  앞까지 길게 뻗은 판형 상부 리시버(구멍 줄 · 긴 위 레일 · 오른쪽 장전손잡이 · 위 레이저 장치)
//  하부(권총손잡이 · 방아쇠울) · 큰 10발 상자 탄창 · 아래 접힌 양각대
//  긴 총열 + 화살촉 모양 2단 머즐브레이크 · 뒤쪽 기울어진 개머리 + 고리형 뒤 손잡이 + 버트패드
// ---------------------------------------------------------------------
function buildM82(group, mats) {
  const body = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.55, metalness: 0.55 });
  const bodyDark = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.6, metalness: 0.5 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.014;

  // ---- 육각 단면 상부 리시버 (위·아래 평평 · 옆면이 위아래로 꺾임) + 꺾인 면의 구멍 줄 ----
  const fZ = -0.58;
  const hexR = 0.037;            // 육각형 반지름 (가로 폭 = 2R)
  const hexSY = 1.12;            // 세로 보정 (높이 ≈ 0.072)
  const hexCY = 0.01;            // 단면 중심 높이
  const hexPrism = (z0, z1, rFront, rRear, mat) => {
    const len = z1 - z0;
    const holder = new THREE.Group();
    holder.position.set(0, hexCY, (z0 + z1) / 2);
    holder.scale.set(1, hexSY, 1);
    const geo = new THREE.CylinderGeometry(rRear, rFront, len, 6, 1);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.set(Math.PI / 2, 0, 0);
    const spin = new THREE.Group();
    spin.rotation.z = Math.PI / 2; // 뾰족한 꼭짓점을 좌우로 → 위·아래가 평평
    spin.add(m);
    holder.add(spin);
    group.add(holder);
    return holder;
  };
  // 면이 또렷하게 보이도록 평면 음영
  const bodyFlat = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.55, metalness: 0.55, flatShading: true });
  hexPrism(-0.2, 0.2, hexR, hexR, bodyFlat);
  // 앞쪽 육각 덮개: 위·아래 비스듬한 면에 실제로 뚫린 큰 구멍 (안쪽 총열이 보임)
  const hexVent = buildVentedPrism({
    sides: 6, R: hexR, len: -0.2 - fZ, mat: bodyFlat, thick: 0.003,
    holes: (k) => {
      const out = [];
      if (k === 1 || k === 5) for (let i = 0; i < 8; i++) out.push([0, 0.04 + i * 0.038, 0.017, 0.025, 0.006]);
      if (k === 2 || k === 4) for (let i = 0; i < 5; i++) out.push([0, 0.07 + i * 0.05, 0.017, 0.032, 0.007]);
      return out;
    }
  });
  hexVent.position.set(0, hexCY, -0.2);
  hexVent.scale.y = hexSY;
  hexVent.userData.optic = true; // 두께 압축 제외 (뒤 육각 몸통과 같은 폭)
  group.add(hexVent);
  hexPrism(0.2, 0.33, hexR, hexR * 0.86, bodyFlat); // 뒤로 갈수록 살짝 좁아짐
  // 앞 끝 마감판
  const capH = new THREE.Group();
  capH.position.set(0, hexCY, fZ - 0.002);
  capH.scale.set(1, hexSY, 1);
  const capM = new THREE.Mesh(new THREE.CylinderGeometry(hexR * 0.97, hexR * 0.97, 0.006, 6), bodyDark);
  capM.rotation.set(Math.PI / 2, 0, 0);
  const capS = new THREE.Group();
  capS.rotation.z = Math.PI / 2;
  capS.add(capM);
  capH.add(capS);
  group.add(capH);
  // 꺾인 면(위·아래 비스듬한 면)에 구멍 줄
  const faceHole = (sx, upper, z, len) => {
    const r = hexR;
    const uy = upper ? 1 : -1;
    // 면 중점을 중심에서 살짝 바깥으로 (구멍이 면 위에 보이도록)
    const fx = sx * 0.75 * r * 1.03;
    const fy = hexCY + uy * 0.433 * r * hexSY * 1.03;
    const hole = add(new THREE.BoxGeometry(0.016, 0.003, len), port, fx, fy, z);
    hole.rotation.z = Math.atan2(uy * 0.866 * hexSY, -sx * 0.5); // 상자의 가로축을 면 방향에 맞춤
    return hole;
  };
  void faceHole;
  for (const sx of [-1, 1]) {
    box(0.002, 0.006, 0.4, bodyDark, sx * (hexR + 0.0005), hexCY, -0.2); // 옆 꼭짓점 모서리선
  }
  // 긴 위 레일
  box(0.026, 0.01, 0.5, D, 0, 0.052, -0.17);
  for (let i = 0; i < 35; i++) box(0.028, 0.004, 0.007, Mt, 0, 0.059, 0.07 - i * 0.0137);
  // 위 레이저 장치 (레일 앞쪽)
  box(0.03, 0.022, 0.07, bodyDark, 0, 0.072, -0.39);
  add(new THREE.CircleGeometry(0.004, 10), new THREE.MeshBasicMaterial({ color: 0xff3355 }), 0, 0.074, -0.4255, 0, Math.PI, 0);
  // 오른쪽 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(softBox(0.016, 0.014, 0.03), D);
  chK.position.set(0.044, 0, 0);
  const chS = new THREE.Mesh(softBox(0.012, 0.008, 0.012), D);
  chS.position.set(0.036, 0, 0);
  chargingHandle.add(chK, chS);
  const handleRestZ = -0.05;
  chargingHandle.position.set(0, 0.026, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.006, 0.12, port, 0.0352, 0.026, -0.05);
  box(0.003, 0.018, 0.08, port, 0.0352, 0.008, 0.06); // 배출구

  // ---- 하부 + 방아쇠울 + 권총손잡이 ----
  sideShape([[-0.16, -0.028], [0.12, -0.028], [0.12, -0.05], [0.06, -0.054], [-0.03, -0.054], [-0.16, -0.05]], [], 0.06, bodyDark);
  sideShape([[0.04, -0.05], [0.11, -0.05], [0.112, -0.06], [0.098, -0.084], [0.046, -0.084], [0.038, -0.07]],
    [[[0.048, -0.054], [0.104, -0.054], [0.094, -0.078], [0.052, -0.078]]], 0.012, bodyDark);
  box(0.005, 0.022, 0.007, Mt, 0, -0.064, 0.07, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.05, 0.13);
  gripTilt.rotation.x = -0.36;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.028, -0.04], [0.026, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.02, -0.075], [-0.027, -0.062], [-0.02, -0.05], [-0.024, -0.02]
  ], [], 0.034, P, 0, gripTilt, 0.006);

  // ---- 큰 10발 상자 탄창 ----
  const magMesh = new THREE.Group();
  box(0.05, 0.13, 0.11, bodyDark, 0, -0.065, 0, 0, magMesh);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) box(0.002, 0.1, 0.006, Mt, sx * 0.0255, -0.066, -0.04 + i * 0.02, 0, magMesh);
  box(0.054, 0.012, 0.114, D, 0, -0.13, 0, 0, magMesh);
  const magRestPos = { x: 0, y: -0.05, z: -0.06 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 접힌 양각대 (판 아래) ----
  box(0.034, 0.016, 0.04, D, 0, -0.03, fZ + 0.02);
  for (const sx of [-1, 1]) {
    box(0.008, 0.008, 0.18, bodyDark, sx * 0.014, -0.038, fZ + 0.11);
    for (let i = 0; i < 6; i++) box(0.009, 0.003, 0.012, port, sx * 0.014, -0.034, fZ + 0.05 + i * 0.024);
  }
  box(0.044, 0.006, 0.02, D, 0, -0.042, fZ + 0.2); // 다리 발

  // ---- 긴 총열 + 화살촉 2단 머즐브레이크 ----
  cylZ(0.0135, 0.0125, 0.26, D, 0, axisY, fZ - 0.13, 16);
  cylZ(0.016, 0.016, 0.38, D, 0, axisY, -0.2 + (fZ + 0.2) / 2, 16); // 덮개 안 총열 (구멍으로 보임)
  for (let i = 0; i < 6; i++) cylZ(0.0185, 0.0185, 0.008, Mt, 0, axisY, -0.25 - i * 0.05, 16); // 총열 냉각 링
  const mbZ = fZ - 0.3;
  sideShape([[mbZ + 0.04, 0.0], [mbZ - 0.02, -0.022], [mbZ - 0.045, -0.018], [mbZ - 0.045, 0.018], [mbZ - 0.02, 0.022]].map(([z, y]) => [z, y + axisY]), [], 0.05, D);
  for (const sx of [-1, 1]) for (const dz of [-0.012, -0.032]) box(0.004, 0.022, 0.01, port, sx * 0.024, axisY, mbZ + dz);
  const muzzleZ = mbZ - 0.05;

  // ---- 뒤 개머리 (기울어진 버트) + 고리형 뒤 손잡이 + 버트패드 ----
  sideShape([[0.33, 0.03], [0.4, 0.034], [0.415, 0.02], [0.425, -0.09], [0.405, -0.1], [0.38, -0.06], [0.33, -0.004]], [], 0.05, body);
  // 고리형 뒤 손잡이 (개머리 아래 비스듬한 막대)
  const hook = add(softBox(0.016, 0.016, 0.21), bodyDark, 0, -0.065, 0.31);
  hook.rotation.x = -0.45;
  box(0.016, 0.05, 0.014, bodyDark, 0, -0.04, 0.22);
  box(0.054, 0.14, 0.03, P, 0, -0.034, 0.43); // 버트패드 (두꺼운 고무)
  for (let i = 0; i < 4; i++) box(0.0545, 0.003, 0.031, Mt, 0, -0.09 + i * 0.035, 0.43);

  // ---- 10배 대물 스코프 ----
  addScopeMesh(group, 0.104, -0.01, 0.29, D, Mt, 0.04);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// CheyTac M200 (탄색, 사진 참고)
//  리시버(위 레일 · 옆 긴 창 · 볼트 손잡이) · 굵은 원통 총열덮개 + 구멍 뚫린 받침 브래킷
//  덮개 앞쪽 양각대(접이 다리 · 발판) · 홈 파인 긴 총열 + 구멍 난 머즐브레이크
//  검정 상자 탄창 · 검정 권총손잡이 · 막대 2개로 이어진 스켈레톤 개머리판(볼받침 · 뒤판 · 외다리)
// ---------------------------------------------------------------------
function buildM200(group, mats) {
  const tan = new THREE.MeshStandardMaterial({ color: 0x9c8664, roughness: 0.55, metalness: 0.3 });
  const tanDark = new THREE.MeshStandardMaterial({ color: 0x7e6b50, roughness: 0.6, metalness: 0.3 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.02;

  // ---- 리시버 + 위 레일 + 옆 긴 창 ----
  sideShape([[-0.15, -0.03], [-0.15, 0.044], [0.12, 0.044], [0.14, 0.03], [0.14, -0.03]], [], 0.05, tan);
  box(0.024, 0.01, 0.24, D, 0, 0.05, -0.01);
  for (let i = 0; i < 17; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.057, -0.12 + i * 0.0137);
  for (const sx of [-1, 1]) {
    box(0.003, 0.012, 0.13, D, sx * 0.0252, 0.022, -0.04); // 옆 긴 창
    add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.003, 8), Mt, sx * 0.0255, 0.0, 0.1, 0, 0, Math.PI / 2);
  }
  // 볼트 손잡이 (오른쪽, 앞뒤로)
  const chargingHandle = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 8), Mt);
  arm.rotation.z = Math.PI / 2 - 0.5;
  arm.position.set(0.035, -0.006, 0);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 10), P);
  knob.position.set(0.054, -0.018, 0);
  chargingHandle.add(arm, knob);
  const handleRestZ = 0.08;
  chargingHandle.position.set(0, 0.026, handleRestZ);
  group.add(chargingHandle);

  // ---- 굵은 원통 총열덮개 + 받침 브래킷 ----
  const tZ0 = -0.15;
  const tLen = 0.32;
  cylZ(0.033, 0.033, tLen, tan, 0, axisY + 0.006, tZ0 - tLen / 2, 22);
  cylZ(0.035, 0.035, 0.014, D, 0, axisY + 0.006, tZ0 - 0.012, 22); // 결합 링
  cylZ(0.034, 0.034, 0.006, tanDark, 0, axisY + 0.006, tZ0 - 0.12, 22);
  box(0.003, 0.006, 0.02, port, 0.033, axisY + 0.02, tZ0 - 0.05);
  cylZ(0.03, 0.033, 0.01, tanDark, 0, axisY + 0.006, tZ0 - tLen - 0.004, 22);
  // 구멍 뚫린 받침 브래킷 (덮개 아래, 사진의 둥근 구멍 5개)
  const bz0 = tZ0 - 0.005;
  const holes = [];
  for (let i = 0; i < 5; i++) {
    const cz = bz0 - 0.03 - i * 0.026;
    const pts = [];
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; pts.push([cz + Math.cos(a) * 0.008, -0.036 + Math.sin(a) * 0.008]); }
    holes.push(pts);
  }
  sideShape([[bz0, -0.012], [bz0 - 0.17, -0.012], [bz0 - 0.18, -0.024], [bz0 - 0.15, -0.052], [bz0 - 0.01, -0.052], [bz0, -0.04]], holes, 0.02, tan);

  // ---- 양각대 (덮개 앞쪽, 다리 2개 펼침) ----
  const bpZ = tZ0 - tLen + 0.05;
  box(0.05, 0.018, 0.03, tanDark, 0, axisY - 0.03, bpZ);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.02, axisY - 0.038, bpZ);
    leg.rotation.set(-0.12, 0, sx * 0.22);
    const upper = new THREE.Mesh(softBox(0.012, 0.13, 0.012), tan);
    upper.position.y = -0.065;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.06, 8), D);
    lower.position.y = -0.15;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 14), D);
    foot.position.y = -0.18;
    leg.add(upper, lower, foot);
    group.add(leg);
  }

  // ---- 홈 파인 긴 총열 + 머즐브레이크 ----
  const bZ0 = tZ0 - tLen;
  cylZ(0.0115, 0.0105, 0.36, D, 0, axisY + 0.006, bZ0 - 0.18, 16);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.003, 0.003, 0.3), port, Math.cos(a) * 0.011, axisY + 0.006 + Math.sin(a) * 0.011, bZ0 - 0.16).rotation.z = a;
  }
  const mbZ = bZ0 - 0.39;
  cylZ(0.016, 0.016, 0.05, D, 0, axisY + 0.006, mbZ, 18);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 10), port, sx * 0.0158, axisY + 0.006, mbZ - 0.016 + i * 0.016, 0, 0, Math.PI / 2);
  const muzzleZ = mbZ - 0.026;

  // ---- 검정 상자 탄창 · 방아쇠울 · 권총손잡이 ----
  const magMesh = new THREE.Group();
  box(0.036, 0.1, 0.09, P, 0, -0.05, 0, 0, magMesh);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) box(0.002, 0.08, 0.006, Mt, sx * 0.0185, -0.052, -0.03 + i * 0.02, 0, magMesh);
  box(0.04, 0.01, 0.094, Mt, 0, -0.102, 0, 0, magMesh);
  const magRestPos = { x: 0, y: -0.03, z: -0.07 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);
  sideShape([[0.03, -0.03], [0.1, -0.03], [0.102, -0.042], [0.088, -0.064], [0.036, -0.064], [0.028, -0.05]],
    [[[0.038, -0.034], [0.094, -0.034], [0.084, -0.058], [0.042, -0.058]]], 0.012, tan);
  box(0.005, 0.022, 0.007, Mt, 0, -0.044, 0.065, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.028, 0.118);
  gripTilt.rotation.x = -0.38;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.028, -0.04], [0.026, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.02, -0.075], [-0.027, -0.062], [-0.02, -0.05], [-0.024, -0.02]
  ], [], 0.032, P, 0, gripTilt, 0.006);

  // ---- 막대 2개 + 스켈레톤 개머리판 + 외다리 ----
  cylZ(0.006, 0.006, 0.24, D, 0, 0.012, 0.26, 10);
  cylZ(0.006, 0.006, 0.24, D, 0, -0.022, 0.26, 10);
  box(0.034, 0.05, 0.016, tanDark, 0, -0.004, 0.146);
  sideShape([[0.37, 0.05], [0.47, 0.05], [0.48, 0.042], [0.48, -0.1], [0.468, -0.106], [0.44, -0.106], [0.44, -0.04], [0.38, -0.03], [0.37, 0.0]],
    [[[0.392, 0.03], [0.43, 0.03], [0.43, -0.012], [0.392, -0.008]]], 0.044, tan);
  box(0.044, 0.01, 0.11, tan, 0, 0.056, 0.42); // 볼받침
  box(0.05, 0.16, 0.016, P, 0, -0.03, 0.486); // 뒤판
  const mono = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10), D); // 외다리
  mono.position.set(0, -0.15, 0.455);
  group.add(mono);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.005, 14), D, 0, -0.196, 0.455);
  box(0.016, 0.03, 0.016, tanDark, 0, -0.112, 0.455);

  // ---- 15배 장거리 스코프 ----
  addScopeMesh(group, 0.102, -0.02, 0.29, D, Mt, 0.04);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY + 0.006 };
}

// ---------------------------------------------------------------------
// M24 SWS (사진 참고)
//  검정 합성 개머리판(긴 앞부분 · 세운 권총손잡이 · 볼받침 · 높이 조절 뒤판 + 간격 링)
//  레밍턴 700 원통 리시버 + 위 레일 · 오른쪽 볼트 손잡이(둥근 손잡이) · 굵게 시작해 가늘어지는 총열
//  방아쇠울 · 바닥판 · 멜빵 고리 2개 · 8배 가변 스코프
// ---------------------------------------------------------------------
function buildM24(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const port = mats.port;
  const stockMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.82, metalness: 0.05 });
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
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 3, curveSegments: 4 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.018;

  // ---- 합성 개머리판 ----
  sideShape([
    [-0.43, -0.006], [-0.43, 0.012], [-0.13, 0.016], [0.1, 0.016], [0.13, 0.008], [0.2, 0.02], [0.33, 0.026], [0.345, 0.02],
    [0.345, -0.088], [0.33, -0.094], [0.24, -0.06], [0.2, -0.05], [0.185, -0.1], [0.16, -0.108], [0.135, -0.1], [0.12, -0.04], [-0.13, -0.036], [-0.43, -0.03]
  ], [], 0.048, stockMat, 0, group, 0.01);
  // 높이 조절 뒤판 + 간격 링(사진의 뒤 프레임)
  box(0.044, 0.13, 0.012, stockMat, 0, -0.034, 0.37);
  for (const y of [0.0, -0.06]) cylZ(0.004, 0.004, 0.024, Mt, 0, y, 0.356, 8);
  box(0.03, 0.01, 0.026, Mt, 0, -0.096, 0.356);
  // 멜빵 고리 (개머리 · 앞부분)
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, 0, -0.098, 0.3, 0, Math.PI / 2, 0);
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, 0, -0.04, -0.36, 0, Math.PI / 2, 0);

  // ---- 레밍턴 700 리시버 + 위 레일 ----
  cylZ(0.019, 0.019, 0.22, D, 0, axisY + 0.006, -0.03, 18);
  box(0.022, 0.008, 0.2, D, 0, axisY + 0.028, -0.03);
  for (let i = 0; i < 14; i++) box(0.024, 0.004, 0.006, Mt, 0, axisY + 0.034, -0.12 + i * 0.0137);
  box(0.003, 0.014, 0.07, port, 0.0185, axisY + 0.012, 0.0); // 배출구
  // 볼트 (뒤로 튀어나온 몸통 + 오른쪽 손잡이, 장전 시 앞뒤로)
  const chargingHandle = new THREE.Group();
  const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.05, 14), D);
  boltBody.rotation.x = Math.PI / 2;
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.024, 14), D);
  shroud.rotation.x = Math.PI / 2;
  shroud.position.z = 0.034;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.045, 8), Mt);
  arm.rotation.z = Math.PI / 2 - 0.35;
  arm.position.set(0.022, -0.008, 0.005);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 12, 10), Mt);
  knob.position.set(0.043, -0.016, 0.006);
  chargingHandle.add(boltBody, shroud, arm, knob);
  const handleRestZ = 0.09;
  chargingHandle.position.set(0, axisY + 0.006, handleRestZ);
  group.add(chargingHandle);

  // ---- 방아쇠울 · 방아쇠 · 바닥판 (탄창 역할) ----
  sideShape([[0.04, -0.034], [0.105, -0.034], [0.108, -0.044], [0.094, -0.064], [0.046, -0.064], [0.038, -0.05]],
    [[[0.048, -0.038], [0.1, -0.038], [0.088, -0.058], [0.05, -0.058]]], 0.012, Mt);
  box(0.005, 0.022, 0.007, Mt, 0, -0.046, 0.075, 0.25);
  const magMesh = new THREE.Group();
  box(0.026, 0.006, 0.09, Mt, 0, 0, 0, 0, magMesh); // 바닥판
  box(0.024, 0.03, 0.07, D, 0, 0.016, 0, 0, magMesh); // 내부 탄창 (재장전 시 보임)
  const magRestPos = { x: 0, y: -0.036, z: -0.02 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 굵게 시작해 가늘어지는 총열 ----
  cylZ(0.0115, 0.0094, 0.6, D, 0, axisY, -0.44, 14);
  cylZ(0.0102, 0.0102, 0.01, Mt, 0, axisY, -0.745, 14); // 총구 크라운 (둘레 살짝 키움)
  const muzzleZ = -0.75;

  // ---- 8배 가변 스코프 ----
  addScopeMesh(group, 0.096, -0.03, 0.29, D, Mt, 0.035);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// Mk14 EBR (사진 참고)
//  브론즈 섀시: 구멍 뚫린 레일 총열덮개(위·옆 레일) + 가운데 검정 고무 레일 덮개
//  M14 리시버(검정 · 오른쪽 작동간 · 뒤 구멍 가늠자) · 20발 상자 탄창 · 검정 권총손잡이
//  가스 실린더 · 가늠쇠 · 긴 소염기 · 신축식 개머리판(브론즈 튜브 + 볼받침 + 뒤판)
// ---------------------------------------------------------------------
function buildMK14(group, mats) {
  const bronze = new THREE.MeshStandardMaterial({ color: 0x6f5e48, roughness: 0.45, metalness: 0.55 });
  const bronzeDark = new THREE.MeshStandardMaterial({ color: 0x54473a, roughness: 0.5, metalness: 0.5 });
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.95, metalness: 0 });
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
  const axisY = 0.01;

  // ---- 브론즈 섀시 (리시버를 감싸는 몸체 + 손잡이 받침) ----
  sideShape([[-0.13, -0.04], [-0.13, 0.02], [0.14, 0.02], [0.155, 0.012], [0.155, -0.04], [0.12, -0.048], [-0.1, -0.048]], [], 0.058, bronze);
  for (const sx of [-1, 1]) {
    box(0.003, 0.012, 0.2, bronzeDark, sx * 0.0292, -0.016, 0.0); // 옆면 홈
    for (const z of [-0.1, -0.04, 0.06, 0.12]) add(new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 8), D, sx * 0.0295, 0.004, z, 0, 0, Math.PI / 2);
  }
  // ---- M14 리시버 (검정) + 작동간 + 가늠자 ----
  sideShape([[-0.12, 0.018], [-0.12, 0.036], [-0.1, 0.044], [0.1, 0.044], [0.12, 0.036], [0.12, 0.018]], [], 0.04, D);
  box(0.024, 0.008, 0.2, D, 0, 0.05, -0.01); // 위 레일
  for (let i = 0; i < 14; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.056, -0.1 + i * 0.0137);
  box(0.022, 0.018, 0.024, D, 0, 0.052, 0.11); // 뒤 구멍 가늠자
  add(new THREE.TorusGeometry(0.004, 0.0015, 6, 10), Mt, 0, 0.064, 0.122);
  // 오른쪽 작동간 (장전손잡이 겸, 앞뒤로)
  const chargingHandle = new THREE.Group();
  const opRod = new THREE.Mesh(softBox(0.006, 0.01, 0.16), D);
  opRod.position.set(0.026, 0, -0.06);
  const opKnob = new THREE.Mesh(softBox(0.014, 0.014, 0.014), D);
  opKnob.position.set(0.032, 0.002, 0.012);
  chargingHandle.add(opRod, opKnob);
  const handleRestZ = 0.0;
  chargingHandle.position.set(0, 0.03, handleRestZ);
  group.add(chargingHandle);

  // ---- 레일 총열덮개 (구멍) + 검정 고무 덮개 ----
  const hz0 = -0.13;
  const hLen = 0.28;
  const hC = hz0 - hLen / 2;
  box(0.06, 0.06, hLen, bronze, 0, axisY + 0.002, hC);
  box(0.024, 0.008, hLen, bronzeDark, 0, axisY + 0.036, hC); // 위 레일
  for (let i = 0; i < 20; i++) box(0.026, 0.004, 0.006, bronzeDark, 0, axisY + 0.042, hz0 - 0.008 - i * 0.0137);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(0.003, 0.01, 0.022, port, sx * 0.0302, axisY + 0.016, hz0 - hLen + 0.02 + i * 0.03); // 앞쪽 구멍
    box(0.008, 0.016, 0.1, bronzeDark, sx * 0.032, axisY - 0.008, hz0 - hLen + 0.06); // 앞 측면 레일
    for (let i = 0; i < 7; i++) box(0.004, 0.018, 0.006, D, sx * 0.0365, axisY - 0.008, hz0 - hLen + 0.018 + i * 0.0137);
  }
  // 가운데 검정 고무 덮개 (옆·아래를 감쌈)
  box(0.066, 0.052, 0.15, rubber, 0, axisY - 0.004, hz0 - 0.09);
  for (let i = 0; i < 6; i++) box(0.0665, 0.002, 0.004, P, 0, axisY - 0.004 + (i - 2.5) * 0.008, hz0 - 0.16);

  // ---- 20발 상자 탄창 ----
  const magMesh = new THREE.Group();
  box(0.034, 0.105, 0.07, P, 0, -0.052, 0, 0, magMesh);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(0.002, 0.075, 0.006, Mt, sx * 0.0175, -0.055, -0.02 + i * 0.02, 0, magMesh);
  box(0.038, 0.01, 0.074, Mt, 0, -0.106, 0, 0, magMesh);
  magMesh.rotation.x = 0.06;
  const magRestPos = { x: 0, y: -0.046, z: -0.04 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 방아쇠울 · 방아쇠 · 검정 권총손잡이 ----
  sideShape([[0.035, -0.046], [0.11, -0.046], [0.112, -0.056], [0.1, -0.078], [0.042, -0.078], [0.034, -0.064]],
    [[[0.044, -0.05], [0.104, -0.05], [0.094, -0.072], [0.048, -0.072]]], 0.012, D);
  box(0.005, 0.022, 0.007, Mt, 0, -0.058, 0.07, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.044, 0.128);
  gripTilt.rotation.x = -0.36;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.028, -0.04], [0.026, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.02, -0.075], [-0.027, -0.062], [-0.02, -0.05], [-0.024, -0.02]
  ], [], 0.032, P, 0, gripTilt, 0.006);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0335, 0.002, 0.032), Mt);
    r.position.set(0, -0.03 - i * 0.011, 0.003);
    gripTilt.add(r);
  }

  // ---- 가스 실린더 · 총열 · 가늠쇠 · 긴 소염기 ----
  const fz = hz0 - hLen;
  cylZ(0.0095, 0.0095, 0.13, D, 0, axisY, fz - 0.06, 12);
  cylZ(0.008, 0.008, 0.06, D, 0, axisY - 0.018, fz - 0.03, 10); // 가스 실린더
  box(0.02, 0.03, 0.022, D, 0, axisY - 0.008, fz - 0.065); // 가스 블록
  const fsZ = fz - 0.12;
  box(0.016, 0.018, 0.016, D, 0, axisY + 0.01, fsZ);
  for (const sx of [-1, 1]) box(0.003, 0.03, 0.012, D, sx * 0.0075, axisY + 0.03, fsZ);
  box(0.003, 0.022, 0.003, Mt, 0, axisY + 0.028, fsZ);
  cylZ(0.0115, 0.0115, 0.07, D, 0, axisY, fz - 0.16, 14);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.05), port, Math.cos(a) * 0.0114, axisY + Math.sin(a) * 0.0114, fz - 0.165);
    slot.rotation.z = a;
  }
  const muzzleZ = fz - 0.196;

  // ---- 신축식 개머리판 (브론즈 튜브 + 볼받침 + 뒤판) ----
  cylZ(0.014, 0.014, 0.2, bronze, 0, 0.0, 0.25, 16);
  cylZ(0.011, 0.011, 0.2, bronzeDark, 0, -0.03, 0.25, 12);
  box(0.04, 0.018, 0.12, P, 0, 0.026, 0.3); // 볼받침
  sideShape([[0.33, 0.04], [0.37, 0.042], [0.384, 0.034], [0.386, -0.1], [0.372, -0.104], [0.33, -0.05]],
    [[[0.344, -0.012], [0.368, -0.012], [0.368, -0.07], [0.35, -0.05]]], 0.042, bronze);
  box(0.046, 0.15, 0.012, P, 0, -0.03, 0.388);
  box(0.012, 0.016, 0.04, D, 0, -0.045, 0.2); // 조절 레버

  // ---- 위 레일에 배율 스코프 ----
  addScopeMesh(group, 0.098, -0.02, 0.22, D, Mt, 0.029);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// SKS (사진 참고)
//  일체형 나무 개머리판(앞 총열덮개 ~ 손목 ~ 개머리) · 나무 상부 덮개(가스관) · 드러난 가스관
//  리시버 + 노리쇠 뭉치(장전손잡이) · 가늠자 · 고정 탄창 · 둥근 방아쇠울
//  총열 아래 접힌 대검(은색 칼날) · 가늠쇠 탑 · 홈 파인 총구 연장부 · 4배 스코프(리시버 위 마운트)
// ---------------------------------------------------------------------
function buildSKS(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const port = mats.port;
  const wood = new THREE.MeshStandardMaterial({ color: 0x7e3f1e, roughness: 0.42, metalness: 0.05 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5c2c14, roughness: 0.5, metalness: 0.05 });
  const blade = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.2, metalness: 0.95 });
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

  // ---- 일체형 나무 개머리판 ----
  sideShape([
    [-0.37, -0.016], [-0.365, 0.008], [-0.12, 0.008], [0.135, 0.008], [0.16, 0.022], [0.22, 0.006], [0.45, 0.014],
    [0.462, 0.008], [0.462, -0.112], [0.448, -0.118], [0.3, -0.074], [0.2, -0.056], [0.155, -0.058], [0.12, -0.036],
    [-0.12, -0.036], [-0.36, -0.03]
  ], [], 0.044, wood, 0, group, 0.008);
  for (const sx of [-1, 1]) box(0.002, 0.004, 0.2, woodDark, sx * 0.0222, -0.012, -0.24); // 앞 총열덮개 홈
  box(0.046, 0.13, 0.01, D, 0, -0.05, 0.466); // 뒤판
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, -0.022, -0.1, 0.43, 0, 0, Math.PI / 2); // 멜빵 고리

  // ---- 리시버 + 노리쇠 뭉치 ----
  sideShape([[-0.12, 0.004], [-0.12, 0.036], [-0.1, 0.044], [0.12, 0.044], [0.138, 0.034], [0.138, 0.004]], [], 0.04, D);
  box(0.032, 0.012, 0.15, D, 0, 0.05, 0.02); // 노리쇠 뭉치 위
  box(0.003, 0.016, 0.06, port, 0.021, 0.03, -0.01); // 배출구
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.024, 10), Mt);
  chK.rotation.z = Math.PI / 2;
  chK.position.set(0.03, 0, 0);
  chargingHandle.add(chK);
  const handleRestZ = 0.08;
  chargingHandle.position.set(0, 0.03, handleRestZ);
  group.add(chargingHandle);
  // 가늠자 (리시버 앞 위)
  box(0.026, 0.016, 0.04, D, 0, 0.052, -0.11);
  const leaf = add(softBox(0.018, 0.004, 0.05), Mt, 0, 0.062, -0.11);
  leaf.rotation.x = 0.05;
  // 스코프 마운트 블록
  box(0.028, 0.012, 0.1, D, 0, 0.06, 0.03);

  // ---- 나무 상부 덮개 + 드러난 가스관 ----
  const upper = add(new THREE.CylinderGeometry(0.017, 0.017, 0.2, 16, 1, false, -Math.PI / 2, Math.PI), wood, 0, 0.046, -0.225, Math.PI / 2, 0, 0);
  upper.scale.set(1, 1, 0.75);
  box(0.034, 0.03, 0.2, wood, 0, 0.031, -0.225);
  for (let i = 0; i < 4; i++) box(0.0345, 0.004, 0.012, woodDark, 0, 0.03, -0.15 - i * 0.045); // 덮개 홈
  cylZ(0.0095, 0.0095, 0.1, Mt, 0, 0.044, -0.375, 12);
  box(0.024, 0.03, 0.016, D, 0, 0.032, -0.33); // 가스 블록 고정
  box(0.022, 0.036, 0.022, D, 0, 0.026, -0.425);

  // ---- 고정 탄창 · 방아쇠울 ----
  const magMesh = new THREE.Group();
  sideShape([[-0.05, 0.0], [0.03, 0.0], [0.024, -0.04], [-0.04, -0.044]], [], 0.028, D, 0, magMesh);
  box(0.03, 0.006, 0.06, Mt, 0, -0.04, -0.008, 0, magMesh);
  const magRestPos = { x: 0, y: -0.034, z: -0.02 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);
  add(new THREE.TorusGeometry(0.018, 0.0035, 8, 18), D, 0, -0.055, 0.075, 0, Math.PI / 2, 0); // 둥근 방아쇠울
  box(0.005, 0.024, 0.007, Mt, 0, -0.048, 0.072, 0.25);

  // ---- 총열 · 접힌 대검 · 가늠쇠 탑 · 총구 연장부 ----
  cylZ(0.0085, 0.0085, 0.26, Mt, 0, axisY, -0.49, 12);
  box(0.004, 0.016, 0.25, blade, 0, axisY - 0.02, -0.47); // 칼날
  box(0.006, 0.004, 0.25, blade, 0, axisY - 0.011, -0.47);
  box(0.014, 0.02, 0.03, D, 0, axisY - 0.014, -0.585); // 대검 접철부
  const fsZ = -0.6;
  box(0.02, 0.022, 0.022, D, 0, axisY, fsZ);
  for (const sx of [-1, 1]) box(0.003, 0.032, 0.012, D, sx * 0.008, axisY + 0.028, fsZ);
  box(0.003, 0.022, 0.003, Mt, 0, axisY + 0.026, fsZ);
  cylZ(0.009, 0.009, 0.07, D, 0, axisY, -0.645, 12);
  for (let i = 0; i < 5; i++) cylZ(0.0115, 0.0115, 0.005, D, 0, axisY, -0.625 - i * 0.01, 14);
  const muzzleZ = -0.68;

  // ---- 4배 스코프 ----
  addScopeMesh(group, 0.098, 0.02, 0.22, D, Mt, 0.029);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// HK PSG-1 (사진 참고)
//  긴 프레스 리시버 + 위쪽 장전관(왼쪽 장전손잡이) · 각진 질감 총열덮개 · 총구 쪽 가늠쇠 후드
//  클로 마운트 + 8배 가변 스코프 · 큰 방아쇠울 · 호두나무 타깃 손잡이(손가락 홈 + 손바닥 받침)
//  짧은 일자 탄창 · 높이 조절 볼받침이 달린 큰 정밀 개머리판 + 조절식 뒤판
// ---------------------------------------------------------------------
function buildPSG1(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const port = mats.port;
  const walnut = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.5, metalness: 0.05 });
  const walnutDark = new THREE.MeshStandardMaterial({ color: 0x55321a, roughness: 0.55, metalness: 0.05 });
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
  const axisY = 0.006;

  // ---- 긴 프레스 리시버 + 위쪽 장전관 ----
  sideShape([[-0.19, -0.03], [-0.19, 0.04], [0.15, 0.04], [0.165, 0.03], [0.165, -0.03]], [], 0.05, D);
  for (const sx of [-1, 1]) {
    box(0.002, 0.004, 0.3, port, sx * 0.0252, 0.022, -0.02); // 옆면 프레스 홈
    for (const z of [-0.15, 0.13]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 8), Mt, sx * 0.0255, -0.018, z, 0, 0, Math.PI / 2);
  }
  box(0.003, 0.016, 0.06, port, 0.026, 0.012, 0.0); // 배출구
  cylZ(0.012, 0.012, 0.32, D, 0, 0.034, -0.35, 14); // 장전관 (총열덮개 위로)
  // 왼쪽 장전손잡이 (장전관 홈 따라 앞뒤로)
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.026, 10), Mt);
  chK.rotation.z = Math.PI / 2;
  chK.position.set(-0.024, 0, 0);
  chargingHandle.add(chK);
  const handleRestZ = -0.22;
  chargingHandle.position.set(0, 0.038, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.004, 0.1, port, -0.0122, 0.038, -0.24);
  // 클로 마운트 받침 (스코프용)
  box(0.03, 0.012, 0.12, D, 0, 0.046, -0.02);
  for (const z of [-0.07, 0.03]) box(0.036, 0.008, 0.014, D, 0, 0.044, z);

  // ---- 각진 질감 총열덮개 ----
  const hz0 = -0.195;
  box(0.06, 0.05, 0.3, P, 0, -0.004, hz0 - 0.15);
  for (const sx of [-1, 1]) for (let i = 0; i < 12; i++) box(0.0015, 0.04, 0.012, Mt, sx * 0.0302, -0.004, hz0 - 0.02 - i * 0.024); // 질감 띠
  box(0.05, 0.006, 0.28, Mt, 0, -0.031, hz0 - 0.15);

  // ---- 총열 · 가늠쇠 후드 ----
  cylZ(0.0085, 0.0085, 0.18, Mt, 0, axisY, hz0 - 0.38, 12);
  const fsZ = hz0 - 0.31;
  box(0.026, 0.05, 0.02, D, 0, 0.02, fsZ); // 장전관 끝 + 가늠쇠 받침
  add(new THREE.TorusGeometry(0.009, 0.003, 6, 14), D, 0, 0.056, fsZ);
  box(0.003, 0.012, 0.003, Mt, 0, 0.052, fsZ);
  cylZ(0.011, 0.011, 0.02, D, 0, axisY, hz0 - 0.47, 12);
  const muzzleZ = hz0 - 0.485;

  // ---- 방아쇠울 · 방아쇠 · 탄창 멈치 · 조정간 ----
  sideShape([[0.035, -0.03], [0.115, -0.03], [0.118, -0.045], [0.1, -0.072], [0.04, -0.072], [0.032, -0.05]],
    [[[0.043, -0.035], [0.108, -0.035], [0.094, -0.066], [0.046, -0.066]]], 0.012, D);
  box(0.006, 0.026, 0.008, Mt, 0, -0.046, 0.07, 0.3);
  box(0.008, 0.012, 0.014, Mt, 0, -0.036, -0.01);
  box(0.004, 0.006, 0.026, Mt, -0.027, -0.01, 0.1, 0.4);
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.003, 12), Mt, -0.026, -0.01, 0.112, 0, 0, Math.PI / 2);

  // ---- 호두나무 타깃 손잡이 + 손바닥 받침 ----
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.03, 0.135);
  gripTilt.rotation.x = -0.3;
  group.add(gripTilt);
  sideShape([
    [-0.024, 0.0], [0.026, 0.0], [0.034, -0.02], [0.03, -0.05], [0.036, -0.08], [0.034, -0.11], [0.03, -0.125],
    [-0.018, -0.125], [-0.022, -0.105], [-0.03, -0.095], [-0.022, -0.082], [-0.03, -0.07], [-0.022, -0.056], [-0.03, -0.044], [-0.024, -0.03]
  ], [], 0.038, walnut, 0, gripTilt, 0.008);
  for (const sx of [-1, 1]) {
    const st = new THREE.Mesh(softBox(0.002, 0.07, 0.036), walnutDark); // 체크 무늬 면
    st.position.set(sx * 0.0195, -0.065, 0.004);
    gripTilt.add(st);
  }
  const shelf = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.012, 20), P); // 손바닥 받침
  shelf.scale.set(0.85, 1, 1.25);
  shelf.position.set(0, -0.13, 0.006);
  gripTilt.add(shelf);
  const shelfKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 10), Mt);
  shelfKnob.position.set(0, -0.14, 0.03);
  gripTilt.add(shelfKnob);

  // ---- 짧은 일자 탄창 ----
  const magMesh = new THREE.Group();
  box(0.03, 0.075, 0.058, D, 0, -0.037, 0, 0, magMesh);
  for (const sx of [-1, 1]) box(0.002, 0.05, 0.005, Mt, sx * 0.0152, -0.04, 0.012, 0, magMesh);
  box(0.034, 0.01, 0.062, Mt, 0, -0.077, 0.0, 0, magMesh);
  const magRestPos = { x: 0, y: -0.03, z: -0.06 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 큰 정밀 개머리판 + 높이 조절 볼받침 + 조절식 뒤판 ----
  sideShape([
    [0.165, 0.036], [0.4, 0.036], [0.42, 0.03], [0.42, -0.105], [0.405, -0.11], [0.33, -0.08], [0.24, -0.04], [0.165, -0.03]
  ], [], 0.046, P, 0, group, 0.008);
  box(0.044, 0.03, 0.16, P, 0, 0.056, 0.32); // 볼받침
  for (const z of [0.27, 0.37]) box(0.03, 0.008, 0.012, D, 0, 0.04, z);
  for (const sx of [-1, 1]) {
    box(0.002, 0.008, 0.02, port, sx * 0.0232, 0.012, 0.3); // 조절 슬롯
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), Mt, sx * 0.0235, -0.04, 0.38, 0, 0, Math.PI / 2);
  }
  box(0.05, 0.17, 0.016, P, 0, -0.035, 0.43); // 조절식 뒤판
  box(0.046, 0.024, 0.02, P, 0, -0.112, 0.43); // 뒤판 아래 돌출

  // ---- 8배 가변 스코프 ----
  addScopeMesh(group, 0.098, -0.02, 0.29, D, Mt, 0.035);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// AR-15 (모던 라이플, 사진 참고)
//  긴 M-LOK 자유부동 총열덮개(긴 슬롯 2줄 · 위 레일 일체) · 슬롯형 머즐브레이크
//  접이식 가늠쇠·가늠자(스코프와 함께 쓰도록 접은 상태) · 상·하부 · 모던 손잡이
//  폴리머 탄창(창 · 질감 패널) · 각진 신축식 개머리판(멜빵 슬롯 · QD 소켓)
//  위 레일에 6배 가변 스코프
// ---------------------------------------------------------------------
function buildAR15(group, mats) {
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

  // ---- 상부 ----
  sideShape([[-0.13, -0.002], [-0.13, 0.03], [-0.12, 0.04], [0.118, 0.04], [0.128, 0.03], [0.128, -0.002]], [], 0.05, D);
  box(0.003, 0.016, 0.07, D, 0.0262, 0.016, -0.005);
  sideShape([[0.06, 0.008], [0.082, 0.008], [0.09, 0.03], [0.07, 0.036], [0.06, 0.03]], [], 0.01, D, 0.03);
  cylZ(0.0075, 0.0075, 0.028, Mt, 0.03, 0.03, 0.1, 12);
  const chargingHandle = new THREE.Group();
  const chBar = new THREE.Mesh(softBox(0.05, 0.008, 0.012), Mt);
  const chStem = new THREE.Mesh(softBox(0.012, 0.007, 0.03), Mt);
  chStem.position.z = -0.015;
  chargingHandle.add(chBar, chStem);
  const handleRestZ = 0.134;
  chargingHandle.position.set(0, 0.034, handleRestZ);
  group.add(chargingHandle);

  // ---- 하부 ----
  sideShape([
    [-0.112, -0.002], [0.13, -0.002], [0.13, -0.03], [0.07, -0.03], [0.05, -0.034], [-0.03, -0.034], [-0.035, -0.054], [-0.11, -0.054], [-0.116, -0.03]
  ], [], 0.048, D);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), Mt, 0.026, -0.016, -0.02, 0, 0, Math.PI / 2);
  box(0.004, 0.018, 0.012, Mt, -0.026, -0.008, -0.03);
  box(0.004, 0.006, 0.024, Mt, -0.027, -0.012, 0.06, 0.3);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 10), Mt, -0.026, -0.012, 0.07, 0, 0, Math.PI / 2);
  for (const z of [-0.11, 0.11]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.054, 8), Mt, 0, 0.0, z, 0, 0, Math.PI / 2);
  sideShape([[0.0, -0.03], [0.075, -0.03], [0.08, -0.04], [0.07, -0.058], [0.01, -0.058], [0.0, -0.05]],
    [[[0.008, -0.034], [0.068, -0.034], [0.064, -0.053], [0.012, -0.053]]], 0.01, D);
  box(0.005, 0.022, 0.006, Mt, 0, -0.04, 0.03, 0.15); // 일자형 방아쇠
  // 모던 손잡이 (뒤쪽이 부풀고 손가락 돌기 없음 · 질감)
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.028, 0.095);
  gripTilt.rotation.x = -0.36;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.03, -0.015], [0.028, -0.06], [0.031, -0.095], [0.022, -0.108], [-0.016, -0.106], [-0.02, -0.07], [-0.024, -0.025]
  ], [], 0.032, P, 0, gripTilt, 0.006);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.0335, 0.004, 0.004), Mt);
    d.position.set(0, -0.03 - i * 0.013, -0.008 + j * 0.01);
    gripTilt.add(d);
  }

  // ---- 폴리머 탄창 (잔탄 창 · 질감 패널) ----
  const magMesh = new THREE.Group();
  const fr = [];
  const bk = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = 0.3 * t * t;
    const cy = -0.165 * t;
    const cz = -Math.sin(a) * 0.08 * t;
    fr.push([cz - 0.031 * Math.cos(a), cy - 0.031 * Math.sin(a) * 0.6]);
    bk.push([cz + 0.031 * Math.cos(a), cy + 0.031 * Math.sin(a) * 0.6]);
  }
  sideShape([...fr, ...bk.reverse()], [], 0.029, P, 0, magMesh);
  for (const sx of [-1, 1]) {
    box(0.002, 0.08, 0.006, port, sx * 0.0148, -0.07, 0.016, 0.1, magMesh); // 잔탄 창
    const tex = add(softBox(0.002, 0.07, 0.03), Mt, sx * 0.0148, -0.09, -0.012, 0.12, 0, 0, magMesh);
    tex.rotation.z = 0;
  }
  box(0.034, 0.012, 0.068, P, 0, -0.17, -0.026, -0.18, magMesh);
  const magRestPos = { x: 0, y: -0.03, z: -0.072 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 긴 M-LOK 총열덮개 + 위 레일 일체 ----
  const hgZ0 = -0.13;
  const hgLen = 0.4;
  const hgC = hgZ0 - hgLen / 2;
  // 10각 M-LOK 덮개: 옆·아래 면에 실제로 뚫린 슬롯 + 위 비스듬한 면에 작은 둥근 구멍
  const hg = buildVentedPrism({
    sides: 10, R: 0.027, len: hgLen, mat: D, thick: 0.0022,
    holes: (k) => {
      const out = [];
      if (k === 0) return out;
      if (k === 1 || k === 9) { for (let i = 0; i < 18; i++) out.push([0, 0.03 + i * 0.02, 0.0055, 0.0055, 0.0027]); return out; }
      if (k === 5) { for (let i = 0; i < 9; i++) out.push([0, 0.04 + i * 0.04, 0.0065, 0.026, 0.003]); return out; }
      for (let i = 0; i < 10; i++) out.push([0, 0.03 + i * 0.036, 0.0068, 0.025, 0.003]);
      return out;
    }
  });
  hg.position.set(0, axisY + 0.002, hgZ0);
  hg.scale.y = 1.12;
  hg.userData.optic = true; // 두께 압축 제외 (원래 원통 덮개와 같은 굵기)
  group.add(hg);
  cylZ(0.0085, 0.0085, hgLen, Mt, 0, axisY, hgC, 12); // 덮개 안 총열 (구멍으로 보임)
  cylZ(0.0125, 0.0125, 0.03, D, 0, axisY, hgZ0 - hgLen + 0.04, 12); // 가스 블록
  cylZ(0.0035, 0.0035, hgLen - 0.04, Mt, 0, axisY + 0.014, hgC + 0.02, 8); // 가스관
  box(0.024, 0.008, 0.25 + hgLen, D, 0, 0.044, (0.12 + hgZ0 - hgLen) / 2);
  for (let i = 0; i < 47; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.05, 0.115 - i * 0.0137);
  box(0.054, 0.054, 0.012, D, 0, axisY + 0.004, hgZ0 - 0.002); // 배럴 너트 쪽 테두리
  box(0.02, 0.008, 0.024, D, 0, axisY - 0.032, hgZ0 - 0.07); // 아래 QD 블록
  // 접은 가늠쇠 · 가늠자 (레일 위에 눕힘)
  box(0.02, 0.008, 0.024, D, 0, 0.056, hgZ0 - hgLen + 0.016);
  box(0.016, 0.004, 0.02, Mt, 0, 0.061, hgZ0 - hgLen + 0.018);
  box(0.02, 0.008, 0.024, D, 0, 0.056, 0.106);
  box(0.016, 0.004, 0.02, Mt, 0, 0.061, 0.104);

  // ---- 총열 + 슬롯형 머즐브레이크 ----
  cylZ(0.0085, 0.0085, 0.05, Mt, 0, axisY, hgZ0 - hgLen - 0.022, 12);
  const mbZ = hgZ0 - hgLen - 0.068;
  cylZ(0.0115, 0.0115, 0.044, D, 0, axisY, mbZ, 16);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(0.004, 0.012, 0.006, port, sx * 0.011, axisY, mbZ - 0.012 + i * 0.012);
  box(0.006, 0.004, 0.03, port, 0, axisY + 0.011, mbZ);
  const muzzleZ = mbZ - 0.024;

  // ---- 버퍼튜브 + 각진 신축식 개머리판 ----
  cylZ(0.0145, 0.0145, 0.18, D, 0, 0.012, 0.22, 16);
  box(0.03, 0.03, 0.014, D, 0, 0.012, 0.135);
  sideShape([
    [0.21, 0.034], [0.36, 0.036], [0.374, 0.03], [0.376, -0.084], [0.366, -0.088], [0.35, -0.08], [0.28, -0.028], [0.21, -0.012]
  ], [[[0.322, -0.03], [0.346, -0.03], [0.346, -0.06], [0.33, -0.06]]], 0.04, P);
  for (const sx of [-1, 1]) {
    box(0.0015, 0.005, 0.05, port, sx * 0.0202, 0.02, 0.27);
    box(0.0015, 0.005, 0.03, port, sx * 0.0202, 0.02, 0.35);
  }
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.042, 12), Mt, 0, -0.048, 0.338, 0, 0, Math.PI / 2); // QD 소켓
  box(0.042, 0.12, 0.012, mats.rubber || P, 0, -0.024, 0.378);
  box(0.012, 0.012, 0.05, P, 0, -0.02, 0.24, 0.25);

  // ---- 위 레일에 6배 가변 스코프 ----
  addScopeMesh(group, 0.098, -0.04, 0.22, D, Mt, 0.029);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// FN SCAR-H (탄색, 사진 참고)
//  키 큰 일체형 상부(긴 위 레일 · 옆면 긴 홈 · 앞쪽 검정 측면/하부 레일) · 왼쪽 장전손잡이
//  접이식 가늠쇠·가늠자(검정) · 짧은 총열 + 탄색 소음기(뒤쪽 널링 띠) · 탄색 수직 손잡이
//  폴리머 하부(넓은 삽입구 · 조정간) · 20발 상자 탄창(홈) · 손잡이 · 접이식 개머리판(볼받침 · 버트)
//  4배율 ACOG 4×32
// ---------------------------------------------------------------------
function buildSCARH(group, mats) {
  const tan = new THREE.MeshStandardMaterial({ color: 0xa48c66, roughness: 0.55, metalness: 0.3 });
  const tanDark = new THREE.MeshStandardMaterial({ color: 0x8c7654, roughness: 0.6, metalness: 0.25 });
  const tanPoly = new THREE.MeshStandardMaterial({ color: 0xb8a382, roughness: 0.75, metalness: 0.05 });
  const D = mats.dark;
  const Mt = mats.matte;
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

  // ---- 키 큰 일체형 상부 (총열덮개까지) ----
  const fz = -0.34;
  sideShape([[fz, -0.024], [fz, 0.046], [0.12, 0.046], [0.132, 0.036], [0.132, -0.004], [-0.06, -0.004], [-0.1, -0.024]], [], 0.056, tan);
  // 옆면 긴 홈 (사진의 길쭉한 창들) + 아래 긴 홈
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(0.003, 0.009, 0.028, port, sx * 0.0282, 0.03, -0.2 - i * 0.04);
    box(0.003, 0.006, 0.2, port, sx * 0.0282, 0.012, -0.06);
    for (const [y, z] of [[0.018, -0.105], [0.006, -0.105], [0.03, 0.09], [0.0, 0.1]]) add(new THREE.CylinderGeometry(0.003, 0.003, 0.003, 8), D, sx * 0.0285, y, z, 0, 0, Math.PI / 2);
  }
  // 위 레일 (앞~뒤 끝까지)
  box(0.024, 0.008, 0.46, D, 0, 0.05, (0.12 + fz) / 2);
  for (let i = 0; i < 33; i++) box(0.026, 0.004, 0.006, tanDark, 0, 0.056, 0.115 - i * 0.0137);
  // 앞쪽 검정 측면 레일 · 하부 레일
  for (const sx of [-1, 1]) {
    box(0.008, 0.022, 0.12, D, sx * 0.031, 0.01, fz + 0.065);
    for (let i = 0; i < 8; i++) box(0.004, 0.024, 0.006, Mt, sx * 0.0355, 0.01, fz + 0.015 + i * 0.0137);
  }
  box(0.024, 0.008, 0.16, D, 0, -0.03, fz + 0.085);
  for (let i = 0; i < 11; i++) box(0.026, 0.004, 0.006, Mt, 0, -0.036, fz + 0.014 + i * 0.0137);
  // 왼쪽 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const chK = new THREE.Mesh(softBox(0.02, 0.012, 0.014), D);
  chK.position.set(-0.04, 0, 0);
  const chS = new THREE.Mesh(softBox(0.012, 0.006, 0.008), D);
  chS.position.set(-0.031, 0, 0);
  chargingHandle.add(chK, chS);
  const handleRestZ = -0.12;
  chargingHandle.position.set(0, 0.03, handleRestZ);
  group.add(chargingHandle);
  box(0.003, 0.006, 0.17, port, -0.0285, 0.03, -0.04);
  box(0.003, 0.018, 0.06, port, 0.0285, 0.026, 0.0); // 배출구 (오른쪽)
  // 접이식 가늠쇠 (앞) · 가늠자 (뒤)
  box(0.022, 0.01, 0.02, D, 0, 0.06, fz + 0.012);
  for (const sx of [-1, 1]) box(0.004, 0.022, 0.012, D, sx * 0.008, 0.074, fz + 0.012);
  box(0.003, 0.016, 0.003, Mt, 0, 0.072, fz + 0.012);
  box(0.022, 0.01, 0.02, D, 0, 0.06, 0.112);
  box(0.02, 0.018, 0.005, D, 0, 0.072, 0.115);
  add(new THREE.TorusGeometry(0.0035, 0.0014, 6, 10), Mt, 0, 0.074, 0.112);

  // ---- 폴리머 하부 ----
  sideShape([
    [-0.1, -0.004], [0.12, -0.004], [0.12, -0.032], [0.07, -0.032], [0.05, -0.036], [-0.025, -0.036], [-0.03, -0.06], [-0.11, -0.06], [-0.112, -0.03]
  ], [], 0.052, tanPoly);
  for (const sx of [-1, 1]) {
    box(0.004, 0.006, 0.024, D, sx * 0.028, -0.014, 0.05, 0.3);
    add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 10), D, sx * 0.027, -0.014, 0.06, 0, 0, Math.PI / 2);
  }
  box(0.004, 0.014, 0.016, D, 0.027, -0.024, -0.02);
  sideShape([[0.0, -0.032], [0.072, -0.032], [0.076, -0.042], [0.066, -0.062], [0.008, -0.062], [0.0, -0.052]],
    [[[0.008, -0.036], [0.064, -0.036], [0.06, -0.056], [0.012, -0.056]]], 0.011, tanPoly);
  box(0.005, 0.022, 0.006, D, 0, -0.042, 0.028, 0.25);
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.03, 0.09);
  gripTilt.rotation.x = -0.34;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.028, -0.04], [0.026, -0.1], [0.018, -0.108], [-0.016, -0.108], [-0.02, -0.075], [-0.027, -0.062], [-0.02, -0.05], [-0.024, -0.02]
  ], [], 0.032, tanPoly, 0, gripTilt, 0.006);
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0335, 0.002, 0.032), tanDark);
    r.position.set(0, -0.03 - i * 0.01, 0.003);
    gripTilt.add(r);
  }

  // ---- 20발 상자 탄창 (일자, 홈) ----
  const magMesh = new THREE.Group();
  box(0.034, 0.12, 0.074, tanPoly, 0, -0.06, 0, 0, magMesh);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(0.002, 0.09, 0.006, tanDark, sx * 0.0175, -0.062, -0.022 + i * 0.022, 0, magMesh);
  box(0.038, 0.012, 0.078, tanDark, 0, -0.122, 0.0, 0, magMesh);
  magMesh.rotation.x = 0.06;
  const magRestPos = { x: 0, y: -0.034, z: -0.068 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 탄색 수직 손잡이 ----
  const vgrip = buildVerticalGrip(tanPoly, tanDark);
  vgrip.position.set(0, -0.034, fz + 0.06);
  group.add(vgrip);

  // ---- 총열 + 탄색 소음기 ----
  cylZ(0.0095, 0.0095, 0.035, D, 0, axisY, fz - 0.016, 12);
  cylZ(0.022, 0.022, 0.024, tanDark, 0, axisY, fz - 0.045, 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.0022, 0.0022, 0.022), tan, Math.cos(a) * 0.0222, axisY + Math.sin(a) * 0.0222, fz - 0.045);
  }
  cylZ(0.0215, 0.0215, 0.17, tan, 0, axisY, fz - 0.142, 22);
  cylZ(0.019, 0.0215, 0.01, tanDark, 0, axisY, fz - 0.232, 22);
  const muzzleZ = fz - 0.24;

  // ---- 접이식 개머리판 ----
  box(0.034, 0.05, 0.022, D, 0, 0.012, 0.142); // 접철 힌지
  add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.04, 10), Mt, 0, 0.032, 0.142, 0, 0, Math.PI / 2);
  sideShape([
    [0.152, 0.036], [0.34, 0.032], [0.43, 0.022], [0.452, 0.012], [0.452, -0.118], [0.432, -0.124], [0.4, -0.09], [0.32, -0.052], [0.2, -0.036], [0.152, -0.03]
  ], [[[0.38, -0.02], [0.408, -0.02], [0.408, -0.044], [0.38, -0.044]]], 0.042, tanPoly, 0, group, 0.008);
  box(0.044, 0.02, 0.15, tanPoly, 0, 0.044, 0.31); // 볼받침
  for (let i = 0; i < 6; i++) box(0.043, 0.003, 0.006, tanDark, 0, -0.1 + i * 0.002, 0.42 - i * 0.008); // 아래 미끄럼 홈
  box(0.044, 0.14, 0.012, mats.rubber || D, 0, -0.053, 0.458);
  box(0.012, 0.014, 0.024, D, 0, -0.04, 0.22); // 길이 조절 버튼

  // ---- 4배율 ACOG 4×32 (위 레일 윗면 y 0.058 → 광축 0.1) ----
  addAcogMesh(group, 0.058, -0.01, D, Mt, mats.rubber || mats.black || D, mats.glass);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// HK416 A5 (탄색, 사진 참고)
//  긴 슬림 HKey 총열덮개(긴 홈 · 위 레일 일체 · 앞쪽 QD 소켓) · 짧게 드러난 총열 + 소염기
//  탄색 상·하부(플랫탑 레일 · 양손 조작 레버 · 넓은 탄창 삽입구) · 인체공학 손잡이
//  어두운 강철 탄창(휜 STANAG) · HK 슬림 신축식 개머리판(갈비 홈 · 기울어진 윗면)
// ---------------------------------------------------------------------
function buildHK416(group, mats) {
  const tan = new THREE.MeshStandardMaterial({ color: 0xa38d68, roughness: 0.6, metalness: 0.25 });
  const tanDark = new THREE.MeshStandardMaterial({ color: 0x8a7556, roughness: 0.65, metalness: 0.2 });
  const tanPoly = new THREE.MeshStandardMaterial({ color: 0xb19c78, roughness: 0.78, metalness: 0.05 });
  const D = mats.dark;
  const Mt = mats.matte;
  const port = mats.port;
  const magSteel = new THREE.MeshStandardMaterial({ color: 0x4a4e54, roughness: 0.4, metalness: 0.8 });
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

  // ---- 상부 (플랫탑) ----
  sideShape([[-0.13, -0.002], [-0.13, 0.03], [-0.12, 0.04], [0.118, 0.04], [0.128, 0.03], [0.128, -0.002]], [], 0.05, tan);
  box(0.003, 0.016, 0.07, tanDark, 0.0262, 0.016, -0.005); // 배출구 덮개
  sideShape([[0.06, 0.008], [0.082, 0.008], [0.09, 0.03], [0.07, 0.036], [0.06, 0.03]], [], 0.01, tan, 0.03);
  cylZ(0.0075, 0.0075, 0.028, tanDark, 0.03, 0.03, 0.1, 12);
  // T자 장전손잡이
  const chargingHandle = new THREE.Group();
  const chBar = new THREE.Mesh(softBox(0.05, 0.008, 0.012), D);
  const chStem = new THREE.Mesh(softBox(0.012, 0.007, 0.03), D);
  chStem.position.z = -0.015;
  chargingHandle.add(chBar, chStem);
  const handleRestZ = 0.134;
  chargingHandle.position.set(0, 0.034, handleRestZ);
  group.add(chargingHandle);

  // ---- 하부 (넓게 벌어진 탄창 삽입구 · 양손 레버) ----
  sideShape([
    [-0.112, -0.002], [0.13, -0.002], [0.13, -0.03], [0.07, -0.03], [0.05, -0.034], [-0.025, -0.034], [-0.03, -0.058], [-0.115, -0.058], [-0.12, -0.03]
  ], [], 0.05, tan);
  for (const sx of [-1, 1]) {
    box(0.004, 0.006, 0.024, D, sx * 0.028, -0.012, 0.06, 0.3); // 조정간 (양쪽)
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 10), D, sx * 0.027, -0.012, 0.07, 0, 0, Math.PI / 2);
    box(0.004, 0.012, 0.016, D, sx * 0.027, -0.02, -0.022); // 탄창 멈치 (양쪽)
  }
  box(0.004, 0.02, 0.014, D, -0.027, -0.006, -0.035); // 노리쇠 멈치
  for (const z of [-0.11, 0.11]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.056, 8), D, 0, 0.0, z, 0, 0, Math.PI / 2);
  // 방아쇠울 (아래로 넓은 겨울용) + 방아쇠
  sideShape([[0.0, -0.03], [0.078, -0.03], [0.082, -0.04], [0.072, -0.062], [0.008, -0.062], [0.0, -0.05]],
    [[[0.008, -0.034], [0.07, -0.034], [0.066, -0.056], [0.012, -0.056]]], 0.011, tan);
  box(0.005, 0.022, 0.006, D, 0, -0.04, 0.03, 0.25);
  // 인체공학 손잡이 (손바닥 부풀림 + 뒤쪽 돌기)
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.028, 0.096);
  gripTilt.rotation.x = -0.34;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.03, -0.012], [0.029, -0.05], [0.032, -0.085], [0.028, -0.104], [0.012, -0.112], [-0.016, -0.11], [-0.022, -0.085], [-0.02, -0.04], [-0.025, -0.02]
  ], [], 0.034, tanPoly, 0, gripTilt, 0.007);
  for (const sx of [-1, 1]) {
    const pnl = new THREE.Mesh(softBox(0.002, 0.06, 0.03), tanDark);
    pnl.position.set(sx * 0.0175, -0.058, 0.004);
    gripTilt.add(pnl);
  }

  // ---- 어두운 강철 탄창 ----
  const magMesh = new THREE.Group();
  const fr = [];
  const bk = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = 0.34 * t * t;
    const cy = -0.17 * t;
    const cz = -Math.sin(a) * 0.085 * t;
    fr.push([cz - 0.031 * Math.cos(a), cy - 0.031 * Math.sin(a) * 0.6]);
    bk.push([cz + 0.031 * Math.cos(a), cy + 0.031 * Math.sin(a) * 0.6]);
  }
  sideShape([...fr, ...bk.reverse()], [], 0.028, magSteel, 0, magMesh);
  for (const sx of [-1, 1]) for (const dz of [-0.012, 0.012]) add(softBox(0.002, 0.11, 0.006), magSteel, sx * 0.0145, -0.075, dz - 0.008, 0.12, 0, 0, magMesh);
  box(0.032, 0.01, 0.068, D, 0, -0.174, -0.03, -0.2, magMesh);
  const magRestPos = { x: 0, y: -0.03, z: -0.074 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 위 레일 (상부 ~ 총열덮개 끝까지 이어짐) ----
  const hgZ0 = -0.13;
  const hgLen = 0.32;
  box(0.024, 0.008, 0.25 + hgLen, D, 0, 0.044, (0.12 + hgZ0 - hgLen) / 2);
  for (let i = 0; i < 40; i++) box(0.026, 0.004, 0.006, tanDark, 0, 0.05, 0.115 - i * 0.0137);

  // ---- 슬림 HKey 총열덮개 (팔각 단면 + 긴 홈) ----
  const hgC = hgZ0 - hgLen / 2;
  // 8각 HKey 덮개: 옆·비스듬한 면·아래 면에 실제로 뚫린 긴 슬롯
  const hg = buildVentedPrism({
    sides: 8, R: 0.03, len: hgLen, mat: tan, thick: 0.0024,
    holes: (k) => {
      const out = [];
      if (k === 0) return out;
      if (k === 2 || k === 6) { for (let i = 0; i < 9; i++) out.push([0, 0.03 + i * 0.032, 0.0085, 0.022, 0.004]); return out; }
      if (k === 4) { for (let i = 0; i < 6; i++) out.push([0, 0.04 + i * 0.045, 0.009, 0.024, 0.004]); return out; }
      if (k === 3 || k === 5) { for (let i = 0; i < 9; i++) out.push([0, 0.03 + i * 0.032, 0.007, 0.018, 0.0035]); return out; }
      for (let i = 0; i < 6; i++) out.push([0, 0.05 + i * 0.045, 0.006, 0.014, 0.003]);
      return out;
    }
  });
  hg.position.set(0, axisY + 0.002, hgZ0);
  hg.scale.y = 1.08;
  hg.userData.optic = true; // 두께 압축 제외
  group.add(hg);
  cylZ(0.0088, 0.0088, hgLen, D, 0, axisY, hgC, 12); // 덮개 안 총열
  cylZ(0.013, 0.013, 0.028, D, 0, axisY, hgZ0 - hgLen + 0.04, 12); // 가스 블록
  cylZ(0.006, 0.006, hgLen - 0.05, Mt, 0, axisY + 0.015, hgC + 0.02, 10); // 피스톤 관
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 10), D, sx * 0.0285, axisY + 0.002, hgZ0 - hgLen + 0.03, 0, 0, Math.PI / 2); // QD 소켓
  cylZ(0.028, 0.03, 0.01, D, 0, axisY + 0.002, hgZ0 - hgLen - 0.004, 8); // 앞 끝 마감
  box(0.054, 0.05, 0.012, tanDark, 0, axisY + 0.004, hgZ0 - 0.002); // 결합부

  // ---- 짧게 드러난 총열 + 소염기 ----
  cylZ(0.0085, 0.0085, 0.03, D, 0, axisY, hgZ0 - hgLen - 0.022, 12);
  cylZ(0.0105, 0.0105, 0.036, D, 0, axisY, hgZ0 - hgLen - 0.052, 14);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.022), port, Math.cos(a) * 0.0104, axisY + Math.sin(a) * 0.0104, hgZ0 - hgLen - 0.055);
    slot.rotation.z = a;
  }
  const muzzleZ = hgZ0 - hgLen - 0.072;

  // ---- 버퍼튜브 + HK 슬림 신축식 개머리판 ----
  cylZ(0.0145, 0.0145, 0.16, D, 0, 0.012, 0.21, 16);
  box(0.03, 0.03, 0.014, D, 0, 0.012, 0.135);
  sideShape([
    [0.2, 0.03], [0.33, 0.046], [0.37, 0.05], [0.38, 0.042], [0.382, -0.08], [0.37, -0.086], [0.34, -0.07], [0.27, -0.03], [0.2, -0.014]
  ], [], 0.042, tanPoly, 0, group, 0.008);
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) box(0.0015, 0.004, 0.08 - i * 0.008, tanDark, sx * 0.0212, 0.03 - i * 0.012, 0.31 + i * 0.004);
  box(0.044, 0.124, 0.012, mats.rubber || D, 0, -0.018, 0.384);
  box(0.012, 0.012, 0.05, tanDark, 0, -0.02, 0.23, 0.25);

  // ---- 위 레일에 도트사이트 ----
  addRoundRedDotOptic(group, 0.092, -0.03, false, D, mats.glass, Mt);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// AKM (사진 참고)
//  경사형 총구 보정기 · 가늠쇠 탑(보호 귀) · 청소봉 · 가스 블록 + 착검 돌기
//  나무 하부 총열덮개(손가락 홈) + 나무 상부 덮개(가스관) · 가늠자 블록
//  프레스 리시버(홈 파인 덮개 · 리벳 · 긴 안전레버 · 장전손잡이) · AK 방아쇠울
//  갈색 베이클라이트 손잡이(체크 무늬) · 휜 강철 탄창(세로 홈) · 나무 개머리판 + 뒤판 · 멜빵 고리
// ---------------------------------------------------------------------
// AK 흑색 도장 강철: 미세한 도장 입자 · 닳아서 드러난 회색 점 · 가는 긁힘 (색 + 거칠기 맵으로 함께 사용)
let _akPaintTex = null;
function akPaintTexture() {
  if (_akPaintTex) return _akPaintTex;
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  let seed = 47;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = 'rgb(46,47,50)';
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 9000; i++) {
    const v = 30 + rnd() * 40;
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.5)';
    g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  // 손이 닿아 도장이 닳은 회색 얼룩
  for (let i = 0; i < 18; i++) {
    const x = rnd() * N, y = rnd() * N, r = 10 + rnd() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(105,108,112,0.22)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 가는 긁힘
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = 'rgba(130,133,138,' + (0.08 + rnd() * 0.22) + ')';
    g.lineWidth = 0.5 + rnd();
    const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI, l = 8 + rnd() * 40;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.anisotropy = 8;
  _akPaintTex = t;
  return t;
}

function buildAKM(group, mats, opt = {}) {
  const rpk = !!opt.rpk; // RPK: 긴 중총열 · 총구 앞 양각대 · 75발 드럼 · 클럽풋 개머리판
  // 흑색 도장 리시버 · 짙은 회색 강철 부품 (도장 입자 · 닳은 자국 텍스처)
  const paint = akPaintTexture();
  const D = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0xffffff, roughness: 0.68, metalness: 0.45 });
  const Mt = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0xc4c8cc, roughness: 0.46, metalness: 0.78 });
  const carrierSteel = new THREE.MeshStandardMaterial({ color: 0x8a8e92, roughness: 0.26, metalness: 0.92 }); // 노리쇠뭉치 (닳아 반짝임)
  const P = mats.black;
  const port = mats.port;
  // 적갈색 합판 나무 (니스 광택) · 짙은 결 · 베이클라이트 손잡이
  // 붉은 적층 합판 + 니스 광택 (클리어코트) · 오렌지빛 베이클라이트 손잡이
  const lamTex = woodGrainTexture('aklaminate');
  const wood = new THREE.MeshPhysicalMaterial({ map: lamTex, color: 0x8e6e66, bumpMap: lamTex, bumpScale: 0.00018, roughness: 0.42, metalness: 0.0, clearcoat: 0.75, clearcoatRoughness: 0.22, side: THREE.DoubleSide });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x3e1406, roughness: 0.5, metalness: 0.05 });
  const bakelite = new THREE.MeshPhysicalMaterial({ color: 0x4a1a08, roughness: 0.38, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const magSteel = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0xd2d6da, roughness: 0.5, metalness: 0.72 });
  const roundWood = (outer, thick, bev) => add(roundedSideGeo(outer, thick, bev), wood, 0, 0, 0, 0, Math.PI / 2, 0);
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
  const axisY = 0.014;

  // ---- 프레스 리시버 ----
  sideShape([[-0.15, -0.032], [-0.15, 0.03], [0.125, 0.03], [0.14, 0.022], [0.14, -0.032]], [], 0.05, D);
  // 홈 파인 덮개 (위가 둥근 판 + 뒤쪽 계단 + 세로 홈)
  const cover = add(new THREE.CylinderGeometry(0.0245, 0.0245, 0.25, 20, 1, false, Math.PI / 2, Math.PI), D, 0, 0.03, 0.002, Math.PI / 2, 0, 0); // 위로 볼록한 반원통
  cover.scale.set(1, 1, 0.42);
  box(0.044, 0.008, 0.018, D, 0, 0.034, 0.128);
  for (const sx of [-1, 1]) box(0.002, 0.004, 0.2, port, sx * 0.016, 0.038, 0.0);
  for (let i = 0; i < 7; i++) {
    const rib = add(new THREE.TorusGeometry(0.0247, 0.0012, 4, 20, Math.PI), D, 0, 0.03, -0.095 + i * 0.03); // 덮개 가로 보강 리브
    rib.scale.set(1, 0.44, 1);
  }
  cylZ(0.0042, 0.0042, 0.008, Mt, 0, 0.034, 0.141, 12); // 덮개 걸쇠 (복좌용수철 안내봉 끝)
  // 옆면 리벳 · 프레스 자국
  for (const sx of [-1, 1]) {
    for (const [y, z] of [[-0.018, -0.13], [-0.018, -0.1], [0.012, -0.12], [-0.018, 0.06], [-0.018, 0.1], [0.012, 0.11], [-0.002, -0.02]]) {
      add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.003, 8), Mt, sx * 0.0255, y, z, 0, 0, Math.PI / 2);
    }
    box(0.002, 0.008, 0.022, port, sx * 0.0255, -0.02, -0.06);
  }
  box(0.003, 0.016, 0.07, port, 0.0258, 0.014, -0.03); // 배출구
  box(0.002, 0.011, 0.062, carrierSteel, 0.0262, 0.015, -0.034); // 배출구 안 노리쇠뭉치
  box(0.0022, 0.003, 0.03, port, 0.0265, 0.015, -0.03); // 노리쇠뭉치 홈
  // AKM 특징: 탄창 위 타원형 눌린 자국(딤플) · 앞뒤 트러니언 판 · 리벳 줄
  for (const sx of [-1, 1]) {
    const dimple = add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.002, 16), port, sx * 0.0252, -0.012, -0.075, 0, 0, Math.PI / 2);
    dimple.scale.set(1, 1, 1.9);
    dimple.material = new THREE.MeshStandardMaterial({ color: 0x0e1013, roughness: 0.5, metalness: 0.7 });
    box(0.002, 0.05, 0.03, Mt, sx * 0.0255, -0.004, -0.135); // 앞 트러니언
    box(0.002, 0.05, 0.02, Mt, sx * 0.0255, -0.004, 0.125); // 뒤 트러니언
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.003, 8), Mt, sx * 0.0262, -0.024 + i * 0.012, -0.142, 0, 0, Math.PI / 2);
    for (let i = 0; i < 2; i++) add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.003, 8), Mt, sx * 0.0262, -0.02 + i * 0.016, 0.128, 0, 0, Math.PI / 2);
  }
  box(0.002, 0.004, 0.24, port, -0.0258, 0.02, 0.0); // 왼쪽 위 가이드 홈
  // 긴 안전레버 (오른쪽, 비스듬히)
  const safety = add(softBox(0.003, 0.012, 0.11), Mt, 0.0275, 0.005, 0.03);
  safety.rotation.x = -0.18;
  box(0.006, 0.012, 0.014, Mt, 0.029, -0.008, 0.085);
  const tab = add(softBox(0.004, 0.006, 0.016), Mt, 0.03, -0.016, 0.088); // 조정간 손가락 걸이
  tab.rotation.x = -0.4;
  for (let i = 0; i < 2; i++) box(0.0015, 0.002, 0.018, port, 0.0262, -0.006 - i * 0.012, 0.06); // 조정간 표시 (AB/OD)
  // 장전손잡이 (오른쪽, 앞뒤로)
  const chargingHandle = new THREE.Group();
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0055, 0.022, 14), carrierSteel);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(0.034, 0, 0);
  const bar = new THREE.Mesh(softBox(0.008, 0.008, 0.03), carrierSteel);
  bar.position.set(0.026, 0, 0.01);
  chargingHandle.add(knob, bar);
  const handleRestZ = -0.03;
  chargingHandle.position.set(0, 0.018, handleRestZ);
  group.add(chargingHandle);
  // 가늠자 블록 + 가늠자 판 (리시버 앞 위)
  box(0.028, 0.022, 0.05, D, 0, 0.04, -0.15);
  const leaf = add(softBox(0.02, 0.004, 0.06), Mt, 0, 0.054, -0.15);
  leaf.rotation.x = 0.05;
  // 가늠자 판: 가운데 U자 홈 — 홈 바닥(y 0.0655) 위로 가늠쇠 기둥 끝(0.069)이 보임
  {
    const ns = new THREE.Shape();
    ns.moveTo(-0.01, 0.0);
    ns.lineTo(0.01, 0.0);
    ns.lineTo(0.01, 0.015);
    ns.lineTo(0.0028, 0.015);
    ns.lineTo(0.0028, 0.0115);
    ns.absarc(0, 0.0115, 0.0028, 0, Math.PI, true);
    ns.lineTo(-0.0028, 0.015);
    ns.lineTo(-0.01, 0.015);
    ns.closePath();
    add(new THREE.ExtrudeGeometry(ns, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }), Mt, 0, 0.0565, -0.127).userData.optic = true; // 조준 구멍: 두께 압축 제외
  }
  box(0.024, 0.008, 0.012, D, 0, 0.058, -0.14); // 거리 조절 슬라이더
  for (let i = 0; i < 6; i++) box(0.0205, 0.001, 0.0015, Mt, 0, 0.0565, -0.17 + i * 0.008); // 거리 눈금

  // ---- AK 방아쇠울 · 방아쇠 · 탄창 멈치 ----
  sideShape([[0.018, -0.032], [0.1, -0.032], [0.1, -0.038], [0.088, -0.064], [0.026, -0.064], [0.018, -0.05]],
    [[[0.028, -0.036], [0.092, -0.036], [0.082, -0.058], [0.03, -0.058]]], 0.012, D);
  box(0.005, 0.024, 0.007, Mt, 0, -0.045, 0.052, 0.25);
  box(0.008, 0.016, 0.012, Mt, 0, -0.04, 0.008);

  // ---- 베이클라이트 손잡이 (체크 무늬) ----
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.03, 0.118);
  gripTilt.rotation.x = -0.32;
  group.add(gripTilt);
  sideShape([[-0.02, 0.0], [0.022, 0.0], [0.026, -0.05], [0.026, -0.1], [0.02, -0.11], [-0.018, -0.11], [-0.022, -0.06]], [], 0.032, bakelite, 0, gripTilt);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.006, 0.006), woodDark);
        d.position.set(sx * 0.0165, -0.03 - i * 0.012, -0.01 + j * 0.01);
        d.rotation.x = Math.PI / 4;
        gripTilt.add(d);
      }
    }
  }

  // ---- 휜 강철 탄창 (세로 홈) / RPK 75발 드럼 ----
  const magMesh = new THREE.Group();
  if (rpk) {
    const R = 0.082;
    const T = 0.05;
    const cz = -0.035;
    const cyD = -0.115;
    // 급탄 목 (리시버 탄창 구멍으로 들어감)
    const neck = add(softBox(0.03, 0.06, 0.05), magSteel, 0, -0.02, -0.004, 0, 0, 0, magMesh);
    neck.rotation.x = -0.25;
    // 드럼 몸체 — 90° 돌려 둥근 면이 앞(총구 방향)을 향함 (사진 참고)
    const dg = new THREE.Group();
    dg.position.z = cz;
    dg.rotation.y = Math.PI / 2;
    magMesh.add(dg);
    add(new THREE.CylinderGeometry(R, R, T, 32), D, 0, cyD, 0, 0, 0, Math.PI / 2, dg);
    // 둘레 세로 골 (사진처럼 촘촘한 홈)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rib = add(new THREE.BoxGeometry(T * 0.86, 0.006, 0.006), Mt, 0, cyD + Math.sin(a) * (R + 0.001), Math.cos(a) * (R + 0.001), a, 0, 0, dg);
      rib.userData.rib = 1;
    }
    // 양면: 테두리 링 + 동심 홈 + 가운데 감는 손잡이 축
    for (const sx of [-1, 1]) {
      add(new THREE.TorusGeometry(R - 0.004, 0.004, 6, 32), Mt, sx * (T / 2), cyD, 0, 0, Math.PI / 2, 0, dg);
      add(new THREE.TorusGeometry(R * 0.62, 0.0025, 6, 28), port, sx * (T / 2 + 0.001), cyD, 0, 0, Math.PI / 2, 0, dg);
      add(new THREE.TorusGeometry(R * 0.32, 0.0025, 6, 20), port, sx * (T / 2 + 0.001), cyD, 0, 0, Math.PI / 2, 0, dg);
    }
    add(new THREE.CylinderGeometry(0.014, 0.014, T + 0.014, 14), magSteel, 0, cyD, 0, 0, 0, Math.PI / 2, dg);
    add(softBox(0.006, 0.05, 0.01), magSteel, -(T / 2 + 0.01), cyD, 0, 0, 0, 0, dg); // 와인딩 레버
    const magRestPos = { x: 0, y: -0.028, z: -0.07 };
    magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
    group.add(magMesh);
    var drumRest = magRestPos;
  } else {
  const fr = [];
  const bk = [];
  const mLen = 0.2;
  const mW = 0.064;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = 0.6 * t * t;
    const cy = -mLen * t;
    const cz = -Math.sin(a) * mLen * 0.55 * t;
    fr.push([cz - (mW / 2) * Math.cos(a), cy - (mW / 2) * Math.sin(a)]);
    bk.push([cz + (mW / 2) * Math.cos(a), cy + (mW / 2) * Math.sin(a)]);
  }
  sideShape([...fr, ...bk.reverse()], [], 0.03, magSteel, 0, magMesh);
  // 세로 홈 (휜 몸체를 따라 4줄)
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      const off = -0.018 + r * 0.012;
      for (let k = 0; k < 6; k++) {
        const t0 = 0.12 + k * 0.13;
        const a = 0.6 * t0 * t0;
        const cy = -mLen * t0;
        const cz = -Math.sin(a) * mLen * 0.55 * t0 + off * Math.cos(a);
        const seg = add(new THREE.BoxGeometry(0.002, 0.026, 0.0035), D, sx * 0.0155, cy + off * Math.sin(a), cz, 0, 0, 0, magMesh);
        seg.rotation.x = a * 0.9;
      }
    }
  }
  box(0.033, 0.012, 0.066, magSteel, 0, -0.204, -0.062, -0.6, magMesh);
  var drumRest = { x: 0, y: -0.028, z: -0.07 };
  magMesh.position.set(drumRest.x, drumRest.y, drumRest.z);
  group.add(magMesh);
  }
  const magRestPos = drumRest;

  // ---- 나무 총열덮개: 하부(손가락 홈) + 상부(가스관 덮개) ----
  const hz0 = -0.155;
  roundWood([[hz0, 0.024], [hz0 - 0.2, 0.024], [hz0 - 0.205, 0.016], [hz0 - 0.205, -0.02], [hz0 - 0.15, -0.032], [hz0 - 0.1, -0.026], [hz0 - 0.05, -0.034], [hz0, -0.03]], 0.05, 0.012);
  box(0.054, 0.012, 0.012, D, 0, 0.0, hz0 - 0.21); // 앞 고정 쇠
  const lever = add(softBox(0.004, 0.006, 0.03), Mt, 0.028, -0.004, hz0 - 0.2); // 덮개 고정 레버
  lever.rotation.x = 0.15;
  box(0.054, 0.05, 0.01, D, 0, -0.002, hz0 + 0.002); // 뒤 고정 쇠
  // 상부 덮개 (나무, 반원통 위)
  // 가스관: 나무 덮개 앞쪽으로만 드러남
  cylZ(0.0105, 0.0105, 0.11, Mt, 0, 0.046, hz0 - 0.18, 12);
  for (const z of [hz0 - 0.15, hz0 - 0.2]) box(0.003, 0.012, 0.01, port, 0.0102, 0.046, z);
  // 상부 나무 덮개 (위가 둥근 판)
  const upper = add(new THREE.CylinderGeometry(0.0175, 0.0175, 0.125, 16, 1, false, -Math.PI / 2, Math.PI), wood, 0, 0.048, hz0 - 0.065, Math.PI / 2, 0, 0);
  upper.scale.set(1, 1, 0.75);
  box(0.035, 0.016, 0.125, wood, 0, 0.042, hz0 - 0.065);
  box(0.038, 0.03, 0.01, D, 0, 0.044, hz0 - 0.004);
  for (const sx of [-1, 1]) box(0.002, 0.004, 0.08, woodDark, sx * 0.0176, 0.044, hz0 - 0.065);

  // ---- 가스 블록 · 총열 · 청소봉 · 가늠쇠 · 보정기 ----
  const gbZ = hz0 - 0.235;
  sideShape([[gbZ + 0.02, axisY - 0.012], [gbZ - 0.018, axisY - 0.012], [gbZ - 0.026, axisY + 0.01], [gbZ - 0.02, 0.054], [gbZ + 0.03, 0.054], [gbZ + 0.03, 0.036], [gbZ + 0.012, 0.03]], [], 0.026, D);
  box(0.01, 0.014, 0.022, D, 0, axisY - 0.018, gbZ); // 착검 돌기
  const bEnd = rpk ? -0.82 : -0.57; // 총열 끝 (가늠쇠 위치 기준)
  cylZ(rpk ? 0.0108 : 0.0092, rpk ? 0.0108 : 0.0092, -0.15 - bEnd + 0.02, Mt, 0, axisY, (-0.15 + bEnd - 0.02) / 2, 12);
  cylZ(0.0028, 0.0028, rpk ? 0.5 : 0.3, Mt, 0, axisY - 0.018, rpk ? -0.6 : -0.5, 8); // 청소봉
  const fsZ = bEnd - 0.01;
  box(0.022, 0.024, 0.026, D, 0, axisY, fsZ);
  sideShape([[fsZ - 0.012, axisY + 0.01], [fsZ + 0.012, axisY + 0.01], [fsZ + 0.008, axisY + 0.04], [fsZ - 0.008, axisY + 0.04]], [], 0.014, D);
  for (const sx of [-1, 1]) box(0.003, 0.03, 0.014, D, sx * 0.0085, axisY + 0.052, fsZ);
  box(0.003, 0.018, 0.003, Mt, 0, axisY + 0.046, fsZ);
  box(0.008, 0.01, 0.012, D, 0, axisY - 0.02, fsZ + 0.006); // 청소봉 고정
  let muzzleZ;
  if (rpk) {
    // 나사 보호캡 (원통) + 총구 앞 양각대
    cylZ(0.0118, 0.0118, 0.03, D, 0, axisY, fsZ - 0.03, 14);
    cylZ(0.0108, 0.0118, 0.006, Mt, 0, axisY, fsZ - 0.047, 14);
    muzzleZ = fsZ - 0.05;
    const bpZ = fsZ + 0.05;
    box(0.03, 0.026, 0.026, D, 0, axisY - 0.004, bpZ); // 양각대 클램프
    for (const sx of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.012, axisY - 0.016, bpZ);
      leg.rotation.set(0.12, 0, sx * 0.26); // 옆으로 벌어지고 살짝 앞으로 기운 양각대
      const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.005, 0.24, 8), D);
      l1.position.y = -0.12;
      const foot = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.02, 8), D);
      foot.position.y = -0.248;
      foot.rotation.x = Math.PI;
      const plate = new THREE.Mesh(softBox(0.022, 0.004, 0.012), D);
      plate.position.y = -0.225;
      leg.add(l1, foot, plate);
      group.add(leg);
    }
  } else {
    // 경사형 총구 보정기 (앞이 비스듬히 잘린 모양)
    cylZ(0.0115, 0.0115, 0.04, D, 0, axisY, -0.625, 14);
    const slant = add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.016, 14), D, 0, axisY + 0.003, -0.648, Math.PI / 2 + 0.5, 0, 0);
    slant.scale.set(1, 1, 0.7);
    muzzleZ = -0.66;
  }

  // ---- 나무 개머리판 + 뒤판 + 멜빵 고리 ----
  if (rpk) {
    // 클럽풋(club foot) 개머리판: 아래로 깊게 떨어지고 뒤꿈치 앞이 오목
    roundWood([
      [0.135, 0.026], [0.44, 0.02], [0.452, 0.016], [0.455, -0.13], [0.44, -0.136], [0.37, -0.132], [0.355, -0.115], [0.35, -0.092], [0.33, -0.08], [0.135, -0.032]
    ], 0.046, 0.013);
  } else {
  roundWood([
    [0.135, 0.026], [0.44, 0.02], [0.452, 0.016], [0.455, -0.112], [0.44, -0.116], [0.3, -0.07], [0.135, -0.032]
  ], 0.044, 0.013);
  }
  if (rpk) box(0.05, 0.152, 0.01, D, 0, -0.057, 0.459); else box(0.048, 0.134, 0.01, D, 0, -0.048, 0.459);
  // 개머리 뒤판: 손질도구 칸 뚜껑(이음선 + 누름 단추) · 고정 나사 · 위로 감싸는 꼬리
  {
    const bpH = rpk ? 0.152 : 0.134, bpY = rpk ? -0.057 : -0.048;
    box(0.03, 0.0014, 0.0014, port, 0, bpY + 0.005, 0.4645);
    box(0.0014, 0.03, 0.0014, port, -0.015, bpY - 0.01, 0.4645);
    box(0.0014, 0.03, 0.0014, port, 0.015, bpY - 0.01, 0.4645);
    cylZ(0.0035, 0.0035, 0.003, Mt, 0, bpY - 0.012, 0.465, 12);
    for (const yy of [bpY + bpH / 2 - 0.014, bpY - bpH / 2 + 0.014]) {
      cylZ(0.0032, 0.0032, 0.002, Mt, 0, yy, 0.4648, 10);
      box(0.004, 0.0008, 0.0008, port, 0, yy, 0.466);
    }
    box(0.04, 0.004, 0.022, D, 0, bpY + bpH / 2 - 0.001, 0.448);
  }
  box(0.03, 0.05, 0.012, D, 0, 0.0, 0.135); // 리시버 결합
  add(new THREE.TorusGeometry(0.009, 0.002, 6, 12), Mt, -0.022, -0.1, 0.42, 0, 0, Math.PI / 2);
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, -0.012, axisY - 0.006, gbZ - 0.012, 0, 0, Math.PI / 2);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// M16A2 (사진 참고)
//  운반 손잡이(뒤쪽 가늠자 일체) · 길고 둥근 홈 총열덮개 + 델타링 · 긴 총열 · 삼각 가늠쇠 · A2 소염기
//  하부 · A2 손잡이 · 회색 알루미늄 STANAG 탄창 · 고정식 A2 개머리판(뒤판 · 멜빵 고리)
//  ACOG 는 운반 손잡이 위에 손잡이용 마운트로 얹음
// ---------------------------------------------------------------------
function buildM16A2(group, mats) {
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

  // ---- 상부 + 운반 손잡이 ----
  sideShape([[-0.13, -0.002], [-0.13, 0.03], [-0.12, 0.04], [0.118, 0.04], [0.128, 0.03], [0.128, -0.002]], [], 0.05, D);
  // 손잡이: 앞다리 · 위 막대 · 뒤 가늠자 블록 (가운데 창이 뚫린 측면 윤곽)
  sideShape([
    [-0.085, 0.04], [-0.07, 0.04], [-0.058, 0.072], [0.07, 0.072], [0.075, 0.04], [0.118, 0.04], [0.118, 0.06], [0.11, 0.092], [-0.06, 0.092], [-0.08, 0.075]
  ], [[[-0.048, 0.046], [0.066, 0.046], [0.062, 0.066], [-0.044, 0.066]]], 0.022, D);
  // 뒤 가늠자: 구멍 가늠자 + 편차 드럼 + 고저 드럼
  box(0.012, 0.016, 0.008, D, 0, 0.098, 0.1);
  add(new THREE.TorusGeometry(0.0035, 0.0014, 6, 10), Mt, 0, 0.1, 0.104);
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 14), Mt, 0.014, 0.096, 0.1, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 18), Mt, 0, 0.056, 0.098);
  // 손잡이 위 홈
  box(0.008, 0.003, 0.11, port, 0, 0.0925, 0.02);
  // 배출구 덮개 · 탄피 막이 · 전진기
  box(0.003, 0.016, 0.07, D, 0.0262, 0.016, -0.005);
  sideShape([[0.06, 0.008], [0.082, 0.008], [0.09, 0.03], [0.07, 0.036], [0.06, 0.03]], [], 0.01, D, 0.03);
  cylZ(0.0075, 0.0075, 0.028, Mt, 0.03, 0.03, 0.1, 12);
  // T자 장전손잡이 (손잡이 밑, 뒤로 당겨짐)
  const chargingHandle = new THREE.Group();
  const chBar = new THREE.Mesh(softBox(0.05, 0.008, 0.012), Mt);
  const chStem = new THREE.Mesh(softBox(0.012, 0.007, 0.03), Mt);
  chStem.position.z = -0.015;
  chargingHandle.add(chBar, chStem);
  const handleRestZ = 0.134;
  chargingHandle.position.set(0, 0.034, handleRestZ);
  group.add(chargingHandle);

  // ---- 하부 ----
  sideShape([
    [-0.112, -0.002], [0.13, -0.002], [0.13, -0.03], [0.07, -0.03], [0.05, -0.034], [-0.03, -0.034], [-0.035, -0.054], [-0.11, -0.054], [-0.116, -0.03]
  ], [], 0.048, D);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), Mt, 0.026, -0.016, -0.02, 0, 0, Math.PI / 2);
  box(0.004, 0.018, 0.012, Mt, -0.026, -0.008, -0.03);
  box(0.004, 0.006, 0.024, Mt, -0.027, -0.012, 0.06, 0.3);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 10), Mt, -0.026, -0.012, 0.07, 0, 0, Math.PI / 2);
  for (const z of [-0.11, 0.11]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.054, 8), Mt, 0, 0.0, z, 0, 0, Math.PI / 2);
  sideShape([[0.0, -0.03], [0.075, -0.03], [0.08, -0.04], [0.07, -0.058], [0.01, -0.058], [0.0, -0.05]],
    [[[0.008, -0.034], [0.068, -0.034], [0.064, -0.053], [0.012, -0.053]]], 0.01, D);
  box(0.005, 0.022, 0.006, Mt, 0, -0.04, 0.03, 0.25);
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

  // ---- 회색 알루미늄 STANAG 탄창 ----
  const magMat = mats.gray || Mt;
  const magMesh = new THREE.Group();
  const fr = [];
  const bk = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = 0.34 * t * t;
    const cy = -0.17 * t;
    const cz = -Math.sin(a) * 0.085 * t;
    fr.push([cz - 0.031 * Math.cos(a), cy - 0.031 * Math.sin(a) * 0.6]);
    bk.push([cz + 0.031 * Math.cos(a), cy + 0.031 * Math.sin(a) * 0.6]);
  }
  sideShape([...fr, ...bk.reverse()], [], 0.028, magMat, 0, magMesh);
  for (const sx of [-1, 1]) for (const dz of [-0.012, 0.012]) add(softBox(0.002, 0.11, 0.006), magMat, sx * 0.0145, -0.075, dz - 0.008, 0.12, 0, 0, magMesh);
  box(0.032, 0.01, 0.068, P, 0, -0.174, -0.03, -0.2, magMesh);
  const magRestPos = { x: 0, y: -0.03, z: -0.072 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 길고 둥근 홈 총열덮개 + 델타링 ----
  const hgZ0 = -0.13;
  const hgLen = 0.27;
  const hgC = hgZ0 - hgLen / 2;
  cylZ(0.034, 0.034, 0.014, D, 0, axisY, hgZ0 - 0.005, 18); // 델타링
  cylZ(0.0295, 0.027, hgLen, P, 0, axisY, hgC, 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = add(new THREE.BoxGeometry(0.004, 0.005, hgLen - 0.02), P, Math.cos(a) * 0.029, axisY + Math.sin(a) * 0.029, hgC);
    rib.rotation.z = a;
  }
  cylZ(0.022, 0.028, 0.012, D, 0, axisY, hgZ0 - hgLen - 0.002, 16); // 앞 마개

  // ---- 총열 · 삼각 가늠쇠 · A2 소염기 ----
  const fsbZ = hgZ0 - hgLen - 0.03;
  cylZ(0.0095, 0.0095, 0.03, Mt, 0, axisY, hgZ0 - hgLen - 0.012, 12);
  box(0.02, 0.022, 0.024, D, 0, axisY, fsbZ);
  sideShape([[fsbZ - 0.012, axisY + 0.01], [fsbZ + 0.014, axisY + 0.01], [fsbZ + 0.006, axisY + 0.05], [fsbZ - 0.006, axisY + 0.05]], [], 0.012, D);
  for (const sx of [-1, 1]) box(0.003, 0.02, 0.012, D, sx * 0.0075, axisY + 0.058, fsbZ);
  box(0.003, 0.016, 0.003, Mt, 0, axisY + 0.056, fsbZ);
  box(0.008, 0.012, 0.016, D, 0, axisY - 0.016, fsbZ + 0.004);
  add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), Mt, 0, axisY - 0.026, fsbZ + 0.004, 0, Math.PI / 2, 0);
  cylZ(0.0085, 0.0085, 0.13, Mt, 0, axisY, fsbZ - 0.078, 12);
  const fhZ = fsbZ - 0.162;
  cylZ(0.0105, 0.0105, 0.04, D, 0, axisY, fhZ, 14);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + Math.PI * 0.12; // A2: 아래쪽은 막힘
    const slot = add(new THREE.BoxGeometry(0.003, 0.003, 0.026), port, Math.cos(a) * 0.0104, axisY + Math.sin(a) * 0.0104, fhZ - 0.004);
    slot.rotation.z = a;
  }
  const muzzleZ = fhZ - 0.022;

  // ---- 고정식 A2 개머리판 ----
  box(0.03, 0.034, 0.014, D, 0, 0.012, 0.135);
  sideShape([
    [0.13, 0.034], [0.42, 0.03], [0.432, 0.026], [0.434, -0.088], [0.42, -0.092], [0.3, -0.06], [0.13, -0.03]
  ], [], 0.044, P, 0, group, 0.008);
  box(0.046, 0.124, 0.01, D, 0, -0.03, 0.437); // 뒤판
  box(0.03, 0.03, 0.002, port, 0.0001, -0.03, 0.4425); // 뒤판 덮개 홈
  add(new THREE.TorusGeometry(0.009, 0.002, 6, 12), Mt, 0, -0.098, 0.4, 0, Math.PI / 2, 0); // 멜빵 고리

  // ---- 운반 손잡이 위 ACOG ----
  addAcogMesh(group, 0.093, -0.005, D, Mt, P, mats.glass);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// M4A1 카빈 (사진 참고)
//  새장형 소염기 · 단 있는 총열 · 삼각 가늠쇠(FSB) · 네 면 레일 총열덮개
//  플랫탑 상부(위 레일 · 접이식 가늠자 · 전진기 · 배출구 덮개 · T자 장전손잡이)
//  하부(벌어진 탄창 삽입구 · 방아쇠울 · A2 권총손잡이) · 휜 STANAG 탄창(창 2개)
//  버퍼튜브 + 6단 신축식 개머리판(갈비 홈 · 조절 레버 · 멜빵 고리)
// ---------------------------------------------------------------------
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

// ---------------------------------------------------------------------
// VSS 빈토레즈 (사진 참고)
//  앞: 일체형 굵은 소음기(총구 쪽 가늠쇠) + 천을 감은 사각 총열덮개 + 위쪽 가늠자
//  가운데: AK식 리시버(덮개·장전손잡이·큰 안전레버) · 짧은 10발 탄창 · AK식 방아쇠울
//  뒤: 큰 구멍 두 개가 뚫린 나무 스켈레톤 개머리판(손잡이 일체) + 구멍 난 고무 버트패드
//  왼쪽 측면 레일에 PSO 조준경
// ---------------------------------------------------------------------
function buildVSS(group, mats) {
  const D = mats.dark;
  const Mt = mats.matte;
  const P = mats.black;
  const wood = new THREE.MeshStandardMaterial({ color: 0xb0743a, roughness: 0.55, metalness: 0.05 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x8a5626, roughness: 0.6, metalness: 0.05 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.98, metalness: 0 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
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
    const bev = Math.min(bevMax, thick * 0.22);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 3, curveSegments: 6 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  // 둥근 모서리 다각형 구멍 (원을 따라 점 생성)
  const roundHole = (z0, z1, y0, y1, r = 0.012) => {
    const pts = [];
    const corners = [[z1 - r, y1 - r, 0], [z0 + r, y1 - r, Math.PI / 2], [z0 + r, y0 + r, Math.PI], [z1 - r, y0 + r, Math.PI * 1.5]];
    for (const [cz, cy, a0] of corners) {
      for (let k = 0; k <= 4; k++) {
        const a = a0 + (k / 4) * (Math.PI / 2);
        pts.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    }
    return pts;
  };
  const axisY = 0.006;

  // ---- AK식 리시버 ----
  sideShape([[-0.145, -0.03], [-0.145, 0.03], [-0.13, 0.036], [0.1, 0.036], [0.118, 0.028], [0.118, -0.03]], [], 0.05, D);
  // 덮개 (위가 둥근 판) + 뒤쪽 계단
  const cover = add(new THREE.CylinderGeometry(0.024, 0.024, 0.2, 16, 1, false, -Math.PI / 2, Math.PI), D, 0, 0.034, -0.015, Math.PI / 2, 0, 0);
  cover.scale.set(1, 1, 0.45);
  box(0.044, 0.01, 0.02, D, 0, 0.04, 0.1);
  // 옆면 프레스 홈 · 리벳
  for (const sx of [-1, 1]) {
    box(0.002, 0.012, 0.1, mats.port, sx * 0.0252, -0.012, -0.05);
    for (const [y, z] of [[-0.02, -0.12], [-0.02, 0.08], [0.012, 0.08], [0.012, -0.12]]) add(new THREE.CylinderGeometry(0.0025, 0.0025, 0.003, 8), Mt, sx * 0.0255, y, z, 0, 0, Math.PI / 2);
  }
  box(0.003, 0.02, 0.07, mats.port, 0.0258, 0.016, -0.03); // 탄피 배출구
  // 큰 안전 레버 (오른쪽, AK식 긴 판)
  const safety = add(softBox(0.003, 0.012, 0.085), Mt, 0.0275, 0.008, 0.02);
  safety.rotation.x = -0.12;
  box(0.006, 0.01, 0.012, Mt, 0.029, 0.0, 0.065);
  // 장전 손잡이 (오른쪽, 앞뒤로 움직임)
  const chargingHandle = new THREE.Group();
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.024, 10), Mt);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(0.034, 0, 0);
  chargingHandle.add(knob);
  const handleRestZ = -0.03;
  chargingHandle.position.set(0, 0.02, handleRestZ);
  group.add(chargingHandle);

  // ---- 방아쇠울 (AK식 납작한 고리) + 방아쇠 ----
  sideShape([[0.035, -0.03], [0.1, -0.03], [0.1, -0.036], [0.088, -0.062], [0.04, -0.062], [0.035, -0.05]],
    [[[0.044, -0.034], [0.092, -0.034], [0.082, -0.056], [0.046, -0.056]]], 0.012, D);
  box(0.005, 0.024, 0.007, Mt, 0, -0.043, 0.06, 0.25);
  box(0.006, 0.01, 0.014, Mt, 0, -0.034, 0.025); // 탄창 멈치

  // ---- 짧은 10발 탄창 (홈 파인 폴리머) ----
  const magMesh = new THREE.Group();
  box(0.032, 0.1, 0.056, P, 0, -0.05, 0, 0, magMesh);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) box(0.002, 0.07, 0.004, P, sx * 0.0165, -0.055, -0.018 + i * 0.012, 0, magMesh);
  box(0.035, 0.01, 0.06, D, 0, -0.103, 0.002, 0, magMesh);
  magMesh.rotation.x = 0.1;
  const magRestPos = { x: 0, y: -0.028, z: -0.06 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 일체형 소음기 + 총열덮개 ----
  // 천을 감은 사각 총열덮개
  box(0.054, 0.056, 0.19, cloth, 0, axisY + 0.002, -0.24);
  for (let i = 0; i < 5; i++) box(0.0545, 0.0565, 0.003, P, 0, axisY + 0.002, -0.16 - i * 0.04);
  box(0.05, 0.05, 0.012, D, 0, axisY, -0.146); // 리시버 결합부
  // 소음기 본체 (굵은 원통) + 고정 링 + 앞 마개
  add(new THREE.CylinderGeometry(0.0225, 0.0225, 0.27, 22), mats.black, 0, axisY, -0.47, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.0235, 0.0235, 0.03, 22), D, 0, axisY, -0.352, Math.PI / 2);
  for (const z of [-0.365, -0.5]) add(new THREE.TorusGeometry(0.0228, 0.0014, 4, 22), Mt, 0, axisY, z);
  add(new THREE.CylinderGeometry(0.019, 0.0225, 0.012, 22), D, 0, axisY, -0.611, Math.PI / 2);
  const muzzleZ = -0.62;
  // 가늠자 (덮개 앞쪽 위) · 가늠쇠 (총구 쪽 위, 보호 날개)
  box(0.02, 0.008, 0.03, D, 0, axisY + 0.034, -0.17);
  const leaf = add(softBox(0.016, 0.004, 0.034), Mt, 0, axisY + 0.04, -0.17);
  leaf.rotation.x = 0.08;
  box(0.012, 0.01, 0.014, D, 0, axisY + 0.027, -0.585);
  for (const sx of [-1, 1]) box(0.003, 0.016, 0.012, D, sx * 0.006, axisY + 0.038, -0.585);
  box(0.003, 0.014, 0.004, D, 0, axisY + 0.036, -0.585);

  // ---- 나무 스켈레톤 개머리판 (손잡이 일체, 큰 구멍 두 개) ----
  sideShape([
    [0.108, 0.034], [0.395, 0.026], [0.42, 0.018], [0.425, -0.104], [0.165, -0.122], [0.14, -0.118], [0.118, -0.095], [0.098, -0.03], [0.108, -0.03]
  ], [
    roundHole(0.16, 0.235, -0.1, -0.006, 0.014),
    roundHole(0.262, 0.392, -0.084, -0.004, 0.016)
  ], 0.034, wood, 0, group, 0.007);
  // 손잡이 쪽 어두운 나뭇결 띠 · 개머리판 금속 결합판
  box(0.0345, 0.004, 0.05, woodDark, 0, -0.06, 0.13);
  box(0.04, 0.05, 0.012, D, 0, 0.004, 0.113);
  // 구멍 난 고무 버트패드
  box(0.036, 0.13, 0.014, P, 0, -0.042, 0.432);
  for (let r = 0; r < 6; r++) {
    for (const sx of [-1, 1]) add(new THREE.CircleGeometry(0.0026, 8), mats.port, sx * 0.0182, -0.095 + r * 0.021, 0.432, 0, sx * Math.PI / 2, 0);
  }

  // ---- 왼쪽 측면 레일 + PSO 조준경 ----
  box(0.006, 0.02, 0.09, D, -0.028, 0.004, -0.02);
  addPSOMesh(group, 0.098, -0.04, D, Mt, P);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// ---------------------------------------------------------------------
// UMP45 (사진 참고): 긴 원통 소음기 · 평평한 상부 + 위 레일 · 후드형 가늠쇠 / 가늠자 블록
//  앞쪽 측면 레일 블록 + 하부 레일 수직 손잡이 · 왼쪽 앞 장전 손잡이
//  일체형 큰 방아쇠울 · 뒤로 기운 권총손잡이 · 일자형 .45 탄창(잔탄 확인창)
//  삼각 구멍이 뚫린 스켈레톤 접이식 개머리판
// ---------------------------------------------------------------------
function buildUMP45(group, mats) {
  const P = mats.black;            // 폴리머 몸체
  const D = mats.dark;             // 금속
  const Mt = mats.matte;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  // 측면 윤곽(z, y)을 X 두께로 돌출 (구멍 지원)
  const sideShape = (outer, holes, thick, mat, x = 0, parent = group) => {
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
    const bev = Math.min(0.004, thick * 0.2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const axisY = 0.012;

  // ---- 상부 리시버 (앞쪽이 약간 낮아지는 긴 몸체) ----
  sideShape([
    [-0.2, -0.026], [-0.2, 0.036], [-0.19, 0.044], [0.13, 0.044], [0.145, 0.036], [0.15, 0.0], [0.15, -0.026]
  ], [], 0.058, P);
  // 하부: 탄창 삽입구 ~ 손잡이 뿌리
  sideShape([
    [-0.075, -0.024], [0.13, -0.024], [0.13, -0.052], [0.085, -0.052], [0.06, -0.044], [-0.04, -0.044], [-0.075, -0.034]
  ], [], 0.052, P);
  // 몸체 옆면 패널 라인 · 각인 자리 · 탄피 배출구
  for (const sx of [-1, 1]) {
    box(0.002, 0.003, 0.32, mats.port, sx * 0.0292, 0.004, -0.03);
    box(0.002, 0.016, 0.05, D, sx * 0.0293, 0.02, 0.02);
  }
  box(0.003, 0.018, 0.06, mats.port, 0.0295, 0.026, -0.03); // 배출구 (오른쪽)
  // 위 레일 (짧은 피카티니) + 이빨
  box(0.024, 0.008, 0.17, D, 0, 0.048, 0.0);
  for (let i = 0; i < 12; i++) box(0.026, 0.004, 0.006, Mt, 0, 0.054, -0.075 + i * 0.0135);
  // 가늠쇠: 둥근 보호 후드 + 기둥
  box(0.03, 0.012, 0.028, P, 0, 0.05, -0.175);
  for (const sx of [-1, 1]) box(0.006, 0.03, 0.022, P, sx * 0.012, 0.068, -0.175);
  box(0.004, 0.02, 0.006, D, 0, 0.064, -0.175);
  // 가늠자: 회전 드럼 블록
  box(0.032, 0.02, 0.03, P, 0, 0.054, 0.128);
  add(new THREE.CylinderGeometry(0.011, 0.011, 0.028, 12), D, 0, 0.068, 0.128, 0, 0, Math.PI / 2);

  // ---- 앞쪽 레일: 양옆 홈 블록 + 아래 레일 + 수직 손잡이 ----
  for (const sx of [-1, 1]) {
    box(0.008, 0.024, 0.09, D, sx * 0.032, 0.012, -0.135);
    for (let i = 0; i < 7; i++) box(0.01, 0.026, 0.005, Mt, sx * 0.033, 0.012, -0.172 + i * 0.012);
    for (const z of [-0.178, -0.092]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8), Mt, sx * 0.037, 0.012, z, 0, 0, Math.PI / 2);
  }
  box(0.024, 0.008, 0.09, D, 0, -0.03, -0.135);
  for (let i = 0; i < 6; i++) box(0.026, 0.004, 0.006, Mt, 0, -0.036, -0.17 + i * 0.013);
  // 수직 손잡이 (홈 파인 원통 + 끝 마개)
  add(new THREE.CylinderGeometry(0.012, 0.0125, 0.075, 14), P, 0, -0.075, -0.14);
  for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.0125, 0.0018, 4, 14), P, 0, -0.06 - i * 0.009, -0.14, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.014, 0.012, 0.01, 14), D, 0, -0.116, -0.14);
  box(0.02, 0.01, 0.03, D, 0, -0.037, -0.14);

  // ---- 장전 손잡이 (왼쪽 위 앞, 앞뒤로 움직임) ----
  const chargingHandle = new THREE.Group();
  const ch = new THREE.Mesh(softBox(0.022, 0.01, 0.014), D);
  ch.position.set(-0.04, 0, 0);
  const chStem = new THREE.Mesh(softBox(0.014, 0.007, 0.008), D);
  chStem.position.set(-0.03, 0, 0);
  chargingHandle.add(ch, chStem);
  const handleRestZ = -0.16;
  chargingHandle.position.set(0, 0.038, handleRestZ);
  group.add(chargingHandle);
  box(0.004, 0.006, 0.07, mats.port, -0.0295, 0.038, -0.13); // 장전 손잡이 홈

  // ---- 방아쇠울 (일체형 큰 고리) · 방아쇠 · 손잡이 ----
  sideShape([
    [0.01, -0.044], [0.095, -0.044], [0.1, -0.075], [0.09, -0.086], [0.02, -0.086], [0.006, -0.074]
  ], [[[0.022, -0.05], [0.086, -0.05], [0.09, -0.07], [0.082, -0.078], [0.03, -0.078], [0.02, -0.068]]], 0.016, P);
  box(0.006, 0.026, 0.008, D, 0, -0.058, 0.045, 0.2);
  // 권총손잡이: 뒤로 기울고 손가락 홈
  const gripTilt = new THREE.Group();
  gripTilt.position.set(0, -0.05, 0.112);
  gripTilt.rotation.x = -0.32;
  group.add(gripTilt);
  sideShape([
    [-0.022, 0.0], [0.024, 0.0], [0.028, -0.03], [0.026, -0.07], [0.03, -0.1], [0.024, -0.115], [-0.016, -0.115], [-0.024, -0.1], [-0.02, -0.06], [-0.026, -0.03]
  ], [], 0.032, P, 0, gripTilt);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0335, 0.0022, 0.03), P);
    r.position.set(0, -0.03 - i * 0.012, 0.002);
    gripTilt.add(r);
  }
  // 조정간 (왼쪽) · 탄창 멈치
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), D, -0.03, -0.006, 0.075, 0, 0, Math.PI / 2);
  box(0.004, 0.006, 0.022, D, -0.032, -0.006, 0.086, 0.4);
  box(0.006, 0.012, 0.014, D, -0.028, -0.034, -0.03);

  // ---- 탄창: 일자형 .45 (아래가 살짝 앞으로) + 잔탄 확인창 + 바닥판 ----
  const magMesh = new THREE.Group();
  box(0.03, 0.17, 0.044, P, 0, -0.085, 0, 0, magMesh);
  for (const sx of [-1, 1]) {
    box(0.0015, 0.12, 0.006, mats.shellBrass || D, sx * 0.0152, -0.09, 0.004, 0, magMesh);
    for (let i = 0; i < 8; i++) box(0.002, 0.0025, 0.007, mats.port, sx * 0.0155, -0.04 - i * 0.015, 0.004, 0, magMesh);
  }
  box(0.034, 0.012, 0.05, D, 0, -0.172, 0.0, 0, magMesh);
  box(0.031, 0.02, 0.046, P, 0, -0.004, 0, 0, magMesh);
  magMesh.rotation.x = 0.06;
  const magRestPos = { x: 0, y: -0.03, z: -0.03 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 소음기: 긴 원통 + 앞 마개 + 뒤 결합 링 ----
  box(0.034, 0.03, 0.016, D, 0, axisY, -0.207);
  add(new THREE.CylinderGeometry(0.0235, 0.0235, 0.018, 20), D, 0, axisY, -0.22, Math.PI / 2);
  for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.0236, 0.0012, 4, 20), Mt, 0, axisY, -0.214 - i * 0.004);
  add(new THREE.CylinderGeometry(0.021, 0.021, 0.2, 22), mats.black, 0, axisY, -0.33, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.0205, 0.021, 0.008, 22), D, 0, axisY, -0.434, Math.PI / 2);
  const muzzleZ = -0.44;
  const muzzleY = axisY;

  // ---- 스켈레톤 접이식 개머리판 (삼각 구멍) ----
  box(0.03, 0.05, 0.02, P, 0, 0.004, 0.158); // 접철 힌지 블록
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.034, 10), D, 0, 0.024, 0.158, 0, 0, Math.PI / 2);
  sideShape([
    [0.165, 0.03], [0.32, 0.03], [0.345, 0.04], [0.36, 0.035], [0.362, -0.11], [0.338, -0.112], [0.33, -0.08], [0.165, -0.03]
  ], [
    [[0.18, 0.016], [0.25, 0.016], [0.18, -0.018]],
    [[0.265, 0.016], [0.322, 0.016], [0.322, -0.058], [0.2, -0.024]],
    [[0.336, 0.02], [0.348, 0.02], [0.348, -0.09], [0.336, -0.085]]
  ], 0.022, P);
  box(0.03, 0.15, 0.012, mats.rubber || P, 0, -0.035, 0.364); // 버트패드

  // 위 레일에 그린서클 도트사이트
  addRoundRedDotOptic(group, 0.092, -0.01, true, D, mats.glass, Mt);

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY };
}

// ---------------------------------------------------------------------
// 2차 세계대전 총기 (노르망디 상륙작전)
//  미군: M1 개런드 · M1 카빈 · 톰슨 M1A1 · BAR M1918A2 · M1903A4 스프링필드(2.5배 조준경)
//  독일군: Kar98k · MP40 · StG44 · (MG42 = MG3 외형 공용) · P08 루거(권총 표)
//  좌표: -z 가 총구 방향, 총열 축 높이 A, 가늠자 · 가늠쇠 위 끝 = 조준선 SY (adsPos.y = -SY)
// ---------------------------------------------------------------------
const WW2_GUNS = { garand: 1, m1carbine: 1, thompson: 1, bar: 1, m1903: 1, kar98k: 1, mp40: 1, stg44: 1 };

// 나무 개머리 결 텍스처 (종류별로 한 번만 만들어 공유)
//  beech(너도밤나무, Kar98k): 붉은 줄 · 화살촉 모양 결 · 작은 반점이 뚜렷
//  walnut(호두나무, M1903): 고르고 매끈한 붉은 갈색, 결이 가늘고 반점이 적음
//  lightwalnut(밝은 호두나무, 톰슨): walnut 결에 노란빛 도는 밝은 갈색
//  aklaminate(AK 적층 합판): 붉은 니스 아래 곧게 뻗은 층 무늬, 반점 거의 없음
const _woodGrainTex = {};
function woodGrainTexture(kind) {
  if (_woodGrainTex[kind]) return _woodGrainTex[kind];
  const light = kind === 'lightwalnut';
  const lam = kind === 'aklaminate';
  const walnut = kind === 'walnut' || light;
  const W = 2048, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  let seed = walnut ? 1903 : 98;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = lam ? 'rgb(124,40,16)' : light ? 'rgb(150,92,50)' : walnut ? 'rgb(118,50,26)' : 'rgb(112,56,30)';
  g.fillRect(0, 0, W, H);
  if (lam) {
    // 합판 층: 곧고 긴 띠가 겹겹이 (밝은 주황 · 짙은 적갈색이 번갈아)
    for (let i = 0; i < 90; i++) {
      const y = rnd() * H, h = 2 + rnd() * 14;
      g.fillStyle = rnd() < 0.5 ? 'rgba(170,64,24,' + (0.08 + rnd() * 0.16) + ')' : 'rgba(58,14,4,' + (0.08 + rnd() * 0.2) + ')';
      g.fillRect(0, y, W, h);
    }
  }
  // 큰 얼룩 (색 차이)
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W, y = rnd() * H, r = 60 + rnd() * 220;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.5;
    gr.addColorStop(0, dark ? 'rgba(60,24,12,' + (walnut ? 0.16 : 0.22) + ')' : 'rgba(150,66,34,' + (walnut ? 0.14 : 0.2) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 가로 나뭇결
  const wavy = (y0, amp, per, ph, x0, x1) => {
    g.beginPath();
    for (let x = x0; x <= x1; x += 16) {
      const y = y0 + Math.sin(x / per + ph) * amp + Math.sin(x / (per * 0.37) + ph * 2) * amp * 0.3;
      if (x === x0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  };
  for (let i = 0; i < (walnut ? 420 : 520); i++) {
    const a = (walnut ? 0.04 : 0.06) + rnd() * (walnut ? 0.14 : 0.2);
    g.strokeStyle = rnd() < (walnut ? 0.8 : 0.7) ? 'rgba(58,22,10,' + a + ')' : 'rgba(165,74,38,' + a + ')';
    g.lineWidth = 0.5 + rnd() * (walnut ? 1.2 : 1.8);
    wavy(rnd() * H, 1 + rnd() * (walnut ? 3 : 5), 160 + rnd() * 500, rnd() * 6, 0, W);
  }
  // 붉은 줄무늬
  for (let i = 0; i < (walnut ? 10 : 26); i++) {
    g.strokeStyle = 'rgba(' + (light ? '170,104,56,' : walnut ? '170,64,32,' : '190,80,38,') + (0.1 + rnd() * 0.14) + ')';
    g.lineWidth = 3 + rnd() * 7;
    const x0 = rnd() * W * 0.8;
    wavy(rnd() * H, 2 + rnd() * 4, 200 + rnd() * 300, rnd() * 6, x0, x0 + 200 + rnd() * 700);
  }
  // 화살촉(>) 모양 결: 총구 쪽을 향함
  for (let i = 0; i < (lam ? 3 : walnut ? 6 : 14); i++) {
    const cx = rnd() * W, cy = 60 + rnd() * (H - 120);
    const n = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) {
      const a = (walnut ? 0.1 : 0.18) + rnd() * (walnut ? 0.12 : 0.2);
      g.strokeStyle = (rnd() < 0.5 ? 'rgba(185,74,34,' : 'rgba(70,30,14,') + a + ')';
      g.lineWidth = 1.5 + rnd() * 2.5;
      const sp = 10 + k * 9, len = 120 + k * 40 + rnd() * 60;
      g.beginPath();
      g.moveTo(cx - len, cy - sp - len * 0.12);
      g.quadraticCurveTo(cx - sp * 0.6, cy - sp * 0.5, cx + sp * 0.4, cy);
      g.quadraticCurveTo(cx - sp * 0.6, cy + sp * 0.5, cx - len, cy + sp + len * 0.12);
      g.stroke();
    }
  }
  // 작은 반점 (방사조직 · 호두나무는 도관 구멍)
  for (let i = 0; i < (lam ? 600 : walnut ? 2500 : 5000); i++) {
    g.fillStyle = (rnd() < (walnut ? 0.8 : 0.5) ? 'rgba(50,20,8,' : 'rgba(150,62,30,') + (0.1 + rnd() * 0.22) + ')';
    g.fillRect(rnd() * W, rnd() * H, walnut ? 1 + rnd() * 4 : 2 + rnd() * 6, 1);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // 모델 좌표(옆면 UV = z, y) 1.2 x 0.3 단위가 텍스처 한 장. 경계가 총 위에 오지 않게 이동
  t.repeat.set(1 / 1.2, 1 / 0.3);
  t.offset.set(0.4, 0.6);
  t.anisotropy = 8;
  _woodGrainTex[kind] = t;
  return t;
}

// 옆모습 윤곽 [z, y]를 두께만큼 밀어내고 모서리를 둥글게 깎은 형상 (bevelOffset으로 윤곽 크기는 그대로)
function roundedSideGeo(outer, thick, bev) {
  const sh = new THREE.Shape();
  sh.moveTo(-outer[0][0], outer[0][1]);
  for (let i = 1; i < outer.length; i++) sh.lineTo(-outer[i][0], outer[i][1]);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9,
    bevelOffset: -bev * 0.9, bevelSegments: 5, curveSegments: 6
  });
  geo.translate(0, 0, -(thick - bev * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

// 닳은 회색 강철 (StG44 사진: 도장이 벗겨진 맨 강철 · 산화 얼룩 · 긁힘)
let _wornSteelTex = null;
function wornSteelTexture() {
  if (_wornSteelTex) return _wornSteelTex;
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  let seed = 91;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = 'rgb(128,125,120)';
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 12000; i++) {
    const v = 100 + rnd() * 60;
    g.fillStyle = 'rgba(' + v + ',' + (v - 2) + ',' + (v - 6) + ',0.45)';
    g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * N, y = rnd() * N, r = 12 + rnd() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(72,64,56,0.2)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = 'rgba(205,203,198,' + (0.08 + rnd() * 0.2) + ')';
    g.lineWidth = 0.5 + rnd();
    const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI, l = 8 + rnd() * 40;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.anisotropy = 8;
  _wornSteelTex = t;
  return t;
}
// ---------------------------------------------------------------------
// 루거 P08: 사진 왼쪽 옆모습(총구가 왼쪽) 픽셀 좌표를 따라 그림. 1px = K (전장 약 0.222)
//  가늘고 긴 총열 · 총열 연장부(리시버) · 무릎처럼 꺾이는 토글(손잡이 둥근 톱니) · 비스듬한 손잡이(격자 무늬 나무)
//  발사 시 토글이 위로 꺾임: slideMesh(장면에 넣지 않는 대리 객체)의 z 를 읽어 토글 관절을 계산
// ---------------------------------------------------------------------
let _lugerCheckTex = null;
function lugerCheckerTexture() {
  if (_lugerCheckTex) return _lugerCheckTex;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgb(92,56,40)';
  g.fillRect(0, 0, N, N);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(30,16,10,0.85)';
  for (let i = -N; i < N * 2; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + N, N); g.stroke();
    g.beginPath(); g.moveTo(i, N); g.lineTo(i + N, 0); g.stroke();
  }
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(150,100,74,0.35)';
  for (let i = -N; i < N * 2; i += 16) {
    g.beginPath(); g.moveTo(i + 3, 0); g.lineTo(i + 3 + N, N); g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(36, 36);
  t.anisotropy = 8;
  _lugerCheckTex = t;
  return t;
}
// M2-2 화염방사기 분사관(wand): 연료관 + 앞 손잡이(연료 밸브) + 뒤 손잡이(점화 방아쇠) + 점화 실린더 + 노즐, 뒤로 이어지는 호스
function buildFlamethrower(group) {
  const S = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const steel = S(0x3d4038, 0.45, 0.75);
  const dark = S(0x1e201c, 0.6, 0.5);
  const olive = S(0x4b5236, 0.7, 0.35);
  const brass = S(0xa8873c, 0.35, 0.85);
  const rubber = S(0x161616, 0.9, 0.05);
  const wood = S(0x5a3a22, 0.7, 0.05);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const RX = Math.PI / 2;
  // 연료관 (본체)
  add(new THREE.CylinderGeometry(0.017, 0.017, 0.9, 16), steel, 0, 0, -0.42, RX);
  // 연료관 고정 띠
  for (const z of [-0.12, -0.36, -0.62]) add(new THREE.CylinderGeometry(0.021, 0.021, 0.018, 16), dark, 0, 0, z, RX);
  // 노즐 끝: 굵어졌다 좁아지는 분사구 + 앞쪽 가드
  add(new THREE.CylinderGeometry(0.024, 0.02, 0.07, 16), steel, 0, 0, -0.9, RX);
  add(new THREE.CylinderGeometry(0.014, 0.024, 0.05, 16), dark, 0, 0, -0.955, RX);
  add(new THREE.TorusGeometry(0.014, 0.004, 6, 16), dark, 0, 0, -0.978);
  // 점화 실린더 (노즐 아래, 5발 회전식 점화 카트리지)
  add(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 18), olive, 0, -0.05, -0.8, RX);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 18), dark, 0, -0.05, -0.865, RX);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10), brass, Math.cos(a) * 0.02, -0.05 + Math.sin(a) * 0.02, -0.874, RX);
  }
  add(new THREE.BoxGeometry(0.02, 0.05, 0.03), dark, 0, -0.025, -0.8);
  // 앞 손잡이 (아래로) + 연료 밸브 레버
  add(new THREE.CylinderGeometry(0.019, 0.017, 0.13, 12), wood, 0, -0.08, -0.5, 0.15);
  add(new THREE.BoxGeometry(0.03, 0.03, 0.05), steel, 0, -0.012, -0.5);
  add(new THREE.BoxGeometry(0.012, 0.075, 0.016), dark, 0, -0.05, -0.455, -0.4);
  // 뒤 손잡이 (권총형) + 점화 방아쇠 + 방아쇠울
  add(new THREE.BoxGeometry(0.03, 0.12, 0.042), wood, 0, -0.07, -0.02, 0.28);
  add(new THREE.BoxGeometry(0.036, 0.035, 0.07), steel, 0, -0.008, -0.04);
  add(new THREE.BoxGeometry(0.006, 0.03, 0.01), dark, 0, -0.04, -0.07, 0.3);
  add(new THREE.TorusGeometry(0.022, 0.004, 6, 12, Math.PI), dark, 0, -0.045, -0.075, 0, RX, -RX);
  // 연료 호스: 뒤 손잡이 아래에서 등 쪽 연료통으로 (둥글게 늘어짐)
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(0.01 + t * 0.06, -0.02 - Math.sin(t * Math.PI * 0.9) * 0.16 - t * 0.12, 0.04 + t * 0.42)); }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 8, false), rubber, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 12), brass, 0.01, -0.02, 0.045, RX);
  // 노즐의 작은 점화 불꽃 (발사 중이 아닐 때도 깜빡임)
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.35, 'rgba(255,170,60,0.85)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pilot = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  pilot.scale.set(0.035, 0.05, 1);
  pilot.position.set(0, -0.02, -0.99);
  pilot.userData.pilot = true;
  group.add(pilot);
  group.userData.pilot = pilot;
  return { muzzleY: 0, muzzleZ: -0.98 };
}

function buildLuger(group) {
  const K = 0.000532;
  const XS = 1 / 0.75;
  const By = 0.025; // 총열 중심 높이
  const Z = (x) => -0.155 + (x - 78) * K;
  const Y = (y) => By - (y - 128.5) * K;
  const P = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
  const zc = (a, b) => Z((a + b) / 2);
  const len = (a, b) => Math.abs(b - a) * K;
  const SY = Y(99.5); // 조준선 (catalog adsPos.y = -SY)
  const paint = akPaintTexture();
  const lM = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0x9a9ca2, roughness: 0.4, metalness: 0.82 }); // 흑청 강철
  const lEdge = new THREE.MeshStandardMaterial({ color: 0x4a4e55, roughness: 0.25, metalness: 0.92 });
  const lHole = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.9 });
  const ct = lugerCheckerTexture();
  const lWood = new THREE.MeshStandardMaterial({ map: ct, bumpMap: ct, bumpScale: 0.00025, color: 0x8a6c62, roughness: 0.62, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, l, mat, x, y, z, seg = 18, parent = group) => add(new THREE.CylinderGeometry(r1, r2, l, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const piece = (pts, thick, bev, mat, parent = group) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0, parent);
  const disc = (r, t, mat, x, y, z, seg = 18, parent = group) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2, parent);

  // ---- 총열 (앞 고리) · 총구 · 가늠쇠 ----
  cylZ(0.0068, 0.0068, len(78, 242), lM, 0, By, zc(78, 242), 22);
  cylZ(0.0071, 0.0071, len(99, 106), lM, 0, By, zc(99, 106), 22);
  cylZ(0.0026, 0.0026, 0.003, lHole, 0, By, Z(78) - 0.0004, 12);
  piece([[80, 117], [83, 106], [87, 100], [94, 99.2], [97, 117]], 0.0026 * XS, 0.0006, lM);
  const muzzleZ = Z(78);
  // ---- 총열 연장부(리시버) + 왼쪽 옆판 ----
  piece([[240, 117], [252, 108], [335, 106], [398, 108], [400, 138], [335, 145], [335, 158], [245, 158], [240, 146]], 0.02 * XS, 0.003, lM);
  box(0.0016 * XS, len(116, 160), len(293, 320), lM, -0.0108 * XS, Y(138), zc(293, 320));
  box(0.0012 * XS, 0.0012, len(296, 317), lHole, -0.0118 * XS, Y(122), zc(296, 317));
  // ---- 프레임: 앞 덮개 · 뒤 귀(토글 경사로) · 뒤 축 핀 ----
  piece([[245, 156], [335, 150], [400, 140], [440, 129], [445, 104], [478, 101], [492, 108], [495, 121], [491, 170], [474, 182], [350, 181], [330, 179], [300, 181], [262, 180], [246, 172]], 0.022 * XS, 0.0035, lM);
  disc(0.0018, 0.0234, lEdge, 0, Y(121), Z(472)); // 뒤 축 핀
  // 분해 레버 손잡이(톱니) · 탄창 멈치 단추 · 안전 레버(왼쪽 뒤)
  disc(0.0048, 0.003, lEdge, -0.0122 * XS, Y(168), Z(276), 20);
  box(0.0014 * XS, 0.004, len(256, 300), lM, -0.0116 * XS, Y(168), zc(256, 300));
  disc(0.0052, 0.003, lEdge, -0.0122 * XS, Y(212), Z(345), 20);
  add(softBox(0.0022 * XS, 0.004, 0.017), lEdge, -0.0118 * XS, Y(158), Z(466)).rotation.x = 0.85;
  disc(0.0028, 0.003, lEdge, -0.0124 * XS, Y(148), Z(477), 14);
  // ---- 둥근 방아쇠울 · 갈고리 방아쇠 ----
  {
    const sh = new THREE.Shape();
    const cx = -Z(302), cy = Y(212);
    sh.absellipse(cx, cy, len(0, 37), len(0, 33), 0, Math.PI * 2, false);
    const hp = new THREE.Path();
    hp.absellipse(cx, cy, len(0, 30), len(0, 27), 0, Math.PI * 2, true);
    sh.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008 * XS, bevelEnabled: false, curveSegments: 28 });
    g.translate(0, 0, -0.004 * XS);
    add(g, lM, 0, 0, 0, 0, Math.PI / 2, 0);
    piece([[321, 181], [330, 186], [334, 200], [329, 220], [316, 232], [310, 229], [320, 216], [325, 199], [318, 187]], 0.0055 * XS, 0.0012, lEdge);
  }
  // ---- 손잡이: 금속 테 + 격자 무늬 나무 판 + 아래 고리 ----
  piece([[330, 175], [340, 186], [352, 225], [372, 255], [395, 290], [415, 322], [432, 350], [440, 366], [470, 373], [505, 371], [516, 350], [512, 325],
    [495, 295], [470, 262], [458, 230], [460, 200], [475, 183], [490, 172]], 0.026 * XS, 0.004, lM);
  piece([[345, 184], [356, 222], [376, 252], [398, 287], [418, 318], [434, 344], [446, 357], [470, 361], [497, 356], [502, 343], [496, 322], [479, 296],
    [458, 266], [449, 232], [451, 201], [466, 186]], 0.031 * XS, 0.0025, lWood);
  disc(0.0036, 0.032 * XS * 0.75, lEdge, 0, Y(322), Z(466), 14); // 손잡이 나사
  // ---- 탄창 (손잡이 기울기, 아래 둥근 손잡이 단추 보임) ----
  const magMesh = new THREE.Group();
  const ang = -Math.atan2(len(0, 100), len(0, 180));
  box(0.014 * XS, 0.118, 0.022, lM, 0, 0, 0, 0, magMesh);
  disc(0.0068, 0.02 * XS * 0.75, lEdge, 0, -0.064, 0.002, 20, magMesh);
  disc(0.0072, 0.003, lHole, 0, -0.064, 0.002, 20, magMesh);
  magMesh.rotation.x = ang;
  const magRestPos = { x: 0, y: Y(282), z: Z(447) };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // ---- 토글: 노리쇠뭉치(앞뒤로) · 앞 고리 · 뒤 고리(둥근 톱니 손잡이 · 가늠자 홈) ----
  const pinY = Y(116);
  const zB0 = Z(376), zKn = Z(422), zR = Z(470);
  const L1 = zKn - zB0, L2 = zR - zKn;
  // 대리 객체 z (발사 반동 0~0.045, 장전 0~0.05) → 토글 꺾임.
  //  토글 부품보다 먼저 group 에 넣고 updateMatrix 에서 자세를 계산 → 같은 프레임의 행렬 갱신에 반영됨
  const slideMesh = new THREE.Object3D();
  group.add(slideMesh);
  const breech = new THREE.Group();
  group.add(breech);
  box(0.012 * XS, len(103, 130), len(330, 378), lM, 0, Y(116.5), zc(330, 378) - zB0, 0, breech);
  box(0.0125 * XS, 0.0012, len(334, 374), lEdge, 0, Y(103.5), zc(334, 374) - zB0, 0, breech);
  const link1 = new THREE.Group();
  group.add(link1);
  box(0.0115 * XS, len(101, 128), L1, lM, 0, Y(114.5) - pinY, L1 / 2, 0, link1);
  const link2 = new THREE.Group();
  group.add(link2);
  box(0.0115 * XS, len(100, 132), L2, lM, 0, Y(116) - pinY, L2 / 2, 0, link2);
  for (const sx of [-1, 1]) {
    disc(0.0092, 0.0045, lM, sx * 0.0085 * XS, Y(114) - pinY, 0.001, 24, link2);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      box(0.0042 * XS, 0.0013, 0.0013, lEdge, sx * 0.0085 * XS, Y(114) - pinY + Math.sin(a) * 0.0092, 0.001 + Math.cos(a) * 0.0092, 0, link2);
    }
    disc(0.0026, 0.0048, lHole, sx * 0.0087 * XS, Y(114) - pinY, 0.001, 14, link2);
  }
  // 뒤 고리 위 가늠자 홈 (홈 바닥 = 조준선)
  const nz = Z(452) - zKn;
  for (const sx of [-1, 1]) box(0.0034 * XS, 0.0046, 0.004, lM, sx * 0.0036 * XS, SY + 0.0012 - pinY, nz, 0, link2);
  box(0.0115 * XS, 0.0016, 0.004, lM, 0, SY - 0.0019 - pinY, nz, 0, link2);
  const pose = () => {
    const t = Math.min(1, Math.max(0, slideMesh.position.z / 0.04));
    const d = t * 0.03;
    const zb = zB0 + d;
    const D = zR - zb;
    const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const kz = zb + a, ky = pinY + h;
    breech.position.set(0, 0, zb);
    link1.position.set(0, pinY, zb);
    link1.rotation.x = -Math.atan2(h, a);
    link2.position.set(0, ky, kz);
    link2.rotation.x = Math.atan2(ky - pinY, zR - kz);
  };
  pose();
  slideMesh.updateMatrix = function () {
    THREE.Object3D.prototype.updateMatrix.call(this);
    pose();
  };
  return { slideMesh, magMesh, magRestPos, muzzleY: By, muzzleZ };
}

// ---------------------------------------------------------------------
// 콜트 M1911: 사진 왼쪽 옆모습(총구가 왼쪽) 픽셀 좌표를 따라 그림. 1px = K (전장 약 0.216)
//  긴 슬라이드(뒤쪽 세로 톱니 · 각인) · 짧은 총열 부싱 · 둥근 방아쇠울 · 긴 방아쇠
//  격자 무늬 호두나무 손잡이(나사 2개) · 손잡이 안전장치 꼬리 · 젖혀진 공이치기 · 슬라이드 멈치 · 엄지 안전장치
//  slideMesh(그룹)는 원점 기준 → 발사/장전 시 z 로 뒤로 밀림
// ---------------------------------------------------------------------
// 총기 각인 글자 텍스처 (투명 배경, 어두운 각인 + 아래 밝은 테두리)
const _rollMarkCache = {};
function rollMarkTexture(lines, dark = true) {
  const key = lines.join('|') + (dark ? 'd' : 'l');
  if (_rollMarkCache[key]) return _rollMarkCache[key];
  const W = 2048, H = 64 * lines.length + 16;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  g.font = 'bold 50px Arial, sans-serif';
  g.textBaseline = 'middle';
  const longest = Math.max(...lines.map((l) => g.measureText(l).width));
  const sc = Math.min(1, (W - 20) / longest);
  g.setTransform(sc, 0, 0, 1, 10, 0);
  lines.forEach((l, i) => {
    const y = 40 + i * 64;
    if (dark) {
      g.fillStyle = 'rgba(235,235,240,0.35)';
      g.fillText(l, 1, y + 2);
      g.fillStyle = 'rgba(28,28,32,0.85)';
    } else {
      g.fillStyle = 'rgba(190,192,198,0.8)';
    }
    g.fillText(l, 0, y);
  });
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  _rollMarkCache[key] = t;
  return t;
}
function buildM1911(group) {
  const K = 0.000383;
  const XS = 1 / 0.75;
  const By = 0.02; // 총열 중심 높이
  const Z = (x) => -0.14 + (x - 8) * K;
  const Y = (y) => By - (y - 48) * K;
  const P = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
  const zc = (a, b) => Z((a + b) / 2);
  const len = (a, b) => Math.abs(b - a) * K;
  const SY = Y(13); // 조준선 = 가늠쇠 꼭대기 (catalog adsPos.y = -SY)
  const ws = wornSteelTexture();
  const sM = new THREE.MeshStandardMaterial({ map: ws, roughnessMap: ws, color: 0xaeb3ba, roughness: 0.36, metalness: 0.86 }); // 닳은 강철
  const sDark = new THREE.MeshStandardMaterial({ map: ws, color: 0x6c7078, roughness: 0.42, metalness: 0.82 });
  const sEdge = new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.3, metalness: 0.9 });
  const sHole = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.9 });
  const ct = lugerCheckerTexture();
  const wood = new THREE.MeshStandardMaterial({ map: ct, bumpMap: ct, bumpScale: 0.00025, color: 0x5c4c48, roughness: 0.6, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, l, mat, x, y, z, seg = 20, parent = group) => add(new THREE.CylinderGeometry(r1, r2, l, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const piece = (pts, thick, bev, mat, parent = group, xo = 0) => add(roundedSideGeo(P(pts), thick, bev), mat, xo, 0, 0, 0, Math.PI / 2, 0, parent);
  const disc = (r, t, mat, x, y, z, seg = 18, parent = group) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2, parent);
  const SW = 0.0234; // 슬라이드 폭
  const FW = 0.0222; // 프레임 폭
  const GW = 0.0322; // 손잡이 판 포함 폭

  // ================= 슬라이드 (움직이는 부분) =================
  const slideMesh = new THREE.Group();
  group.add(slideMesh);
  // 윗부분 + 앞 코(조금 좁음 → 사진의 가로 그림자 단)
  piece([[10, 22], [485, 21], [492, 24], [497, 32], [497, 70], [118, 70], [106, 61], [90, 56], [12, 55], [8, 40]], SW * XS, 0.0026, sM, slideMesh);
  piece([[9, 52], [92, 53], [110, 60], [121, 70], [121, 108], [14, 109], [9, 101]], (SW - 0.0016) * XS, 0.0028, sM, slideMesh);
  // 뒤쪽 세로 톱니 (양옆)
  for (let i = 0; i < 17; i++) {
    const x = 385 + i * 5.1;
    for (const sx of [-1, 1]) box(0.0012 * XS, len(25, 66), 0.0011, sEdge, sx * (SW / 2 + 0.0001) * XS, Y(45.5), Z(x), 0, slideMesh);
  }
  // 슬라이드 멈치 홈 (왼쪽 아래) · 오른쪽 탄피 배출구 · 추출기
  box(0.0012 * XS, len(62, 70), len(232, 246), sHole, -(SW / 2) * XS, Y(66), zc(232, 246), 0, slideMesh);
  box(0.0014 * XS, len(30, 56), len(285, 365), sHole, (SW / 2) * XS, Y(43), zc(285, 365), 0, slideMesh);
  box(0.009 * XS, len(32, 48), len(292, 360), sM, (SW / 2 - 0.004) * XS, Y(40), zc(292, 360));
  box(0.0016 * XS, 0.0022, len(370, 420), sDark, (SW / 2 + 0.0003) * XS, Y(30), zc(370, 420), 0, slideMesh);
  // 각인 (글자 텍스처를 얇은 판에): 왼쪽 특허 날짜 · 제조사, 오른쪽 모델명
  {
    const L = rollMarkTexture(["PATENTED APR.20.1897. SEPT.9.1902.        COLT'S PT.F.A.MFG.CO.", "DEC.19.1905. FEB.14.1911. AUG.19.1913.     HARTFORD,CT.U.S.A."]);
    const lw = len(128, 372), lh = len(34, 58);
    const pl = add(new THREE.PlaneGeometry(lw, lh), new THREE.MeshStandardMaterial({ map: L, transparent: true, alphaTest: 0.05, roughness: 0.5, metalness: 0.6, depthWrite: false }),
      -(SW / 2 + 0.00025) * XS, Y(46), zc(128, 372), 0, -Math.PI / 2, 0, slideMesh);
    pl.renderOrder = 1;
    const R = rollMarkTexture(['MODEL OF 1911. U.S. ARMY']);
    const pr = add(new THREE.PlaneGeometry(len(130, 260), len(36, 50)), new THREE.MeshStandardMaterial({ map: R, transparent: true, alphaTest: 0.05, roughness: 0.5, metalness: 0.6, depthWrite: false }),
      (SW / 2 + 0.00025) * XS, Y(46), zc(130, 260), 0, Math.PI / 2, 0, slideMesh);
    pr.renderOrder = 1;
  }
  // 가늠쇠 (앞 칼날) · 가늠자 (뒤, 가운데 홈)
  piece([[27, 22], [30, 15], [35, 12.5], [46, 13], [49, 22]], 0.0028 * XS, 0.0005, sM, slideMesh);
  box(0.0115 * XS, Y(22) - (SY - 0.0016) + 0.0006, len(448, 471), sM, 0, (Y(22) + SY - 0.0016) / 2 - 0.0003, zc(448, 471), 0, slideMesh);
  for (const sx of [-1, 1]) box(0.0042 * XS, 0.0042, len(450, 470), sM, sx * 0.0036 * XS, SY + 0.0005, zc(450, 470), 0, slideMesh);
  // 총열 부싱 · 총구 · 복좌 스프링 마개
  cylZ(0.0093, 0.0093, 0.004, sM, 0, By, Z(8) + 0.0015, 24, slideMesh);
  cylZ(0.0062, 0.0062, 0.003, sDark, 0, By, Z(8) - 0.0006, 22, slideMesh);
  cylZ(0.0058, 0.0058, 0.0025, sDark, 0, Y(90), Z(8) + 0.0008, 20, slideMesh);
  // 총구 구멍 (부싱과 함께 움직임)
  cylZ(0.0046, 0.0046, 0.004, sHole, 0, By, Z(8) - 0.0002, 18, slideMesh);

  // ================= 프레임 =================
  piece([[120, 70], [500, 70], [512, 72], [522, 84], [530, 98], [536, 115], [541, 150], [545, 200], [552, 250], [565, 300], [572, 330], [571, 346],
    [440, 352], [430, 330], [418, 270], [407, 220], [398, 205], [380, 194], [362, 188], [352, 176], [347, 150], [344, 120], [330, 116], [260, 115],
    [250, 113], [125, 112], [120, 108]], FW * XS, 0.0024, sM);
  // 방아쇠울 (구멍 뚫린 판)
  {
    const pt = (x, y) => [-Z(x), Y(y)];
    const sh = new THREE.Shape();
    sh.moveTo(...pt(249, 113));
    sh.lineTo(...pt(252, 160));
    sh.quadraticCurveTo(...pt(253, 185), ...pt(278, 185));
    sh.lineTo(...pt(362, 189));
    sh.lineTo(...pt(352, 113));
    sh.closePath();
    const hp = new THREE.Path();
    hp.moveTo(...pt(266, 119));
    hp.lineTo(...pt(343, 119));
    hp.lineTo(...pt(345, 160));
    hp.quadraticCurveTo(...pt(346, 174), ...pt(332, 174));
    hp.lineTo(...pt(283, 174));
    hp.quadraticCurveTo(...pt(266, 174), ...pt(266, 158));
    hp.closePath();
    sh.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0095 * XS, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -0.00475 * XS);
    add(g, sM, 0, 0, 0, 0, Math.PI / 2, 0);
  }
  // 긴 방아쇠
  piece([[318, 118], [334, 118], [338, 140], [340, 165], [337, 176], [331, 175], [327, 160], [322, 140], [316, 124]], 0.0068 * XS, 0.0014, sDark);
  // 손잡이 안전장치 (꼬리) · 젖혀진 공이치기
  piece([[518, 92], [540, 96], [560, 100], [574, 108], [576, 117], [568, 124], [548, 124], [541, 135], [546, 170], [548, 205], [540, 214], [532, 208],
    [536, 170], [532, 130], [522, 108]], 0.0168 * XS, 0.0042, sM);
  piece([[497, 72], [500, 50], [508, 38], [520, 30], [538, 26], [545, 31], [536, 38], [524, 46], [518, 58], [517, 74]], 0.0092 * XS, 0.0016, sM);
  disc(0.0026, 0.0098 * XS * 0.75, sHole, 0, Y(36), Z(532), 14);
  // 엄지 안전장치 (왼쪽 뒤) · 플런저 튜브 · 슬라이드 멈치 레버
  piece([[462, 73], [486, 72], [500, 77], [506, 88], [497, 94], [470, 92], [462, 85]], 0.0022 * XS, 0.0007, sM, group, -(FW / 2 + 0.0011) * XS);
  cylZ(0.0021, 0.0021, len(384, 458), sDark, -(FW / 2 + 0.0018) * XS, Y(80), zc(384, 458), 14);
  piece([[298, 82], [306, 76], [340, 75], [352, 79], [384, 79], [386, 87], [384, 92], [352, 93], [338, 98], [306, 98], [298, 92]], 0.0024 * XS, 0.0008, sM, group, -(FW / 2 + 0.0012) * XS);
  disc(0.0028, 0.0012, sEdge, -(FW / 2 + 0.0026) * XS, Y(86), Z(376), 14);
  // 탄창 멈치 단추 (톱니)
  disc(0.0038, 0.0024, sDark, -(FW / 2 + 0.0012) * XS, Y(155), Z(383), 20);
  for (let i = -2; i <= 2; i++) box(0.0008 * XS, 0.0006, 0.0068 - Math.abs(i) * 0.0012, sEdge, -(FW / 2 + 0.0025) * XS, Y(155) + i * 0.0013, Z(383));
  // 메인스프링 하우징(손잡이 뒤) 가로 홈
  for (let i = 0; i < 16; i++) {
    const t = i / 15, yy = 222 + t * 112;
    const xx = 552 + (yy - 250) * 0.24 + (yy > 300 ? (yy - 300) * 0.08 : 0);
    box(0.0168 * XS, 0.0007, 0.0024, sEdge, 0, Y(yy), Z(xx - 1), 0);
  }
  // 프레임 앞 판 · 끈 고리
  add(new THREE.TorusGeometry(0.0032, 0.0008, 6, 14), sDark, 0, Y(360), Z(575), 0, Math.PI / 2, 0);

  // ================= 격자 무늬 호두나무 손잡이 판 + 나사 =================
  piece([[381, 87], [470, 85], [477, 95], [492, 140], [503, 200], [515, 250], [528, 300], [533, 330], [525, 341], [430, 343], [424, 320],
    [413, 260], [404, 205], [395, 150], [383, 100]], GW * XS, 0.0032, wood);
  for (const [x, y] of [[432, 108], [512, 312]]) {
    for (const sx of [-1, 1]) {
      disc(0.0034, 0.0014, sM, sx * (GW / 2 + 0.0002) * XS, Y(y), Z(x), 18);
      box(0.0006 * XS, 0.0055, 0.0008, sHole, sx * (GW / 2 + 0.0009) * XS, Y(y), Z(x), 0.7);
    }
  }

  // ================= 탄창 (손잡이 기울기, 바닥판만 보임) =================
  const magMesh = new THREE.Group();
  box(0.0185 * XS, 0.099, 0.03, sDark, 0, 0, 0, 0, magMesh);
  box(0.0205 * XS, 0.0036, 0.036, sM, 0, -0.0505, 0.002, 0, magMesh);
  magMesh.rotation.x = -0.25;
  const magRestPos = { x: 0, y: Y(230), z: Z(458) };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  return { slideMesh, magMesh, magRestPos, muzzleY: By, muzzleZ: Z(8) - 0.002 };
}

// ---------------------------------------------------------------------
// 데저트 이글 .50AE (Mark XIX, 스테인리스): 사진 왼쪽 옆모습(총구가 왼쪽) 픽셀 좌표. 1px = K (전장 약 0.273)
//  고정 총열(총구 포트 4개 · 위 피카티니 레일) · 그 아래·뒤를 감싸는 슬라이드(비스듬한 톱니 · 안전 레버)
//  프레임 아래 레일 · 각진 방아쇠울 · 검은 고무 손잡이(점 무늬 · 로고) · 긴 비버테일
//  slideMesh(그룹)는 원점 기준 → 발사/장전 시 z 로 뒤로 밀림 (총열은 고정)
// ---------------------------------------------------------------------
let _deGripTex = null;
function deagleGripTexture() {
  if (_deGripTex) return _deGripTex;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgb(30,30,33)';
  g.fillRect(0, 0, N, N);
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      const x = c * 16 + (r % 2) * 8 + 4, y = r * 16 + 8;
      const gr = g.createRadialGradient(x - 1, y - 1, 0, x, y, 5);
      gr.addColorStop(0, 'rgb(92,92,98)');
      gr.addColorStop(0.6, 'rgb(48,48,52)');
      gr.addColorStop(1, 'rgba(20,20,22,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(26, 26);
  t.anisotropy = 8;
  _deGripTex = t;
  return t;
}
function buildDeagle(group) {
  const K = 0.000282;
  const XS = 1 / 0.75;
  const By = 0.03; // 총열 중심 높이
  const Z = (x) => -0.175 + (x - 18) * K;
  const Y = (y) => By - (y - 268) * K;
  const P = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
  const zc = (a, b) => Z((a + b) / 2);
  const len = (a, b) => Math.abs(b - a) * K;
  const SY = Y(197); // 조준선 = 가늠쇠 꼭대기 (catalog adsPos.y = -SY)
  const ws = wornSteelTexture();
  const sM = new THREE.MeshStandardMaterial({ map: ws, roughnessMap: ws, color: 0xffffff, roughness: 0.3, metalness: 0.6 }); // 브러시드 스테인리스
  const sShade = new THREE.MeshStandardMaterial({ map: ws, color: 0xc4c8ce, roughness: 0.32, metalness: 0.6 });
  const blk = new THREE.MeshStandardMaterial({ color: 0x1e1f22, roughness: 0.42, metalness: 0.55 });
  const hole = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 });
  const gt = deagleGripTexture();
  const rubber = new THREE.MeshStandardMaterial({ map: gt, bumpMap: gt, bumpScale: 0.0004, color: 0xffffff, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, l, mat, x, y, z, seg = 20, parent = group) => add(new THREE.CylinderGeometry(r1, r2, l, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const piece = (pts, thick, bev, mat, parent = group, xo = 0) => add(roundedSideGeo(P(pts), thick, bev), mat, xo, 0, 0, 0, Math.PI / 2, 0, parent);
  const disc = (r, t, mat, x, y, z, seg = 18, parent = group) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2, parent);
  const BW = 0.03; // 총열/슬라이드 폭
  const FW = 0.028; // 프레임 폭
  const GW = 0.037; // 손잡이 폭

  // ================= 고정 총열: 총구 블록(포트) · 위 레일 · 뒤쪽 원통부 =================
  piece([[18, 228], [24, 221], [122, 221], [128, 238], [462, 238], [470, 224], [482, 216], [578, 216], [578, 286], [125, 286], [125, 365],
    [62, 365], [40, 352], [24, 330], [18, 300]], BW * XS, 0.003, sM);
  // 총구 포트 4개 (위에서 옆으로 뚫린 홈: 양옆 + 위)
  for (const x0 of [24, 46, 68, 90]) {
    for (const sx of [-1, 1]) box(0.0012 * XS, len(232, 268), len(0, 12), hole, sx * (BW / 2) * XS, Y(250), Z(x0 + 6));
    box(0.022 * XS, 0.0012, len(0, 12), hole, 0, Y(221) + 0.0001, Z(x0 + 6));
  }
  // 총구 구멍 · 가늠쇠
  cylZ(0.0064, 0.0064, 0.004, hole, 0, By, Z(18) + 0.0015, 22);
  piece([[38, 222], [40, 212], [47, 202], [57, 197], [66, 200], [76, 213], [79, 222]], 0.0034 * XS, 0.0006, blk);
  // 위 피카티니 레일 이빨 (8개)
  for (let i = 0; i < 8; i++) {
    const a = 148 + i * 38.3;
    box(0.021 * XS, len(225, 239), len(a, a + 27), sM, 0, Y(232), zc(a, a + 27));
  }
  // 약실 쪽 둥근 총열 (평소엔 슬라이드 안, 슬라이드가 밀리면 보임)
  cylZ(0.0112, 0.0112, len(560, 770), sShade, 0, By - 0.002, zc(560, 770), 24);
  // 총열 옆 둥근 모서리 그림자 줄 · 각인
  box(0.0006 * XS, 0.0012, len(128, 462), sShade, -(BW / 2) * XS, Y(246), zc(128, 462));
  box(0.0006 * XS, 0.0014, len(46, 70), sShade, -(BW / 2) * XS, Y(342), zc(46, 70));

  // ================= 슬라이드 (움직임): 뒤 블록 + 총열 아래로 뻗은 앞부분 =================
  const slideMesh = new THREE.Group();
  group.add(slideMesh);
  piece([[575, 214], [580, 210], [722, 210], [730, 221], [858, 222], [876, 230], [887, 245], [892, 270], [893, 330], [896, 348], [895, 362], [575, 362]],
    BW * XS, 0.003, sM, slideMesh);
  piece([[123, 292], [128, 288], [578, 288], [578, 362], [128, 362], [123, 356]], (BW - 0.0014) * XS, 0.003, sM, slideMesh);
  // 비스듬한 톱니 (양옆, 위가 앞쪽으로 기움)
  for (let i = 0; i < 14; i++) {
    const xt = 600 + i * 19.5, top = 258, bot = 350;
    const dz = len(0, 35), dy = len(top, bot);
    for (const sx of [-1, 1]) {
      const m = box(0.0012 * XS, Math.hypot(dz, dy), 0.0016, sShade, sx * (BW / 2 + 0.0001) * XS, Y((top + bot) / 2), Z(xt + 17.5), 0, slideMesh);
      m.rotation.x = -Math.atan2(dz, dy);
    }
  }
  // 오른쪽 탄피 배출구
  box(0.0014 * XS, len(232, 282), len(590, 720), hole, (BW / 2) * XS, Y(257), zc(590, 720), 0, slideMesh);
  // 안전 레버 (양쪽) + 중심 축
  for (const sx of [-1, 1]) {
    piece([[686, 262], [692, 249], [740, 244], [790, 240], [830, 237], [846, 251], [849, 276], [838, 296], [815, 305], [790, 301], [760, 285], [700, 281], [688, 273]],
      0.0024 * XS, 0.0008, blk, slideMesh, sx * (BW / 2 + 0.0012) * XS);
    disc(0.0052, 0.0016, blk, sx * (BW / 2 + 0.0026) * XS, Y(268), Z(817), 22, slideMesh);
    box(0.0005 * XS, 0.0062, 0.0011, hole, sx * (BW / 2 + 0.0035) * XS, Y(268), Z(817), 0.4, slideMesh);
    piece([[722, 286], [790, 302], [783, 322], [728, 318]], 0.0012 * XS, 0.0004, sShade, slideMesh, sx * (BW / 2 + 0.0004) * XS);
  }
  disc(0.0012, 0.001, new THREE.MeshStandardMaterial({ color: 0xcc1010, roughness: 0.5 }), -(BW / 2 + 0.0011) * XS, Y(296), Z(764), 12, slideMesh);
  // 가늠자 (가운데 홈)
  box(0.02 * XS, Y(222) - (SY - 0.0012), len(770, 813), blk, 0, (Y(222) + SY - 0.0012) / 2, zc(770, 813), 0, slideMesh);
  for (const sx of [-1, 1]) piece([[766, 222], [772, 214], [792, 196], [808, 188], [813, 188], [813, 222]], 0.0068 * XS, 0.0008, blk, slideMesh, sx * 0.0052 * XS);

  // ================= 프레임: 먼지 덮개 · 아래 레일 · 비버테일 · 손잡이 뼈대 =================
  piece([[75, 365], [905, 365], [930, 358], [962, 364], [985, 372], [986, 382], [960, 386], [930, 388], [908, 398], [890, 420], [880, 450], [878, 490],
    [895, 520], [915, 560], [935, 615], [946, 670], [946, 705], [935, 718], [640, 718], [632, 705], [622, 640], [612, 580], [600, 530], [595, 510],
    [608, 470], [612, 420], [600, 400], [480, 398], [460, 395], [455, 386], [75, 386]], FW * XS, 0.0028, sM);
  // 아래 레일 (검은 띠 + 이빨 10개)
  box(0.0215 * XS, len(368, 386), len(78, 455), blk, 0, Y(377), zc(78, 455));
  for (let i = 0; i < 10; i++) {
    const a = 88 + i * 37.6;
    box(0.0215 * XS, len(385, 400), len(a, a + 26), blk, 0, Y(392.5), zc(a, a + 26));
  }
  // 각진 방아쇠울 (구멍 뚫린 판)
  {
    const pt = (x, y) => [-Z(x), Y(y)];
    const sh = new THREE.Shape();
    sh.moveTo(...pt(452, 390));
    sh.lineTo(...pt(458, 482));
    sh.quadraticCurveTo(...pt(460, 501), ...pt(480, 501));
    sh.lineTo(...pt(598, 501));
    sh.lineTo(...pt(612, 470));
    sh.lineTo(...pt(612, 392));
    sh.closePath();
    const hp = new THREE.Path();
    hp.moveTo(...pt(477, 412));
    hp.quadraticCurveTo(...pt(478, 399), ...pt(492, 399));
    hp.lineTo(...pt(575, 401));
    hp.quadraticCurveTo(...pt(591, 403), ...pt(591, 420));
    hp.lineTo(...pt(589, 470));
    hp.quadraticCurveTo(...pt(587, 486), ...pt(571, 486));
    hp.lineTo(...pt(492, 486));
    hp.quadraticCurveTo(...pt(477, 486), ...pt(477, 471));
    hp.closePath();
    sh.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012 * XS, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 14 });
    g.translate(0, 0, -0.006 * XS);
    add(g, sM, 0, 0, 0, 0, Math.PI / 2, 0);
  }
  // 방아쇠 (검정, 앞으로 휜 날)
  piece([[550, 410], [575, 412], [588, 430], [590, 455], [578, 475], [548, 489], [545, 483], [560, 466], [566, 445], [562, 425], [550, 418]], 0.008 * XS, 0.0016, blk);
  // 분해 버튼 2개 · 탄창 멈치 단추
  for (const sx of [-1, 1]) {
    disc(0.0042, 0.002, blk, sx * (FW / 2 + 0.0008) * XS, Y(376), Z(490), 20);
    disc(0.0042, 0.002, blk, sx * (FW / 2 + 0.0008) * XS, Y(405), Z(500), 20);
  }
  disc(0.0036, 0.0026, blk, -(FW / 2 + 0.0012) * XS, Y(478), Z(616), 18);
  // 슬라이드 멈치 레버 (왼쪽)
  piece([[630, 381], [640, 372], [700, 372], [705, 362], [740, 362], [742, 386], [710, 393], [640, 393]], 0.0026 * XS, 0.0008, blk, group, -(FW / 2 + 0.0013) * XS);
  // 공이치기 (뒤, 검정)
  piece([[878, 262], [890, 249], [905, 242], [919, 240], [923, 250], [913, 262], [906, 290], [899, 330], [890, 342]], 0.011 * XS, 0.0016, blk);

  // ================= 검은 고무 손잡이 (점 무늬) · 로고 · 나사 =================
  piece([[668, 408], [742, 405], [746, 380], [790, 378], [820, 392], [856, 412], [872, 480], [905, 560], [935, 630], [945, 690], [935, 712], [705, 715],
    [690, 690], [682, 600], [676, 500], [672, 440]], GW * XS, 0.0036, rubber);
  for (const sx of [-1, 1]) {
    disc(0.0046, 0.0012, new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.7 }), sx * (GW / 2 + 0.0002) * XS, Y(545), Z(735), 26);
    disc(0.0022, 0.0014, sShade, sx * (GW / 2 + 0.0003) * XS, Y(608), Z(877), 14);
  }

  // ================= 탄창 (손잡이 기울기, 바닥판만 보임) =================
  const magMesh = new THREE.Group();
  box(0.021 * XS, 0.12, 0.036, sShade, 0, 0, 0, 0, magMesh);
  box(0.024 * XS, 0.0034, len(670, 860) * 0.96, blk, 0, -0.0612, 0.004, 0, magMesh);
  magMesh.rotation.x = -0.2;
  // 바닥판 중심이 사진 (765, 728) 에 오도록
  const magRestPos = { x: 0, y: Y(728) + 0.0612 * Math.cos(0.2), z: Z(765) - 0.0612 * Math.sin(0.2) };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  return { slideMesh, magMesh, magRestPos, muzzleY: By, muzzleZ: Z(18) - 0.002 };
}

// ---------------------------------------------------------------------
// 글록 19 (5세대 + MOS 레드닷): 실제 치수(mm)로 그림. u = 총구에서 뒤로, v = 슬라이드 윗면에서 아래로
//  각진 검은 슬라이드(앞·뒤 톱니 · 오른쪽 탄피 배출구 · 각인) · 폴리머 프레임(레일 · 각진 방아쇠울 · 거친 손잡이 무늬)
//  흰 점 가늠쇠 · U 가늠자 · 슬라이드에 얹은 RMR · 바닥판이 튀어나온 탄창
// ---------------------------------------------------------------------
let _glockGripTex = null;
function glockGripTexture() {
  if (_glockGripTex) return _glockGripTex;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgb(26,27,29)';
  g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 8) {
    for (let x = 0; x < N; x += 8) {
      const o = (y / 8) % 2 ? 4 : 0;
      g.fillStyle = 'rgb(58,59,63)';
      g.fillRect(x + o + 1, y + 1, 4, 4);
      g.fillStyle = 'rgb(84,85,90)';
      g.fillRect(x + o + 1, y + 1, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40, 40);
  t.anisotropy = 8;
  _glockGripTex = t;
  return t;
}
function buildGlock19(group, m) {
  const XS = 1 / 0.75;
  const T = 0.042; // 슬라이드 윗면 높이
  const Z = (u) => -0.108 + u * 0.001;
  const Y = (v) => T - v * 0.001;
  const P = (pts) => pts.map(([u, v]) => [Z(u), Y(v)]);
  const zc = (a, b) => Z((a + b) / 2);
  const len = (a, b) => Math.abs(b - a) * 0.001;
  const By = Y(10); // 총열 중심
  const sightY = T + 0.014; // RMR 점 높이 (catalog adsPos.y = -sightY)
  const paint = akPaintTexture();
  const slideM = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0x5a5d63, roughness: 0.5, metalness: 0.72 }); // 질화 처리 검정
  const barrelM = new THREE.MeshStandardMaterial({ color: 0x70747b, roughness: 0.32, metalness: 0.9 });
  const poly = new THREE.MeshStandardMaterial({ color: 0x1e1f22, roughness: 0.74, metalness: 0.04 });
  const polyDark = new THREE.MeshStandardMaterial({ color: 0x121315, roughness: 0.8, metalness: 0.02 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a8e95, roughness: 0.35, metalness: 0.88 });
  const hole = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 });
  const white = new THREE.MeshBasicMaterial({ color: 0xe8e8e2 });
  const gt = glockGripTexture();
  const gripM = new THREE.MeshStandardMaterial({ map: gt, bumpMap: gt, bumpScale: 0.0003, color: 0xb0b0b4, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(x, y, z);
    me.rotation.set(rx, ry, rz);
    parent.add(me);
    return me;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r, l, mat, x, y, z, seg = 20, parent = group) => add(new THREE.CylinderGeometry(r, r, l, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const piece = (pts, thick, bev, mat, parent = group, xo = 0) => add(roundedSideGeo(P(pts), thick, bev), mat, xo, 0, 0, 0, Math.PI / 2, 0, parent);
  const disc = (r, t, mat, x, y, z, seg = 16, parent = group) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2, parent);
  const SW = 0.0255; // 슬라이드 폭
  const FW = 0.0232; // 프레임(먼지 덮개) 폭
  const GW = 0.0302; // 손잡이 폭

  // ================= 슬라이드 (움직임) =================
  const slideMesh = new THREE.Group();
  group.add(slideMesh);
  piece([[0, 4.5], [2.5, 0.8], [5, 0], [170, 0], [173, 0.8], [174, 4], [173.6, 26], [172, 28], [7, 28], [2, 25.5], [0, 21]], SW * XS, 0.0019, slideM, slideMesh);
  // 앞 · 뒤 세로 톱니 (양옆)
  for (const [u0, n] of [[15, 6], [141, 9]]) {
    for (let i = 0; i < n; i++) {
      for (const sx of [-1, 1]) box(0.001 * XS, len(6, 24), 0.0013, polyDark, sx * (SW / 2 + 0.0001) * XS, Y(15), Z(u0 + i * 3.2), 0, slideMesh);
    }
  }
  // 오른쪽 탄피 배출구 (옆 + 위 모서리) · 안에 보이는 총열 덮개 · 추출기
  box(0.0012 * XS, len(0.5, 12), len(78, 118), hole, (SW / 2) * XS, Y(6.3), zc(78, 118), 0, slideMesh);
  box(0.009 * XS, 0.0012, len(78, 118), hole, (SW / 2 - 0.0045) * XS, Y(0.2), zc(78, 118), 0, slideMesh);
  box(0.0112 * XS, len(2, 11), len(80, 117), barrelM, 0.0035 * XS, Y(6.5), zc(80, 117), 0, slideMesh);
  box(0.0016 * XS, 0.0028, len(119, 141), steel, (SW / 2 + 0.0004) * XS, Y(9), zc(119, 141), 0, slideMesh);
  // 왼쪽 각인 (밝은 레이저 각인)
  {
    const tx = rollMarkTexture(['GLOCK 19  Gen5', 'AUSTRIA   9x19'], false);
    const pl = add(new THREE.PlaneGeometry(len(48, 100), len(9, 21)), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.05, roughness: 0.6, metalness: 0.3, depthWrite: false }),
      -(SW / 2 + 0.00025) * XS, Y(15), zc(48, 100), 0, -Math.PI / 2, 0, slideMesh);
    pl.renderOrder = 1;
  }
  // 총구 (총열 끝 · 구멍) · 복좌 스프링 가이드 구멍
  cylZ(0.0067, 0.003, barrelM, 0, By, Z(0) + 0.0012, 22, slideMesh);
  cylZ(0.0046, 0.0034, hole, 0, By, Z(0) + 0.0012, 18, slideMesh);
  cylZ(0.0036, 0.002, hole, 0, Y(21), Z(0) + 0.0006, 16, slideMesh);
  // 가늠쇠 (흰 점) · U 가늠자 (흰 테두리)
  box(0.0035 * XS, 0.0052, len(4, 10), slideM, 0, T + 0.0026, zc(4, 10), 0, slideMesh);
  box(0.0018 * XS, 0.0018, 0.0006, white, 0, T + 0.0032, Z(10) + 0.0003, 0, slideMesh);
  box(0.017 * XS, 0.0026, len(161, 171), slideM, 0, T + 0.0013, zc(161, 171), 0, slideMesh);
  for (const sx of [-1, 1]) {
    box(0.0064 * XS, 0.0036, len(161, 171), slideM, sx * 0.0053 * XS, T + 0.0044, zc(161, 171), 0, slideMesh);
    box(0.0008 * XS, 0.0026, 0.0006, white, sx * 0.0027 * XS, T + 0.0044, Z(171) + 0.0002, 0, slideMesh);
  }
  box(0.0062 * XS, 0.0008, 0.0006, white, 0, T + 0.0028, Z(171) + 0.0002, 0, slideMesh);
  // MOS 레드닷 (가늠자 앞, 슬라이드와 함께 움직임)
  {
    const rmr = buildRMR(0.78, m.darkMetal, m.matteMetal, m.glassMat);
    rmr.position.set(0, sightY, Z(140));
    slideMesh.add(rmr);
  }

  // ================= 폴리머 프레임 =================
  piece([[8, 28], [176, 28], [181, 29], [186, 32], [187, 36], [183, 39], [175, 41], [170, 46], [171, 60], [175, 80], [180, 100], [185, 118], [184, 121],
    [134, 121], [130, 118], [124, 100], [118, 80], [113, 66], [109, 62], [104, 58], [100, 46], [96, 42], [60, 41], [14, 40], [9, 37]], FW * XS, 0.0022, poly);
  // 거친 손잡이 면 (양옆 볼록)
  piece([[106, 46], [165, 46], [171, 60], [175, 80], [180, 100], [184, 116], [134, 116], [125, 100], [119, 80], [114, 66], [108, 56]], GW * XS, 0.0034, gripM);
  // 엄지 홈 위 · 손잡이 앞쪽 부드러운 띠 (아래쪽 벌어짐)
  piece([[126, 112], [184, 112], [186, 121], [133, 121]], (GW + 0.0008) * XS, 0.0022, poly);
  // 액세서리 레일 (옆 홈 + 아래 가로 홈)
  for (const sx of [-1, 1]) box(0.0009 * XS, 0.0024, len(10, 54), polyDark, sx * (FW / 2) * XS, Y(32), zc(10, 54));
  box(0.018 * XS, 0.0014, len(30, 34), polyDark, 0, Y(40), zc(30, 34));
  // 각진 방아쇠울 (구멍 뚫린 판)
  {
    const pt = (u, v) => [-Z(u), Y(v)];
    const sh = new THREE.Shape();
    sh.moveTo(...pt(54, 38));
    sh.lineTo(...pt(53, 61));
    sh.lineTo(...pt(54, 66));
    sh.quadraticCurveTo(...pt(55, 70), ...pt(60, 70));
    sh.lineTo(...pt(100, 69));
    sh.lineTo(...pt(107, 62));
    sh.lineTo(...pt(106, 38));
    sh.closePath();
    const hp = new THREE.Path();
    hp.moveTo(...pt(61, 47));
    hp.lineTo(...pt(61, 59));
    hp.quadraticCurveTo(...pt(61, 64), ...pt(66, 64));
    hp.lineTo(...pt(93, 63));
    hp.quadraticCurveTo(...pt(100, 62), ...pt(99, 55));
    hp.lineTo(...pt(96, 45));
    hp.quadraticCurveTo(...pt(94, 42), ...pt(88, 42));
    hp.lineTo(...pt(66, 42));
    hp.quadraticCurveTo(...pt(61, 42), ...pt(61, 47));
    sh.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0105 * XS, bevelEnabled: true, bevelThickness: 0.0013, bevelSize: 0.0013, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -0.00525 * XS);
    add(g, poly, 0, 0, 0, 0, Math.PI / 2, 0);
  }
  // 방아쇠 (가운데 안전 날)
  piece([[86, 42], [92, 42], [92.5, 50], [89.5, 57], [83, 62], [79.5, 61], [82, 56], [85, 50]], 0.0072 * XS, 0.0015, polyDark);
  piece([[84.5, 47], [86.5, 47], [83, 58.5], [81, 58]], 0.0026 * XS, 0.0005, poly, group, 0);
  // 탄창 멈치 (왼쪽) · 슬라이드 멈치 (양쪽) · 분해 레버 · 핀 3개
  box(0.0026 * XS, len(48, 55), len(104, 112), polyDark, -(FW / 2 + 0.0011) * XS, Y(51.5), zc(104, 112));
  for (const sx of [-1, 1]) {
    box(0.0016 * XS, 0.0026, len(110, 127), steel, sx * (FW / 2 + 0.0007) * XS, Y(30), zc(110, 127));
    box(0.0018 * XS, 0.004, len(66, 73), steel, sx * (FW / 2 + 0.0008) * XS, Y(31.5), zc(66, 73));
    for (const [u, v] of [[63, 36.5], [96, 35], [158, 37]]) disc(0.0013, 0.0008, steel, sx * (FW / 2 + 0.0003) * XS, Y(v), Z(u), 12);
  }

  // ================= 탄창 (손잡이 기울기, 바닥판 튀어나옴) =================
  const magMesh = new THREE.Group();
  const ang = 0.36;
  box(0.0215 * XS, 0.104, 0.031, polyDark, 0, 0, 0, 0, magMesh);
  box(0.0262 * XS, 0.0055, 0.047, poly, 0, -0.054, 0.002, ang, magMesh);
  magMesh.rotation.x = -ang;
  const ly = -0.054, lz = 0.002;
  const magRestPos = {
    x: 0,
    y: Y(124) - (ly * Math.cos(-ang) - lz * Math.sin(-ang)),
    z: Z(157) - (ly * Math.sin(-ang) + lz * Math.cos(-ang))
  };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  return { slideMesh, magMesh, magRestPos, muzzleY: By, muzzleZ: Z(0) - 0.002 };
}

// ---------------------------------------------------------------------
// SIG P320 (코요테 · 슬라이드 포트 · 밀폐형 레드닷 · 웨펀 라이트): 사진 왼쪽 옆모습 원본 픽셀 좌표. 1px = K (전장 약 0.203)
//  슬라이드: 위쪽 포트 3개 · 앞뒤 비스듬한 톱니 · 각인 / 밀폐형 레드닷(앞 높은 창 + 뒤 낮은 몸통) · 검정 가늠쇠·가늠자
//  프레임: 분해 레버 · 슬라이드 멈치 · 둥근 방아쇠울 · 납작 방아쇠 · 모래 질감 손잡이 · 긴 비버테일 · 연장 탄창
//  레일에 붙은 라이트(앞 렌즈 베젤 · 몸통 · 검정 고정쇠 · 스위치)
// ---------------------------------------------------------------------
let _sandTex = null;
function sandGripTexture() {
  if (_sandTex) return _sandTex;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgb(150,112,76)';
  g.fillRect(0, 0, N, N);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 5200; i++) {
    const v = rnd();
    g.fillStyle = v < 0.45 ? 'rgba(92,64,40,0.9)' : v < 0.8 ? 'rgba(196,156,112,0.9)' : 'rgba(225,190,145,0.85)';
    const s = 1 + rnd() * 2.2;
    g.fillRect(rnd() * N, rnd() * N, s, s);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  t.anisotropy = 8;
  _sandTex = t;
  return t;
}
function buildP320(group, m) {
  const K = 0.0000861;
  const XS = 1 / 0.75;
  const By = 0.032; // 총열 중심
  const Z = (x) => -0.119 + (x - 80) * K;
  const Y = (y) => By - (y - 600) * K;
  const P = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
  const zc = (a, b) => Z((a + b) / 2);
  const len = (a, b) => Math.abs(b - a) * K;
  const coy = new THREE.MeshStandardMaterial({ color: 0xa8845f, roughness: 0.55, metalness: 0.22 }); // 코요테 세라코트
  const coyF = new THREE.MeshStandardMaterial({ color: 0xae8a66, roughness: 0.62, metalness: 0.12 });
  const coyD = new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.6, metalness: 0.15 });
  const blk = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.45, metalness: 0.55 });
  const optM = new THREE.MeshStandardMaterial({ map: akPaintTexture(), color: 0x6a6c70, roughness: 0.45, metalness: 0.7 });
  const hole = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8e9298, roughness: 0.3, metalness: 0.9 });
  const lightM = new THREE.MeshStandardMaterial({ color: 0xb98a62, roughness: 0.35, metalness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: 0.12, metalness: 1.0 });
  const sand = sandGripTexture();
  const sandM = new THREE.MeshStandardMaterial({ map: sand, bumpMap: sand, bumpScale: 0.0003, roughness: 0.95, metalness: 0.02, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(x, y, z);
    me.rotation.set(rx, ry, rz);
    parent.add(me);
    return me;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r, l, mat, x, y, z, seg = 24, parent = group) => add(new THREE.CylinderGeometry(r, r, l, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const piece = (pts, thick, bev, mat, parent = group, xo = 0) => add(roundedSideGeo(P(pts), thick, bev), mat, xo, 0, 0, 0, Math.PI / 2, 0, parent);
  const disc = (r, t, mat, x, y, z, seg = 18, parent = group) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2, parent);
  const text = (lines, dark, w, h, x, y, z, side, rz = 0, parent = group) => {
    const tx = rollMarkTexture(lines, dark);
    const pl = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.05, roughness: 0.6, metalness: 0.2, depthWrite: false }),
      x, y, z, 0, side * Math.PI / 2, rz, parent);
    pl.renderOrder = 1;
    return pl;
  };
  const slant = (x0, yb, yt, lean, mat, w, parent) => { // 비스듬한 홈 (아래 x0 → 위 x0+lean)
    const dz = len(0, lean), dy = len(yt, yb);
    for (const sx of [-1, 1]) {
      const me = box(0.0011 * XS, Math.hypot(dz, dy), 0.0011, mat, sx * (w / 2 + 0.0001) * XS, Y((yb + yt) / 2), Z(x0 + lean / 2), 0, parent);
      me.rotation.x = Math.atan2(dz, dy);
    }
  };
  const SW = 0.0254, FW = 0.025, GW = 0.032;

  // ================= 슬라이드 (움직임) =================
  const slideMesh = new THREE.Group();
  group.add(slideMesh);
  piece([[80, 500], [92, 489], [2170, 489], [2200, 520], [2218, 620], [2223, 721], [92, 721], [80, 705]], SW * XS, 0.0018, coy, slideMesh);
  // 위쪽 포트 3개 (위 홈 + 양옆 구멍)
  for (const [a, b] of [[312, 437], [509, 616], [705, 830]]) {
    box(0.016 * XS, 0.0014, len(a, b), hole, 0, Y(489) + 0.0001, zc(a, b), 0, slideMesh);
    for (const sx of [-1, 1]) box(0.0012 * XS, len(516, 552), len(a + 8, b - 8), hole, sx * (SW / 2) * XS, Y(534), zc(a + 8, b - 8), 0, slideMesh);
  }
  // 앞 · 뒤 비스듬한 톱니
  for (let i = 0; i < 9; i++) slant(300 + i * 56, 712, 585, 55, coyD, SW, slideMesh);
  for (let i = 0; i < 9; i++) slant(1590 + i * 58, 712, 548, 60, coyD, SW, slideMesh);
  // 오른쪽 탄피 배출구 · 각인
  box(0.0012 * XS, len(492, 600), len(1050, 1450), hole, (SW / 2) * XS, Y(546), zc(1050, 1450), 0, slideMesh);
  box(0.009 * XS, 0.0012, len(1050, 1450), hole, (SW / 2 - 0.0045) * XS, Y(489) + 0.0001, zc(1050, 1450), 0, slideMesh);
  box(0.011 * XS, len(500, 590), len(1060, 1440), steel, 0.004 * XS, Y(548), zc(1060, 1440), 0, slideMesh);
  text(['SIG SAUER   P320'], true, len(1230, 1640), len(612, 692), -(SW / 2 + 0.00025) * XS, Y(652), zc(1230, 1640), -1, 0, slideMesh);
  text(['DH3'], true, len(105, 270), len(521, 572), -(SW / 2 + 0.00025) * XS, Y(546), zc(105, 270), -1, 0, slideMesh);
  // 총구 · 가이드 구멍
  cylZ(0.0066, 0.003, steel, 0, By, Z(80) + 0.0012, 22, slideMesh);
  cylZ(0.0047, 0.0034, hole, 0, By, Z(80) + 0.0012, 18, slideMesh);
  // 가늠쇠 · 가늠자 (검정, 레드닷과 겹쳐 보임)
  piece([[152, 489], [160, 412], [265, 400], [277, 489]], 0.004 * XS, 0.0006, blk, slideMesh);
  box(0.017 * XS, len(450, 489), len(2054, 2143), blk, 0, Y(470), zc(2054, 2143), 0, slideMesh);
  for (const sx of [-1, 1]) box(0.0062 * XS, len(400, 452), len(2054, 2143), blk, sx * 0.0054 * XS, Y(426), zc(2054, 2143), 0, slideMesh);
  // 밀폐형 레드닷: 앞 높은 창(통) + 뒤 낮은 몸통(발광부) · 왼쪽 버튼판 · 로고
  const sightY = Y(318); // 점 높이 (catalog adsPos.y = -sightY)
  {
    const opt = new THREE.Group();
    opt.userData.optic = true;
    slideMesh.add(opt);
    const yb = Y(525), yt = Y(205), hw = 0.0142;
    const sh = new THREE.Shape();
    sh.moveTo(-hw, yb);
    sh.lineTo(hw, yb);
    sh.lineTo(hw, yt - 0.006);
    sh.quadraticCurveTo(hw, yt, hw - 0.006, yt);
    sh.lineTo(-hw + 0.006, yt);
    sh.quadraticCurveTo(-hw, yt, -hw, yt - 0.006);
    sh.closePath();
    const wh = new THREE.Path();
    const ww = 0.0106, w0 = sightY - 0.0085, w1 = sightY + 0.0072;
    wh.moveTo(-ww, w0 + 0.002);
    wh.quadraticCurveTo(-ww, w0, -ww + 0.002, w0);
    wh.lineTo(ww - 0.002, w0);
    wh.quadraticCurveTo(ww, w0, ww, w0 + 0.002);
    wh.lineTo(ww, w1 - 0.004);
    wh.quadraticCurveTo(ww, w1, ww - 0.004, w1);
    wh.lineTo(-ww + 0.004, w1);
    wh.quadraticCurveTo(-ww, w1, -ww, w1 - 0.004);
    wh.closePath();
    sh.holes.push(wh);
    const hd = len(1527, 1750);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: hd, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 8 });
    add(hg, optM, 0, 0, Z(1527), 0, 0, 0, opt);
    // 비스듬한 앞면 (위가 뒤로 기움)
    box(0.0284, 0.0012, len(1527, 1560), optM, 0, yt - 0.0004, Z(1545), 0, opt);
    // 렌즈 (옅은 유리) · 빨간 점
    add(new THREE.PlaneGeometry(ww * 2, w1 - w0), m.glassMat, 0, (w0 + w1) / 2, Z(1532), 0, 0, 0, opt);
    add(new THREE.CircleGeometry(0.00055, 12), new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0, sightY, Z(1533), 0, 0, 0, opt);
    // 뒤 몸통 (발광부, 낮음) + 경사
    add(roundedSideGeo(P([[1750, 525], [1750, 418], [1800, 418], [1830, 440], [2036, 445], [2036, 525]]), 0.026, 0.0016), optM, 0, 0, 0, 0, Math.PI / 2, 0, opt);
    disc(0.0026, 0.0012, blk, -0.0136, Y(480), Z(1965), 18, opt);
    // 왼쪽 버튼판 (둥근 직사각형 + ▲▼ 버튼 2개) · 로고 고리
    box(0.0012, len(440, 510), len(1580, 1720), blk, -(hw + 0.0006), Y(475), zc(1580, 1720), 0, opt);
    for (const x of [1612, 1688]) disc(0.0019, 0.0012, new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5 }), -(hw + 0.0012), Y(475), Z(x), 16, opt);
    add(new THREE.TorusGeometry(0.0036, 0.00035, 6, 24), blk, -(hw + 0.0002), Y(305), Z(1595), 0, Math.PI / 2, 0, opt);
    // 받침판 (슬라이드에 닿는 면)
    box(0.024, len(521, 530), len(1520, 2040), blk, 0, Y(526), zc(1520, 2040), 0, opt);
  }

  // ================= 프레임 (코요테 폴리머) =================
  piece([[80, 722], [2223, 722], [2250, 740], [2290, 790], [2350, 828], [2410, 834], [2437, 838], [2420, 858], [2350, 870], [2304, 880], [2232, 918], [2195, 1000],
    [2187, 1079], [2200, 1221], [2240, 1450], [2268, 1579], [2300, 1800], [2321, 1918], [1800, 1918], [1785, 1880], [1768, 1800], [1730, 1560], [1700, 1420],
    [1679, 1380], [1640, 1290], [1618, 1240], [1622, 1100], [1620, 965], [1600, 945], [1071, 945], [1040, 938], [420, 900], [110, 895], [84, 875]], FW * XS, 0.0024, coyF);
  // 레일 홈 (먼지 덮개 아래) · 앞 덮개 단차
  for (const sx of [-1, 1]) box(0.0009 * XS, len(870, 888), len(430, 1040), coyD, sx * (FW / 2) * XS, Y(879), zc(430, 1040));
  box(0.0009 * XS, len(722, 900), 0.0008, coyD, -(FW / 2) * XS, Y(811), Z(410));
  // 둥근 방아쇠울
  {
    const pt = (x, y) => [-Z(x), Y(y)];
    const sh = new THREE.Shape();
    sh.moveTo(...pt(1040, 936));
    sh.lineTo(...pt(1050, 1170));
    sh.quadraticCurveTo(...pt(1058, 1240), ...pt(1130, 1240));
    sh.lineTo(...pt(1630, 1250));
    sh.lineTo(...pt(1640, 940));
    sh.closePath();
    const hp = new THREE.Path();
    hp.moveTo(...pt(1089, 1010));
    hp.quadraticCurveTo(...pt(1089, 955), ...pt(1150, 955));
    hp.lineTo(...pt(1550, 955));
    hp.quadraticCurveTo(...pt(1616, 955), ...pt(1616, 1020));
    hp.lineTo(...pt(1612, 1160));
    hp.quadraticCurveTo(...pt(1608, 1213), ...pt(1550, 1213));
    hp.lineTo(...pt(1150, 1213));
    hp.quadraticCurveTo(...pt(1089, 1213), ...pt(1089, 1160));
    hp.closePath();
    sh.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012 * XS, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 12 });
    g.translate(0, 0, -0.006 * XS);
    add(g, coyF, 0, 0, 0, 0, Math.PI / 2, 0);
  }
  // 납작한 방아쇠 (가운데 홈)
  piece([[1395, 1000], [1450, 1005], [1440, 1060], [1405, 1130], [1365, 1205], [1340, 1222], [1348, 1180], [1378, 1100], [1398, 1040]], 0.0062 * XS, 0.0012, blk);
  // 분해 레버 · 슬라이드 멈치 · 탄창 멈치 (격자)
  piece([[1116, 760], [1160, 732], [1420, 740], [1420, 800], [1290, 805], [1230, 838], [1180, 838]], 0.0022 * XS, 0.0008, blk, group, -(FW / 2 + 0.0011) * XS);
  for (let i = 0; i < 4; i++) box(0.0008 * XS, 0.0007, len(1260, 1410), coyD, -(FW / 2 + 0.0023) * XS, Y(752 + i * 13), zc(1260, 1410));
  for (const sx of [-1, 1]) box(0.0018 * XS, len(739, 793), len(1723, 1848), blk, sx * (FW / 2 + 0.0008) * XS, Y(766), zc(1723, 1848));
  disc(0.0043, 0.0024, blk, -(FW / 2 + 0.0012) * XS, Y(1204), Z(1688), 22);
  for (let i = -2; i <= 2; i++) {
    box(0.0007 * XS, 0.0006, 0.0078 - Math.abs(i) * 0.0014, coyD, -(FW / 2 + 0.0025) * XS, Y(1204) + i * 0.0015, Z(1688));
    box(0.0007 * XS, 0.0078 - Math.abs(i) * 0.0014, 0.0006, coyD, -(FW / 2 + 0.0025) * XS, Y(1204), Z(1688) + i * 0.0015);
  }
  // 모래 질감 손잡이 판 · 나사 2개 · 세로 각인 · 앞쪽 톱니
  piece([[1598, 793], [2107, 793], [2125, 812], [2150, 1000], [2200, 1250], [2260, 1550], [2300, 1850], [2290, 1905], [1990, 1910], [1964, 1880], [1900, 1600],
    [1820, 1350], [1760, 1200], [1700, 1000], [1640, 830]], GW * XS, 0.003, sandM);
  for (const [x, y] of [[1920, 1132], [2071, 1784]]) {
    for (const sx of [-1, 1]) {
      disc(0.0035, 0.0012, blk, sx * (GW / 2 + 0.0002) * XS, Y(y), Z(x), 18);
      box(0.0006 * XS, 0.0058, 0.0008, hole, sx * (GW / 2 + 0.0008) * XS, Y(y), Z(x), 0.3);
    }
  }
  text(['SIGSAUER'], false, len(1380, 1790), len(0, 70), -(GW / 2 + 0.0003) * XS, Y(1585), Z(2040), -1, -1.27);
  for (let i = 0; i < 12; i++) {
    const yy = 1450 + i * 20, xx = 1700 + (yy - 1420) * 0.2;
    box(0.022 * XS, 0.0007, 0.0016, coyD, 0, Y(yy), Z(xx - 4));
  }

  // ================= 웨펀 라이트 (레일에 고정) =================
  {
    const cy = Y(1132);
    box(0.0296 * XS, len(936, 1284), len(411, 929), lightM, 0, Y(1110), zc(411, 929));
    box(0.022 * XS, len(900, 940), len(560, 900), lightM, 0, Y(920), zc(560, 900));
    cylZ(0.0139, len(161, 411), lightM, 0, cy, zc(161, 411), 32);
    cylZ(0.0142, len(200, 216), chrome, 0, cy, zc(200, 216), 32);
    for (const x of [338, 352, 366]) cylZ(0.0141, len(0, 5), coyD, 0, cy, Z(x), 32);
    cylZ(0.0118, 0.0006, new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.08, metalness: 0.2, emissive: 0x222218 }), 0, cy, Z(161) - 0.0003, 32);
    box(0.032 * XS, len(962, 1275), len(929, 1071), blk, 0, Y(1118), zc(929, 1071));
    for (const sx of [-1, 1]) {
      box(0.0026 * XS, len(1150, 1205), len(990, 1090), blk, sx * (0.016 + 0.0013) * XS, Y(1178), zc(990, 1090));
      disc(0.0058, 0.002, blk, sx * (0.0148 + 0.001) * XS, Y(1012), Z(608), 24);
      disc(0.0024, 0.0016, hole, sx * (0.0148 + 0.0008) * XS, Y(1016), Z(494), 14);
    }
    text(['TLR-1 HL', 'STREAMLIGHT'], false, len(474, 790), len(1120, 1215), -(0.0148 + 0.0003) * XS, Y(1166), zc(474, 790), -1);
  }

  // ================= 연장 탄창 (바닥 슬리브 보임) =================
  const magMesh = new THREE.Group();
  const ang = 0.2;
  box(0.024 * XS, 0.12, 0.033, coyD, 0, 0, 0, 0, magMesh);
  box(0.031 * XS, 0.028, 0.041, coyF, 0, -0.074, 0.002, 0, magMesh);
  for (const sx of [-1, 1]) box(0.0012 * XS, 0.012, 0.024, sandM, sx * 0.0156 * XS, -0.074, 0.003, 0, magMesh);
  box(0.032 * XS, 0.004, 0.043, coyF, 0, -0.0865, 0.002, 0, magMesh);
  magMesh.rotation.x = -ang;
  const magRestPos = { x: 0, y: Y(2239) + 0.088 * Math.cos(ang), z: Z(2060) - 0.088 * Math.sin(ang) };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  return { slideMesh, magMesh, magRestPos, muzzleY: By, muzzleZ: Z(80) - 0.002, sightY };
}

function buildWW2Gun(id, group, mats) {
  const D = mats.dark;
  const port = mats.port;
  const german = id === 'kar98k' || id === 'mp40' || id === 'stg44';
  // 양면: 조준 시 카메라 앞(near 평면)에서 개머리가 잘려도 속이 비쳐 보이지 않게
  const wood = new THREE.MeshStandardMaterial({ color: german ? 0x58351c : 0x683e21, roughness: 0.6, side: THREE.DoubleSide });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x4e2f18, roughness: 0.66 });
  const park = new THREE.MeshStandardMaterial({ color: 0x3b3c39, roughness: 0.55, metalness: 0.6 }); // 파커라이징 (회흑색)
  const blued = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.34, metalness: 0.86 });
  const metal = german ? blued : park;
  const brass = mats.shellBrass;
  const bakelite = mats.bakelite;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, len, mat, x, y, z, seg = 14, parent = group) => add(new THREE.CylinderGeometry(r1, r2, len, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  // 옆모습 윤곽 [z, y] 목록으로 나무 개머리 · 총몸 만들기 (z 양수 = 뒤쪽)
  const sideShape = (outer, thick, mat, x = 0, parent = group) => {
    const sh = new THREE.Shape();
    sh.moveTo(-outer[0][0], outer[0][1]);
    for (let i = 1; i < outer.length; i++) sh.lineTo(-outer[i][0], outer[i][1]);
    sh.closePath();
    const bev = Math.min(0.006, thick * 0.2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: thick - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 3, curveSegments: 4 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x, 0, 0, 0, Math.PI / 2, 0, parent);
  };
  const A = 0.012;
  const SY = 0.062;
  // 가늠자(뒤: 양쪽 귀 사이 홈) · 가늠쇠(앞: 가는 기둥 + 보호 귀)
  const sights = (zr, zf, baseR, baseF, hood = false) => {
    const hr = SY - baseR;
    box(0.02, hr - 0.004, 0.014, metal, 0, baseR + (hr - 0.004) / 2, zr);
    for (const sx of [-1, 1]) box(0.006, 0.012, 0.012, metal, sx * 0.0068, SY - 0.002, zr);
    const hf = SY - baseF;
    box(0.012, hf * 0.45, 0.014, metal, 0, baseF + hf * 0.22, zf);
    box(0.0036, hf, 0.004, metal, 0, baseF + hf / 2, zf);
    if (hood) {
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 12, 1, true, 0, Math.PI), metal, 0, SY - 0.006, zf, Math.PI / 2, 0, Math.PI / 2);
    } else {
      for (const sx of [-1, 1]) box(0.003, hf * 0.85, 0.012, metal, sx * 0.0085, baseF + hf * 0.42, zf);
    }
  };
  // 볼트 손잡이 (볼트액션 소총): 몸통 + 오른쪽 손잡이 (bent = 아래로 굽은 Kar98k 형)
  const boltHandle = (z, bent) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 12), metal);
    body.rotation.x = Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.04, 8), metal);
    arm.rotation.z = Math.PI / 2 - (bent ? 0.75 : 0.25);
    arm.position.set(0.02, bent ? -0.012 : -0.005, 0.006);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 10), metal);
    knob.position.set(bent ? 0.033 : 0.04, bent ? -0.026 : -0.012, 0.008);
    g.add(body, arm, knob);
    g.position.set(0, A + 0.008, z);
    group.add(g);
    return g;
  };
  const swivel = (y, z) => add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), metal, 0, y, z, 0, Math.PI / 2, 0);
  const band = (r, y, z, len = 0.012) => cylZ(r, r, len, metal, 0, y, z, 14);

  let magMesh = new THREE.Group();
  let magRestPos = { x: 0, y: -0.04, z: 0 };
  let chargingHandle = null;
  let handleRestZ = 0;
  let muzzleZ = -0.7;

  if (id === 'garand') {
    // M1 개런드: 사진 옆모습(오른쪽)의 픽셀 좌표를 그대로 따라 그림. 1px = K (전장 약 1.16)
    const K = 0.000517;
    const Z = (x) => 0.44 - (x - 65) * K;
    const Y = (y) => A - (y - 175) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
    // ---- 재질: 호두나무 결 · 파커라이징(회녹색 무광) 강철 · 닳은 모서리 · 노리쇠 ----
    const gTex = woodGrainTexture('walnut');
    const gWood = new THREE.MeshStandardMaterial({ map: gTex, color: 0x7c5c4e, bumpMap: gTex, bumpScale: 0.0003, roughness: 0.52, side: THREE.DoubleSide });
    const gMetal = new THREE.MeshStandardMaterial({ color: 0x4b4e4a, roughness: 0.5, metalness: 0.78 });
    const gEdge = new THREE.MeshStandardMaterial({ color: 0x6c6f6a, roughness: 0.34, metalness: 0.85 });
    const gBolt = new THREE.MeshStandardMaterial({ color: 0x7d8082, roughness: 0.26, metalness: 0.92 });
    const gHole = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 });
    const gDisc = (r, t, mat, x, y, z) => add(new THREE.CylinderGeometry(r, r, t, 16), mat, x, y, z, 0, 0, Math.PI / 2);
    const GSY = Y(110); // 조준선 = 가늠쇠 끝 높이
    // 개머리 + 아래 총몸 (한 덩어리: 곧은 개머리 · 오목한 손목 · 권총손잡이 곡선 · 길게 뻗은 앞 총몸)
    add(roundedSideGeo(P([
      [1592, 186], [1592, 250], [1560, 256], [1100, 296], [1030, 304], [830, 300], [690, 296], [640, 302],
      [605, 330], [575, 366], [548, 382], [500, 398], [300, 452], [110, 497], [72, 490],
      [70, 248], [300, 250], [520, 256], [560, 250], [605, 224], [650, 196], [690, 186]
    ]), 0.046, 0.01), gWood, 0, 0, 0, 0, Math.PI / 2, 0);
    box(0.047, (492 - 248) * K, 0.008, gMetal, 0, Y(370), Z(68) + 0.002); // 개머리 뒤판
    box(0.04, 0.004, 0.02, gMetal, 0, Y(250), Z(68) - 0.006); // 뒤판 위 꼬리
    box(0.03, 0.0015, 0.0015, gHole, 0, Y(330), Z(68) + 0.0062); // 뒤판 손질도구 칸 뚜껑 이음선
    for (const yy of [262, 480]) box(0.006, 0.006, 0.0015, gEdge, 0, Y(yy), Z(68) + 0.0062); // 나사
    swivel(Y(472), Z(245));
    // 리시버: 뒤 꼬리 · 가늠자 자리 · 탄 클립 구멍 · 앞 고리
    sideShape(P([[682, 188], [700, 158], [760, 152], [760, 188]]), 0.03, gMetal);
    box(0.032, (188 - 152) * K, (890 - 760) * K, gMetal, 0, Y(170), Z(825));
    box(0.032, (188 - 166) * K, (1060 - 890) * K, gMetal, 0, Y(177), Z(975)); // 클립 구멍 양옆 벽
    for (const sx of [-1, 1]) box(0.004, (166 - 154) * K, (1060 - 890) * K, gMetal, sx * 0.014, Y(160), Z(975));
    box(0.016, (166 - 156) * K, (1010 - 890) * K, gBolt, 0, Y(161), Z(950)); // 노리쇠
    cylZ(0.0042, 0.0042, 0.006, gBolt, 0.0075, Y(158), Z(905), 12); // 노리쇠 롤러
    gDisc(0.0035, 0.002, gEdge, -0.0165, Y(176), Z(1015)); // 클립 걸쇠 단추 (왼쪽)
    cylZ(0.016, 0.016, (1115 - 1060) * K, gMetal, 0, Y(170), Z(1088), 16); // 앞 고리
    // 작동간 (오른쪽) + 손잡이
    box(0.008, 0.008, (1560 - 1060) * K, gEdge, 0.018, Y(178), Z(1310));
    chargingHandle = new THREE.Group();
    add(softBox(0.012, 0.016, 0.018), gMetal, 0, 0, 0, 0, 0, 0, chargingHandle);
    add(softBox(0.016, 0.008, 0.012), gMetal, 0.006, 0.006, 0, 0, 0, 0, chargingHandle);
    handleRestZ = Z(1040);
    chargingHandle.position.set(0.02, Y(150), handleRestZ);
    group.add(chargingHandle);
    // 위 나무 덮개 (리시버 앞 ~ 총열 띠) + 고정 고리
    add(roundedSideGeo(P([[1112, 186], [1112, 160], [1128, 142], [1590, 140], [1590, 186]]), 0.03, 0.0096), gWood, 0, 0, 0, 0, Math.PI / 2, 0);
    box(0.032, (186 - 141) * K, 0.006, gMetal, 0, Y(163), Z(1206));
    // 총열 띠 (아래 총몸 앞끝) + 멜빵 고리
    box(0.05, (246 - 134) * K, 0.013, gMetal, 0, Y(190), Z(1602));
    swivel(Y(272), Z(1578));
    // 앞 나무 덮개 (총열 + 가스관을 감쌈)
    add(roundedSideGeo(P([[1615, 140], [1985, 143], [1990, 152], [1990, 226], [1985, 233], [1615, 236]]), 0.038, 0.01), gWood, 0, 0, 0, 0, Math.PI / 2, 0);
    // 총열 · 총구
    cylZ(0.0085, 0.0082, (2310 - 1100) * K, gMetal, 0, A, Z((1100 + 2310) / 2), 14);
    cylZ(0.0055, 0.0055, 0.004, gHole, 0, A, Z(2310) - 0.001, 10);
    cylZ(0.0086, 0.0086, 0.0016, gEdge, 0, A, Z(2310) + 0.0004, 14);
    muzzleZ = Z(2310);
    // 가스관 (총열 아래) · 앞 페룰 · 가스관 마개 · 대검 꽂이 · 앞 멜빵 고리
    cylZ(0.0078, 0.0078, (2292 - 1990) * K, gMetal, 0, Y(203), Z(2141), 12);
    cylZ(0.0062, 0.0062, 0.012, gMetal, 0, Y(203), Z(2298), 10);
    box(0.009, 0.0012, 0.0015, gHole, 0, Y(203), Z(2298) - 0.0062); // 가스 마개 나사홈
    box(0.036, (238 - 140) * K, (2012 - 1990) * K, gMetal, 0, Y(189), Z(2001));
    box(0.008, 0.008, 0.018, gMetal, 0, Y(223), Z(2100));
    swivel(Y(244), Z(2000));
    // 가늠쇠 (가스관 마개 위): 받침 + 가는 기둥 + 양옆 보호 귀
    const fsZ = Z(2226);
    box(0.014, Y(152) - Y(196), 0.014, gMetal, 0, (Y(152) + Y(196)) / 2, fsZ);
    box(0.0022, GSY - Y(152), 0.003, gMetal, 0, (GSY + Y(152)) / 2, fsZ);
    for (const sx of [-1, 1]) box(0.0025, GSY + 0.003 - Y(152), 0.009, gMetal, sx * 0.0078, (GSY + 0.003 + Y(152)) / 2, fsZ);
    // 가늠자 (구멍 조준기): 받침은 조준선보다 충분히 낮게, 구멍판은 양옆 기둥으로 받침
    const rsZ = Z(805);
    sideShape(P([[752, 152], [764, 136], [880, 136], [896, 152]]), 0.024, gMetal);
    for (const sx of [-1, 1]) {
      box(0.0024, GSY + 0.006 - Y(136), 0.004, gMetal, sx * 0.0078, (GSY + 0.006 + Y(136)) / 2, rsZ);
      add(new THREE.CylinderGeometry(0.0068, 0.0068, 0.006, 14), gMetal, sx * 0.016, Y(122), rsZ, 0, 0, Math.PI / 2); // 조절 손잡이
    }
    box(0.018, 0.002, 0.004, gMetal, 0, GSY + 0.0065, rsZ);
    add(new THREE.TorusGeometry(0.0046, 0.0012, 6, 18), gMetal, 0, GSY, rsZ);
    // 방아쇠울 · 방아쇠 · 방아쇠 뭉치 바닥
    const tg = add(new THREE.TorusGeometry(0.018, 0.0026, 6, 16, Math.PI), gMetal, 0, Y(298), Z(748), 0, Math.PI / 2, Math.PI);
    tg.scale.set(1, 1.15, 1.5);
    const trg = add(softBox(0.004, 0.02, 0.006), gEdge, 0, Y(312), Z(752));
    box(0.006, 0.01, 0.006, gEdge, 0, Y(300), Z(716)); // 방아쇠울 앞 안전장치
    trg.rotation.x = 0.25;
    box(0.03, (300 - 286) * K, (830 - 690) * K, gMetal, 0, Y(294), Z(760));
    box(0.03, (300 - 284) * K, (1030 - 840) * K, gMetal, 0, Y(292), Z(935));
    // 엔블록 클립 (리시버 위 구멍으로 보이는 놋쇠 탄)
    for (let i = 0; i < 2; i++) cylZ(0.005, 0.005, 0.05, brass, (i - 0.5) * 0.011, 0, 0, 10, magMesh).userData.round = true;
    box(0.026, 0.008, 0.056, gMetal, 0, -0.006, 0, 0, magMesh);
    magRestPos = { x: 0, y: Y(160), z: Z(950) };
  } else if (id === 'm1903') {
    // M1903 스프링필드: 사진 옆모습 픽셀 좌표를 따라 그림 (총구 쪽이 약간 내려간 사진 기울기 보정)
    // 1px = K (전장 약 1.16) · 총열 중심선 = A. 조준경(M73B1 2.5배)은 A4형으로 유지
    const K = 0.00062;
    const Z = (x) => 0.45 - (x - 60) * K;
    const Yr = (x, y) => A - (y + (1900 - x) * 0.019 - 231) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Yr(x, y)]);
    // ---- 재질: 호두나무 결 텍스처 · 어두운 청회색 강철(파커라이징) · 밝게 닳은 노리쇠 ----
    const wtex = woodGrainTexture('walnut');
    const sWood = new THREE.MeshStandardMaterial({ map: wtex, color: 0x8c7468, bumpMap: wtex, bumpScale: 0.0003, roughness: 0.5, side: THREE.DoubleSide });
    const sWoodShade = new THREE.MeshStandardMaterial({ map: wtex, color: 0x5e463c, roughness: 0.62 });
    const sMetal = new THREE.MeshStandardMaterial({ color: 0x3d4043, roughness: 0.4, metalness: 0.82 });
    const sEdge = new THREE.MeshStandardMaterial({ color: 0x5d6063, roughness: 0.32, metalness: 0.86 }); // 모서리가 닳은 부분
    const sBolt = new THREE.MeshStandardMaterial({ color: 0x7c7f81, roughness: 0.24, metalness: 0.92 });
    const sHole = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 });
    const woodPiece = (pts, thick, bev, mat = sWood) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0);
    const ovalRing = (hw, hh, len, mat, y, z) => {
      const m = add(new THREE.CylinderGeometry(1, 1, len, 28), mat, 0, y, z, Math.PI / 2, 0, 0);
      m.scale.set(hw, 1, hh);
      return m;
    };
    const sideDisc = (r, t, mat, x, y, z) => add(new THREE.CylinderGeometry(r, r, t, 18), mat, x, y, z, 0, 0, Math.PI / 2);

    // ---- 개머리 · 곧은 손목 · 리시버 주변 (총열 띠에서 앞 총몸과 이어짐) ----
    woodPiece([
      [1338, 222], [1338, 288], [1300, 289], [1200, 292], [1100, 295], [1000, 297], [900, 301], [800, 308],
      [700, 311], [640, 316], [600, 318], [500, 348], [400, 383], [300, 417], [200, 454], [100, 483],
      [68, 482], [66, 280], [100, 276], [200, 272], [300, 267], [400, 262], [420, 267], [440, 269],
      [470, 262], [500, 253], [550, 238], [600, 222], [640, 213], [700, 212], [1000, 218], [1100, 220]
    ], 0.042, 0.0095);
    // ---- 앞 총몸 (조금 좁게) ----
    woodPiece([[1336, 224], [1720, 231], [1720, 281], [1600, 282], [1500, 284], [1400, 285], [1336, 288]], 0.039, 0.0095);
    // ---- 위 덮개 (뒤끝의 둥근 혹 · 둥근 윗면) ----
    woodPiece([
      [1103, 226], [1103, 186], [1112, 172], [1140, 177], [1200, 187], [1250, 192], [1300, 194],
      [1400, 201], [1500, 202], [1600, 204], [1700, 206], [1720, 208], [1720, 233]
    ], 0.029, 0.0105);
    // 손가락 홈 (앞 총몸 양옆, 오목한 그림자)
    for (const sx of [-1, 1]) {
      const fg = add(new THREE.CylinderGeometry(0.0045, 0.0045, (1250 - 905) * K, 12), sWoodShade, sx * 0.0196, Yr(1078, 233), Z(1078), Math.PI / 2, 0, 0);
      fg.scale.set(0.35, 1, 0.85);
    }
    // 리시버 고정 핀 · 개머리 뒤판(위아래로 감싸는 꼬리) · 멜빵 고리
    sideDisc(0.0035, 0.002, sEdge, 0.0212, Yr(690, 245), Z(690));
    woodPiece([[58, 281], [66, 278], [68, 484], [60, 485]], 0.0435, 0.003, sMetal);
    woodPiece([[64, 279], [110, 275], [110, 280], [66, 284]], 0.042, 0.003, sMetal);
    woodPiece([[66, 480], [100, 478], [101, 485], [68, 486]], 0.042, 0.003, sMetal);
    for (const z of [165, 220]) add(new THREE.CylinderGeometry(0.0025, 0.0025, 0.002, 10), sEdge, 0, Yr(z, 490 - (z - 100) * 0.33), Z(z));
    swivel(Yr(200, 462), Z(200));
    // ---- 노리쇠 뭉치(손잡이 고리 홈) · 안전장치 날개 · 슬리브 ----
    cylZ(0.0075, 0.0075, 0.006, sMetal, 0, A, Z(562), 18);
    for (let i = 0; i < 3; i++) cylZ(0.0078, 0.0078, 0.0009, sEdge, 0, A, Z(560) - i * 0.0018, 18);
    cylZ(0.0062, 0.0066, (612 - 568) * K, sMetal, 0, A, Z(590), 14);
    cylZ(0.0094, 0.0094, (642 - 610) * K, sMetal, 0, A, Z(626), 16);
    const wing = add(softBox(0.0028, 0.012, 0.01), sEdge, 0.003, A + 0.012, Z(628));
    wing.rotation.z = -0.4;
    // ---- 리시버: 뒤 다리 · 열린 윗부분(노리쇠 · 추출기) · 앞 고리 ----
    cylZ(0.0145, 0.0145, (760 - 640) * K, sMetal, 0, A, Z(700), 20);
    box(0.018, 0.005, (750 - 700) * K, sMetal, 0, A + 0.0135, Z(725));
    box(0.006, 0.0055, (750 - 700) * K + 0.001, sHole, 0, A + 0.0142, Z(725));
    box(0.029, 0.012, (890 - 760) * K, sMetal, 0, A - 0.004, Z(825));
    cylZ(0.0093, 0.0093, (892 - 758) * K, sBolt, 0, A, Z(825), 18);
    box(0.0032, 0.005, (880 - 770) * K, sBolt, 0.0088, A + 0.0035, Z(825));
    cylZ(0.0149, 0.0149, (955 - 890) * K, sMetal, 0, A, Z(922), 22);
    cylZ(0.0143, 0.0143, 0.0015, sEdge, 0, A, Z(890), 22);
    // ---- 총열 (뒤 굵고 앞 가늘게) · 총구 ----
    cylZ(0.0108, 0.0103, (1105 - 955) * K, sMetal, 0, A, Z(1030), 18);
    cylZ(0.0098, 0.009, (1720 - 1100) * K, sMetal, 0, A, Z(1410), 16);
    cylZ(0.0089, 0.0086, (1925 - 1720) * K, sMetal, 0, A, Z(1822), 16);
    cylZ(0.0083, 0.0083, 0.0018, sEdge, 0, A, Z(1925) + 0.0004, 16);
    cylZ(0.0048, 0.0048, 0.004, sHole, 0, A, Z(1925) - 0.0006, 12);
    muzzleZ = Z(1925);
    // ---- 총열 띠 (타원 고리) + 멜빵 고리 · 상부 띠(앞 덮개 끝) + 대검 꽂이 · 앞 멜빵 고리 ----
    ovalRing(0.0218, 0.0292, (1346 - 1330) * K, sMetal, Yr(1338, 244), Z(1338));
    swivel(Yr(1340, 296), Z(1340));
    ovalRing(0.0185, 0.0235, (1765 - 1718) * K, sMetal, Yr(1742, 248), Z(1742));
    for (const sx of [-1, 1]) sideDisc(0.0028, 0.002, sEdge, sx * 0.0186, Yr(1742, 240), Z(1742));
    box(0.012, (281 - 246) * K, (1802 - 1765) * K, sMetal, 0, Yr(1784, 263), Z(1784));
    swivel(Yr(1726, 300), Z(1726));
    // ---- 가늠쇠 (받침 슬리브 + 얇은 날) ----
    cylZ(0.0104, 0.0104, (1910 - 1862) * K, sMetal, 0, A, Z(1886), 18);
    box(0.008, 0.012, (1905 - 1868) * K, sMetal, 0, A + 0.012, Z(1887));
    box(0.0025, 0.012, 0.009, sMetal, 0, A + 0.024, Z(1890));
    for (const sx of [-1, 1]) sideDisc(0.002, 0.002, sEdge, sx * 0.0045, A + 0.013, Z(1887));
    // ---- 방아쇠울 · 굽은 방아쇠 · 탄창 바닥판 ----
    const tg = add(new THREE.TorusGeometry(0.017, 0.0024, 8, 20, Math.PI), sMetal, 0, Yr(648, 312), Z(648), 0, Math.PI / 2, Math.PI);
    tg.scale.set(1, 1.2, 1.5);
    add(new THREE.TorusGeometry(0.013, 0.002, 6, 12, 1.2), sMetal, 0, Yr(646, 311), Z(632), 0, Math.PI / 2, -2.2);
    box(0.028, 0.005, (880 - 690) * K, sMetal, 0, Yr(785, 307), Z(785));
    for (const x of [700, 870]) add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.006, 10), sEdge, 0, Yr(x, 309), Z(x));
    // ---- 볼트 손잡이 (A4형: 조준경을 피해 아래로 굽음) ----
    chargingHandle = new THREE.Group();
    add(new THREE.CylinderGeometry(0.0096, 0.0096, 0.02, 16), sBolt, 0, 0, 0, Math.PI / 2, 0, 0, chargingHandle);
    add(new THREE.CylinderGeometry(0.0033, 0.0037, 0.036, 10), sBolt, 0.019, -0.013, 0.002, 0, 0, 0.75, chargingHandle);
    const knob = add(new THREE.SphereGeometry(0.0085, 16, 12), sBolt, 0.031, -0.026, 0.004, 0, 0, 0, chargingHandle);
    knob.scale.set(1, 1.05, 1);
    handleRestZ = Z(665);
    chargingHandle.position.set(0, A, handleRestZ);
    group.add(chargingHandle);
    // 탄창 속 탄
    box(0.026, 0.006, 0.09, sMetal, 0, 0, 0, 0, magMesh);
    for (let i = 0; i < 2; i++) cylZ(0.005, 0.005, 0.05, brass, (i - 0.5) * 0.011, 0.012, 0, 10, magMesh);
    magRestPos = { x: 0, y: A - 0.03, z: Z(800) };
    // M1903A4: 2.5배 조준경 + 받침 (앞 고리 · 뒤 다리 위)
    for (const z of [Z(922), Z(700)]) box(0.016, 0.03, 0.016, sMetal, 0, A + 0.03, z);
    addScopeMesh(group, 0.074, (Z(922) + Z(700)) / 2, 0.26, D, mats.matte, 0.02, true); // 렌즈 덮개 없음
    // 저격수 병과: 위장 도색 + 천 · 노끈 감기
    if (window.UrbanFPS.sniperCamo) window.UrbanFPS.dressSniperRifle(group, {
      wood: [sWood], woodShade: [sWoodShade], metal: [sMetal],
      fore: [[Z(1120), Z(1712), A - 0.013, 0.0225, 0.0315, 4]],
      butt: [Z(140), Z(430), A - 0.094, 0.0245, 0.062]
    });
  } else if (id === 'kar98k') {
    // Kar98k: 사진 옆모습(오른쪽) 픽셀 좌표를 따라 그림. 1px = K (전장 약 1.17) · 총열 중심선 = A
    const K = 0.000477;
    const Z = (x) => 0.45 - (x - 65) * K;
    const bore = (x) => 132 - (x - 1200) * 0.0062; // 사진 속 총열 중심 높이(px)
    const Yr = (x, y) => A - (y - bore(x)) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Yr(x, y)]);
    // ---- 재질: 너도밤나무 결 텍스처 · 닳은 청화 강철 · 하얗게 닳은 띠 · 노리쇠 ----
    const wtex = woodGrainTexture('beech');
    const kWood = new THREE.MeshStandardMaterial({ map: wtex, color: 0x7a5a4c, bumpMap: wtex, bumpScale: 0.00035, roughness: 0.58, side: THREE.DoubleSide });
    const kWoodShade = new THREE.MeshStandardMaterial({ map: wtex, color: 0x4a3229, roughness: 0.7 });
    const kMetal = new THREE.MeshStandardMaterial({ color: 0x45484b, roughness: 0.36, metalness: 0.85 });
    const kSteel = new THREE.MeshStandardMaterial({ color: 0x9c9e99, roughness: 0.32, metalness: 0.85 });
    const kBolt = new THREE.MeshStandardMaterial({ color: 0x7a7d7f, roughness: 0.24, metalness: 0.92 });
    const kHole = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 });
    const KSY = Yr(2455, 77); // 가늠쇠 끝 높이
    // 모서리를 둥글게 깎은 나무 조각 (bevelOffset으로 옆모습 윤곽은 사진 그대로 유지)
    const woodPiece = (pts, thick, bev, mat = kWood) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0);
    const ovalRing = (hw, hh, len, mat, y, z) => {
      const m = add(new THREE.CylinderGeometry(1, 1, len, 28), mat, 0, y, z, Math.PI / 2, 0, 0);
      m.scale.set(hw, 1, hh);
      return m;
    };
    const sideDisc = (r, t, mat, x, y, z) => add(new THREE.CylinderGeometry(r, r, t, 18), mat, x, y, z, 0, 0, Math.PI / 2);

    // ---- 개머리 · 손목 · 리시버 주변 (가장 넓음) ----
    woodPiece([
      [1600, 129], [1600, 226], [1500, 230], [1400, 234], [1300, 239], [1200, 245], [1100, 254], [1000, 261],
      [900, 267], [810, 270], [790, 273], [760, 283], [740, 287], [720, 298], [700, 320], [690, 333],
      [670, 345], [650, 352], [620, 354], [560, 360], [500, 375], [400, 411], [300, 446], [200, 483],
      [150, 501], [118, 511], [80, 236], [120, 223], [200, 215], [300, 205], [400, 196], [500, 186],
      [540, 184], [560, 186], [600, 198], [620, 203], [640, 200], [680, 186], [720, 172], [760, 157],
      [800, 150], [810, 140], [950, 137], [1200, 135], [1270, 131]
    ], 0.042, 0.0095);
    // ---- 앞 총몸 (조금 좁게): 하부 띠 앞으로는 총열 아래만 ----
    woodPiece([
      [1590, 133], [1962, 136], [1962, 152], [2185, 154], [2185, 200], [2100, 199], [2000, 206], [1900, 212],
      [1800, 215], [1700, 219], [1600, 225], [1590, 226]
    ], 0.039, 0.0095);
    // ---- 위 덮개 (가장 좁고 둥근 윗면) ----
    woodPiece([[1603, 136], [1603, 105], [1620, 99], [1700, 100], [1800, 101], [1900, 104], [1958, 107], [1962, 108], [1962, 137]], 0.028, 0.0105);
    // 볼트 손잡이 자리의 오목한 홈 (오른쪽) · 리시버 고정 볼트 와셔
    const scallop = sideDisc(0.0135, 0.002, kWoodShade, 0.0204, Yr(902, 196), Z(902));
    scallop.scale.set(1, 1, 1.25);
    sideDisc(0.0058, 0.002, kSteel, 0.0212, Yr(1212, 160), Z(1212));
    sideDisc(0.0022, 0.0024, kHole, 0.0214, Yr(1212, 160), Z(1212));

    // ---- 개머리 뒤판 (비스듬한 판 + 위 · 아래로 감싸는 꼬리) ----
    woodPiece([[66, 243], [80, 236], [118, 511], [104, 514]], 0.0445, 0.004, kSteel);
    woodPiece([[78, 235], [138, 226], [139, 233], [84, 241]], 0.0435, 0.004, kSteel);
    woodPiece([[110, 505], [160, 490], [163, 498], [117, 512]], 0.0435, 0.004, kSteel);
    // 멜빵 구멍 (금속 테두리) · 분해용 원판 (오른쪽)
    for (const sx of [-1, 1]) {
      box(0.0012, (300 - 248) * K, (472 - 452) * K, kSteel, sx * 0.0212, Yr(462, 274), Z(462));
      box(0.0016, (294 - 254) * K, (467 - 457) * K, kHole, sx * 0.0215, Yr(462, 274), Z(462));
    }
    sideDisc(0.0092, 0.003, kSteel, 0.0212, Yr(340, 287), Z(340));
    sideDisc(0.0068, 0.0032, kMetal, 0.0216, Yr(340, 287), Z(340));
    sideDisc(0.0032, 0.0036, kHole, 0.0218, Yr(340, 287), Z(340));

    // ---- 노리쇠 뭉치 · 안전장치 깃발 · 슬리브 ----
    cylZ(0.0072, 0.0082, (845 - 810) * K, kMetal, 0, A - 0.001, Z(828), 16);
    box(0.012, 0.006, 0.012, kMetal, 0, A - 0.007, Z(830));
    cylZ(0.0096, 0.0096, (895 - 845) * K, kMetal, 0, A, Z(870), 18);
    const flag = add(softBox(0.0028, 0.014, 0.011), kSteel, 0.003, A + 0.014, Z(862));
    flag.rotation.z = -0.35;
    cylZ(0.0022, 0.0022, 0.012, kMetal, 0.0, A + 0.0085, Z(862), 8);
    // ---- 리시버: 뒤 다리(클립 안내홈) · 열린 윗부분 · 앞 고리 ----
    cylZ(0.0165, 0.0165, (1002 - 948) * K, kMetal, 0, A, Z(975), 20);
    box(0.02, 0.006, (1000 - 955) * K, kMetal, 0, A + 0.0155, Z(977));
    box(0.006, 0.0062, (1000 - 955) * K + 0.001, kHole, 0, A + 0.0165, Z(977));
    box(0.031, 0.013, (1168 - 1000) * K, kMetal, 0, A - 0.0045, Z(1084));
    box(0.0012, 0.006, (1150 - 1010) * K, kHole, -0.0158, A + 0.001, Z(1080)); // 왼쪽 엄지 홈 그림자
    cylZ(0.0175, 0.0175, (1272 - 1165) * K, kMetal, 0, A, Z(1218), 22);
    cylZ(0.0168, 0.0168, 0.002, kSteel, 0, A, Z(1166), 22);
    // 노리쇠 몸통 (밝게 닳은 강철) + 추출기 (오른쪽 긴 갈고리)
    cylZ(0.0094, 0.0094, (1170 - 995) * K, kBolt, 0, A, Z(1082), 18);
    box(0.0035, 0.0055, (1165 - 1010) * K, kBolt, 0.009, A + 0.0035, Z(1088));
    // ---- 총열: 단계적으로 가늘어짐 · 총구 ----
    cylZ(0.0118, 0.0115, (1388 - 1270) * K, kMetal, 0, A, Z(1329), 18);
    cylZ(0.0098, 0.0088, (1962 - 1588) * K, kMetal, 0, A, Z(1775), 16);
    cylZ(0.0085, 0.0079, (2290 - 1962) * K, kMetal, 0, A, Z(2126), 16);
    cylZ(0.0077, 0.0074, (2510 - 2290) * K, kMetal, 0, A, Z(2400), 16);
    cylZ(0.0071, 0.0071, 0.002, kSteel, 0, A, Z(2510) + 0.0005, 16);
    cylZ(0.0046, 0.0046, 0.004, kHole, 0, A, Z(2510) - 0.0005, 12);
    muzzleZ = Z(2510);
    // ---- 가늠자 (경사 사다리형): 받침 슬리브 · 판 · 뒤끝 홈 · 옆 단추 ----
    cylZ(0.0128, 0.0128, (1590 - 1385) * K, kMetal, 0, A, Z(1488), 18);
    box(0.02, KSY - 0.004 - (A + 0.008), (1585 - 1430) * K, kMetal, 0, (KSY - 0.004 + A + 0.008) / 2, Z(1508));
    box(0.016, 0.002, (1585 - 1402) * K, kMetal, 0, KSY - 0.0035, Z(1494));
    box(0.016, 0.0035, 0.006, kMetal, 0, KSY - 0.00175, Z(1405));
    for (const sx of [-1, 1]) {
      box(0.0045, 0.003, 0.006, kMetal, sx * 0.0058, KSY + 0.0015, Z(1405));
      sideDisc(0.0035, 0.004, kSteel, sx * 0.0105, KSY - 0.004, Z(1440));
    }
    // ---- 가늠쇠 (후드 없는 기둥) ----
    cylZ(0.0092, 0.0092, (2495 - 2430) * K, kMetal, 0, A, Z(2462), 18);
    box(0.009, 0.006, (2475 - 2438) * K, kMetal, 0, A + 0.0095, Z(2456));
    box(0.0022, KSY + 0.003 - (A + 0.011), 0.004, kMetal, 0, (KSY + 0.003 + A + 0.011) / 2, Z(2455));
    // ---- 하부 띠 (타원 고리 + 띠 스프링) ----
    ovalRing(0.0205, 0.0262, (2005 - 1960) * K, kSteel, Yr(1983, 153), Z(1983));
    box(0.004, 0.003, (2040 - 2005) * K, kSteel, 0.0175, Yr(2022, 178), Z(2022));
    // ---- 상부 H형 띠 (총열 + 앞 총몸을 감쌈, 옆면 H 모양 홈) · 대검 꽂이 · 꽂을대 ----
    const hbY = Yr(2238, 152);
    ovalRing(0.0172, 0.0245, (2290 - 2185) * K, kSteel, hbY, Z(2238));
    for (const sx of [-1, 1]) {
      for (const dy of [0.0105, -0.0105]) box(0.0012, 0.0085, (2265 - 2210) * K, kHole, sx * 0.0168, hbY + dy, Z(2238));
    }
    box(0.012, (188 - 155) * K, (2335 - 2290) * K, kSteel, 0, Yr(2312, 171), Z(2312));
    cylZ(0.0033, 0.0033, (2430 - 2185) * K, kSteel, 0, Yr(2308, 159), Z(2308), 10);
    add(new THREE.SphereGeometry(0.0045, 12, 10), kSteel, 0, Yr(2425, 159), Z(2425));
    // ---- 방아쇠울 · 굽은 방아쇠 · 탄창 바닥판 ----
    const tg = add(new THREE.TorusGeometry(0.017, 0.0024, 8, 20, Math.PI), kSteel, 0, Yr(840, 282), Z(840), 0, Math.PI / 2, Math.PI);
    tg.scale.set(1, 1.15, 1.6);
    add(new THREE.TorusGeometry(0.013, 0.002, 6, 12, 1.2), kSteel, 0, Yr(838, 280), Z(825), 0, Math.PI / 2, -2.2);
    box(0.026, 0.005, (1172 - 868) * K, kSteel, 0, Yr(1020, 259), Z(1020));
    box(0.022, 0.004, 0.012, kSteel, 0, Yr(1170, 256), Z(1172));
    // ---- 아래로 굽은 볼트 손잡이 (배 모양 손잡이 끝) ----
    chargingHandle = new THREE.Group();
    add(new THREE.CylinderGeometry(0.0098, 0.0098, 0.022, 16), kBolt, 0, 0, 0, Math.PI / 2, 0, 0, chargingHandle);
    add(new THREE.CylinderGeometry(0.0034, 0.0038, 0.037, 10), kBolt, 0.019, -0.015, 0.002, 0, 0, 0.633, chargingHandle);
    const knob = add(new THREE.SphereGeometry(0.0088, 16, 12), kBolt, 0.03, -0.03, 0.004, 0, 0, 0, chargingHandle);
    knob.scale.set(1, 1.12, 1);
    handleRestZ = Z(895);
    chargingHandle.position.set(0, A, handleRestZ);
    group.add(chargingHandle);
    // 탄창 속 탄
    box(0.026, 0.006, 0.09, kMetal, 0, 0, 0, 0, magMesh);
    for (let i = 0; i < 2; i++) cylZ(0.005, 0.005, 0.05, brass, (i - 0.5) * 0.011, 0.012, 0, 10, magMesh);
    magRestPos = { x: 0, y: A - 0.03, z: Z(1080) };
    // 조준경: M1903A4와 같은 2.5배 (렌즈 덮개 없음) · 받침은 앞 고리 · 뒤 다리 위
    for (const z of [Z(1218), Z(975)]) box(0.016, 0.03, 0.016, kMetal, 0, A + 0.03, z);
    addScopeMesh(group, 0.074, (Z(1218) + Z(975)) / 2, 0.26, D, mats.matte, 0.02, true);
    if (window.UrbanFPS.sniperCamo) window.UrbanFPS.dressSniperRifle(group, {
      wood: [kWood], woodShade: [kWoodShade], metal: [kMetal],
      fore: [[Z(1612), Z(1955), A - 0.014, 0.0225, 0.033, 3], [Z(2012), Z(2180), A - 0.01, 0.019, 0.026, 2]],
      butt: [Z(170), Z(440), A - 0.09, 0.0245, 0.066]
    });
  } else if (id === 'm1carbine') {
    // M1 카빈 (사진 비율): 붉은 호두나무 개머리 · 권총형 손목 · 위 덮개 · 총열 띠(멜빵 고리) · 15발 탄창
    // ---- 재질: 붉은 호두나무 결 · 파커라이징 강철 · 닳은 모서리 · 노리쇠 ----
    const cTex = woodGrainTexture('walnut');
    const cWood = new THREE.MeshStandardMaterial({ map: cTex, color: 0x8a6658, bumpMap: cTex, bumpScale: 0.0003, roughness: 0.48, side: THREE.DoubleSide });
    const cMetal = new THREE.MeshStandardMaterial({ color: 0x4a4d4b, roughness: 0.48, metalness: 0.78 });
    const cEdge = new THREE.MeshStandardMaterial({ color: 0x6c6f6c, roughness: 0.34, metalness: 0.85 });
    const cBolt = new THREE.MeshStandardMaterial({ color: 0x7d8082, roughness: 0.26, metalness: 0.92 });
    const cHole = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 });
    const cDisc = (r, t, mat, x, y, z) => add(new THREE.CylinderGeometry(r, r, t, 16), mat, x, y, z, 0, 0, Math.PI / 2);
    const SC = 0.042; // 조준선 (adsPos.y = -0.042)
    add(roundedSideGeo([
      [-0.272, 0.014], [-0.281, 0.006], [-0.282, -0.004], [-0.276, -0.012], [-0.262, -0.018],
      [-0.2, -0.02], [0.02, -0.02], [0.1, -0.023], [0.126, -0.028], [0.145, -0.042], [0.16, -0.06],
      [0.172, -0.072], [0.19, -0.078], [0.3, -0.1], [0.396, -0.121], [0.398, -0.116],
      [0.398, -0.026], [0.32, -0.02], [0.24, -0.012], [0.2, -0.002], [0.16, 0.01], [0.12, 0.018], [0.1, 0.018], [-0.24, 0.014]
    ], 0.036, 0.01), cWood, 0, 0, 0, 0, Math.PI / 2, 0);
    box(0.038, 0.098, 0.006, cMetal, 0, -0.072, 0.401); // 개머리 뒤판
    for (const sx of [-1, 1]) box(0.003, 0.05, 0.013, D, sx * 0.0185, -0.066, 0.36); // 멜빵/기름통 구멍
    // 리시버 · 오른쪽 작동 슬라이드 · 노리쇠 손잡이
    box(0.024, 0.02, 0.156, cMetal, 0, A + 0.011, 0.032);
    box(0.006, 0.008, 0.14, cEdge, 0.0145, A + 0.008, -0.07);
    // 리시버 위로 보이는 둥근 노리쇠 · 노리쇠 손잡이 홈 · 리시버 뒤 둥근 모서리
    cylZ(0.0058, 0.0058, 0.07, cBolt, 0.002, A + 0.018, 0.045, 14);
    box(0.0012, 0.006, 0.05, cHole, 0.0122, A + 0.012, 0.03);
    cylZ(0.012, 0.012, 0.012, cMetal, 0, A + 0.01, 0.104, 16);
    // 탄창 멈치 단추 · 안전 단추 (오른쪽)
    cDisc(0.0034, 0.003, cEdge, 0.0185, -0.014, -0.014);
    cDisc(0.0032, 0.003, cEdge, 0.0182, -0.024, 0.05);
    chargingHandle = new THREE.Group();
    add(softBox(0.012, 0.012, 0.022), cMetal, 0, 0, 0, 0, 0, 0, chargingHandle);
    handleRestZ = -0.03;
    chargingHandle.position.set(0.02, A + 0.012, handleRestZ);
    group.add(chargingHandle);
    // 위 나무 덮개 (리시버 앞 ~ 총열 띠)
    add(roundedSideGeo([[-0.242, A + 0.002], [-0.242, A + 0.017], [-0.236, A + 0.022], [-0.052, A + 0.022],
      [-0.046, A + 0.018], [-0.046, A + 0.002]], 0.028, 0.009), cWood, 0, 0, 0, 0, Math.PI / 2, 0);
    box(0.002, 0.004, 0.11, D, 0.0141, A + 0.006, -0.17); // 덮개 홈
    // 총열 · 총열 띠 · 멜빵 고리
    cylZ(0.0068, 0.0066, 0.42, cMetal, 0, A, -0.251, 14);
    cylZ(0.0045, 0.0045, 0.004, cHole, 0, A, -0.462, 10);
    cylZ(0.0068, 0.0068, 0.0015, cEdge, 0, A, -0.4605, 14);
    {
      const band = add(new THREE.CylinderGeometry(1, 1, 0.02, 28), cMetal, 0, A - 0.009, -0.252, Math.PI / 2, 0, 0);
      band.scale.set(0.0195, 1, 0.0205);
      cDisc(0.003, 0.002, cEdge, 0.0196, A - 0.009, -0.252); // 띠 나사
    }
    add(new THREE.TorusGeometry(0.007, 0.0018, 6, 12), cMetal, 0, A - 0.036, -0.252, 0, Math.PI / 2, 0);
    muzzleZ = -0.46;
    // 15발 탄창 (푸른빛 강철, 세로 홈)
    const magMat = new THREE.MeshStandardMaterial({ color: 0x2c3a58, roughness: 0.28, metalness: 0.7 });
    box(0.02, 0.066, 0.044, magMat, 0, 0, 0, 0, magMesh);
    for (const z of [-0.012, 0.012]) box(0.022, 0.058, 0.003, cMetal, 0, -0.002, z, 0, magMesh);
    magRestPos = { x: 0, y: -0.051, z: 0.001 };
    // 방아쇠 뭉치 · 방아쇠울 · 방아쇠
    box(0.02, 0.008, 0.09, cMetal, 0, -0.022, 0.07);
    const tg = add(new THREE.TorusGeometry(0.014, 0.0022, 6, 18), cMetal, 0, -0.036, 0.068, 0, Math.PI / 2, 0);
    tg.scale.set(1, 1, 1.3);
    box(0.004, 0.018, 0.005, cEdge, 0, -0.032, 0.072, 0.3);
    // 뒤 가늠자 (리시버 뒤쪽 구멍식): 받침 + 양쪽 귀 + 가운데 구멍판
    // 받침 윗면은 조준선보다 충분히 낮게 (구멍 아래로 가늠쇠가 가려지지 않도록)
    const rsTop = SC - 0.011;
    box(0.02, rsTop - A - 0.016, 0.026, cMetal, 0, A + 0.016 + (rsTop - A - 0.016) / 2, 0.082);
    for (const sx of [-1, 1]) {
      box(0.0024, SC - rsTop + 0.002, 0.004, cMetal, sx * 0.0078, (SC + rsTop) / 2 + 0.001, 0.082); // 구멍판 기둥
      box(0.004, 0.012, 0.012, cMetal, sx * 0.0118, rsTop + 0.006, 0.086); // 보호 귀
    }
    add(new THREE.TorusGeometry(0.0062, 0.0013, 6, 18), cMetal, 0, SC, 0.082, 0, 0, 0);
    // 앞 가늠쇠 (총구 고리 + 기둥 + 보호 귀)
    cylZ(0.0085, 0.0085, 0.016, cMetal, 0, A, -0.441, 12);
    box(0.012, 0.014, 0.016, cMetal, 0, A + 0.01, -0.441);
    box(0.0034, SC - A - 0.012, 0.004, cMetal, 0, A + 0.012 + (SC - A - 0.012) / 2, -0.441);
    for (const sx of [-1, 1]) box(0.0028, SC - A - 0.014, 0.012, cMetal, sx * 0.0078, A + 0.014 + (SC - A - 0.014) / 2, -0.441);
  } else if (id === 'thompson') {
    // 톰슨 M1A1: 사진 옆모습(왼쪽, 총구가 왼쪽) 픽셀 좌표를 따라 그림. 1px = K (전장 약 0.85) · 총열 중심선 = A
    const K = 0.000673;
    const Z = (x) => -0.4 + (x - 18) * K;
    const Yr = (y) => A - (y - 221) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Yr(y)]);
    // ---- 재질: 밝은 호두나무 결 · 청회색 강철 · 닳은 모서리 ----
    const tTex = woodGrainTexture('lightwalnut');
    const tWood = new THREE.MeshStandardMaterial({ map: tTex, color: 0x9e8676, bumpMap: tTex, bumpScale: 0.0003, roughness: 0.5, side: THREE.DoubleSide });
    const tShade = new THREE.MeshStandardMaterial({ map: tTex, color: 0x6a5448, roughness: 0.62 });
    const tMetal = new THREE.MeshStandardMaterial({ color: 0x3e4144, roughness: 0.42, metalness: 0.82 });
    const tEdge = new THREE.MeshStandardMaterial({ color: 0x5f6266, roughness: 0.32, metalness: 0.86 });
    const tHole = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 });
    const woodPiece = (pts, thick, bev) => add(roundedSideGeo(P(pts), thick, bev), tWood, 0, 0, 0, 0, Math.PI / 2, 0);
    const tDisc = (r, t, mat, x, y, z) => add(new THREE.CylinderGeometry(r, r, t, 18), mat, x, y, z, 0, 0, Math.PI / 2);
    const SYt = Yr(182); // 조준선 = 가늠쇠 끝 (adsPos.y = -SYt)
    const zc = (x0, x1) => Z((x0 + x1) / 2);
    const yc = (y0, y1) => Yr((y0 + y1) / 2);
    const len = (a, b) => Math.abs(b - a) * K;

    // ---- 리시버 (각진 상자) · 앞 아래 · 방아쇠 뭉치 · 뒤 끝 ----
    box(0.03, len(207, 247), len(405, 925), tMetal, 0, yc(207, 247), zc(405, 925));
    box(0.0305, 0.0012, len(410, 920), tHole, 0, Yr(247), zc(410, 920)); // 위 · 아래 몸통 이음선
    box(0.028, len(247, 260), len(405, 480), tMetal, 0, yc(247, 260), zc(405, 480));
    box(0.028, len(247, 300), len(548, 770), tMetal, 0, yc(247, 300), zc(548, 770));
    sideShape(P([[770, 247], [925, 247], [925, 262], [905, 280], [770, 280]]), 0.024, tMetal);
    cylZ(0.0075, 0.0075, 0.006, tEdge, 0, Yr(228), Z(927), 14); // 뒤 끝 완충기 마개
    // 오른쪽 배출구 · 장전 손잡이 홈 / 왼쪽 조정간 · 안전장치 · 탄창 멈치
    box(0.002, len(216, 240), len(470, 560), tHole, 0.0151, yc(216, 240), zc(470, 560));
    box(0.002, 0.004, len(560, 760), tHole, 0.0151, Yr(222), zc(560, 760));
    for (const [x, y] of [[640, 283], [700, 283]]) {
      tDisc(0.0042, 0.003, tEdge, -0.0155, Yr(y), Z(x));
      box(0.002, 0.004, 0.016, tEdge, -0.0168, Yr(y) + 0.002, Z(x) - 0.006);
    }
    tDisc(0.0035, 0.003, tEdge, -0.0152, Yr(262), Z(560));
    // ---- 총열 · 총구 · 가늠쇠 (받침 + 날) ----
    cylZ(0.0081, 0.0081, len(18, 405), tMetal, 0, A, zc(18, 405), 16);
    cylZ(0.0088, 0.0088, len(18, 42), tMetal, 0, A, zc(18, 42), 16);
    cylZ(0.0046, 0.0046, 0.004, tHole, 0, A, Z(18) - 0.001, 12);
    box(0.009, SYt - 0.009 - (A + 0.006), len(22, 40), tMetal, 0, (SYt - 0.009 + A + 0.006) / 2, zc(22, 40));
    box(0.0024, 0.011, 0.005, tMetal, 0, SYt - 0.0055, Z(31));
    muzzleZ = Z(18);
    // ---- 수평 앞손잡이 (손가락 홈) · 멜빵 고리 ----
    woodPiece([[77, 226], [400, 226], [405, 230], [405, 287], [92, 276], [80, 272], [77, 262]], 0.034, 0.01);
    for (const sx of [-1, 1]) {
      const fg = add(new THREE.CylinderGeometry(0.006, 0.006, len(135, 385), 12), tShade, sx * 0.0162, Yr(252), zc(135, 385), Math.PI / 2, 0, 0);
      fg.scale.set(0.35, 1, 1);
    }
    add(new THREE.TorusGeometry(0.0065, 0.0015, 6, 12), tEdge, 0, Yr(298), Z(150), 0, Math.PI / 2, 0);
    // ---- 30발 탄창 (곧은 상자형, 옆면 확인 구멍) ----
    box(0.024, len(250, 578), len(478, 548), tMetal, 0, 0, 0, 0, magMesh);
    for (let i = 0; i < 6; i++) box(0.0244, 0.0025, 0.0025, tHole, 0, 0.08 - i * 0.03, 0.006, 0, magMesh);
    box(0.026, 0.004, len(476, 550), tEdge, 0, -len(250, 578) / 2 + 0.002, 0, 0, magMesh);
    magRestPos = { x: 0, y: yc(250, 578), z: zc(478, 548) };
    // ---- 방아쇠울 · 방아쇠 ----
    const tg = add(new THREE.TorusGeometry(0.019, 0.0028, 8, 20, Math.PI), tMetal, 0, Yr(300), Z(582), 0, Math.PI / 2, Math.PI);
    tg.scale.set(1, 1.1, 1.55);
    add(new THREE.TorusGeometry(0.013, 0.0022, 6, 12, 1.3), tEdge, 0, Yr(298), Z(596), 0, -Math.PI / 2, -2.2);
    // ---- 나무 권총손잡이 (손가락 홈이 있는 곡선) ----
    woodPiece([
      [625, 298], [706, 298], [720, 335], [740, 365], [757, 395], [759, 420], [752, 436], [738, 448],
      [718, 458], [700, 463], [692, 460], [688, 440], [680, 428], [671, 414], [664, 392], [660, 378],
      [650, 368], [640, 360], [632, 345], [627, 322]
    ], 0.03, 0.0095);
    // ---- 개머리 (손목 · 볼록한 빗 · 아래로 뻗은 끝) + 분해 볼트 · 멜빵 고리 ----
    woodPiece([
      [770, 277], [900, 286], [925, 296], [945, 292], [970, 276], [1000, 281], [1100, 303], [1200, 326],
      [1283, 346], [1283, 538], [1262, 541], [1200, 519], [1140, 490], [1100, 470], [1000, 409],
      [900, 364], [850, 350], [800, 334], [770, 309]
    ], 0.04, 0.011);
    for (const sx of [-1, 1]) {
      tDisc(0.0092, 0.002, tEdge, sx * 0.0196, Yr(308), Z(845));
      box(0.0024, 0.0016, 0.012, tHole, sx * 0.0208, Yr(308), Z(845));
    }
    add(new THREE.TorusGeometry(0.0065, 0.0015, 6, 12), tEdge, 0, Yr(520), Z(1152), 0, Math.PI / 2, 0);
    // ---- 장전 손잡이 (오른쪽 위) ----
    chargingHandle = new THREE.Group();
    add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 14), tEdge, 0, 0, 0, 0, 0, Math.PI / 2, chargingHandle);
    add(softBox(0.004, 0.006, 0.01), tMetal, -0.006, 0, 0, 0, 0, 0, chargingHandle);
    handleRestZ = Z(520);
    chargingHandle.position.set(0.021, Yr(222), handleRestZ);
    group.add(chargingHandle);
    // ---- 뒤 가늠자: 삼각 보호판 사이에 구멍 뚫린 판 (구멍 중심 = 조준선) ----
    const rsZ = Z(842);
    for (const sx of [-1, 1]) {
      const wing = sideShape(P([[797, 207], [852, 176], [872, 177], [884, 207]]), 0.0026, tMetal, sx * 0.0085);
      wing.userData.rearSight = true;
    }
    {
      const sh = new THREE.Shape();
      const hw = 0.006, y0 = Yr(207), y1 = SYt + 0.0055;
      sh.moveTo(-hw, y0); sh.lineTo(hw, y0); sh.lineTo(hw, y1); sh.lineTo(-hw, y1); sh.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, SYt, 0.0026, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0022, bevelEnabled: false, curveSegments: 16 });
      g.translate(0, 0, -0.0011);
      add(g, tMetal, 0, 0, rsZ).scale.x = 1 / 0.75; // 총 전체 x 0.75 압축 보정 → 구멍이 둥글게
    }
  } else if (id === 'bar') {
    // BAR M1918A2: 사진 왼쪽 옆모습(총구가 왼쪽) 픽셀 좌표를 따라 그림. 1px = K (전장 약 1.21)
    //  사진이 약간 기울어 있어 y 를 x 에 따라 보정(0.012). 총열 중심선(보정 y 164) = A
    //  앞으로 접힌 양각대 · 총열 위 운반 손잡이(조준 방해 없게 왼쪽으로 눕힘) · 나무 앞덮개 · 검정 개머리
    const K = 0.00194;
    const XS = 1 / 0.75;
    const Z = (x) => -0.82 + (x - 5) * K;
    const Yb = (x, y) => A - (y + 0.012 * (x - 5) - 164) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Yb(x, y)]);
    const zc = (x0, x1) => Z((x0 + x1) / 2);
    const len = (a, b) => Math.abs(b - a) * K;
    const SYb = A + 0.034; // 조준선 (adsPos.y = -SYb)
    const paint = akPaintTexture();
    const bM = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0xb4b6b4, roughness: 0.6, metalness: 0.55 }); // 파커라이징
    const bEdge = new THREE.MeshStandardMaterial({ color: 0x56595d, roughness: 0.32, metalness: 0.88 });
    const bHole = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 });
    const wt = woodGrainTexture('walnut');
    const bWood = new THREE.MeshStandardMaterial({ map: wt, color: 0x5a4640, bumpMap: wt, bumpScale: 0.0003, roughness: 0.5, side: THREE.DoubleSide });
    const bStock = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.5, metalness: 0.08, side: THREE.DoubleSide });
    const piece = (pts, thick, bev, mat) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0);
    const disc = (r, t, mat, x, y, z, seg = 16) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2);
    const rod = (r, mat, x, y0, z0, y1, z1, seg = 10) => { // 두 점 (y,z) 사이 막대
      const L = Math.hypot(y1 - y0, z1 - z0);
      return add(new THREE.CylinderGeometry(r, r, L, seg), mat, x, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, y1 - y0), 0, 0);
    };
    const HB = 0.018; // 리시버 실제 반폭

    // ---- 소염기 · 총열 ----
    cylZ(0.0105, 0.0125, len(5, 30), bM, 0, A, zc(5, 30), 20);
    cylZ(0.0128, 0.0128, 0.003, bEdge, 0, A, Z(5) + 0.0015, 20);
    cylZ(0.0062, 0.0062, 0.004, bHole, 0, A, Z(5) - 0.0005, 14);
    muzzleZ = Z(5);
    cylZ(0.0094, 0.0094, len(30, 366), bM, 0, A, zc(30, 366), 18);
    // ---- 양각대 고정쇠(총구 뒤) + 앞으로 접힌 두 다리 (조준선 아래) ----
    box(0.03, Yb(44, 152) - Yb(44, 184), len(30, 58), bM, 0, (Yb(44, 152) + Yb(44, 184)) / 2, zc(30, 58));
    disc(0.0052, 0.036, bEdge, 0, Yb(46, 176), Z(46));
    for (const [sx, yEnd] of [[-1, 156], [1, 188]]) {
      const x = sx * 0.019 * XS;
      const y0 = Yb(46, 176), z0 = Z(46), y1 = Yb(168, yEnd), z1 = Z(168);
      rod(0.0046, bM, x, y0, z0, y1, z1, 12);
      rod(0.0056, bEdge, x, y0 + (y1 - y0) * 0.55, z0 + (z1 - z0) * 0.55, y0 + (y1 - y0) * 0.6, z0 + (z1 - z0) * 0.6, 12); // 길이 조절 고리
      const foot = add(softBox(0.014, 0.044, 0.005), bM, x, y1 + (sx < 0 ? 0.01 : -0.01), z1 + 0.004);
      foot.rotation.x = sx * 0.25;
    }
    // ---- 가스 실린더(총열 아래) · 조절기 · 앞 가늠쇠 받침 띠 · 뒤 띠 + 멜빵 고리 ----
    cylZ(0.0068, 0.0068, len(62, 258), bM, 0, Yb(160, 178), zc(62, 258), 14);
    cylZ(0.0092, 0.0092, len(70, 90), bEdge, 0, Yb(80, 178), zc(70, 90), 16);
    box(0.004, 0.012, 0.004, bEdge, -0.011 * XS, Yb(80, 186), Z(80));
    box(0.022, Yb(67, 152) - Yb(67, 184), len(58, 76), bM, 0, (Yb(67, 152) + Yb(67, 184)) / 2, zc(58, 76));
    box(0.02, Yb(232, 158) - Yb(232, 184), len(226, 240), bM, 0, (Yb(232, 158) + Yb(232, 184)) / 2, zc(226, 240));
    add(new THREE.TorusGeometry(0.0075, 0.0016, 6, 14), bEdge, 0, Yb(232, 192), Z(232), 0, Math.PI / 2, 0);
    // ---- 가늠쇠: 보호 귀 + 기둥 (끝 = 조준선 살짝 위) ----
    {
      const fz = Z(68), fb = Yb(67, 152);
      const tip = SYb + 0.0006;
      box(0.0032, tip - fb, 0.0045, bM, 0, (tip + fb) / 2, fz);
      for (const sx of [-1, 1]) box(0.003, SYb + 0.006 - fb, 0.012, bM, sx * 0.0068 * XS, (SYb + 0.006 + fb) / 2, fz);
    }
    // ---- 나무 앞덮개 (가스 실린더 덮음) + 고정 나사 ----
    piece([[256, 173], [263, 169], [360, 168], [362, 198], [263, 198], [255, 191]], 0.042 * XS, 0.009, bWood);
    for (const sx of [-1, 1]) disc(0.003, 0.002, bEdge, sx * 0.0214 * XS, Yb(284, 182), Z(284));
    // ---- 운반 손잡이: 총열 고리 + 왼쪽으로 눕힌 기둥 + 나무 손잡이(끝 둥근 마개) ----
    {
      cylZ(0.0124, 0.0124, len(280, 296), bM, 0, A, zc(280, 296), 18);
      const hy = SYb - 0.004, hx = -0.034;
      const post = add(softBox(0.008, Math.hypot(hx * XS, hy - A - 0.01) + 0.004, 0.012), bM, (hx / 2) * XS, (A + 0.01 + hy) / 2, Z(288));
      post.rotation.z = Math.atan2(-hx * XS, hy - A - 0.01); // 압축 전 기준 각도 → 압축 후 실제 방향
      cylZ(0.0078, 0.0078, len(288, 298), bEdge, hx * XS, hy, zc(288, 298), 14);
      cylZ(0.0098, 0.0098, len(298, 340), bWood, hx * XS, hy, zc(298, 340), 16);
      cylZ(0.0112, 0.0104, len(340, 350), bWood, hx * XS, hy, zc(340, 350), 16);
    }
    // ---- 리시버 · 보강 줄 · 왼쪽 장전 홈 + 손잡이 · 조정간 · 오른쪽 배출구 덮개 ----
    piece([[360, 152], [372, 149], [440, 147], [447, 150], [492, 151], [500, 158], [503, 200], [478, 202], [440, 206], [407, 206], [372, 206], [362, 203]], 0.036 * XS, 0.005, bM);
    for (const sx of [-1, 1]) {
      cylZ(0.0015, 0.0015, len(402, 496), bM, sx * (HB + 0.0002) * XS, Yb(449, 166), zc(402, 496), 8);
      for (const [x, y] of [[372, 160], [372, 196], [494, 190], [430, 196]]) disc(0.0026, 0.002, bEdge, sx * (HB + 0.0006) * XS, Yb(x, y), Z(x));
    }
    box(0.0016, 0.005, len(392, 484), bHole, -(HB + 0.0002) * XS, Yb(438, 183), zc(392, 484));
    chargingHandle = new THREE.Group();
    add(new THREE.CylinderGeometry(0.003, 0.003, 0.012, 10), bEdge, -0.006, 0, 0, 0, 0, Math.PI / 2, chargingHandle);
    add(new THREE.SphereGeometry(0.0058, 12, 10), bEdge, -0.0125, 0, 0, 0, 0, 0, chargingHandle);
    handleRestZ = Z(394);
    chargingHandle.position.set(-HB * XS, Yb(394, 183), handleRestZ);
    group.add(chargingHandle);
    add(softBox(0.003 * XS, 0.004, 0.02), bEdge, -(HB + 0.0012) * XS, Yb(420, 193), Z(420)).rotation.x = -0.4; // 조정간
    box(0.0016, len(158, 176), len(396, 440), bHole, (HB + 0.0002) * XS, Yb(418, 167), zc(396, 440));
    box(0.0016, len(160, 174), len(400, 436), bM, (HB + 0.0014) * XS, Yb(418, 167), zc(400, 436)); // 배출구 덮개
    disc(0.0034, 0.003, bEdge, (HB + 0.001) * XS, Yb(409, 203), Z(409)); // 탄창 멈치
    // ---- 가늠자: 리시버 뒤 위 받침 + 구멍 뚫린 판(구멍 중심 = 조준선) + 오른쪽 손잡이 ----
    {
      const rb = Yb(466, 151);
      box(0.024, SYb - 0.006 - rb, len(446, 486), bM, 0, (SYb - 0.006 + rb) / 2, zc(446, 486));
      const sh = new THREE.Shape();
      const hw = 0.0068, y0 = SYb - 0.007, y1 = SYb + 0.0058;
      sh.moveTo(-hw, y0); sh.lineTo(hw, y0); sh.lineTo(hw, y1); sh.lineTo(-hw, y1); sh.closePath();
      const hp = new THREE.Path();
      hp.absarc(0, SYb, 0.0024, 0, Math.PI * 2, true);
      sh.holes.push(hp);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0024, bevelEnabled: false, curveSegments: 16 });
      g.translate(0, 0, -0.0012);
      add(g, bM, 0, 0, Z(474)).scale.x = XS; // 총 전체 x 압축 보정 → 구멍이 둥글게
      disc(0.0055, 0.005, bEdge, 0.016 * XS, SYb - 0.009, Z(478), 18);
    }
    // ---- 방아쇠울 · 방아쇠 ----
    {
      const sh = new THREE.Shape();
      const o = P([[432, 202], [432, 208], [437, 214], [470, 214], [475, 208], [475, 202]]);
      sh.moveTo(-o[0][0], o[0][1]);
      for (let i = 1; i < o.length; i++) sh.lineTo(-o[i][0], o[i][1]);
      sh.closePath();
      const hp = new THREE.Path();
      const hl = P([[438, 203], [439, 209], [442, 210], [465, 210], [469, 207], [469, 203]]);
      hp.moveTo(-hl[0][0], hl[0][1]);
      for (let i = 1; i < hl.length; i++) hp.lineTo(-hl[i][0], hl[i][1]);
      hp.closePath();
      sh.holes.push(hp);
      const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.011 * XS, bevelEnabled: false });
      gg.translate(0, 0, -0.0055 * XS);
      add(gg, bM, 0, 0, 0, 0, Math.PI / 2, 0);
      piece([[446, 200], [452, 200], [453, 205], [450, 210], [447, 209]], 0.006 * XS, 0.0012, bEdge);
    }
    // ---- 검정 개머리 (반권총손잡이) + 뒤판 · 위 어깨받침 날개 · 아래 멜빵 고리 ----
    piece([[495, 155], [540, 161], [580, 165], [612, 167], [626, 166], [627, 200], [624, 238], [600, 234], [560, 224], [530, 216], [515, 212], [505, 206], [497, 199]], 0.044 * XS, 0.011, bStock);
    piece([[625, 165], [634, 165], [635, 200], [632, 238], [622, 240], [623, 236], [626, 200]], 0.046 * XS, 0.002, bM);
    box(0.02, 0.003, len(610, 634), bM, 0, Yb(622, 164), zc(610, 634));
    add(new THREE.TorusGeometry(0.0075, 0.0016, 6, 14), bEdge, 0, Yb(540, 234), Z(540), 0, Math.PI / 2, 0);
    // ---- 20발 탄창 (옆 보강 홈 · 바닥판) ----
    {
      const mh = len(198, 263), md = len(371, 405);
      box(0.03, mh, md, bM, 0, 0, 0, 0, magMesh);
      for (const sx of [-1, 1]) box(0.0016, mh * 0.8, 0.005, bM, sx * 0.0152, -mh * 0.04, -md * 0.15, 0, magMesh);
      box(0.032, 0.004, md + 0.003, bEdge, 0, -mh / 2 + 0.002, 0, 0, magMesh);
      magRestPos = { x: 0, y: Yb(388, 230.5), z: Z(388) };
    }
  } else if (id === 'mp40') {
    // MP40: 사진 왼쪽 옆모습(총구가 왼쪽) 픽셀 좌표를 따라 그림. 1px = K (개머리 편 전장 약 0.81) · 총열 중심선(y 42) = A
    const K = 0.00104;
    const Z = (x) => -0.36 + (x - 10) * K;
    const Yr = (y) => A - (y - 42) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Yr(y)]);
    const zc = (x0, x1) => Z((x0 + x1) / 2);
    const yc = (y0, y1) => Yr((y0 + y1) / 2);
    const len = (a, b) => Math.abs(b - a) * K;
    const SYm = Yr(17); // 조준선 (adsPos.y = -SYm)
    // 총 전체가 마지막에 x 로 0.75 압축됨(둥근 부품은 굵기 복원) → 원통 표면에 붙는 부품의 x 위치는 / 0.75
    const XS = 1 / 0.75;
    // ---- 재질: 흑색 도장 강철(닳은 자국) · 반짝이는 닳은 모서리 · 흑갈색 베이클라이트 ----
    const paint = akPaintTexture();
    const mMetal = new THREE.MeshStandardMaterial({ map: paint, roughnessMap: paint, color: 0x8a8d94, roughness: 0.62, metalness: 0.6 });
    const mEdge = new THREE.MeshStandardMaterial({ color: 0x40444a, roughness: 0.3, metalness: 0.9 });
    const mBake = new THREE.MeshPhysicalMaterial({ color: 0x14100e, roughness: 0.4, metalness: 0.05, clearcoat: 0.55, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
    const mHole = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 });
    const piece = (pts, thick, bev, mat) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0);
    const disc = (r, t, mat, x, y, z) => add(new THREE.CylinderGeometry(r, r, t, 18), mat, x, y, z, 0, 0, Math.PI / 2);
    // 구멍 뚫린 옆모습 판 (방아쇠울)
    const ringSide = (outer, hole, thick, mat) => {
      const sh = new THREE.Shape();
      const o = P(outer), h = P(hole);
      sh.moveTo(-o[0][0], o[0][1]);
      for (let i = 1; i < o.length; i++) sh.lineTo(-o[i][0], o[i][1]);
      sh.closePath();
      const hp = new THREE.Path();
      hp.moveTo(-h[0][0], h[0][1]);
      for (let i = 1; i < h.length; i++) hp.lineTo(-h[i][0], h[i][1]);
      hp.closePath();
      sh.holes.push(hp);
      const b = 0.0008;
      const g = new THREE.ExtrudeGeometry(sh, { depth: thick - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.9, bevelSegments: 3, curveSegments: 6 });
      g.translate(0, 0, -(thick - b * 2) / 2);
      return add(g, mat, 0, 0, 0, 0, Math.PI / 2, 0);
    };

    // ---- 총구 나사 보호 너트 · 총구 구멍 ----
    cylZ(0.0098, 0.0098, len(8, 22), mMetal, 0, A, zc(8, 22), 20);
    cylZ(0.0101, 0.0101, 0.0015, mEdge, 0, A, Z(8) + 0.001, 20);
    cylZ(0.0047, 0.0047, 0.004, mHole, 0, A, Z(8) - 0.0005, 14);
    muzzleZ = Z(8);
    // ---- 가늠쇠: 총열 고리 + 받침 + 가는 기둥 + 위를 감싸는 둥근 덮개 ----
    cylZ(0.0096, 0.0096, len(22, 42), mMetal, 0, A, zc(22, 42), 20);
    box(0.016, 0.012, len(24, 40), mMetal, 0, A + 0.0135, zc(24, 40));
    {
      const fsTop = SYm + 0.0012;
      const fb = A + 0.019;
      box(0.0026, fsTop - fb, 0.003, mMetal, 0, (fsTop + fb) / 2, Z(32)); // 가는 기둥
      const ro = 0.0112, ri = 0.0096, cy = SYm - 0.0012, a0 = -0.42, a1 = Math.PI + 0.42;
      const sh = new THREE.Shape();
      sh.absarc(0, cy, ro, a0, a1, false);
      sh.absarc(0, cy, ri, a1, a0, true);
      sh.closePath();
      const hd = len(25, 40);
      const g = new THREE.ExtrudeGeometry(sh, { depth: hd, bevelEnabled: false, curveSegments: 20 });
      g.translate(0, 0, -hd / 2);
      add(g, mMetal, 0, 0, zc(25, 40)).scale.x = XS;
      for (const sx of [-1, 1]) box(0.0035, 0.007, len(25, 40), mMetal, sx * 0.0104 * XS, cy - 0.0065, zc(25, 40)); // 덮개 다리
    }
    // ---- 총열 · 아래 거치대(차량 사격구에 거는 갈고리) ----
    cylZ(0.0084, 0.0086, len(42, 178), mMetal, 0, A, zc(42, 178), 18);
    piece([[46, 47], [52, 51], [62, 56], [68, 63], [72, 67], [80, 67], [84, 61], [90, 55], [110, 55], [176, 57], [178, 47]], 0.014, 0.0035, mBake);
    // ---- 총열 고정 너트(세로 홈) · 앞 몸통 · 이음 고리 ----
    cylZ(0.0186, 0.0186, len(176, 200), mMetal, 0, A, zc(176, 200), 28);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      box(0.0016 * XS, 0.0016, len(178, 198), mHole, Math.cos(a) * 0.0182 * XS, A + Math.sin(a) * 0.0182, zc(178, 198));
    }
    cylZ(0.0183, 0.0183, len(200, 232), mMetal, 0, A, zc(200, 232), 28);
    cylZ(0.0202, 0.0202, len(232, 244), mEdge, 0, A, zc(232, 244), 28);
    // ---- 리시버 관 · 뒤 끝 둥근 마개 ----
    cylZ(0.0187, 0.0187, len(244, 548), mMetal, 0, A, zc(244, 548), 28);
    {
      const cap = add(new THREE.SphereGeometry(0.0187, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mMetal, 0, A, Z(548), Math.PI / 2, 0, 0);
      cap.scale.set(1, 0.75, 1);
    }
    // 왼쪽 장전 홈 + 뒤쪽 안전 걸쇠 홈 (위로 꺾임)
    box(0.004, 0.0042, len(330, 522), mHole, -0.0181 * XS, A, zc(330, 522));
    box(0.004, 0.0095, 0.0042, mHole, -0.0168 * XS, A + 0.0055, Z(517));
    // 오른쪽 탄피 배출구 + 안쪽 노리쇠
    box(0.004, 0.012, len(300, 346), mHole, 0.0186 * XS, A + 0.002, zc(300, 346));
    box(0.0027, 0.0075, len(308, 338), mEdge, 0.0193 * XS, A + 0.002, zc(308, 338));
    // ---- 가늠자: 리시버 위 받침 + 100m 판(U홈, 홈 바닥 = 조준선) + 접힌 200m 판 ----
    {
      const base = A + 0.0175;
      const notchY = SYm - 0.001;
      box(0.017, 0.0045, len(392, 418), mMetal, 0, base + 0.0015, zc(392, 418));
      box(0.016, notchY - base, 0.0028, mMetal, 0, (notchY + base) / 2, Z(400));
      for (const sx of [-1, 1]) box(0.0048, 0.0075, 0.0028, mMetal, sx * 0.0057, notchY + 0.0037, Z(400));
      box(0.015, 0.0018, len(402, 414), mMetal, 0, base + 0.0042, zc(402, 414));
    }
    // ---- 탄창 삽입구 (가로 홈 4줄) · 탄창 멈치 단추 ----
    piece([[244, 58], [244, 108], [284, 108], [287, 88], [300, 81], [314, 72], [318, 58]], 0.038, 0.004, mMetal);
    for (let i = 0; i < 4; i++) {
      for (const sx of [-1, 1]) box(0.0016, 0.0022, len(250, 280), mHole, sx * 0.0191, Yr(70 + i * 9), zc(250, 280));
    }
    disc(0.0052, 0.004, mEdge, -0.0198, Yr(70), Z(294));
    disc(0.0036, 0.0044, mMetal, -0.0204, Yr(70), Z(294));
    // ---- 아래 몸통 (둥근 앞부분 · 리시버와의 이음선 · 핀 · 분해 손잡이) ----
    piece([[312, 58], [315, 72], [319, 84], [324, 94], [331, 101], [342, 104], [512, 104], [562, 104], [568, 96], [571, 72], [568, 58]], 0.036, 0.006, mMetal);
    for (const sx of [-1, 1]) {
      box(0.0016, 0.0012, len(320, 566), mHole, sx * 0.0181, Yr(61), zc(320, 566));
      disc(0.0022, 0.0294, mEdge, 0, Yr(72), Z(340));
      disc(0.0022, 0.0294, mEdge, 0, Yr(70), Z(512)); // 둥근 부품이라 실제 길이 유지 → 양옆으로 살짝 나옴
    }
    disc(0.0068, 0.004, mEdge, -0.0198, Yr(78), Z(552));
    box(0.0016, 0.0076, 0.0016, mHole, -0.0226, Yr(78), Z(552));
    // ---- 방아쇠울 · 방아쇠 ----
    ringSide([[456, 100], [457, 117], [462, 127], [471, 133], [500, 134], [510, 131], [514, 116], [512, 100]],
      [[464, 104], [465, 118], [471, 126], [498, 127], [505, 122], [506, 104]], 0.0085, mMetal);
    piece([[484, 103], [491, 103], [494, 112], [493, 121], [489, 125], [486, 123], [488, 114]], 0.0055, 0.0012, mEdge);
    // ---- 베이클라이트 권총손잡이 (뒤로 기울어짐) + 세로 홈 ----
    piece([[506, 100], [508, 120], [514, 131], [524, 142], [536, 160], [548, 182], [556, 194], [568, 194], [581, 189], [590, 181],
      [593, 171], [588, 163], [576, 146], [565, 128], [559, 114], [559, 104]], 0.04, 0.008, mBake);
    for (let k = -2; k <= 2; k++) {
      const px = 553 + k * 6.5 * 0.81, py = 150 - k * 6.5 * 0.587;
      for (const sx of [-1, 1]) box(0.0016, 0.0016, 0.036, mHole, sx * 0.0201, Yr(py), Z(px), 0.944);
    }
    // ---- 접이식 개머리: 경첩 · 두 줄 강철 팔 · 굽은 뒤판 ----
    piece([[566, 70], [584, 72], [592, 82], [590, 96], [570, 98]], 0.036, 0.004, mMetal);
    for (const sx of [-1, 1]) disc(0.0045, 0.0018, mEdge, sx * 0.0185, Yr(84), Z(581));
    {
      const z0 = Z(584), y0 = Yr(86), z1 = Z(770), y1 = Yr(122);
      const L = Math.hypot(z1 - z0, y1 - y0);
      const tilt = Math.atan2(y0 - y1, z1 - z0);
      for (const sx of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.0046, 0.0046, L, 12), mMetal, sx * 0.019, (y0 + y1) / 2, (z0 + z1) / 2, Math.PI / 2 + tilt, 0, 0);
      }
    }
    piece([[782, 78], [792, 81], [787, 100], [781, 126], [778, 150], [778, 170], [785, 174], [784, 181], [775, 189],
      [769, 186], [767, 165], [767, 142], [771, 116], [777, 96]], 0.06, 0.0016, mMetal);
    // ---- 장전 손잡이 (왼쪽, 버섯 모양 손잡이) ----
    chargingHandle = new THREE.Group();
    add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.012, 10), mEdge, -0.004, 0, 0, 0, 0, Math.PI / 2, chargingHandle);
    add(new THREE.CylinderGeometry(0.0058, 0.0058, 0.006, 18), mMetal, -0.011, 0, 0, 0, 0, Math.PI / 2, chargingHandle);
    {
      const dome = add(new THREE.SphereGeometry(0.0058, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mEdge, -0.014, 0, 0, 0, 0, Math.PI / 2, chargingHandle);
      dome.scale.set(1, 0.45, 1);
    }
    handleRestZ = Z(326);
    chargingHandle.position.set(-0.0187 * XS, A, handleRestZ);
    group.add(chargingHandle);
    // ---- 32발 탄창 (세로 보강 홈 · 바닥판) ----
    {
      const mh = len(96, 272);
      box(0.03, mh, len(249, 281), mMetal, 0, 0, 0, 0, magMesh);
      for (const sx of [-1, 1]) box(0.0016, mh * 0.82, 0.006, mMetal, sx * 0.0152, -mh * 0.04, 0, 0, magMesh);
      box(0.033, 0.004, len(247, 283), mEdge, 0, -mh / 2 + 0.002, 0, 0, magMesh);
      magRestPos = { x: 0, y: yc(96, 272), z: zc(249, 281) };
    }
  } else if (id === 'stg44') {
    // StG44: 사진 위쪽 총(오른쪽 옆모습, 총구가 오른쪽) 픽셀 좌표를 따라 그림. 1px = K (전장 약 0.95)
    //  사진이 약간 기울어 있어 y 를 x 에 따라 보정(SH). 총열 중심선(보정 y 458) = A
    //  휜 탄창은 아래쪽 총(왼쪽 옆모습) 사진에서 기울기 · 배율을 맞춰 옮겨 옴
    const K = 0.000463, XM = 2392, BY = 458, SH = 0.035;
    const XS = 1 / 0.75; // 총 전체 x 0.75 압축 보정 (옆면 부품 위치 · 실제 두께)
    const Z = (x) => -0.482 + (XM - x) * K;
    const Yy = (x, y) => A - (y + SH * (x - XM) - BY) * K;
    const P = (pts) => pts.map(([x, y]) => [Z(x), Yy(x, y)]);
    const zc = (x0, x1) => Z((x0 + x1) / 2);
    const len = (a, b) => Math.abs(b - a) * K;
    const SYs = A + 0.072; // 조준선 (adsPos.y = -SYs)
    // ---- 재질: 닳은 회색 강철 · 어두운 방아쇠 뭉치/탄창 · 반짝이는 모서리 · 너도밤나무 · 적갈색 베이클라이트 ----
    const wsTex = wornSteelTexture();
    const mSteel = new THREE.MeshStandardMaterial({ map: wsTex, color: 0xd8d4ce, roughness: 0.48, metalness: 0.78 });
    const mDark = new THREE.MeshStandardMaterial({ map: wsTex, color: 0x7a7470, roughness: 0.52, metalness: 0.74 });
    const mEdge = new THREE.MeshStandardMaterial({ color: 0xb0aca6, roughness: 0.3, metalness: 0.9 });
    const mHole = new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.9 });
    const wTex = woodGrainTexture('lightwalnut');
    const mWood = new THREE.MeshStandardMaterial({ map: wTex, color: 0x8494a4, bumpMap: wTex, bumpScale: 0.0003, roughness: 0.55, side: THREE.DoubleSide });
    const mGripRib = new THREE.MeshStandardMaterial({ color: 0x150a08, roughness: 0.6 });
    const mMagRib = new THREE.MeshStandardMaterial({ map: wsTex, color: 0xa8a29c, roughness: 0.42, metalness: 0.8 });
    const mGrip = new THREE.MeshPhysicalMaterial({ color: 0x2e1814, roughness: 0.45, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
    const piece = (pts, thick, bev, mat, parent = group) => add(roundedSideGeo(P(pts), thick, bev), mat, 0, 0, 0, 0, Math.PI / 2, 0, parent);
    const disc = (r, t, mat, x, y, z, seg = 18) => add(new THREE.CylinderGeometry(r, r, t, seg), mat, x, y, z, 0, 0, Math.PI / 2);
    // 옆면 위 부품: 실제 x(half) 에 놓기 (양쪽 = both)
    const sideRib = (x0, x1, y, r, half, mat = mSteel, both = true) => {
      for (const sx of both ? [-1, 1] : [1]) cylZ(r, r, len(x0, x1), mat, sx * half * XS, Yy((x0 + x1) / 2, y), zc(x0, x1), 8);
    };
    const sideSlot = (x0, x1, y, h, half, sides = [-1, 1]) => {
      for (const sx of sides) box(0.0016, h, len(x0, x1), mHole, sx * (half + 0.0002) * XS, Yy((x0 + x1) / 2, y), zc(x0, x1));
    };
    const sidePin = (x, y, r, half, mat = mEdge, sides = [-1, 1]) => {
      for (const sx of sides) disc(r, 0.002, mat, sx * (half + 0.0006) * XS, Yy(x, y), Z(x));
    };
    const ringSide = (outer, hole, thick, mat) => {
      const sh = new THREE.Shape();
      const o = P(outer), h = P(hole);
      sh.moveTo(-o[0][0], o[0][1]);
      for (let i = 1; i < o.length; i++) sh.lineTo(-o[i][0], o[i][1]);
      sh.closePath();
      const hp = new THREE.Path();
      hp.moveTo(-h[0][0], h[0][1]);
      for (let i = 1; i < h.length; i++) hp.lineTo(-h[i][0], h[i][1]);
      hp.closePath();
      sh.holes.push(hp);
      const b = 0.0009;
      const g = new THREE.ExtrudeGeometry(sh, { depth: thick - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.9, bevelSegments: 3, curveSegments: 6 });
      g.translate(0, 0, -(thick - b * 2) / 2);
      return add(g, mat, 0, 0, 0, 0, Math.PI / 2, 0);
    };
    const HR = 0.016, HL = 0.014, HF = 0.017, HG = 0.015, HS = 0.021; // 실제 반폭: 윗몸통 · 방아쇠 뭉치 · 탄창 삽입구 · 앞덮개 · 개머리

    // ---- 총구 나사 너트(가로 홈) · 총열(앞으로 가늘어짐) · 앞 총열 띠 ----
    cylZ(0.0076, 0.0076, len(2345, 2395), mSteel, 0, A, zc(2345, 2395), 22);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      box(0.0012 * XS, 0.0012, len(2350, 2392), mHole, Math.cos(a) * 0.0074 * XS, A + Math.sin(a) * 0.0074, zc(2350, 2392));
    }
    cylZ(0.0042, 0.0042, 0.004, mHole, 0, A, Z(2395) - 0.0005, 14);
    muzzleZ = Z(2395);
    cylZ(0.0062, 0.0068, len(2100, 2345), mSteel, 0, A, zc(2100, 2345), 18);
    cylZ(0.0086, 0.0086, len(1995, 2100), mSteel, 0, A, zc(1995, 2100), 20);
    // ---- 가늠쇠: 총열 고리 + 받침 기둥 + 둥근 덮개(아치) + 가는 기둥 ----
    cylZ(0.0088, 0.0088, len(2288, 2342), mSteel, 0, A, zc(2288, 2342), 20);
    piece([[2292, 446], [2345, 446], [2347, 332], [2296, 332], [2293, 400]], 0.009 * XS, 0.002, mSteel);
    {
      const towerTop = Yy(2320, 332);
      const fsTop = SYs + 0.0012;
      box(0.0036, fsTop - towerTop + 0.002, 0.0035, mSteel, 0, (fsTop + towerTop - 0.002) / 2, Z(2320));
      const ro = 0.0108, ri = 0.0092, cy = SYs - 0.0008, a0 = -0.3, a1 = Math.PI + 0.3;
      const sh = new THREE.Shape();
      sh.absarc(0, cy, ro, a0, a1, false);
      sh.absarc(0, cy, ri, a1, a0, true);
      sh.closePath();
      const hd = len(2294, 2347);
      const g = new THREE.ExtrudeGeometry(sh, { depth: hd, bevelEnabled: false, curveSegments: 20 });
      g.translate(0, 0, -hd / 2);
      add(g, mSteel, 0, 0, zc(2294, 2347)).scale.x = XS;
      const legTop = cy - ro * Math.sin(0.3) + 0.001;
      for (const sx of [-1, 1]) box(0.0016 * XS, legTop - towerTop, hd, mSteel, sx * 0.01 * XS, (legTop + towerTop) / 2, zc(2294, 2347));
    }
    // ---- 가스관 앞끝 · 총열 띠 · 앞 멜빵 고리(왼쪽) · 꽂을대(공 모양 끝) ----
    cylZ(0.0088, 0.0088, len(1990, 2075), mSteel, 0, Yy(2030, 413), zc(1990, 2075), 20);
    cylZ(0.0091, 0.0091, len(1990, 2002), mEdge, 0, Yy(1996, 413), zc(1990, 2002), 20);
    box(0.016, Yy(2035, 418) - Yy(2035, 470), len(1998, 2072), mSteel, 0, (Yy(2035, 418) + Yy(2035, 470)) / 2, zc(1998, 2072));
    {
      const loop = add(new THREE.TorusGeometry(0.0055, 0.0013, 6, 14), mEdge, -0.0095 * XS, Yy(2050, 440), Z(2050), 0, Math.PI / 2, 0);
      loop.scale.set(1, 1.9, 1);
    }
    cylZ(0.0017, 0.0017, len(2075, 2196), mEdge, 0, Yy(2135, 410), zc(2075, 2196), 8);
    add(new THREE.SphereGeometry(0.0034, 12, 10), mEdge, 0, Yy(2200, 410), Z(2200));
    // ---- 앞덮개(가스관 · 총열 덮개): 위 돋은 띠 · 옆 홈 · 통풍 구멍 두 줄 ----
    piece([[1652, 399], [1990, 399], [2000, 405], [2004, 432], [1996, 470], [1992, 528], [1700, 553], [1652, 560]], 0.03 * XS, 0.009, mSteel);
    for (const [x0, x1] of [[1700, 1775], [1830, 1915]]) box(0.018, 0.0022, len(x0, x1), mSteel, 0, Yy((x0 + x1) / 2, 398), zc(x0, x1));
    sideSlot(1660, 1988, 470, 0.0012, HG);
    sideSlot(1745, 1985, 492, 0.0034, HG);
    for (const x of [1810, 1860, 1908, 1957]) sidePin(x, 508, 0.0023, HG, mHole);
    for (const x of [1825, 1872, 1920, 1965]) sidePin(x, 531, 0.0015, HG, mHole);
    // ---- 윗몸통 (뒤 개머리 고정 테 ~ 앞) : 둥근 윗면 · 길게 돋은 보강 줄 ----
    piece([[905, 432], [1000, 423], [1640, 399], [1655, 401], [1655, 558], [1385, 548], [1080, 540], [1045, 585], [1045, 625], [905, 623]], 0.032 * XS, 0.01, mSteel);
    piece([[898, 431], [1002, 422], [1004, 627], [898, 625]], 0.036 * XS, 0.006, mSteel); // 개머리 고정 테
    sideRib(1085, 1320, 457, 0.0019, HR);
    sideRib(1090, 1320, 498, 0.0019, HR);
    for (const x of [1398, 1408]) for (const sx of [-1, 1]) box(0.002, len(478, 524), 0.0024, mSteel, sx * (HR + 0.0004) * XS, Yy(x, 501), Z(x));
    sidePin(1055, 570, 0.0066, HR, mEdge);
    sidePin(1055, 570, 0.0032, HR + 0.0012, mHole);
    // ---- 탄창 삽입구 (앞 아래) · 보강 줄 · 탄창 멈치 단추 ----
    piece([[1385, 520], [1655, 520], [1655, 562], [1640, 580], [1605, 605], [1600, 638], [1540, 648], [1530, 700], [1420, 705], [1393, 700], [1385, 650]], 0.034 * XS, 0.006, mSteel);
    sideRib(1410, 1560, 547, 0.0017, HF);
    sideRib(1560, 1640, 590, 0.0017, HF);
    sidePin(1540, 688, 0.0062, HF, mEdge);
    sidePin(1540, 688, 0.0028, HF + 0.0012, mHole);
    for (const [x, y] of [[1430, 570], [1520, 575], [1600, 552]]) sidePin(x, y, 0.0028, HF);
    // ---- 방아쇠 뭉치 (어두운 강철) : 홈 · 핀 · 오른쪽 조정간 손잡이(톱니) ----
    piece([[1078, 528], [1392, 528], [1394, 650], [1360, 655], [1235, 652], [1210, 622], [1110, 612], [1083, 590]], 0.028 * XS, 0.005, mDark);
    sideSlot(1100, 1185, 545, 0.003, HL);
    sideSlot(1205, 1370, 545, 0.003, HL);
    sideSlot(1140, 1235, 598, 0.003, HL);
    sideSlot(1300, 1372, 626, 0.003, HL);
    for (const [x, y] of [[1130, 572], [1255, 600], [1375, 600], [1110, 630], [1225, 625], [1355, 575], [1290, 575]]) sidePin(x, y, 0.0026, HL);
    for (const sx of [1]) {
      disc(0.0066, 0.004, mEdge, sx * (HL + 0.0016) * XS, Yy(1165, 577), Z(1165), 20);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        box(0.004 * XS, 0.0012, 0.0012, mDark, sx * (HL + 0.0016) * XS, Yy(1165, 577) + Math.sin(a) * 0.0066, Z(1165) + Math.cos(a) * 0.0066);
      }
      disc(0.0058, 0.003, mEdge, sx * (HL + 0.0012) * XS, Yy(1315, 580), Z(1315));
      disc(0.0026, 0.0034, mHole, sx * (HL + 0.0014) * XS, Yy(1315, 580), Z(1315));
    }
    add(softBox(0.003 * XS, 0.004, 0.016), mEdge, -(HL + 0.0012) * XS, Yy(1240, 590), Z(1240)).rotation.x = 0.2; // 왼쪽 안전 레버
    // ---- 방아쇠울 · 방아쇠 ----
    ringSide([[1222, 648], [1222, 700], [1236, 735], [1265, 757], [1320, 761], [1347, 746], [1362, 712], [1366, 652]],
      [[1244, 655], [1244, 700], [1256, 724], [1282, 740], [1322, 741], [1340, 726], [1346, 700], [1347, 656]], 0.011 * XS, mDark);
    piece([[1270, 655], [1287, 655], [1293, 690], [1288, 722], [1279, 730], [1278, 700]], 0.006 * XS, 0.0014, mEdge);
    // ---- 권총손잡이: 적갈색 베이클라이트 + 가로 홈 줄 · 나사 ----
    piece([[1110, 612], [1230, 640], [1222, 670], [1200, 735], [1175, 800], [1150, 870], [1137, 903], [1090, 906], [1042, 898],
      [1030, 868], [1035, 830], [1050, 780], [1075, 700], [1098, 630]], 0.03 * XS, 0.009, mGrip);
    for (let k = 0; k < 17; k++) {
      const t = k / 16;
      const cx = 1158 - t * 66, cy = 662 + t * 222;
      const w = 0.038 - t * 0.008;
      for (const sx of [-1, 1]) box(0.0016, 0.0017, w, mGripRib, sx * (HG + 0.0004) * XS, Yy(cx, cy), Z(cx), -0.27);
    }
    sidePin(1128, 770, 0.0034, HG + 0.0002, mEdge);
    // ---- 오른쪽: 탄피 배출구 덮개 + 경첩 막대(스프링) ----
    box(0.0016, len(455, 512), len(1505, 1650), mSteel, (HR + 0.0006) * XS, Yy(1578, 484), zc(1505, 1650));
    box(0.0028, len(452, 482), len(1598, 1612), mEdge, (HR + 0.0012) * XS, Yy(1605, 467), Z(1605));
    cylZ(0.0019, 0.0019, len(1505, 1690), mEdge, (HR + 0.0008) * XS, Yy(1598, 441), zc(1505, 1690), 8);
    for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(0.0022, 0.0006, 4, 10), mSteel, (HR + 0.0008) * XS, Yy(1600, 441), Z(1560 + i * 7));
    // ---- 왼쪽: 장전 손잡이 홈 + 손잡이 ----
    sideSlot(1080, 1355, 435, 0.0052, HR, [-1]);
    chargingHandle = new THREE.Group();
    add(new THREE.CylinderGeometry(0.0026, 0.0026, 0.012, 10), mEdge, -0.006, 0, 0, 0, 0, Math.PI / 2, chargingHandle);
    add(new THREE.SphereGeometry(0.0052, 14, 10), mEdge, -0.0135, 0, 0, 0, 0, 0, chargingHandle);
    handleRestZ = Z(1362);
    chargingHandle.position.set(-HR * XS, Yy(1362, 448), handleRestZ);
    group.add(chargingHandle);
    // ---- 가늠자: 받침 상자 + 뒤 높은 받침 + 경사 판(뒤 끝 U홈, 홈 바닥 = 조준선) + 톱니 슬라이더 · 고정 손잡이 ----
    {
      const RT = Yy(1530, 401);
      box(0.024, 0.012, len(1450, 1610), mSteel, 0, RT + 0.005, zc(1450, 1610));
      box(0.022, SYs - 0.006 - RT, len(1452, 1505), mSteel, 0, (SYs - 0.006 + RT) / 2, zc(1452, 1505));
      const zR = Z(1458), zF = Z(1605), yR = SYs - 0.0045, yF = RT + 0.0135;
      const leaf = add(softBox(0.017, 0.0025, Math.hypot(zF - zR, yR - yF)), mSteel, 0, (yR + yF) / 2, (zR + zF) / 2);
      leaf.rotation.x = Math.atan2(-(yR - yF), zR - zF);
      const notchY = SYs - 0.0008;
      box(0.02, notchY - (SYs - 0.008), 0.003, mSteel, 0, (notchY + SYs - 0.008) / 2, Z(1458));
      for (const sx of [-1, 1]) box(0.0065, 0.0052, 0.003, mSteel, sx * 0.0074, notchY + 0.0026, Z(1458));
      const sl = Z(1560), sy = yF + (yR - yF) * ((sl - zF) / (zR - zF)) + 0.002;
      box(0.02, 0.004, len(1535, 1585), mSteel, 0, sy, sl);
      for (let i = 0; i < 6; i++) box(0.0205, 0.0008, 0.0008, mHole, 0, sy + 0.0018, Z(1538 + i * 9));
      disc(0.0048, 0.003, mEdge, 0.012 * XS, Yy(1490, 352), Z(1490), 16);
    }
    // ---- 개머리: 너도밤나무 · 홈 파인 강철 뒤판(위 · 아래 날개) · 멜빵 구멍 ----
    {
      const B = [[388, 507], [362, 522], [347, 555], [340, 600], [346, 650], [358, 710], [372, 780], [385, 840], [400, 872], [425, 892]];
      const Bi = B.map(([x, y]) => [x + 24, y]);
      const Bw = B.map(([x, y]) => [x + 22, y]);
      piece(B.concat(Bi.slice().reverse()), 0.042 * XS, 0.0018, mDark);
      piece(Bw.concat([[480, 868], [560, 815], [640, 760], [720, 712], [800, 668], [864, 645], [912, 625], [912, 436], [880, 440], [855, 449],
        [830, 466], [800, 483], [760, 490], [700, 498], [600, 500], [480, 502]]), 0.042 * XS, 0.012, mWood);
      for (let k = 0; k < 17; k++) { // 뒤판 홈 (가로 줄)
        const t = 0.12 + k * 0.047;
        const i = Math.min(B.length - 2, Math.floor(t * (B.length - 1)));
        const f = t * (B.length - 1) - i;
        const bx = B[i][0] + (B[i + 1][0] - B[i][0]) * f - 1.5, by = B[i][1] + (B[i + 1][1] - B[i][1]) * f;
        box(0.04 * XS, 0.0013, 0.003, mDark, 0, Yy(bx, by), Z(bx));
      }
      box(0.016, 0.0024, len(410, 505), mDark, 0, Yy(458, 499), zc(410, 505)); // 위 날개
      const bt = add(softBox(0.016, 0.0024, len(405, 485)), mDark, 0, Yy(445, 888), zc(405, 485));
      bt.rotation.x = 0.5; // 아래 날개
      for (const sx of [-1, 1]) {
        box(0.0016, len(655, 720), len(630, 650), mHole, sx * (HS + 0.0002) * XS, Yy(640, 688), Z(640));
      }
    }
    // ---- 30발 휜 탄창 (아래쪽 사진: 기울기 0.077 보정 · 배율 0.88) + 세로 보강 홈 4줄 · 바닥판 ----
    {
      const th = 0.077, ms = 0.88, ct = Math.cos(th), st = Math.sin(th);
      const ML = (x, y) => {
        const dx = x - 1395, dy = y - 1385;
        const a = dx * ct - dy * st, h = dx * st + dy * ct;
        const xu = 1420 - a * ms, yu = 669 + h * ms; // yu = 기울기 보정된 y
        return [-0.482 + (XM - xu) * K, A - (yu - BY) * K];
      };
      const O = ML(1322, 1385);
      magRestPos = { x: 0, y: O[1], z: O[0] };
      const MP = (pts) => pts.map(([x, y]) => { const q = ML(x, y); return [q[0] - O[0], q[1] - O[1]]; });
      const outline = [[1395, 1300], [1255, 1300], [1250, 1385], [1240, 1450], [1225, 1550], [1205, 1650], [1185, 1750], [1165, 1830], [1150, 1890],
        [1153, 1898], [1300, 1968], [1310, 1955], [1320, 1900], [1340, 1800], [1365, 1700], [1380, 1600], [1390, 1500], [1395, 1385]];
      add(roundedSideGeo(MP(outline), 0.025 * XS, 0.003), mDark, 0, 0, 0, 0, Math.PI / 2, 0, magMesh);
      const xF = (y) => { const f = [[1385, 1250], [1450, 1240], [1550, 1225], [1650, 1205], [1750, 1185], [1830, 1165], [1890, 1150]]; for (let i = 0; i < f.length - 1; i++) if (y <= f[i + 1][0]) return f[i][1] + (f[i + 1][1] - f[i][1]) * (y - f[i][0]) / (f[i + 1][0] - f[i][0]); return 1150; };
      const xR = (y) => { const r = [[1385, 1395], [1500, 1390], [1600, 1380], [1700, 1365], [1800, 1340], [1900, 1320]]; for (let i = 0; i < r.length - 1; i++) if (y <= r[i + 1][0]) return r[i][1] + (r[i + 1][1] - r[i][1]) * (y - r[i][0]) / (r[i + 1][0] - r[i][0]); return 1320; };
      const lv = [1410, 1500, 1600, 1700, 1800, 1850];
      for (const f of [0.2, 0.4, 0.6, 0.8]) {
        for (let i = 0; i < lv.length - 1; i++) {
          const p0 = MP([[xF(lv[i]) + (xR(lv[i]) - xF(lv[i])) * f, lv[i]]])[0];
          const p1 = MP([[xF(lv[i + 1]) + (xR(lv[i + 1]) - xF(lv[i + 1])) * f, lv[i + 1]]])[0];
          const rib = add(softBox(0.0262 * XS, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.0012, 0.0024), mMagRib, 0, (p0[1] + p1[1]) / 2, (p0[0] + p1[0]) / 2, 0, 0, 0, magMesh);
          rib.rotation.x = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
        }
      }
      const fp = MP([[1150, 1893], [1305, 1966]]);
      const fpL = Math.hypot(fp[1][0] - fp[0][0], fp[1][1] - fp[0][1]);
      const fpm = add(softBox(0.0275 * XS, 0.0035, fpL + 0.003), mEdge, 0, (fp[0][1] + fp[1][1]) / 2 - 0.0012, (fp[0][0] + fp[1][0]) / 2, 0, 0, 0, magMesh);
      fpm.rotation.x = -Math.atan2(fp[1][1] - fp[0][1], fp[1][0] - fp[0][0]);
    }
  }
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);
  if (!chargingHandle) {
    chargingHandle = new THREE.Group();
    group.add(chargingHandle);
  }
  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: A };
}

function buildLongGun(id, group, mats) {
  if (id === 'ump45') return buildUMP45(group, mats);
  if (id === 'm4a1') return buildM4A1(group, mats);
  if (id === 'm16') return buildM16A2(group, mats);
  if (id === 'akm') return buildAKM(group, mats);
  if (id === 'rpk') return buildAKM(group, mats, { rpk: true });
  if (id === 'hk416') return buildHK416(group, mats);
  if (id === 'scar') return buildSCARH(group, mats);
  if (id === 'ar15') return buildAR15(group, mats);
  if (id === 'psg1') return buildPSG1(group, mats);
  if (id === 'sks') return buildSKS(group, mats);
  if (id === 'mk14') return buildMK14(group, mats);
  if (id === 'm24') return buildM24(group, mats);
  if (id === 'cheytac') return buildM200(group, mats);
  if (id === 'm82') return buildM82(group, mats);
  if (id === 'mpx') return buildMPX(group, mats);
  if (id === 'mp5') return buildMP5(group, mats);
  if (id === 'vector') return buildVector(group, mats);
  if (id === 'm249') return buildM249(group, mats);
  if (id === 'pkm') return buildPKM(group, mats);
  if (id === 'm240') return buildM240(group, mats);
  if (id === 'm60') return buildM60(group, mats);
  if (id === 'mg3' || id === 'mg42') return buildMG3(group, mats, id === 'mg42');
  if (WW2_GUNS[id]) return buildWW2Gun(id, group, mats);
  if (id === 'benelli') return buildBenelliM4(group, mats);
  if (id === 'vss') return buildVSS(group, mats);
  const cfg = window.UrbanFPS.WEAPON_CATALOG[id];
  const L = LONG_GUN_LOOKS[id] || LONG_GUN_LOOKS.m4a1;
  const cat = window.UrbanFPS.WEAPON_CATEGORIES[cfg.category] || window.UrbanFPS.WEAPON_CATEGORIES.AR;
  const m = (k) => mats[k] || mats.black;
  const recLen = L.recLen;
  const recH = L.recH || 0.082;

  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => {
    const me = new THREE.Mesh(softBox(w, h, d), mat);
    me.position.set(x, y, z);
    me.rotation.x = rx;
    parent.add(me);
    return me;
  };
  const cyl0 = (r, len, mat, x, y, z, parent) => {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    me.rotation.x = Math.PI / 2;
    me.position.set(x, y, z);
    parent.add(me);
    return me;
  };
  const cyl = (r1, r2, len, mat, x, y, z, seg = 12) => {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
    me.rotation.x = Math.PI / 2;
    me.position.set(x, y, z);
    group.add(me);
    return me;
  };
  // 측면(YZ 평면) 윤곽을 X 방향 두께로 돌출 — 곡선 부품용. pts 는 [z, y] 목록
  const sideExtrude = (pts, thick, mat, x, y, z, parent = group, smooth = true) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    const bev = Math.min(0.003, thick * 0.25);
    const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, thick - bev * 2), bevelEnabled: smooth, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    const me = new THREE.Mesh(geo, mat);
    me.rotation.y = Math.PI / 2; // shape x→ -z, shape y→ y, depth → x
    me.position.set(x, y, z);
    parent.add(me);
    return me;
  };
  // 아치형 곡선 탄창 윤곽 생성 (앞쪽으로 휘어짐). len=길이, w=앞뒤 폭, curve=휨 각
  const curvedMagPts = (len, w, curve, steps = 10) => {
    const fr = [];
    const bk = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = curve * t * t;
      const cy = -len * t;
      const cz = -Math.sin(a) * len * 0.5 * t; // 진행할수록 앞(-z 의 shape 기준 +x)으로
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      // shape x = -z 방향 (rotation.y = π/2 이므로 shape +x → world -z)
      fr.push([-cz + (w / 2) * nx, cy + (w / 2) * ny * 0.6]);
      bk.push([-cz - (w / 2) * nx, cy - (w / 2) * ny * 0.6]);
    }
    return fr.concat(bk.reverse());
  };

  // Receiver (upper + lower)
  box(0.056, recH * 0.55, recLen, m(L.rec), 0, recH * 0.2, 0);
  box(0.052, recH * 0.5, recLen * 0.82, m(L.rec), 0, -recH * 0.25, 0.01);
  if (cfg.opticType !== 'ironsight' && cfg.id !== 'vss') {
    box(0.026, 0.012, recLen * 0.9, mats.black, 0, recH * 0.475 + 0.006, 0);
  }

  const front = -recLen / 2;
  const back = recLen / 2;

  // Handguard
  let hgEnd = front;
  if (L.hg !== 'none' && L.hgLen > 0) {
    const hgL = L.hgLen;
    const zc = front - hgL / 2 + 0.01;
    if (L.hg === 'round') cyl(0.031, 0.031, hgL, m(L.hgMat), 0, 0.006, zc, 14);
    else if (L.hg === 'tube') cyl(0.026, 0.026, hgL, m(L.hgMat), 0, 0.01, zc, 12);
    else if (L.hg === 'heat') {
      box(0.06, 0.05, hgL, m(L.hgMat), 0, 0, zc);
      box(0.05, 0.012, hgL * 0.9, mats.steel, 0, 0.032, zc);
    } else if (L.hg === 'sniperStock') box(0.062, 0.07, hgL, m(L.hgMat), 0, -0.014, zc);
    else if (L.hg === 'pump') {
      box(0.05, 0.05, hgL, m(L.hgMat), 0, -0.012, zc);
      for (let i = 0; i < 6; i++) box(0.054, 0.006, 0.012, mats.matte, 0, -0.03, zc - hgL / 2 + 0.02 + i * (hgL - 0.04) / 5);
    } else if (L.hg === 'slim') {
      cyl(0.024, 0.028, hgL, m(L.hgMat), 0, -0.004, zc, 12);
    } else if (L.hg === 'mg3') {
      // 냉각 구멍이 뚫린 총열 재킷
      cyl(0.026, 0.026, hgL, m(L.hgMat), 0, 0.012, zc, 14);
      for (let i = 0; i < 9; i++) {
        const hz = zc - hgL / 2 + 0.03 + i * (hgL - 0.06) / 8;
        box(0.054, 0.012, 0.022, mats.port, 0, 0.012, hz);
        box(0.012, 0.054, 0.022, mats.port, 0, 0.012, hz + 0.02);
      }
    } else if (L.hg === 'm82') {
      box(0.07, 0.07, hgL, m(L.hgMat), 0, 0.006, zc);
      for (let i = 0; i < 5; i++) box(0.072, 0.03, 0.035, mats.black, 0, 0.012, zc - hgL / 2 + 0.05 + i * (hgL - 0.1) / 4);
    } else box(0.054, 0.06, hgL, m(L.hgMat), 0, 0.008, zc);

    if (L.hg === 'quad') {
      box(0.066, 0.012, hgL * 0.9, mats.black, 0, 0.014, zc);
      box(0.012, 0.012, hgL * 0.9, mats.black, 0, -0.026, zc);
    } else if (L.hg === 'mlok') {
      for (let i = 0; i < 3; i++) box(0.058, 0.009, 0.03, mats.black, 0, 0.01, zc - hgL / 2 + (i + 1) * hgL / 4);
    }
    hgEnd = front - hgL + 0.02;
  }

  // Barrel & muzzle device
  let muzzleZ;
  const muzzleY = 0.012;
  const bR = L.barrelR || 0.011;
  if (L.muzzle === 'suppressor') {
    const sLen = 0.42;
    cyl(0.025, 0.025, sLen, mats.black, 0, 0.012, hgEnd - sLen / 2 + 0.04, 14);
    muzzleZ = hgEnd - sLen + 0.02;
  } else {
    const bLen = L.barrel;
    cyl(bR, bR * 1.08, bLen, m(L.barrelMat || 'matte'), 0, 0.012, hgEnd - bLen / 2 + 0.03, 10);
    const tip = hgEnd - bLen + 0.03;
    if (L.fluted) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        box(0.004, 0.004, bLen * 0.7, mats.port, Math.cos(a) * bR, 0.012 + Math.sin(a) * bR, hgEnd - bLen * 0.45);
      }
    }
    if (L.muzzle === 'mg3') {
      cyl(0.022, 0.03, 0.09, mats.black, 0, 0.012, tip - 0.045, 12);
      box(0.012, 0.05, 0.016, mats.black, 0, 0.045, hgEnd + 0.02);
    }
    if (L.muzzle === 'brake') { box(0.028, 0.026, 0.06, mats.black, 0, 0.012, tip - 0.03); muzzleZ = tip - 0.07; }
    else if (L.muzzle === 'bigbrake') { box(0.046, 0.036, 0.11, mats.black, 0, 0.012, tip - 0.055); muzzleZ = tip - 0.12; }
    else if (L.muzzle === 'birdcage') { cyl(0.015, 0.015, 0.05, mats.black, 0, 0.012, tip - 0.025, 8); muzzleZ = tip - 0.06; }
    else if (L.muzzle === 'akbrake') { cyl(0.015, 0.012, 0.045, mats.black, 0, 0.012, tip - 0.022, 8); muzzleZ = tip - 0.055; }
    else if (L.muzzle === 'm82brake') {
      box(0.08, 0.045, 0.13, mats.dark, 0, 0.012, tip - 0.065);
      box(0.084, 0.03, 0.02, mats.black, 0, 0.012, tip - 0.035);
      box(0.084, 0.03, 0.02, mats.black, 0, 0.012, tip - 0.09);
      muzzleZ = tip - 0.14;
    } else if (L.muzzle === 'mp5') {
      cyl(0.013, 0.013, 0.04, mats.black, 0, 0.012, tip - 0.02, 8);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        box(0.006, 0.006, 0.02, mats.black, Math.cos(a) * 0.015, 0.012 + Math.sin(a) * 0.015, tip - 0.01);
      }
      muzzleZ = tip - 0.045;
    }
    else if (L.muzzle === 'mg3') muzzleZ = tip - 0.1;
    else muzzleZ = tip - 0.01;
    if (L.bayonet) box(0.008, 0.018, 0.22, mats.steel, 0, -0.014, tip - 0.06);
  }

  if (L.frontPost) box(0.012, 0.05, 0.016, mats.black, 0, 0.045, hgEnd - 0.02);
  if (L.gasTube) cyl(0.009, 0.009, L.hgLen + 0.06, mats.matte, 0, 0.047, front - L.hgLen / 2, 8);

  // Stock
  const sm = m(L.stockMat);
  switch (L.stock) {
    case 'collapsible':
      cyl(0.012, 0.012, 0.18, mats.black, 0, 0.0, back + 0.09, 8);
      box(0.04, 0.1, 0.07, sm, 0, -0.025, back + 0.17);
      break;
    case 'fixed':
      box(0.044, 0.09, 0.25, sm, 0, -0.02, back + 0.125);
      box(0.046, 0.11, 0.02, mats.black, 0, -0.03, back + 0.255);
      break;
    case 'precision':
      box(0.042, 0.1, 0.2, sm, 0, -0.02, back + 0.1);
      box(0.024, 0.03, 0.12, sm, 0, 0.04, back + 0.1);
      break;
    case 'scar':
      box(0.046, 0.07, 0.2, sm, 0, -0.005, back + 0.1);
      box(0.04, 0.115, 0.045, sm, 0, -0.025, back + 0.2);
      break;
    case 'thumbhole':
      box(0.046, 0.04, 0.26, sm, 0, 0.02, back + 0.13);
      box(0.046, 0.04, 0.2, sm, 0, -0.065, back + 0.14);
      box(0.046, 0.13, 0.05, sm, 0, -0.022, back + 0.255);
      break;
    case 'sniper':
      box(0.05, 0.1, 0.3, sm, 0, -0.028, back + 0.15);
      box(0.05, 0.06, 0.12, sm, 0, -0.075, back + 0.02);
      break;
    case 'skeleton':
      box(0.03, 0.02, 0.3, sm, 0, 0.02, back + 0.15);
      box(0.03, 0.02, 0.26, sm, 0, -0.05, back + 0.13);
      box(0.046, 0.13, 0.04, sm, 0, -0.015, back + 0.3);
      box(0.022, 0.04, 0.08, sm, 0, 0.045, back + 0.2);
      break;
    case 'woodFull':
      box(0.044, 0.08, 0.27, sm, 0, -0.035, back + 0.13, 0.12);
      break;
    case 'skeletonWood':
      box(0.04, 0.03, 0.24, sm, 0, 0.0, back + 0.12);
      box(0.04, 0.03, 0.2, sm, 0, -0.07, back + 0.12);
      box(0.044, 0.11, 0.035, sm, 0, -0.035, back + 0.24);
      break;
    case 'folding':
    default:
      box(0.014, 0.05, 0.22, sm, 0.036, -0.012, back - 0.06);
      box(0.03, 0.06, 0.03, sm, 0.0, -0.02, back + 0.02);
      break;
  }

  if (L.cheek) box(0.03, 0.028, 0.12, sm, 0, 0.052, back + 0.12);

  if (!L.noGrip) {
    const gripMat = L.stockMat === 'woodRed' ? mats.woodRed : L.stockMat === 'wood' ? mats.wood : (L.stockMat === 'tan' || L.stockMat === 'sand') ? sm : mats.black;
    // 인체공학 곡선 권총손잡이: 손가락 홈 + 뒤쪽 비버테일 곡선
    const gp = [
      [0.022, 0.0], [0.03, -0.012], [0.026, -0.03], [0.03, -0.05], [0.026, -0.07], [0.03, -0.09], [0.034, -0.112],
      [0.03, -0.122], [0.0, -0.124], [-0.022, -0.118], [-0.03, -0.1], [-0.033, -0.06], [-0.036, -0.02], [-0.04, -0.004], [-0.03, 0.0]
    ];
    const grip = sideExtrude(gp, 0.034, gripMat, 0, -recH * 0.38, back - 0.075, group);
    grip.rotation.x = 0; // rotation.y 가 π/2 이므로 기울기는 그룹 회전으로
    const gripTilt = new THREE.Group();
    gripTilt.position.set(0, -recH * 0.38, back - 0.075);
    gripTilt.rotation.x = -0.3;
    group.add(gripTilt);
    group.remove(grip);
    grip.position.set(0, 0, 0);
    gripTilt.add(grip);
    // 그립 측면 미끄럼 방지 텍스처 (가는 가로 홈)
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.0355, 0.0022, 0.03), gripMat);
      rib.position.set(0, -0.03 - i * 0.012, 0.003 + i * 0.0006);
      gripTilt.add(rib);
    }
  }

  // Magazine (group so the reload animation can move it)
  const magMesh = new THREE.Group();
  const magMat = L.mag === 'ak' ? mats.bakelite : L.mag === 'scar' ? mats.tan : L.mag === 'box' ? mats.olive : L.mag === 'smg' ? mats.gunmetal : mats.matte;
  let magX = 0;
  switch (L.mag) {
    case 'stanag': {
      // 살짝 휘어진 30발 STANAG + 리브 + 바닥판
      sideExtrude(curvedMagPts(0.17, 0.062, 0.32), 0.028, magMat, 0, 0, 0, magMesh);
      for (let i = 0; i < 3; i++) box(0.031, 0.004, 0.05, magMat, 0, -0.03 - i * 0.03, -0.002 - i * 0.002, 0, magMesh);
      box(0.034, 0.01, 0.07, mats.black, 0, -0.172, -0.026, 0.3, magMesh);
      break;
    }
    case 'stanag20': box(0.03, 0.1, 0.064, magMat, 0, -0.05, 0, 0.05, magMesh); break;
    case 'scar': box(0.032, 0.14, 0.068, magMat, 0, -0.07, 0, 0.12, magMesh); break;
    case 'ak': {
      // 바나나형 AK 탄창: 강한 곡선 + 보강 리브 + 바닥판
      sideExtrude(curvedMagPts(0.21, 0.066, 0.85, 14), 0.031, magMat, 0, 0, 0, magMesh);
      box(0.034, 0.012, 0.074, magMat, 0, -0.006, 0.0, 0, magMesh);
      box(0.035, 0.012, 0.07, mats.black, 0, -0.2, -0.085, 0.85, magMesh);
      for (const sx of [-0.0165, 0.0165]) box(0.003, 0.11, 0.008, magMat, sx, -0.08, -0.012, 0.3, magMesh);
      break;
    }
    case 'short': box(0.034, 0.075, 0.075, magMat, 0, -0.037, 0, 0, magMesh); break;
    case 'floor': box(0.04, 0.02, 0.09, m(L.stockMat), 0, -0.01, 0, 0, magMesh); break;
    case 'fixedBox': box(0.032, 0.05, 0.085, magMat, 0, -0.025, 0, 0, magMesh); break;
    case 'vss': box(0.03, 0.09, 0.06, magMat, 0, -0.045, 0, 0.08, magMesh); break;
    case 'ump': box(0.03, 0.17, 0.046, mats.black, 0, -0.085, 0, 0.03, magMesh); break;
    case 'smg': box(0.028, 0.16, 0.04, magMat, 0, -0.08, 0, 0.1, magMesh); break;
    case 'big':
      box(0.05, 0.1, 0.11, mats.dark, 0, -0.05, 0, 0.05, magMesh);
      box(0.052, 0.012, 0.112, mats.black, 0, -0.1, -0.004, 0.05, magMesh);
      break;
    case 'shell':
      box(0.03, 0.012, 0.06, mats.matte, 0, -0.006, 0, 0, magMesh);
      cyl0(0.009, 0.05, mats.shell, 0, -0.02, 0, magMesh);
      break;
    case 'curved9':
      sideExtrude(curvedMagPts(0.17, 0.036, 0.6, 12), 0.026, mats.matte, 0, 0, 0, magMesh);
      box(0.029, 0.008, 0.042, mats.black, 0, -0.165, -0.05, 0.6, magMesh);
      break;
    case 'box':
      magX = -0.04;
      box(0.1, 0.13, 0.12, magMat, 0, -0.065, 0, 0, magMesh);
      box(0.03, 0.03, 0.05, mats.steel, 0.05, 0.0, 0, 0, magMesh);
      break;
    case 'drum': {
      // 75발 드럼 탄창
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 18), mats.bakelite);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, -0.11, -0.01);
      magMesh.add(drum);
      box(0.03, 0.06, 0.05, mats.bakelite, 0, -0.025, 0, 0.1, magMesh);
      box(0.074, 0.02, 0.02, mats.matte, 0, -0.11, -0.01, 0, magMesh);
      break;
    }
    case 'drumLeft': {
      // MG3 50발 벨트 드럼 (왼쪽 부착)
      magX = -0.07;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 18), mats.olive);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, -0.06, 0);
      magMesh.add(drum);
      for (let i = 0; i < 4; i++) box(0.012, 0.02, 0.008, mats.shellBrass || mats.steel, 0.04 + i * 0.006, -0.0 + i * 0.012, 0, 0, magMesh);
      break;
    }
    case 'pkbox':
      // PKM 100발 탄통 (리시버 아래)
      box(0.07, 0.13, 0.13, mats.olive, 0, -0.08, 0.01, 0, magMesh);
      box(0.074, 0.012, 0.134, mats.dark, 0, -0.02, 0.01, 0, magMesh);
      box(0.02, 0.02, 0.06, mats.steel, 0.04, -0.06, 0.01, 0, magMesh);
      break;
    case 'beltbox':
      // 벨트 탄약 파우치 + 노출된 탄띠
      magX = -0.05;
      box(0.11, 0.12, 0.13, magMat === mats.matte ? mats.olive : magMat, 0, -0.07, 0, 0, magMesh);
      box(0.11, 0.012, 0.14, mats.black, 0, -0.012, 0, 0, magMesh);
      for (let i = 0; i < 5; i++) box(0.008, 0.024, 0.01, mats.shellBrass || mats.steel, 0.06, 0.004, -0.04 + i * 0.02, 0, magMesh);
      break;
    default: box(0.032, 0.14, 0.066, magMat, 0, -0.07, 0, 0.12, magMesh);
  }
  const magRestPos = { x: magX, y: -recH * 0.5, z: front + recLen * 0.3 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);

  // Charging handle / bolt
  const isBolt = !!L.bolt || id === 'akm';
  const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(isBolt ? 0.05 : 0.058, 0.016, 0.032), mats.matte);
  const handleRestZ = isBolt ? back - 0.06 : back - 0.02;
  chargingHandle.position.set(isBolt ? 0.04 : 0, isBolt ? 0.02 : recH * 0.42, handleRestZ);
  group.add(chargingHandle);
  if (L.bolt) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mats.black);
    knob.position.set(0.028, 0, 0);
    chargingHandle.add(knob);
  }

  // Extras: carry handle, feed cover, bipod
  if (L.carryHandle === 'top') {
    box(0.03, 0.028, 0.14, mats.black, 0, recH * 0.5 + 0.03, 0.03);
    box(0.02, 0.03, 0.02, mats.black, 0, recH * 0.5 + 0.012, -0.03);
    box(0.02, 0.03, 0.02, mats.black, 0, recH * 0.5 + 0.012, 0.09);
  } else if (L.carryHandle === 'side') {
    box(0.016, 0.016, 0.12, mats.black, -0.05, recH * 0.45, -0.02);
    box(0.03, 0.012, 0.012, mats.black, -0.036, recH * 0.45, -0.08);
  }
  if (L.feedCover) box(0.064, 0.022, 0.17, mats.black, 0, recH * 0.48, -0.02);
  if (L.tubeMag) {
    cyl(0.012, 0.012, L.barrel * 0.85, mats.black, 0, -0.016, hgEnd - L.barrel * 0.42 + 0.03, 10);
    box(0.016, 0.03, 0.014, mats.black, 0, -0.004, hgEnd - L.barrel * 0.85 + 0.04);
  }
  if (L.hkHood) {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 14), mats.black);
    hood.position.set(0, 0.058, hgEnd - 0.01);
    group.add(hood);
    box(0.006, 0.042, 0.012, mats.black, 0, 0.034, hgEnd - 0.01);
    cyl(0.012, 0.012, 0.04, mats.black, 0, 0.034, front + 0.02, 8); // cocking tube
  }
  if (L.vectorBody) {
    // Kriss Super-V: angled lower housing in front of the trigger
    box(0.05, 0.1, 0.1, m(L.rec), 0, -0.07, front + 0.05, -0.35);
    box(0.052, 0.04, 0.16, mats.matte, 0, recH * 0.38, front - 0.03);
  }
  if (L.forwardAssist) cyl(0.009, 0.009, 0.03, mats.matte, 0.03, recH * 0.25, back - 0.07, 8);

  // ---------- Detail pass (higher fidelity on every long gun) ----------
  // Picatinny rail teeth on the top rail
  if (cfg.opticType !== 'ironsight' && cfg.id !== 'vss') {
    const n = Math.floor(recLen * 0.85 / 0.013);
    for (let i = 0; i < n; i++) box(0.028, 0.004, 0.006, mats.matte, 0, recH * 0.475 + 0.014, -recLen * 0.42 + i * 0.013);
  }
  // Ejection port + dust cover (right side)
  box(0.004, recH * 0.26, recLen * 0.28, mats.port, 0.029, recH * 0.22, -recLen * 0.02);
  box(0.003, recH * 0.08, recLen * 0.3, mats.matte, 0.0305, recH * 0.38, -recLen * 0.02);
  // Receiver pins
  for (const pz of [-recLen * 0.3, recLen * 0.25]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 8), mats.steel);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, -recH * 0.25, pz);
    group.add(pin);
  }
  // Fire selector (left)
  box(0.006, 0.01, 0.02, mats.steel, -0.03, -recH * 0.12, back - 0.09);
  // Trigger guard (둥근 고리 윤곽) & 곡선 방아쇠
  {
    const gy = -recH * 0.5;
    const gz = back - 0.12;
    const outer = [];
    const inner = [];
    const N = 12;
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (i / N);
      // 앞쪽(-z)이 둥글고 뒤로 이어지는 U 자형
      outer.push([0.034 * Math.cos(a) * -1 + 0.0, -0.034 * Math.sin(a) * 0.95]);
      inner.push([0.028 * Math.cos(a) * -1 + 0.0, -0.028 * Math.sin(a) * 0.9]);
    }
    const pts = outer.concat(inner.reverse());
    // shape x → world -z: outer[0] = x -0.034 → world z +0.034 (뒤쪽)
    sideExtrude(pts.map(p => [p[0], p[1]]), 0.011, m(L.rec), 0, gy + 0.002, gz, group, false);
    // 방아쇠: 3 마디로 휘어진 블레이드
    const trig = [[0.004, 0], [0.0045, -0.008], [0.002, -0.016], [-0.003, -0.022], [-0.006, -0.021], [-0.002, -0.015], [-0.0005, -0.008], [-0.001, 0]];
    sideExtrude(trig, 0.006, mats.steel, 0, gy - 0.002, gz + 0.004, group, false);
  }
  // 탄창 멈치 (우측) / 볼트 캐치 (좌측) / 탄창 삽입구 플레어
  {
    const magZ = front + recLen * 0.3;
    const cylX = (r, len, mat, x, y, z) => {
      const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
      me.rotation.z = Math.PI / 2;
      me.position.set(x, y, z);
      group.add(me);
      return me;
    };
    if (!['box', 'drumLeft', 'pkbox', 'beltbox', 'floor', 'shell'].includes(L.mag)) {
      cylX(0.0055, 0.006, mats.matte, 0.029, -recH * 0.32, magZ + 0.045);
      box(0.004, 0.022, 0.012, mats.matte, -0.028, -recH * 0.18, magZ + 0.05);
      box(0.06, 0.008, 0.074, m(L.rec), 0, -recH * 0.5 - 0.002, magZ);
    }
    // 리시버 측면 패널 라인 (상·하부 경계)
    box(0.058, 0.0025, recLen * 0.96, mats.port, 0, recH * 0.0, 0);
    // 브라스 디플렉터 (AR 계열 우측 뒤쪽 돌기)
    if (L.forwardAssist) {
      const defl = [[0, 0], [0.018, 0], [0.026, 0.012], [0.01, 0.018], [0, 0.012]];
      const d = sideExtrude(defl, 0.012, m(L.rec), 0.032, recH * 0.18, back - 0.07, group);
      d.rotation.z = 0;
    }
  }
  // 개머리판 고무 버트패드 + 핸드가드 레일 볼트
  {
    const stockEnd = { collapsible: 0.205, fixed: 0.265, precision: 0.2, scar: 0.222, thumbhole: 0.28, sniper: 0.3, skeleton: 0.32, woodFull: 0.265, skeletonWood: 0.257 }[L.stock];
    if (stockEnd && !L.noButtpad) {
      const padH = { collapsible: 0.1, fixed: 0.11, precision: 0.1, scar: 0.115, thumbhole: 0.13, sniper: 0.1, skeleton: 0.13, woodFull: 0.08, skeletonWood: 0.11 }[L.stock];
      const padY = { collapsible: -0.025, fixed: -0.03, precision: -0.02, scar: -0.025, thumbhole: -0.022, sniper: -0.028, skeleton: -0.015, woodFull: -0.06, skeletonWood: -0.035 }[L.stock];
      box(0.046, padH, 0.014, mats.rubber || mats.black, 0, padY, back + stockEnd + 0.006);
      for (let i = 0; i < 4; i++) box(0.047, 0.0025, 0.0145, mats.port, 0, padY - padH * 0.35 + i * padH * 0.23, back + stockEnd + 0.006);
    }
    if (L.hg !== 'none' && L.hgLen > 0.12 && !['round', 'tube', 'slim', 'mg3', 'pump'].includes(L.hg)) {
      for (let i = 0; i < 3; i++) {
        const sz = front - 0.03 - i * (L.hgLen - 0.06) / 2;
        for (const sx of [-0.029, 0.029]) {
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 8), mats.steel);
          bolt.rotation.z = Math.PI / 2;
          bolt.position.set(sx, 0.01, sz);
          group.add(bolt);
        }
      }
    }
  }
  // Gas block in front of the handguard
  if (L.barrel > 0.1 && L.muzzle !== 'suppressor') box(0.026, 0.03, 0.026, mats.dark, 0, 0.018, hgEnd - 0.012);
  // Sling swivel on the stock
  const swivel = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.002, 6, 10), mats.steel);
  swivel.position.set(0, -0.07, back + 0.16);
  group.add(swivel);
  // Bore (dark muzzle hole)
  const bore = new THREE.Mesh(new THREE.CircleGeometry(L.muzzle === 'suppressor' ? 0.008 : 0.006, 10), mats.port);
  bore.position.set(0, 0.012, muzzleZ + 0.012);
  bore.rotation.y = Math.PI;
  group.add(bore);
  if (L.bipod) {
    box(0.03, 0.02, 0.03, mats.black, 0, -0.03, hgEnd + 0.06);
    box(0.008, 0.008, 0.17, mats.black, -0.016, -0.042, hgEnd + 0.15);
    box(0.008, 0.008, 0.17, mats.black, 0.016, -0.042, hgEnd + 0.15);
  }

  // Optic / sight
  const darkMetal = mats.dark;
  if (cfg.opticType === 'reddot' || cfg.opticType === 'greencircle') {
    addRoundRedDotOptic(group, 0.092, -0.02, cfg.opticType === 'greencircle', darkMetal, mats.glass, mats.matte);
  } else if (cfg.opticType === 'scope' && cfg.id === 'vss') {
    addPSOMesh(group, 0.098, -0.04, darkMetal, mats.matte, mats.black);
  } else if (cfg.opticType === 'scope' && cfg.acog) {
    addAcogMesh(group, recH * 0.475 + 0.012, -0.02, darkMetal, mats.matte, mats.black, mats.glass);
  } else if (cfg.opticType === 'scope') {
    const sLen = (cfg.defaultZoom >= 8) ? 0.29 : 0.22;
    const objR = (cfg.defaultZoom >= 12) ? 0.04 : (cfg.defaultZoom >= 8) ? 0.035 : 0.029;
    addScopeMesh(group, 0.096, -0.03, sLen, darkMetal, mats.matte, objR);
  } else if (cfg.opticType === 'ironsight') {
    if (L.ghostRing) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 6, 14), darkMetal);
      ring.position.set(0, 0.068, back - 0.05);
      group.add(ring);
      box(0.004, 0.02, 0.006, darkMetal, 0, 0.06, Math.max(hgEnd + 0.03, -0.55));
      box(0.003, 0.003, 0.003, new THREE.MeshBasicMaterial({ color: 0xffd700 }), 0, 0.069, Math.max(hgEnd + 0.03, -0.55));
    } else {
      addIronSights(group, 0.068, back - 0.05, Math.max(hgEnd + 0.03, -0.5), darkMetal);
    }
  }

  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY };
}

window.UrbanFPS.DROP_WEAPON_IDS = [
  'scar', 'psg1', 'm24', 'cheytac', 'ump45', 'm16', 'uzi',
  'glock19', 'sks', 'vss', 'akm', 'mpx', 'm249',
  'hk416', 'mk14', 'm82', 'benelli', 'mp5', 'vector', 'deagle', 'm1911', 'rpk'
];

// 기관총: 보급 상자(중화기 보급)에서 주로 획득
window.UrbanFPS.MACHINE_GUN_IDS = ['m249', 'rpk', 'pkm', 'm240', 'm60', 'mg3', 'm134', 'mg42', 'bar'];

window.UrbanFPS.isPistol = function isPistol(id) {
  const c = window.UrbanFPS.WEAPON_CATALOG[id];
  return !!c && c.category === 'PISTOL';
};

// ---------------------------------------------------------------------
// UZI (사진 참고)
//  상자형 프레스 리시버(앞쪽 옆면 가로 홈) · 위 덮개 + 위쪽 장전손잡이 · 보호 귀 달린 가늠쇠/가늠자
//  총열 고정 너트 + 짧은 총열 · 앞 손잡이 · 손잡이 속 탄창(아래로 길게) · 손잡이 안전장치
//  방아쇠울 · 아래로 접힌 금속 개머리판(팔 2개 + 버트)
// ---------------------------------------------------------------------
function buildUZI(group, D, Mt, P) {
  const port = new THREE.MeshBasicMaterial({ color: 0x050607 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = group) => add(softBox(w, h, d), mat, x, y, z, rx, 0, 0, parent);
  const cylZ = (r1, r2, len, mat, x, y, z, seg = 14, parent = group) => add(new THREE.CylinderGeometry(r1, r2, len, seg), mat, x, y, z, Math.PI / 2, 0, 0, parent);
  const axisY = 0.012;

  // 상자형 리시버 + 위 덮개
  box(0.05, 0.058, 0.29, D, 0, 0.01, -0.01);
  box(0.052, 0.012, 0.24, D, 0, 0.042, 0.0);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) box(0.003, 0.004, 0.11, Mt, sx * 0.0255, -0.008 + i * 0.008, -0.095); // 앞쪽 가로 홈
    box(0.002, 0.04, 0.003, port, sx * 0.0253, 0.012, 0.03); // 덮개 경계
  }
  box(0.003, 0.016, 0.05, port, 0.0258, 0.018, 0.04); // 배출구 (오른쪽)
  // 위쪽 장전손잡이 (앞뒤로)
  const chargingHandle = new THREE.Group();
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.014, 12), Mt);
  knob.position.y = 0.007;
  const stem = new THREE.Mesh(softBox(0.008, 0.008, 0.02), D);
  chargingHandle.add(knob, stem);
  const handleRestZ = -0.06;
  chargingHandle.position.set(0, 0.05, handleRestZ);
  group.add(chargingHandle);
  box(0.004, 0.003, 0.12, port, 0, 0.0485, -0.03); // 장전손잡이 홈
  // 가늠쇠 (앞) · 가늠자 (뒤) — 보호 귀
  for (const [z, post] of [[-0.14, true], [0.12, false]]) {
    box(0.03, 0.02, 0.02, D, 0, 0.047, z);
    for (const sx of [-1, 1]) box(0.004, 0.02, 0.016, D, sx * 0.0115, 0.064, z);
    if (post) box(0.003, 0.014, 0.003, Mt, 0, 0.062, z);
    else add(new THREE.TorusGeometry(0.0035, 0.0014, 6, 10), Mt, 0, 0.066, z);
  }
  // 총열 고정 너트 + 짧은 총열
  cylZ(0.02, 0.02, 0.016, D, 0, axisY, -0.162, 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.003, 0.003, 0.016), Mt, Math.cos(a) * 0.0205, axisY + Math.sin(a) * 0.0205, -0.162);
  }
  cylZ(0.0095, 0.0095, 0.09, Mt, 0, axisY, -0.215, 12);
  const muzzleZ = -0.26;
  // 앞 손잡이 (폴리머)
  box(0.054, 0.026, 0.11, P, 0, -0.026, -0.1);
  // 방아쇠울 + 방아쇠
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 16, Math.PI), D);
  tg.rotation.set(0, Math.PI / 2, Math.PI);
  tg.scale.set(1, 0.9, 1.2);
  tg.position.set(0, -0.02, -0.028);
  group.add(tg);
  box(0.005, 0.02, 0.006, Mt, 0, -0.032, -0.024, 0.2);
  // 손잡이 (탄창이 지나감) + 손잡이 안전장치 + 홈
  const gripG = new THREE.Group();
  gripG.position.set(0, -0.02, 0.012);
  gripG.rotation.x = -0.12;
  group.add(gripG);
  const grip = new THREE.Mesh(softBox(0.036, 0.11, 0.05), P);
  grip.position.y = -0.055;
  gripG.add(grip);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.0365, 0.002, 0.04), Mt);
    r.position.set(0, -0.02 - i * 0.014, -0.002);
    gripG.add(r);
  }
  const safety = new THREE.Mesh(softBox(0.02, 0.06, 0.008), Mt);
  safety.position.set(0, -0.05, 0.028);
  gripG.add(safety);
  // 손잡이 속 탄창 (아래로 길게 튀어나옴)
  const magMesh = new THREE.Group();
  box(0.026, 0.2, 0.034, Mt, 0, -0.1, 0, 0, magMesh);
  box(0.03, 0.01, 0.038, D, 0, -0.2, 0, 0, magMesh);
  magMesh.rotation.x = -0.12;
  const magRestPos = { x: 0, y: -0.02, z: 0.012 };
  magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
  group.add(magMesh);
  // 아래로 접힌 금속 개머리판
  box(0.044, 0.03, 0.02, D, 0, 0.0, 0.142); // 접철 힌지
  for (const sx of [-1, 1]) {
    const arm = add(softBox(0.006, 0.012, 0.15), D, sx * 0.021, -0.05, 0.108);
    arm.rotation.x = 1.0;
  }
  box(0.05, 0.012, 0.06, D, 0, -0.112, 0.07); // 버트판 (접혀 아래)
  box(0.052, 0.03, 0.01, D, 0, -0.1, 0.1);
  return { magMesh, magRestPos, chargingHandle, handleRestZ, muzzleZ, muzzleY: axisY };
}

// 고품질 다층 총구 화염 메시
window.UrbanFPS.createEnhancedMuzzleFlash = function createEnhancedMuzzleFlash(x, y, z) {
  const T = window.UrbanFPS.flashTextures ? window.UrbanFPS.flashTextures() : null;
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
  const flashGroup = new THREE.Group();
  flashGroup.position.set(x, y, z);

  const outerMat = new THREE.MeshBasicMaterial({ color: 0xff7a00, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xfffde0, transparent: true, opacity: 0.98, side: THREE.DoubleSide, depthWrite: false });
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });

  // 방사형 플레어 (8방향, 크기 다양)
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const len = 0.09 + (i % 2 === 0 ? 0.04 : 0.0);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.032), i < 4 ? outerMat : rimMat);
    p.rotation.z = angle;
    flashGroup.add(p);
  }

  // 옆 불꽃 (가스 방출)
  const side1 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.028), rimMat);
  side1.rotation.z = Math.PI / 6;
  side1.position.z = 0.01;
  const side2 = side1.clone();
  side2.rotation.z = -Math.PI / 6;
  flashGroup.add(side1, side2);

  // 전방 가스 콘 (더 길고 날카롭게)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 8), coreMat);
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = -0.1;
  flashGroup.add(cone);

  // 2단 코어: 외부 오렌지 + 내부 흰색
  const outerCore = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), outerMat);
  flashGroup.add(outerCore);
  const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), coreMat);
  flashGroup.add(innerCore);

  // 가스 역류 (뒤쪽으로 약간)
  const backBlast = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 6), rimMat);
  backBlast.rotation.x = Math.PI / 2;
  backBlast.position.z = 0.05;
  flashGroup.add(backBlast);

  flashGroup.visible = false;
  return flashGroup;
};

// ---------------------------------------------------------------------
// RMR 형태 리플렉스 도트사이트 (검정)
//  원점 = 렌즈 중심. 앞쪽 보호 후드(어깨가 꺾인 사다리꼴 테두리 + 렌즈창),
//  뒤로 낮아지는 측면 날개, 낮은 받침, 뒤쪽 발광부, 양옆 밝기 버튼, 조절 나사
//  s: 크기 배율 (소총 1, 권총 0.78)
// ---------------------------------------------------------------------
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

// Round tube / circular optic helper
// ---------------------------------------------------------------------
// 홀로그래픽 조준경 (EOTech 552 형태) — 원점 = 렌즈창 중심
//  위: 모서리가 둥근 사각 후드 + 큰 렌즈창, 뒤쪽 두꺼운 테두리
//  아래 뒷면: 조작판 (ON/OFF 버튼 · ▼▲ 밝기 버튼 · 모서리 나사 4개)
//  오른쪽: 조절 구멍 2개 + 나사 · 앞: 길게 뻗은 배터리부 · 바닥: 레일 클램프 + 손나사
// ---------------------------------------------------------------------
function buildHoloSight(darkMetal, matteMetal, bodyColor = 0x1d1f22) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.72, metalness: 0.25 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const rrect = (path, w, h, cy, r) => {
    const x0 = -w / 2, x1 = w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    path.moveTo(x0 + r, y0);
    path.lineTo(x1 - r, y0);
    path.quadraticCurveTo(x1, y0, x1, y0 + r);
    path.lineTo(x1, y1 - r);
    path.quadraticCurveTo(x1, y1, x1 - r, y1);
    path.lineTo(x0 + r, y1);
    path.quadraticCurveTo(x0, y1, x0, y1 - r);
    path.lineTo(x0, y0 + r);
    path.quadraticCurveTo(x0, y0, x0 + r, y0);
  };
  const frame = (w, h, cy, r, hw, hh, hcy, hr, depth, bev) => {
    const sh = new THREE.Shape();
    rrect(sh, w, h, cy, r);
    const hole = new THREE.Path();
    rrect(hole, hw, hh, hcy, hr);
    sh.holes.push(hole);
    return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 5 });
  };
  // 후드 (렌즈창 터널)
  add(frame(0.042, 0.034, 0.002, 0.006, 0.031, 0.024, 0.002, 0.004, 0.044, 0.002), body, 0, 0, -0.024);
  // 뒤쪽 두꺼운 테두리 (사진의 고무 같은 테)
  add(frame(0.046, 0.038, 0.002, 0.008, 0.031, 0.024, 0.002, 0.004, 0.006, 0.0018), body, 0, 0, 0.02);
  // 렌즈창 유리 (아주 옅은 반사)
  const glass = add(new THREE.PlaneGeometry(0.03, 0.023), new THREE.MeshStandardMaterial({ color: 0xc9d4d8, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), 0, 0.002, -0.02);
  glass.renderOrder = 3;
  // 아래 몸체
  add(softBox(0.042, 0.024, 0.05), body, 0, -0.026, -0.002);
  // 뒷면 조작판 + 버튼
  add(softBox(0.04, 0.022, 0.005), body, 0, -0.026, 0.025);
  add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 14), darkMetal, 0, -0.025, 0.028, Math.PI / 2);
  for (const sx of [-1, 1]) {
    add(softBox(0.009, 0.007, 0.003), darkMetal, sx * 0.012, -0.025, 0.0285);
    const tri = add(new THREE.ConeGeometry(0.0022, 0.0035, 3), matteMetal, sx * 0.012, -0.025, 0.0302, Math.PI / 2, 0, sx > 0 ? 0 : Math.PI);
    tri.rotation.set(Math.PI / 2, 0, sx > 0 ? Math.PI : 0);
  }
  for (const [x, y] of [[-0.016, -0.018], [0.016, -0.018], [-0.016, -0.034], [0.016, -0.034]]) {
    add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.002, 8), matteMetal, x, y, 0.0278, Math.PI / 2);
  }
  // 오른쪽 조절 구멍 2개 (어두운 원 + 안쪽 나사) + 작은 나사
  for (const z of [-0.012, 0.007]) {
    add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.002, 16), new THREE.MeshBasicMaterial({ color: 0x060708 }), 0.0212, -0.021, z, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.002, 12), matteMetal, 0.0205, -0.021, z, 0, 0, Math.PI / 2);
  }
  add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.002, 8), matteMetal, 0.0212, -0.034, -0.002, 0, 0, Math.PI / 2);
  // 앞으로 뻗은 배터리부 + 앞 마개
  add(softBox(0.032, 0.02, 0.06), body, 0, -0.028, -0.055);
  add(softBox(0.03, 0.017, 0.004), darkMetal, 0, -0.028, -0.086);
  add(new THREE.CylinderGeometry(0.0026, 0.0026, 0.004, 10), matteMetal, 0.0165, -0.028, -0.07, 0, 0, Math.PI / 2);
  // 레일 클램프 + 왼쪽 손나사
  add(softBox(0.036, 0.007, 0.1), darkMetal, 0, -0.0415, -0.035);
  add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 12), matteMetal, -0.021, -0.041, -0.035, 0, 0, Math.PI / 2);
  // 홀로그램 레티클: 녹색 큰 원 + 가운데 점 (렌즈창 중심)
  const green = new THREE.MeshBasicMaterial({ color: 0x22ff55 });
  add(new THREE.RingGeometry(0.0031, 0.0036, 28), green, 0, 0, 0.004);
  add(new THREE.CircleGeometry(0.0004, 12), green, 0, 0, 0.0045);
  return g;
}

function addRoundRedDotOptic(group, yCenter, zPos, isGreenCircle, darkMetal, glassMat, matteMetal) {
  if (!isGreenCircle) {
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
  // 그린서클 = 홀로그래픽 조준경
  {
    const holo = buildHoloSight(darkMetal, matteMetal || darkMetal);
    holo.position.set(0, yCenter, zPos);
    group.add(holo);
    return;
  }
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.02, 0.065), darkMetal);
  riser.position.set(0, yCenter - 0.032, zPos);
  group.add(riser);

  // Circular cylindrical optic housing (Aimpoint/Trijicon round tube style)
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.068, 18, 1, true),
    darkMetal
  );
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, yCenter, zPos);
  group.add(tube);

  const ringFront = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0035, 8, 20), darkMetal);
  ringFront.position.set(0, yCenter, zPos - 0.034);
  const ringBack = ringFront.clone();
  ringBack.position.z = zPos + 0.034;
  group.add(ringFront, ringBack);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.021, 18), glassMat);
  lens.position.set(0, yCenter, zPos);
  group.add(lens);

  if (isGreenCircle) {
    const greenMat = new THREE.MeshBasicMaterial({ color: 0x22ff55 });
    const circleReticle = new THREE.Mesh(new THREE.RingGeometry(0.0031, 0.0036, 24), greenMat);
    circleReticle.position.set(0, yCenter, zPos + 0.002);
    const centerDot = new THREE.Mesh(new THREE.CircleGeometry(0.0004, 12), greenMat);
    centerDot.position.set(0, yCenter, zPos + 0.0025);
    group.add(circleReticle, centerDot);
  } else {
    // 작지만 화면에서 확실히 보이는 크기 (너무 작으면 픽셀 단위 이하로 사라짐)
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.00052, 12), redMat);
    dot.position.set(0, yCenter, zPos + 0.002);
    group.add(dot);
  }
}

function addIronSights(group, yCenter, zRear, zFront, darkMetal) {
  const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.016, 0.014), darkMetal);
  rearL.position.set(-0.007, yCenter, zRear);
  const rearR = rearL.clone();
  rearR.position.x = 0.007;
  const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0028, 0.018, 0.008), darkMetal);
  frontPost.position.set(0, yCenter - 0.002, zFront);
  const frontHood = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 12, Math.PI), darkMetal);
  frontHood.position.set(0, yCenter - 0.001, zFront);
  group.add(rearL, rearR, frontPost, frontHood);
}

// ---------------------------------------------------------------------
// 4×32 프리즘 조준경 (사진 참고)
//  · 앞: 굵은 원통형 대물 경통 + 위가 튀어나온 차양 + 위 광섬유(빨강) + 아래 받침
//  · 가운데: 뒤로 가늘어지는 원뿔 경통 + 위 고저 터렛(빨간 띠) + 왼쪽 밝기 다이얼(0·1·2·3)
//  · 뒤: 굵은 링 플랜지(양옆 돌기) → 접안 경통 + 위 접이식 보조 가늠자
//  · 아래: 긴 레일 클램프 + 왼쪽 큰 손나사 2개
//  railTop: 레일 윗면 높이, zc: 하우징 중심 위치 (광축 = railTop + 0.042)
// ---------------------------------------------------------------------
let _acogDialTex = null;
function acogDialTexture() {
  if (_acogDialTex) return _acogDialTex;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = '#121314'; x.beginPath(); x.arc(64, 64, 63, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#2a2c2e'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#e9e6dc'; x.font = 'bold 19px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const labs = ['0', '3', '2', '1', '1', '2', '3'];
  labs.forEach((t, i) => {
    const an = Math.PI * (0.62 + i * 0.29);
    x.save(); x.translate(64 + Math.cos(an) * 42, 64 + Math.sin(an) * 42); x.rotate(an + Math.PI / 2); x.fillText(t, 0, 0); x.restore();
  });
  x.strokeStyle = '#e9e6dc'; x.lineWidth = 3;
  x.beginPath(); x.arc(64, 64, 16, Math.PI * 1.1, Math.PI * 2.1); x.stroke();
  x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 20, 64 - 8); x.stroke();
  _acogDialTex = new THREE.CanvasTexture(cv);
  return _acogDialTex;
}

function addAcogMesh(group, railTop, zc, darkMetal, matteMetal, rubber, glassMat) {
  const g = new THREE.Group();
  g.position.set(0, railTop, zc);
  group.add(g);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  // 옆에서 본 윤곽 [z, y] 를 x 방향으로 두께만큼 밀어냄
  const sideExtrude = (prof, thick, mat, bev = 0.004, x0 = 0) => {
    const sh = new THREE.Shape();
    sh.moveTo(-prof[0][0], prof[0][1]);
    for (let i = 1; i < prof.length; i++) sh.lineTo(-prof[i][0], prof[i][1]);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0005, thick - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 3, curveSegments: 4 });
    geo.translate(0, 0, -(thick - bev * 2) / 2);
    return add(geo, mat, x0, 0, 0, 0, Math.PI / 2, 0);
  };
  const tube = (r0, r1, z0, z1, mat, seg = 24) => add(new THREE.CylinderGeometry(r1, r0, z1 - z0, seg), mat, 0, axisY, (z0 + z1) / 2, Math.PI / 2);
  const axisY = 0.042;
  const black = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.55, metalness: 0.35 });
  const blackSoft = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.8, metalness: 0.1 });

  // ---- 아래: 긴 레일 클램프 (아래 레일 물림 + 위 받침) ----
  sideExtrude([[-0.062, 0.0], [0.05, 0.0], [0.05, 0.0105], [-0.062, 0.0105]], 0.03, black, 0.0015);
  sideExtrude([[-0.058, 0.0105], [0.046, 0.0105], [0.04, 0.019], [-0.058, 0.021]], 0.026, black, 0.002);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.002, 0.004, 0.108), matteMetal, sx * 0.0152, 0.004, -0.006); // 물림 턱
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 14), black, 0.017, 0.012, 0.047, 0, 0, Math.PI / 2); // 뒤쪽 오른 나사
  // 왼쪽 큰 손나사 2개 (홈 파인 둥근 머리 + 가운데 육각 구멍)
  for (const nz of [-0.046, 0.024]) {
    add(new THREE.CylinderGeometry(0.0098, 0.0098, 0.007, 20), black, -0.0185, 0.006, nz, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.0072, 0.0098, 0.004, 20), black, -0.0235, 0.006, nz, 0, 0, Math.PI / 2);
    for (let k = 0; k < 6; k++) {
      const an = (k / 6) * Math.PI * 2;
      add(new THREE.BoxGeometry(0.0062, 0.0018, 0.0022), matteMetal, -0.019, 0.006 + Math.cos(an) * 0.0094, nz + Math.sin(an) * 0.0094, an);
    }
    add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.001, 6), rubber, -0.0258, 0.006, nz, 0, 0, Math.PI / 2);
  }

  // ---- 앞 대물 경통 (원통형 · 사진 참고) ----
  //  굵은 원통 → 원뿔로 가늘어짐 · 앞 끝 테두리 + 위쪽이 앞으로 튀어나온 차양
  add(new THREE.CylinderGeometry(0.0262, 0.0262, 0.036, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }), 0, axisY, -0.046, Math.PI / 2); // 앞이 뚫린 굵은 원통
  tube(0.0262, 0.0188, -0.028, 0.012, black, 32);
  add(new THREE.TorusGeometry(0.0252, 0.0022, 8, 32), black, 0, axisY, -0.064);
  // 차양: 위쪽 반원만 앞으로 (위가 더 길게)
  const hood = new THREE.CylinderGeometry(0.0262, 0.0262, 0.012, 32, 1, true, -Math.PI * 0.55, Math.PI * 1.1);
  add(hood, black, 0, axisY, -0.07, Math.PI / 2, 0, 0);
  // 옆면 얕은 홈 (원통 위 길쭉한 패널)
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.0015, 0.006, 0.03), blackSoft, sx * 0.0258, axisY - 0.004, -0.046);
  // 대물렌즈 (안으로 들어간 32mm 렌즈 + 검은 내벽)
  tube(0.0232, 0.0232, -0.064, -0.054, new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.9, metalness: 0, side: THREE.BackSide }), 28);
  add(new THREE.TorusGeometry(0.0178, 0.0014, 6, 26), matteMetal, 0, axisY, -0.054);
  const lensF = add(new THREE.CircleGeometry(0.0172, 26), new THREE.MeshStandardMaterial({ color: 0x3a2a30, roughness: 0.04, metalness: 0.75, transparent: true, opacity: 0.65 }), 0, axisY, -0.0545, 0, Math.PI, 0);
  lensF.renderOrder = 2;
  // 아래: 경통과 마운트를 잇는 받침 (옆에서 보면 비스듬한 판)
  sideExtrude([[-0.056, 0.019], [-0.056, axisY - 0.02], [-0.01, axisY - 0.017], [0.03, 0.021], [0.03, 0.019]], 0.022, black, 0.002);

  // ---- 위 광섬유: 차양 위에서 터렛 쪽으로 비스듬히 내려옴 (빨간 섬유 + 투명 덮개) ----
  {
    const z0 = -0.072, y0 = axisY + 0.0285, z1 = 0.021, y1 = axisY + 0.0195;
    const L = Math.hypot(z1 - z0, y1 - y0);
    const ang = Math.atan2(y0 - y1, z1 - z0);
    const cz = (z0 + z1) / 2, cy = (y0 + y1) / 2;
    const fiberMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xcc1414, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.1 });
    const cover = new THREE.MeshStandardMaterial({ color: 0xe6ecef, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.4 });
    add(new THREE.BoxGeometry(0.0035, 0.0025, L), fiberMat, -0.002, cy + 0.0015, cz, ang);
    add(new THREE.BoxGeometry(0.0025, 0.002, L * 0.96), fiberMat, 0.0035, cy + 0.001, cz, ang);
    add(new THREE.BoxGeometry(0.014, 0.006, L), cover, 0, cy + 0.003, cz, ang);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.003, 0.007, L), black, sx * 0.0085, cy + 0.0015, cz, ang);
  }

  // ---- 가운데 경통 ----
  tube(0.0188, 0.0188, 0.012, 0.046, black);
  // 위 고저 터렛: 빨간 띠 + 굵은 널링 캡
  add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.002, 22), new THREE.MeshStandardMaterial({ color: 0x9a1414, roughness: 0.5, metalness: 0.2 }), 0, axisY + 0.0195, 0.033);
  add(new THREE.CylinderGeometry(0.0105, 0.0108, 0.0125, 22), black, 0, axisY + 0.027, 0.033);
  for (let k = 0; k < 18; k++) {
    const an = (k / 18) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.0016, 0.011, 0.0016), blackSoft, Math.cos(an) * 0.0108, axisY + 0.027, 0.033 + Math.sin(an) * 0.0108, 0, -an, 0);
  }
  add(new THREE.CylinderGeometry(0.0098, 0.0098, 0.001, 22), blackSoft, 0, axisY + 0.0335, 0.033);
  // 왼쪽 밝기 다이얼 (숫자 0~3)
  add(new THREE.CylinderGeometry(0.0118, 0.0118, 0.006, 24), black, -0.0205, axisY, 0.033, 0, 0, Math.PI / 2);
  add(new THREE.CircleGeometry(0.0112, 24), new THREE.MeshStandardMaterial({ map: acogDialTexture(), roughness: 0.6, metalness: 0.2 }), -0.0237, axisY, 0.033, 0, -Math.PI / 2, 0);
  // 오른쪽 편차 터렛 (작은 캡)
  add(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 18), black, 0.021, axisY, 0.033, 0, 0, Math.PI / 2);

  // ---- 굵은 링 플랜지 (양옆 돌기) ----
  tube(0.0215, 0.0245, 0.046, 0.05, black);
  tube(0.0245, 0.0245, 0.05, 0.068, black);
  tube(0.0245, 0.021, 0.068, 0.072, black);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.006, 0.016, 0.014), black, sx * 0.0265, axisY + 0.004, 0.059);
    add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.003, 8), matteMetal, sx * 0.0298, axisY - 0.012, 0.059, 0, 0, Math.PI / 2);
  }
  // ---- 접안 경통 + 끝 고무 ----
  tube(0.0195, 0.0195, 0.072, 0.1, black);
  tube(0.0205, 0.0205, 0.1, 0.106, rubber);
  add(new THREE.TorusGeometry(0.0195, 0.0017, 6, 24), rubber, 0, axisY, 0.106);
  add(new THREE.CircleGeometry(0.0165, 22), glassMat, 0, axisY, 0.103);
  // ---- 위 접이식 보조 가늠자 (세운 상태: 경통 띠 + 뒤로 기운 판) ----
  add(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 24, 1, true), black, 0, axisY, 0.091, Math.PI / 2);
  add(new THREE.BoxGeometry(0.012, 0.006, 0.012), black, 0, axisY + 0.022, 0.091);
  sideExtrude([[0.086, axisY + 0.024], [0.094, axisY + 0.024], [0.098, axisY + 0.038], [0.093, axisY + 0.039]], 0.008, black, 0.0008);
  add(new THREE.BoxGeometry(0.003, 0.006, 0.004), black, 0.005, axisY + 0.03, 0.093);

  if (window.UrbanFPS.weaponEnvMap) g.traverse((o) => { if (o.isMesh && o.material.metalness > 0.3 && !o.material.envMap) { o.material.envMap = window.UrbanFPS.weaponEnvMap; } });
  return g;
}

// ---------------------------------------------------------------------
// PSO-1 형태 조준경 (VSS)
//  앞: 대물렌즈 통 · 가운데: 사각 터렛 블록 + 숫자 고저 다이얼 / 오른쪽 편차 다이얼
//  뒤: 잘록한 목 → 홈이 파인 굵은 접안부 → 나팔형 고무 아이컵
//  왼쪽: 측면 마운트 프레임(창이 뚫린 브래킷) + 조명 스위치 상자 + 황동 배터리통 + 끈 달린 렌즈캡
// ---------------------------------------------------------------------
let _psoDrumTex = null;
function psoDrumTexture() {
  if (_psoDrumTex) return _psoDrumTex;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#16181a';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#e8e4d8';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nums = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  nums.forEach((n, i) => {
    const x = (i + 0.5) * (512 / nums.length);
    ctx.fillText(n, x, 26);
    ctx.fillRect(x - 1, 46, 2, 12);
    ctx.fillRect(x + 512 / nums.length / 2 - 1, 50, 2, 8);
  });
  _psoDrumTex = new THREE.CanvasTexture(cv);
  return _psoDrumTex;
}

function addPSOMesh(group, yCenter, zPos, darkMetal, matteMetal, rubber) {
  const g = new THREE.Group();
  g.position.set(0, yCenter, zPos);
  group.add(g);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const paint = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.7, metalness: 0.35 }); // 망치 도장 느낌의 무광 흑색
  const brass = new THREE.MeshStandardMaterial({ color: 0xb59a5a, roughness: 0.35, metalness: 0.85 });
  const rub = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9, metalness: 0.05 });

  // 본체 회전체: (z, 반지름) — 앞(-z)에서 뒤(+z)로
  const prof = [
    [-0.15, 0], [-0.15, 0.0192], [-0.146, 0.0204], [-0.052, 0.0204], [-0.05, 0.0186], [-0.042, 0.0178],
    [0.03, 0.0178], [0.036, 0.0188], [0.042, 0.0188], [0.046, 0.0158], [0.066, 0.0136],
    [0.09, 0.0158], [0.104, 0.021], [0.11, 0.0232], [0.156, 0.0205], [0.161, 0.0148],
    [0.166, 0.0156], [0.17, 0.0138], [0.175, 0.0148], [0.19, 0.0238], [0.193, 0.0252], [0.193, 0.022], [0.18, 0.0125], [0.178, 0]
  ];
  // Lathe: 축 = 로컬 Y → X축 -90° 회전하면 Y 가 -Z 가 되므로 t = -z, 증가 순서로 정렬
  const pts = prof.map(([z, r]) => new THREE.Vector2(r, -z)).reverse();
  add(new THREE.LatheGeometry(pts, 24), paint, 0, 0, 0, -Math.PI / 2);
  // 대물렌즈 통의 홈 · 눈금선
  for (const z of [-0.142, -0.07]) add(new THREE.TorusGeometry(0.0205, 0.0009, 4, 22), darkMetal, 0, 0, z);
  add(new THREE.BoxGeometry(0.0012, 0.0012, 0.04), brass, -0.006, 0.0205, -0.12);
  add(new THREE.CircleGeometry(0.0185, 20), new THREE.MeshStandardMaterial({ color: 0x2b2416, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.6 }), 0, 0, -0.1505, 0, Math.PI, 0);
  // 접안부 세로 홈 (고무 그립 갈비)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rib = add(new THREE.BoxGeometry(0.0035, 0.003, 0.042), paint, Math.cos(a) * 0.0214, Math.sin(a) * 0.0214, 0.133);
    rib.rotation.z = a;
    rib.rotation.x = 0.06 * Math.sin(a) * 0;
  }
  // 아이컵 안쪽 유리
  add(new THREE.CircleGeometry(0.0118, 18), new THREE.MeshBasicMaterial({ color: 0x0a0d10 }), 0, 0, 0.1785);

  // 터렛 블록 + 고저 다이얼(숫자 띠) + 황동 나사
  add(softBox(0.032, 0.016, 0.054), paint, 0, 0.0185, -0.008);
  for (const [sx, sz] of [[-0.012, -0.03], [0.012, -0.03], [-0.012, 0.014], [0.012, 0.014]]) {
    add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.001, 8), brass, sx, 0.0268, sz);
  }
  const drumMat = [new THREE.MeshStandardMaterial({ map: psoDrumTexture(), roughness: 0.6, metalness: 0.3 }), paint, paint];
  add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.011, 28), drumMat, 0, 0.033, -0.008);
  add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.007, 28), darkMetal, 0, 0.042, -0.008);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.0014, 0.0068, 0.0014), paint, Math.cos(a) * 0.0146, 0.042, -0.008 + Math.sin(a) * 0.0146);
  }
  for (const [sx, sz] of [[-0.006, -0.011], [0.006, -0.005]]) add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.001, 8), brass, sx, 0.0459, sz);
  // 오른쪽 편차 다이얼
  const wd = new THREE.Group();
  wd.position.set(0.024, 0.004, -0.008);
  wd.rotation.z = -Math.PI / 2;
  const wdBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.008, 24), drumMat);
  const wdCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.005, 24), darkMetal);
  wdCap.position.y = 0.0065;
  wd.add(wdBase, wdCap);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.0013, 0.005, 0.0013), paint);
    k.position.set(Math.cos(a) * 0.0126, 0.0065, Math.sin(a) * 0.0126);
    wd.add(k);
  }
  g.add(wd);

  // ---- 왼쪽 측면 마운트 ----
  const mx = -0.034;
  // 조준경을 붙잡는 위쪽 팔
  add(softBox(0.02, 0.012, 0.07), paint, -0.022, -0.012, -0.01);
  // 창이 뚫린 세로 브래킷 (테두리 4개 + 가운데 기둥)
  const bTop = -0.016;
  const bBot = -0.088;
  const bH = bTop - bBot;
  add(softBox(0.008, bH, 0.012), paint, mx, (bTop + bBot) / 2, -0.046);
  add(softBox(0.008, bH, 0.012), paint, mx, (bTop + bBot) / 2, 0.026);
  add(softBox(0.008, 0.012, 0.084), paint, mx, bBot + 0.006, -0.01);
  add(softBox(0.008, 0.01, 0.084), paint, mx, -0.05, -0.01);
  // 도브테일 레일 클램프 + 고정 레버
  add(softBox(0.012, 0.016, 0.07), darkMetal, mx + 0.006, bBot - 0.002, -0.01);
  const lever = add(softBox(0.004, 0.006, 0.05), paint, mx - 0.007, bBot + 0.004, 0.005);
  lever.rotation.x = -0.15;
  add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.006, 10), matteMetal, mx - 0.008, bBot + 0.004, 0.03, 0, 0, Math.PI / 2);
  // 황동 고정 나사들
  for (const [y, z] of [[bBot + 0.01, -0.046], [bBot + 0.022, -0.046], [bBot + 0.01, 0.026], [-0.03, 0.026]]) {
    add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0012, 10), brass, mx - 0.0045, y, z, 0, 0, Math.PI / 2);
  }
  // 조명 스위치 상자 (ВКЛ / ВЫКЛ) + 토글
  add(softBox(0.014, 0.03, 0.026), paint, mx - 0.004, -0.034, -0.06);
  add(softBox(0.004, 0.012, 0.01), darkMetal, mx - 0.012, -0.036, -0.053);
  const wire = add(new THREE.TorusGeometry(0.008, 0.0012, 4, 12, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }), mx + 0.004, -0.024, -0.046, 0, Math.PI / 2, 0);
  wire.scale.set(1, 0.7, 1);
  // 황동 배터리통 (뒤로 향한 원통 + 널링 캡)
  add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.03, 16), paint, mx + 0.002, -0.066, 0.042, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.016, 16), brass, mx + 0.002, -0.066, 0.064, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.0082, 0.0078, 0.012, 18), darkMetal, mx + 0.002, -0.066, 0.078, Math.PI / 2);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.0012, 0.0012, 0.011), paint, mx + 0.002 + Math.cos(a) * 0.0082, -0.066 + Math.sin(a) * 0.0082, 0.078);
  }
  // 끈 달린 고무 렌즈캡 (스위치 상자 앞에 매달림)
  const capG = new THREE.Group();
  capG.position.set(mx - 0.012, -0.06, -0.09);
  capG.rotation.set(0.3, 0.6, 0.2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 20), rub);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.0125, 18), rub);
  disc.position.z = -0.002;
  capG.add(ring, disc);
  g.add(capG);
  const strap = add(new THREE.TorusGeometry(0.02, 0.0012, 4, 14, Math.PI * 0.9), rub, mx - 0.008, -0.045, -0.078, 0, Math.PI / 2, 0.6);
  strap.scale.set(1, 1.3, 1);

  if (window.UrbanFPS.weaponEnvMap) g.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material.metalness > 0.5 && !o.material.envMap) o.material.envMap = window.UrbanFPS.weaponEnvMap; });
  return g;
}

function addScopeMesh(group, yCenter, zPos, length, darkMetal, matteMetal, objRadius = 0.031, noCaps = false) {
  // 일체형 곡선 바디 (LatheGeometry): 접안부 → 파워링 → 튜브 → 대물렌즈 벨
  const L = length;
  const tR = 0.0205;
  const back = L / 2 + 0.065;   // 접안부 끝 (+z 쪽)
  const front = -L / 2 - 0.075; // 대물렌즈 끝 (-z 쪽)
  const prof = [
    [0.0, back + 0.002],
    [0.0225, back + 0.002],
    [0.0262, back - 0.004],
    [0.0268, back - 0.03],      // 접안 고무
    [0.0255, back - 0.045],
    [0.0232, back - 0.052],
    [0.0236, back - 0.06],      // 파워링
    [0.0236, back - 0.074],
    [tR, back - 0.088],
    [tR, front + 0.09],         // 메인 튜브
    [tR + 0.0012, front + 0.083],
    [objRadius * 0.92, front + 0.035], // 벨 곡선
    [objRadius, front + 0.012],
    [objRadius + 0.0015, front + 0.004],
    [objRadius + 0.0015, front],
    [0.0, front]
  ];
  // Lathe 는 y 축 기준 회전 → 프로파일의 두 번째 값을 y 로 쓰고 x 축 회전으로 눕힌다
  const pts = prof.map(p => new THREE.Vector2(p[0], -p[1]));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), darkMetal);
  body.rotation.x = -Math.PI / 2;
  body.position.set(0, yCenter, zPos);
  group.add(body);

  // 파워 링 돌기 (손잡이 핀) & 배율 눈금 띠
  const ring = (r, w, z, mat) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 6, 22), mat);
    m.position.set(0, yCenter, zPos + z);
    group.add(m);
    return m;
  };
  ring(0.0238, 0.0012, back - 0.062, matteMetal);
  ring(0.0238, 0.0012, back - 0.072, matteMetal);
  ring(0.0268, 0.0008, back - 0.012, matteMetal);
  ring(0.0268, 0.0008, back - 0.022, matteMetal);
  const throwLever = new THREE.Mesh(softBox(0.006, 0.014, 0.008), matteMetal);
  throwLever.position.set(0.024, yCenter + 0.008, zPos + back - 0.067);
  group.add(throwLever);
  ring(objRadius + 0.0005, 0.0011, front + 0.008, matteMetal);

  // 스코프 링 2개 + 일체형 마운트 (둥근 모서리)
  const ringZ = [zPos + L * 0.3, zPos - L * 0.28];
  for (const rz of ringZ) {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.0222, 0.0034, 8, 20), darkMetal);
    r1.position.set(0, yCenter, rz);
    group.add(r1);
    const cap = new THREE.Mesh(softBox(0.026, 0.006, 0.014), darkMetal);
    cap.position.set(0, yCenter + 0.024, rz);
    group.add(cap);
    for (const sx of [-0.016, 0.016]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 8), matteMetal);
      screw.position.set(sx, yCenter + 0.028, rz);
      group.add(screw);
    }
    const leg = new THREE.Mesh(softBox(0.02, 0.018, 0.016), darkMetal);
    leg.position.set(0, yCenter - 0.03, rz);
    group.add(leg);
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.006, 8), matteMetal);
    clamp.rotation.z = Math.PI / 2;
    clamp.position.set(0.013, yCenter - 0.034, rz);
    group.add(clamp);
  }
  const mount = new THREE.Mesh(softBox(0.03, 0.01, Math.abs(ringZ[0] - ringZ[1]) + 0.03), darkMetal);
  mount.position.set(0, yCenter - 0.04, (ringZ[0] + ringZ[1]) / 2);
  group.add(mount);

  // 터렛: 하우징 + 널링 캡 + 눈금 띠
  const saddle = new THREE.Mesh(softBox(0.034, 0.03, 0.04), darkMetal);
  saddle.position.set(0, yCenter + 0.004, zPos);
  group.add(saddle);
  const turret = (axis) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0125, 0.012, 16), darkMetal);
    base.position.y = 0.006;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0128, 0.0128, 0.012, 24), matteMetal);
    knob.position.y = 0.018;
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.0128, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.18), matteMetal);
    top.position.y = 0.0118 + 0.012;
    g.add(base, knob, top);
    for (let i = 0; i < 12; i++) { // 널링 홈
      const a = (i / 12) * Math.PI * 2;
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.011, 0.0016), darkMetal);
      k.position.set(Math.cos(a) * 0.0129, 0.018, Math.sin(a) * 0.0129);
      g.add(k);
    }
    if (axis === 'y') g.position.set(0, yCenter + 0.016, zPos);
    else { g.rotation.z = -Math.PI / 2; g.position.set(0.016, yCenter, zPos); }
    group.add(g);
  };
  turret('y');
  turret('x');
  // 좌측 패럴랙스/조명 노브
  const para = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 18), matteMetal);
  para.rotation.z = Math.PI / 2;
  para.position.set(-0.023, yCenter, zPos);
  group.add(para);

  // 플립업 렌즈 캡 (열린 상태)
  if (noCaps) return;
  const capMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8, metalness: 0.05 });
  const fCap = new THREE.Mesh(new THREE.CylinderGeometry(objRadius + 0.003, objRadius + 0.003, 0.004, 20), capMat);
  fCap.position.set(-(objRadius + 0.006), yCenter + objRadius * 0.4, zPos + front - 0.004);
  fCap.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.35);
  group.add(fCap);
  const rCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.004, 20), capMat);
  rCap.position.set(0.03, yCenter + 0.014, zPos + back + 0.006);
  rCap.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.35);
  group.add(rCap);
}

// 조준경 부품 표시: 이 함수들이 그룹에 추가한 객체에 userData.optic = true (두께 압축 제외용)
{
  const markOptic = (fn) => function (group, ...args) {
    const n0 = group.children.length;
    const r = fn.call(this, group, ...args);
    for (let i = n0; i < group.children.length; i++) group.children[i].userData.optic = true;
    return r;
  };
  addRoundRedDotOptic = markOptic(addRoundRedDotOptic);
  addAcogMesh = markOptic(addAcogMesh);
  addPSOMesh = markOptic(addPSOMesh);
  addScopeMesh = markOptic(addScopeMesh);
  const _buildRMR = buildRMR;
  buildRMR = function (...a) { const g = _buildRMR(...a); g.userData.optic = true; return g; };
  const _buildHolo = buildHoloSight;
  buildHoloSight = function (...a) { const g = _buildHolo(...a); g.userData.optic = true; return g; };
}

// 지정사수 소총 길이 배율 (모델 + 카탈로그 총구 위치에 같이 적용)
window.UrbanFPS.DMR_LENGTH_SCALE = { ar15: 1.15, psg1: 1.15, sks: 1.15, vss: 1.15, mk14: 1.15 };

// 조준선(sx, sy)에 닿는 가장 앞쪽의 가는 기둥(= 가늠쇠)을 찾아 그 끝에 형광 초록 점을 붙임
window.UrbanFPS.addFrontSightDot = function addFrontSightDot(group, sx, sy, eyeZ = 0.3) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let best = null;
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.visible) return;
    const m = o.material;
    if (!m || m.transparent || m.isMeshBasicMaterial) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (box.max.y < sy - 0.0045 || box.max.y > sy + 0.006) return;
    if (box.min.x > sx + 0.0025 || box.max.x < sx - 0.0025) return;
    if (box.max.x - box.min.x > 0.016) return;
    if (box.max.y - box.min.y < 0.003) return;
    const cz = (box.min.z + box.max.z) / 2;
    if (cz > -0.12) return; // 눈앞의 가늠자는 제외
    if (!best || cz < best.cz) best = { cz, top: box.max.y, back: box.max.z, front: box.min.z, w: box.max.x - box.min.x };
  });
  if (!best) return null;
  // 가늠쇠 기둥 두께보다 가늘게 (지름 = 기둥 폭의 84%)
  const r = Math.max(0.0008, Math.min(0.0016, best.w * 0.42));
  const dot = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: 0x5dff2a }));
  dot.add(core);
  // 영점: 점의 중심 = 조준선(화면 정중앙, 탄이 나가는 곳)
  //  가늠쇠 기둥 끝이 점 위 끝보다 낮으면 기둥을 살짝 늘려 점이 기둥 끝에 박혀 있게 함
  const topY = sy + r;
  dot.position.set(sx, sy, Math.min(best.back, best.cz + 0.003) + r * 0.3);
  if (best.top < topY - 0.0003) {
    const ext = new THREE.Mesh(new THREE.BoxGeometry(best.w, topY - best.top + 0.0002, 0.003), new THREE.MeshStandardMaterial({ color: 0x1d2127, roughness: 0.5, metalness: 0.7 }));
    ext.position.set(sx, (topY + best.top) / 2, dot.position.z - r * 0.3 - 0.0012);
    group.add(ext);
  }
  dot.userData.sightDot = true;
  group.add(dot);
  return dot;
};

window.UrbanFPS.buildWeaponMesh = function buildWeaponMesh(id) {
  const group = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2127, roughness: 0.38, metalness: 0.82 });
  const matteMetal = new THREE.MeshStandardMaterial({ color: 0x2e343d, roughness: 0.48, metalness: 0.65 });
  const steelGray = new THREE.MeshStandardMaterial({ color: 0x7c848e, roughness: 0.28, metalness: 0.88 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.78, metalness: 0.12 });
  const tanPolymer = new THREE.MeshStandardMaterial({ color: 0x9b8662, roughness: 0.72, metalness: 0.12 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e21, roughness: 0.68 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4c38, roughness: 0.75 });
  // 광학 렌즈: 파란 코팅 느낌을 줄인 거의 투명한 유리 (약간의 호박색 반사)
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false });

  let slideMesh = null;
  let magMesh = null;
  let chargingHandle = null;
  let magRestPos = { x: 0, y: -0.1, z: -0.05 };
  let handleRestZ = 0.12;
  let muzzleZ = -0.7;
  let muzzleY = 0.012;
  let spinner = null;

  if (id === 'm2flame') {
    const ft = buildFlamethrower(group);
    muzzleY = ft.muzzleY;
    muzzleZ = ft.muzzleZ;
  } else if (id === 'luger') {
    const lg = buildLuger(group);
    slideMesh = lg.slideMesh;
    magMesh = lg.magMesh;
    magRestPos = lg.magRestPos;
    muzzleY = lg.muzzleY;
    muzzleZ = lg.muzzleZ;
  } else if (id === 'm1911') {
    const cm = buildM1911(group);
    slideMesh = cm.slideMesh;
    magMesh = cm.magMesh;
    magRestPos = cm.magRestPos;
    muzzleY = cm.muzzleY;
    muzzleZ = cm.muzzleZ;
  } else if (id === 'deagle') {
    const de = buildDeagle(group);
    slideMesh = de.slideMesh;
    magMesh = de.magMesh;
    magRestPos = de.magRestPos;
    muzzleY = de.muzzleY;
    muzzleZ = de.muzzleZ;
  } else if (id === 'glock19') {
    const gl = buildGlock19(group, { darkMetal, matteMetal, glassMat });
    slideMesh = gl.slideMesh;
    magMesh = gl.magMesh;
    magRestPos = gl.magRestPos;
    muzzleY = gl.muzzleY;
    muzzleZ = gl.muzzleZ;
  } else if (id === 'p320') {
    const sg = buildP320(group, { glassMat });
    slideMesh = sg.slideMesh;
    magMesh = sg.magMesh;
    magRestPos = sg.magRestPos;
    muzzleY = sg.muzzleY;
    muzzleZ = sg.muzzleZ;
  } else if (window.UrbanFPS.isPistol(id)) {
    const P = {
      p320: { frame: tanPolymer, slide: darkMetal, len: 0.21, h: 0.034, w: 0.035, optic: 'rds', sightY: 0.064 },
      glock19: { frame: polymer, slide: darkMetal, len: 0.2, h: 0.034, w: 0.034, optic: 'rds', sightY: 0.064 },
      m1911: { frame: steelGray, slide: steelGray, len: 0.22, h: 0.03, w: 0.03, optic: 'iron', sightY: 0.052, grips: woodMat, hammer: true },
      luger: { frame: darkMetal, slide: darkMetal, len: 0.2, h: 0.026, w: 0.028, optic: 'iron', sightY: 0.052, grips: new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.6 }), hammer: true },
      deagle: {
        frame: new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.22, metalness: 0.95 }),
        slide: new THREE.MeshStandardMaterial({ color: 0xc9ced5, roughness: 0.18, metalness: 0.95 }),
        len: 0.27, h: 0.042, w: 0.04, optic: 'rds', sightY: 0.074, grips: polymer, hammer: true, rib: true
      }
    }[id] || { frame: polymer, slide: darkMetal, len: 0.2, h: 0.034, w: 0.034, optic: 'rds', sightY: 0.064 };
    const add = (geo, mat, x, y, z, rx = 0, parent = group) => {
      const me = new THREE.Mesh(geo, mat);
      me.position.set(x, y, z);
      me.rotation.x = rx;
      parent.add(me);
      return me;
    };
    const B = (w, h, d) => softBox(w, h, d);
    const slideFront = -0.025 - P.len / 2;

    // Frame, dust cover rail, grip (with side panels), beavertail, trigger guard & trigger
    add(B(P.w * 1.02, 0.026, P.len * 0.88), P.frame, 0, 0, -0.02);
    add(B(P.w * 0.8, 0.01, 0.05), P.frame, 0, -0.016, slideFront + 0.06);
    add(B(P.w * 0.97, 0.108, 0.052), P.frame, 0, -0.062, 0.047, -0.26);
    if (P.grips) {
      add(B(P.w * 1.12, 0.07, 0.04), P.grips, 0, -0.06, 0.047, -0.26);
    } else {
      for (let i = 0; i < 4; i++) add(B(P.w * 1.04, 0.004, 0.046), polymer, 0, -0.03 - i * 0.018, 0.04 + i * 0.005, -0.26);
    }
    add(B(P.w * 0.9, 0.01, 0.03), P.frame, 0, 0.0, 0.08, 0.35);
    {
      // 둥근 방아쇠울 (반 토러스) + 곡선 방아쇠
      const tg = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0042, 8, 18, Math.PI), P.frame);
      tg.rotation.set(0, Math.PI / 2, Math.PI);
      tg.scale.set(1, 1.0, 1.05);
      tg.position.set(0, -0.013, -0.012);
      group.add(tg);
      const trig = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0028, 6, 10, Math.PI * 0.55), steelGray);
      trig.rotation.set(0, Math.PI / 2, -Math.PI * 0.3);
      trig.position.set(0, -0.022, 0.004);
      group.add(trig);
      // 프레임 앞쪽 레일 홈 + 측면 텍스처
      for (let i = 0; i < 2; i++) add(B(P.w * 0.84, 0.003, 0.006), polymer, 0, -0.021, slideFront + 0.045 + i * 0.014);
      // 테이크다운 레버 & 슬라이드 정지 레버
      add(B(0.003, 0.006, 0.012), steelGray, -P.w / 2 - 0.002, 0.004, -0.02);
      add(B(0.003, 0.004, 0.026), steelGray, -P.w / 2 - 0.002, 0.008, 0.005);
    }
    add(B(0.006, 0.01, 0.014), steelGray, -P.w / 2 - 0.002, -0.004, 0.02); // slide stop / mag release

    // Magazine with base plate
    magMesh = new THREE.Group();
    add(B(P.w * 0.8, 0.095, 0.04), darkMetal, 0, 0, 0, 0, magMesh);
    add(B(P.w * 0.95, 0.01, 0.046), polymer, 0, -0.05, 0.002, 0, magMesh);
    magRestPos = { x: 0, y: -0.068, z: 0.048 };
    magMesh.position.set(magRestPos.x, magRestPos.y, magRestPos.z);
    magMesh.rotation.x = -0.26;
    group.add(magMesh);

    // Slide: body, serrations, ejection port, sights, optic
    slideMesh = new THREE.Group();
    const sy = 0.012 + P.h / 2;
    add(B(P.w, P.h, P.len), P.slide, 0, sy, -0.025, 0, slideMesh);
    if (P.rib) add(B(P.w * 0.55, 0.008, P.len * 0.9), P.slide, 0, sy + P.h / 2 + 0.004, -0.03, 0, slideMesh);
    for (let i = 0; i < 6; i++) {
      add(B(P.w + 0.002, P.h * 0.75, 0.0025), polymer, 0, sy, -0.025 + P.len / 2 - 0.012 - i * 0.0065, 0, slideMesh);
    }
    add(B(0.003, P.h * 0.45, 0.04), new THREE.MeshBasicMaterial({ color: 0x050607 }), P.w / 2 + 0.0005, sy + P.h * 0.12, -0.015, 0, slideMesh);
    if (P.optic === 'rds') {
      // 슬라이드에 직접 얹은 RMR (슬라이드와 함께 움직임)
      const rmr = buildRMR(0.78, darkMetal, matteMetal, glassMat);
      rmr.position.set(0, P.sightY, 0.034);
      slideMesh.add(rmr);
      const slideTop = 0.012 + P.h + (P.rib ? 0.008 : 0);
      const plateH = Math.max(0.002, P.sightY - 0.018 * 0.78 - slideTop);
      add(B(0.024, plateH, 0.034), darkMetal, 0, slideTop + plateH / 2, 0.034, 0, slideMesh);
      add(B(0.004, 0.006, 0.006), darkMetal, 0, 0.012 + P.h + 0.003, slideFront + 0.012, 0, slideMesh);
    } else {
      // Iron sights with tritium dots
      const top = 0.012 + P.h;
      add(B(0.004, P.sightY - top + 0.002, 0.006), darkMetal, 0, (P.sightY + top) / 2 - 0.002, slideFront + 0.012, 0, slideMesh);
      add(B(0.0025, 0.0025, 0.002), new THREE.MeshBasicMaterial({ color: 0x86efac }), 0, P.sightY - 0.002, slideFront + 0.0085, 0, slideMesh);
      add(B(0.006, P.sightY - top + 0.002, 0.008), darkMetal, -0.006, (P.sightY + top) / 2 - 0.002, 0.065, 0, slideMesh);
      add(B(0.006, P.sightY - top + 0.002, 0.008), darkMetal, 0.006, (P.sightY + top) / 2 - 0.002, 0.065, 0, slideMesh);
    }
    group.add(slideMesh);
    if (P.hammer) add(B(0.01, 0.018, 0.012), darkMetal, 0, 0.022, 0.085, -0.4);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.03, 10), matteMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, sy, slideFront - 0.005);
    group.add(barrel);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 10), new THREE.MeshBasicMaterial({ color: 0x050607 }));
    bore.position.set(0, sy, slideFront - 0.021);
    bore.rotation.y = Math.PI;
    group.add(bore);
    muzzleY = sy;
    muzzleZ = slideFront - 0.03;
  } else if (id === 'uzi') {
    const u = buildUZI(group, darkMetal, matteMetal, polymer);
    magMesh = u.magMesh;
    magRestPos = u.magRestPos;
    chargingHandle = u.chargingHandle;
    handleRestZ = u.handleRestZ;
    muzzleY = u.muzzleY;
    muzzleZ = u.muzzleZ;
  } else if (id === 'm134') {
    const mg = buildMinigun(group, {
      dark: darkMetal, matte: matteMetal, steel: steelGray, black: polymer, olive: oliveMat
    });
    spinner = mg.spinner;
    muzzleZ = mg.muzzleZ;
    muzzleY = mg.muzzleY;
  } else {
    // Rifles / SMGs / Snipers / LMGs — each with a unique silhouette & colors
    const lgMats = {
      shellBrass: new THREE.MeshStandardMaterial({ color: 0xb08d3c, roughness: 0.35, metalness: 0.9 }),
      black: polymer, matte: matteMetal, steel: steelGray, dark: darkMetal, tan: tanPolymer, olive: oliveMat,
      wood: woodMat, glass: glassMat,
      gray: new THREE.MeshStandardMaterial({ color: 0x5b636e, roughness: 0.42, metalness: 0.7 }),
      sand: new THREE.MeshStandardMaterial({ color: 0xa8936a, roughness: 0.7, metalness: 0.1 }),
      woodRed: new THREE.MeshStandardMaterial({ color: 0x7a3a1c, roughness: 0.65 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.66 }),
      gunmetal: new THREE.MeshStandardMaterial({ color: 0x3d4654, roughness: 0.45, metalness: 0.6 }),
      bakelite: new THREE.MeshStandardMaterial({ color: 0x8a4a1f, roughness: 0.55, metalness: 0.1 }),
      port: new THREE.MeshBasicMaterial({ color: 0x050607 }),
      shell: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5, metalness: 0.2 })
    };
    const lg = buildLongGun(id, group, lgMats);
    magMesh = lg.magMesh;
    magRestPos = lg.magRestPos;
    chargingHandle = lg.chargingHandle;
    handleRestZ = lg.handleRestZ;
    muzzleZ = lg.muzzleZ;
    muzzleY = lg.muzzleY;
  }

  // 모든 총 두께(x) 3/4 · 지정사수(DMR) 총은 길이(z) 늘림
  //  부품을 body 그룹으로 옮겨 비율 조절 (탄창/장전손잡이 위치는 body 기준이라 그대로 유효)
  {
    const lenScale = window.UrbanFPS.DMR_LENGTH_SCALE[id] || 1;
    const body = new THREE.Group();
    while (group.children.length) body.add(group.children[0]);
    body.scale.set(0.75, 1, lenScale);
    group.add(body);
    muzzleZ *= lenScale;
    // 둥근 부품(총열 · 총구 · 링 · 드럼 등)과 조준경(레드닷 · 홀로 · 스코프)은 원래 굵기 유지:
    //  body 의 x 축 압축을 그 부품의 '월드 x 를 향한 로컬 축' 스케일로 되돌림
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

  // 환경 반사 맵으로 금속/폴리머 질감 향상
  const env = window.UrbanFPS.weaponEnvMap;
  if (env) {
    group.traverse((o) => {
      if (o.isMesh && o.material && o.material.isMeshStandardMaterial && !o.material.envMap) {
        o.material.envMap = env;
        o.material.envMapIntensity = o.material.metalness > 0.5 ? 1.0 : 0.55;
        o.material.needsUpdate = true;
      }
    });
  }

  // 기계식 조준기 총: 가늠쇠 기둥 끝에 형광 초록 점 (트리튬/광섬유 느낌)
  const cfgW = window.UrbanFPS.WEAPON_CATALOG && window.UrbanFPS.WEAPON_CATALOG[id];
  let sightDot = null;
  if (cfgW && cfgW.opticType === 'ironsight' && cfgW.adsPos) sightDot = window.UrbanFPS.addFrontSightDot(group, -cfgW.adsPos.x, -cfgW.adsPos.y, -cfgW.adsPos.z);

  const muzzleFlash = window.UrbanFPS.createEnhancedMuzzleFlash(0, muzzleY, muzzleZ);
  group.add(muzzleFlash);

  return { group, slideMesh, magMesh, magRestPos, chargingHandle, handleRestZ, muzzleFlash, spinner, muzzleY, muzzleZ, sightDot };
};

window.UrbanFPS.createSVDMesh = function createSVDMesh() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.4, metalness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x734423, roughness: 0.7 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.082, 0.36), steelMat);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.3), woodMat);
  stock.position.set(0, -0.015, 0.31);
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.056, 0.28), woodMat);
  handguard.position.set(0, 0.008, -0.31);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.62, 8), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.012, -0.58);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.07), steelMat);
  mag.position.set(0, -0.085, -0.04);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 10), steelMat);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.082, -0.02);
  g.add(receiver, stock, handguard, barrel, mag, scope);
  return g;
};

// RPG-7D 대전차 로켓 발사기 (적 RPG 사수용)
window.UrbanFPS.createRPGMesh = function createRPGMesh() {
  const g = new THREE.Group();
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0x3a4030, roughness: 0.7, metalness: 0.4 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e21, roughness: 0.7 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.45, metalness: 0.75 });
  const warheadMat = new THREE.MeshStandardMaterial({ color: 0x55603f, roughness: 0.6, metalness: 0.3 });

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 12), tubeMat);
  tube.rotation.x = Math.PI / 2;
  const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 12), woodMat);
  heatShield.rotation.x = Math.PI / 2;
  heatShield.position.z = 0.02;
  const venturi = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.14, 12, 1, true), steelMat);
  venturi.rotation.x = Math.PI / 2;
  venturi.position.z = 0.53;
  const grip1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.035), woodMat);
  grip1.position.set(0, -0.075, -0.05);
  const grip2 = grip1.clone();
  grip2.position.z = 0.1;
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.08), steelMat);
  sight.position.set(-0.045, 0.04, -0.08);

  const warhead = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), warheadMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = -0.55;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 12), warheadMat);
  body.rotation.x = Math.PI / 2;
  body.position.z = -0.68;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 12), warheadMat);
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = -0.82;
  warhead.add(neck, body, cone);

  g.add(tube, heatShield, venturi, grip1, grip2, sight, warhead);
  g.userData.warhead = warhead;
  return g;
};

// 비행 중인 RPG 로켓
window.UrbanFPS.createRocketMesh = function createRocketMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x55603f, roughness: 0.6, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.3, 10), mat);
  body.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 10), mat);
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = -0.23;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.45, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: 0.9 })
  );
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 0.38;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4c2 }));
  core.position.z = 0.18;
  g.add(body, cone, flame, core);
  const light = new THREE.PointLight(0xff9a3a, 2.2, 10, 1.6);
  light.position.z = 0.3;
  g.add(light);
  return g;
};

window.UrbanFPS.createAKMMesh = function createAKMMesh() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.45, metalness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e21, roughness: 0.72 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.8 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.34), steelMat);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.095, 0.26), woodMat);
  stock.position.set(0, -0.015, 0.28);
  stock.rotation.x = 0.08;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.045), gripMat);
  grip.position.set(0, -0.085, 0.11);
  grip.rotation.x = -0.32;
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.062, 0.24), woodMat);
  handguard.position.set(0, 0.006, -0.28);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.01, -0.44);
  const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.12, 0.068), steelMat);
  magTop.position.set(0, -0.09, -0.06);
  magTop.rotation.x = 0.18;
  const magBottom = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.12, 0.064), steelMat);
  magBottom.position.set(0, -0.19, -0.095);
  magBottom.rotation.x = 0.42;
  g.add(receiver, stock, grip, handguard, barrel, magTop, magBottom);
  return g;
};

window.UrbanFPS.createM2BrowningMesh = function createM2BrowningMesh() {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.4, metalness: 0.82 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4c38, roughness: 0.75 });

  // Tripod legs
  const legGeo = new THREE.CylinderGeometry(0.025, 0.02, 1.35, 8);
  const leg1 = new THREE.Mesh(legGeo, darkMetal);
  leg1.position.set(0, 0.55, -0.35);
  leg1.rotation.x = -0.45;
  const leg2 = new THREE.Mesh(legGeo, darkMetal);
  leg2.position.set(-0.35, 0.55, 0.28);
  leg2.rotation.x = 0.42;
  leg2.rotation.z = -0.35;
  const leg3 = new THREE.Mesh(legGeo, darkMetal);
  leg3.position.set(0.35, 0.55, 0.28);
  leg3.rotation.x = 0.42;
  leg3.rotation.z = 0.35;
  g.add(leg1, leg2, leg3);

  // Turret gun head group (rotates with player aim)
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0);
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.62), darkMetal);
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.36, 12), darkMetal);
  shroud.rotation.x = Math.PI / 2;
  shroud.position.set(0, 0.02, -0.46);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.88, 12), darkMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -0.78);
  const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.24), oliveMat);
  ammoBox.position.set(-0.16, -0.02, -0.05);
  const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), darkMetal);
  gripL.position.set(-0.05, 0, 0.34);
  const gripR = gripL.clone();
  gripR.position.x = 0.05;
  const flash = window.UrbanFPS.createEnhancedMuzzleFlash(0, 0.02, -1.25);

  head.add(receiver, shroud, barrel, ammoBox, gripL, gripR, flash);
  g.add(head);
  return { group: g, head, flash };
};


window.UrbanFPS.createWeaponEnvMap = function createWeaponEnvMap(renderer) {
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
};
})();
