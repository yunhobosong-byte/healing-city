// =====================================================================
// 건물·가구별 기능 (Life.prototype.services[kind])  — 1부: 가게·음식·집·옷·요리·은행·복권
// =====================================================================
(function (HC) {
  'use strict';
  const el = HC.el;
  const D = () => HC.DATA || {};
  const P = HC.Life.prototype;
  const S = P.services = P.services || {};
  const itemsOf = () => D().items || {};
  const fmtUse = (u) => {
    if (!u) return '';
    const k = { hunger: '배부름', thirst: '수분', energy: '체력', mood: '기분', health: '건강' };
    return Object.keys(k).filter((x) => u[x]).map((x) => `${k[x]} ${u[x] > 0 ? '+' : ''}${u[x]}`).join(' · ');
  };
  // 행사 할인율: festival.effect.discount = { 가게id | 카테고리 | 세부분류 | 아이템id : 할인율 }
  P.discount = function (store, id) {
    const f = this.festival;
    const e = f && f.effect;
    if (!e || typeof e !== 'object') return 1;
    const it = id ? (itemsOf()[id] || {}) : {};
    let d = 0;
    if (e.discount) for (const k of [store, id, it.cat, it.sub]) if (k && e.discount[k]) d = Math.max(d, e.discount[k]);
    let mul = 1 - d;
    if (e.price && id && e.price[id]) mul *= e.price[id];
    return mul;
  };
  // 가격: 행사 할인 × 물가(경제) × 해외 물가 수준
  P.priceOf = function (id, store) {
    const it = itemsOf()[id]; if (!it) return 0;
    const C = (D().countries || {})[this.g.worldId];
    const local = this.g.worldId !== 'korea' ? ((C && C.priceLevel) || 1.15) : 1;
    const infl = (this.s.econ && this.s.econ.priceMul) || 1;
    return Math.round(it.price * this.discount(store, id) * local * infl / 10) * 10;
  };

  // 가게에서 파는 물건: data.items[].stores 에 가게 id. 쇼핑몰 안 코너는 가상 가게 id
  const has = (it, st) => (it.stores || []).includes(st);
  const STORE_VIRTUAL = {
    electronics: (it) => has(it, 'mall') && it.sub === 'electronics',
    cosmetics: (it) => it.sub === 'beauty' && (has(it, 'mall') || has(it, 'mart')) || (has(it, 'mall') && it.sub === 'gift'),
    books: (it) => has(it, 'stationery') || (has(it, 'mall') && it.sub === 'book'),
    vending: (it) => has(it, 'conv') && it.cat === 'drink' && !it.adult,
  };
  P.storeItems = function (store) {
    const it = itemsOf();
    let ids = STORE_VIRTUAL[store] ? Object.keys(it).filter((id) => STORE_VIRTUAL[store](it[id])) : Object.keys(it).filter((id) => has(it[id], store));
    if (store === 'post') { const P_ = (D().post || {}).sells || []; ids = ids.concat(P_.filter((x) => it[x] && !ids.includes(x))); }
    // 계절 상품은 그 계절에만 진열
    const season = this.g.clock.season;
    ids = ids.filter((id) => !it[id].season || it[id].season.includes(season) || it[id].cat !== 'goods' && it[id].cat !== 'gear');
    // 해외: 현지 상품 · 그 나라 아이템
    if (this.g.worldId !== 'korea') {
      const loc = Object.keys(it).filter((id) => it[id].country === this.g.worldId || (has(it[id], 'abroad_market') && !it[id].country));
      if (store === 'mart' || store === 'conv' || store === 'abroad_market') ids = ids.filter((id) => !it[id].country).concat(loc.filter((x) => !ids.includes(x)));
    } else ids = ids.filter((id) => !it[id].country);
    return ids;
  };

  // ---------------- 가게 (물건 사기) ----------------
  S.shop = function (p) { this.openShop((p.data && p.data.store) || 'mart', p.name, p.data && p.data.tab); };
  S.vending = function () { this.openShop('vending', '🥤 자판기'); };
  // 펫샵 상품 분류
  const petGroup = (id, it) => /food|treat|chew|can|seed|hay|pellet|snack|stick/.test(id) || /사료|간식|모이|건초|캔|껌/.test(it.name || '') ? '사료·간식'
    : /toy|wheel|tower|scratch|ball|rope|wand/.test(id) || /장난감|쳇바퀴|캣타워|스크래처/.test(it.name || '') ? '장난감' : '용품';
  P.openShop = function (store, title, startTab) {
    const ui = this.g.ui, it = itemsOf();
    let ids = this.storeItems(store);
    if (store === 'vending') ids = ids.slice(0, 24);
    if (!ids.length) { ui.toast('아직 물건이 들어오지 않았어요'); return; }
    const grp = (id) => store === 'pet' ? petGroup(id, it[id]) : (it[id].sub || it[id].cat || '기타');
    const cats = [...new Set(ids.map(grp))];
    const catName = (c) => (D().categories && D().categories[c]) || ({ instant: '즉석식품', frozen: '냉동', snack: '과자', bakery: '빵', dessert: '디저트', water: '물', juice: '주스', coffee: '커피', tea: '차', soda: '탄산', milk: '우유', alcohol: '주류', veg: '채소', fruit: '과일', meat: '고기', seafood: '해산물', grain: '곡물', sauce: '양념', dairy: '달걀·유제품', household: '생활용품', beauty: '뷰티', medicine: '약', stationery: '문구', book: '책', pet: '반려동물', fishing: '낚시', outdoor: '아웃도어', electronics: '전자', gift: '선물', seasonal: '계절 상품', car: '차량용품', travel: '여행', local: '현지 음식', souvenir: '기념품', meal: '요리', menu: '메뉴', food: '음식', drink: '음료', ingredient: '식재료', goods: '생활', gear: '장비' }[c] || c);
    const tabs = [{ id: '_all', label: '전체' }].concat(cats.slice(0, 12).map((c) => ({ id: c, label: catName(c) })));
    const cart = {};
    const self = this;
    ui.open({
      id: 'shop', title: title || '가게', wide: true, tabs, tall: true, tab: startTab && cats.includes(startTab) ? startTab : '_all',
      sub: this.festival && this.festival.effect && this.festival.effect.discount ? `🎉 ${this.festival.name} — 할인 상품이 있어요!` : '',
      render(b, panel) {
        const head = el('div', 'shopbar');
        const total = Object.keys(cart).reduce((a, id) => a + self.priceOf(id, store) * cart[id], 0);
        const wsum = Object.keys(cart).reduce((a, id) => a + (it[id].w == null ? 1 : it[id].w) * cart[id], 0);
        head.innerHTML = `<span>현금 <b>${HC.won(self.s.money)}</b></span><span>가방 ${self.bagUsed()}+${Math.round(wsum * 10) / 10}/${self.s.bagCap}칸</span><span>장바구니 <b>${HC.won(total)}</b></span>`;
        const buy = el('button', 'btn primary', '계산하기'); buy.disabled = !total;
        buy.onclick = () => {
          if (self.bagUsed() + wsum > self.s.bagCap + 1e-6) { ui.toast(`가방에 다 안 들어가요 (${self.s.bagCap}칸). 큰 가방을 사거나 덜 사세요`); return; }
          if (!self.pay(total, `${title || '가게'} 구매`)) return;
          for (const id in cart) { if (it[id].use && it[id].use.bag) { self.useItem(id); continue; } if (it[id].fx && it[id].fx.bag) { self.useItem(id); continue; } self.addBag(id, cart[id], true); delete cart[id]; }
          for (const id in cart) delete cart[id];
          ui.toast(`🛍️ ${HC.won(total)} 결제 완료`);
          if (HC.sound) HC.sound.play('coin');
          panel.refresh();
        };
        head.appendChild(buy);
        b.appendChild(head);
        const grid = el('div', 'grid');
        const show = ids.filter((id) => panel.tab === '_all' || grp(id) === panel.tab);
        for (const id of show) {
          const d = it[id], pr = self.priceOf(id, store);
          const c = el('div', 'card' + (cart[id] ? ' sel' : ''));
          c.innerHTML = `<div class="em">${d.emoji || '📦'}</div><div class="nm">${d.name}${d.adult ? ' <small>🔞</small>' : ''}</div><div class="ds">${d.desc || fmtUse(d.use)}</div><div class="pr">${pr < d.price ? `<s>${HC.won(d.price)}</s> ` : ''}${HC.won(pr)}${d.w != null && d.w !== 1 ? ` · ${d.w}칸` : ''}</div>`;
          const row = el('div', 'btnrow');
          const minus = el('button', 'btn small', '−'); minus.onclick = () => { if (cart[id]) { cart[id]--; if (!cart[id]) delete cart[id]; panel.refresh(); } };
          const q = el('span', 'q', cart[id] || 0);
          const plus = el('button', 'btn small primary', '+'); plus.onclick = () => { if (d.adult && (self.s.age || 25) < 19) { ui.toast('만 19세 이상만 살 수 있어요'); return; } cart[id] = (cart[id] || 0) + 1; panel.refresh(); };
          row.append(minus, q, plus); c.appendChild(row);
          grid.appendChild(c);
        }
        b.appendChild(grid);
      }
    });
  };

  // 물건 팔기 (물고기·쓰지 않는 물건)
  S.sell = function (p) {
    const ui = this.g.ui, it = itemsOf(), self = this;
    ui.open({
      id: 'sell', title: '💰 물건 팔기', sub: '산 값의 40%, 물고기는 제값에 사 줘요',
      render(b, panel) {
        if (!self.s.bag.length) { b.innerHTML = '<p class="empty">팔 물건이 없어요.</p>'; return; }
        const list = el('div', 'list');
        for (const x of self.s.bag.slice()) {
          const d = it[x.id] || { name: x.id, price: 0 };
          const v = Math.round((d.cat === 'fish' ? d.price : d.price * 0.4) / 10) * 10;
          const r = el('div', 'row', `<span>${d.emoji || '📦'} ${d.name} ×${x.n}</span><span class="dim">${HC.won(v)}/개</span>`);
          const one = el('button', 'btn small', '1개'); one.onclick = () => { if (self.takeBag(x.id)) { self.earn(v, d.name + ' 판매'); panel.refresh(); } };
          const all = el('button', 'btn small primary', '전부'); all.onclick = () => { const n = x.n; if (self.takeBag(x.id, n)) { self.earn(v * n, d.name + ' 판매'); ui.toast(`+${HC.won(v * n)}`); panel.refresh(); } };
          r.append(one, all); list.appendChild(r);
        }
        b.appendChild(list);
      }
    });
  };

  // ---------------- 식당·카페 메뉴 (바로 먹기) ----------------
  S.menu = function (p) {
    const ui = this.g.ui, it = itemsOf(), self = this;
    const key = (p.data && p.data.menu) || 'cafe';
    const M = D().menus || {};
    // 'a+b' = 여러 메뉴 합치기 (푸드코트)
    let ids = [].concat(...String(key).split('+').map((k) => M[k] || []));
    if (!ids.length) ids = M[String(key).replace(/_.*/, '')] || [];
    if (!ids.length) ids = this.storeItems((p.data && p.data.store) || 'cafe');
    if (this.g.worldId !== 'korea' && M['abroad_' + this.g.worldId]) ids = M['abroad_' + this.g.worldId].concat(ids);
    ids = [...new Set(ids)];
    ids = ids.filter((id) => it[id]);
    if (!ids.length) { ui.toast('메뉴 준비 중이에요'); return; }
    ui.open({
      id: 'menu', title: p.name || '메뉴', wide: true, sub: `현금 ${HC.won(this.s.money)}`,
      render(b, panel) {
        panel.setSub(`현금 ${HC.won(self.s.money)} · 배부름 ${Math.round(self.s.hunger)} · 수분 ${Math.round(self.s.thirst)}`);
        const grid = el('div', 'grid');
        for (const id of ids) {
          const d = it[id], pr = Math.round(self.priceOf(id, (p.data && p.data.store) || 'restaurant') * 1.0);
          const c = el('div', 'card');
          c.innerHTML = `<div class="em">${d.emoji || '🍽️'}</div><div class="nm">${d.name}</div><div class="ds">${fmtUse(d.use) || d.desc || ''}</div><div class="pr">${HC.won(pr)}</div>`;
          const row = el('div', 'btnrow');
          const eat = el('button', 'btn small primary', '여기서 먹기');
          eat.onclick = () => { if (d.adult && (self.s.age || 25) < 19) { ui.toast('만 19세 이상만 주문할 수 있어요'); return; } if (!self.pay(pr, d.name)) return; ui.close(panel); ui.fade(() => { self.useItem(id); self.s.mood = Math.min(100, self.s.mood + 4); self.g.clock.advance(20); ui.toast(`${d.emoji || '🍽️'} ${d.name} 맛있게 먹었어요!`); }, `${d.emoji || ''} 먹는 중…`); };
          const take = el('button', 'btn small', '포장');
          take.onclick = () => { if (self.bagUsed() + (d.w == null ? 1 : d.w) > self.s.bagCap) { ui.toast('가방이 꽉 찼어요'); return; } if (!self.pay(pr, d.name + ' 포장')) return; self.addBag(id, 1); ui.toast(`${d.name} 포장했어요 (가방)`); panel.refresh(); };
          row.append(eat, take); c.appendChild(row); grid.appendChild(c);
        }
        b.appendChild(grid);
      }
    });
  };
  S.eat = function (p) { // 편의점 먹고 가기: 가방 음식 먹기
    const it = itemsOf();
    const food = this.s.bag.filter((x) => it[x.id] && it[x.id].use && (it[x.id].use.hunger || it[x.id].use.thirst));
    if (!food.length) { this.g.ui.toast('먹을 걸 먼저 사세요 (계산대)'); return; }
    this.openBag();
  };

  // ---------------- 집: 침대 · 샤워 · TV · 달력 · 냉장고 · 수납 · 요리 · 옷장 ----------------
  S.bed = function (p) {
    const ui = this.g.ui, c = this.g.clock, self = this;
    if (p.data && p.data.hospital) {
      const adm = ((D().hospital || {}).treatments || []).find((t) => t.id === 'tr_admit');
      const cost = adm ? self.treatCost(adm) : 80000;
      ui.confirm('🛏️ 입원실', `하룻밤 입원해서 푹 쉴까요? (본인부담 ${HC.won(cost)})`, () => { if (!self.pay(cost, '입원')) return; self.s.health = Math.min(100, self.s.health + ((adm && adm.heal) || 30)); self._sleep(7, true); });
      return;
    }
    const bed = this.bestFurn('bed');
    ui.open({
      id: 'bed', title: `🛏️ ${bed ? bed.name : '침대'}`, sub: `지금 ${c.timeStr()} · 체력 ${Math.round(this.s.energy)}${bed && bed.fx.sleep ? ` · 회복 ×${bed.fx.sleep}` : ''}`,
      render(b) {
        const mk = (t, fn) => { const x = el('button', 'btn big', t); x.onclick = () => { ui.closeAll(); fn(); }; b.appendChild(x); };
        mk('😴 내일 아침 7시까지 자기', () => self._sleep(7));
        mk('💤 2시간 낮잠', () => self._nap(120));
        mk('🛋️ 30분 쉬기', () => self._nap(30));
        b.insertAdjacentHTML('beforeend', '<p class="hint">잠을 자면 체력이 가득 차고, 다음 날로 넘어가요. 아침에 자동 저장돼요. 좋은 침대일수록 낮잠 회복이 빨라요.</p>');
      }
    });
  };
  // 잠 회복 배율: 침대 fx.sleep × (전기장판·암막 커튼 등 추가 sleep)
  P.sleepMul = function () {
    if (!(this.g.interior && this.g.interior.isHome)) return 1;
    const bed = this.bestFurn('bed');
    let m = bed && bed.fx.sleep ? bed.fx.sleep : 0.9;
    for (const f of this.furniture()) if (f.kind !== 'bed' && f.fx && f.fx.sleep) m += f.fx.sleep;
    return m;
  };
  P._sleep = function (hour, hosp) {
    const ui = this.g.ui; if (HC.sound) HC.sound.play('sleep');
    const mul = hosp ? 1 : this.sleepMul();
    // 침대·조명 기분 보너스
    const moodPlus = hosp ? 5 : 10 + (this.bestFurn('bed') ? (this.bestFurn('bed').fx.mood || 0) : 0) + (this.bestFurn('lamp') ? (this.bestFurn('lamp').fx.mood || 0) : 0);
    ui.fade(() => {
      const h = this.g.clock.hour;
      // 새벽(0~5시)에 자면 같은 날 아침, 아니면 다음 날 아침
      if (h < hour - 1) this.g.clock.minute = hour * 60;
      else this.g.clock.skipTo(hour, (d) => this.onNewDay(d));
      this.s.energy = Math.min(100, 85 * mul + 15); this.s.mood = Math.min(100, this.s.mood + moodPlus);
      this.s.hunger = Math.max(15, this.s.hunger - 25); this.s.thirst = Math.max(15, this.s.thirst - 30);
      ui.toast(this.s.energy >= 99 ? '☀️ 상쾌한 아침이에요! 체력이 가득 찼어요' : `☀️ 아침이에요. 체력 ${Math.round(this.s.energy)} (더 좋은 침대면 푹 잘 수 있어요)`, 4);
    }, '😴 zZ…');
  };
  P._nap = function (min) {
    const gain = Math.round(min * 0.3 * this.sleepMul());
    this.g.ui.fade(() => { this.g.clock.advance(min, (d) => this.onNewDay(d)); this.s.energy = Math.min(100, this.s.energy + gain); this.s.mood = Math.min(100, this.s.mood + 3 + (this.bestFurn('sofa') ? this.bestFurn('sofa').fx.rest || 0 : 0)); this.g.ui.toast(`${min}분 쉬었어요 (체력 +${gain})`); }, '💤');
  };
  S.shower = function () { if (HC.sound) HC.sound.play('shower'); this.g.ui.fade(() => { this.g.clock.advance(15); this.s.mood = Math.min(100, this.s.mood + 6); this.s.energy = Math.min(100, this.s.energy + 4); this.g.ui.toast('🚿 개운해요! (기분 +6)'); }, '🚿 샤워 중…'); };
  S.sit = function () {};
  // TV: data.tv 채널 → 지금 시간에 하는 프로그램(hours) · 효과 fx
  P.tvNow = function (ch) {
    const h = this.g.clock.hour, season = this.g.clock.season;
    const progs = (ch.programs || []).filter((x) => !x.season || x.season.includes(season));
    return progs.find((x) => x.hours && (x.hours[0] <= x.hours[1] ? h >= x.hours[0] && h < x.hours[1] : h >= x.hours[0] || h < x.hours[1])) || null;
  };
  S.tv = function (p) {
    const ui = this.g.ui, self = this, it = this.g.interior;
    const ch = D().tv || [];
    const tvF = this.bestFurn('tv');
    ui.open({
      id: 'tv', title: `📺 ${tvF ? tvF.name : 'TV'}`, sub: `${self.g.clock.timeStr()} · 지금 방송 중인 프로그램`, render(b) {
        const list = el('div', 'list');
        ch.forEach((c, i) => {
          const prog = self.tvNow(c);
          const r = el('button', 'row', `<span>${c.no ? c.no + '번 ' : ''}${c.name}</span><span class="dim">${prog ? prog.name : '재방송'}</span>`);
          r.onclick = () => {
            ui.closeAll();
            const pname = prog ? prog.name : '재방송';
            const txt = `${c.name}\n${pname}`;
            if (it && it.ctx && it.ctx.tvScreen) { const sc = it.ctx.tvScreen; sc.material = new THREE.MeshBasicMaterial({ map: HC.textTex(txt, { bg: ['#1d4ed8', '#be185d', '#065f46', '#7c2d12'][i % 4], fg: '#fff', w: 512, h: 288 }) }); sc.visible = true; }
            const fx = (prog && prog.fx) || { mood: 2 };
            if (fx.shop) { self.tvShopping(fx); return; }
            self._activityTimer('📺 TV 보는 중', 60, () => self.applyTvFx(fx, tvF));
          };
          list.appendChild(r);
        });
        b.appendChild(list);
        const off = el('button', 'btn', 'TV 끄기'); off.onclick = () => { if (it && it.ctx && it.ctx.tvScreen) it.ctx.tvScreen.visible = false; ui.closeAll(); }; b.appendChild(off);
      }
    });
  };
  P.applyTvFx = function (fx, tvF) {
    const s = this.s, ui = this.g.ui, out = [];
    const mood = (fx.mood || 0) + ((tvF && tvF.fx && tvF.fx.mood) || 0);
    if (mood) { s.mood = HC.clamp(s.mood + mood, 0, 100); out.push(`기분 +${mood}`); }
    if (fx.hunger) s.hunger = HC.clamp(s.hunger + fx.hunger, 0, 100);
    const SK = D().skills || {};
    for (const k in fx) if (SK[k] && typeof fx[k] === 'number') { this.addSkill(k, fx[k]); out.push(`${this.skillName(k)} +${fx[k]}`); }
    if (fx.econHint) { const E = s.econ; out.push(`📰 경기 ${E.mood > 0.4 ? '호황' : E.mood < -0.4 ? '불황' : '보합'} · ${E.event ? E.event.name : '특별한 소식 없음'}`); }
    if (fx.homeHint) out.push(`🏠 집값 지수 ${Math.round(((s.econ && s.econ.homeMul) || 1) * 100)}`);
    if (fx.weather) out.push(`🌤️ 오늘 날씨: ${{ clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' }[this.g.sky.weather]}`);
    if (fx.travelHint) { const C = (D().countries || {})[fx.travelHint]; if (C) out.push(`✈️ ${C.flag || ''} ${C.name} 여행 가고 싶다! (항공권 ${HC.won(C.flight)})`); }
    if (fx.unlockRecipe) out.push('🍳 새 요리 아이디어를 얻었어요');
    ui.toast(`📺 재밌었어요! ${out.join(' · ')}`, 5);
  };
  // 홈쇼핑: fx.shop 의 아이템/가구를 할인가로
  P.tvShopping = function (fx) {
    const ui = this.g.ui, self = this, it = itemsOf(), F = D().furniture || {};
    const ids = (fx.shop || []).filter((x) => it[x] || F[x]);
    ui.open({ id: 'tvshop', title: '📺 홈쇼핑 「오늘의 특가」', sub: `${Math.round((fx.discount || 0) * 100)}% 할인 · 전화 주문 즉시 배송`, render(b) {
      const grid = el('div', 'grid');
      for (const x of ids) {
        const d = it[x] || F[x]; const pr = Math.round(d.price * (1 - (fx.discount || 0)) / 10) * 10;
        const c = el('div', 'card', `<div class="em">${d.emoji || '📦'}</div><div class="nm">${d.name}</div><div class="pr"><s>${HC.won(d.price)}</s> ${HC.won(pr)}</div>`);
        const go = el('button', 'btn small primary', '주문'); go.onclick = () => {
          if (!self.pay(pr, d.name + ' 홈쇼핑')) return;
          if (F[x]) self.addFurniture(x); else self._storeTo(self.s.storage, x);
          ui.toast(`📦 ${d.name} 배송 완료! (${F[x] ? '집에 설치' : '수납장'})`);
        };
        c.appendChild(go); grid.appendChild(c);
      }
      b.appendChild(grid);
    } });
  };
  // 가구 들이기: 같은 kind 는 바꿔 끼움
  P.addFurniture = function (id) {
    const F = D().furniture || {}, s = this.s;
    const mine = s.homeFurniture[s.home] = s.homeFurniture[s.home] || [];
    const f = F[id]; if (!f) return;
    for (let i = mine.length - 1; i >= 0; i--) if (F[mine[i]] && F[mine[i]].kind === f.kind) mine.splice(i, 1);
    mine.push(id);
  };
  // 시간이 흐르는 활동 (화면 하단 진행 막대, 움직이면 취소)
  P._activityTimer = function (label, gameMin, done) {
    const g = this.g, self = this;
    const bar = HC.$('activity');
    bar.classList.remove('hidden');
    const start = g.clock.day * 1440 + g.clock.minute;
    const sp0 = 1; g.clock.speed = 8; // 활동 중엔 시간이 빨리 감
    const pos0 = g.pos.clone();
    this._activity = {
      update() {
        const now = g.clock.day * 1440 + g.clock.minute;
        const k = HC.clamp((now - start) / gameMin, 0, 1);
        bar.innerHTML = `<span>${label}</span><div class="bar"><i style="width:${k * 100}%"></i></div><small>움직이면 그만둬요</small>`;
        if (g.pos.distanceTo(pos0) > 0.6) { self._activity = null; g.clock.speed = sp0; bar.classList.add('hidden'); g.ui.toast('그만뒀어요'); return; }
        if (k >= 1) { self._activity = null; g.clock.speed = sp0; bar.classList.add('hidden'); done(); }
      }
    };
  };
  S.calendar = function () { this.openCalendar(); };
  // 축제 날짜(1~31일, days 일간) → 게임 달(7일) 안의 [시작, 끝] 날짜
  // 행사 기간 (실제 달력 날짜 그대로, 그 달 안으로)
  P.festRange = function (f) {
    const c = this.g.clock, N = HC.daysInMonth(c.year, f.month || c.month);
    if (!f.day) return [1, N];
    const st = HC.clamp(f.day, 1, N);
    return [st, Math.min(N, st + Math.max(1, f.days || 1) - 1)];
  };
  P.festDateNote = function (f) {
    if (!f.day) return '';
    const r = this.festRange(f);
    return r[0] === f.day ? '' : ` (원래 ${f.month}월 ${f.day}일)`;
  };
  P.openCalendar = function () {
    const c = this.g.clock, ui = this.g.ui, self = this;
    const calF = this.bestFurn('calendar');
    const ahead = calF && calF.fx.ahead ? calF.fx.ahead : 1;
    const drawDay = (((D().lottery || {}).lotto) || {}).drawDay;
    ui.open({
      id: 'cal', title: `📅 ${c.year}년 ${c.month}월`, sub: `오늘: ${c.dateStr()} · ${c.seasonKo}`,
      render(b) {
        const fest = self.festivalsFor(self.g.worldId === 'korea' ? 'korea' : self.g.worldId);
        const grid = el('div', 'calendar');
        const days = ['월', '화', '수', '목', '금', '토', '일'];
        for (const d of days) grid.appendChild(el('div', 'cal-h', d));
        const first = c.day - (c.dayOfMonth - 1);
        for (let i = 0; i < ((first % 7) + 7) % 7; i++) grid.appendChild(el('div', 'cal-d blank', '')); // 1일 앞 빈칸 (요일 맞춤)
        for (let i = 0; i < c.daysInMonth; i++) {
          const dn = i + 1, abs = first + i;
          const notes = [];
          if (dn === 1) notes.push('💸 월세·고정비' + (self.s.job && self.s.job.kind === 'company' ? '<br>💰 월급' : ''));
          if (drawDay != null && ((abs % 7) + 1) % 7 === drawDay) notes.push('🎟️ 복권 추첨');
          for (const f of fest) { if (f.month !== c.month) continue; const r = self.festRange(f); if (dn >= r[0] && dn <= r[1]) notes.push('🎉 ' + f.name); }
          const cell = el('div', 'cal-d' + (abs === c.day ? ' today' : abs < c.day ? ' past' : '') + ((abs % 7) >= 5 ? ' wk' : ''), `<b>${dn}</b><div>${notes.join('<br>')}</div>`);
          grid.appendChild(cell);
        }
        b.appendChild(grid);
        const nx = [];
        for (let k = 0; k <= ahead; k++) { const m = (c.month - 1 + k) % 12 + 1; for (const f of fest) if (f.month === m && (k > 0 || self.festRange(f)[1] >= c.dayOfMonth)) nx.push(f.day ? `${m}월 ${self.festRange(f)[0]}일 ${f.name}` : `${m}월 ${f.name}`); }
        b.insertAdjacentHTML('beforeend', `<p class="hint">실제 달력과 같아요 (하루 = 24분). 계절: 3~5월 봄 · 6~8월 여름 · 9~11월 가을 · 12~2월 겨울<br>다가오는 행사${ahead > 1 ? ` (${ahead}달 앞까지)` : ''}: ${nx.slice(0, 8).join(' · ') || '없음'}</p>`);
        if (calF && calF.fx.weather) b.insertAdjacentHTML('beforeend', `<p class="hint">🌤️ 오늘 날씨: ${{ clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' }[self.g.sky.weather]}</p>`);
      }
    });
  };
  P.festivalsFor = function (cid) {
    const F = D().festivals || {};
    let list = F[cid] || [];
    if (!list.length && D().countries && D().countries[cid]) list = D().countries[cid].festivals || [];
    return list.filter((f) => f && typeof f === 'object').map((f) => Object.assign({ month: f.month || 1 }, f));
  };
  P.checkFestival = function () {
    const c = this.g.clock;
    const fest = this.festivalsFor(this.g.worldId === 'korea' ? 'korea' : this.g.worldId);
    const today = fest.filter((f) => { if (f.month !== c.month) return false; const r = this.festRange(f); return c.dayOfMonth >= r[0] && c.dayOfMonth <= r[1]; }).sort((a, b) => (a.day ? (a.days || 1) : 99) - (b.day ? (b.days || 1) : 99))[0]; // 하루짜리 행사 우선
    this.festival = today || null;
    const key = today ? today.name + c.year + '-' + c.month : null;
    this.s.festSeen = this.s.festSeen || {};
    if (today && this._festMsg !== key && this.s.lastFest !== key && !this.s.festSeen[key]) {
      this._festMsg = key; this.s.lastFest = key; this.s.festSeen[key] = 1;
      for (const k in this.s.festSeen) if (!k.includes(String(c.year))) delete this.s.festSeen[k]; // 지난해 기록 정리
      const e = today.effect || {};
      const extra = [];
      if (e.discount) extra.push('🏷️ 할인: ' + Object.keys(e.discount).map((k) => `${k} ${Math.round(e.discount[k] * 100)}%`).join(', '));
      if (e.special) { const it = itemsOf(); const names = e.special.map((x) => it[x] && it[x].name).filter(Boolean); if (names.length) extra.push('⭐ 특별 상품: ' + names.join(', ')); }
      if (e.money) { this.earn(e.money, today.name + ' 용돈'); extra.push(`💰 ${HC.won(e.money)}을 받았어요`); }
      if (e.closed) extra.push('🚫 쉬는 곳: ' + e.closed.join(', '));
      const r = this.festRange(today), note = this.festDateNote(today);
      const when = today.day ? `📅 ${c.month}월 ${r[0]}일${r[1] > r[0] ? ` ~ ${r[1]}일` : ''}${note}` : `📅 ${c.month}월 내내`;
      this.message('🎉 ' + today.name, `${when}\n${today.desc || ''}${extra.length ? '\n' + extra.join('\n') : ''}`);
      this.g.ui.toast(`🎉 ${r[0] === c.dayOfMonth || !today.day ? '오늘은' : '지금은'} ${today.name}${r[1] > r[0] ? ' 기간' : ''}! ${today.desc || ''}`, 6);
      this.s.mood = Math.min(100, this.s.mood + (e.mood || 4));
      if (e.health) this.s.health = Math.min(100, this.s.health + e.health);
      if (this.g.world && this.g.world.setFestival) this.g.world.setFestival(today);
    }
  };

  // 냉장고 · 수납장 (냉장고 칸 = 가구 fx.slots)
  S.fridge = function () {
    if (!this.fridgeCap()) { this.g.ui.toast('냉장고가 없어요. 쇼핑몰 가구관에서 사세요'); return; }
    this._boxPanel(`🧊 ${(this.bestFurn('fridge') || {}).name || '냉장고'}`, this.s.fridge, true);
  };
  S.storage = function () { this._boxPanel('📦 수납장', this.s.storage); };
  P._boxPanel = function (title, box, isFridge) {
    const ui = this.g.ui, it = itemsOf(), self = this;
    ui.open({
      id: 'box', title, sub: '가방 ↔ 보관함', wide: true, render(b, panel) {
        const cap = isFridge ? self.fridgeCap() : Infinity;
        const used = () => box.reduce((a, x) => a + x.n, 0);
        if (isFridge) panel.setSub(`가방 ↔ 냉장고 · ${used()} / ${cap}칸`);
        const room = (n) => { if (!isFridge) return n; return Math.max(0, Math.min(n, cap - used())); };
        const cols = el('div', 'cols2');
        const left = el('div', 'col', '<h3>보관함</h3>'), right = el('div', 'col', `<h3>가방 (${self.bagUsed()}/${self.s.bagCap})</h3>`);
        if (!box.length) left.insertAdjacentHTML('beforeend', '<p class="empty">비어 있어요</p>');
        for (const x of box.slice()) {
          const d = it[x.id] || { name: x.id };
          const left_ = self.s.portions && self.s.portions[x.id] ? ` (+${self.s.portions[x.id]}회분 남음)` : '';
          const r = el('div', 'row', `<span>${d.emoji || '📦'} ${d.name} ×${x.n}${left_}</span>`);
          if (d.use && (d.use.hunger || d.use.thirst)) { const e = el('button', 'btn small primary', '먹기'); e.onclick = () => { x.n--; if (!x.n) box.splice(box.indexOf(x), 1); self.useItem(x.id); ui.toast(`${d.name} 냠냠`); panel.refresh(); }; r.appendChild(e); }
          const t = el('button', 'btn small', '가방에'); t.onclick = () => { if (self.addBag(x.id, 1)) { x.n--; if (!x.n) box.splice(box.indexOf(x), 1); panel.refresh(); } }; r.appendChild(t);
          left.appendChild(r);
        }
        for (const x of self.s.bag.slice()) {
          const d = it[x.id] || { name: x.id };
          if (isFridge && !self.isFridgeItem(x.id)) continue;
          const r = el('div', 'row', `<span>${d.emoji || '📦'} ${d.name} ×${x.n}</span>`);
          const put = (n) => { n = room(n); if (!n) { ui.toast('냉장고가 꽉 찼어요 (더 큰 냉장고는 가구관에서)'); return; } if (self.takeBag(x.id, n)) { const y = box.find((q) => q.id === x.id); if (y) y.n += n; else box.push({ id: x.id, n }); panel.refresh(); } };
          const t = el('button', 'btn small', '넣기'); t.onclick = () => put(1);
          const all = el('button', 'btn small', '전부'); all.onclick = () => put(x.n);
          r.append(t, all); right.appendChild(r);
        }
        cols.append(left, right); b.appendChild(cols);
      }
    });
  };

  // 요리: 가방 + 냉장고 + 수납장 재료 사용. 재료 portions(여러 번 쓰는 양념 등)는 s.portions 에 남은 횟수 기록
  S.stove = function () { this.openCooking(); };
  P.ingredientHave = function (id) {
    const it = itemsOf()[id] || {}, s = this.s;
    const units = this.bagCount(id) + ((s.fridge.find((x) => x.id === id) || {}).n || 0) + ((s.storage.find((x) => x.id === id) || {}).n || 0);
    return units * (it.portions || 1) + ((s.portions || {})[id] || 0);
  };
  P._takeUnit = function (id) {
    for (const box of [this.s.fridge, this.s.storage]) { const x = box.find((q) => q.id === id); if (x) { x.n--; if (!x.n) box.splice(box.indexOf(x), 1); return true; } }
    return this.takeBag(id, 1);
  };
  P.ingredientUse = function (id, n) {
    const it = itemsOf()[id] || {}, s = this.s; s.portions = s.portions || {};
    const per = it.portions || 1;
    while (n > 0) {
      if (s.portions[id] > 0) { const k = Math.min(n, s.portions[id]); s.portions[id] -= k; n -= k; if (!s.portions[id]) delete s.portions[id]; continue; }
      if (!this._takeUnit(id)) return false;
      s.portions[id] = per;
    }
    return true;
  };
  // 잡은 물고기(아이템 fishOf) 개수
  P.caughtFish = function () {
    const it = itemsOf(), out = [];
    for (const box of [this.s.bag, this.s.fridge, this.s.storage]) for (const x of box) if (it[x.id] && it[x.id].fishOf && !it[x.id].junk) out.push(x.id);
    return out;
  };
  P.recipeOk = function (r) {
    const needOk = Object.keys(r.need || {}).every((id) => this.ingredientHave(id) >= r.need[id]);
    const fishOk = !r.needFish || this.caughtFish().reduce((a, id) => a + this.bagCount(id) + ((this.s.fridge.find((x) => x.id === id) || {}).n || 0) + ((this.s.storage.find((x) => x.id === id) || {}).n || 0), 0) >= r.needFish;
    const toolOk = this.hasTool(r.tool);
    return { ok: needOk && fishOk && toolOk, needOk, fishOk, toolOk };
  };
  P.openCooking = function () {
    const ui = this.g.ui, it = itemsOf(), self = this;
    const R = D().recipes || [];
    const TOOL = { stove: '🔥 가스레인지', oven: '♨️ 오븐', micro: '📡 전자레인지', none: '🥢 도구 없이' };
    ui.open({
      id: 'cook', title: '🍳 요리하기', sub: `${self.skillName('cooking')} 실력 ${Math.round(self.s.skills.cooking || 0)} · 재료는 가방·냉장고·수납장에서 써요`, wide: true, tall: true,
      tabs: [{ id: 'can', label: '만들 수 있는 것' }, { id: 'all', label: '모든 레시피' }],
      render(b, panel) {
        const grid = el('div', 'grid');
        const list = R.filter((r) => panel.tab === 'all' || self.recipeOk(r).ok);
        if (!list.length) b.innerHTML = '<p class="empty">재료가 부족해요. 마트에서 식재료를 사 오세요! (모든 레시피 탭에서 필요한 재료 확인)</p>';
        for (const r of list) {
          const out = it[r.out] || {};
          const chk = self.recipeOk(r);
          const stove = r.tool && r.tool !== 'none' ? self.furniture().find((f) => f.tool === r.tool) : null;
          const mins = Math.round((r.time || 15) * (stove && stove.fx.cookTime ? stove.fx.cookTime : 1));
          const need = Object.keys(r.need || {}).map((id) => { const h = self.ingredientHave(id); const per = (it[id] || {}).portions; return `<span class="${h >= r.need[id] ? 'ok' : 'no'}">${(it[id] || {}).emoji || ''}${(it[id] || { name: id }).name} ${h}/${r.need[id]}${per ? '회' : ''}</span>`; }).join(' ')
            + (r.needFish ? ` <span class="${chk.fishOk ? 'ok' : 'no'}">🐟 잡은 물고기 ${r.needFish}마리</span>` : '');
          const c = el('div', 'card' + (chk.ok ? '' : ' dim'));
          c.innerHTML = `<div class="em">${r.emoji || out.emoji || '🍲'}</div><div class="nm">${r.name || out.name}</div><div class="ds">${need}</div><div class="pr"><span class="${chk.toolOk ? '' : 'no'}">${TOOL[r.tool] || ''}${chk.toolOk ? '' : ' 없음'}</span> · ${mins}분</div>`;
          if (chk.ok) {
            const go = el('button', 'btn small primary', '만들기');
            go.onclick = () => {
              for (const id in r.need) self.ingredientUse(id, r.need[id]);
              for (let k = 0; k < (r.needFish || 0); k++) { const f = self.caughtFish()[0]; if (f) self._takeUnit(f); }
              ui.closeAll();
              if (HC.sound) HC.sound.play('cook');
              self._activityTimer(`🍳 ${r.name || out.name} 만드는 중`, mins, () => {
                const bonus = (stove && stove.fx.cookBonus) || 0;
                const n = 1 + (Math.random() < ((self.s.skills.cooking || 0) / 200 + bonus) ? 1 : 0);
                for (let i = 0; i < n; i++) if (!self.addBag(r.out, 1, true)) self._store(r.out);
                self.addSkill('cooking', 1); self.s.stats.cooked++;
                self.s.mood = Math.min(100, self.s.mood + 5);
                ui.toast(`${r.emoji || out.emoji || '🍲'} ${r.name || out.name} 완성!${n > 1 ? ' (솜씨가 좋아서 2인분!)' : ''} 가방에 넣었어요`, 4);
              });
            };
            c.appendChild(go);
          }
          grid.appendChild(c);
        }
        b.appendChild(grid);
      }
    });
  };

  // ---------------- 옷 ----------------
  const SLOT_KO = { top: '상의', bottom: '하의', outer: '겉옷', shoes: '신발', hat: '모자', acc: '액세서리' };
  // data.clothes[].model → 캐릭터 모양 (actors.js 의 topStyle/bottomStyle/hatStyle)
  const TOP_STYLE = { tshirt: 'tee', longsleeve: 'tee', tank: 'tee', shirt: 'shirt', hoodie: 'hoodie', sweater: 'hoodie', cardigan: 'hoodie', blazer: 'suit', dress: 'dress', swimsuit: 'dress' };
  const HAT_STYLE = { cap: 'cap', beanie: 'beanie', santa: 'beanie', earmuffs: 'beanie', bucket: 'sun', brim: 'sun' };
  P.applyOutfit = function () {
    const s = this.s; if (!s) return;
    const C = D().clothes || {};
    const lk = Object.assign({}, HC.DEFAULT_LOOK, s.look || {});
    const txt = (c) => `${c.model || ''} ${c.style || ''} ${c.name || ''}`;
    for (const slot in s.outfit) {
      const c = C[s.outfit[slot]]; if (!c) continue;
      if (slot === 'top') { lk.top = c.color; lk.topStyle = TOP_STYLE[c.model] || (/셔츠|blouse|블라우스/.test(txt(c)) ? 'shirt' : /후드|니트/.test(txt(c)) ? 'hoodie' : /원피스/.test(txt(c)) ? 'dress' : 'tee'); }
      if (slot === 'bottom') { lk.bottom = c.color; lk.bottomStyle = c.model === 'shorts' || /반바지|swim/.test(txt(c)) ? 'shorts' : c.model === 'skirt' || /치마|스커트/.test(txt(c)) ? 'skirt' : 'pants'; }
      if (slot === 'shoes') lk.shoes = c.color;
      if (slot === 'hat') { lk.hat = c.color; lk.hatStyle = HAT_STYLE[c.model] || (/비니|beanie/.test(txt(c)) ? 'beanie' : /밀짚|버킷|sun/.test(txt(c)) ? 'sun' : 'cap'); }
      if (slot === 'outer') { if (c.model === 'blazer') { lk.topStyle = 'suit'; lk.top = c.color; } else lk.outer = c.color; }
      if (slot === 'acc') { if (c.model === 'scarf' || /목도리|머플러/.test(c.name)) lk.scarf = c.color; if (c.model === 'glasses' || /안경|선글라스/.test(c.name)) lk.glasses = true; }
    }
    if (this.g.player) this.g.player.setLook(lk);
  };
  P.wearingSwim = function () { const C = D().clothes || {}; return Object.values(this.s.outfit || {}).some((id) => C[id] && C[id].swim); };
  S.wardrobe = function () {
    const ui = this.g.ui, C = D().clothes || {}, self = this;
    const need = () => ({ winter: 2, autumn: 1, spring: 1, summer: 0 }[self.g.clock.season]);
    const wr = this.g.interior && this.g.interior.isHome ? this.bestFurn('wardrobe') : null;
    ui.open({
      id: 'wardrobe', title: `👔 ${wr ? wr.name : '옷장'}`, wide: true,
      tabs: Object.keys(SLOT_KO).map((k) => ({ id: k, label: SLOT_KO[k] })),
      render(b, panel) {
        const n = new Set(self.s.clothes).size;
        panel.setSub(`보온 ${self.warmth()} · ${self.g.clock.seasonKo}엔 보온 ${need()} 이상${self.g.clock.season === 'summer' ? ', 2 미만' : ''}이 좋아요${wr && wr.fx.slots ? ` · 옷 ${n}/${wr.fx.slots}벌` : ''}`);
        const own = [...new Set(self.s.clothes)].filter((id) => C[id] && C[id].slot === panel.tab);
        const grid = el('div', 'grid');
        const none = el('div', 'card' + (!self.s.outfit[panel.tab] ? ' sel' : ''), `<div class="em">🚫</div><div class="nm">기본 / 벗기</div>`);
        none.onclick = () => { delete self.s.outfit[panel.tab]; self.applyOutfit(); panel.refresh(); };
        grid.appendChild(none);
        for (const id of own) {
          const c = C[id];
          const card = el('div', 'card' + (self.s.outfit[panel.tab] === id ? ' sel' : ''), `<div class="sw" style="background:#${(c.color || 0).toString(16).padStart(6, '0')}"></div><div class="nm">${c.name}</div><div class="ds">보온 ${c.warm || 0}${c.season ? ' · ' + c.season.map((x) => HC.SEASON_KO ? HC.SEASON_KO[x] : x).join('') : ''}${c.swim ? ' · 🏊' : ''}</div>`);
          card.onclick = () => { self.s.outfit[panel.tab] = id; if (c.full) delete self.s.outfit.bottom; self.applyOutfit(); panel.refresh(); };
          grid.appendChild(card);
        }
        if (!own.length) b.insertAdjacentHTML('beforeend', `<p class="hint">이 종류 옷이 없어요. 옷가게나 쇼핑몰 패션관에서 사 보세요.</p>`);
        b.appendChild(grid);
        const lookBtn = el('button', 'btn', '💇 기본 외모 (피부·머리)는 미용실에서 바꿀 수 있어요'); lookBtn.disabled = true; b.appendChild(lookBtn);
      }
    });
  };
  // 옷 파는 곳: data.clothes[].store ('clothes' 옷가게 · 'mall' 쇼핑몰 · 'outdoor' 아웃도어 · 'waterpark'). 'job' = 유니폼(안 팖)
  const CLOTHES_STORES = { clothes: ['clothes'], mall: ['clothes', 'mall', 'outdoor'], outdoor: ['outdoor'], waterpark: ['waterpark', 'mall'] };
  S.clothes = function (p) {
    const ui = this.g.ui, C = D().clothes || {}, self = this;
    const store = (p.data && p.data.store) || 'clothes';
    const allow = CLOTHES_STORES[store] || [store];
    const ids = Object.keys(C).filter((id) => C[id].store !== 'job' && !C[id].uniform && allow.includes(C[id].store));
    ui.open({
      id: 'clothes', title: p.name || '옷가게', wide: true, tall: true, tabs: Object.keys(SLOT_KO).map((k) => ({ id: k, label: SLOT_KO[k] })),
      render(b, panel) {
        panel.setSub(`현금 ${HC.won(self.s.money)} · 산 옷은 바로 입어 볼 수 있어요`);
        const grid = el('div', 'grid');
        const season = self.g.clock.season;
        const list = ids.filter((i) => C[i].slot === panel.tab).sort((x, y) => (C[y].season && C[y].season.includes(season) ? 1 : 0) - (C[x].season && C[x].season.includes(season) ? 1 : 0));
        for (const id of list) {
          const c = C[id], own = self.s.clothes.includes(id);
          const disc = Math.min(self.discount(store), self.discount('clothes'));
          const pr = Math.round(c.price * disc / 100) * 100;
          const inSeason = !c.season || c.season.includes(season);
          const card = el('div', 'card' + (own ? ' sel' : ''), `<div class="sw" style="background:#${(c.color || 0).toString(16).padStart(6, '0')}"></div><div class="nm">${c.name}</div><div class="ds">보온 ${c.warm || 0} · ${c.style || ''}${inSeason ? '' : ' · 철 지난 옷'}${c.swim ? ' · 🏊 수영복' : ''}</div><div class="pr">${own ? '가지고 있음' : HC.won(pr)}</div>`);
          const row = el('div', 'btnrow');
          if (!own) { const buy = el('button', 'btn small primary', '사기'); buy.onclick = () => { if (!self.pay(pr, c.name)) return; self.s.clothes.push(id); self.s.outfit[c.slot] = id; if (c.full) delete self.s.outfit.bottom; self.applyOutfit(); ui.toast(`👕 ${c.name} 구매 · 입었어요!`); panel.refresh(); }; row.appendChild(buy); }
          else { const wear = el('button', 'btn small', self.s.outfit[c.slot] === id ? '입는 중' : '입기'); wear.onclick = () => { self.s.outfit[c.slot] = id; if (c.full) delete self.s.outfit.bottom; self.applyOutfit(); panel.refresh(); }; row.appendChild(wear); }
          card.appendChild(row); grid.appendChild(card);
        }
        if (!list.length) b.insertAdjacentHTML('beforeend', '<p class="empty">이 종류는 여기서 팔지 않아요</p>');
        b.appendChild(grid);
      }
    });
  };

  // ---------------- 은행 · ATM (data.bank) ----------------
  S.atm = function () { this.openBank(true); };
  S.bank = function () { this.openBank(false); };
  // 연소득 (대출 한도): 회사 월급 × 12, 알바 시급 × 4시간 × 20일 × 12
  P.annualIncome = function () {
    const j = this.s.job; if (!j) return 0;
    const J = (D().jobs || {})[j.id]; if (!J) return 0;
    return j.kind === 'company' ? this.salary() * 12 : (J.wage || 0) * 4 * 20 * 12;
  };
  P.loanLimit = function (L) {
    const s = this.s, by = s.bank.loansBy || {};
    const used = by[L.id] || 0;
    let lim = 0;
    if (L.id === 'loan_credit') { const inc = this.annualIncome(); lim = inc ? inc * (L.limitIncomeMul || 1.2) : (L.noIncomeMax || 3000000); }
    else if (L.id === 'loan_mortgage') { const owned = s.homes.filter((h) => h.owned); const val = owned.reduce((a, h) => a + (h.price || 0), 0); lim = val * (owned.length === 1 ? (L.firstHomeLtv || L.ltv || 0.7) : (L.ltv || 0.7)) * (1 + ((s.econ && s.econ.ltvAdj) || 0)); }
    else if (L.id === 'loan_jeonse') { const j = s.homes.filter((h) => h.jeonse).reduce((a, h) => a + (h.deposit || 0), 0); lim = Math.min(L.max || Infinity, j * (L.ofDeposit || 0.8)); }
    else if (L.id === 'loan_car') { lim = s.cars.reduce((a, c) => a + c.price, 0) * (L.ofPrice || 0.8); }
    return Math.max(0, Math.round(lim / 10000) * 10000 - used);
  };
  P._recalcLoan = function () {
    const by = this.s.bank.loansBy || {}, Ls = (D().bank || {}).loans || [];
    let tot = 0, w = 0;
    for (const id in by) { const L = Ls.find((x) => x.id === id) || { rate: 0.052 }; tot += by[id]; w += by[id] * L.rate; }
    this.s.bank.loan = tot; this.s.bank.loanRate = tot ? w / tot : 0;
  };
  P.openBank = function (atm) {
    const ui = this.g.ui, self = this, B = D().bank || {};
    const s = this.s;
    s.bank.installs = s.bank.installs || [];
    if (!s.bank.loansBy) { s.bank.loansBy = {}; if (s.bank.loan > 0) s.bank.loansBy.loan_credit = s.bank.loan; }
    const c = this.g.clock;
    const bankHours = !c.isWeekend && c.hour >= 9 && c.hour < 16;
    const fee = atm && !bankHours ? (B.atmFee || 1300) : 0;
    const tabs = atm ? [{ id: 'acc', label: '입출금' }] : [{ id: 'acc', label: '입출금' }, { id: 'dep', label: '예금·적금' }, { id: 'loan', label: '대출' }, { id: 'hist', label: '거래내역' }];
    const rate = (B.savings && B.savings.rate != null) ? B.savings.rate : 0.001;
    ui.open({
      id: 'bank', title: atm ? '🏧 ATM' : `🏦 ${B.name || '은행'}`, tabs,
      render(b, panel) {
        const dsum = s.bank.deposits.reduce((a, d) => a + d.amt, 0) + s.bank.installs.reduce((a, d) => a + d.amt, 0);
        panel.setSub(`현금 ${HC.won(s.money)} · ${(B.savings || {}).name || '보통예금'} ${HC.won(s.bank.savings)} · 예적금 ${HC.won(dsum)} · 대출 ${HC.won(s.bank.loan)}`);
        if (panel.tab === 'acc') {
          b.insertAdjacentHTML('beforeend', `<p class="msg">${(B.savings || {}).name || '보통예금'} 이자: 연 ${(rate * 100).toFixed(1)}% (매일 조금씩 붙어요)${fee ? `<br>⏰ 영업시간(평일 9~16시) 외 출금 수수료 ${HC.won(fee)}` : ''}</p>`);
          const row = el('div', 'btnrow');
          const dep = el('button', 'btn primary', '💵 입금'); dep.onclick = () => ui.askNumber('입금', '얼마를 넣을까요?', Math.floor(s.money / 10000) * 10000, s.money, (n) => { n = Math.min(n, s.money); if (n <= 0) return; s.money -= n; s.bank.savings += n; self._log(-n, '예금 입금'); panel.refresh(); }, '원');
          const wd = el('button', 'btn', '💳 출금'); wd.onclick = () => ui.askNumber('출금', `얼마를 뺄까요?${fee ? ` (수수료 ${HC.won(fee)})` : ''}`, Math.min(s.bank.savings, 100000), Math.max(0, s.bank.savings - fee), (n) => { n = Math.min(n, s.bank.savings - fee); if (n <= 0) return; s.bank.savings -= n + fee; s.money += n; self._log(n, '예금 출금'); if (fee) self._log(-fee, 'ATM 수수료'); panel.refresh(); }, '원');
          row.append(dep, wd); b.appendChild(row);
        } else if (panel.tab === 'dep') {
          b.insertAdjacentHTML('beforeend', '<p class="msg">정기예금: 돈을 묶어 두면 만기에 이자를 더 줘요. 적금: 매달 1일 통장(없으면 현금)에서 자동 납입.</p>');
          for (const pl of B.deposits || []) {
            const r = el('div', 'row', `<span>${pl.name || pl.months + '개월 정기예금'}</span><span class="dim">연 ${(pl.rate * 100).toFixed(1)}% · 최소 ${HC.wonShort(pl.min || 0)}</span>`);
            const go = el('button', 'btn small primary', '가입'); go.onclick = () => ui.askNumber(pl.name, `${pl.months}개월 · 연 ${(pl.rate * 100).toFixed(1)}%. 얼마를 맡길까요? (현금에서, 최소 ${HC.won(pl.min || 0)})`, Math.max(pl.min || 0, 1000000), s.money, (n) => { n = Math.min(n, s.money); if (n < (pl.min || 10000)) { ui.toast(`최소 ${HC.won(pl.min || 10000)}부터 가입할 수 있어요`); return; } s.money -= n; s.bank.deposits.push({ id: pl.id, name: pl.name, amt: n, rate: pl.rate, months: pl.months, end: self.g.clock.day + pl.months * HC.DAYS_PER_MONTH }); self._log(-n, pl.name + ' 가입'); panel.refresh(); }, '원');
            r.appendChild(go); b.appendChild(r);
          }
          for (const pl of B.installments || []) {
            const r = el('div', 'row', `<span>${pl.name}</span><span class="dim">연 ${(pl.rate * 100).toFixed(1)}% · ${pl.months}개월 · 월 최대 ${HC.wonShort(pl.monthlyMax)}</span>`);
            const go = el('button', 'btn small primary', '가입'); go.onclick = () => ui.askNumber(pl.name, `매달 얼마씩 넣을까요? (최대 ${HC.won(pl.monthlyMax)}, 첫 회는 지금 현금에서)`, pl.monthlyMax, pl.monthlyMax, (n) => { n = Math.min(n, pl.monthlyMax); if (n < 10000) return; if (!self.pay(n, pl.name + ' 1회차')) return; s.bank.installs.push({ id: pl.id, name: pl.name, rate: pl.rate, months: pl.months, monthly: n, amt: n, paid: 1 }); panel.refresh(); }, '원');
            r.appendChild(go); b.appendChild(r);
          }
          for (const d of s.bank.deposits) b.insertAdjacentHTML('beforeend', `<div class="row"><span>📄 ${d.name || '정기예금'} ${HC.won(d.amt)}</span><span class="dim">만기까지 ${Math.max(0, d.end - self.g.clock.day)}일</span></div>`);
          for (const d of s.bank.installs) b.insertAdjacentHTML('beforeend', `<div class="row"><span>📒 ${d.name} ${HC.won(d.amt)}</span><span class="dim">${d.paid}/${d.months}회 납입 · 월 ${HC.wonShort(d.monthly)}</span></div>`);
        } else if (panel.tab === 'loan') {
          b.insertAdjacentHTML('beforeend', `<p class="msg">대출 이자는 매달 1일에 내요. 지금 평균 금리 연 ${((s.bank.loanRate || 0) * 100).toFixed(2)}% · 연소득(추정) ${HC.won(self.annualIncome())}</p>`);
          for (const L of B.loans || []) {
            const lim = self.loanLimit(L), used = s.bank.loansBy[L.id] || 0;
            const r = el('div', 'jobcard', `<div class="nm">${L.name} <span class="dim">연 ${(L.rate * 100).toFixed(1)}%</span></div><div class="ds">${L.desc || ''}</div><div class="pr">빌린 돈 ${HC.won(used)} · 추가 한도 ${HC.won(lim)}</div>`);
            const row = el('div', 'btnrow');
            const take = el('button', 'btn small primary', '대출 받기'); take.disabled = lim <= 0;
            take.onclick = () => ui.askNumber(L.name, '얼마를 빌릴까요?', Math.min(lim, 10000000), lim, (n) => { n = Math.min(n, lim); if (n <= 0) return; s.bank.loansBy[L.id] = used + n; self._recalcLoan(); s.money += n; self._log(n, L.name); panel.refresh(); }, '원');
            const back = el('button', 'btn small', '갚기'); back.disabled = !used;
            back.onclick = () => ui.askNumber('상환', '얼마를 갚을까요?', Math.min(used, s.money), Math.min(used, s.money), (n) => { n = Math.min(n, used, s.money); if (n <= 0) return; s.bank.loansBy[L.id] = used - n; if (!s.bank.loansBy[L.id]) delete s.bank.loansBy[L.id]; self._recalcLoan(); s.money -= n; self._log(-n, L.name + ' 상환'); panel.refresh(); }, '원');
            row.append(take, back); r.appendChild(row); b.appendChild(r);
          }
        } else {
          const list = el('div', 'list');
          for (const h of s.bank.history.slice(0, 40)) list.insertAdjacentHTML('beforeend', `<div class="row"><span>${h.d} ${h.t} · ${h.why}</span><span class="${h.amt >= 0 ? 'up' : 'down'}">${h.amt >= 0 ? '+' : ''}${HC.won(h.amt)}</span></div>`);
          b.appendChild(list);
        }
      }
    });
  };

  // ---------------- 복권 (data.lottery.lotto · scratch) ----------------
  const lottoD = () => ((D().lottery || {}).lotto) || { price: 1000, drawDay: 6, drawHour: 20, pick: 6, of: 45, maxPerDraw: 100000, tiers: [] };
  S.lotto = function () {
    const ui = this.g.ui, self = this, Lo = lottoD(), Sc = (D().lottery || {}).scratch;
    const price = Lo.price || 1000;
    const WD = ['일', '월', '화', '수', '목', '금', '토'];
    const maxN = Math.floor((Lo.maxPerDraw || 100000) / price);
    ui.open({
      id: 'lotto', title: `🎟️ ${Lo.name || '로또 6/45'}`, sub: `한 장 ${HC.won(price)} · 매주 ${WD[Lo.drawDay != null ? Lo.drawDay : 6]}요일 ${Lo.drawHour || 20}시 추첨`, wide: true,
      render(b, panel) {
        const pend = self.s.lotto;
        const of = Lo.of || 45, pk = Lo.pick || 6;
        b.insertAdjacentHTML('beforeend', `<p class="msg">1~${of} 중 ${pk}개 숫자. ${(Lo.tiers || []).map((t) => `${t.name} ${t.match}`).join(' · ')}<br>지금 가진 복권 ${pend.length}장 (한 회차 최대 ${maxN}장)</p>`);
        const row = el('div', 'btnrow');
        for (const n of [1, 5, 10]) { const x = el('button', 'btn' + (n === 1 ? ' primary' : ''), `자동 ${n}장 (${HC.won(price * n)})`); x.onclick = () => { if (pend.length + n > maxN) { ui.toast('한 회차에 더 살 수 없어요'); return; } if (!self.pay(price * n, '복권')) return; for (let i = 0; i < n; i++) pend.push(self._autoNums()); ui.toast(`🎟️ 복권 ${n}장 샀어요. 행운을 빌어요!`); panel.refresh(); }; row.appendChild(x); }
        b.appendChild(row);
        const pick = el('div', 'lotto-pick');
        const chosen = new Set();
        for (let i = 1; i <= of; i++) { const x = el('button', 'ball', i); x.onclick = () => { if (chosen.has(i)) chosen.delete(i); else if (chosen.size < pk) chosen.add(i); x.classList.toggle('on', chosen.has(i)); }; pick.appendChild(x); }
        b.appendChild(el('h3', '', '직접 고르기'));
        b.appendChild(pick);
        const man = el('button', 'btn', '고른 번호로 1장 사기'); man.onclick = () => { if (chosen.size !== pk) { ui.toast(`숫자 ${pk}개를 골라 주세요`); return; } if (!self.pay(price, '복권')) return; pend.push([...chosen].sort((a, c) => a - c)); ui.toast('🎟️ 샀어요!'); panel.refresh(); };
        b.appendChild(man);
        if (Sc) {
          b.appendChild(el('h3', '', `🪙 ${Sc.name}`));
          const sc = el('button', 'btn primary', `긁기 1장 (${HC.won(Sc.price)})`); sc.onclick = () => self.scratchTicket(); b.appendChild(sc);
        }
        if (pend.length) b.insertAdjacentHTML('beforeend', `<h3>내 복권</h3>` + pend.slice(-8).map((t) => `<div class="row">${t.map((n) => `<span class="ball sm">${n}</span>`).join('')}</div>`).join(''));
        const last = self.s.lottoHistory[0];
        if (last) b.insertAdjacentHTML('beforeend', `<p class="hint">지난 당첨 번호: ${last.nums.join(', ')} + 보너스 ${last.bonus}</p>`);
      }
    });
  };
  // 즉석 복권: tiers 의 odds 로 한 번 뽑기
  P.scratchTicket = function () {
    const Sc = (D().lottery || {}).scratch; if (!Sc) return;
    if (!this.pay(Sc.price, Sc.name)) return;
    let r = Math.random(), win = null;
    for (const t of Sc.tiers || []) { if (r < t.odds) { win = t; break; } r -= t.odds; }
    if (win) { const net = win.prize - this.lottoTax(win.prize); this.earn(net, Sc.name + ' ' + win.name); this.g.ui.toast(`🪙 ${win.name} 당첨! +${HC.won(net)}`, 5); if (win.prize >= 1000000) this.message('🪙 즉석 복권 당첨!', `${win.name} ${HC.won(win.prize)} (세후 ${HC.won(net)})`); }
    else this.g.ui.toast('🪙 꽝… 다음 기회에!');
  };
  // 세금: 300만원 이상 22%, 3억 초과분 33% (data.lottery.lotto.tax)
  P.lottoTax = function (prize) {
    const T = (lottoD().tax || [{ over: 3000000, rate: 0.22 }, { over: 300000000, rate: 0.33 }]).slice().sort((a, b) => a.over - b.over);
    if (!T.length || prize < T[0].over) return 0;
    let tax = 0;
    for (let i = 0; i < T.length; i++) {
      const lo = i === 0 ? 0 : T[i].over, hi = i + 1 < T.length ? T[i + 1].over : Infinity;
      if (prize > lo) tax += (Math.min(prize, hi) - lo) * T[i].rate;
    }
    return Math.round(tax);
  };
  P._autoNums = function () { const Lo = lottoD(), of = Lo.of || 45, pk = Lo.pick || 6; const a = []; while (a.length < pk) { const n = 1 + Math.floor(Math.random() * of); if (!a.includes(n)) a.push(n); } return a.sort((x, y) => x - y); };
  // 추첨 시각(drawDay 요일 drawHour 시)이 지났으면 추첨. prevDay 를 주면 그날(자는 동안 지나간 날) 추첨 여부 확인
  P.checkLotto = function (prevDay) {
    const s = this.s; if (!s) return;
    const Lo = lottoD(), c = this.g.clock;
    const dd = Lo.drawDay != null ? Lo.drawDay : 6, dh = Lo.drawHour || 20;
    const wdOf = (day) => (day % 7 + 1) % 7;
    if (prevDay != null) { if (prevDay >= 0 && wdOf(prevDay) === dd && s.lastDraw !== prevDay) { s.lastDraw = prevDay; this.drawLotto(); } return; }
    if (wdOf(c.day) === dd && c.hour >= dh && s.lastDraw !== c.day) { s.lastDraw = c.day; this.drawLotto(); }
  };
  P.drawLotto = function () {
    const s = this.s, Lo = lottoD();
    let nums = this._autoNums();
    // 1등은 한 장당 jackpotChance(0.00123%) 확률. 당첨되면 그 표가 당첨 번호가 됨
    const jc = Lo.jackpotChance || 0, tk = (t0) => Array.isArray(t0) ? t0 : (t0 && t0.nums) || [];
    let jackpot = false;
    for (const t0 of s.lotto || []) { const t = tk(t0); if (t.length === 6 && Math.random() < jc) { nums = t.slice().sort((a, b) => a - b); jackpot = true; break; } }
    // 당첨이 아니면 우연히 6개가 다 맞는 일이 없게 (확률을 정확히 유지)
    if (!jackpot && jc) for (let k = 0; k < 30 && (s.lotto || []).some((t0) => { const t = tk(t0); return t.length === 6 && t.every((n) => nums.includes(n)); }); k++) nums = this._autoNums();
    let bonus; do { bonus = 1 + Math.floor(Math.random() * (Lo.of || 45)); } while (nums.includes(bonus));
    s.lottoHistory.unshift({ nums, bonus, d: this.g.clock.dateStr() }); if (s.lottoHistory.length > 10) s.lottoHistory.length = 10;
    if (!s.lotto.length) return;
    const tiers = Lo.tiers || [];
    const prizeOf = (rank) => (tiers.find((t) => t.rank === rank) || {}).prize || 0;
    let total = 0, tax = 0; const wins = [];
    for (const t0 of s.lotto) {
      const t = Array.isArray(t0) ? t0 : (t0 && t0.nums) || [];
      const m = t.filter((n) => nums.includes(n)).length;
      // 1등 6개 · 2등 5개+보너스 · 3등 5개 · 4등 4개 · 5등 3개
      const rank = m === 6 ? 1 : m === 5 && t.includes(bonus) ? 2 : m === 5 ? 3 : m === 4 ? 4 : m === 3 ? 5 : 0;
      if (rank) { const v = prizeOf(rank); total += v; tax += this.lottoTax(v); wins.push(((tiers.find((x) => x.rank === rank) || {}).name) || rank + '등'); }
    }
    const n = s.lotto.length; s.lotto = [];
    if (total) { const net = total - tax; if (HC.sound) HC.sound.play('lottoWin'); this.earn(net, '복권 당첨'); this.message('🎉 복권 당첨!', `당첨 번호 ${nums.join(', ')} + ${bonus}\n${wins.join(', ')} — 총 ${HC.won(total)}${tax ? ` (세금 ${HC.won(tax)} 제외 ${HC.won(net)})` : ''}!`); this.g.ui.toast(`🎉 복권 당첨! ${wins.join(', ')} · ${HC.won(net)}`, 8); }
    else this.message('🎟️ 복권 결과', `당첨 번호 ${nums.join(', ')} + ${bonus}\n${n}장 모두 꽝… 다음 주에 다시!`);
  };
})(window.HC);
