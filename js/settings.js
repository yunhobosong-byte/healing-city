// =====================================================================
// 설정: 그래픽 품질(자동 · 낮음 · 보통 · 높음 · 최고) · FPS 표시 · 소리 크기 · 마우스 감도
//  - 자동: 처음에 컴퓨터 성능을 짐작해 고르고, 게임 중 계속 끊기면 한 단계씩 낮춤
//  - 값은 localStorage('haru-settings')에 저장
// =====================================================================
(function (HC) {
  'use strict';
  const KEY = 'haru-settings';
  const DEF = { gfx: 'auto', fps: false, master: 0.8, sfx: 1, amb: 1, music: 0.8, sens: 1, fov: 62 };
  const LV = ['low', 'mid', 'high', 'ultra'];
  const NAME = { low: '낮음', mid: '보통', high: '높음', ultra: '최고' };
  // 단계별 설정
  const Q = {
    low:   { pr: 0.75, prMax: 1,   shadows: false, shadowSize: 1024, shadowRange: 50,  far: 900,  fog: 0.65, lamps: 0,  traffic: 150, crowd: 80,  aniso: 1 },
    mid:   { pr: 1,    prMax: 1,   shadows: true,  shadowSize: 1024, shadowRange: 60,  far: 1500, fog: 0.85, lamps: 3,  traffic: 200, crowd: 110, aniso: 4 },
    high:  { pr: 1,    prMax: 1.5, shadows: true,  shadowSize: 2048, shadowRange: 75,  far: 2400, fog: 1,    lamps: 6,  traffic: 260, crowd: 140, aniso: 8 },
    ultra: { pr: 1,    prMax: 2,   shadows: true,  shadowSize: 4096, shadowRange: 100, far: 3000, fog: 1.2,  lamps: 10, traffic: 320, crowd: 180, aniso: 16 },
  };

  const S = HC.settings = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 깨진 값은 무시 */ }
  HC.Q = Q.high; // 현재 단계 값 (actors.js 등이 거리 기준으로 읽음)
  S.level = 'high';
  S.names = NAME;

  S.save = function () { const o = {}; for (const k in DEF) o[k] = S[k]; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* 저장 공간 없음 */ } };

  // 컴퓨터 성능 짐작: CPU 로 그리는 중이면 낮음, 내장 그래픽이면 보통, 넉넉하면 높음
  S.detect = function (renderer) {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      S.gpuName = name;
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(name)) return 'low';
      if (/intel|uhd|iris|mali|adreno|powervr|apple gpu/i.test(name) && !/arc/i.test(name)) return 'mid';
      if (/rtx|radeon rx [6-9]|rx 7|apple m[2-9]/i.test(name)) return 'high';
    } catch (e) { /* 정보 없음 */ }
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    if (cores >= 8 && mem >= 8) return 'high';
    return cores >= 4 ? 'mid' : 'low';
  };

  // 단계 적용
  S.apply = function (g, level) {
    level = level || S.level;
    const q = Q[level] || Q.high;
    const prevShadows = HC.Q && HC.Q.shadows, prevSize = HC.Q && HC.Q.shadowSize;
    S.level = level; HC.Q = q;
    const r = g.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, q.prMax) * q.pr);
    g.resize();
    // 그림자
    const sun = g.sky && g.sky.sun;
    r.shadowMap.enabled = q.shadows;
    if (sun) {
      sun.castShadow = q.shadows;
      if (sun.shadow.mapSize.x !== q.shadowSize) { sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      const sc = sun.shadow.camera; sc.left = -q.shadowRange; sc.right = q.shadowRange; sc.top = q.shadowRange; sc.bottom = -q.shadowRange; sc.updateProjectionMatrix();
    }
    if (prevShadows !== q.shadows || prevSize !== q.shadowSize) {
      // 그림자 켜고 끌 때는 재질을 다시 만들어야 함
      const scenes = [g.scene]; if (g.interior) scenes.push(g.interior.scene);
      for (const sc of scenes) sc.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
    }
    // 보이는 거리
    g.camera.far = q.far; g.camera.fov = S.fov || 62; g.camera.updateProjectionMatrix();
    if (g.sky) g.sky.fogMul = q.fog;
    // 가로등 실제 조명 개수
    if (g.lampLights) {
      while (g.lampLights.length > q.lamps) { const l = g.lampLights.pop(); l.parent && l.parent.remove(l); }
      while (g.lampLights.length < q.lamps) { const l = new THREE.PointLight(0xffd8a0, 0, 22, 1.6); g.scene.add(l); g.lampLights.push(l); }
    }
    HC.maxAniso = Math.min(q.aniso, r.capabilities.getMaxAnisotropy ? r.capabilities.getMaxAnisotropy() : 4);
    const now = HC.$('set-gfx-now'); if (now) now.textContent = S.gfx === 'auto' ? `(지금: ${NAME[level]})` : '';
    S._fps = { t: 0, n: 0, wait: 5, slow: 0 };
  };

  // 시작할 때
  S.init = function (g) {
    S.level = S.gfx === 'auto' ? S.detect(g.renderer) : S.gfx;
    S.apply(g, S.level);
    S.applySound();
    S.showFps(S.fps);
  };
  S.setGfx = function (g, v) {
    S.gfx = v; S.save();
    S.apply(g, v === 'auto' ? S.detect(g.renderer) : v);
  };

  // FPS 재기 · 자동 모드에서 4초 연속 40 FPS 아래면 한 단계 낮춤 (다시 올리지 않아 오락가락 X)
  S.track = function (g, dt) {
    const a = S._fps || (S._fps = { t: 0, n: 0, wait: 5, slow: 0 });
    if (dt <= 0 || dt > 1) return;
    a.t += dt; a.n++;
    if (a.t < 1) return;
    const fps = a.n / a.t; a.t = 0; a.n = 0; S.curFps = fps;
    const m = HC.$('fps-meter');
    if (m && S.fps) m.textContent = `${Math.round(fps)} FPS · ${NAME[S.level]}${S.gfx === 'auto' ? ' (자동)' : ''}`;
    if (g.state !== 'play' || S.gfx !== 'auto') { a.slow = 0; return; }
    if (a.wait > 0) { a.wait--; return; } // 시작 · 장소 이동 직후 끊김은 무시
    a.slow = fps < 40 ? a.slow + 1 : 0;
    const i = LV.indexOf(S.level);
    if (a.slow >= 4 && i > 0) {
      S.apply(g, LV[i - 1]);
      g.ui.toast(`⚙️ 끊김이 감지되어 화질을 '${NAME[S.level]}'(으)로 낮췄어요 (ESC → 설정)`, 5);
    }
  };
  S.pauseTracking = function (sec) { if (S._fps) S._fps.wait = Math.max(S._fps.wait, sec || 3); };
  S.showFps = function (on) { const m = HC.$('fps-meter'); if (m) m.classList.toggle('hidden', !on); };

  S.applySound = function () { if (HC.sound && HC.sound.setVolumes) HC.sound.setVolumes(S.master, S.sfx, S.amb, S.music); };

  // ---- 설정 창 ----
  S.open = function (g) {
    const ui = g.ui, el = HC.el;
    ui.open({
      id: 'settings', title: '⚙️ 설정', wide: true,
      render: (b) => {
        const sec = (t) => b.appendChild(el('h3', 'set-h', t));
        const row = (label, input, extra) => { const r = el('label', 'set-row'); r.appendChild(el('span', '', label)); if (extra) r.firstChild.appendChild(extra); r.appendChild(input); b.appendChild(r); return r; };
        const slider = (key, min, max, step, fmt, on) => {
          const wrap = el('div', 'set-slider'); const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = S[key];
          const v = el('b', '', fmt(S[key])); i.oninput = () => { S[key] = +i.value; v.textContent = fmt(S[key]); on && on(); }; i.onchange = () => S.save();
          wrap.append(i, v); return wrap;
        };
        const pct = (x) => Math.round(x * 100) + '%';

        sec('🖥️ 화질');
        const sel = el('select', 'set-select');
        [['auto', '자동 (컴퓨터에 맞춰 알아서 · 끊기면 낮춤)'], ['low', '낮음 (가장 부드러움 · 그림자 없음)'], ['mid', '보통'], ['high', '높음 (선명한 그림자)'], ['ultra', '최고 (가장 예쁨 · 좋은 그래픽카드)']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; if (S.gfx === v) o.selected = true; sel.appendChild(o); });
        sel.onchange = () => { S.setGfx(g, sel.value); ui.toast(`🖥️ 화질: ${sel.value === 'auto' ? '자동 → ' : ''}${NAME[S.level]}`); };
        const now = el('small', 'dim', S.gfx === 'auto' ? ` (지금: ${NAME[S.level]})` : ''); now.id = 'set-gfx-now';
        row('그래픽 품질', sel, now);
        const fps = el('input'); fps.type = 'checkbox'; fps.checked = !!S.fps; fps.onchange = () => { S.fps = fps.checked; S.save(); S.showFps(S.fps); };
        row('FPS(초당 프레임) 표시', fps);
        row('시야각', slider('fov', 50, 90, 1, (x) => x + '°', () => { g.camera.fov = S.fov; g.camera.updateProjectionMatrix(); }));
        if (S.gpuName) b.appendChild(el('p', 'hint', `그래픽 장치: ${S.gpuName.replace(/^ANGLE \(|\)$/g, '').slice(0, 80)}`));

        sec('🔊 소리');
        row('전체 볼륨', slider('master', 0, 1, 0.05, pct, S.applySound));
        row('효과음 (발소리 · 문 · 돈 · 차)', slider('sfx', 0, 1, 0.05, pct, S.applySound));
        row('환경음 (도시 · 새 · 비 · 물 · 엔진)', slider('amb', 0, 1, 0.05, pct, S.applySound));
        row('가게 배경음악', slider('music', 0, 1, 0.05, pct, S.applySound));
        const mute = el('input'); mute.type = 'checkbox'; mute.checked = !!(HC.sound && HC.sound.muted); mute.onchange = () => { if (HC.sound && HC.sound.muted !== mute.checked) HC.sound.toggle(); };
        row('소리 모두 끄기', mute);

        sec('🖱️ 조작');
        row('마우스 감도', slider('sens', 0.3, 2.5, 0.05, (x) => x.toFixed(2) + '배'));

        const reset = el('button', 'btn small', '기본값으로');
        reset.onclick = () => { Object.assign(S, DEF); S.save(); S.setGfx(g, 'auto'); S.applySound(); S.showFps(false); g.camera.fov = DEF.fov; g.camera.updateProjectionMatrix(); ui.open && b.parentNode && ui.stack.find((p) => p.id === 'settings').refresh(); };
        b.appendChild(reset);
      }
    });
  };
})(window.HC);
