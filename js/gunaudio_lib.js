// =====================================================================
// 시가전 택티컬(urban-fps) js/audio.js 를 그대로 옮김 — 총성(녹음 + 합성) · 장전음 · 빈 탄창 소리
//  js/gun.js 가 AudioEngine 을 하나 만들어 하루 시티의 AudioContext · 효과음 버스에 연결해서 씀
// =====================================================================
window.UrbanFPS = window.UrbanFPS || {};

window.UrbanFPS.AudioEngine = class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.volume = 0.7;
    this.noiseBuffer = null;
    this.longNoiseBuffer = null;
    // 주변 전투음 타이머
    this.ambientTimer = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    // 저체력/스침 시 바깥 소리가 먹먹해지는 저역 필터 (심장·숨소리는 bodyGain으로 우회)
    this.muffle = this.ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.muffle.Q.value = 0.5;
    this.masterGain.connect(this.muffle);
    this.muffle.connect(this.ctx.destination);
    this.bodyGain = this.ctx.createGain();
    this.bodyGain.gain.value = this.volume;
    this.bodyGain.connect(this.ctx.destination);
    this._muffleK = 0;

    // 짧은 노이즈 버퍼 (총기 사운드용)
    const len = Math.floor(this.ctx.sampleRate * 2.0);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // 긴 노이즈 버퍼 (장전음, 발자국 레이어용)
    const llen = Math.floor(this.ctx.sampleRate * 4.0);
    this.longNoiseBuffer = this.ctx.createBuffer(1, llen, this.ctx.sampleRate);
    const ld = this.longNoiseBuffer.getChannelData(0);
    for (let i = 0; i < llen; i++) ld[i] = Math.random() * 2 - 1;

    this._loadGunSamples();
  }

  // ---------------------------------------------------------------
  // 녹음된 실제 총성 (js/gunsamples.js, base64 m4a) → AudioBuffer
  // ---------------------------------------------------------------
  _loadGunSamples() {
    const src = { ...(window.UrbanFPS.GUN_SAMPLES || {}), ...(window.UrbanFPS.ZOMBIE_SAMPLES || {}) };
    this.samples = {};
    if (!this.ctx) return;
    for (const key of Object.keys(src)) {
      try {
        const bin = atob(src[key]);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        this.ctx.decodeAudioData(arr.buffer).then((buf) => { this.samples[key] = buf; }).catch(() => {});
      } catch (e) { /* 디코딩 실패 시 합성음 사용 */ }
    }
  }

  // 녹음 속 단발 총성 위치 (분석으로 찾은 시작 지점, 길이)
  static get SHOT_CUTS() {
    return {
      A: { buf: 'single2', off: 0.018, len: 1.25 }, // 날카롭고 긴 잔향
      B: { buf: 'single', off: 0.272, len: 1.1 },   // 묵직한 단발
      C: { buf: 'multi', off: 1.87, len: 0.95 }     // 중간 톤 단발
    };
  }

  // 총기별 녹음 사용법: 어떤 총성을, 어떤 음높이·길이·크기로
  _shotProfile(id) {
    const P = {
      // 권총: 묵직한 단발 녹음을 높고 짧게 + 날카로운 파열음 + 슬라이드 작동 금속음
      pistol: { cuts: ['B'], rate: 1.55, head: 0.3, gain: 0.7, crack: true, mech: true },
      magnum: { cuts: ['B'], rate: 1.18, head: 0.6, gain: 0.95, crack: true, mech: true },
      smg: { cuts: ['A', 'C'], rate: 1.2, head: 0.26, gain: 0.66, auto: true },
      rifle: { cuts: ['A', 'C'], rate: 1.0, head: 0.36, gain: 0.82, auto: true },
      battle: { cuts: ['B', 'C'], rate: 0.94, head: 0.42, gain: 0.9, auto: true },
      dmr: { cuts: ['B', 'A'], rate: 0.95, head: 0.9, gain: 0.92 },
      sniper: { cuts: ['B'], rate: 0.86, head: 1.1, gain: 1.0 },
      anti: { cuts: ['B'], rate: 0.7, head: 1.1, gain: 1.15, sub: true },
      shotgun: { cuts: ['B'], rate: 0.8, head: 0.75, gain: 1.0, sub: true },
      mg: { cuts: ['B', 'C'], rate: 0.9, head: 0.3, gain: 0.88, auto: true },
      minigun: { cuts: ['A'], rate: 1.08, head: 0.11, gain: 0.55, auto: true },
      hmg: { cuts: ['B'], rate: 0.74, head: 0.34, gain: 1.0, auto: true, sub: true }
    };
    const map = {
      p320: 'pistol', glock19: 'pistol', m1911: 'pistol', deagle: 'magnum',
      uzi: 'smg', ump45: 'smg', mpx: 'smg', mp5: 'smg', vector: 'smg',
      m4a1: 'rifle', hk416: 'rifle', m16: 'rifle', ar15: 'dmr', m249: 'mg',
      akm: 'battle', sks: 'dmr', scar: 'battle', mk14: 'dmr', rpk: 'mg',
      psg1: 'dmr', svd: 'dmr', m24: 'sniper', cheytac: 'anti', m82: 'anti',
      benelli: 'shotgun', pkm: 'mg', m240: 'mg', m60: 'mg', mg3: 'mg', m134: 'minigun',
      m2browning: 'hmg',
      garand: 'battle', m1903: 'sniper', kar98k: 'sniper', m1carbine: 'rifle', thompson: 'smg', mp40: 'smg',
      stg44: 'battle', bar: 'mg', mg42: 'mg', luger: 'pistol'
    };
    return P[map[id]] || null;
  }

  // 녹음된 총성 재생. 성공하면 true
  _playSampledShot(id, distance, single = false) {
    let prof = this._shotProfile(id);
    if (!prof || !this.samples) return false;
    const mine = distance <= 0;
    // 내 연발 총을 단발로 쏘면 저격총과 같은 묵직한 녹음 · 긴 잔향 (다음 발이 나가면 앞 발 잔향을 부드럽게 줄임)
    // 연사는 원래 소리 그대로, 단발만 저격총처럼
    const singleTail = mine && prof.auto && single;
    if (singleTail) prof = { ...prof, cuts: ['B'], rate: Math.min(prof.rate, 0.92), head: 1.1, gain: Math.max(prof.gain, 0.95) };
    if (mine && this._lastMine) {
      const lm = this._lastMine;
      const tt = this.ctx.currentTime;
      try { lm.gain.cancelScheduledValues(tt); lm.gain.setValueAtTime(Math.max(0.0008, lm.gain.value), tt); lm.gain.exponentialRampToValueAtTime(0.0008, tt + 0.05); } catch (e) { /* */ }
      this._lastMine = null;
    }
    const cutKey = prof.cuts[(this._cutRR = ((this._cutRR || 0) + 1)) % prof.cuts.length];
    const cut = AudioEngine.SHOT_CUTS[cutKey];
    const buf = this.samples[cut.buf];
    if (!buf) return false;
    const ctx = this.ctx;
    // 거리: 음속 지연 + 고음 감쇠 + 음량 감쇠
    const delay = distance > 0 ? Math.min(0.45, distance / 343) : 0;
    const t = ctx.currentTime + delay;
    const att = distance > 0 ? Math.max(0.035, 1 / (1 + distance * 0.03)) : 1;
    const rate = prof.rate * (0.96 + Math.random() * 0.08);
    // 멀리서 들리는 총성은 잔향(꼬리)을 길게 유지
    const head = distance > 30 ? Math.max(prof.head, 0.55) : prof.head;
    const len = Math.min(cut.len, head) / rate;

    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate;
    const g = ctx.createGain();
    const vol = prof.gain * att * 1.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.setValueAtTime(vol, t + len * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    let node = s;
    if (distance > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.max(650, 17000 / (1 + distance * 0.045));
      node.connect(lp);
      node = lp;
    }
    node.connect(g);
    g.connect(this.masterGain);
    if (singleTail) this._lastMine = g; // 이어서 연사하면 이 긴 잔향을 줄임
    s.start(t, cut.off, len * rate + 0.02);
    s.stop(t + len + 0.03);

    // 권총: 짧고 날카로운 파열음 + 슬라이드가 왕복하는 금속음
    if (prof.crack) {
      const n = this._noise();
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.42 * att, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      n.connect(hp); hp.connect(ng); ng.connect(this.masterGain);
      n.start(t); n.stop(t + 0.04);
    }
    if (prof.mech && distance === 0) {
      this._playMechClick(t + 0.04, 2600, 1100, 0.05, 0.035);
      this._playMechClick(t + 0.075, 1900, 800, 0.04, 0.03);
    }

    // 대구경·산탄총: 가슴을 울리는 저음 보강
    if (prof.sub && distance < 60) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.25);
      og.gain.setValueAtTime(0.55 * att, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(og); og.connect(this.masterGain);
      o.start(t); o.stop(t + 0.32);
    }

    // 플레이어 연사를 멈추면 녹음된 연사 잔향(메아리)을 이어 재생
    if (distance === 0 && prof.auto) {
      const nowMs = performance.now();
      this._burstCount = nowMs - (this._lastAutoMs || 0) < 260 ? (this._burstCount || 0) + 1 : 1;
      this._lastAutoMs = nowMs;
      clearTimeout(this._tailTimer);
      if (this._burstCount >= 3) {
        const tailRate = rate;
        this._tailTimer = setTimeout(() => this._playBurstTail(prof, tailRate), 170);
      }
    }
    return true;
  }

  _playBurstTail(prof, rate) {
    const buf = this.samples && (this.samples.auto2 || this.samples.auto);
    if (!buf || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate * 0.98;
    const g = ctx.createGain();
    const v = 0.5 * prof.gain * Math.min(1, this._burstCount / 8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.5);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 160;
    s.connect(hp); hp.connect(g); g.connect(this.masterGain);
    // 연사 녹음의 마지막 발 이후 잔향 구간
    const off = buf === this.samples.auto2 ? 3.42 : 3.7;
    s.start(t, off, 1.6);
    s.stop(t + 1.6);
    this._burstCount = 0;
  }

  // ---------------------------------------------------------------
  // 3D 방향음: 매 프레임 카메라(귀) 위치·방향을 청취자로 설정하고,
  // 총성·폭발은 발생 위치의 PannerNode(HRTF)를 거쳐 재생 → 좌우·앞뒤 방향을 들을 수 있음
  // (거리 감쇠는 기존 계산을 쓰므로 패너 자체 감쇠는 끔)
  // ---------------------------------------------------------------
  updateListener(camera) {
    if (!this.ctx || !camera) return;
    const L = this.ctx.listener;
    const p = camera.position;
    const e = camera.matrixWorld.elements;
    // 카메라 -Z = 앞, +Y = 위
    const fx = -e[8], fy = -e[9], fz = -e[10];
    const ux = e[4], uy = e[5], uz = e[6];
    const t = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
      L.forwardX.setValueAtTime(fx, t); L.forwardY.setValueAtTime(fy, t); L.forwardZ.setValueAtTime(fz, t);
      L.upX.setValueAtTime(ux, t); L.upY.setValueAtTime(uy, t); L.upZ.setValueAtTime(uz, t);
    } else {
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  _spatial(pos, play) {
    if (!this.ctx || !this.masterGain) return play();
    const pan = this.ctx.createPanner();
    pan.panningModel = 'HRTF';
    pan.distanceModel = 'inverse';
    pan.refDistance = 1;
    pan.rolloffFactor = 0; // 거리 감쇠 없음 (방향만)
    if (pan.positionX) {
      pan.positionX.value = pos.x; pan.positionY.value = pos.y + 1.2; pan.positionZ.value = pos.z;
    } else {
      pan.setPosition(pos.x, pos.y + 1.2, pos.z);
    }
    pan.connect(this.masterGain);
    // 재생 함수 안에서 masterGain 으로 연결되는 모든 노드를 패너로 보냄
    const saved = this.masterGain;
    this.masterGain = pan;
    try { return play(); } finally {
      this.masterGain = saved;
      setTimeout(() => { try { pan.disconnect(); } catch (err) { /* 이미 해제 */ } }, 4000);
    }
  }

  // ---------------------------------------------------------------
  // 건설 소리 (망치) — 재질별: wood / metal / concrete / sand
  // ---------------------------------------------------------------
  _tone(t, freq, dur, vol, type = 'sine', endFreq = null) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(this.masterGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _burst(t, type, freq, q, dur, vol, endFreq = null) {
    const n = this._noise(this.longNoiseBuffer);
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    n.connect(f); f.connect(g); g.connect(this.masterGain);
    n.start(t, Math.random() * 2); n.stop(t + dur + 0.02);
  }

  // 망치 한 번 내려치는 소리
  _hammerHit(t, mat, power = 1) {
    const j = 0.94 + Math.random() * 0.12;
    if (mat === 'metal') {
      // 금속: 짧은 타격음 + 비조화 배음이 길게 울림 (쨍-)
      this._burst(t, 'highpass', 2500, 0.7, 0.03, 0.5 * power);
      [[540, 0.18], [1310, 0.12], [2230, 0.08], [3170, 0.05]].forEach(([f, v]) => this._tone(t, f * j, 0.5 + Math.random() * 0.3, v * power, 'sine'));
    } else if (mat === 'wood') {
      // 나무: 통-통 하는 공명 + 마른 타격음
      this._burst(t, 'bandpass', 1100 * j, 2.2, 0.06, 0.55 * power);
      this._tone(t, 230 * j, 0.12, 0.35 * power, 'triangle', 180 * j);
      this._tone(t, 520 * j, 0.06, 0.15 * power, 'sine');
    } else if (mat === 'sand') {
      // 모래주머니: 둔탁한 퍽 + 모래 쓸리는 소리
      this._tone(t, 120 * j, 0.14, 0.5 * power, 'sine', 60);
      this._burst(t, 'lowpass', 900, 0.6, 0.12, 0.35 * power);
      this._burst(t + 0.02, 'bandpass', 3800, 0.9, 0.22, 0.08 * power);
    } else {
      // 콘크리트: 묵직한 쿵 + 돌 부딪는 소리 + 잔돌 부스러기
      this._tone(t, 95 * j, 0.18, 0.55 * power, 'sine', 48);
      this._burst(t, 'bandpass', 1700 * j, 1.4, 0.07, 0.45 * power);
      for (let k = 0; k < 4; k++) this._burst(t + 0.04 + Math.random() * 0.15, 'bandpass', 2500 + Math.random() * 2500, 3, 0.03, 0.06 * power);
    }
  }

  static matOf(typeId) {
    if (/sandbag|bunker/.test(typeId)) return 'sand';
    if (/wood|crate/.test(typeId)) return 'wood';
    if (/steel|wire|hedgehog/.test(typeId)) return 'metal';
    return 'concrete';
  }

  // 설치: 망치질 3번 + 마지막에 내려놓는 소리
  playBuild(typeId) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const mat = AudioEngine.matOf(typeId || '');
    const t = this.ctx.currentTime + 0.12;
    this._hammerHit(t, mat, 0.8);
    this._hammerHit(t + 0.17, mat, 0.9);
    this._hammerHit(t + 0.36, mat, 1.1);
    // 자리 잡는 묵직한 소리
    this._tone(t + 0.42, 70, 0.22, 0.4, 'sine', 40);
    this._burst(t + 0.42, 'lowpass', 600, 0.7, 0.18, 0.25);
    if (mat === 'metal') this._burst(t + 0.45, 'bandpass', 5200, 4, 0.35, 0.05); // 철조망 떨림
  }

  // 해체: 지렛대로 뜯는 삐걱 소리 + 무너짐
  playDismantle(typeId) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const mat = AudioEngine.matOf(typeId || '');
    const t = this.ctx.currentTime + 0.05;
    if (mat === 'wood') this._tone(t, 340, 0.35, 0.08, 'sawtooth', 210); // 못 빠지는 삐걱
    else if (mat === 'metal') this._tone(t, 880, 0.3, 0.05, 'square', 620);
    this._burst(t, 'bandpass', 1200, 1.5, 0.3, 0.2, 500);
    this._hammerHit(t + 0.25, mat, 0.7);
    this._burst(t + 0.3, 'lowpass', 700, 0.6, 0.35, 0.3);
  }

  // 구조물 붕괴: 낮은 우르르 + 재질별 파편이 쏟아지는 소리
  playCollapse(typeId) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const mat = AudioEngine.matOf(typeId || '');
    const t = this.ctx.currentTime;
    this._tone(t, 60, 0.6, 0.45, 'sine', 32);
    this._burst(t, 'lowpass', 500, 0.6, 0.8, 0.35, 180);
    for (let k = 0; k < 7; k++) this._hammerHit(t + 0.05 + Math.random() * 0.6, mat, 0.25 + Math.random() * 0.3);
  }

  // ---------------- 외계인 레일건 ----------------
  // 충전: 점점 높아지는 전자 윙- 소리 (멀면 작게, 방향음)
  playRailCharge(distance = 0, pos = null, dur = 0.25) {
    if (!this.ctx) return;
    const run = () => {
      const t = this.ctx.currentTime;
      const att = Math.max(0.05, 1 / (1 + distance * 0.04));
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(320, t);
      o.frequency.exponentialRampToValueAtTime(2600, t + dur);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.max(900, 6000 / (1 + distance * 0.03));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09 * att, t + dur * 0.9);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur + 0.03);
      o.connect(lp); lp.connect(g); g.connect(this.masterGain);
      o.start(t); o.stop(t + dur + 0.05);
    };
    if (pos && distance > 0.5) this._spatial(pos, run); else run();
  }

  // 발사: 공기를 찢는 날카로운 크랙 + 전기 방전 지직 + 낮은 쿵
  playRailFire(distance = 0, pos = null, big = false) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const run = () => {
      const delay = distance > 0 ? Math.min(0.4, distance / 343) : 0;
      const t = this.ctx.currentTime + delay;
      const att = Math.max(0.05, 1 / (1 + distance * 0.03)) * (big ? 1.3 : 1);
      const cut = Math.max(800, 16000 / (1 + distance * 0.045));
      // 크랙
      const n = this._noise(this.longNoiseBuffer);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(Math.min(cut, 5200), t);
      hp.frequency.exponentialRampToValueAtTime(Math.min(cut, 1400), t + 0.12);
      hp.Q.value = 0.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.7 * att, t);
      ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
      n.connect(hp); hp.connect(ng); ng.connect(this.masterGain);
      n.start(t, Math.random() * 2); n.stop(t + 0.18);
      // 전기 방전: 빠르게 떨리는 사각파
      const o = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(big ? 180 : 420, t);
      o.frequency.exponentialRampToValueAtTime(big ? 60 : 120, t + 0.3);
      lfo.frequency.value = 70;
      lg.gain.value = big ? 90 : 160;
      lfo.connect(lg); lg.connect(o.frequency);
      const of = this.ctx.createBiquadFilter();
      of.type = 'lowpass';
      of.frequency.value = Math.min(cut, 3000);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.16 * att, t);
      og.gain.exponentialRampToValueAtTime(0.0005, t + 0.32);
      o.connect(of); of.connect(og); og.connect(this.masterGain);
      o.start(t); o.stop(t + 0.34); lfo.start(t); lfo.stop(t + 0.34);
      // 낮은 충격파
      const s = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      s.type = 'sine';
      s.frequency.setValueAtTime(big ? 75 : 110, t);
      s.frequency.exponentialRampToValueAtTime(35, t + 0.25);
      sg.gain.setValueAtTime(0.45 * att, t);
      sg.gain.exponentialRampToValueAtTime(0.0005, t + 0.28);
      s.connect(sg); sg.connect(this.masterGain);
      s.start(t); s.stop(t + 0.3);
    };
    if (pos && distance > 0.5) this._spatial(pos, run); else run();
  }

  // ---------------- 근접무기 ----------------
  playMeleeDraw(id) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const t = this.ctx.currentTime;
    if (id === 'knife' || id === 'machete') {
      // 칼집에서 뽑는 금속 마찰음
      this._burst(t, 'bandpass', 3800, 3, 0.28, 0.12, 6200);
      this._tone(t + 0.26, 2900, 0.25, 0.04, 'sine');
    } else {
      this._burst(t, 'bandpass', 700, 0.8, 0.2, 0.12, 1600);
    }
  }

  playMeleeSwing(id) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const t = this.ctx.currentTime;
    const heavy = id === 'axe' || id === 'bat';
    const delay = id === 'knife' ? 0.08 : id === 'axe' ? 0.3 : 0.18;
    // 공기를 가르는 휙 소리 (무거울수록 낮고 길게)
    this._burst(t + delay, 'bandpass', heavy ? 600 : 1400, 1.2, heavy ? 0.28 : 0.18, heavy ? 0.3 : 0.22, heavy ? 1500 : 3200);
  }

  playMeleeImpact(id, flesh) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const t = this.ctx.currentTime;
    if (flesh) {
      if (id === 'bat') {
        this._tone(t, 110, 0.16, 0.6, 'sine', 55);
        this._burst(t, 'lowpass', 900, 0.7, 0.12, 0.45);
      } else {
        // 베이는 소리: 둔탁한 타격 + 젖은 찢김
        this._tone(t, id === 'axe' ? 90 : 140, 0.14, 0.5, 'sine', 50);
        this._burst(t, 'bandpass', 1800, 1.0, 0.12, 0.4, 700);
        this._burst(t + 0.03, 'highpass', 4500, 0.7, 0.08, 0.1);
      }
    } else {
      this._hammerHit(t, id === 'bat' ? 'wood' : 'metal', 0.6);
    }
  }

  // 망치 꺼내기: 휙 + 손잡이 쥐는 소리
  playHammerDraw() {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const t = this.ctx.currentTime;
    this._burst(t, 'bandpass', 700, 0.8, 0.18, 0.12, 1800);
    this._tone(t + 0.16, 420, 0.05, 0.06, 'triangle');
  }

  // 설치 불가: 망치가 헛도는 둔한 소리
  playBuildDenied() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(t, 180, 0.09, 0.18, 'square', 140);
    this._tone(t + 0.11, 150, 0.12, 0.16, 'square', 110);
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      if (this.bodyGain) this.bodyGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  // 0 = 정상, 1 = 아주 먹먹함 (바깥 소리 저역만 남음)
  setMuffle(k) {
    if (!this.muffle) return;
    k = Math.max(0, Math.min(1, k));
    if (Math.abs(k - this._muffleK) < 0.01) return;
    this._muffleK = k;
    const f = 20000 * Math.pow(650 / 20000, k);
    this.muffle.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.06);
  }

  // 총알이 귀 옆을 스치는 소리: 초음속 '딱' + 짧은 쉬익 (pan: -1 왼쪽 ~ 1 오른쪽)
  playBulletWhiz(power = 1, pan = 0) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = Math.min(1, 0.35 + power * 0.5);
    let tail = out;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      out.connect(p); tail = p;
    }
    tail.connect(this.bodyGain || this.masterGain);
    // 딱 (충격파)
    const n = this._noise();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2400;
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.55, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    n.connect(hp); hp.connect(g1); g1.connect(out);
    n.start(now); n.stop(now + 0.03);
    // 쉬익 (도플러로 내려가는 대역 잡음)
    const n2 = this._noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 3;
    bp.frequency.setValueAtTime(5200, now + 0.005);
    bp.frequency.exponentialRampToValueAtTime(1300, now + 0.16);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(0.3, now + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    n2.connect(bp); bp.connect(g2); g2.connect(out);
    n2.start(now); n2.stop(now + 0.19);
  }

  // 짧은 노이즈 소스 생성 헬퍼
  _noise(buf) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf || this.noiseBuffer;
    return src;
  }

  playShot(weaponId, distance = 0, pos = null, single = false) {
    if (pos && distance > 0) return this._spatial(pos, () => this._playShotCore(weaponId, distance));
    return this._playShotCore(weaponId, distance, single);
  }

  _playShotCore(weaponId, distance = 0, single = false) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const distAtten = distance > 0 ? Math.max(0.04, 1 / (1 + distance * 0.032)) : 1.0;

    if (weaponId === 'rpg') {
      this._playRpgLaunch(now, distAtten);
      return;
    }
    // 신규 총기는 비슷한 계열의 사운드 프로파일을 사용
    // 활: 시위 튕기는 소리 (총성 없음)
    if (weaponId === 'bow') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, now);
      o.frequency.exponentialRampToValueAtTime(70, now + 0.18);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.35 * distAtten, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      o.connect(g); g.connect(this.masterGain);
      o.start(now); o.stop(now + 0.25);
      this._burst(now, 'bandpass', 2400, 1.5, 0.12 * distAtten, 0.08, 5000);
      return;
    }
    if (weaponId === 'plasma' || weaponId === 'spit') {
      this.playPlasma(distance, weaponId === 'spit');
      return;
    }
    // 녹음된 실제 총성 우선 (VSS 소음기 등은 합성음 유지)
    if (weaponId !== 'vss' && this._playSampledShot(weaponId, distance, single)) return;
    const SOUND_ALIAS = {
      m82: 'cheytac', benelli: 'cheytac', deagle: 'psg1', mk14: 'scar',
      m1911: 'p320', mp5: 'mpx', vector: 'ump45', hk416: 'm4a1',
      rpk: 'akm', pkm: 'scar', m240: 'scar', m60: 'scar', mg3: 'scar', m134: 'm4a1',
      garand: 'scar', m1903: 'm24', kar98k: 'm24', m1carbine: 'm4a1', thompson: 'ump45', mp40: 'mpx',
      stg44: 'akm', bar: 'scar', mg42: 'scar', luger: 'p320'
    };
    weaponId = SOUND_ALIAS[weaponId] || weaponId;

    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const gain = this.ctx.createGain();
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    // 고음 크랙 레이어 (사격 순간 날카로운 소리)
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'highpass';
    const crackGain = this.ctx.createGain();
    const crackNoise = this._noise();

    if (weaponId === 'vss') {
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.09);
      filter.Q.value = 1.2;
      gain.gain.setValueAtTime(0.32 * distAtten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.05);
      oscGain.gain.setValueAtTime(0.28 * distAtten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      crackFilter.frequency.value = 3200;
      crackGain.gain.setValueAtTime(0.08 * distAtten, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    } else if (weaponId === 'cheytac' || weaponId === 'm2browning') {
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.42);
      filter.Q.value = 0.5;
      gain.gain.setValueAtTime(0.95 * distAtten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.2);
      oscGain.gain.setValueAtTime(0.85 * distAtten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      crackFilter.frequency.value = 4800;
      crackGain.gain.setValueAtTime(0.35 * distAtten, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    } else if (weaponId === 'psg1' || weaponId === 'm24' || weaponId === 'svd' || weaponId === 'scar') {
      filter.frequency.setValueAtTime(1950, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.28);
      filter.Q.value = 0.58;
      gain.gain.setValueAtTime(0.82 * distAtten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
      oscGain.gain.setValueAtTime(0.7 * distAtten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      crackFilter.frequency.value = 4200;
      crackGain.gain.setValueAtTime(0.28 * distAtten, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    } else if (weaponId === 'p320' || weaponId === 'glock19' || weaponId === 'uzi' || weaponId === 'ump45' || weaponId === 'mpx') {
      filter.frequency.setValueAtTime(weaponId === 'ump45' ? 1600 : 2300, now);
      filter.frequency.exponentialRampToValueAtTime(550, now + 0.1);
      filter.Q.value = 0.85;
      gain.gain.setValueAtTime(0.5 * distAtten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'ump45' ? 185 : 225, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.06);
      oscGain.gain.setValueAtTime(0.45 * distAtten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      crackFilter.frequency.value = 3600;
      crackGain.gain.setValueAtTime(0.18 * distAtten, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    } else if (weaponId === 'akm' || weaponId === 'sks') {
      filter.frequency.setValueAtTime(distance > 20 ? 950 : 1280, now);
      filter.frequency.exponentialRampToValueAtTime(230, now + 0.22);
      filter.Q.value = 0.6;
      gain.gain.setValueAtTime(0.68 * distAtten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(132, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
      oscGain.gain.setValueAtTime(0.58 * distAtten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      crackFilter.frequency.value = 3800;
      crackGain.gain.setValueAtTime(0.22 * distAtten, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    } else {
      // M4A1, AR-15, M16, M249 (5.56mm)
      filter.frequency.setValueAtTime(1750, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.17);
      filter.Q.value = 0.68;
      gain.gain.setValueAtTime(0.68 * distAtten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(168, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.09);
      oscGain.gain.setValueAtTime(0.56 * distAtten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      crackFilter.frequency.value = 4000;
      crackGain.gain.setValueAtTime(0.24 * distAtten, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    }

    noise.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    osc.connect(oscGain); oscGain.connect(this.masterGain);
    crackNoise.connect(crackFilter); crackFilter.connect(crackGain); crackGain.connect(this.masterGain);

    noise.start(now); noise.stop(now + 0.48);
    osc.start(now); osc.stop(now + 0.24);
    crackNoise.start(now); crackNoise.stop(now + 0.08);
  }

  // RPG-7 발사음: 둔탁한 발사 + 로켓 모터 쉬익 소리
  _playRpgLaunch(now, distAtten) {
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(95, now);
    thump.frequency.exponentialRampToValueAtTime(30, now + 0.25);
    thumpGain.gain.setValueAtTime(0.9 * distAtten, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    thump.connect(thumpGain); thumpGain.connect(this.masterGain);
    thump.start(now); thump.stop(now + 0.32);

    const hiss = this._noise();
    const hf = this.ctx.createBiquadFilter();
    hf.type = 'bandpass';
    hf.frequency.setValueAtTime(2600, now);
    hf.frequency.exponentialRampToValueAtTime(700, now + 1.1);
    hf.Q.value = 0.7;
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.exponentialRampToValueAtTime(0.5 * distAtten, now + 0.06);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    hiss.connect(hf); hf.connect(hg); hg.connect(this.masterGain);
    hiss.start(now); hiss.stop(now + 1.25);
  }

  playExplosion(distance = 0, pos = null) {
    if (pos && distance > 0.5) return this._spatial(pos, () => this._playExplosionCore(distance));
    return this._playExplosionCore(distance);
  }

  _playExplosionCore(distance = 0) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const distAtten = Math.max(0.1, 1 / (1 + distance * 0.025));

    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 1.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(1.0 * distAtten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(85, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.45);
    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.9 * distAtten, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    // 충격파 타격음
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(55, now);
    thump.frequency.exponentialRampToValueAtTime(18, now + 0.3);
    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(1.2 * distAtten, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    thump.connect(thumpGain); thumpGain.connect(this.masterGain);
    thump.start(now); thump.stop(now + 0.38);

    noise.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    osc.connect(oscGain); oscGain.connect(this.masterGain);
    noise.start(now); noise.stop(now + 1.3);
    osc.start(now); osc.stop(now + 0.55);
  }

  playSmokeHiss(distance = 0) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const distAtten = Math.max(0.1, 1 / (1 + distance * 0.03));
    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28 * distAtten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    noise.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    noise.start(now); noise.stop(now + 1.15);
  }

  playNvgToggle(on) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // 클릭음
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 1200 : 2800, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 3200 : 700, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.19);
    // 기계 클릭 노이즈
    if (this.noiseBuffer) {
      const n = this._noise();
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 2500; nf.Q.value = 2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      n.connect(nf); nf.connect(ng); ng.connect(this.masterGain);
      n.start(now); n.stop(now + 0.05);
    }
  }

  // 적 명중음: 총알이 몸에 박히는 둔탁한 "퍽" + 젖은 파열음 (헤드샷은 날카로운 딱 + 헬멧 금속음)
  playHitmarker(isHeadshot) {
    if (!this.ctx || !this.longNoiseBuffer) return;
    const t = this.ctx.currentTime;
    const j = 0.92 + Math.random() * 0.16;
    if (isHeadshot) {
      // 짧고 날카로운 파열
      this._burst(t, 'highpass', 2600 * j, 0.9, 0.035, 0.42);
      this._burst(t, 'bandpass', 1500 * j, 1.6, 0.05, 0.3, 700);
      // 헬멧에 튕기는 금속 울림
      [[2850, 0.07], [4170, 0.045], [6020, 0.025]].forEach(([f, v]) => this._tone(t + 0.004, f * j, 0.18 + Math.random() * 0.1, v, 'sine'));
      this._tone(t, 160 * j, 0.09, 0.28, 'sine', 70);
    } else {
      // 몸통: 낮은 퍽 + 살·옷감을 뚫는 젖은 소리
      this._tone(t, 135 * j, 0.11, 0.42, 'sine', 55);
      this._burst(t, 'bandpass', 900 * j, 1.1, 0.07, 0.38, 350);
      this._burst(t + 0.008, 'bandpass', 2400 * j, 2.2, 0.04, 0.12);
    }
  }

  // 현실적인 다층 장전음
  // 녹음된 장전음 구간 (분석으로 찾은 동작 구간: 탄창 분리 / 삽입 / 노리쇠)
  static get RELOAD_CUTS() {
    return {
      magOut: [{ buf: 'reload', off: 0.14, len: 0.4 }, { buf: 'reload2', off: 0.05, len: 0.28 }],
      magIn: [{ buf: 'reload', off: 2.11, len: 0.4 }, { buf: 'reload2', off: 0.88, len: 0.24 }],
      boltRack: [{ buf: 'reload', off: 3.83, len: 0.48 }, { buf: 'reload2', off: 3.51, len: 0.94 }]
    };
  }

  _playReloadSample(stage) {
    const cuts = AudioEngine.RELOAD_CUTS[stage];
    if (!cuts || !this.samples) return false;
    const avail = cuts.filter((c) => this.samples[c.buf]);
    if (!avail.length) return false;
    const cut = avail[(Math.random() * avail.length) | 0];
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.samples[cut.buf];
    s.playbackRate.value = 0.97 + Math.random() * 0.06;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.85, t + 0.006);
    g.gain.setValueAtTime(0.85, t + cut.len * 0.75);
    g.gain.exponentialRampToValueAtTime(0.001, t + cut.len);
    s.connect(g); g.connect(this.masterGain);
    s.start(t, cut.off, cut.len + 0.02);
    s.stop(t + cut.len + 0.03);
    return true;
  }

  playReloadStage(stage) {
    if (!this.ctx || !this.noiseBuffer) return;
    if (this._playReloadSample(stage === 'magOut' || stage === 'magIn' ? stage : 'boltRack')) return;
    const now = this.ctx.currentTime;

    if (stage === 'magOut') {
      // 탄창 뺄 때: 플라스틱/메탈 슬라이드음
      this._playMechClick(now, 420, 180, 0.09, 0.22);
      // 탄창 슬라이드 노이즈
      this._playFilteredNoise(now, 'bandpass', 1800, 1.5, 0.18, 0.12);
    } else if (stage === 'magIn') {
      // 탄창 넣을 때: 클릭+딱 맞는 소리
      this._playFilteredNoise(now, 'bandpass', 1400, 2.0, 0.21, 0.08);
      // 탄창 잠금 클릭
      setTimeout(() => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this._playMechClick(t, 580, 1200, 0.07, 0.19);
      }, 55);
    } else {
      // 볼트 당기기: 금속 슬라이딩 + 스프링
      this._playFilteredNoise(now, 'bandpass', 2200, 1.2, 0.16, 0.14);
      // 볼트 복귀 충격음
      setTimeout(() => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this._playMechClick(t, 650, 220, 0.09, 0.14);
        this._playFilteredNoise(t, 'lowpass', 1200, 0.6, 0.12, 0.06);
      }, 65);
    }
  }

  _playMechClick(time, freq1, freq2, vol, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq1, time);
    osc.frequency.exponentialRampToValueAtTime(freq2, time + dur * 0.5);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(time); osc.stop(time + dur + 0.01);
  }

  _playFilteredNoise(time, filterType, freq, Q, vol, dur) {
    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = Q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    noise.start(time); noise.stop(time + dur + 0.01);
  }

  // M1 개런드 엔블록 클립 사출음 "핑~" (얇은 강판의 비조화 배음 + 짧은 금속 타격음)
  playClipPing() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + 0.025;
    const out = this.ctx.createGain();
    out.gain.value = 0.55;
    out.connect(this.masterGain);
    [[2480, 0.16, 0.7], [3710, 0.1, 0.5], [5290, 0.07, 0.35], [6950, 0.04, 0.22]].forEach(([f, g, d]) => {
      const o = this.ctx.createOscillator();
      const gn = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 1.01, now);
      o.frequency.exponentialRampToValueAtTime(f, now + 0.05);
      gn.gain.setValueAtTime(0.0001, now);
      gn.gain.exponentialRampToValueAtTime(g, now + 0.003);
      gn.gain.exponentialRampToValueAtTime(0.0005, now + d);
      o.connect(gn); gn.connect(out);
      o.start(now); o.stop(now + d + 0.02);
    });
    if (this.noiseBuffer) {
      const n = this._noise();
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3500;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      n.connect(hp); hp.connect(ng); ng.connect(out);
      n.start(now); n.stop(now + 0.03);
    }
  }

  // 안전핀 뽑기: 펴진 핀이 신관 구멍을 긁고 빠지는 금속 마찰음 + 고리가 흔들리는 짤랑
  playPinPull() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;
    const out = ctx.createGain();
    out.gain.value = 0.7;
    out.connect(this.masterGain);
    // 1) 딸깍: 클립/핀 다리가 펴지는 소리
    const click = (t, f, g) => {
      const n = this._noise();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(g, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      n.connect(bp); bp.connect(ng); ng.connect(out);
      n.start(t); n.stop(t + 0.03);
    };
    click(now, 3200, 0.5);
    // 2) 긁힘: 핀이 빠져나오는 동안 주파수가 올라가는 금속 마찰
    const n = this._noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 9;
    bp.frequency.setValueAtTime(2600, now + 0.02);
    bp.frequency.exponentialRampToValueAtTime(6200, now + 0.14);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.45, now + 0.05);
    sg.gain.setValueAtTime(0.4, now + 0.11);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    n.connect(bp); bp.connect(sg); sg.connect(out);
    n.start(now + 0.02); n.stop(now + 0.17);
    // 3) 빠지는 순간 '팅' + 고리 짤랑
    const tEnd = now + 0.145;
    click(tEnd, 5200, 0.35);
    [[3420, 0.07, 0.16], [5180, 0.045, 0.11], [7330, 0.03, 0.07]].forEach(([f, g, d]) => {
      [0, 0.075].forEach((dt, k) => {
        const o = ctx.createOscillator();
        const gn = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * (k ? 1.035 : 1);
        const t0 = tEnd + dt;
        const gg = g * (k ? 0.45 : 1);
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.exponentialRampToValueAtTime(gg, t0 + 0.002);
        gn.gain.exponentialRampToValueAtTime(0.0003, t0 + d);
        o.connect(gn); gn.connect(out);
        o.start(t0); o.stop(t0 + d + 0.02);
      });
    });
  }

  // 막대 수류탄 당김 끈: 마찰 점화기가 긁히는 '치익' + 시한 신관이 타는 쉬익
  playCordPull() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;
    const out = ctx.createGain();
    out.gain.value = 0.7;
    out.connect(this.masterGain);
    // 끈이 손잡이에서 빠져나오는 가벼운 스침
    const n0 = this._noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass'; lp.frequency.value = 900; lp.Q.value = 1.5;
    const g0 = ctx.createGain();
    g0.gain.setValueAtTime(0.0001, now);
    g0.gain.exponentialRampToValueAtTime(0.25, now + 0.03);
    g0.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    n0.connect(lp); lp.connect(g0); g0.connect(out);
    n0.start(now); n0.stop(now + 0.12);
    // 마찰 점화: 거친 긁힘
    const n1 = this._noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 3;
    bp.frequency.setValueAtTime(2200, now + 0.07);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.17);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now + 0.07);
    g1.gain.exponentialRampToValueAtTime(0.55, now + 0.09);
    g1.gain.exponentialRampToValueAtTime(0.002, now + 0.2);
    n1.connect(bp); bp.connect(g1); g1.connect(out);
    n1.start(now + 0.07); n1.stop(now + 0.22);
    // 신관 타는 쉬익 (점점 줄어듦)
    const n2 = this._noise();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 5000;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now + 0.15);
    g2.gain.exponentialRampToValueAtTime(0.12, now + 0.22);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    n2.connect(hp); hp.connect(g2); g2.connect(out);
    n2.start(now + 0.15); n2.stop(now + 0.95);
  }

  // 손을 놓는 순간 스프링에 튕겨 나가는 스푼 '핑' + 공이 때리는 딱
  playSpoonRelease() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;
    const out = ctx.createGain();
    out.gain.value = 0.6;
    out.connect(this.masterGain);
    [[1760, 0.12, 0.32], [2890, 0.08, 0.22], [4370, 0.05, 0.14], [6020, 0.025, 0.08]].forEach(([f, g, d]) => {
      const o = ctx.createOscillator();
      const gn = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 1.03, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.985, now + d);
      gn.gain.setValueAtTime(0.0001, now);
      gn.gain.exponentialRampToValueAtTime(g, now + 0.002);
      gn.gain.exponentialRampToValueAtTime(0.0003, now + d);
      o.connect(gn); gn.connect(out);
      o.start(now); o.stop(now + d + 0.02);
    });
    // 공이(스트라이커)가 뇌관을 치는 둔탁한 딱 — 살짝 늦게
    const n = this._noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.35, now + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    n.start(now + 0.03); n.stop(now + 0.07);
  }

  // 스푼이 바닥에 떨어지는 짤랑
  playSpoonClink(distance = 0) {
    if (!this.ctx) return;
    const vol = Math.max(0, 1 - distance / 25);
    if (vol <= 0.02) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;
    [[0, 1], [0.09, 0.5], [0.15, 0.25]].forEach(([dt, a]) => {
      [[2650, 0.05, 0.09], [4120, 0.035, 0.06]].forEach(([f, g, d]) => {
        const o = ctx.createOscillator();
        const gn = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * (1 + dt * 0.3);
        const t0 = now + dt;
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.exponentialRampToValueAtTime(g * a * vol, t0 + 0.002);
        gn.gain.exponentialRampToValueAtTime(0.0002, t0 + d);
        o.connect(gn); gn.connect(this.masterGain);
        o.start(t0); o.stop(t0 + d + 0.02);
      });
    });
  }

  playEmptyClick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(950, now);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.035);
  }

  // 현실적인 발자국 소리 (다층 레이어)
  playFootstep(sprinting = false) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // 발바닥 충격 저주파
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(sprinting ? 95 : 72, now);
    thump.frequency.exponentialRampToValueAtTime(sprinting ? 38 : 28, now + 0.055);
    thumpGain.gain.setValueAtTime(sprinting ? 0.22 : 0.13, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    thump.connect(thumpGain); thumpGain.connect(this.masterGain);
    thump.start(now); thump.stop(now + 0.065);

    // 콘크리트 마찰음 고주파
    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = sprinting ? 820 : 560;
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(sprinting ? 0.14 : 0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (sprinting ? 0.065 : 0.055));
    noise.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    noise.start(now); noise.stop(now + 0.07);
  }

  // 현실적인 점프 사운드 (공중 뜰 때)
  playJump() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // 발 굴러차는 충격음
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.12);

    // 장비 흔들림 노이즈
    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.12, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter); filter.connect(ng); ng.connect(this.masterGain);
    noise.start(now); noise.stop(now + 0.16);
  }

  // 착지 사운드
  playLand(hardLanding = false) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = hardLanding ? 0.45 : 0.28;
    const dur = hardLanding ? 0.14 : 0.09;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hardLanding ? 95 : 72, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(now); osc.stop(now + dur + 0.03);

    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = hardLanding ? 650 : 400;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.7, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.7);
    noise.connect(filter); filter.connect(ng); ng.connect(this.masterGain);
    noise.start(now); noise.stop(now + dur + 0.01);
  }

  // 피격음: 둔탁한 몸통 타격 + 살 맞는 짧은 파열음 (+ 방탄판이면 금속성 울림)
  // 내가 맞는 소리: 몸을 울리는 묵직한 충격 + 옷감 찢김 + (방탄판) 세라믹 깨짐·금속음
  //  큰 피해는 잠깐 귀가 먹먹하게 울리는 이명
  playPlayerHit(sev = 0.5, armor = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const j = 0.94 + Math.random() * 0.12;
    // 가슴으로 느껴지는 저음 충격
    this._tone(t, 95 * j, 0.22, 0.6 + sev * 0.3, 'sine', 38);
    this._tone(t, 190 * j, 0.08, 0.25, 'triangle', 90);
    if (this.longNoiseBuffer) {
      // 몸·장비에 박히는 둔탁한 퍽
      this._burst(t, 'lowpass', 1100, 0.7, 0.12, 0.55 + sev * 0.2, 300);
      // 옷감·살 찢기는 짧은 파열
      this._burst(t + 0.006, 'bandpass', 2100 * j, 1.3, 0.06, 0.3);
      if (armor) {
        // 방탄판: 세라믹 파편 + 강판 울림
        for (let k = 0; k < 5; k++) this._burst(t + 0.01 + Math.random() * 0.06, 'bandpass', 3500 + Math.random() * 3000, 4, 0.025, 0.07);
        [[1180, 0.1], [2630, 0.06]].forEach(([f, v]) => this._tone(t, f * j, 0.32, v, 'sine'));
      }
    }
    // 큰 피해: 이명 (높은 음이 서서히 사라짐)
    if (sev > 0.55) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(3600 + Math.random() * 600, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.035 * sev, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.4 + sev);
      o.connect(g); g.connect(this.masterGain);
      o.start(t); o.stop(t + 1.5 + sev);
    }
  }

  // 숨 들이쉬기 / 내쉬기 / 헐떡임 (필터 노이즈)
  playBreath(kind = 'in') {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const seq = kind === 'gasp'
      ? [[0, 0.32, 1500, 0.2], [0.42, 0.28, 1100, 0.16], [0.82, 0.3, 1400, 0.14], [1.24, 0.34, 1000, 0.1]]
      : kind === 'in' ? [[0, 0.42, 1700, 0.11]] : [[0, 0.55, 900, 0.09]];
    for (const [t0, dur, freq, vol] of seq) {
      const n = this._noise(this.longNoiseBuffer || this.noiseBuffer);
      n.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(freq, now + t0);
      bp.frequency.linearRampToValueAtTime(kind === 'in' ? freq * 1.35 : freq * 0.7, now + t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + t0);
      g.gain.linearRampToValueAtTime(vol, now + t0 + dur * (kind === 'in' ? 0.7 : 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur);
      n.connect(bp); bp.connect(g); g.connect(this.bodyGain || this.masterGain);
      n.start(now + t0); n.stop(now + t0 + dur + 0.02);
    }
  }

  // 저체력 심장 박동 (두 번 쿵-쿵)
  playHeartbeat(intensity = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.17].forEach((t, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 62 : 54, now + t);
      osc.frequency.exponentialRampToValueAtTime(34, now + t + 0.13);
      const v = (i === 0 ? 0.32 : 0.22) * intensity;
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.linearRampToValueAtTime(v, now + t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.16);
      osc.connect(g); g.connect(this.bodyGain || this.masterGain);
      osc.start(now + t); osc.stop(now + t + 0.18);
    });
  }

  // 물건 줍기: 사용자 제공 "옷 바스락거리는 소리" 녹음에서 구간을 골라 재생 (녹음이 없으면 합성음)
  static get RUSTLE_CUTS() {
    return [
      { buf: 'rustle', off: 0.1, len: 0.6, gain: 3.0 },
      { buf: 'rustle', off: 1.18, len: 0.34, gain: 3.2 },
      { buf: 'rustle', off: 1.85, len: 0.38, gain: 3.6 },
      { buf: 'rustle2', off: 0.22, len: 0.55, gain: 4.2 },
      { buf: 'rustle2', off: 1.34, len: 0.38, gain: 4.4 }
    ];
  }

  playPickupChime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const cuts = AudioEngine.RUSTLE_CUTS.filter((c) => this.samples && this.samples[c.buf]);
    if (cuts.length) {
      const c = cuts[(Math.random() * cuts.length) | 0];
      const src = this.ctx.createBufferSource();
      src.buffer = this.samples[c.buf];
      src.playbackRate.value = 0.95 + Math.random() * 0.1;
      const g = this.ctx.createGain();
      const v = Math.min(1.2, c.gain * 0.32);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.015);
      g.gain.setValueAtTime(v, t + c.len * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0005, t + c.len);
      src.connect(g); g.connect(this.masterGain);
      src.start(t, c.off, c.len + 0.02);
      src.stop(t + c.len + 0.03);
      return;
    }
    if (!this.longNoiseBuffer) return;
    this._burst(t, 'bandpass', 2600, 0.8, 0.16, 0.12, 1500);
    this._burst(t + 0.09, 'bandpass', 1800, 0.7, 0.14, 0.09, 3200);
  }

  // 웨이브 카운트다운 알림 (짧은 무전 삐-)
  playCountdownBeep() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(t, 1250, 0.12, 0.08, 'square');
  }

  // 주변 원거리 전투음 (박진감 증대)
  playDistantCombat() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const delay = Math.random() * 0.3;
    const vol = 0.04 + Math.random() * 0.06;

    // 먼 거리 소총음
    const noise = this._noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600 + Math.random() * 400, now + delay);
    filter.frequency.exponentialRampToValueAtTime(180, now + delay + 0.18);
    filter.Q.value = 0.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.2);
    noise.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    noise.start(now + delay); noise.stop(now + delay + 0.22);
  }

  // ---------- 모드별 효과음 ----------
  _att(distance) {
    return distance > 0 ? Math.max(0.0, 1 / (1 + distance * 0.06)) : 1;
  }

  // 좀비 신음 (포먼트 필터를 통과한 톱니파 + 숨소리)
  playGroan(distance = 0, deep = false) {
    if (!this.ctx) return;
    // 좀비 소리는 거리 제곱으로 빠르게 줄어듦 (3m 88% · 10m 39% · 20m 14% · 30m 7% · 35m 넘으면 안 들림)
    if (distance > 35) return;
    const a = distance > 0 ? 1 / (1 + (distance / 8) * (distance / 8)) : 1;
    if (a < 0.04) return;
    const now = this.ctx.currentTime;
    // 녹음된 좀비 소리 (사용자 제공): 좀비마다 높낮이 · 길이를 조금씩 다르게, 멀수록 먹먹하게
    const zb = this.samples && this.samples.zombie;
    if (zb) {
      const s = this.ctx.createBufferSource();
      s.buffer = zb;
      s.playbackRate.value = (deep ? 0.78 : 0.92) + Math.random() * 0.2;
      const g = this.ctx.createGain();
      const vol = 0.6 * a;
      const len = zb.duration / s.playbackRate.value;
      g.gain.setValueAtTime(vol, now);
      g.gain.setValueAtTime(vol, now + len * 0.8);
      g.gain.linearRampToValueAtTime(0.0001, now + len);
      let node = s;
      if (distance > 0) {
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = Math.max(700, 16000 / (1 + distance * 0.06));
        node.connect(lp);
        node = lp;
      }
      node.connect(g);
      g.connect(this.masterGain);
      s.start(now);
      s.stop(now + len + 0.05);
      return;
    }
    const dur = 0.7 + Math.random() * 0.6;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = (deep ? 55 : 85) + Math.random() * 30;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.2), now + dur);
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 6 + Math.random() * 5;
    lfoGain.gain.value = base * 0.08;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = deep ? 380 : 520 + Math.random() * 200;
    f1.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24 * a, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(f1); f1.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + dur + 0.05);
    lfo.start(now); lfo.stop(now + dur + 0.05);
    this._playFilteredNoise(now, 'bandpass', 900, 1.2, 0.06 * a, dur * 0.8);
  }

  // 근접 공격 (할퀴기/물기)
  playMelee(distance = 0, pos = null) {
    if (pos && distance > 0.5) return this._spatial(pos, () => this._playMeleeCore(distance));
    return this._playMeleeCore(distance);
  }

  _playMeleeCore(distance = 0) {
    if (!this.ctx) return;
    const a = this._att(distance);
    const now = this.ctx.currentTime;
    this._playFilteredNoise(now, 'highpass', 2200, 0.7, 0.22 * a, 0.12);
    this._playFilteredNoise(now + 0.04, 'lowpass', 300, 0.8, 0.3 * a, 0.14);
  }

  // 외계인 플라즈마 발사 (하강 사인 스윕) / 산성 침
  playPlasma(distance = 0, spit = false) {
    if (!this.ctx) return;
    const a = this._att(distance * 0.6);
    if (a < 0.02) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = spit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(spit ? 420 : 1700, now);
    osc.frequency.exponentialRampToValueAtTime(spit ? 120 : 180, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24 * a, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.27);
    this._playFilteredNoise(now, 'bandpass', spit ? 700 : 2600, 2, 0.12 * a, 0.18);
  }

  // 외계인 비명 / 사망
  playScreech(distance = 0) {
    if (!this.ctx) return;
    const a = this._att(distance);
    if (a < 0.03) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(900 + Math.random() * 300, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.45);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16 * a, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(f); f.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.52);
  }

  // 시신이 바닥에 쓰러지는 둔탁한 소리
  playBodyFall(distance = 0) {
    if (!this.ctx) return;
    const a = this._att(distance);
    if (a < 0.04) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35 * a, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.2);
    this._playFilteredNoise(now, 'lowpass', 700, 0.7, 0.18 * a, 0.16);
  }

  // 사격장 강철 표적 피격음 (금속 '팅')
  playSteelPing(distance = 0) {
    if (!this.ctx) return;
    const a = Math.max(0.15, 1 / (1 + distance * 0.012));
    const now = this.ctx.currentTime + Math.min(0.9, distance / 340); // 소리 도달 지연
    [1180, 1730, 2650].forEach((fq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = fq * (0.97 + Math.random() * 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16 * a / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6 - i * 0.12);
      osc.connect(g); g.connect(this.masterGain);
      osc.start(now); osc.stop(now + 0.62);
    });
  }

  // 무전 송수신음 (짧은 잡음 + 삑)
  playRadio() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this._playFilteredNoise(now, 'bandpass', 2400, 1.5, 0.08, 0.12);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1350, now + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setValueAtTime(0.09, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now + 0.1); osc.stop(now + 0.2);
  }

  // 헬기 로터음 (지속시간 동안)
  playHelicopter(duration = 6) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const noise = this._noise(this.longNoiseBuffer);
    noise.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 300;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 11;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 0.12;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.18, now + 1.5);
    g.gain.setValueAtTime(0.18, now + Math.max(1.6, duration - 1.5));
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    lfo.connect(lfoG); lfoG.connect(g.gain);
    noise.connect(f); f.connect(g); g.connect(this.masterGain);
    noise.start(now); noise.stop(now + duration);
    lfo.start(now); lfo.stop(now + duration);
  }

  // 수송기 비행음
  playAircraft(duration = 7) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const noise = this._noise(this.longNoiseBuffer);
    noise.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.7;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = 62;
    const og = this.ctx.createGain(); og.gain.value = 0.05;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.22, now + duration * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.connect(f); f.connect(g);
    osc.connect(og); og.connect(g);
    g.connect(this.masterGain);
    noise.start(now); noise.stop(now + duration);
    osc.start(now); osc.stop(now + duration);
  }

  // 공습 편대 저공 통과: 멀리서 다가와 머리 위에서 최고조 → 도플러로 낮아지며 멀어짐
  playStrikeFlyover(ww2 = false, passAt = 3.5, duration = 7) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const end = now + duration;
    const peak = now + passAt;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.5, peak);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(this.masterGain);
    // 바람 · 기체 소음 (도플러로 밴드 이동)
    const noise = this._noise(this.longNoiseBuffer);
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(ww2 ? 700 : 1600, now);
    bp.frequency.linearRampToValueAtTime(ww2 ? 900 : 2400, peak);
    bp.frequency.exponentialRampToValueAtTime(ww2 ? 300 : 500, end);
    noise.connect(bp); bp.connect(g);
    noise.start(now); noise.stop(end);
    // 엔진: 프로펠러 왕복엔진의 둔탁한 맥동 / 제트 엔진의 고음 휘파람
    const freqs = ww2 ? [[78, 'sawtooth', 0.09], [156, 'square', 0.03]] : [[2600, 'sine', 0.025], [180, 'sawtooth', 0.05]];
    for (const [f0, type, amp] of freqs) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0 * 1.12, now);
      o.frequency.linearRampToValueAtTime(f0 * 1.06, peak - 0.2);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.84, peak + 0.6);
      o.frequency.setValueAtTime(f0 * 0.84, end);
      const og = ctx.createGain(); og.gain.value = amp;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = ww2 ? 900 : 4000;
      o.connect(lp); lp.connect(og); og.connect(g);
      o.start(now); o.stop(end);
    }
  }

  // 폭탄 낙하 휘파람
  playBombWhistle(dur = 0.9) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1500, now);
    o.frequency.exponentialRampToValueAtTime(520, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.07, now + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(this.masterGain);
    o.start(now); o.stop(now + dur + 0.02);
  }

  // 주변 전투음 업데이트 (매 프레임 호출)
  updateAmbient(dt) {
    if (!this.ctx) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 2.5 + Math.random() * 4.0;
      // 연속 사격음 2~5발
      const count = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < count; i++) {
        setTimeout(() => this.playDistantCombat(), i * (80 + Math.random() * 120));
      }
    }
  }
};
