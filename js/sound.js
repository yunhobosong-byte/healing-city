// =====================================================================
// 소리 (WebAudio 합성 — 파일 없이 코드로 만듦)
//  · 효과음: HC.sound.play(id)
//  · 발소리: HC.sound.walk(거리, 바닥, 달리기, 땅에 닿음)  바닥 = pave|asphalt|grass|wood|tile|snow|water|metal
//  · 계속 나는 소리(엔진 · 바람 · 도시 소음 · 새 · 풀벌레 · 비 · 물결 · 가게 음악): HC.sound.update(dt, game)
// =====================================================================
(function (HC) {
  'use strict';
  const S = HC.sound = { muted: localStorage.getItem('haru-mute') === '1', ctx: null, vol: 0.8 };
  let C = null, master = null, sfx = null, amb = null, mus = null, noiseBuf = null;
  const VOL = { master: 0.8, sfx: 1, amb: 1, music: 0.8 };

  function ctx() {
    if (!C) {
      try { C = S.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
      master = C.createGain(); master.gain.value = S.muted ? 0 : VOL.master; master.connect(C.destination);
      sfx = C.createGain(); sfx.gain.value = VOL.sfx; sfx.connect(master);
      amb = C.createGain(); amb.gain.value = 0.9 * VOL.amb; amb.connect(master);
      mus = C.createGain(); mus.gain.value = VOL.music; mus.connect(master);
      noiseBuf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (C.state === 'suspended') C.resume();
    return C;
  }
  const now = () => C.currentTime;
  // 다른 모듈(사이렌·총성 등)용: 오디오 컨텍스트와 효과음 버스, 노이즈 버퍼
  S.bus = () => { const c = ctx(); return c ? { ctx: c, sfx, amb, master, noise: noiseBuf } : null; };

  // ---- 기본 재료 ----
  function tone(f, t0, dur, type, vol, f2, out) {
    const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = now() + t0;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.1, t + Math.min(0.012, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  // 걸러낸 소음 한 번 (발소리 · 충돌 · 물 튀김 등)
  function burst(t0, dur, vol, ftype, freq, q, attack, out, freq2) {
    const c = ctx(); if (!c) return;
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = ftype || 'lowpass'; f.Q.value = q || 0.7;
    const t = now() + t0;
    f.frequency.setValueAtTime(freq || 1000, t); if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  // ---- 발소리 ----
  S.step = function (surface, run) {
    if (S.muted || !ctx()) return;
    const v = run ? 1.35 : 1, j = 0.85 + Math.random() * 0.3;
    switch (surface) {
      case 'grass': burst(0, 0.13, 0.05 * v, 'bandpass', 2600 * j, 0.8, 0.01); burst(0.02, 0.09, 0.03 * v, 'highpass', 5000, 0.5, 0.01); break;
      case 'snow': burst(0, 0.2, 0.07 * v, 'bandpass', 1500 * j, 1.2, 0.03, null, 700); burst(0.05, 0.12, 0.04 * v, 'highpass', 3500, 0.7, 0.02); break;
      case 'wood': burst(0, 0.09, 0.09 * v, 'bandpass', 420 * j, 2.5, 0.003); tone(160 * j, 0, 0.07, 'sine', 0.05 * v); break;
      case 'tile': burst(0, 0.06, 0.08 * v, 'bandpass', 1900 * j, 2.2, 0.002); tone(900 * j, 0, 0.03, 'triangle', 0.015 * v); break;
      case 'metal': burst(0, 0.12, 0.07 * v, 'bandpass', 1200 * j, 6, 0.002); tone(310 * j, 0, 0.18, 'triangle', 0.03 * v); break;
      case 'water': burst(0, 0.25, 0.09 * v, 'bandpass', 900 * j, 0.9, 0.02, null, 400); burst(0.05, 0.2, 0.05 * v, 'highpass', 3000, 0.6, 0.03); break;
      case 'asphalt': burst(0, 0.07, 0.07 * v, 'bandpass', 1100 * j, 1.4, 0.002); burst(0, 0.05, 0.03 * v, 'highpass', 4200, 0.7, 0.002); break;
      default: burst(0, 0.075, 0.08 * v, 'bandpass', 1400 * j, 1.6, 0.002); burst(0, 0.05, 0.025 * v, 'lowpass', 300, 0.7, 0.002); // 보도블록
    }
  };

  // ---- 효과음 ----
  const last = {};
  S.play = function (id) {
    if (S.muted || !ctx()) return;
    const tnow = performance.now(), gap = { coin: 90, cash: 150, click: 40, toast: 120, notify: 400, crash: 600 }[id] || 30;
    if (last[id] && tnow - last[id] < gap) return; last[id] = tnow;
    switch (id) {
      case 'coin': tone(988, 0, 0.08, 'square', 0.04); tone(1319, 0.07, 0.25, 'square', 0.04); break;
      case 'cash': burst(0, 0.05, 0.08, 'bandpass', 3000, 3); tone(2093, 0.04, 0.35, 'triangle', 0.05); tone(2637, 0.07, 0.35, 'triangle', 0.04); break; // 계산대 "띵"
      case 'click': tone(660, 0, 0.045, 'triangle', 0.04); break;
      case 'open': tone(520, 0, 0.06, 'triangle', 0.04); tone(780, 0.05, 0.08, 'triangle', 0.035); break;
      case 'close': tone(620, 0, 0.05, 'triangle', 0.035); tone(420, 0.04, 0.07, 'triangle', 0.03); break;
      case 'toast': tone(880, 0, 0.09, 'sine', 0.035); break;
      case 'notify': tone(1175, 0, 0.12, 'sine', 0.06); tone(1568, 0.12, 0.2, 'sine', 0.06); break; // 휴대폰 알림
      case 'door': burst(0, 0.35, 0.05, 'lowpass', 900, 0.7, 0.05, null, 300); tone(140, 0.28, 0.12, 'square', 0.03); burst(0.28, 0.06, 0.07, 'bandpass', 1800, 3); break;
      case 'bell': tone(1760, 0, 0.6, 'sine', 0.05); tone(2217, 0.02, 0.6, 'sine', 0.035); break; // 가게 문 종
      case 'crash': burst(0, 0.5, 0.35, 'lowpass', 2500, 0.8, 0.003, null, 200); burst(0, 0.25, 0.2, 'highpass', 3000, 0.7, 0.002); tone(80, 0, 0.35, 'sine', 0.25, 40); for (let i = 0; i < 5; i++) tone(2000 + Math.random() * 3000, 0.05 + i * 0.04, 0.12, 'square', 0.02); break;
      case 'dig': burst(0, 0.22, 0.14, 'bandpass', 1400, 1.5, 0.01); burst(0.1, 0.25, 0.12, 'lowpass', 450, 0.9, 0.01); tone(70, 0.05, 0.12, 'sine', 0.06, 50); break;
      case 'missile': burst(0, 0.9, 0.12, 'highpass', 900, 0.6, 0.02, null, 3000); tone(300, 0, 0.5, 'sawtooth', 0.025, 120); break; // 미사일 발사
      case 'cannon': burst(0, 0.09, 0.16, 'lowpass', 1800, 0.9, 0.002); tone(70, 0, 0.08, 'square', 0.05, 40); break; // 전투기 기관포
      case 'bump': burst(0, 0.15, 0.12, 'lowpass', 700, 0.8, 0.003); tone(90, 0, 0.12, 'sine', 0.1, 60); break;
      case 'horn': tone(392, 0, 0.45, 'sawtooth', 0.06); tone(494, 0, 0.45, 'sawtooth', 0.05); break;
      case 'carDoor': burst(0, 0.1, 0.12, 'lowpass', 600, 1, 0.002); tone(110, 0, 0.1, 'sine', 0.08, 70); break;
      case 'engineStart': tone(60, 0, 0.5, 'sawtooth', 0.05, 110); burst(0, 0.5, 0.05, 'lowpass', 400, 1, 0.05); break;
      case 'airbrake': burst(0, 0.7, 0.1, 'highpass', 2500, 0.6, 0.02, null, 5000); break; // 버스 "치익"
      case 'busDoor': burst(0, 0.4, 0.06, 'bandpass', 1200, 1.5, 0.05); tone(880, 0.35, 0.15, 'sine', 0.04); tone(660, 0.5, 0.2, 'sine', 0.04); break;
      case 'subway': tone(659, 0, 0.25, 'sine', 0.05); tone(784, 0.25, 0.25, 'sine', 0.05); tone(988, 0.5, 0.4, 'sine', 0.05); burst(0.2, 1.2, 0.06, 'lowpass', 500, 1, 0.3); break;
      case 'splash': burst(0, 0.45, 0.14, 'bandpass', 1400, 0.8, 0.005, null, 500); burst(0.05, 0.35, 0.06, 'highpass', 4000, 0.6, 0.01); break;
      case 'cast': burst(0, 0.3, 0.05, 'bandpass', 3000, 2, 0.01, null, 1200); setTimeout(() => S.play('splash'), 450); break;
      case 'bite': tone(1400, 0, 0.06, 'square', 0.05); tone(1400, 0.1, 0.06, 'square', 0.05); burst(0, 0.15, 0.08, 'bandpass', 1500, 1); break;
      case 'reel': burst(0, 0.04, 0.05, 'bandpass', 4200, 5, 0.002); break;
      case 'catch': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.06)); break;
      case 'success': [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.055)); break;
      case 'fail': tone(392, 0, 0.18, 'triangle', 0.05); tone(311, 0.16, 0.3, 'triangle', 0.05); break;
      case 'eat': for (let i = 0; i < 3; i++) burst(i * 0.16, 0.08, 0.06, 'bandpass', 2200 + Math.random() * 800, 1.5, 0.003); break; // 아삭아삭
      case 'drink': for (let i = 0; i < 3; i++) { tone(300 + i * 30, i * 0.22, 0.12, 'sine', 0.06, 180); burst(i * 0.22, 0.1, 0.03, 'lowpass', 600, 2, 0.01); } break; // 꿀꺽꿀꺽
      case 'sleep': [784, 659, 523, 392].forEach((f, i) => tone(f, i * 0.35, 0.6, 'sine', 0.05)); break;
      case 'wake': [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.3, 'sine', 0.05)); break;
      case 'levelup': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.07, 0.3, 'square', 0.035)); break;
      case 'lottoWin': for (let i = 0; i < 10; i++) tone(800 + i * 120, i * 0.06, 0.18, 'square', 0.04); break;
      case 'slot': for (let i = 0; i < 12; i++) tone(500 + (i % 3) * 120, i * 0.06, 0.04, 'square', 0.025); break;
      case 'chip': burst(0, 0.05, 0.08, 'bandpass', 3500, 4, 0.002); burst(0.05, 0.04, 0.05, 'bandpass', 3800, 4, 0.002); break;
      case 'card': burst(0, 0.08, 0.06, 'highpass', 3000, 0.7, 0.004); break;
      case 'roulette': for (let i = 0; i < 18; i++) burst(i * (0.05 + i * 0.008), 0.03, 0.05, 'bandpass', 3200, 6, 0.002); break;
      case 'cable': tone(70, 0, 0.6, 'sawtooth', 0.04, 55); burst(0, 0.2, 0.08, 'lowpass', 500, 1, 0.003); break; // 케이블카 덜컹
      case 'chain': burst(0, 0.03, 0.06, 'bandpass', 1800, 8, 0.001); break; // 롤러코스터 체인 딸깍
      case 'plane': burst(0, 3.5, 0.12, 'lowpass', 300, 0.8, 1.2, null, 1200); tone(200, 0, 3.5, 'sawtooth', 0.02, 420); break;
      case 'shower': burst(0, 2.5, 0.08, 'highpass', 2500, 0.5, 0.3); break;
      case 'cook': burst(0, 2.0, 0.06, 'highpass', 3500, 0.5, 0.2); for (let i = 0; i < 10; i++) burst(Math.random() * 1.8, 0.03, 0.05, 'bandpass', 5000, 4, 0.001); break; // 지글지글
      case 'jump': burst(0, 0.08, 0.04, 'lowpass', 900, 1, 0.005); break;
      case 'land': burst(0, 0.12, 0.1, 'lowpass', 500, 1, 0.003); break;
      case 'bark': burst(0, 0.12, 0.12, 'bandpass', 700, 3, 0.005); tone(420, 0, 0.12, 'sawtooth', 0.05, 260); break;
      case 'meow': tone(600, 0, 0.45, 'triangle', 0.05, 900); tone(900, 0.25, 0.25, 'triangle', 0.04, 500); break;
      case 'typing': for (let i = 0; i < 6; i++) burst(i * 0.07 + Math.random() * 0.02, 0.03, 0.05, 'bandpass', 2500 + Math.random() * 1500, 4, 0.001); break;
      default:
        if (/^note/.test(id)) tone([523, 587, 659, 784, 880][+id.slice(4)] || 523, 0, 0.3, 'triangle', 0.08);
    }
  };

  // ---- 계속 나는 소리 ----
  let loops = null;
  function makeLoops() {
    const c = ctx(); if (!c) return null;
    const noiseLoop = (type, freq, q) => {
      const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
      const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(amb); s.start();
      return { s, f, g };
    };
    // 엔진: 톱니파 + 사각파 + 저역 필터
    const eg = c.createGain(); eg.gain.value = 0; const ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 400; ef.Q.value = 2;
    const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 40;
    const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 20;
    const g2 = c.createGain(); g2.gain.value = 0.35;
    o1.connect(ef); o2.connect(g2); g2.connect(ef); ef.connect(eg); eg.connect(amb); o1.start(); o2.start();
    return {
      engine: { g: eg, f: ef, o1, o2 },
      road: noiseLoop('lowpass', 300),          // 타이어 · 노면
      wind: noiseLoop('bandpass', 700, 0.6),    // 바람 (높은 곳 · 빠를 때 · 놀이기구)
      city: noiseLoop('lowpass', 220),          // 도시 소음 (주변 차들)
      rain: noiseLoop('highpass', 2200),        // 빗소리
      water: noiseLoop('bandpass', 500, 0.5),   // 강 · 바다 · 호수 물결
      room: noiseLoop('lowpass', 160),          // 실내 공조 소음
      skid: noiseLoop('bandpass', 1900, 5),     // 드리프트 타이어 끽 소리
    };
  }
  const set = (g, v, k) => { g.gain.setTargetAtTime(v, C.currentTime, k || 0.25); };
  let birdT = 2, cricketT = 1, chainT = 0, musicT = 0, musicN = 0, stepAcc = 0, lastGround = true, wasVehicle = false, wasInside = null;
  const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319];

  S.quiet = function () { if (loops) for (const k in loops) set(loops[k].g, 0, 0.05); }; // 일시정지: 계속 나던 소리 끄기
  S.update = function (dt, g) {
    if (!C || S.muted) return; // 첫 클릭 · 키 입력 전에는 소리 없음 (브라우저 정책)
    if (!loops) loops = makeLoops(); if (!loops) return;
    const L = loops, play = g.state === 'play', inside = !!g.interior, W = g.world, clock = g.clock;
    const hour = clock.minute / 60, season = clock.season, weather = g.sky && g.sky.weather;
    const veh = play && g.vehicle, view = play && g.viewing;
    // --- 엔진 ---
    if (veh && veh.kind !== 'boat') {
      const sp = Math.abs(veh.speed || 0), vmax = (veh.car && veh.car.vmax) || 30, r = Math.min(1, sp / vmax);
      const rpm = 0.25 + r * 0.45 + ((r * 4) % 1) * 0.3; // 기어 변속 느낌
      L.engine.o1.frequency.setTargetAtTime(35 + rpm * 110, C.currentTime, 0.08);
      L.engine.o2.frequency.setTargetAtTime((35 + rpm * 110) / 2, C.currentTime, 0.08);
      L.engine.f.frequency.setTargetAtTime(250 + rpm * 900, C.currentTime, 0.1);
      const ev = veh.car && (veh.car.ev || veh.car.fuelType === 'electric');
      set(L.engine.g, ev ? 0.012 + r * 0.02 : 0.05 + r * 0.05, 0.1);
      set(L.road.g, Math.min(0.12, sp * 0.004), 0.15); L.road.f.frequency.setTargetAtTime(200 + sp * 20, C.currentTime, 0.2);
      const sl = Math.abs(veh.slip || 0); set(L.skid.g, sl > 0.12 && sp > 3 ? Math.min(0.16, sl * 0.25) : 0, 0.05);
      L.skid.f.frequency.setTargetAtTime(1700 + Math.sin(C.currentTime * 23) * 250 + sp * 8, C.currentTime, 0.03);
    } else if (veh && veh.kind === 'boat') {
      const sp = Math.abs(veh.speed || 0);
      L.engine.o1.frequency.setTargetAtTime(28 + sp * 6, C.currentTime, 0.1); L.engine.o2.frequency.setTargetAtTime(14 + sp * 3, C.currentTime, 0.1);
      L.engine.f.frequency.setTargetAtTime(300 + sp * 50, C.currentTime, 0.1);
      set(L.engine.g, 0.04 + sp * 0.006, 0.1); set(L.road.g, 0, 0.3);
    } else { set(L.engine.g, 0, 0.15); set(L.road.g, 0, 0.2); }
    if (!veh || veh.kind === 'boat') set(L.skid.g, 0, 0.05);
    if (play && !!veh !== wasVehicle) { wasVehicle = !!veh; S.play(veh ? 'engineStart' : 'carDoor'); }
    // 문 드나들 때
    if (play && wasInside !== null && inside !== wasInside) { S.play('door'); if (inside && g.interior && !g.interior.isHome) setTimeout(() => S.play('bell'), 250); }
    wasInside = play ? inside : null;

    // --- 놀이기구 · 높은 곳 · 빠를 때: 바람 ---
    let wind = 0;
    if (view && view.ride === 'coaster') {
      wind = Math.min(0.2, (view.spd || 0) * 0.008);
      if (view.lift) { chainT -= dt; if (chainT <= 0) { chainT = 0.12; S.play('chain'); } }
    } else if (view && view.ride === 'drop') wind = 0.08;
    else if (view) wind = 0.03;
    if (!view && !inside && play) { const h = g.pos.y; if (h > 60) wind = Math.min(0.1, (h - 60) * 0.0006); if (season === 'winter') wind += 0.02; }
    if (veh && veh.kind !== 'boat') wind += Math.min(0.05, Math.abs(veh.speed) * 0.0012);
    set(L.wind.g, wind, 0.3); L.wind.f.frequency.setTargetAtTime(500 + wind * 3000, C.currentTime, 0.3);

    // --- 바깥 환경음 ---
    const outdoor = !(play && inside);
    const night = hour < 5.5 || hour >= 20;
    let cityV = 0, waterV = 0;
    if (outdoor && W && g.pos) {
      if (g.traffic && g.traffic.cars) { let n = 0; const p = g.pos; for (const c of g.traffic.cars) if (c.x != null && Math.abs(c.x - p.x) < 70 && Math.abs(c.z - p.z) < 70) n++; cityV = Math.min(0.07, 0.008 + n * 0.006) * (night ? 0.6 : 1); }
      if (g.worldId && g.worldId !== 'korea') cityV *= 0.5;
      const p = g.pos, R = W.river;
      if (R && !W.frozen) { const dx = Math.max(R.x0 - p.x, 0, p.x - R.x1), dz = Math.max(R.z0 - p.z, 0, p.z - R.z1); waterV = Math.max(0, 0.06 - Math.hypot(dx, dz) * 0.0012); }
      if (g.worldId === 'korea' && p.z > 640) waterV = Math.max(waterV, Math.min(0.09, (p.z - 640) * 0.0015));
      if (veh && veh.kind === 'boat') waterV = 0.08;
      if (!play) { cityV *= 0.4; waterV = 0; }
    }
    set(L.city.g, cityV, 0.6); set(L.water.g, waterV, 0.6);
    L.water.f.frequency.setTargetAtTime(380 + Math.sin(performance.now() * 0.0007) * 160, C.currentTime, 0.5); // 파도처럼 일렁임
    set(L.rain.g, weather === 'rain' ? (outdoor ? 0.08 : 0.025) : 0, 0.8);
    set(L.room.g, play && inside ? 0.025 : 0, 0.5);

    // 새소리(낮 · 겨울 제외) / 풀벌레(밤 · 여름 · 가을)
    if (outdoor && play && weather !== 'rain') {
      if (!night && hour > 5.5 && hour < 19 && season !== 'winter') {
        birdT -= dt; if (birdT <= 0) { birdT = 2 + Math.random() * 6; const f = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(f * (1 + (Math.random() - 0.5) * 0.2), i * 0.1, 0.07, 'sine', 0.018, f * 1.3, amb); }
      }
      if (night && (season === 'summer' || season === 'autumn')) {
        cricketT -= dt; if (cricketT <= 0) { cricketT = 0.6 + Math.random() * 1.2; const f = 4200 + Math.random() * 600; for (let i = 0; i < 4; i++) tone(f, i * 0.05, 0.035, 'square', 0.005, null, amb); }
      }
    }
    // 가게 배경음악: 잔잔한 오음계 멜로디
    const musicTypes = { cafe: 1, mall: 1, bakery: 1, clothes: 1, conv: 0.6, mart: 0.6, bar: 0.8, restaurant: 0.7, hair: 0.8, cinema: 0.5, shop: 0.6, stationery: 0.6 };
    const mt = play && inside && g.interior && musicTypes[g.interior.type];
    if (mt) { musicT -= dt; if (musicT <= 0) { musicT = 0.42; musicN++; if (Math.random() < 0.75) { const f = PENTA[Math.floor(Math.random() * PENTA.length)] / (musicN % 8 < 4 ? 1 : 2); tone(f, 0, 0.6, 'sine', 0.018 * mt, null, mus); if (musicN % 4 === 0) tone(f / 2, 0, 1.2, 'triangle', 0.012 * mt, null, mus); } } }
  };

  // ---- 발걸음: main.js 가 걸은 거리와 바닥 종류를 알려 줌 ----
  S.walk = function (dist, surface, run, onGround) {
    if (S.muted || !C) return;
    if (onGround && !lastGround) S.play('land');
    lastGround = onGround;
    if (!onGround) return;
    stepAcc += dist;
    if (stepAcc > (run ? 1.45 : 0.78)) { stepAcc = 0; S.step(surface, run); }
  };

  S.toggle = function () {
    S.muted = !S.muted; localStorage.setItem('haru-mute', S.muted ? '1' : '0');
    if (master) master.gain.setTargetAtTime(S.muted ? 0 : VOL.master, C.currentTime, 0.05);
  };
  // 설정 창의 볼륨 슬라이더 (0~1)
  S.setVolumes = function (m, s, a, mu) {
    VOL.master = m; VOL.sfx = s; VOL.amb = a; VOL.music = mu;
    if (!C) return;
    const t = C.currentTime;
    master.gain.setTargetAtTime(S.muted ? 0 : m, t, 0.05); sfx.gain.setTargetAtTime(s, t, 0.05);
    amb.gain.setTargetAtTime(0.9 * a, t, 0.05); mus.gain.setTargetAtTime(mu, t, 0.05);
  };
  // 브라우저 정책: 첫 클릭 · 키 입력 뒤에 소리 켜기
  addEventListener('mousedown', () => ctx(), { once: true });
  addEventListener('keydown', () => ctx(), { once: true });
  // 모든 버튼 클릭에 짧은 소리
  addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('button'); if (b && !S.muted) S.play('click'); }, true);
})(window.HC);
