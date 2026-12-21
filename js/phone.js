// =====================================================================
// 휴대폰 · 컴퓨터 앱 (주식 · 은행 · 구인 · 배달 · 택시 · 메시지 · 날씨 · 가계부 · 반려동물) · 지도
// =====================================================================
(function (HC) {
  'use strict';
  const el = HC.el;
  const D = () => HC.DATA || {};
  const P = HC.Life.prototype;
  const S = P.services;

  const APPS = [
    ['stock', '📈', '주식'], ['bank', '🏦', '은행'], ['jobs', '💼', '구인'], ['delivery', '🛵', '배달'], ['taxi', '🚕', '택시'],
    ['msg', '💬', '메시지'], ['weather', '🌤️', '날씨'], ['ledger', '📒', '가계부'], ['pets', '🐾', '반려동물'], ['calendar', '📅', '달력'],
    ['map', '🗺️', '지도'], ['fishdex', '🐟', '물고기 도감'], ['shop', '🛒', '온라인 쇼핑'], ['news', '📰', '뉴스'], ['profile', '🪪', '내 정보']
  ];

  P.phone = function (big) {
    const ui = this.g.ui, self = this;
    const unread = this.s.messages.filter((m) => !m.read).length;
    ui.open({
      id: 'phone', title: big ? '💻 컴퓨터' : '📱 휴대폰', sub: `${this.g.clock.timeStr()} · ${HC.won(this.s.money)}`, wide: !!big,
      render(b) {
        const grid = el('div', 'apps');
        for (const [id, em, nm] of APPS) {
          const a = el('button', 'app', `<span class="ic">${em}</span><span>${nm}${id === 'msg' && unread ? ` <b class="badge">${unread}</b>` : ''}</span>`);
          a.onclick = () => self.app(id);
          grid.appendChild(a);
        }
        b.appendChild(grid);
      }
    });
  };
  S.pc = function () { this.phone(true); };

  P.app = function (id) {
    const ui = this.g.ui, self = this, s = this.s;
    if (id === 'bank') return this.openBank(false);
    if (id === 'calendar') return this.openCalendar();
    if (id === 'map') return this.mapPanel();
    if (id === 'taxi') return this.mapPanel(true);
    if (id === 'pets') return S.petcare.call(this);
    if (id === 'stock') return this.stockApp();
    if (id === 'shop') return this.onlineShop();
    if (id === 'jobs') {
      const J = D().jobs || {};
      return ui.open({ id: 'app', title: '💼 구인 정보', wide: true, tabs: [{ id: 'pt', label: '알바' }, { id: 'co', label: '회사' }, { id: 'ab', label: '해외(워홀)' }], render(b, panel) {
        const kind = { pt: 'parttime', co: 'company', ab: 'abroad' }[panel.tab];
        const list = Object.keys(J).filter((k) => J[k].kind === kind);
        for (const k of list) {
          const j = J[k], req = self.meetsReq(j.req);
          const co = j.company && (D().companies || {})[j.company];
          const cn = j.country && (D().countries || {})[j.country];
          b.insertAdjacentHTML('beforeend', `<div class="jobcard"><div class="nm">💼 ${j.name}${co ? ' · ' + co.name : ''}${cn ? ' · ' + cn.flag + ' ' + cn.name : ''}</div><div class="ds">${j.desc || ''}</div><div class="pr">${j.kind === 'company' ? '월급' : '시급'} ${HC.won(j.wage)} · ${self.daysText(j)} ${self.hoursText(j)} ${j.season ? ' · ' + j.season.map((x) => HC.SEASON_KO ? HC.SEASON_KO[x] : x).join('') + ' 한정' : ''}</div><div class="post">${self.workplaceHtml(j, placeKo(j.place))}</div>${self.jobPostHtml(k)}${!self.jobPost(k).open ? '' : req.ok ? '<div class="ok">지원 가능 ✅ — 근무지에 가서 지원하세요</div>' : `<div class="no">${req.why.join(' · ')}</div>`}</div>`);
          const wl = j.kind !== 'abroad' && self.workplacesOf(j)[0];
          if (wl) { const card = b.lastElementChild, mk = el('button', 'btn small', `📍 ${wl.p.name} 표시`); mk.onclick = () => { self.g.waypoint = wl.p; ui.toast(`📍 ${wl.p.name} 표시했어요 (화면 위 나침반)`); }; card.appendChild(mk); }
        }
      } });
    }
    if (id === 'profile') {
      const SK = D().skills || {}, E = D().education || {};
      return ui.open({ id: 'app', title: `🪪 ${s.name}`, wide: true, render(b) {
        b.insertAdjacentHTML('beforeend', `<p class="msg">학력: <b>${(E[s.edu] || {}).name || s.edu}</b> · 나이 ${s.age || 25}세${s.visa ? ' · ✈️ 워킹홀리데이 비자' : ''}<br>자격증: ${(s.certs || []).map((x) => self.certName(x)).join(', ') || '없음'}<br>${self.jobLine() || '💼 무직'}</p>`);
        const t = el('table', 'keys');
        for (const k in SK) t.insertAdjacentHTML('beforeend', `<tr><td>${SK[k].name}</td><td>${Math.floor(s.skills[k] || 0)}</td><td class="dim">${SK[k].desc || ''}</td></tr>`);
        b.appendChild(t);
      } });
    }
    if (id === 'delivery') {
      const M = D().menus || {};
      const it = D().items || {};
      const ids = [...new Set([].concat(M.restaurant_chicken || [], M.restaurant_pizza || [], M.restaurant_cn || [], M.restaurant_bunsik || [], M.restaurant_kr || []))].filter((x) => it[x] && !it[x].adult);
      const fee = ((D().phoneApps || []).find((a) => a.id === 'app_delivery') || {}).fee || 3000;
      return ui.open({ id: 'app', title: '🛵 배달 앱', wide: true, sub: `배달비 ${HC.won(fee)} · 30분 뒤 가방으로 (집에 있을 때만)`, render(b) {
        if (!(self.g.interior && self.g.interior.isHome)) { b.innerHTML = '<p class="empty">집에 있을 때 주문할 수 있어요 🏠</p>'; return; }
        const grid = el('div', 'grid');
        for (const x of ids.slice(0, 40)) {
          const d = it[x]; const pr = self.priceOf(x, 'restaurant') + fee;
          const c = el('div', 'card', `<div class="em">${d.emoji || '🍱'}</div><div class="nm">${d.name}</div><div class="pr">${HC.won(pr)}</div>`);
          const go = el('button', 'btn small primary', '주문'); go.onclick = () => { if (!self.pay(pr, d.name + ' 배달')) return; ui.closeAll(); self._activityTimer('🛵 배달 기다리는 중', 30, () => { if (!self.addBag(x, 1, true)) self._store(x); ui.toast(`🛵 ${d.name} 도착! (가방)`, 4); }); };
          c.appendChild(go); grid.appendChild(c);
        }
        b.appendChild(grid);
      } });
    }
    if (id === 'msg') {
      s.messages.forEach((m) => { m.read = true; });
      return ui.open({ id: 'app', title: '💬 메시지', render(b) {
        if (!s.messages.length) b.innerHTML = '<p class="empty">메시지가 없어요</p>';
        for (const m of s.messages) b.insertAdjacentHTML('beforeend', `<div class="msgcard"><div class="nm">${m.title} <span class="dim">${m.d}</span></div><div class="ds">${(m.body || '').replace(/\n/g, '<br>')}</div></div>`);
      } });
    }
    if (id === 'news') {
      const E = s.econ;
      return ui.open({ id: 'app', title: '📰 하루 뉴스', render(b) {
        const evs = E.events || (E.event ? [E.event] : []);
        b.insertAdjacentHTML('beforeend', `<div class="msgcard"><div class="nm">경제 지수 ${E.index.toFixed(1)} (${E.mood > 0.4 ? '📈 호황' : E.mood < -0.4 ? '📉 불황' : '➡️ 보합'}) · 기준금리 ${((E.rate || 0) * 100).toFixed(2)}%</div><div class="ds">${evs.length ? evs.map((e) => `🔔 ${e.name} — ${e.desc || ''}${e.left != null ? ` (남은 ${e.left}일)` : ''}`).join('<br>') : '큰 소식은 없어요.'}</div></div>`);
        b.appendChild(sparkline(E.hist, 560, 90));
        for (const n of s.newsLog.slice(0, 15)) b.insertAdjacentHTML('beforeend', `<div class="row"><span>${n.t}</span><span class="dim">${n.d}</span></div>`);
        const f = self.festival; if (f) b.insertAdjacentHTML('afterbegin', `<div class="msgcard fest"><div class="nm">🎉 ${f.name}</div><div class="ds">${f.desc || ''}</div></div>`);
      } });
    }
    if (id === 'weather') {
      const c = self.g.clock;
      return ui.open({ id: 'app', title: '🌤️ 날씨', render(b) {
        b.innerHTML = `<div class="big-weather">${{ clear: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️' }[self.g.sky.weather]}<div>${{ clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' }[self.g.sky.weather]}</div></div><p class="msg">${c.dateStr()} · ${c.seasonKo}<br>${{ spring: '벚꽃이 피는 따뜻한 봄이에요. 가벼운 겉옷을 챙기세요.', summer: '덥고 습한 여름! 워터파크 가기 좋은 날씨예요. 반팔·반바지 추천.', autumn: '단풍이 물드는 선선한 가을. 긴팔이 좋아요.', winter: '추운 겨울이에요. 패딩·목도리 필수! 강이 얼면 얼음낚시를 할 수 있어요.' }[c.season]}</p>`;
      } });
    }
    if (id === 'ledger') {
      return ui.open({ id: 'app', title: '📒 가계부', render(b) {
        const st = s.stats;
        const stockVal = Object.keys(s.stocks).reduce((a, k) => a + (s.stocks[k].qty || 0) * ((s.market[k] || {}).p || 0), 0);
        const homeVal = s.homes.filter((h) => h.owned).reduce((a, h) => a + (h.price || 0), 0) + s.homes.reduce((a, h) => a + (h.deposit || 0), 0) + (s.deposit && s.homes.some((h) => h.id === 'start_oneroom') ? 0 : 0);
        const carVal = s.cars.reduce((a, c) => a + c.price * 0.6, 0);
        const net = s.money + s.bank.savings + s.bank.deposits.reduce((a, d) => a + d.amt, 0) + stockVal + homeVal + carVal - s.bank.loan;
        b.innerHTML = `<table class="keys"><tr><td>현금</td><td>${HC.won(s.money)}</td></tr><tr><td>예금·적금</td><td>${HC.won(s.bank.savings + s.bank.deposits.reduce((a, d) => a + d.amt, 0))}</td></tr><tr><td>주식</td><td>${HC.won(stockVal)}</td></tr><tr><td>집·보증금</td><td>${HC.won(homeVal)}</td></tr><tr><td>차</td><td>${HC.won(carVal)}</td></tr><tr><td>대출</td><td>-${HC.won(s.bank.loan)}</td></tr><tr><td><b>순자산</b></td><td><b>${HC.won(net)}</b></td></tr><tr><td>번 돈 (총)</td><td>${HC.won(st.earned)}</td></tr><tr><td>쓴 돈 (총)</td><td>${HC.won(st.spent)}</td></tr><tr><td>잡은 물고기</td><td>${st.fish}마리</td></tr><tr><td>산책</td><td>${st.walks}번</td></tr><tr><td>요리</td><td>${st.cooked}번</td></tr></table>`;
      } });
    }
    if (id === 'fishdex') {
      const F = D().fish || {};
      return ui.open({ id: 'app', title: '🐟 물고기 도감', wide: true, sub: `${Object.keys(s.fishLog).length} / ${Object.keys(F).length}종`, render(b) {
        const grid = el('div', 'grid');
        for (const k in F) { const f = F[k], l = s.fishLog[k]; grid.insertAdjacentHTML('beforeend', `<div class="card${l ? '' : ' dim'}"><div class="em">${l ? f.emoji || '🐟' : '❔'}</div><div class="nm">${l ? f.name : '???'}</div><div class="ds">${(f.where || []).map((w) => ({ river: '강', sea: '바다', lake: '호수', ice: '얼음' }[w] || w)).join('·')} · ${(f.season || []).map((x) => HC.SEASON_KO[x]).join('')}</div><div class="pr">${l ? `${l.n}마리 · 최대 ${l.best}cm` : ''}</div></div>`); }
        b.appendChild(grid);
      } });
    }
  };
  function placeKo(p) { const k = { boat: '선착장', abroad: '해외', school: '학교', observatory: '전망대', realty: '부동산', stationery: '문구점', mart: '마트', conv: '편의점', cafe: '카페', restaurant: '식당', gym: '헬스장', hospital: '병원', library: '도서관', cinema: '영화관', gas: '주유소', bakery: '빵집', bar: '술집', clothes: '옷가게', mall: '쇼핑몰', office: '회사', bank: '은행', post: '우체국', pcbang: 'PC방', karaoke: '노래방', amuse: '놀이공원', waterpark: '워터파크', airport: '공항', fire: '소방서', police: '경찰서', adopt: '입양센터', hair: '미용실', motors: '모터스', casino: '카지노', marina: '선착장' }; return (Array.isArray(p) ? p : [p]).map((x) => k[x] || x).join('·'); }

  // 작은 선 그래프
  function sparkline(arr, w, h, col) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = 'spark';
    const x = c.getContext('2d');
    if (!arr || arr.length < 2) return c;
    const mn = Math.min(...arr), mx = Math.max(...arr), r = mx - mn || 1;
    x.strokeStyle = col || (arr[arr.length - 1] >= arr[0] ? '#ef4444' : '#3b82f6'); x.lineWidth = 2; x.beginPath();
    arr.forEach((v, i) => { const px = i / (arr.length - 1) * (w - 4) + 2, py = h - 4 - (v - mn) / r * (h - 8); i ? x.lineTo(px, py) : x.moveTo(px, py); });
    x.stroke();
    return c;
  }
  HC.sparkline = sparkline;

  // ---------------- 주식 ----------------
  P.stockApp = function () {
    const ui = this.g.ui, self = this, s = this.s, ST = D().stocks || {}, BK = D().bank || {};
    const fee = BK.stockFee != null ? BK.stockFee : 0.00015, tax = BK.stockTax != null ? BK.stockTax : 0.0015;
    const c = this.g.clock;
    const open = !c.isWeekend && c.hour >= 9 && c.hour < 15.5;
    ui.open({
      id: 'stock', title: '📈 하루 증권', wide: true, tall: true, tabs: [{ id: 'all', label: '전체 종목' }, { id: 'mine', label: '내 주식' }],
      render(b, panel) {
        const val = Object.keys(s.stocks).reduce((a, k) => a + (s.stocks[k].qty || 0) * s.market[k].p, 0);
        const cost = Object.keys(s.stocks).reduce((a, k) => a + (s.stocks[k].qty || 0) * s.stocks[k].avg, 0);
        panel.setSub(`${open ? '🟢 장 열림 (평일 9:00~15:30)' : '🔴 장 마감 — 평일 9시~15시30분에 거래'} · 현금 ${HC.won(s.money)} · 평가 ${HC.won(val)} (${val - cost >= 0 ? '+' : ''}${HC.won(val - cost)})`);
        const E = s.econ;
        b.insertAdjacentHTML('beforeend', `<div class="econ">경기 ${E.mood > 0.4 ? '📈 호황' : E.mood < -0.4 ? '📉 불황' : '➡️ 보합'} · 경제지수 ${E.index.toFixed(1)} · 기준금리 ${((E.rate || 0) * 100).toFixed(2)}%${(E.events || []).length ? ` · 🔔 ${E.events.map((e) => e.name).join(', ')}` : ''}</div>`);
        const ids = Object.keys(ST).filter((k) => panel.tab === 'all' || (s.stocks[k] && s.stocks[k].qty));
        if (!ids.length) b.insertAdjacentHTML('beforeend', '<p class="empty">보유한 주식이 없어요</p>');
        for (const k of ids) {
          const st = ST[k], m = s.market[k]; if (!m) continue;
          const prev = m.hist.length > 1 ? m.hist[m.hist.length - 2] : m.open;
          const ch = (m.p - prev) / prev * 100;
          const h = s.stocks[k];
          const r = el('div', 'stockrow');
          r.innerHTML = `<div class="sn"><b>${st.name}</b><span class="dim">${sectorKo(st.sector)}</span></div><div class="sp ${ch >= 0 ? 'up' : 'down'}">${HC.won(m.p)}<small>${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(2)}%</small></div><div class="sh">${h && h.qty ? `${h.qty}주 · 평단 ${HC.won(h.avg)}<br><span class="${m.p >= h.avg ? 'up' : 'down'}">${m.p >= h.avg ? '+' : ''}${((m.p - h.avg) / h.avg * 100).toFixed(1)}%</span>` : ''}</div>`;
          r.appendChild(sparkline(m.hist.concat(m.day.slice(1)), 120, 36));
          const buy = el('button', 'btn small primary', '사기'); buy.disabled = !open;
          buy.onclick = () => ui.askNumber(`${st.name} 사기`, `1주 ${HC.won(m.p)} · 수수료 ${(fee * 100).toFixed(3)}%`, 1, Math.floor(s.money / (m.p * (1 + fee))), (n) => { if (n <= 0) return; const amt = Math.ceil(n * m.p * (1 + fee)); if (!self.pay(amt, st.name + ' 매수')) return; const H = s.stocks[k] = s.stocks[k] || { qty: 0, avg: 0 }; H.avg = (H.avg * H.qty + m.p * n) / (H.qty + n); H.qty += n; ui.toast(`📈 ${st.name} ${n}주 매수`); panel.refresh(); }, '주');
          const sell = el('button', 'btn small', '팔기'); sell.disabled = !open || !(h && h.qty);
          sell.onclick = () => ui.askNumber(`${st.name} 팔기`, `1주 ${HC.won(m.p)} · 세금·수수료 ${((fee + tax) * 100).toFixed(3)}%`, h.qty, h.qty, (n) => { n = Math.min(n, h.qty); if (n <= 0) return; const amt = Math.floor(n * m.p * (1 - fee - tax)); self.earn(amt, st.name + ' 매도'); h.qty -= n; if (!h.qty) delete s.stocks[k]; ui.toast(`💰 ${st.name} ${n}주 매도 +${HC.won(amt)}`); panel.refresh(); }, '주');
          const bx = el('div', 'btncol'); bx.append(buy, sell); r.appendChild(bx);
          b.appendChild(r);
        }
        b.insertAdjacentHTML('beforeend', `<p class="hint">주가는 나라 경기(뉴스)와 업종 사건에 따라 움직여요. 경기 민감한 종목은 호황에 더 오르고 불황에 더 떨어져요. 배당주는 ${(BK.dividendMonths || [4, 8]).join('·')}월 1일에 배당금을 줘요.</p>`);
      }
    });
    // 장중에는 창이 열려 있는 동안 가격 갱신
    this._stockRefresh = setInterval(() => { const p = ui.stack.find((x) => x.id === 'stock'); if (!p) { clearInterval(this._stockRefresh); return; } }, 3000);
  };
  function sectorKo(s) { return { tech: 'IT·반도체', bio: '바이오', finance: '금융', auto: '자동차', food: '식품', entertainment: '엔터', energy: '에너지', construction: '건설', retail: '유통', travel: '여행·항공', game: '게임', shipping: '해운' }[s] || s || ''; }
  // 게임 시간 1시간마다 주가 움직임 (life.update 에서 호출되도록 연결)
  const origUpdate = P.update;
  P.update = function (dt) {
    origUpdate.call(this, dt);
    const c = this.g.clock;
    const hourKey = c.day * 24 + Math.floor(c.hour * 2) / 2;
    if (this._mkHour !== hourKey) { this._mkHour = hourKey; this._tickMarket(0.5); if (this.g.ui.stack.some((p) => p.id === 'stock') && !this.g.ui.stack.some((p) => p.id !== 'stock' && p.id !== 'phone')) this.g.ui.stack.find((p) => p.id === 'stock').refresh(); }
  };

  // ---------------- 온라인 쇼핑 (집으로 배송) ----------------
  P.onlineShop = function () {
    const ui = this.g.ui, self = this, it = D().items || {};
    const ship = ((D().phoneApps || []).find((a) => a.id === 'app_shop') || {}).shipping || 3000;
    const ids = Object.keys(it).filter((k) => !it[k].country && !it[k].adult && (it[k].stores || []).some((x) => ['mart', 'stationery', 'outdoor', 'mall', 'pet', 'fish'].includes(x))).slice(0, 160);
    ui.open({ id: 'online', title: '🛒 바로쇼핑 (온라인)', wide: true, tall: true, sub: `배송비 ${HC.won(ship)} · 다음 날 아침 집 수납장으로`, render(b) {
      const grid = el('div', 'grid');
      for (const k of ids) {
        const d = it[k], pr = self.priceOf(k, 'online');
        const c = el('div', 'card', `<div class="em">${d.emoji || '📦'}</div><div class="nm">${d.name}</div><div class="pr">${HC.won(pr)}</div>`);
        const go = el('button', 'btn small primary', '주문'); go.onclick = () => { if (!self.pay(pr + ship, d.name + ' 온라인 주문')) return; (self.s.parcels = self.s.parcels || []).push(k); ui.toast(`📦 ${d.name} 주문 완료! 내일 아침 집 수납장으로 와요`); };
        c.appendChild(go); grid.appendChild(c);
      }
      b.appendChild(grid);
    } });
  };
  const origNewDay = P.onNewDay;
  P.onNewDay = function (d) {
    origNewDay.call(this, d);
    if (this.s.parcels && this.s.parcels.length) { for (const k of this.s.parcels) this._storeTo(this.s.storage, k); this.message('📦 택배 도착', `주문한 물건 ${this.s.parcels.length}개가 집 수납장에 도착했어요.`); this.s.parcels = []; }
    if (this.s.travel && this.s.travel.kind === 'trip' && d - this.s.travel.since === 3) this.message('✈️ 여행', '여행 3일째! 귀국 항공권은 현지 공항에서 살 수 있어요.');
  };
  P._storeTo = function (box, id) { const b = box.find((x) => x.id === id); if (b) b.n++; else box.push({ id, n: 1 }); };

  // ---------------- 지도 ----------------
  const ICON = { door: '■', atm: '🏧', bus: '🚌', subway: '🚇', gas: '⛽', fish: '🎣', boat: '⛵', icefish: '🧊', ride: '🎢', view: '🌅', carlot: '🅿️', cablecar: '🚡', jethangar: '✈️', trail: '🥾', vending: '🥤', bench: '' };
  const TYPE_COL = { mart: '#16a34a', conv: '#22c55e', cafe: '#a16207', restaurant: '#ea580c', bar: '#9f1239', mall: '#db2777', cinema: '#7c3aed', office: '#334155', bank: '#1d4ed8', hospital: '#0284c7', police: '#1e3a8a', fire: '#dc2626', school: '#65a30d', airport: '#0ea5e9', apt: '#94a3b8', house: '#a8a29e', oneroom: '#f59e0b', observatory: '#6366f1', casino: '#b91c1c', amuse: '#ec4899', waterpark: '#06b6d4' };
  P.mapPanel = function (taxi) {
    const ui = this.g.ui, self = this, W = this.g.world;
    if (!W) return;
    ui.open({
      id: 'map', title: taxi ? '🚕 택시 — 목적지를 고르세요' : `🗺️ 지도 — ${W.name || (this.g.worldId === 'korea' ? '하루 시티' : ((D().countries || {})[this.g.worldId] || {}).city || '')}`, wide: true, tall: true,
      tabs: [{ id: 'map', label: '지도' }, { id: 'list', label: '장소 목록' }],
      render(b, panel) {
        const pts = W.points.filter((p) => p.kind === 'door' || ['subway', 'fish', 'boat', 'ride', 'view', 'cablecar', 'trail', 'gas', 'jethangar'].includes(p.kind));
        // 내 위치: 차 → 차 위치, 건물 안 → 그 건물 문 (실내 좌표는 도시 좌표가 아님)
        const me = self.g.vehicle ? self.g.vehicle.mesh.position : self.g.interior && self.g.interiorFrom ? self.g.interiorFrom : self.g.pos;
        if (panel.tab === 'list') {
          const q = el('input', 'search'); q.placeholder = '장소 검색 (예: 카페, 마트, 공항)'; b.appendChild(q);
          const list = el('div', 'list'); b.appendChild(list);
          const draw = () => {
            list.innerHTML = '';
            const t = q.value.trim();
            const items = pts.filter((p) => !t || (p.name || '').includes(t) || ((p.data && p.data.type) || '').includes(t)).sort((a, c) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(c.x - me.x, c.z - me.z)).slice(0, 80);
            for (const p of items) {
              const d = Math.hypot(p.x - me.x, p.z - me.z);
              const r = el('div', 'row', `<span>${ICON[p.kind] || '📍'} ${p.name || p.kind}${self._isMyHome(p) ? ' ⭐' : ''}</span><span class="dim">${Math.round(d)}m</span>`);
              const go = el('button', 'btn small', '🚕 택시'); go.onclick = () => self.taxiTo(p);
              const mark = el('button', 'btn small', '📍 표시'); mark.onclick = () => { self.g.waypoint = p; ui.toast(`📍 ${p.name} 표시했어요 (화면 위 나침반)`); };
              r.append(mark, go); list.appendChild(r);
            }
          };
          q.oninput = draw; draw();
          return;
        }
        // ---- 확대/이동되는 지도 (휠 = 확대, 드래그 = 이동, 버튼 +/−/내 위치) ----
        const B = W.bounds, base = self.mapBase(W);
        const size = Math.min(innerWidth * 0.8, 900), hh = Math.min(innerHeight * 0.62, 620);
        const c = document.createElement('canvas'); c.width = size; c.height = hh; c.className = 'mapcv';
        const x = c.getContext('2d');
        const fit = Math.min(size / (B.x1 - B.x0), hh / (B.z1 - B.z0));
        const V = self._mapView = self._mapView && self._mapView.world === W ? self._mapView : { world: W, z: 2.5, cx: me.x, cz: me.z };
        let hits = [];
        const clampV = () => { V.z = HC.clamp(V.z, 1, 14); const k = fit * V.z, hw = size / 2 / k, hd = hh / 2 / k; V.cx = (B.x1 - B.x0) < hw * 2 ? (B.x0 + B.x1) / 2 : HC.clamp(V.cx, B.x0 + hw, B.x1 - hw); V.cz = (B.z1 - B.z0) < hd * 2 ? (B.z0 + B.z1) / 2 : HC.clamp(V.cz, B.z0 + hd, B.z1 - hd); };
        const draw = () => {
          clampV();
          const k = fit * V.z, X = (wx) => size / 2 + (wx - V.cx) * k, Z = (wz) => hh / 2 + (wz - V.cz) * k;
          x.fillStyle = '#cfe0bd'; x.fillRect(0, 0, size, hh);
          x.imageSmoothingEnabled = true;
          x.drawImage(base.cv, X(B.x0), Z(B.z0), (B.x1 - B.x0) * k, (B.z1 - B.z0) * k);
          hits = [];
          for (const p of pts) {
            const px = X(p.x), pz = Z(p.z); if (px < -10 || pz < -10 || px > size + 10 || pz > hh + 10) continue;
            const t = p.data && p.data.type, s = Math.min(10, 4 + V.z * 0.6);
            if (p.kind === 'door') { x.fillStyle = TYPE_COL[t] || '#475569'; x.fillRect(px - s / 2, pz - s / 2, s, s); x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(px - s / 2, pz - s / 2, s, s); }
            else { x.font = `${Math.round(10 + V.z)}px sans-serif`; x.textAlign = 'center'; x.fillText(ICON[p.kind] || '•', px, pz + 4); }
            if (self._isMyHome(p)) { x.font = '18px sans-serif'; x.textAlign = 'center'; x.fillText('⭐', px, pz - 8); }
            hits.push({ p, px, pz });
          }
          // 이름: 크게 확대할수록 더 많이
          const BIG = ['mall', 'airport', 'observatory', 'amuse', 'waterpark', 'hospital', 'cinema', 'casino', 'motors', 'adopt', 'realty', 'library', 'gym', 'fire', 'police', 'school', 'oneroom'];
          x.textAlign = 'center'; x.lineJoin = 'round';
          const placed = [];
          for (const h of hits) {
            const p = h.p, t = p.data && p.data.type;
            if (!(V.z >= 5 || BIG.includes(t) || p.kind === 'subway' || p.kind === 'jethangar' || (V.z >= 3 && p.kind === 'door' && !['house', 'apt'].includes(t)))) continue;
            const fs = V.z >= 5 ? 12 : 11; x.font = `bold ${fs}px "Malgun Gothic", sans-serif`;
            const nm = p.kind === 'jethangar' ? '✈️ 전용기 격납고' : (p.name || '');
            const tw = x.measureText(nm).width;
            const box = [h.px - tw / 2, h.pz - 20, tw, fs + 2];
            if (placed.some((q) => box[0] < q[0] + q[2] && box[0] + box[2] > q[0] && box[1] < q[1] + q[3] && box[1] + box[3] > q[1])) continue;
            placed.push(box);
            x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.strokeText(nm, h.px, h.pz - 9);
            x.fillStyle = '#111827'; x.fillText(nm, h.px, h.pz - 9);
          }
          // 목적지 · 나
          if (self.g.waypoint) { const wp = self.g.waypoint; x.font = '20px sans-serif'; x.fillText('📍', X(wp.x), Z(wp.z) - 4); }
          x.fillStyle = '#ef4444'; x.beginPath(); x.arc(X(me.x), Z(me.z), 7, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
          const fy = self.g.yaw; x.beginPath(); x.moveTo(X(me.x), Z(me.z)); x.lineTo(X(me.x) - Math.sin(fy) * 16, Z(me.z) - Math.cos(fy) * 16); x.stroke();
          zl.textContent = `×${V.z.toFixed(1)}`;
        };
        const bar = el('div', 'mapbar');
        const zin = el('button', 'btn small', '＋ 확대'), zout = el('button', 'btn small', '－ 축소'), meB = el('button', 'btn small', '🎯 내 위치'), all = el('button', 'btn small', '🗺️ 전체'), zl = el('span', 'dim', '');
        zin.onclick = () => { V.z *= 1.5; draw(); }; zout.onclick = () => { V.z /= 1.5; draw(); };
        meB.onclick = () => { V.cx = me.x; V.cz = me.z; if (V.z < 3) V.z = 3; draw(); }; all.onclick = () => { V.z = 1; draw(); };
        bar.append(zin, zout, meB, all, zl, el('span', 'dim', ' · 마우스 휠로 확대, 드래그로 이동'));
        b.appendChild(bar); b.appendChild(c);
        const info = el('div', 'mapinfo', taxi ? '지도에서 장소를 클릭하면 택시를 불러요' : '장소를 클릭하면 정보 · 택시 · 📍표시');
        b.appendChild(info);
        const toCv = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
        c.onwheel = (e) => {
          e.preventDefault();
          const [mx, mz] = toCv(e), k0 = fit * V.z;
          const wx = V.cx + (mx - size / 2) / k0, wz = V.cz + (mz - hh / 2) / k0;
          V.z *= e.deltaY < 0 ? 1.25 : 0.8; V.z = HC.clamp(V.z, 1, 14);
          const k1 = fit * V.z; V.cx = wx - (mx - size / 2) / k1; V.cz = wz - (mz - hh / 2) / k1;
          draw();
        };
        let drag = null, moved = false;
        c.onmousedown = (e) => { drag = toCv(e); moved = false; };
        c.onmousemove = (e) => { if (!drag) return; const [mx, mz] = toCv(e), k = fit * V.z; if (Math.abs(mx - drag[0]) + Math.abs(mz - drag[1]) > 3) moved = true; V.cx -= (mx - drag[0]) / k; V.cz -= (mz - drag[1]) / k; drag = [mx, mz]; draw(); };
        c.onmouseup = c.onmouseleave = () => { drag = null; };
        c.onclick = (e) => {
          if (moved) { moved = false; return; }
          const [mx, mz] = toCv(e);
          let best = null, bd = 14;
          for (const h of hits) { const d = Math.hypot(h.px - mx, h.pz - mz); if (d < bd) { bd = d; best = h.p; } }
          if (!best) return;
          if (taxi) { self.taxiTo(best); return; }
          info.innerHTML = `<b>${best.name || best.kind}</b> · ${Math.round(Math.hypot(best.x - me.x, best.z - me.z))}m `;
          const go = el('button', 'btn small', '🚕 택시로 가기'); go.onclick = () => self.taxiTo(best);
          const mk = el('button', 'btn small', '📍 표시'); mk.onclick = () => { self.g.waypoint = best; ui.toast(`📍 ${best.name} 표시`); draw(); };
          info.append(mk, go);
        };
        draw();
        b.insertAdjacentHTML('beforeend', '<p class="hint">🚌 버스 정류장 · 🚇 지하철역에서 E 로 다른 정류장/역으로 이동할 수 있어요.</p>');
      }
    });
  };
  P._isMyHome = function (p) { return this.s.homes.some((h) => h.point === p.id) || (p.id === this.s.homePoint && (this.g.worldId || 'korea') === 'korea' && this.s.homes.some((h) => h.id === 'start_oneroom')); };
  // 지도 바탕(도로·강·건물 자리)을 한 번만 그려 둠 — 큰 지도·미니맵 공용
  P.mapBase = function (W) {
    if (W._mapBase) return W._mapBase;
    const B = W.bounds, k = 1.0; // 1px = 1m
    const cv = document.createElement('canvas'); cv.width = Math.ceil((B.x1 - B.x0) * k); cv.height = Math.ceil((B.z1 - B.z0) * k);
    const x = cv.getContext('2d');
    const X = (wx) => (wx - B.x0) * k, Z = (wz) => (wz - B.z0) * k;
    x.fillStyle = '#d9e7c9'; x.fillRect(0, 0, cv.width, cv.height);
    if (W.mapDraw) W.mapDraw(x, X, Z, k);
    // 바다(도시 남쪽) · 강
    if ((W.id || '') === 'korea' && B.z1 > 700) { x.fillStyle = '#8ec5ec'; x.fillRect(0, Z(700), cv.width, cv.height); }
    if (W.river) { const R = W.river; x.fillStyle = '#7cb8e8'; x.fillRect(X(R.x0), Z(R.z0), (R.x1 - R.x0) * k, (R.z1 - R.z0) * k); }
    // 인도 블록
    x.strokeStyle = '#e7e1d6';
    for (const r of W.walks || []) { x.lineWidth = 5 * k; x.beginPath(); x.moveTo(X(r.x0), Z(r.z0)); x.lineTo(X(r.x1), Z(r.z1)); x.stroke(); }
    x.strokeStyle = '#7b8494'; x.lineCap = 'butt';
    for (const r of W.roads || []) { x.lineWidth = Math.max(2, (r.w || 8) * k); x.beginPath(); x.moveTo(X(r.x0), Z(r.z0)); x.lineTo(X(r.x1), Z(r.z1)); x.stroke(); }
    x.strokeStyle = '#f8fafc'; x.setLineDash([4, 6]); x.lineWidth = 0.8;
    for (const r of W.roads || []) { x.beginPath(); x.moveTo(X(r.x0), Z(r.z0)); x.lineTo(X(r.x1), Z(r.z1)); x.stroke(); }
    x.setLineDash([]);
    W._mapBase = { cv, k };
    return W._mapBase;
  };
})(window.HC);
