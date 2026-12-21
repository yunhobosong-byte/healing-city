// =====================================================================
// 시간 · 달력 · 하늘 · 해/달 · 계절 · 날씨
//   하루 = 실제 24분 (실제 1초 = 게임 1분)
//   달력: 실제 달력 (한 달 28~31일, 윤년 포함).  2027년 3월 1일(월, 봄)에 시작
// =====================================================================
(function (HC) {
  'use strict';
  const DAYS_PER_MONTH = 30; // '몇 달' 같은 기간 계산용 평균값 (실제 달 길이는 HC.daysInMonth)
  // 시작일(day 0) = 2027-03-01 → day 번째 날의 실제 날짜
  const DATE0 = Date.UTC(2027, 2, 1);
  const dateOf = (day) => { const t = new Date(DATE0 + Math.floor(day) * 86400000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  HC.dateOf = dateOf;
  HC.daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const WEEK = ['월', '화', '수', '목', '금', '토', '일'];
  const SEASON_OF_MONTH = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  const SEASON_KO = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };

  HC.Clock = class {
    constructor() {
      this.minute = 7 * 60;   // 하루 중 분 (0~1440)
      this.day = 0;           // 시작부터 지난 날 수
      this.startYear = 2027; this.startMonth = 3;
      this.speed = 1;         // 게임 분 / 실제 초
      this.paused = false;
    }
    get _date() { if (this._dk !== this.day) { this._dk = this.day; this._dv = dateOf(this.day); } return this._dv; }
    get dayOfMonth() { return this._date.d; }
    get monthIndex() { return this._date.m - 1; } // 0=1월
    get month() { return this._date.m; }
    get year() { return this._date.y; }
    get daysInMonth() { return HC.daysInMonth(this._date.y, this._date.m); }
    get weekday() { return WEEK[this.day % 7]; }
    get isWeekend() { return this.day % 7 >= 5; }
    get season() { return SEASON_OF_MONTH[this.monthIndex]; }
    get seasonKo() { return SEASON_KO[this.season]; }
    get hour() { return this.minute / 60; }
    timeStr() { const h = Math.floor(this.minute / 60) % 24, m = Math.floor(this.minute % 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
    dateStr() { return `${this.year}년 ${this.month}월 ${this.dayOfMonth}일 (${this.weekday})`; }
    partOfDay() {
      const h = this.hour;
      if (h < 5) return '새벽'; if (h < 9) return '아침'; if (h < 12) return '오전'; if (h < 18) return '오후'; if (h < 21) return '저녁'; return '밤';
    }
    // 실제 dt 초만큼 진행. 날이 바뀌면 콜백
    tick(dt, onNewDay) {
      if (this.paused) return;
      this.minute += dt * this.speed;
      const cb = onNewDay || this.onNewDay; // 콜백 없이 advance() 해도 자정을 넘으면 하루 처리(월세·복권·자동 저장)
      while (this.minute >= 1440) { this.minute -= 1440; this.day++; if (cb) cb(this.day); }
    }
    // 특정 시각까지 건너뛰기 (잠자기 등). 지나간 날 수 반환
    skipTo(hour, onNewDay) {
      const target = hour * 60;
      let n = 0;
      if (target <= this.minute) { this.minute = target; this.day++; n = 1; const cb = onNewDay || this.onNewDay; if (cb) cb(this.day); }
      else this.minute = target;
      return n;
    }
    // 분 단위 진행 (일·요리·영화 등)
    advance(min, onNewDay) { this.tick(min / this.speed, onNewDay); }
    toJSON() { return { minute: this.minute, day: this.day }; }
    load(o) { if (o) { this.minute = o.minute; this.day = o.day; } }
  };
  HC.DAYS_PER_MONTH = DAYS_PER_MONTH;
  HC.SEASON_KO = SEASON_KO;

  // ---------------- 하늘 색 키프레임 (시각 → 천정색, 지평선색, 해빛색, 해빛세기, 주변광) ----------------
  const K = [
    [0.0, 0x070b1c, 0x141a33, 0x8aa0ff, 0.05, 0.16],
    [4.3, 0x0b1230, 0x1d2448, 0x8aa0ff, 0.05, 0.17],
    [5.4, 0x27306a, 0xe0866a, 0xffa070, 0.35, 0.3],
    [6.3, 0x4a78c4, 0xffc48a, 0xffd1a0, 0.8, 0.45],
    [8.0, 0x4f8fe0, 0xbfdcf5, 0xfff1dc, 1.15, 0.6],
    [12.0, 0x3d86e6, 0xc6e3fb, 0xffffff, 1.35, 0.68],
    [16.0, 0x4b8ade, 0xd7e4f0, 0xfff0d6, 1.2, 0.62],
    [17.8, 0x4a6fb8, 0xffb070, 0xffb27a, 0.85, 0.5],
    [18.8, 0x3a3f86, 0xff7a50, 0xff8a5a, 0.45, 0.38],
    [19.7, 0x1c1f4f, 0x6a4a7a, 0x9a90ff, 0.12, 0.24],
    [21.0, 0x0a0f26, 0x1a2140, 0x8aa0ff, 0.06, 0.17],
    [24.0, 0x070b1c, 0x141a33, 0x8aa0ff, 0.05, 0.16]
  ];
  const cA = new THREE.Color(), cB = new THREE.Color();
  function lerpCol(a, b, t, out) { cA.setHex(a); cB.setHex(b); return out.copy(cA).lerp(cB, t); }
  function sample(h) {
    let i = 0; while (i < K.length - 2 && K[i + 1][0] <= h) i++;
    const a = K[i], b = K[i + 1], t = HC.smooth(HC.clamp((h - a[0]) / (b[0] - a[0]), 0, 1));
    return { a, b, t };
  }

  HC.Sky = class {
    constructor(scene, renderer) {
      this.scene = scene;
      this.renderer = renderer;
      this.zenith = new THREE.Color(); this.horizon = new THREE.Color(); this.sunCol = new THREE.Color();
      // 하늘 돔 (세로 그라데이션 셰이더)
      const g = new THREE.SphereGeometry(1, 32, 16);
      this.uni = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, night: { value: 0 } };
      const m = new THREE.ShaderMaterial({
        uniforms: this.uni, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: [
          'uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; uniform float night; varying vec3 vP;',
          'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }',
          'void main(){ float y = max(vP.y, -0.05); float t = pow(clamp(y,0.0,1.0), 0.55);',
          ' vec3 c = mix(bot, top, t);',
          ' float sd = max(dot(normalize(vP), sunDir), 0.0);',
          ' c += sunCol * (pow(sd, 900.0) * 3.0 + pow(sd, 12.0) * 0.25) * (1.0 - night);',   // 해 + 햇무리
          ' vec3 md = -sunDir; float m = max(dot(normalize(vP), md), 0.0); c += vec3(0.9,0.95,1.0) * pow(m, 1400.0) * 1.6 * night;', // 달
          ' if (night > 0.01 && vP.y > 0.05) { vec2 g = floor(vP.xz / (vP.y + 0.35) * 260.0); float s = h(g); if (s > 0.9965) c += vec3(0.85) * night * (s - 0.9965) * 285.0; }', // 별
          ' gl_FragColor = vec4(c, 1.0); }'
        ].join('\n')
      });
      this.dome = new THREE.Mesh(g, m);
      this.dome.scale.setScalar(1800);
      this.dome.renderOrder = -10;
      this.dome.frustumCulled = false;
      scene.add(this.dome);

      this.hemi = new THREE.HemisphereLight(0xbfdcff, 0x5a6b4a, 0.6);
      scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight(0xffffff, 1.2);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      const sc = this.sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
      this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
      scene.add(this.sun); scene.add(this.sun.target);
      scene.fog = new THREE.Fog(0xc6e3fb, 120, 900);

      // 날씨 입자 (눈/비)
      this.weather = 'clear';
      const N = 4000, pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 80; pos[i * 3 + 1] = Math.random() * 40; pos[i * 3 + 2] = (Math.random() - 0.5) * 80; }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.9, depthWrite: false });
      this.rainMat = new THREE.PointsMaterial({ color: 0xaecbe8, size: 0.06, transparent: true, opacity: 0.6, depthWrite: false });
      this.precip = new THREE.Points(pg, this.snowMat);
      this.precip.visible = false; this.precip.frustumCulled = false;
      scene.add(this.precip);
      this.nightLevel = 0;
      this._season = null;
    }

    // 날마다 날씨 정하기
    rollWeather(season, rnd) {
      const r = rnd();
      if (season === 'winter') this.weather = r < 0.45 ? 'snow' : r < 0.55 ? 'cloudy' : 'clear';
      else if (season === 'summer') this.weather = r < 0.25 ? 'rain' : r < 0.4 ? 'cloudy' : 'clear';
      else this.weather = r < 0.15 ? 'rain' : r < 0.35 ? 'cloudy' : 'clear';
      return this.weather;
    }

    // 실내에서는 outdoor=false (하늘·해 숨김)
    update(dt, clock, focus, outdoor) {
      const h = clock.hour;
      const { a, b, t } = sample(h);
      lerpCol(a[1], b[1], t, this.zenith);
      lerpCol(a[2], b[2], t, this.horizon);
      lerpCol(a[3], b[3], t, this.sunCol);
      let sunI = HC.lerp(a[4], b[4], t), amb = HC.lerp(a[5], b[5], t);
      const cloudy = this.weather === 'clear' ? 0 : this.weather === 'cloudy' ? 0.45 : 0.6;
      if (cloudy) {
        const grey = new THREE.Color(0x8a95a5).multiplyScalar(0.35 + sunI * 0.5);
        this.zenith.lerp(grey, cloudy); this.horizon.lerp(grey, cloudy * 0.8);
        sunI *= 1 - cloudy * 0.7; amb *= 1 + cloudy * 0.15;
      }
      // 해 위치: 6시 동쪽에서 떠서 18시 서쪽으로
      const ang = (h - 6) / 12 * Math.PI;
      const sd = new THREE.Vector3(Math.cos(ang), Math.sin(ang), -0.35).normalize();
      const night = HC.clamp((0.12 - sd.y) / 0.3, 0, 1);
      this.nightLevel = night;
      this.uni.top.value.copy(this.zenith); this.uni.bot.value.copy(this.horizon);
      this.uni.sunDir.value.copy(sd); this.uni.sunCol.value.copy(this.sunCol); this.uni.night.value = night;

      this.dome.visible = outdoor;
      this.dome.position.copy(focus);
      // 빛: 밤에는 달빛(반대쪽)
      const ld = sd.y > -0.05 ? sd : sd.clone().negate();
      this.sun.position.copy(focus).addScaledVector(ld, 200);
      this.sun.target.position.copy(focus);
      this.sun.color.copy(this.sunCol);
      this.sun.intensity = outdoor ? Math.max(sunI, night * 0.12) : 0;
      this.sun.castShadow = outdoor && sunI > 0.12;
      this.hemi.color.copy(this.zenith).lerp(new THREE.Color(0xffffff), 0.45);
      this.hemi.groundColor.setHex(0x4a5240).lerp(this.horizon, 0.2);
      this.hemi.intensity = outdoor ? amb : 0;
      if (this.scene.fog) {
        this.scene.fog.color.copy(this.horizon);
        const fogFar = (this.weather === 'clear' ? 950 : this.weather === 'cloudy' ? 650 : 380) * (this.fogMul || 1);
        this.scene.fog.far = outdoor ? fogFar : 4000;
        this.scene.fog.near = outdoor ? 90 : 3000;
      }
      this.scene.background = this.horizon;

      // 강수
      const wet = outdoor && (this.weather === 'snow' || this.weather === 'rain');
      this.precip.visible = wet;
      if (wet) {
        this.precip.material = this.weather === 'snow' ? this.snowMat : this.rainMat;
        const P = this.precip.geometry.attributes.position, arr = P.array;
        const fall = this.weather === 'snow' ? 2.2 : 16, drift = this.weather === 'snow' ? 0.6 : 0;
        const tt = performance.now() * 0.001;
        for (let i = 0; i < P.count; i++) {
          arr[i * 3 + 1] -= fall * dt;
          if (drift) arr[i * 3] += Math.sin(tt + i) * drift * dt;
          if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] += 40;
        }
        P.needsUpdate = true;
        this.precip.position.set(focus.x, focus.y - 8, focus.z);
      }
    }

    // 월드 재질을 계절에 맞게
    applySeason(world, season) {
      if (!world || !world.seasonal) return;
      const S = world.seasonal;
      const leafCol = { spring: 0x9ccf5a, summer: 0x3f8f3a, autumn: 0xd9772b, winter: 0x8a8a7a }[season];
      const grassCol = { spring: 0x7cbf4e, summer: 0x4f9a3c, autumn: 0x9a9a4a, winter: 0xdfe6ea }[season];
      (S.leaf || []).forEach((m, i) => {
        if (!m) return;
        if (m.userData.base == null) m.userData.base = m.color.getHex();
        const c = new THREE.Color(leafCol);
        if (season === 'autumn' && i % 3 === 1) c.setHex(0xc23b22);
        if (season === 'autumn' && i % 3 === 2) c.setHex(0xe3b23c);
        m.color.copy(c);
        m.visible = season !== 'winter';
      });
      (S.blossom || []).forEach((o) => { if (o) o.visible = season === 'spring'; });
      (S.grass || []).forEach((m) => { if (m) m.color.setHex(grassCol); });
      if (S.snow) S.snow.visible = season === 'winter';
      (S.water || []).forEach((o) => { if (o) o.visible = season !== 'winter'; });
      (S.ice || []).forEach((o) => { if (o) o.visible = season === 'winter'; });
      world.frozen = season === 'winter';
      this._season = season;
    }

    // 밤 불빛 재질 (world.night)
    applyNight(world) {
      if (!world || !world.night) return;
      const n = this.nightLevel;
      const v = HC.clamp(n * 1.3 + (this.weather !== 'clear' ? 0.15 : 0), 0, 1);
      for (const m of world.night) if (m && m.emissive) m.emissiveIntensity = v * (m.userData.nightMax || 1);
    }
  };
})(window.HC);
