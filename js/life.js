// =====================================================================
// 생활 시스템: 상태 · 욕구 · 경제/주식 · 가방 · 차/배 · 반려동물 · 교통 · 낚시 · 저장
// 가게·은행·직업 등 건물별 화면은 services.js 가 HC.Life.prototype 에 덧붙임
// =====================================================================
(function (HC) {
  'use strict';
  const D = () => HC.DATA || {};
  const el = HC.el;

  // data.pets 의 size('s'|'m'|'l') · species → actors.js makePet 인자
  HC.petMesh = function (d) {
    d = d || {};
    const sz = typeof d.size === 'number' ? d.size : ({ s: 0.8, m: 1, l: 1.25 }[d.size] || 1);
    const sp = { guinea: 'hamster', ferret: 'cat', goldfish: 'turtle' }[d.species] || d.species || 'dog';
    return HC.makePet(sp, d.color != null ? d.color : 0xc49a6c, sz);
  };
  HC.PET_EMOJI = { dog: '🐶', cat: '🐱', rabbit: '🐰', guinea: '🐹', hamster: '🐹', parrot: '🦜', turtle: '🐢', hedgehog: '🦔', ferret: '🦦', goldfish: '🐠' };

  const POINT_LABEL = {
    door: (p) => `${p.name || '건물'} 들어가기`, exit: () => '밖으로 나가기', atm: () => 'ATM 사용', bus: (p) => `버스 타기 (${p.name || '정류장'})`,
    subway: (p) => `지하철 타기 (${p.name || '역'})`, gas: () => '주유하기', vending: () => '자판기', fish: () => '낚시하기', icefish: () => '얼음낚시',
    boat: () => '배 빌리기', ride: (p) => `${p.name || '놀이기구'} 타기`, bench: () => '앉아서 쉬기', sit: () => '앉기', view: () => '경치 구경하기',
    carlot: () => '주차장', cablecar: (p) => `${p.name || '케이블카'} 타기`, trail: (p) => p.name || '등산로', boatfish: () => '배 위에서 낚시하기'
  };

  HC.Life = class {
    constructor(game) { this.g = game; this.s = null; this.carMeshes = new Map(); }
    static readSave(slot) { return HC.store.read(slot || HC.store.slot || 1); }
    static pointLabel(p, g) {
      if (p.label) return p.label;
      if (p.kind === 'icefish' && !(g.world && g.world.frozen)) return '얼음이 얼면(겨울) 얼음낚시를 할 수 있어요';
      const f = POINT_LABEL[p.kind];
      return f ? f(p) : (p.name || '사용하기');
    }

    // ---------------- 새 게임 ----------------
    newGame(name, look) {
      const d = D();
      const H = (d.homes || {}).home_start || { name: '하루빌 원룸 302호', kind: 'oneroom', deposit: 5000000, rentMonthly: 450000 };
      this.s = {
        v: 2, name, look: Object.assign({}, look), age: 25,
        money: 50000000,
        bank: { savings: 0, deposits: [], installs: [], loan: 0, loanRate: 0, history: [] },
        stocks: {}, market: null, econ: null,
        bag: [{ id: this._firstItem(['water_500', 'water']), n: 2 }, { id: this._firstItem(['tri_kimbap_tuna', 'kimbap']), n: 1 },
          { id: (d.items || {}).m4a1 ? 'm4a1' : null, n: 1 }, { id: (d.items || {}).ammo_556 ? 'ammo_556' : null, n: 180 }].filter((x) => x.id), // 소총 + 탄약 (js/gun.js)
        gunMags: { m4a1: 30 },
        bagCap: 12, fridge: [], storage: [], portions: {},
        // 내부 id 는 'start_oneroom' 유지 (interiors · phone · services2 가 참조), 이름·월세·보증금은 data.homes.home_start
        homes: [{ id: 'start_oneroom', dataId: 'home_start', kind: H.kind || 'oneroom', name: H.name, rent: H.rentMonthly || 0, deposit: H.deposit || 0, owned: false, point: null }],
        home: 'start_oneroom', homeFurniture: { start_oneroom: HC.Life.DEFAULT_FURNITURE.slice() },
        cars: [], pets: [], clothes: [], outfit: {}, job: null, jobsDone: {}, skills: this._blankSkills(),
        edu: 'univ', certs: [], visa: null, insurance: [],
        hunger: 80, thirst: 80, energy: 90, mood: 70, health: 100,
        lotto: [], lottoHistory: [], lastDraw: -1, casinoChips: 0, passes: {}, memberships: {},
        messages: [], newsLog: [], diary: [], fishLog: {}, travel: null, worldId: 'korea', inside: null, pos: null,
        stats: { earned: 0, spent: 0, fish: 0, walks: 0, rides: 0, cooked: 0 }, created: Date.now(), lastSaveReal: 0
      };
      this.s.deposit = H.deposit || 0; // 원룸 보증금 (이미 냄)
      this._initMarket();
      this.g.sky.rollWeather(this.g.clock.season, Math.random);
      this.message('📱 하루 시티 생활 안내', `${name}님, ${H.name}에서 새 생활을 시작했어요!\n• 알바: 마트·편의점·카페 등 가게 안 "알바 신청" 카운터\n• 회사: 휴대폰(P) → 구인 앱에서 지원\n• 주식은 휴대폰 → 주식 앱, 복권은 편의점에서\n• 집 안의 달력·TV·컴퓨터·냉장고·옷장은 다가가서 E\n• 월세 ${HC.won(H.rentMonthly || 0)}는 매달 1일에 빠져나가요. (보증금 ${HC.won(H.deposit || 0)})`);
      this.applyOutfit();
    }
    _blankSkills() { const o = {}; for (const k in (D().skills || {})) o[k] = 0; return o; }
    _firstItem(ids) { const it = D().items || {}; for (const i of ids) if (it[i]) return i; const all = Object.keys(it).filter((k) => it[k].use && (it[k].use.thirst || it[k].use.hunger)); return all[0] || null; }

    load(save) {
      this.s = save;
      this._migrate();
      this.g.clock.load(save.clock);
      if (save.weather) this.g.sky.weather = save.weather;
      if (!this.s.market) this._initMarket();
      this.applyOutfit();
    }
    // 예전 저장(v1) → 데이터 키에 맞추기
    _migrate() {
      const s = this.s;
      const sk = Object.assign(this._blankSkills(), s.skills || {});
      const MOVE = { cook: 'cooking', knowledge: 'typing' };
      for (const k in MOVE) if (sk[k] != null) { sk[MOVE[k]] = (sk[MOVE[k]] || 0) + sk[k]; delete sk[k]; }
      delete sk.music;
      s.skills = sk;
      if (typeof s.edu !== 'string') { s.certs = s.certs || []; if (Array.isArray(s.edu) && s.edu.includes('운전면허') && !s.certs.includes('cert_driver')) s.certs.push('cert_driver'); s.edu = 'univ'; }
      s.certs = s.certs || []; s.insurance = s.insurance || []; s.portions = s.portions || {};
      s.bank.installs = s.bank.installs || [];
      if (s.lastDraw == null) s.lastDraw = -1;
      const F = D().furniture || {};
      for (const h in s.homeFurniture || {}) s.homeFurniture[h] = s.homeFurniture[h].map((id) => F[id] ? id : ({ desk_laptop: 'pc_laptop', wardrobe_basic: 'wardrobe_hanger' }[id] || null)).filter(Boolean);
      for (const c of s.cars || []) if (!c.fuelType) c.fuelType = c.ev ? 'electric' : c.diesel ? 'diesel' : (((D().cars || {})[c.id] || {}).fuel || 'gasoline');
      s.v = 2;
    }

    // ---------------- 공통 도우미 ----------------
    // 요일 번호 (data 규약: 0=일 ~ 6=토). clock.day % 7: 0=월 … 6=일
    wdNum() { return (this.g.clock.day % 7 + 1) % 7; }
    skillName(k) { const S = D().skills || {}; return (S[k] && S[k].name) || k; }
    addSkill(k, v) { if (!k) return; this.s.skills[k] = Math.round(((this.s.skills[k] || 0) + v) * 10) / 10; }
    homeRec() { return this.s.homes.find((h) => h.id === this.s.home) || this.s.homes[0] || null; }
    // 지금 사는 집 가구 (data.furniture 객체 배열)
    furniture() { const F = D().furniture || {}; return (this.s.homeFurniture[this.s.home] || []).map((id) => F[id] && Object.assign({ id }, F[id])).filter(Boolean); }
    bestFurn(kind) { let b = null; for (const f of this.furniture()) if (f.kind === kind && (!b || (f.tier || 1) > (b.tier || 1))) b = f; return b; }
    hasTool(tool) { if (!tool || tool === 'none') return true; return this.furniture().some((f) => f.tool === tool || f.kind === tool); }
    furnFx(key) { let v = 0; for (const f of this.furniture()) if (f.fx && typeof f.fx[key] === 'number') v += f.fx[key]; return v; }
    eduOrder(id) { const E = D().education || {}; return (E[id] && E[id].order) || 0; }
    hasCert(id) { return (this.s.certs || []).includes(id); }
    certName(id) { const C = D().certs || {}; return (C[id] && C[id].name) || id; }
    save() {
      const g = this.g, s = this.s;
      s.clock = g.clock.toJSON();
      s.weather = g.sky.weather;
      s.worldId = g.worldId;
      s.inside = g.interior ? g.interior.pointId : null;
      s.waypoint = g.waypoint && g.waypoint.id ? { id: g.waypoint.id, world: g.worldId } : null;
      let p = g.pos;
      if (g.vehicle && g.vehicle.kind === 'boat') {
        // 배는 저장하지 않음 → 이어하기는 가장 가까운 선착장에서
        const vp = g.vehicle.mesh.position;
        const dock = (g.world.points || []).filter((q) => q.kind === 'boat').sort((a, b) => Math.hypot(a.x - vp.x, a.z - vp.z) - Math.hypot(b.x - vp.x, b.z - vp.z))[0];
        p = dock ? { x: dock.x, y: dock.y || 0, z: dock.z } : vp;
      } else if (g.vehicle && g.vehicle.mesh && g._exitSpot) { const e = g._exitSpot(g.vehicle.mesh); p = { x: e.x, y: g.vehicle.mesh.position.y, z: e.z }; }
      s.pos = { x: p.x, y: p.y, z: p.z, rotY: g.yaw + Math.PI };
      s.dateStr = g.clock.dateStr();
      s.lastSaveReal = Date.now();
      s.walking = g.pets.map((p) => p.uid); // 산책 중인 반려동물
      for (const c of s.cars) { const m = this.carMeshes.get(c.uid); if (m && (!g.vehicle || g.vehicle.mesh !== m)) c.at = { world: c.at ? c.at.world : g.worldId, x: m.position.x, z: m.position.z, rotY: m.rotation.y }; if (g.vehicle && g.vehicle.mesh === m) c.at = { world: g.worldId, x: m.position.x, z: m.position.z, rotY: m.rotation.y }; }
      if (!HC.store.slot) HC.store.slot = HC.store.firstEmpty() || 1;
      const err = HC.store.write(HC.store.slot, s);
      if (err) { this.g.ui.toast('저장 실패: ' + err); return false; }
      return true;
    }

    // ---------------- 돈 ----------------
    pay(amount, why) {
      amount = Math.round(amount);
      if (this.s.money < amount) { this.g.ui.toast(`돈이 부족해요 (${HC.won(amount)} 필요)`); return false; }
      this.s.money -= amount; this.s.stats.spent += amount;
      if (amount > 0 && HC.sound) HC.sound.play('cash');
      if (why) this._log(-amount, why);
      return true;
    }
    earn(amount, why) { amount = Math.round(amount); if (amount > 0 && HC.sound) HC.sound.play('coin'); this.s.money += amount; this.s.stats.earned += Math.max(0, amount); if (why) this._log(amount, why); }
    _log(amt, why) { const h = this.s.bank.history; h.unshift({ d: this.g.clock.dateStr(), t: this.g.clock.timeStr(), amt, why }); if (h.length > 80) h.length = 80; }
    message(title, body) { if (HC.sound && this.g.state === 'play') HC.sound.play('notify'); this.s.messages.unshift({ title, body, d: this.g.clock.dateStr(), read: false }); if (this.s.messages.length > 60) this.s.messages.length = 60; }

    // ---------------- 욕구 ----------------
    update(dt) {
      const s = this.s; if (!s) return;
      const gm = dt * this.g.clock.speed; // 지난 게임 분
      s.hunger = HC.clamp(s.hunger - gm * 0.035, 0, 100);
      s.thirst = HC.clamp(s.thirst - gm * 0.045, 0, 100);
      s.energy = HC.clamp(s.energy - gm * 0.028 * (this._running ? 2.2 : 1), 0, 100);
      if (s.hunger < 10 || s.thirst < 10) s.mood = HC.clamp(s.mood - gm * 0.05, 0, 100);
      else s.mood += (55 - s.mood) * gm * 0.0006;
      // 추위/더위: 옷 보온
      if (!this.g.interior) {
        const warm = this.warmth(), need = { winter: 2, autumn: 1, spring: 1, summer: 0 }[this.g.clock.season];
        if (warm < need) { s.mood = HC.clamp(s.mood - gm * 0.03 * (need - warm), 0, 100); if (!this._coldT || performance.now() - this._coldT > 60000) { this._coldT = performance.now(); this.g.ui.toast('🥶 추워요… 따뜻한 옷을 입으세요 (집 옷장/옷가게)', 3); } }
        if (this.g.clock.season === 'summer' && warm >= 2) { s.mood = HC.clamp(s.mood - gm * 0.03, 0, 100); if (!this._hotT || performance.now() - this._hotT > 60000) { this._hotT = performance.now(); this.g.ui.toast('🥵 너무 더워요… 가벼운 옷으로 갈아입으세요', 3); } }
      }
      if (s.energy <= 0 && !this._fainting) this._faint();
      if ((s.hunger <= 0 || s.thirst <= 0) && !this._warnT) { this._warnT = 1; this.g.ui.toast('⚠️ 배고프거나 목말라요! 뭔가 먹어야 해요 (Tab 가방)', 4); }
      if (s.hunger > 5 && s.thirst > 5) this._warnT = 0;
      if (this._activity) this._activity.update(dt);
      if (this._bus) this.updateBus(dt);
      if (this.checkLotto) this.checkLotto();
    }
    warmth() { let w = 0; const C = D().clothes || {}; for (const id of Object.values(this.s.outfit || {})) if (id && C[id]) w += C[id].warm || 0; return Math.min(4, w); }
    speedMul() { const s = this.s; return s.energy < 20 ? 0.75 : s.mood > 80 ? 1.08 : 1; }
    onMove(dt, speed, run, swim) { this._running = run && speed > 3; if (swim) this.s.energy = Math.max(0, this.s.energy - dt * 0.3); }
    relax() { this.g.ui.toast('잠시 앉아 쉬어요… (움직이면 일어나요)'); this.s.mood = Math.min(100, this.s.mood + 3); }
    _faint() {
      this._fainting = true;
      this.g.ui.fade(() => {
        const bill = 150000;
        this.s.money -= bill;
        this.s.energy = 60; this.s.hunger = Math.max(this.s.hunger, 40); this.s.thirst = Math.max(this.s.thirst, 40);
        this.g.clock.advance(8 * 60, (d) => this.onNewDay(d));
        this.message('🏥 병원', `너무 지쳐서 쓰러졌어요. 병원에서 8시간 쉬었어요. 병원비 ${HC.won(bill)}`);
        this.g.ui.toast(`쓰러져서 병원에 실려 갔어요… 병원비 ${HC.won(bill)}`, 5);
        this._fainting = false;
      }, '쓰러졌어요…');
    }
    // 음식/물건 사용
    useItem(id) {
      const it = (D().items || {})[id]; if (!it) return false;
      const u = it.use || {};
      const s = this.s;
      if (HC.sound) HC.sound.play(u.thirst && !u.hunger ? 'drink' : u.hunger ? 'eat' : 'click');
      if (u.hunger) s.hunger = HC.clamp(s.hunger + u.hunger, 0, 100);
      if (u.thirst) s.thirst = HC.clamp(s.thirst + u.thirst, 0, 100);
      if (u.energy) s.energy = HC.clamp(s.energy + u.energy, 0, 100);
      if (u.mood) s.mood = HC.clamp(s.mood + u.mood, 0, 100);
      if (u.health) s.health = HC.clamp(s.health + u.health, 0, 100);
      if (u.bag) { s.bagCap = Math.max(s.bagCap, 12 + u.bag); this.g.ui.toast(`🎒 가방이 커졌어요 (${s.bagCap}칸)`); return true; }
      if (it.fx && it.fx.bag) s.bagCap = Math.max(s.bagCap, 12 + it.fx.bag);
      return true;
    }

    // ---------------- 가방 ----------------
    bagUsed() { const it = D().items || {}; let w = 0; for (const b of this.s.bag) w += (it[b.id] ? (it[b.id].w == null ? 1 : it[b.id].w) : 1) * b.n; return Math.round(w * 10) / 10; }
    bagCount(id) { const b = this.s.bag.find((x) => x.id === id); return b ? b.n : 0; }
    addBag(id, n, silent) {
      n = n || 1;
      const it = (D().items || {})[id];
      const w = it ? (it.w == null ? 1 : it.w) : 1;
      if (this.bagUsed() + w * n > this.s.bagCap + 1e-6) { if (!silent) this.g.ui.toast(`가방이 꽉 찼어요 (${this.bagUsed()}/${this.s.bagCap}칸)`); return false; }
      const b = this.s.bag.find((x) => x.id === id);
      if (b) b.n += n; else this.s.bag.push({ id, n });
      return true;
    }
    takeBag(id, n) {
      n = n || 1;
      const b = this.s.bag.find((x) => x.id === id);
      if (!b || b.n < n) return false;
      b.n -= n; if (b.n <= 0) this.s.bag.splice(this.s.bag.indexOf(b), 1);
      return true;
    }
    openBag() {
      const ui = this.g.ui, it = D().items || {};
      ui.open({
        id: 'bag', title: '🎒 가방', sub: `${this.bagUsed()} / ${this.s.bagCap}칸 · ${HC.won(this.s.money)}`,
        render: (b, p) => {
          p.setSub(`${this.bagUsed()} / ${this.s.bagCap}칸 · 현금 ${HC.won(this.s.money)}`);
          if (!this.s.bag.length) { b.innerHTML = '<p class="empty">가방이 비어 있어요. 마트·편의점에서 물건을 사 보세요.</p>'; return; }
          const grid = el('div', 'grid');
          for (const x of this.s.bag.slice()) {
            const d = it[x.id] || { name: x.id, emoji: '📦' };
            const c = el('div', 'card');
            c.innerHTML = `<div class="em">${d.emoji || '📦'}</div><div class="nm">${d.name}</div><div class="ds">${d.desc || ''}</div><div class="qty">×${x.n}</div>`;
            const row = el('div', 'btnrow');
            if (d.use && (d.use.hunger || d.use.thirst || d.use.energy || d.use.mood || d.use.health || d.use.bag)) {
              const u = el('button', 'btn small primary', d.use.hunger ? '먹기' : d.use.thirst ? '마시기' : '쓰기');
              u.onclick = () => { if (this.takeBag(x.id)) { this.useItem(x.id); ui.toast(`${d.emoji || ''} ${d.name} ${d.use.hunger ? '먹었어요' : d.use.thirst ? '마셨어요' : '사용했어요'}`); p.refresh(); } };
              row.appendChild(u);
            }
            if (d.gun && HC.Gun) { // 총 꺼내기/넣기 (js/gun.js)
              const gun = HC.Gun.of(this.g), on = gun.equipped && gun.item === x.id;
              const q = el('button', 'btn small primary', on ? '넣기' : '꺼내기');
              q.onclick = () => { ui.closeAll(); gun.toggleItem(x.id); };
              row.appendChild(q);
            }
            if (d.learn) {
              const r = el('button', 'btn small primary', '1시간 읽기');
              r.onclick = () => { ui.closeAll(); this._activityTimer(`📖 ${d.name} 읽는 중`, 60, () => { const g = []; for (const k in d.learn) { this.addSkill(k, d.learn[k]); g.push(`${this.skillName(k)} +${d.learn[k]}`); } ui.toast(`📖 공부했어요! ${g.join(' · ')}`, 4); }); };
              row.appendChild(r);
            }
            if (this.g.interior && this.g.interior.isHome) {
              const f = el('button', 'btn small', '냉장고/수납장에');
              f.onclick = () => { if (this.takeBag(x.id)) { this._store(x.id); p.refresh(); } };
              row.appendChild(f);
            }
            const t = el('button', 'btn small', '버리기');
            t.onclick = () => { this.takeBag(x.id); p.refresh(); };
            row.appendChild(t);
            c.appendChild(row);
            grid.appendChild(c);
          }
          b.appendChild(grid);
        }
      });
    }
    // 냉장고 칸 수 = 가구 fx.slots (냉장고 없으면 0 → 수납장으로)
    fridgeCap() { const f = this.bestFurn('fridge'); return f ? (f.fx.slots || 20) : 0; }
    fridgeUsed() { return this.s.fridge.reduce((a, x) => a + x.n, 0); }
    isFridgeItem(id) { const it = (D().items || {})[id] || {}; return !!(it.cat && /food|drink|ingredient|meal|fish/.test(it.cat)); }
    _store(id) {
      const box = this.isFridgeItem(id) && this.fridgeUsed() < this.fridgeCap() ? this.s.fridge : this.s.storage;
      const b = box.find((x) => x.id === id); if (b) b.n++; else box.push({ id, n: 1 });
    }

    // ---------------- 경제 · 주식 ----------------
    _initMarket() {
      const st = D().stocks || {};
      const e = (D().economy || {});
      this.s.econ = { index: 100, growth: e.baseGrowth != null ? e.baseGrowth : 0.02, rate: e.interest != null ? e.interest : 0.025, mood: 0, event: null, events: [],
        homeMul: 1, fuelMul: 1, flightMul: 1, priceMul: 1, hist: [100] };
      this.s.market = {};
      for (const id in st) {
        const p = st[id].price || 10000;
        this.s.market[id] = { p, open: p, hist: [p], day: [p] };
      }
    }
    // 오늘 종목 하나의 하루 기대 수익률 (경기 + 이벤트 섹터 영향)
    _stockDrift(id) {
      const S = (D().stocks || {})[id] || {}, E = this.s.econ, ec = D().economy || {};
      let d = ((ec.marketReturn || 0.07) / 365 + E.mood * 0.0015) * (S.beta || 1);
      const DPM = HC.DAYS_PER_MONTH;
      for (const ev of E.events || []) {
        const span = Math.max(1, (ev.months || 1) * DPM);
        const sec = ev.sectors || {};
        d += ((sec[S.sector] || 0) + (sec.all || 0) + ((ev.stocks || {})[id] || 0)) / span;
      }
      return d;
    }
    // 매 게임 시간(장중) 조금씩, 날마다 크게
    _tickMarket(hours) {
      const st = D().stocks || {}, M = this.s.market;
      const h = this.g.clock.hour;
      if (this.g.clock.isWeekend || h < 9 || h > 15.5) return;
      for (const id in M) {
        const S = st[id]; if (!S) continue;
        const m = M[id];
        const drift = this._stockDrift(id) * hours / 6.5;
        const n = (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
        m.p = Math.max(100, m.p * Math.exp(drift + n * (S.vol || 0.02) * Math.sqrt(hours / 6.5)));
        m.p = Math.round(m.p / (m.p > 100000 ? 100 : m.p > 10000 ? 50 : 10)) * (m.p > 100000 ? 100 : m.p > 10000 ? 50 : 10);
        m.day.push(m.p); if (m.day.length > 40) m.day.shift();
      }
    }
    _newEconDay() {
      const E = this.s.econ, ec = D().economy || {}, c = this.g.clock;
      E.events = E.events || [];
      // 경기 순환(사인파) + 잔물결
      const cyc = ec.cycle || { periodMonths: 42, amplitude: 0.04 };
      const months = c.day / HC.DAYS_PER_MONTH;
      const wave = Math.sin(months / cyc.periodMonths * Math.PI * 2) * (cyc.amplitude || 0.04) * 25; // ±1 정도
      E.mood = HC.clamp(E.mood * 0.85 + wave * 0.15 + (Math.random() - 0.5) * 0.5 + (E.growth || 0.02) * 2, -2.5, 2.5);
      // 진행 중인 이벤트
      for (const ev of E.events.slice()) if (--ev.left <= 0) E.events.splice(E.events.indexOf(ev), 1);
      // 매달 1일: 새 이벤트 (prob = 매달 시작 확률)
      if (c.dayOfMonth === 1) {
        E.homeMul *= 1 + (ec.homeGrowth || 0.035) / 12;
        E.priceMul *= 1 + (ec.inflation || 0.02) / 12;
        let started = 0;
        for (const x of ec.events || []) {
          if (started >= 2) break;
          if (x.season && x.season !== c.season) continue;
          if (E.events.some((e) => e.id === x.id)) continue;
          if (Math.random() >= (x.prob || 0)) continue;
          started++;
          const ev = { id: x.id, name: x.name, desc: x.desc, months: x.months || 1, left: (x.months || 1) * HC.DAYS_PER_MONTH, sectors: x.sectors || {}, stocks: x.stocks || null, fuel: x.fuel || 0, flight: x.flight || 0, fx: x.fx || 0, crowd: x.crowd || 0, jobs: x.jobs || 0 };
          E.events.push(ev);
          if (x.rate) { const rr = ec.rateRange || [0.01, 0.05]; E.rate = HC.clamp((E.rate || 0.025) + x.rate, rr[0], rr[1]); }
          if (x.homes) E.homeMul *= 1 + x.homes;
          if (x.prices) E.priceMul *= 1 + x.prices;
          if (x.cash) { this.earn(x.cash, x.name); }
          const sv = Object.values(x.sectors || {}); const avg = sv.length ? sv.reduce((a, b) => a + b, 0) / sv.length : 0;
          E.mood = HC.clamp(E.mood + avg * 6, -2.5, 2.5);
          this.message('📰 경제 뉴스', `${x.name}\n${x.desc || ''}${x.cash ? `\n소비 쿠폰 ${HC.won(x.cash)}을 받았어요!` : ''}`);
          this.s.newsLog.unshift({ d: c.dateStr(), t: x.name }); if (this.s.newsLog.length > 30) this.s.newsLog.length = 30;
        }
      }
      E.event = E.events.length ? E.events[E.events.length - 1] : null;
      E.fuelMul = 1 + E.events.reduce((a, e) => a + (e.fuel || 0), 0);
      E.flightMul = 1 + E.events.reduce((a, e) => a + (e.flight || 0), 0);
      E.index = Math.max(40, E.index * (1 + E.mood * 0.006 + (Math.random() - 0.5) * 0.004));
      E.hist.push(Math.round(E.index * 10) / 10); if (E.hist.length > 60) E.hist.shift();
      for (const id in this.s.market) { const m = this.s.market[id]; m.open = m.p; m.hist.push(m.p); if (m.hist.length > 60) m.hist.shift(); m.day = [m.p]; }
      // 배당 (data.bank.dividendMonths 의 1일, 연 배당률을 나눠서)
      const dm = (D().bank || {}).dividendMonths || [4, 8];
      if (c.dayOfMonth === 1 && dm.includes(c.month)) {
        let div = 0; const st = D().stocks || {};
        for (const id in this.s.stocks) { const h = this.s.stocks[id]; const S = st[id]; if (S && S.div && h.qty) div += h.qty * this.s.market[id].p * S.div / dm.length; }
        if (div > 0) { this.earn(div, '주식 배당금'); this.message('💹 배당금', `보유 주식 배당금 ${HC.won(div)}이 들어왔어요.`); }
      }
    }

    // ---------------- 하루 바뀜 ----------------
    onNewDay(day) {
      const s = this.s, c = this.g.clock, B = D().bank || {};
      this._newEconDay();
      this.g.sky.rollWeather(c.season, Math.random);
      // 회원권(일수) 하루씩 줄이기
      for (const k in s.memberships) if (s.memberships[k] > 0) s.memberships[k]--;
      // 월세 · 관리비 · 보험 (매달 1일)
      if (c.dayOfMonth === 1) {
        let cost = 0;
        const G = D().gas || {}, HP = (D().hospital || {}).insurance || {};
        for (const h of s.homes) cost += h.owned ? (h.upkeep || 150000) : (h.rent || 0);
        for (const p of s.pets) cost += ((D().pets || {})[p.id] || {}).monthly || 80000;
        for (const car of s.cars) cost += car.insurance || Math.round(((G.insuranceYear || {})[car.shape] || 1000000) / 12);
        for (const id of s.insurance || []) { const pl = (HP.privatePlans || []).find((x) => x.id === id); if (pl) cost += pl.monthly || 0; }
        if (cost) {
          s.money -= cost;
          this._log(-cost, '월세·관리비·보험·반려동물비');
          this.message('🏠 이번 달 고정비', `월세·관리비·자동차 보험·반려동물·보험료로 ${HC.won(cost)}이 빠져나갔어요.`);
        }
        // 대출 이자 (연 금리 / 12)
        if (s.bank.loan > 0) { const lr = s.bank.loanRate || (((B.loans || [])[0] || {}).rate) || 0.052; const it = Math.round(s.bank.loan * lr / 12); s.money -= it; this._log(-it, '대출 이자'); }
        // 적금 납입
        for (const ins of s.bank.installs || []) if (ins.paid < ins.months) {
          const from = s.bank.savings >= ins.monthly ? 'savings' : 'money';
          if (from === 'savings') s.bank.savings -= ins.monthly; else s.money -= ins.monthly;
          ins.amt += ins.monthly; ins.paid++;
        }
        // 회사 월급
        if (s.job && s.job.kind === 'company' && s.job.daysWorked > 0) this.paySalary();
      }
      // 보통예금 이자(매일 조금 — 연 이율을 게임 1년 = 12달 × 7일로 나눔) · 정기예금/적금 만기
      const rate = (B.savings && B.savings.rate != null) ? B.savings.rate : 0.001;
      if (s.bank.savings > 0) s.bank.savings += Math.floor(s.bank.savings * rate / (HC.DAYS_PER_MONTH * 12));
      for (const dpo of s.bank.deposits.slice()) if (day >= dpo.end) {
        const amt = Math.round(dpo.amt * (1 + dpo.rate * dpo.months / 12));
        s.bank.savings += amt; s.bank.deposits.splice(s.bank.deposits.indexOf(dpo), 1);
        this.message('🏦 정기예금 만기', `${HC.won(dpo.amt)} ${dpo.name || '정기예금'}이 만기되어 ${HC.won(amt)}이 통장에 들어왔어요.`);
      }
      for (const ins of (s.bank.installs || []).slice()) if (ins.paid >= ins.months) {
        // 적금 이자: 납입 기간 평균 잔액 기준(≈ 절반)
        const amt = Math.round(ins.amt * (1 + ins.rate * ins.months / 12 / 2));
        s.bank.savings += amt; s.bank.installs.splice(s.bank.installs.indexOf(ins), 1);
        this.message('🏦 적금 만기', `${ins.name} 만기! ${HC.won(amt)}이 통장에 들어왔어요.`);
      }
      // 반려동물 상태
      for (const p of s.pets) { p.hunger = Math.max(0, (p.hunger == null ? 80 : p.hunger) - 35); p.happy = Math.max(0, (p.happy == null ? 70 : p.happy) - (p.walked ? 5 : 20)); p.walked = false; }
      // 헬스 안 하면 체력 스킬 감소
      const gym = D().gym || {};
      if (gym.fitnessDecayPerDay && s.lastWorkout !== day - 1 && (s.skills.fitness || 0) > 0) s.skills.fitness = Math.max(0, s.skills.fitness - gym.fitnessDecayPerDay);
      // 복권 추첨 (자는 동안 지나간 추첨 포함)
      if (this.checkLotto) this.checkLotto(day - 1);
      // 행사
      if (this.checkFestival) this.checkFestival();
      if (this.onDayJob) this.onDayJob();
      // 자동 저장 (아침)
      setTimeout(() => { if (this.g.state === 'play') { this.save(); } }, 50);
      this.g.ui.toast(`🌅 ${c.dateStr()} · ${c.seasonKo} · ${{ clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' }[this.g.sky.weather]}`, 4);
    }

    // ---------------- 장소 ----------------
    placeName() {
      const W = this.g.world; if (!W || !W.points) return '';
      if (W.placeName) return W.placeName(this.g.pos.x, this.g.pos.z);
      return '';
    }
    canEnter(p) {
      const t = p.data && p.data.type;
      const fe = this.festival && this.festival.effect;
      if (fe && fe.closed && fe.closed.includes(t)) { this.g.ui.toast(`🎉 ${this.festival.name} 휴무예요. 다음에 다시 오세요`); return false; }
      if (t === 'house' && p.data.houseId && !this.ownsHome(p.data.houseId)) {
        // 남의 집: 부동산 매물이면 구경 가능
        this.g.ui.toast('다른 사람의 집이에요. 부동산에서 매물을 확인해 보세요.');
        return false;
      }
      const wid = this.g.worldId || 'korea';
      const mine = (h) => h.point === p.id && (h.world || 'korea') === wid;
      if (t === 'oneroom' && wid !== 'korea' && !this.s.homes.some(mine)) {
        this.g.ui.toast('세입자만 들어갈 수 있어요. 현지 부동산에서 방을 구해 보세요.');
        return false;
      }
      if (t === 'apt' && p.data && !this.s.homes.some(mine)) {
        this.g.ui.toast('아파트 주민만 들어갈 수 있어요. 부동산에서 집을 구해 보세요.');
        return false;
      }
      return true;
    }
    ownsHome(houseId) { return this.s.homes.some((h) => h.houseId === houseId || h.id === houseId); }
    onEnter(point, it) { this.s.visited = this.s.visited || {}; this.s.visited[point.id] = (this.s.visited[point.id] || 0) + 1; }

    // ---------------- 바깥 상호작용 ----------------
    usePoint(p) {
      const k = p.kind;
      if (this.services && this.services[k]) return this.services[k].call(this, p);
      if (typeof this['use_' + k] === 'function') return this['use_' + k](p);
      this.g.ui.toast(p.name || '아직 준비 중이에요');
    }

    // 버스 · 지하철: 같은 종류 정류장 목록에서 목적지 선택
    // 버스: 목적지를 고르면 정류장에서 기다림 → 버스가 길을 따라 달려와 서면 탑승
    use_bus(p) {
      const fare = (((D().transit || {}).bus || {}).fare || 1500);
      if (this._bus && this._bus.stop === p) { this.g.ui.toast(`🚌 ${this._bus.line}번 버스를 기다리는 중이에요`); return; }
      this._transit(p, 'bus', fare, '🚌 버스', 3.5, (q, min) => this._waitBus(p, q, min, fare));
    }
    _waitBus(stop, dest, min, fare) {
      const g = this.g, W = g.world;
      this._cancelBus();
      // 정류장에서 가장 가까운 도로 · 정류장 쪽 차선
      let best = null, bd = 1e9;
      for (const r of W.roads || []) {
        const dx = r.x1 - r.x0, dz = r.z1 - r.z0, L2 = dx * dx + dz * dz || 1, t = HC.clamp(((stop.x - r.x0) * dx + (stop.z - r.z0) * dz) / L2, 0, 1);
        const d = Math.hypot(r.x0 + dx * t - stop.x, r.z0 + dz * t - stop.z);
        if (d < bd) { bd = d; best = { r, t }; }
      }
      if (!best || bd > 25) { this._transitGo(dest, min, '🚌 버스'); return; } // 도로가 없으면 바로 이동
      const r = best.r, Lr = Math.hypot(r.x1 - r.x0, r.z1 - r.z0), ux0 = (r.x1 - r.x0) / Lr, uz0 = (r.z1 - r.z0) / Lr;
      const cx = r.x0 + (r.x1 - r.x0) * best.t, cz = r.z0 + (r.z1 - r.z0) * best.t;
      const nx = stop.x - cx, nz = stop.z - cz, nl = Math.hypot(nx, nz) || 1;
      // 정류장이 오른쪽에 오도록 진행 방향 (우측 통행)
      let ux = ux0, uz = uz0; if ((-uz) * nx + ux * nz < 0) { ux = -ux; uz = -uz; }
      const off = Math.max(1.8, (r.w || 8) / 2 - 1.6);
      const sx = cx + nx / nl * off, sz = cz + nz / nl * off;           // 버스가 서는 곳
      const wait = 12 + Math.floor(Math.random() * 25);                  // 도착까지 실제 초
      const lines = [101, 143, 270, 360, 472, 503, 6011, 7016];
      const line = lines[Math.floor(Math.random() * lines.length)];
      const mesh = HC.makeCar('bus', [0x16a34a, 0x2563eb, 0xdc2626][line % 3]);
      mesh.visible = false; g.scene.add(mesh);
      this._bus = { stop, dest, min, fare, line, mesh, sx, sz, ux, uz, wait, t: 0, phase: 'coming', speed: 10, dist: 0 };
      g.ui.toast(`🚌 ${line}번 버스 → ${dest.name || ''} · 약 ${wait}초 뒤 도착해요. 정류장에서 기다리세요`, 5);
    }
    _cancelBus(msg) {
      const b = this._bus; if (!b) return;
      if (b.mesh) { b.mesh.parent && b.mesh.parent.remove(b.mesh); }
      this._bus = null; HC.$('activity').classList.add('hidden');
      if (msg) this.g.ui.toast(msg);
    }
    updateBus(dt) {
      const b = this._bus, g = this.g; if (!b) return;
      if (g.interior || g.vehicle) { this._cancelBus('🚌 버스 기다리기를 그만뒀어요'); return; }
      if (Math.hypot(g.pos.x - b.stop.x, g.pos.z - b.stop.z) > 14) { this._cancelBus('🚌 정류장을 떠나서 버스를 놓쳤어요'); return; }
      b.t += dt;
      const bar = HC.$('activity'); bar.classList.remove('hidden');
      const left = Math.max(0, Math.ceil(b.wait - b.t));
      bar.innerHTML = b.phase === 'coming' ? `<span>🚌 ${b.line}번 버스 · ${b.dest.name || ''} 방면</span><small>${left > 0 ? `도착까지 약 ${left}초` : '곧 도착'} · 정류장을 떠나면 취소</small>` : `<span>🚌 ${b.line}번 버스가 도착했어요!</span><small>타는 중…</small>`;
      const m = b.mesh, rot = Math.atan2(b.ux, b.uz);
      if (b.phase === 'coming') {
        // 남은 시간만큼 뒤에서 출발해 감속하며 정류장에 섬
        const remain = Math.max(0, b.wait - b.t), back = remain < 14 ? remain * remain * 0.55 + remain * 1.2 : 1e9;
        if (back < 140) { m.visible = true; m.position.set(b.sx - b.ux * back, 0.02, b.sz - b.uz * back); m.rotation.y = rot; for (const w of m.userData.wheels || []) w.children.forEach((q) => { q.rotation.x += dt * (remain * 1.1 + 1.2) / 0.45; }); }
        if (remain <= 0) { b.phase = 'stopped'; b.t2 = 0; m.position.set(b.sx, 0.02, b.sz); if (HC.sound) { HC.sound.play('airbrake'); setTimeout(() => HC.sound.play('busDoor'), 500); } }
      } else if (b.phase === 'stopped') {
        b.t2 += dt;
        if (b.t2 > 1.4) {
          const { dest, min, fare } = b;
          if (!this.pay(fare, '🚌 버스 요금')) { this._cancelBus(); return; }
          b.phase = 'leaving';
          this._transitGo(dest, min, `🚌 ${b.line}번 버스`, () => this._cancelBus());
        }
      }
    }
    _transitGo(q, min, title, after) {
      const ui = this.g.ui;
      ui.fade(() => {
        this.g.clock.advance(min, (d) => this.onNewDay(d));
        const ox = Math.sin(q.rotY || 0), oz = Math.cos(q.rotY || 0);
        this.g.placeAt({ x: q.x + ox * 1.2, z: q.z + oz * 1.2, rotY: q.rotY });
        this._petsTo(this.g.pos);
        if (after) after();
        ui.toast(`${q.name || ''}에 도착했어요 (${min}분)`);
      }, `${title} 타고 이동 중…`);
    }
    use_subway(p) { if (HC.sound) HC.sound.play('subway'); this._transit(p, 'subway', (((D().transit || {}).subway || {}).fare || 1550), '🚇 지하철', 1.8); }
    _transit(p, kind, fare, title, minPer100m, onPick) {
      const W = this.g.world, ui = this.g.ui;
      if (this.g.vehicle) { ui.toast('차에서 내린 뒤(F) 탈 수 있어요'); return; }
      const list = W.points.filter((q) => q.kind === kind && q.id !== p.id);
      ui.open({
        id: 'transit', title: `${title} — ${p.name || ''}`, sub: `요금 ${HC.won(fare)} · 교통카드(현금) 결제`,
        render: (b) => {
          const sorted = list.slice().sort((a, c) => (a.name || '').localeCompare(c.name || '', 'ko'));
          const grid = el('div', 'list');
          for (const q of sorted) {
            const dist = Math.hypot(q.x - p.x, q.z - p.z);
            const min = Math.max(3, Math.round(dist / 100 * minPer100m));
            const row = el('button', 'row', `<span>${q.name || q.id}</span><span class="dim">${Math.round(dist)}m · 약 ${min}분</span>`);
            row.onclick = () => {
              if (onPick) { if (this.s.money < fare) { ui.toast(`돈이 부족해요 (${HC.won(fare)} 필요)`); return; } ui.closeAll(); onPick(q, min); return; }
              if (!this.pay(fare, title + ' 요금')) return;
              ui.closeAll();
              ui.fade(() => {
                this.g.clock.advance(min, (d) => this.onNewDay(d));
                const ox = Math.sin(q.rotY || 0), oz = Math.cos(q.rotY || 0);
                this.g.placeAt({ x: q.x + ox * 1.2, z: q.z + oz * 1.2, rotY: q.rotY });
                this._petsTo(this.g.pos);
                ui.toast(`${q.name || ''}에 도착했어요 (${min}분)`);
              }, `${title} 타고 이동 중…`);
            };
            grid.appendChild(row);
          }
          b.appendChild(grid);
        }
      });
    }
    // 택시 (휴대폰): 지도에서 고른 곳으로
    taxiTo(q) {
      const T = (D().transit || {}).taxi || { base: 4800, baseKm: 1.6, per: 100, perMeters: 131, night: 0.2, nightHours: [22, 4] };
      if (this.g.vehicle) { this.g.ui.toast('운전 중에는 택시를 부를 수 없어요. 차에서 내려 주세요 (F)'); return; }
      const me = this.g.interior && this.g.interiorFrom ? this.g.interiorFrom : this.g.pos; // 건물 안이면 그 건물 문 기준
      const dist = Math.hypot(q.x - me.x, q.z - me.z);
      const h = this.g.clock.hour, nh = T.nightHours || [22, 4];
      const night = h >= nh[0] || h < nh[1];
      // 게임 거리는 짧아서 3배로 쳐서 요금 계산
      const extraM = Math.max(0, dist * 3 - (T.baseKm || 1.6) * 1000);
      const fare = Math.round(((T.base || 4800) + extraM / (T.perMeters || 131) * (T.per || 100)) * (night ? 1 + (T.night || 0.2) : 1) / 100) * 100;
      const min = Math.max(3, Math.round(dist / 100 * 1.2));
      this.g.ui.confirm('🚕 택시', `${q.name || '목적지'}까지 약 ${Math.round(dist)}m · ${min}분 · 요금 ${HC.won(fare)}. 부를까요?`, () => {
        if (!this.pay(fare, '택시비')) return;
        this.g.ui.closeAll();
        this.g.ui.fade(() => {
          if (this.g.interior) this.g.exitInterior(); // 건물 안에서 불렀으면 밖으로 나가서 탐
          this.g.clock.advance(min, (d) => this.onNewDay(d));
          const ox = Math.sin(q.rotY || 0), oz = Math.cos(q.rotY || 0);
          this.g.placeAt({ x: q.x + ox * 2, z: q.z + oz * 2, rotY: q.rotY });
          this._petsTo(this.g.pos);
        }, '🚕 택시로 이동 중…');
      });
    }

    // ---------------- 반려동물 ----------------
    toggleLeash() {
      const g = this.g, s = this.s;
      if (!s.pets.length) { g.ui.toast('반려동물이 없어요. 입양센터에 가 보세요 🐶'); return; }
      if (HC.sound) { const sp = ((D().pets || {})[s.pets[0].id || s.pets[0].type] || {}).species || s.pets[0].species; HC.sound.play(sp === 'cat' ? 'meow' : 'bark'); }
      if (g.pets.length) {
        if (!(g.interior && g.interior.isHome)) { g.ui.toast('집 안에서만 반려동물을 두고 나올 수 있어요'); return; }
        for (const p of g.pets) (p.mesh.parent && p.mesh.parent.remove(p.mesh));
        g.pets = []; g.leash = null; g.ui.toast('반려동물들을 집에 두었어요');
        if (g.interior.refreshPets) g.interior.refreshPets();
        return;
      }
      if (!(g.interior && g.interior.isHome)) { g.ui.toast('반려동물은 집에 있어요. 집에서 L 키로 데리고 나오세요'); return; }
      const P = D().pets || {};
      const take = s.pets.slice(0, 3);
      for (const pet of take) {
        const mesh = HC.petMesh(P[pet.id]);
        (g.interior ? g.interior.scene : g.scene).add(mesh);
        g.pets.push({ uid: pet.uid, pet, mesh, pos: g.pos.clone().add(new THREE.Vector3(Math.random() - 0.5, 0, 1)) });
      }
      if (g.interior.refreshPets) g.interior.refreshPets(true);
      g.leash = true;
      g.ui.toast(`🐾 ${take.map((p) => p.name).join(', ')}${HC.josa(take[take.length - 1].name, '과', '와')} 산책 준비 완료! (L: 집에 두기)`, 4);
    }
    // 이어하기: 저장할 때 산책 중이던 반려동물을 다시 옆에 데려옴
    restoreWalk() {
      const g = this.g, s = this.s, ids = s.walking || [];
      if (!ids.length || g.pets.length) return;
      const P = D().pets || {};
      for (const uid of ids) {
        const pet = s.pets.find((x) => x.uid === uid);
        if (!pet) continue;
        const mesh = HC.petMesh(P[pet.id]);
        (g.interior ? g.interior.scene : g.scene).add(mesh);
        const pos = g.pos.clone().add(new THREE.Vector3(Math.random() - 0.5, 0, 1));
        mesh.position.copy(pos);
        g.pets.push({ uid: pet.uid, pet, mesh, pos });
      }
      if (g.pets.length) { g.leash = true; if (g.interior && g.interior.refreshPets) g.interior.refreshPets(true); }
    }
    _petsTo(pos) { for (const p of this.g.pets) p.pos.set(pos.x + (Math.random() - 0.5) * 1.5, pos.y, pos.z + (Math.random() - 0.5) * 1.5); }
    updatePets(dt) {
      const g = this.g;
      if (!g.pets.length) return;
      const S = g.space;
      const lead = g.vehicle ? g.vehicle.mesh.position : g.pos;
      g.pets.forEach((p, i) => {
        const ang = g.player.root.rotation.y + Math.PI + (i - (g.pets.length - 1) / 2) * 0.7;
        const tx = lead.x + Math.sin(ang) * (1.4 + i * 0.3), tz = lead.z + Math.cos(ang) * (1.4 + i * 0.3);
        const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz);
        let sp = 0;
        if (d > 0.4) { sp = Math.min(d * 2.2, 7); p.pos.x += dx / d * sp * dt; p.pos.z += dz / d * sp * dt; p.mesh.rotation.y = Math.atan2(dx, dz); }
        if (d > 25) { p.pos.set(tx, lead.y, tz); }
        p.pos.y = S.groundAt ? S.groundAt(p.pos.x, p.pos.z) : 0;
        const q = []; for (const c of S.colliders.query(p.pos.x - 0.1, p.pos.x + 0.1, p.pos.z - 0.1, p.pos.z + 0.1, q)) if (c.tag !== 'trigger' && !(c.tag === 'ice' && !S.frozen) && c.y1 <= p.pos.y + 0.5 && c.y1 > p.pos.y) p.pos.y = c.y1;
        if (g.vehicle) p.pos.y = lead.y + 0.6;
        p.mesh.position.copy(p.pos);
        HC.animatePet(p.mesh, dt, sp);
        if (sp > 0.5 && !g.interior) { p.pet.walkDist = (p.pet.walkDist || 0) + sp * dt; if (p.pet.walkDist > 200 && !p.pet.walked) { p.pet.walked = true; p.pet.happy = Math.min(100, (p.pet.happy || 50) + 30); this.s.mood = Math.min(100, this.s.mood + 8); this.s.stats.walks++; g.ui.toast(`🐾 ${p.pet.name}${HC.josa(p.pet.name, '이', '가')} 산책을 아주 좋아해요! (기분 +)`, 3); } }
      });
    }

    // ---------------- 차 ----------------
    spawnCars() {
      const g = this.g;
      for (const c of this.s.cars) {
        let m = this.carMeshes.get(c.uid);
        if (!m) { m = HC.makeCar(c.shape, c.color); this.carMeshes.set(c.uid, m); }
        if (c.at && c.at.world === g.worldId) { g.scene.add(m); m.position.set(c.at.x, g.world.groundAt ? g.world.groundAt(c.at.x, c.at.z) : 0, c.at.z); m.rotation.y = c.at.rotY || 0; c.mesh = m; }
        else if (m.parent) m.parent.remove(m);
      }
    }
    nearMyCar(pos) {
      if (this.g.interior) return null;
      for (const c of this.s.cars) { const m = this.carMeshes.get(c.uid); if (m && m.parent && Math.hypot(m.position.x - pos.x, m.position.z - pos.z) < 3.6) { c.mesh = m; return c; } }
      return null;
    }
    onParked(v) { const c = v.car; if (c) c.at = { world: this.g.worldId, x: v.mesh.position.x, z: v.mesh.position.z, rotY: v.mesh.rotation.y }; }
    // 새 차를 가까운 주차장에 놓기
    // 새 게임: 값싼 중고차 한 대 + 운전면허를 가지고 시작. 집 앞(가까운 주차장 또는 길가)에 세워 둠
    giveStarterCar(homeDoor) {
      const C = D().cars || {};
      const ids = Object.keys(C).filter((id) => C[id].fuel !== 'electric' && C[id].shape !== 'truck' && C[id].shape !== 'bus');
      if (!ids.length) return;
      const id = ids.sort((a, b) => (C[a].price || 0) - (C[b].price || 0))[0], c = C[id];
      const car = { uid: 'car' + Date.now(), id, name: c.name, shape: c.shape || 'small', color: c.color || 0xffffff, price: c.price || 0, vmax: c.vmax || 30, acc: c.acc || 3, fuelEff: c.fuelEff || 12, tank: c.tank || 45, fuel: (c.tank || 45) * 0.7, fuelType: c.fuel || 'gasoline', ev: false, odo: 0, insurance: 0, starter: true };
      if (!this.s.certs.includes('cert_driver')) this.s.certs.push('cert_driver');
      this.s.cars.push(car);
      const W = this.g.world, hx = homeDoor ? homeDoor.x : this.g.pos.x, hz = homeDoor ? homeDoor.z : this.g.pos.z;
      const lot = (W.points || []).filter((p) => p.kind === 'carlot').map((p) => [p, Math.hypot(p.x - hx, p.z - hz)]).sort((a, b) => a[1] - b[1])[0];
      if (lot && lot[1] < 45) car.at = { world: this.g.worldId, x: lot[0].x, z: lot[0].z, rotY: lot[0].rotY || 0 };
      else { const r = homeDoor ? homeDoor.rotY || 0 : 0; car.at = { world: this.g.worldId, x: hx + Math.sin(r) * 6.5 + Math.cos(r) * 4, z: hz + Math.cos(r) * 6.5 - Math.sin(r) * 4, rotY: r + Math.PI / 2 }; }
      this.spawnCars();
      return car;
    }
    deliverCar(car) {
      const W = this.g.world;
      const lots = (W.points || []).filter((p) => p.kind === 'carlot');
      const near = lots.sort((a, b) => Math.hypot(a.x - this.g.pos.x, a.z - this.g.pos.z) - Math.hypot(b.x - this.g.pos.x, b.z - this.g.pos.z))[0];
      const at = near ? { world: this.g.worldId, x: near.x, z: near.z, rotY: near.rotY || 0 } : { world: this.g.worldId, x: this.g.pos.x + 4, z: this.g.pos.z, rotY: 0 };
      car.at = at;
      this.spawnCars();
      return near;
    }
    use_carlot(p) {
      const here = this.s.cars.filter((c) => c.at && c.at.world === this.g.worldId);
      if (!here.length) { this.g.ui.toast('주차된 내 차가 없어요. 모터스 매장에서 차를 살 수 있어요'); return; }
      this.g.ui.open({
        id: 'carlot', title: '🅿️ 주차장', sub: '차를 이 자리로 불러오기 (발레 5,000원)', render: (b) => {
          for (const c of here) {
            const r = el('button', 'row', `<span>🚗 ${c.name}</span><span class="dim">${c.ev ? '⚡' : '⛽'} ${c.fuel.toFixed(1)}/${c.tank}${c.ev ? 'kWh' : 'L'}</span>`);
            r.onclick = () => { if (!this.pay(5000, '발레 주차')) return; c.at = { world: this.g.worldId, x: p.x, z: p.z, rotY: p.rotY || 0 }; this.spawnCars(); this.g.ui.closeAll(); this.g.ui.toast(`${c.name}을(를) 가져왔어요. F 로 타세요`); };
            b.appendChild(r);
          }
        }
      });
    }
    // 연료 단가: data.gas[연료 종류] (hybrid → 휘발유 가격, electric → 원/kWh) × 유가 이벤트
    fuelPrice(type) {
      const G = D().gas || {};
      let k = type || 'gasoline';
      if (typeof G[k] === 'string') k = G[k];
      const base = typeof G[k] === 'number' ? G[k] : (k === 'electric' ? 347 : 1690);
      const mul = k === 'electric' ? 1 : ((this.s.econ && this.s.econ.fuelMul) || 1);
      return Math.round(base * mul);
    }
    use_gas(p) {
      const ui = this.g.ui;
      const car = this.s.cars.find((c) => { const m = this.carMeshes.get(c.uid); return m && m.parent && Math.hypot(m.position.x - p.x, m.position.z - p.z) < 7; }) || (this.g.vehicle && this.g.vehicle.car);
      ui.open({
        id: 'gas', title: '⛽ 주유소', sub: `휘발유 ${HC.won(this.fuelPrice('gasoline'))}/L · 경유 ${HC.won(this.fuelPrice('diesel'))}/L · 전기 ${HC.won(this.fuelPrice('electric'))}/kWh`,
        render: (b) => {
          const mk = (t, fn, dis) => { const x = el('button', 'btn big', t); x.disabled = !!dis; x.onclick = fn; b.appendChild(x); };
          mk(car ? `${car.ev ? '⚡ 충전' : '⛽ 주유'} — ${car.name}` : '⛽ 주유 (주유기 옆에 차를 세워 주세요)', () => this._refuel(car), !car);
          const wash = (D().gas || {}).carWash || { auto: 7000 };
          mk(`🚿 자동 세차 ${HC.won(wash.auto)}`, () => { if (!this.pay(wash.auto, '세차')) return; ui.closeAll(); this.g.clock.advance(10); this.s.mood = Math.min(100, this.s.mood + 3); ui.toast('🚗 차가 반짝반짝해졌어요!'); }, !car);
          mk('🔧 견인 (멀리 둔 차 가져오기)', () => { ui.closeAll(); HC.repairMenu(this); });
          mk('🏪 주유소 매점', () => { ui.closeAll(); this.openShop('gas', '🏪 주유소 매점'); });
          if (this.services.job) mk('💼 주유소 알바', () => { ui.closeAll(); this.services.job.call(this, { data: { place: 'gas' } }); });
        }
      });
    }
    _refuel(car) {
      if (!car) return;
      const ev = car.ev, type = car.fuelType || (ev ? 'electric' : 'gasoline');
      const price = this.fuelPrice(type);
      const need = Math.max(0, car.tank - car.fuel);
      if (need < 0.5) { this.g.ui.toast('이미 가득 차 있어요'); return; }
      const unit = ev ? 'kWh' : 'L';
      this.g.ui.askNumber(ev ? '⚡ 충전' : '⛽ 주유', `${car.name} · ${{ gasoline: '휘발유', diesel: '경유', electric: '전기', hybrid: '하이브리드(휘발유)', lpg: 'LPG', premium: '고급휘발유' }[type] || type} · 현재 ${car.fuel.toFixed(1)}/${car.tank}${unit}<br>단가 ${HC.won(price)}/${unit} · 가득 = ${HC.won(need * price)}`, Math.ceil(need), Math.ceil(need), (n) => {
        n = Math.min(n, need); if (n <= 0) return;
        if (!this.pay(n * price, ev ? '전기차 충전' : '주유')) return;
        car.fuel += n;
        this.g.ui.closeAll();
        this.g.clock.advance(ev ? 30 : 5);
        this.g.ui.toast(`${ev ? '⚡ 충전' : '⛽ 주유'} 완료: ${n.toFixed(1)}${unit} · ${HC.won(n * price)}`);
      }, unit);
    }

    // ---------------- 배 · 낚시 ----------------
    use_boat(p) {
      if (this.g.vehicle) return;
      const ui = this.g.ui, FS = (D().fishing || {}).boatRent || { river: 30000, sea: 80000, guidedBoat: 60000, license: 'cert_boat' };
      const where = (p.data && p.data.where) || 'sea';
      const licensed = !FS.license || this.hasCert(FS.license);
      const fee = licensed ? (FS[where] || FS.sea || 30000) : (FS.guidedBoat || 60000);
      ui.open({
        id: 'boat', title: '⛵ 선착장', sub: licensed ? '조종면허 보유 — 직접 몰 수 있어요' : `조종면허(${this.certName(FS.license)})가 없으면 선장님이 같이 타요`,
        render: (b) => {
          const mk = (t, fn) => { const x = el('button', 'btn big', t); x.onclick = fn; b.appendChild(x); };
          mk(`⛵ 낚싯배 빌리기 ${HC.won(fee)}${licensed ? '' : ' (선장 동승)'}`, () => {
            if (!this.pay(fee, '낚싯배 대여')) return;
            ui.closeAll();
            if (!this.hasRod()) ui.toast('낚싯대가 없어요! 낚시점에서 먼저 사세요 🎣', 4);
            const boat = HC.makeBoat ? HC.makeBoat() : HC.makeCar('van', 0xffffff);
            const sp = (p.data && p.data.spawn) || { x: p.x + Math.sin(p.rotY || 0) * 8, z: p.z + Math.cos(p.rotY || 0) * 8, rotY: p.rotY || 0 };
            const wy = this.g.world.waterAt ? this.g.world.waterAt(sp.x, sp.z) : 0;
            boat.position.set(sp.x, wy == null ? 0 : wy, sp.z); boat.rotation.y = sp.rotY || 0;
            this.g.enterBoat(boat, { fee });
          });
          mk('🎣 물결 낚시점 (낚싯대·미끼)', () => { ui.closeAll(); this.openShop('fish', '🎣 물결 낚시점'); });
          if (this.services.sell) mk('🐟 물고기 팔기', () => { ui.closeAll(); this.services.sell.call(this, { data: { store: 'fish' } }); });
          if (this.services.job) mk('💼 낚싯배 갑판원 알바', () => { ui.closeAll(); this.services.job.call(this, { data: { place: 'boat' } }); });
        }
      });
    }
    onBoatReturn() { this.g.ui.toast('배를 반납했어요 ⚓'); }
    hasRod() { const it = D().items || {}; return this.s.bag.some((b) => it[b.id] && (it[b.id].rod || /rod|낚싯대/.test(b.id + (it[b.id].name || '')))); }
    bestRod() { const it = D().items || {}; let best = null; for (const b of this.s.bag) { const d = it[b.id]; if (d && (d.rod || /rod/.test(b.id))) { const t = d.rod || d.tier || 1; if (!best || t > best.t) best = { id: b.id, t, bonus: (d.fx && d.fx.fishBonus) || 0 }; } } return best; }
    use_fish(p) { this.startFishing(p.data && p.data.where || (this.g.world.id === 'korea' ? 'river' : 'lake'), p); }
    use_icefish(p) { if (!this.g.world.frozen) { this.g.ui.toast('얼음이 얼어야 해요. 겨울(12~2월)에 다시 오세요 ❄️'); return; } this.startFishing('ice', p); }
    use_boatfish(p) { this.startFishing(this.g.worldId && this.g.worldId !== 'korea' ? 'lake' : 'sea', p); }
    startFishing(where, p) {
      if (!this.hasRod()) { this.g.ui.toast('낚싯대가 필요해요 🎣 (마트·선착장 가게)'); return; }
      if (HC.Minigames && HC.Minigames.fishing) HC.Minigames.fishing(this.g, where, (fishId, size) => this._gotFish(fishId, size));
    }
    pickFish(where) {
      const F = D().fish || {}, season = this.g.clock.season;
      const rod = this.bestRod(), bonus = (rod ? (rod.t - 1) * 0.1 + (rod.bonus || 0) : 0) + (this.s.skills.fishing || 0) / 500;
      const wid = this.g.worldId || 'korea', h = this.g.clock.hour, night = h < 6 || h >= 19;
      const tier = rod ? rod.t : 1;
      const ok = (f, strict) => (f.where || []).includes(where) && (!f.season || f.season.includes(season)) && (wid === 'korea' ? !f.country : (!f.country || f.country === wid)) &&
        (!strict || ((!f.time || f.time === 'any' || (f.time === 'night') === night) && (f.tier || 1) <= tier));
      let pool = Object.keys(F).filter((id) => ok(F[id], true));
      if (!pool.length) pool = Object.keys(F).filter((id) => ok(F[id], false));
      if (!pool.length) return null;
      const weights = pool.map((id) => { const r = F[id].rarity || 1; return 1 / Math.pow(r, 1.6 - bonus); });
      let t = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < pool.length; i++) { t -= weights[i]; if (t <= 0) return pool[i]; }
      return pool[0];
    }
    _gotFish(id, size) {
      const F = D().fish || {}, f = F[id]; if (!f) return;
      this.s.stats.fish++; this.addSkill('fishing', 1);
      const log = this.s.fishLog[id] = this.s.fishLog[id] || { n: 0, best: 0 }; log.n++; if (size > log.best) log.best = size;
      const val = Math.round((f.price || 5000) * (0.7 + size / ((f.size || [10, 40])[1]) * 0.6));
      // 잡은 물고기는 가방에 (아이템 id = 'fish_' + id, 없으면 즉석 판매)
      const itemId = 'fish_' + id;
      const items = D().items || (HC.DATA.items = {});
      if (!items[itemId]) items[itemId] = { name: f.name, emoji: f.emoji || '🐟', cat: 'fish', price: val, w: 1, desc: `${f.name} — 팔거나 요리할 수 있어요`, stores: [], cook: true, fishOf: id };
      if (this.addBag(itemId, 1, true)) this.g.ui.toast(`${f.emoji || '🐟'} ${f.name} ${size}cm 를 낚았어요! (가방)`, 4);
      else { this.earn(val * 0.6, '물고기 즉석 판매'); this.g.ui.toast(`${f.emoji || '🐟'} ${f.name} ${size}cm! 가방이 꽉 차서 바로 팔았어요 (+${HC.won(val * 0.6)})`, 4); }
      this.s.mood = Math.min(100, this.s.mood + 4);
    }

    // ---------------- 휴대폰 · 지도 (services.js 가 더 채움) ----------------
    openPhone() { if (this.phone) this.phone(); else this.g.ui.toast('휴대폰 준비 중'); }
    openMap() { if (this.mapPanel) this.mapPanel(); }
    jobLine() { const j = this.s.job; if (!j) return ''; const J = (D().jobs || {})[j.id]; return J ? `💼 ${J.name}${j.levelName ? ' · ' + j.levelName : ''}` : ''; }
  };
  // 시작 집 · 새 집 기본 가구 (data.furniture id)
  HC.Life.DEFAULT_FURNITURE = ['bed_mattress', 'fridge_small', 'stove_single', 'micro_basic', 'tv_small', 'wardrobe_hanger', 'calendar_wall', 'pc_laptop', 'desk_basic'];
})(window.HC);
