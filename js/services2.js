// =====================================================================
// 건물·가구별 기능 — 2부: 일·회사·부동산·차·입양·병원·여가·여행·휴대폰·지도
// =====================================================================
(function (HC) {
  'use strict';
  const el = HC.el;
  const D = () => HC.DATA || {};
  const P = HC.Life.prototype;
  const S = P.services;
  const LEVELS = ['인턴', '사원', '대리', '과장', '차장', '부장', '임원'];
  const WDK = ['일', '월', '화', '수', '목', '금', '토'];

  // ---------------- 일자리 공통 ----------------
  // 근무 시간 글자: [22, 6] → "22시~다음날 6시"
  P.hoursText = function (j) { const h = j.hours || [9, 18]; return `${h[0]}시~${h[1] <= h[0] ? '다음날 ' : ''}${h[1]}시`; };
  P.daysText = function (j) { const d = j.days; if (!d || d.length >= 7) return '매일'; if (d.length === 5 && !d.includes(0) && !d.includes(6)) return '평일'; return d.map((x) => WDK[x]).join('·'); };
  // 지금 근무 시간인지 (자정 넘는 근무 · 요일 · 계절)
  P.jobOpenNow = function (j) {
    const h = this.g.clock.hour, hr = j.hours || [9, 18];
    const inHours = hr[0] < hr[1] ? h >= hr[0] - 0.01 && h < hr[1] : h >= hr[0] - 0.01 || h < hr[1];
    // 자정 넘어 일하는 중이면 전날 요일로 판단
    const wd = hr[0] > hr[1] && h < hr[1] ? (this.wdNum() + 6) % 7 : this.wdNum();
    const dayOk = !j.days || j.days.includes(wd);
    const seasonOk = !j.season || j.season.includes(this.g.clock.season);
    return { ok: inHours && dayOk && seasonOk, inHours, dayOk, seasonOk };
  };
  // 남은 근무 시간 (최대 4시간)
  P.shiftHours = function (j) {
    const h = this.g.clock.hour, hr = j.hours || [9, 18];
    let left = hr[0] < hr[1] ? hr[1] - h : (h >= hr[0] - 0.01 ? 24 - h + hr[1] : hr[1] - h);
    return Math.max(0, Math.min(4, Math.floor(left + 0.01)));
  };
  // ---------- 공고 기간 · 근무지 ----------
  // 공고는 일자리마다 정해진 주기로 열리고 닫힘 (예: 6일 모집 → 5일 마감 → 다시 모집)
  const hashStr = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  P.jobPost = function (id) {
    // 처음 시작할 땐 모든 공고가 열려 있고, 마감일은 일자리마다 다름
    const h = hashStr(id), L = 9 + h % 5, O = 5 + (h >>> 4) % 4, off = (h >>> 9) % (O - 1);
    const d = this.g.clock.day, k = Math.floor((d + off) / L), start = Math.max(0, k * L - off), end = k * L - off + O - 1;
    if (d <= end) return { open: true, start, end, left: end - d };
    return { open: false, start, end, next: start + L, nextEnd: start + L + O - 1 };
  };
  P.dayText = function (day) {
    const c = Object.create(this.g.clock); c.day = day;
    return `${c.month}월 ${c.dayOfMonth}일(${c.weekday})`;
  };
  P.jobPostHtml = function (id) {
    const P2 = this.jobPost(id);
    if (P2.open) return `<div class="post">📅 공고기간: <b>${this.dayText(P2.start)} ~ ${this.dayText(P2.end)} 23:59</b> · ${P2.left === 0 ? '<b class="warn">오늘 마감!</b>' : `마감까지 ${P2.left}일`}</div>`;
    return `<div class="post closed">🔒 모집 마감 (지난 공고 ${this.dayText(P2.start)} ~ ${this.dayText(P2.end)} 마감) · 다음 공고: <b>${this.dayText(P2.next)} ~ ${this.dayText(P2.nextEnd)}</b></div>`;
  };
  // 이 일자리를 하는 실제 가게(문) 목록 — 가까운 순
  P.workplacesOf = function (j) {
    const W = this.g.world; if (!W || !W.points) return [];
    const types = Array.isArray(j.place) ? j.place : [j.place];
    const me = this.g.interior && this.g.interiorFrom ? this.g.interiorFrom : this.g.pos;
    const list = W.points.filter((p) => (p.kind === 'door' && p.data && (j.kind === 'company' && (!j.place || j.place === 'office') ? p.data.company === j.company : types.includes(p.data.type))) || (p.kind === j.place && !p.data?.type));
    return list.map((p) => ({ p, d: Math.hypot(p.x - me.x, p.z - me.z) })).sort((a, b) => a.d - b.d);
  };
  P.workplaceHtml = function (j, fallback) {
    if (j.kind === 'abroad') { const cn = (D().countries || {})[j.country]; return `📍 근무지: <b>${cn ? cn.flag + ' ' + cn.name : '해외'}</b> ${fallback || ''} (현지에 가서 지원)`; }
    const L = this.workplacesOf(j);
    if (!L.length) return `📍 근무지: <b>${fallback || '-'}</b>`;
    const near = L[0], dist = near.d < 1000 ? `${Math.round(near.d)}m` : `${(near.d / 1000).toFixed(1)}km`;
    const names = L.slice(0, 3).map((x, i) => i ? x.p.name : `<b>${x.p.name}</b> (${dist})`).join(' · ');
    return `📍 근무지: ${names}${L.length > 3 ? ` 외 ${L.length - 3}곳` : ''}`;
  };
  P.jobsAt = function (place) {
    const J = D().jobs || {}, wid = this.g.worldId || 'korea';
    return Object.keys(J).filter((id) => {
      const j = J[id];
      if (j.kind === 'company') return false;
      if (wid !== 'korea') return j.kind === 'abroad' && j.country === wid; // 해외: 그 나라 일자리 전부 (place 'abroad')
      const pl = Array.isArray(j.place) ? j.place : [j.place];
      return j.kind !== 'abroad' && pl.includes(place);
    });
  };
  // 회사 직무 중 근무지가 이 가게인 것 (예: 은행 창구 직원 → bank)
  P.companyJobsAt = function (place) {
    const J = D().jobs || {};
    if (this.g.worldId !== 'korea' || !place || place === 'office') return [];
    return Object.keys(J).filter((id) => J[id].kind === 'company' && J[id].place === place);
  };
  // 자격 조건: req{edu, cert[], skill{}, exp{jobId:일수}, age, visa, license}
  P.meetsReq = function (req) {
    if (!req) return { ok: true, why: [] };
    const s = this.s, why = [], E = D().education || {}, J = D().jobs || {};
    if (req.edu && this.eduOrder(s.edu) < this.eduOrder(req.edu)) why.push(`${(E[req.edu] || {}).name || req.edu} 이상 필요 (평생교육원)`);
    for (const c of [].concat(req.cert || [], req.license || [])) if (c && !this.hasCert(c)) why.push(`${this.certName(c)} 필요`);
    if (req.skill && typeof req.skill === 'object') for (const k in req.skill) { const have = Math.floor(s.skills[k] || 0); if (have < req.skill[k]) why.push(`${this.skillName(k)} ${req.skill[k]} 필요 (지금 ${have})`); }
    if (req.exp && typeof req.exp === 'object') for (const k in req.exp) { const have = s.jobsDone[k] || 0; if (have < req.exp[k]) why.push(`${(J[k] || {}).name || k} 경력 ${req.exp[k]}일 필요 (지금 ${have}일)`); }
    if (req.age && (s.age || 25) < req.age) why.push(`만 ${req.age}세 이상`);
    if (req.visa && s.visa !== req.visa) why.push(req.visa === 'working_holiday' ? '워킹홀리데이 비자 필요 (공항 → 해외 취업)' : `${req.visa} 비자 필요`);
    return { ok: !why.length, why };
  };

  S.job = function (p) {
    const place = (p.data && p.data.place) || (this.g.interior && this.g.interior.type) || 'conv';
    const J = D().jobs || {}, ui = this.g.ui, self = this, s = this.s;
    const ids = this.jobsAt(place), cids = this.companyJobsAt(place);
    if (!ids.length && !cids.length) { ui.toast('지금은 사람을 뽑지 않아요'); return; }
    ui.open({
      id: 'job', title: '💼 아르바이트 · 채용', sub: `${this.g.clock.weekday}요일 ${this.g.clock.timeStr()}`, wide: true,
      render(b) {
        for (const id of ids) {
          const j = J[id];
          const mine = s.job && s.job.id === id;
          const st = self.jobOpenNow(j);
          const shiftH = self.shiftHours(j);
          const req = self.meetsReq(j.req);
          const card = el('div', 'jobcard' + (mine ? ' mine' : ''));
          const extra = [self.daysText(j), j.season ? j.season.map((x) => HC.SEASON_KO ? HC.SEASON_KO[x] : x).join('') + ' 한정' : '', j.night ? '🌙 야간' : '', j.bonusCert ? Object.keys(j.bonusCert).map((c) => `${self.certName(c)} 우대 +${Math.round(j.bonusCert[c] * 100)}%`).join('') : '', j.rainBonus ? `비 오면 +${Math.round(j.rainBonus * 100)}%` : ''].filter(Boolean).join(' · ');
          const here = self.g.interior ? (self.g.world.points.find((q) => q.id === self.g.interior.pointId) || {}).name || self.g.interior.name : '';
          card.innerHTML = `<div class="nm">💼 ${j.name}${mine ? ' <span class="tag">내 일</span>' : ''}</div>${here ? `<div class="post">📍 근무지: <b>${here}</b></div>` : ''}${mine ? '' : self.jobPostHtml(id)}<div class="ds">${j.desc || ''}</div><div class="pr">시급 ${HC.won(j.wage)} · ${self.hoursText(j)} · ${extra}${(HC.Minigames && HC.Minigames.desc(j.game)) ? ' · ' + HC.Minigames.desc(j.game) : ''}</div>${req.ok ? '' : `<div class="no">${req.why.join(' · ')}</div>`}`;
          const row = el('div', 'btnrow');
          if (!mine) {
            const post = self.jobPost(id);
            const ap = el('button', 'btn primary', post.open ? '지원하기' : `모집 마감 (다음 공고 ${self.dayText(post.next)})`); ap.disabled = !req.ok || !post.open;
            ap.onclick = () => { s.job = { id, kind: j.kind === 'abroad' ? 'abroad' : 'parttime', since: self.g.clock.day, shifts: 0, at: here || null }; ui.toast(`🎉 ${j.name}에 합격했어요! 근무 시간에 이 카운터에서 일하세요`, 4); ui.close(); };
            row.appendChild(ap);
          } else {
            const w = el('button', 'btn primary', st.ok ? `일하기 (${shiftH}시간)` : !st.seasonOk ? '지금은 시즌이 아니에요' : !st.dayOk ? '오늘은 근무일이 아니에요' : '근무 시간이 아니에요');
            w.disabled = !st.ok || shiftH <= 0 || s.energy < 15;
            if (s.energy < 15) w.textContent = '너무 피곤해요 (체력 15 필요)';
            w.onclick = () => { ui.closeAll(); self.workShift(j, id, shiftH); };
            const q = el('button', 'btn', '그만두기'); q.onclick = () => { ui.confirm('그만두기', `${j.name}을(를) 그만둘까요?`, () => { s.job = null; ui.closeAll(); }); };
            row.append(w, q);
          }
          card.appendChild(row); b.appendChild(card);
        }
        for (const id of cids) {
          const j = J[id], mine = s.job && s.job.id === id;
          const co = (D().companies || {})[j.company] || {};
          const req = self.meetsReq(j.req);
          const card = el('div', 'jobcard' + (mine ? ' mine' : ''), `<div class="nm">🏢 ${j.name} <span class="dim">${co.name || ''}</span>${mine ? ' <span class="tag">내 회사</span>' : ''}</div><div class="ds">${j.desc || ''}</div><div class="pr">월급 ${HC.won(j.wage)}~ · ${self.daysText(j)} ${self.hoursText(j)}</div>${req.ok || mine ? '' : `<div class="no">${req.why.join(' · ')}</div>`}`);
          const row = el('div', 'btnrow');
          if (mine) { const w = el('button', 'btn primary', '출근해서 일하기'); w.onclick = () => { ui.closeAll(); self.workCompanyDay(); }; row.appendChild(w); }
          else { const post = self.jobPost(id); card.insertAdjacentHTML('beforeend', self.workplaceHtml(j, co.name) ? `<div class="post">${self.workplaceHtml(j, co.name)}</div>${self.jobPostHtml(id)}` : ''); const ap = el('button', 'btn primary', post.open ? '면접 보기' : `모집 마감 (다음 공고 ${self.dayText(post.next)})`); ap.disabled = !req.ok || !post.open; ap.onclick = () => { ui.closeAll(); self.interviewFor(id); }; row.appendChild(ap); }
          card.appendChild(row); b.appendChild(card);
        }
        if (s.job && s.job.kind === 'company') b.insertAdjacentHTML('beforeend', '<p class="hint">회사에 다니는 중이면 알바에 지원하면 회사를 그만두게 돼요.</p>');
      }
    });
  };
  P.workShift = function (j, id, hours) {
    const ui = this.g.ui, self = this;
    const run = HC.Minigames && HC.Minigames.job ? HC.Minigames.job : (g, gid, cb) => cb(0.8);
    run(this.g, j.game, (score) => {
      ui.fade(() => {
        let mul = 0.75 + score * 0.35;
        if (j.bonusCert) for (const c in j.bonusCert) if (self.hasCert(c)) mul *= 1 + j.bonusCert[c];
        if (j.rainBonus && self.g.sky.weather === 'rain') mul *= 1 + j.rainBonus;
        const pay = Math.round(j.wage * hours * mul / 10) * 10;
        self.g.clock.advance(hours * 60, (d) => self.onNewDay(d));
        self.earn(pay, `${j.name} 알바비`);
        self.s.energy = Math.max(0, self.s.energy - hours * 6);
        self.s.hunger = Math.max(0, self.s.hunger - hours * 5);
        // 경력: 근무한 날 수 (같은 날 여러 번 일해도 1일)
        if (self.s.lastShiftDay !== id + ':' + self.g.clock.day) { self.s.lastShiftDay = id + ':' + self.g.clock.day; self.s.jobsDone[id] = (self.s.jobsDone[id] || 0) + 1; }
        if (self.s.job) self.s.job.shifts = (self.s.job.shifts || 0) + 1;
        const sk = ((D().minigames || {})[j.game] || {}).skill || 'service';
        self.addSkill(sk, Math.round(1 + score * 2));
        if (j.perk === 'meal') { self.s.hunger = Math.min(100, self.s.hunger + 35); }
        if (j.perk === 'bread') { const br = ['soboro', 'cream_bread', 'red_bean_bread'].find((x) => (D().items || {})[x]); if (br) self.addBag(br, 1, true); }
        self.s.mood = Math.min(100, Math.max(0, self.s.mood + (score > 0.7 ? 3 : -2)));
        ui.toast(`💰 ${hours}시간 일하고 ${HC.won(pay)}을 받았어요! (평가 ${Math.round(score * 100)}점 · ${self.skillName(sk)} +)`, 5);
        if (HC.sound) HC.sound.play('coin');
      }, `💼 ${j.name} 근무 중…`);
    });
  };

  // ---------------- 회사 (정규직) ----------------
  P.interviewFor = function (id) {
    const J = D().jobs || {}, j = J[id], s = this.s, ui = this.g.ui, self = this;
    const co = (D().companies || {})[j.company] || { name: '회사' };
    const run = HC.Minigames && HC.Minigames.interview ? HC.Minigames.interview : (g, cb) => cb(0.8);
    run(this.g, (score) => {
      if (score >= 0.5) {
        s.job = { id, kind: 'company', company: j.company, level: 0, levelName: LEVELS[0], perf: 0, perfN: 0, levelDays: 0, daysWorked: 0, since: self.g.clock.day };
        ui.toast(`🎉 ${co.name} ${j.name} 인턴으로 합격했어요! ${self.daysText(j)} ${self.hoursText(j)} 출근하세요`, 6);
        const wp = self.workplacesOf(j)[0];
        self.message('🏢 합격 통지', `${co.name} ${j.name} 합격을 축하합니다!\n📍 근무지: ${wp ? wp.p.name : co.name + ' 본사'}\n🕘 ${self.daysText(j)} ${self.hoursText(j)} 출근\n💰 월급은 매달 1일에 들어와요.`);
      } else ui.toast('😢 아쉽게도 떨어졌어요. 실력을 더 쌓고 다시 도전해요', 5);
    });
  };
  // 하루 출근 (근무 시간 안에 한 번)
  P.workCompanyDay = function () {
    const s = this.s, ui = this.g.ui, self = this, J = D().jobs || {};
    if (!s.job || s.job.kind !== 'company') return;
    const j = J[s.job.id] || {}; const hrs = j.hours || [9, 18];
    if (j.days && !j.days.includes(this.wdNum())) { ui.toast('오늘은 쉬는 날이에요 😊'); return; }
    if (this.g.clock.hour < hrs[0] - 1 || this.g.clock.hour >= hrs[1]) { ui.toast(`근무 시간은 ${self.hoursText(j)}예요`); return; }
    if (s.job.lastDay === this.g.clock.day) { ui.toast('오늘은 이미 일했어요. 퇴근!'); return; }
    const run = HC.Minigames && HC.Minigames.job ? HC.Minigames.job : (g, gid, cb) => cb(0.8);
    run(this.g, j.game || 'typing', (score) => {
      ui.fade(() => {
        const late = Math.max(0, self.g.clock.hour - hrs[0]);
        self.g.clock.minute = hrs[1] * 60;
        const sc = HC.clamp(score - (late > 0.5 ? 0.15 : 0), 0, 1);
        s.job.lastDay = self.g.clock.day; s.job.daysWorked = (s.job.daysWorked || 0) + 1; s.job.levelDays = (s.job.levelDays || 0) + 1;
        s.job.perf = (s.job.perf || 0) + sc; s.job.perfN = (s.job.perfN || 0) + 1;
        s.jobsDone[s.job.id] = (s.jobsDone[s.job.id] || 0) + 1;
        s.energy = Math.max(0, s.energy - 30); s.hunger = Math.max(0, s.hunger - 25);
        const sk = ((D().minigames || {})[j.game] || {}).skill || 'typing'; self.addSkill(sk, 2);
        ui.toast(`🏢 퇴근! 오늘 성과 ${Math.round(sc * 100)}점${late > 0.5 ? ' (지각 -)' : ''} · 월급은 매달 1일`, 5);
        self._checkPromotion();
      }, '🏢 근무 중…');
    });
  };
  S.office = function (p) {
    const ui = this.g.ui, self = this, s = this.s, J = D().jobs || {};
    const coId = p.data && p.data.company;
    const co = (D().companies || {})[coId] || { name: p.name || '회사' };
    const posts = Object.keys(J).filter((id) => J[id].kind === 'company' && (coId ? J[id].company === coId : J[id].place === 'office'));
    const mine = s.job && s.job.kind === 'company' && (!coId || s.job.company === coId);
    if (p.data && p.data.desk) {
      if (!mine) { ui.toast('이 회사 직원만 쓸 수 있는 자리예요. 안내 데스크에서 면접을 보세요'); return; }
      this.workCompanyDay();
      return;
    }
    ui.open({
      id: 'office', title: `🏢 ${co.name}`, sub: co.desc || ((D().sectors || {})[co.sector] || {}).name || '', wide: true,
      render(b) {
        if (mine) {
          const j = J[s.job.id] || {};
          const nx = j.levels && j.levels[(s.job.level || 0) + 1];
          const avg = s.job.perfN ? Math.round(s.job.perf / s.job.perfN * 100) : 0;
          b.insertAdjacentHTML('beforeend', `<p class="msg">${s.name}님은 <b>${j.name}</b> ${LEVELS[s.job.level || 0]}입니다.<br>이번 달 출근 ${s.job.daysWorked || 0}일 · 평균 성과 ${avg}점 · 월급 ${HC.won(self.salary())}${nx ? `<br>다음 직급 ${nx.name}: 근무 ${s.job.levelDays || 0}/${self._promoDays(nx)}일 · 성과 ${nx.perf}점 이상` : ''}<br>${self.daysText(j)} ${self.hoursText(j)}에 ${j.place === 'office' ? '안쪽 "내 자리"' : '근무지 카운터'}에서 일하세요.</p>`);
          const q = el('button', 'btn', '퇴사하기'); q.onclick = () => ui.confirm('퇴사', '정말 회사를 그만둘까요?', () => { if (s.job.daysWorked) self.paySalary(true); s.job = null; ui.closeAll(); ui.toast('퇴사했어요'); }); b.appendChild(q);
          return;
        }
        if (!posts.length) { b.innerHTML = '<p class="empty">지금은 채용 공고가 없어요.</p>'; return; }
        for (const id of posts) {
          const j = J[id];
          const req = self.meetsReq(j.req);
          const card = el('div', 'jobcard', `<div class="nm">💼 ${j.name}</div><div class="ds">${j.desc || ''}</div><div class="pr">월급 ${HC.won(j.wage)}~ · ${self.daysText(j)} ${self.hoursText(j)}</div>${req.ok ? '' : `<div class="no">${req.why.join(' · ')}</div>`}`);
          card.insertAdjacentHTML('beforeend', `<div class="post">📍 근무지: <b>${(self.g.interior && (self.g.world.points.find((q) => q.id === self.g.interior.pointId) || {}).name) || co.name + ' 본사'}</b></div>${self.jobPostHtml(id)}`);
          const post = self.jobPost(id);
          const ap = el('button', 'btn primary', post.open ? '면접 보기' : `모집 마감 (다음 공고 ${self.dayText(post.next)})`); ap.disabled = !req.ok || !post.open;
          ap.onclick = () => { ui.closeAll(); self.interviewFor(id); };
          card.appendChild(ap); b.appendChild(card);
        }
      }
    });
  };
  P.salary = function () {
    const j = (D().jobs || {})[this.s.job && this.s.job.id]; if (!j) return 0;
    const lv = this.s.job.level || 0;
    if (j.levels && j.levels[lv]) return j.levels[lv].wage || j.wage;
    return Math.round(j.wage * (1 + lv * 0.22));
  };
  P.paySalary = function (partial) {
    const s = this.s, j = (D().jobs || {})[s.job.id]; if (!j) return;
    const workdays = Math.max(1, Math.round(HC.daysInMonth(this.g.clock.year, this.g.clock.month === 1 ? 12 : this.g.clock.month - 1) * ((j.days || [1, 2, 3, 4, 5]).length) / 7)); // 지난달 근무일 수
    const ratio = Math.min(1, (s.job.daysWorked || 0) / workdays);
    const amt = Math.round(this.salary() * ratio / 1000) * 1000;
    if (amt > 0) { this.earn(amt, '월급'); this.message('💰 월급날', `${j.name} ${LEVELS[s.job.level || 0]} 월급 ${HC.won(amt)}이 들어왔어요! (출근 ${s.job.daysWorked}일)`); this.g.ui.toast(`💰 월급 ${HC.won(amt)} 입금!`, 5); }
    s.job.daysWorked = 0;
  };
  // 승진 조건 일수: data 일수(실제 날) → 게임 날(한 달 7일)
  P._promoDays = function (lv) { return Math.ceil((lv.days || 0) * HC.DAYS_PER_MONTH / 30); };
  P._checkPromotion = function () {
    const s = this.s, j = (D().jobs || {})[s.job.id] || {}, lv = s.job.level || 0;
    const nx = j.levels && j.levels[lv + 1];
    if (!nx) return;
    const avg = s.job.perfN ? s.job.perf / s.job.perfN * 100 : 0;
    if ((s.job.levelDays || 0) < this._promoDays(nx) || avg < (nx.perf || 0)) return;
    if (nx.need && !this.meetsReq(nx.need).ok) return;
    s.job.level = lv + 1; s.job.perf = 0; s.job.perfN = 0; s.job.levelDays = 0; s.job.levelName = nx.name || LEVELS[lv + 1];
    this.message('🎉 승진!', `${s.job.levelName}(으)로 승진했어요! 월급이 올라요: ${HC.won(this.salary())}`); this.g.ui.toast(`🎉 ${s.job.levelName}(으)로 승진!`, 6);
  };
  P.onDayJob = function () {};

  // ---------------- 부동산 (data.homes) ----------------
  S.realty = function () {
    const ui = this.g.ui, self = this, s = this.s, H = D().homes || {};
    const here = this.g.worldId === 'korea' ? 'korea' : this.g.worldId;
    const ids = Object.keys(H).filter((id) => (H[id].country || 'korea') === here && !H[id].start);
    const hm = () => (s.econ && s.econ.homeMul) || 1;
    ui.open({
      id: 'realty', title: '🏠 하루 부동산', wide: true, tabs: [{ id: 'buy', label: '매물 보기' }, { id: 'mine', label: '내 집' }],
      render(b, panel) {
        panel.setSub(`현금 ${HC.won(s.money)} · 예금 ${HC.won(s.bank.savings)} · 집값 지수 ${Math.round(hm() * 100)} · 대출은 은행에서`);
        if (panel.tab === 'mine') {
          for (const h of s.homes) {
            const r = el('div', 'row', `<span>${h.id === s.home ? '⭐ ' : ''}${h.name}</span><span class="dim">${h.owned ? '자가' : h.jeonse ? '전세 ' + HC.wonShort(h.deposit || 0) : '월세 ' + HC.won(h.rent || 0)}</span>`);
            if (h.id !== s.home) { const mv = el('button', 'btn small', '이사하기'); mv.onclick = () => { s.home = h.id; ui.toast(`${h.name}(으)로 이사했어요`); panel.refresh(); }; r.appendChild(mv); }
            if (h.owned) { const sell = el('button', 'btn small', '팔기'); sell.onclick = () => { const v = Math.round((h.price || 0) * hm() / (h.boughtMul || 1) * 0.97); ui.confirm('집 팔기', `${h.name}을(를) ${HC.won(v)}에 팔까요? (중개비 3% 제외)`, () => { self.earn(v, '집 매각'); s.homes.splice(s.homes.indexOf(h), 1); if (s.home === h.id) s.home = s.homes[0] ? s.homes[0].id : null; panel.refresh(); }); }; r.appendChild(sell); }
            else if (s.homes.length > 1) { const out = el('button', 'btn small', '계약 해지'); out.onclick = () => ui.confirm('계약 해지', `보증금 ${HC.won(h.deposit || 0)}을 돌려받고 나갈까요?`, () => { self.earn(h.deposit || 0, '보증금 반환'); s.homes.splice(s.homes.indexOf(h), 1); if (s.home === h.id) s.home = s.homes[0] ? s.homes[0].id : null; panel.refresh(); }); r.appendChild(out); }
            b.appendChild(r);
          }
          return;
        }
        const grid = el('div', 'grid');
        for (const id of ids) {
          const h = H[id];
          if (s.homes.some((x) => x.id === id || x.dataId === id)) continue;
          const price = Math.round((h.price || 0) * hm() / 1e6) * 1e6;
          const deals = [price ? '매매 ' + HC.wonShort(price) : '', h.jeonse ? '전세 ' + HC.wonShort(h.jeonse) : '', h.rentMonthly ? `월세 ${HC.wonShort(h.rentMonthly)} (보증금 ${HC.wonShort(h.deposit || 0)})` : ''].filter(Boolean).join(' · ');
          const c = el('div', 'card', `<div class="em">${{ oneroom: '🏢', officetel: '🏙️', apt: '🏬', house: '🏡', villa: '🏘️', penthouse: '🌆' }[h.kind] || '🏠'}</div><div class="nm">${h.name}</div><div class="ds">${h.desc || ''} · 방 ${h.rooms || 1}개 · ${h.area || '?'}㎡${h.parking ? ' · 주차 ' + h.parking : ''}</div><div class="pr">${deals}</div>`);
          const row = el('div', 'btnrow');
          if (price) { const buy = el('button', 'btn small primary', '사기'); buy.onclick = () => ui.confirm('매매 계약', `${h.name}을(를) ${HC.won(price)}에 살까요? (취득세·중개비 3% 별도 — 모자라면 은행 주택담보대출)`, () => { if (!self.pay(Math.round(price * 1.03), h.name + ' 구입')) return; self._moveIn(id, h, 'own', price); panel.refresh(); }); row.appendChild(buy); }
          if (h.jeonse) { const je = el('button', 'btn small', '전세 계약'); je.onclick = () => ui.confirm('전세 계약', `전세금 ${HC.won(h.jeonse)} (나갈 때 돌려받아요, 월세 없음). 계약할까요?`, () => { if (!self.pay(h.jeonse, h.name + ' 전세금')) return; self._moveIn(id, h, 'jeonse'); panel.refresh(); }); row.appendChild(je); }
          if (h.rentMonthly) { const rent = el('button', 'btn small', '월세 계약'); rent.onclick = () => ui.confirm('월세 계약', `보증금 ${HC.won(h.deposit || 0)} · 월세 ${HC.won(h.rentMonthly)}. 계약할까요?`, () => { if (!self.pay(h.deposit || 0, h.name + ' 보증금')) return; self._moveIn(id, h, 'rent'); panel.refresh(); }); row.appendChild(rent); }
          c.appendChild(row); grid.appendChild(c);
        }
        b.appendChild(grid);
      }
    });
  };
  P._moveIn = function (id, h, deal, price) {
    const s = this.s, W = this.g.world;
    if (deal === true) deal = 'own'; else if (deal === false) deal = 'rent';
    const owned = deal === 'own';
    // 맞는 문 찾기: 주택·빌라 → house 문, 원룸 → oneroom, 아파트/오피스텔/펜트하우스 → apt
    const want = /house|villa/.test(h.kind) ? 'house' : /oneroom/.test(h.kind) ? 'oneroom' : 'apt';
    const wid = this.g.worldId || 'korea';
    const used = new Set(s.homes.filter((x) => (x.world || 'korea') === wid).map((x) => x.point).filter(Boolean));
    const door = (W.points || []).find((p) => p.kind === 'door' && p.data && p.data.type === want && !used.has(p.id));
    const rec = { id, dataId: id, kind: h.kind, name: h.name, owned, jeonse: deal === 'jeonse', price: price || 0, boughtMul: owned ? ((s.econ && s.econ.homeMul) || 1) : 1,
      rent: deal === 'rent' ? (h.rentMonthly || 0) : 0, deposit: deal === 'jeonse' ? (h.jeonse || 0) : deal === 'rent' ? (h.deposit || 0) : 0,
      upkeep: owned ? Math.round((price || 0) * 0.0008 + 100000) : 0, point: door ? door.id : null, houseId: door && door.data.houseId, world: wid };
    s.homes.push(rec); s.home = id;
    s.homeFurniture[id] = HC.Life.DEFAULT_FURNITURE.slice();
    for (const f of h.includes || []) this.addFurniture(f);
    this.g.ui.toast(`🏠 ${h.name} 계약 완료! ${door ? `"${door.name || '새 집'}" 문으로 들어가세요 (지도 M)` : ''}`, 6);
    this.message('🏠 새 집', `${h.name}에 입주했어요! 지도(M)에서 ⭐ 표시로 위치를 확인하세요. 가구는 쇼핑몰 가구관에서 살 수 있어요.`);
  };

  // ---------------- 모터스 (data.cars) ----------------
  const FUEL_KO = { gasoline: '휘발유', diesel: '경유', electric: '전기', hybrid: '하이브리드', lpg: 'LPG', premium: '고급휘발유' };
  S.motors = function () {
    const ui = this.g.ui, self = this, s = this.s, C = D().cars || {}, G = D().gas || {};
    ui.open({
      id: 'motors', title: '🚗 하루 모터스', wide: true, tabs: [{ id: 'buy', label: '새 차' }, { id: 'used', label: '중고차' }, { id: 'mine', label: '내 차' }],
      render(b, panel) {
        panel.setSub(`현금 ${HC.won(s.money)} · 취득세 ${Math.round((G.acquisitionTax || 0.07) * 100)}% 별도 · 매달 보험료 · ${self.hasCert('cert_driver') ? '🪪 운전면허 있음' : '🪪 운전면허 필요 (경찰서·평생교육원)'}`);
        if (panel.tab === 'mine') {
          if (!s.cars.length) b.innerHTML = '<p class="empty">아직 차가 없어요</p>';
          for (const c of s.cars) {
            const v = Math.round(c.price * Math.max(0.35, 0.75 - (c.odo || 0) / 2e6));
            const r = el('div', 'row', `<span>🚗 ${c.name}</span><span class="dim">주행 ${Math.round((c.odo || 0) / 1000)}km · ${c.ev ? '⚡' : '⛽'} ${c.fuel.toFixed(1)}/${c.tank}${c.ev ? 'kWh' : 'L'}</span>`);
            const sell = el('button', 'btn small', `팔기 ${HC.wonShort(v)}`); sell.onclick = () => ui.confirm('차 팔기', `${c.name}을(를) ${HC.won(v)}에 팔까요?`, () => { self.earn(v, '차 판매'); const m = self.carMeshes.get(c.uid); if (m && m.parent) m.parent.remove(m); s.cars.splice(s.cars.indexOf(c), 1); panel.refresh(); });
            r.appendChild(sell); b.appendChild(r);
          }
          return;
        }
        const evMul = 1 + ((s.econ && s.econ.events || []).some((e) => e.id === 'ev_subsidy') ? -0.08 : 0);
        const grid = el('div', 'grid');
        for (const id in C) {
          const c = C[id];
          if (!!c.used !== (panel.tab === 'used')) continue;
          const price = Math.round(c.price * (c.ev ? evMul : 1) / 10000) * 10000;
          const ins = Math.round(((G.insuranceYear || {})[c.shape] || 1000000) / 12);
          const card = el('div', 'card', `<div class="sw car" style="background:#${(c.color || 0).toString(16).padStart(6, '0')}"></div><div class="nm">${c.maker ? c.maker + ' ' : ''}${c.name}</div><div class="ds">${c.desc || ''}<br>최고 ${Math.round((c.vmax || 30) * 3.6)}km/h · ${FUEL_KO[c.fuel] || c.fuel} · ${c.ev ? `${c.fuelEff}km/kWh · 배터리 ${c.tank}kWh` : `연비 ${c.fuelEff}km/L · ${c.tank}L`} · ${c.seats || 5}인승 · 🔧 HP ${HC.carMaxHp({ id })}</div><div class="pr">${HC.won(price)} · 보험 월 ${HC.wonShort(ins)}</div>`);
          const buy = el('button', 'btn small primary', '구매'); buy.onclick = () => {
            if (!self.hasCert('cert_driver')) { ui.toast('🪪 운전면허가 필요해요 (경찰서 민원실·평생교육원에서 시험)', 4); return; }
            const total = Math.round(price * (1 + (G.acquisitionTax || 0.07)));
            ui.confirm('차 구매', `${c.name} ${HC.won(price)} + 취득세 = ${HC.won(total)}. 살까요?`, () => {
              if (!self.pay(total, c.name + ' 구입')) return;
              const car = { uid: 'car' + Date.now(), id, name: c.name, shape: c.shape || 'sedan', color: c.color || 0xffffff, price, vmax: c.vmax || 30, acc: c.acc || 3, fuelEff: c.fuelEff || 12, tank: c.tank || 50, fuel: (c.tank || 50) * 0.6, fuelType: c.fuel || 'gasoline', ev: !!c.ev || c.fuel === 'electric', odo: 0, insurance: ins };
              s.cars.push(car);
              const lot = self.deliverCar(car);
              ui.closeAll(); ui.toast(`🚗 ${c.name} 출고! ${lot ? '건물 앞 주차장에 있어요. 가까이 가서 F' : '바로 옆에 있어요. F 로 타세요'}`, 6);
            });
          };
          card.appendChild(buy); grid.appendChild(card);
        }
        b.appendChild(grid);
      }
    });
  };

  // ---------------- 입양 · 반려동물 (data.pets) ----------------
  S.adopt = function () {
    const ui = this.g.ui, self = this, s = this.s, PT = D().pets || {};
    ui.open({
      id: 'adopt', title: '🐾 하루 동물 입양센터', wide: true, sub: `가족 ${s.pets.length}/6 · 입양하면 매달 사료·병원비가 들어요`,
      render(b) {
        const grid = el('div', 'grid');
        for (const id in PT) {
          const p = PT[id];
          const card = el('div', 'card', `<div class="sw" style="background:#${(p.color || 0xc49a6c).toString(16).padStart(6, '0')}"></div><div class="nm">${HC.PET_EMOJI[p.species] || '🐾'} ${p.name}${p.breed && p.breed !== p.name ? ' · ' + p.breed : ''}</div><div class="ds">${p.desc || ''}${p.walk ? ' · 🦮 매일 산책' : ''}${p.life ? ` · 수명 약 ${p.life}년` : ''}</div><div class="pr">입양비 ${HC.won(p.fee || 0)}${p.monthly ? ' · 월 ' + HC.wonShort(p.monthly) : ''}</div>`);
          const go = el('button', 'btn small primary', '입양하기');
          go.onclick = () => {
            if (s.pets.length >= 6) { ui.toast('더는 키울 수 없어요 (최대 6마리)'); return; }
            const name = prompt(`${p.name}의 이름을 지어 주세요`, ['초코', '보리', '콩이', '두부', '하루', '모카', '구름', '감자'][s.pets.length % 8]);
            if (!name) return;
            if (!self.pay(p.fee || 0, p.name + ' 입양')) return;
            s.pets.push({ uid: 'pet' + Date.now(), id, name: name.slice(0, 8), hunger: 80, happy: 80, bond: 10, since: self.g.clock.day });
            ui.closeAll();
            ui.toast(`🐾 ${name}${HC.josa(name, '이', '가')} 가족이 되었어요! 집에서 기다리고 있어요. (집에서 L 키로 산책)`, 6);
            self.message('🐾 새 가족', `${name}(${p.name})${HC.josa(name, '이', '가')} 집에 왔어요. ${((D().items || {})[p.food] || {}).name || '사료'}를 챙겨 주고${p.walk ? ' 매일 산책시켜' : ' 자주 놀아'} 주세요!`);
          };
          card.appendChild(go); grid.appendChild(card);
        }
        b.appendChild(grid);
      }
    });
  };
  S.petcare = function () {
    const ui = this.g.ui, self = this, s = this.s, PT = D().pets || {}, it = D().items || {};
    if (!s.pets.length) { ui.toast('아직 반려동물이 없어요. 입양센터에 가 보세요'); return; }
    ui.open({
      id: 'petcare', title: '🐾 반려동물', render(b, panel) {
        for (const pet of s.pets) {
          const d = PT[pet.id] || {};
          const food = d.food;
          const r = el('div', 'jobcard', `<div class="nm">${HC.PET_EMOJI[d.species] || '🐾'} ${pet.name} <span class="dim">${d.name || ''}</span></div><div class="ds">배부름 ${Math.round(pet.hunger)} · 행복 ${Math.round(pet.happy)} · 친밀도 ${Math.round(pet.bond || 0)}${d.walk ? (pet.walked ? ' · 오늘 산책 완료 ✅' : ' · 오늘 산책 아직') : ''}</div>`);
          const row = el('div', 'btnrow');
          const feed = el('button', 'btn small primary', '밥 주기');
          feed.onclick = () => {
            const pool = s.bag.concat(s.storage).map((x) => x.id);
            const anyFood = (food && (pool.includes(food) || (s.portions || {})[food] > 0)) ? food : pool.find((x) => it[x] && it[x].sub === 'pet' && (!it[x].species || it[x].species === d.species || it[x].species === 'all') && /사료|food|간식|씨|먹이|flakes|seed/.test(it[x].name + x));
            if (!anyFood) { ui.toast(`${(it[food] || { name: '사료' }).name}이(가) 없어요. 펫샵이나 입양센터에서 사세요`); return; }
            if (!self.ingredientUse(anyFood, 1)) return;
            pet.hunger = 100; pet.bond = (pet.bond || 0) + 2; panel.refresh(); ui.toast(`${pet.name} 냠냠 😋`);
          };
          const toyOk = d.toy && (self.bagCount(d.toy) || (s.storage.find((x) => x.id === d.toy) || {}).n);
          const play = el('button', 'btn small', toyOk ? `${(it[d.toy] || {}).name || '장난감'}으로 놀기` : '놀아 주기'); play.onclick = () => { self.g.clock.advance(20); pet.happy = Math.min(100, pet.happy + (toyOk ? 30 : 20)); pet.bond = (pet.bond || 0) + 3; self.addSkill('care', 0.5); s.mood = Math.min(100, s.mood + 6); panel.refresh(); ui.toast(`${pet.name}${HC.josa(pet.name, '이', '가')} 신났어요! 🐾`); };
          const pat = el('button', 'btn small', '쓰다듬기'); pat.onclick = () => { pet.happy = Math.min(100, pet.happy + 5); s.mood = Math.min(100, s.mood + 2); ui.toast('💕'); panel.refresh(); };
          row.append(feed, play, pat); r.appendChild(row); b.appendChild(r);
        }
        b.insertAdjacentHTML('beforeend', '<p class="hint">L 키: 산책 데리고 나가기 (최대 3마리). 하루 200m 이상 걸으면 행복도가 크게 올라요.</p>');
      }
    });
  };

  // ---------------- 병원 (data.hospital) ----------------
  // 본인부담 = cost × insured(건강보험 본인부담률) × (1 − 실손보험 cover)
  P.treatCost = function (t) {
    const HP = ((D().hospital || {}).insurance || {}).privatePlans || [];
    let cover = 0;
    for (const id of this.s.insurance || []) { const pl = HP.find((x) => x.id === id); if (pl && !!pl.pet === !!t.pet) cover = Math.max(cover, pl.cover || 0); }
    return Math.round((t.cost || 0) * (t.insured != null ? t.insured : 1) * (1 - cover) / 100) * 100;
  };
  S.hospital = function () {
    const ui = this.g.ui, self = this, s = this.s, Hd = D().hospital || {};
    const plans = (Hd.insurance || {}).privatePlans || [];
    ui.open({
      id: 'hosp', title: `🏥 ${Hd.name || '병원'}`, tabs: [{ id: 'tr', label: '진료' }, { id: 'ins', label: '보험' }],
      render(b, panel) {
        panel.setSub(`건강 ${Math.round(s.health)} · 체력 ${Math.round(s.energy)}`);
        if (panel.tab === 'ins') {
          b.insertAdjacentHTML('beforeend', `<p class="msg">${((Hd.insurance || {}).national || {}).desc || ''}<br>실손보험은 본인부담금 일부를 돌려줘요. 보험료는 매달 1일.</p>`);
          for (const pl of plans) {
            const on = (s.insurance || []).includes(pl.id);
            const r = el('div', 'row', `<span>${on ? '✅ ' : ''}${pl.name}</span><span class="dim">월 ${HC.won(pl.monthly)} · ${pl.desc || ''}</span>`);
            const go = el('button', 'btn small' + (on ? '' : ' primary'), on ? '해지' : '가입');
            go.onclick = () => { s.insurance = s.insurance || []; if (on) s.insurance.splice(s.insurance.indexOf(pl.id), 1); else s.insurance.push(pl.id); panel.refresh(); };
            r.appendChild(go); b.appendChild(r);
          }
          return;
        }
        const season = self.g.clock.season;
        for (const t of Hd.treatments || []) {
          if (t.season && !t.season.includes(season)) continue;
          if (t.pet && !s.pets.length) continue;
          const cost = self.treatCost(t);
          const r = el('div', 'row', `<span>${t.pet ? '🐾' : '🩺'} ${t.name}</span><span class="dim">본인부담 ${HC.won(cost)}${t.insured != null && t.insured < 1 ? ` (총 ${HC.wonShort(t.cost)})` : ''} · ${t.minutes >= 120 ? Math.round(t.minutes / 60) + '시간' : t.minutes + '분'}</span>`);
          const go = el('button', 'btn small primary', '받기'); go.onclick = () => {
            if (!self.pay(cost, t.name)) return;
            ui.closeAll();
            ui.fade(() => {
              self.g.clock.advance(t.minutes || 30, (d) => self.onNewDay(d));
              if (t.pet) { for (const pet of s.pets) pet.happy = Math.min(100, (pet.happy || 50) + (t.heal || 10)); ui.toast(`🐾 ${t.name} 완료 · 반려동물이 건강해졌어요`); return; }
              s.health = Math.min(100, s.health + (t.heal || 0)); s.mood = Math.min(100, s.mood + (t.mood || 2));
              if (t.immune) s.immune = Object.assign(s.immune || {}, t.immune);
              if (HC.danger) HC.danger.treat(t);
              ui.toast(`🩺 ${t.name} 완료 · ${t.reveal ? `검진 결과: 건강 ${Math.round(s.health)}점, 체력 스킬 ${Math.round(s.skills.fitness || 0)}` : '몸이 한결 나아졌어요'}`, 5);
            }, '🏥 진료 중…');
          };
          r.appendChild(go); b.appendChild(r);
        }
      }
    });
  };
  // ---------------- 헬스장 (data.gym) ----------------
  S.gymdesk = function () {
    const ui = this.g.ui, self = this, s = this.s, G = D().gym || {};
    ui.open({ id: 'gym', title: `🎫 ${G.name || '헬스장'} 회원권`, sub: s.memberships.gym > 0 ? `회원권 ${s.memberships.gym}일 남음${s.passes.pt ? ` · PT ${s.passes.pt}회` : ''}` : '회원권이 없어요', render(b) {
      for (const pl of G.memberships || []) {
        const r = el('div', 'row', `<span>${pl.name}</span><span class="dim">${HC.won(pl.price)} · ${pl.days}일${pl.pt ? ` · PT ${pl.pt}회` : ''}</span>`);
        const go = el('button', 'btn small primary', '구매'); go.onclick = () => { if (!self.pay(pl.price, '헬스장 ' + pl.name)) return; s.memberships.gym = (s.memberships.gym || 0) + pl.days; if (pl.pt) s.passes.pt = (s.passes.pt || 0) + pl.pt; ui.closeAll(); ui.toast('💪 운동하러 가요!'); };
        r.appendChild(go); b.appendChild(r);
      }
    } });
  };
  S.gym = function (p) {
    const s = this.s, ui = this.g.ui, self = this, G = D().gym || {};
    const freePerk = s.job && ((D().jobs || {})[s.job.id] || {}).perk === 'gym';
    if (!(s.memberships.gym > 0) && !freePerk) { ui.toast('회원권이 필요해요 (카운터)'); return; }
    const pref = { run: 'ex_treadmill', lift: 'ex_weights', yoga: 'ex_yoga' }[(p.data && p.data.ex) || 'run'];
    const list = (G.exercises || []).slice().sort((a, b) => (b.id === pref) - (a.id === pref));
    ui.open({ id: 'gymex', title: '💪 운동하기', sub: `체력 ${Math.round(s.energy)} · ${self.skillName('fitness')} ${Math.round(s.skills.fitness || 0)}`, render(b) {
      for (const ex of list) {
        const fx = ex.fx || {};
        const need = ex.pt && !(s.passes.pt > 0) ? 'PT 이용권 필요' : (ex.needs || []).filter((x) => !self.bagCount(x)).map((x) => ((D().items || {})[x] || { name: x }).name + ' 필요').join(', ');
        const r = el('div', 'row', `<span>${ex.name}</span><span class="dim">${ex.minutes}분 · ${Object.keys(fx).map((k) => `${{ fitness: self.skillName('fitness'), energy: '체력', mood: '기분', health: '건강', hunger: '배부름', thirst: '수분' }[k] || k} ${fx[k] > 0 ? '+' : ''}${fx[k]}`).join(' ')}${need ? ' · ⚠️ ' + need : ''}</span>`);
        const go = el('button', 'btn small primary', '하기'); go.disabled = !!need;
        go.onclick = () => {
          if (fx.energy < 0 && s.energy < -fx.energy) { ui.toast('너무 피곤해요… 쉬었다 해요'); return; }
          if (ex.pt) s.passes.pt--;
          ui.closeAll();
          self._activityTimer(`💪 ${ex.name}`, ex.minutes || 30, () => {
            if (fx.fitness) self.addSkill('fitness', fx.fitness);
            for (const k of ['energy', 'mood', 'health', 'hunger', 'thirst']) if (fx[k]) s[k] = HC.clamp(s[k] + fx[k], 0, 100);
            s.lastWorkout = self.g.clock.day;
            ui.toast(`💪 ${ex.name} 끝! ${self.skillName('fitness')} ${Math.round(s.skills.fitness || 0)}`, 4);
          });
        };
        r.appendChild(go); b.appendChild(r);
      }
    } });
  };
  // ---------------- 경찰서 · 소방서 ----------------
  // 자격증 시험 공통: 합격률 = pass + 스킬 여유/100 + 책 보너스
  P.certChance = function (id) {
    const C = (D().certs || {})[id]; if (!C) return 0;
    let extra = 0, n = 0;
    for (const k in C.skill || {}) { extra += ((this.s.skills[k] || 0) - C.skill[k]) / 100; n++; }
    const book = C.book && (this.bagCount(C.book) || (this.s.storage.find((x) => x.id === C.book) || {}).n) ? 0.15 : 0;
    return HC.clamp((C.pass || 0.5) + (n ? extra / n : 0) + book, 0.05, 0.95);
  };
  P.certReq = function (id) {
    const C = (D().certs || {})[id], why = [];
    if (!C) return why;
    for (const k in C.skill || {}) if ((this.s.skills[k] || 0) < C.skill[k]) why.push(`${this.skillName(k)} ${C.skill[k]} 필요 (지금 ${Math.floor(this.s.skills[k] || 0)})`);
    if (C.edu && this.eduOrder(this.s.edu) < this.eduOrder(C.edu)) why.push(`${((D().education || {})[C.edu] || {}).name || C.edu} 필요`);
    return why;
  };
  P.takeExam = function (id) {
    const C = (D().certs || {})[id], ui = this.g.ui, self = this;
    if (!C || this.hasCert(id)) return;
    const why = this.certReq(id); if (why.length) { ui.toast(why.join(' · ')); return; }
    const ch = this.certChance(id);
    if (!this.pay(C.fee || 0, C.name + ' 응시료')) return;
    ui.closeAll();
    ui.fade(() => {
      self.g.clock.advance(120, (d) => self.onNewDay(d));
      self.s.energy = Math.max(5, self.s.energy - 15);
      if (Math.random() < ch) { self.s.certs.push(id); self.s.mood = Math.min(100, self.s.mood + 10); ui.toast(`🎉 ${C.name} 합격!`, 5); self.message('📜 자격증 취득', `${C.name} 합격을 축하해요! ${C.desc || ''}`); }
      else ui.toast(`😢 ${C.name} 불합격… (합격률 ${Math.round(ch * 100)}%) 공부해서 다시 도전!`, 5);
    }, `📝 ${C.name} 시험 중…`);
  };
  S.police = function () {
    const ui = this.g.ui, s = this.s, self = this;
    const C = (D().certs || {}).cert_driver;
    ui.open({ id: 'police', title: '👮 하루 경찰서 민원실', render(b) {
      b.insertAdjacentHTML('beforeend', `<p class="msg">무엇을 도와드릴까요?</p>`);
      const has = self.hasCert('cert_driver');
      const lic = el('button', 'btn big', has ? `🪪 ${C ? C.name : '운전면허'} (보유 중)` : `🪪 ${C ? C.name : '운전면허'} 시험 (응시료 ${HC.won(C ? C.fee : 18000)} · 합격률 ${Math.round(self.certChance('cert_driver') * 100)}%)`);
      lic.disabled = has || !C;
      lic.onclick = () => self.takeExam('cert_driver');
      const lost = el('button', 'btn big', '🔎 분실물 찾기'); lost.onclick = () => { const ok = Math.random() < 0.3; ui.toast(ok ? '누군가 지갑을 찾아 줬어요! (+20,000원 사례금)' : '분실물이 없네요'); if (ok) self.earn(20000, '사례금'); ui.closeAll(); };
      b.append(lic, lost);
    } });
  };
  S.fire = function () {
    const ui = this.g.ui, s = this.s;
    ui.open({ id: 'fire', title: '🚒 하루 소방서', render: (b) => {
      b.insertAdjacentHTML('beforeend', '<p class="msg">소방서 견학과 안전 교육을 받을 수 있어요.</p>');
      const t = el('button', 'btn big', `🧯 안전 교육 받기 (1시간, 무료 · ${this.skillName('care')} +2)`); t.onclick = () => { ui.closeAll(); ui.fade(() => { this.g.clock.advance(60); this.addSkill('care', 2); s.safetyEdu = true; ui.toast(`🧯 안전 교육 수료! (${this.skillName('care')} +2)`); }, '🚒 교육 중…'); };
      b.appendChild(t);
    } });
  };

  // ---------------- 도서관 (data.library) · 평생교육원 (data.certs · data.education) ----------------
  S.library = function () {
    const ui = this.g.ui, self = this, s = this.s, L = D().library || {};
    const c = this.g.clock, op = L.open || [9, 22];
    if (L.closedDay != null && this.wdNum() === L.closedDay) { ui.toast(`오늘은 ${WDK[L.closedDay]}요일 휴관일이에요 📚`); return; }
    if (c.hour < op[0] || c.hour >= op[1]) { ui.toast(`도서관은 ${op[0]}시~${op[1]}시에 열어요`); return; }
    s.reading = s.reading || {};
    const festMul = (this.festival && this.festival.effect && this.festival.effect.library) || 1;
    const focus = (L.studyRoom && L.studyRoom.focus) || 1;
    ui.open({ id: 'lib', title: `📚 ${L.name || '도서관'}`, wide: true, sub: `열람실에서 1시간씩 읽어요 · 공부 효율 ×${(focus * festMul).toFixed(1)}`, render(b) {
      const grid = el('div', 'grid');
      for (const bk of L.books || []) {
        const done = s.reading[bk.id] || 0;
        const learn = bk.learn ? Object.keys(bk.learn).map((k) => `${self.skillName(k)} +${bk.learn[k]}/시간`).join(' ') : '';
        const c2 = el('div', 'card' + (done >= bk.hours ? ' sel' : ''), `<div class="em">📖</div><div class="nm">${bk.title}</div><div class="ds">${bk.author || ''} · ${bk.genre || ''}</div><div class="pr">${learn || (bk.mood ? `완독하면 기분 +${bk.mood}` : '')} · ${Math.min(done, bk.hours)}/${bk.hours}시간</div>`);
        const r = el('button', 'btn small primary', done >= bk.hours ? '다시 읽기' : '1시간 읽기');
        r.onclick = () => {
          ui.closeAll();
          self._activityTimer(`📖 「${bk.title}」 읽는 중`, 60, () => {
            const out = [];
            for (const k in bk.learn || {}) { const v = Math.round(bk.learn[k] * focus * festMul * 10) / 10; self.addSkill(k, v); out.push(`${self.skillName(k)} +${v}`); }
            s.reading[bk.id] = (s.reading[bk.id] || 0) + 1;
            if (s.reading[bk.id] === bk.hours) { s.mood = Math.min(100, s.mood + (bk.mood || 5)); out.push(`📗 완독! 기분 +${bk.mood || 5}`); }
            else s.mood = Math.min(100, s.mood + 1);
            ui.toast(`📖 ${out.join(' · ') || '재밌게 읽었어요'}`, 4);
          });
        };
        c2.appendChild(r); grid.appendChild(c2);
      }
      if (!(L.books || []).length) b.innerHTML = '<p class="empty">책 정리 중이에요</p>'; else b.appendChild(grid);
    } });
  };
  // 학위 과정: months → 수업 횟수(6달 = 1회, 6시간), 비용은 회차마다 나눠 냄
  P.eduSessions = function (id) { const E = (D().education || {})[id]; return E && E.months ? Math.max(2, Math.round(E.months / 6)) : 0; };
  S.school = function () {
    const ui = this.g.ui, self = this, s = this.s, E = D().education || {}, C = D().certs || {};
    s.eduProgress = s.eduProgress || {};
    ui.open({ id: 'school', title: '🎓 평생교육원', wide: true, tabs: [{ id: 'cert', label: '자격증 시험' }, { id: 'edu', label: '학위 과정' }], render(b, panel) {
      panel.setSub(`학력: ${(E[s.edu] || {}).name || s.edu} · 자격증 ${s.certs.length}개${s.certs.length ? ': ' + s.certs.map((x) => self.certName(x)).join(', ') : ''}`);
      if (panel.tab === 'cert') {
        for (const id in C) {
          const c = C[id], has = self.hasCert(id), why = self.certReq(id);
          const r = el('div', 'jobcard' + (has ? ' mine' : ''), `<div class="nm">${has ? '✅ ' : '📜 '}${c.name}</div><div class="ds">${c.desc || ''}${c.book ? ` · 📘 ${((D().items || {})[c.book] || {}).name || '수험서'}가 있으면 합격률 ↑` : ''}</div><div class="pr">응시료 ${HC.won(c.fee || 0)} · 조건 ${Object.keys(c.skill || {}).map((k) => `${self.skillName(k)} ${c.skill[k]}`).join(', ') || '없음'}${c.edu ? ' · ' + ((E[c.edu] || {}).name || c.edu) : ''}${has ? '' : ` · 합격률 ${Math.round(self.certChance(id) * 100)}%`}</div>${has || !why.length ? '' : `<div class="no">${why.join(' · ')}</div>`}`);
          if (!has) { const go = el('button', 'btn small primary', '시험 보기'); go.disabled = !!why.length; go.onclick = () => self.takeExam(id); r.appendChild(go); }
          b.appendChild(r);
        }
        b.insertAdjacentHTML('beforeend', '<p class="hint">스킬은 알바·책(도서관·서점)·TV 로 올라요. 스킬이 조건보다 높을수록 합격률이 올라가요.</p>');
        return;
      }
      for (const id in E) {
        const e = E[id]; if (!e.cost) continue;
        const n = self.eduSessions(id), done = s.eduProgress[id] || 0;
        const has = self.eduOrder(s.edu) >= e.order;
        const prev = Object.keys(E).find((k) => E[k].order === e.order - 1);
        const can = !has && (!prev || self.eduOrder(s.edu) >= E[prev].order);
        const per = Math.round(e.cost / n / 1000) * 1000;
        const r = el('div', 'jobcard' + (has ? ' mine' : ''), `<div class="nm">${has ? '✅ ' : '🎓 '}${e.name}</div><div class="ds">${e.desc || ''} · 실제 ${e.months}개월 과정 → 수업 ${n}회(회당 6시간)</div><div class="pr">총 ${HC.won(e.cost)} · 회당 ${HC.won(per)} · 진도 ${done}/${n}</div>${can || has ? '' : `<div class="no">${(E[prev] || {}).name || ''} 먼저</div>`}`);
        if (!has) {
          const go = el('button', 'btn small primary', `수업 듣기 (${done + 1}/${n})`); go.disabled = !can;
          go.onclick = () => {
            if (s.energy < 25) { ui.toast('너무 피곤해요 (체력 25 필요)'); return; }
            if (!self.pay(per, e.name + ' 수업료')) return;
            ui.closeAll();
            ui.fade(() => {
              self.g.clock.advance(6 * 60, (d) => self.onNewDay(d));
              s.energy = Math.max(5, s.energy - 25);
              s.eduProgress[id] = (s.eduProgress[id] || 0) + 1;
              self.addSkill('typing', 1);
              if (s.eduProgress[id] >= n) { s.edu = id; delete s.eduProgress[id]; ui.toast(`🎓 ${e.name}! 축하해요!`, 6); self.message('🎓 졸업', `${e.name} 학위를 받았어요. 더 좋은 회사에 지원할 수 있어요!`); }
              else ui.toast(`📚 ${e.name} 수업 ${s.eduProgress[id]}/${n}회 완료`, 4);
            }, `🎓 ${e.name} 수업 중…`);
          };
          r.appendChild(go);
        }
        b.appendChild(r);
      }
    } });
  };

  // ---------------- 미용실 (data.hair) ----------------
  // 스타일 → 캐릭터 머리 모양(actors.js: short/long/bob/bun/curly/bald)
  HC.hairStyleOf = function (st) {
    if (!st) return 'short';
    if (st.id === 'hs_bun') return 'bun';
    if (st.perm) return 'curly';
    if (st.len === 0) return 'bald';
    if (st.len === 1) return 'short';
    if (st.len === 2) return 'bob';
    return 'long';
  };
  S.hair = function () {
    const ui = this.g.ui, self = this, s = this.s, H = D().hair || {};
    const svc = (id) => (H.services || []).find((x) => x.id === id) || { price: 20000, minutes: 30 };
    const freeCut = s.job && ((D().jobs || {})[s.job.id] || {}).perk === 'haircut';
    ui.open({ id: 'hair', title: `💇 ${H.name || '미용실'}`, wide: true, tabs: [{ id: 'style', label: '스타일' }, { id: 'color', label: '염색' }, { id: 'care', label: '케어' }], render(b, panel) {
      const cur = (H.styles || []).find((x) => x.id === s.look.hairId);
      panel.setSub(`지금 머리: ${cur ? cur.name : s.look.hairStyle || '기본'}${freeCut ? ' · 직원 무료 커트' : ''}`);
      if (panel.tab === 'style') {
        for (const st of H.styles || []) {
          const sv = svc(st.perm ? 'perm' : 'cut');
          const pr = freeCut && !st.perm ? 0 : sv.price;
          const r = el('button', 'row', `<span>${s.look.hairId === st.id ? '✅ ' : ''}${st.name}</span><span class="dim">${sv.name} ${HC.won(pr)} · ${sv.minutes}분</span>`);
          r.onclick = () => { if (!self.pay(pr, '미용실 ' + st.name)) return; s.look.hairId = st.id; s.look.hairStyle = HC.hairStyleOf(st); self.applyOutfit(); self.g.clock.advance(sv.minutes || 30); s.mood = Math.min(100, s.mood + 6); ui.toast(`💇 ${st.name}! 마음에 들어요`); panel.refresh(); };
          b.appendChild(r);
        }
      } else if (panel.tab === 'color') {
        for (const c of H.colors || []) {
          const sv = svc(c.bleach ? 'bleach' : 'color');
          const r = el('button', 'row', `<span><i class="dot" style="background:#${(c.color || 0).toString(16).padStart(6, '0')}"></i> ${c.name}${c.bleach ? ' (탈색)' : ''}</span><span class="dim">${HC.won(sv.price)} · ${sv.minutes}분</span>`);
          r.onclick = () => { if (!self.pay(sv.price, '염색')) return; s.look.hair = c.color; self.applyOutfit(); self.g.clock.advance(sv.minutes || 60); s.mood = Math.min(100, s.mood + 5); ui.toast(`🎨 ${c.name} 염색 완료!`); };
          b.appendChild(r);
        }
      } else {
        for (const sv of (H.services || []).filter((x) => !['cut', 'perm', 'color', 'bleach'].includes(x.id))) {
          const r = el('button', 'row', `<span>${sv.name}</span><span class="dim">${HC.won(sv.price)} · ${sv.minutes}분${sv.mood ? ` · 기분 +${sv.mood}` : ''}</span>`);
          r.onclick = () => { if (!self.pay(sv.price, '미용실 ' + sv.name)) return; self.g.clock.advance(sv.minutes || 20); s.mood = Math.min(100, s.mood + (sv.mood || 3)); ui.toast(`✨ ${sv.name} 완료!`); };
          b.appendChild(r);
        }
        b.appendChild(el('button', 'btn', '🧴 헤어 제품 코너')).onclick = () => { ui.closeAll(); self.openShop('hair', '🧴 헤어 제품'); };
      }
    } });
  };

  // ---------------- 영화관 · 노래방 · PC방 · 우체국 ----------------
  S.cinema = function () {
    const ui = this.g.ui, self = this, s = this.s, Ci = D().cinema || {}, T = Ci.tickets || { normal: 15000 };
    const h = this.g.clock.hour, m = this.g.clock.month;
    const base = h < 10 ? (T.morning || T.normal) : h >= 23 ? (T.night || T.normal) : T.normal;
    const freePerk = s.job && ((D().jobs || {})[s.job.id] || {}).perk === 'movie';
    const list = (Ci.movies || []).filter((mv) => !mv.months || mv.months.includes(m));
    ui.open({ id: 'cinema', title: `🎬 ${Ci.name || '영화관'}`, sub: `${h < 10 ? '조조' : h >= 23 ? '심야' : '일반'} ${HC.won(base)} · 특별관 ${HC.won(T.special || base)}${freePerk ? ' · 직원 할인 50%' : ''}`, render(b) {
      for (const mv of list) {
        const pr = Math.round((mv.special ? (T.special || base) : base) * (freePerk ? 0.5 : 1));
        const r = el('div', 'row', `<span>🎞️ ${mv.title} <span class="dim">${mv.genre || ''} · ${mv.rating === '전체' ? '전체' : mv.rating + '세'}${mv.special ? ' · 4D' : ''}</span></span><span class="dim">${mv.runtime}분 · ${HC.won(pr)}</span>`);
        const go = el('button', 'btn small primary', '보기'); go.onclick = () => {
          if (!self.pay(pr, '영화 ' + mv.title)) return;
          ui.closeAll();
          const it = self.g.interior; if (it && it.ctx) { const scr = it.ctx.group.children.find((x) => x.geometry && x.geometry.parameters && x.geometry.parameters.width === 14); if (scr) scr.material = new THREE.MeshBasicMaterial({ map: HC.textTex(`${mv.title}\n${mv.genre || ''}`, { bg: '#0b1020', fg: '#fde68a', w: 1024, h: 400 }) }); }
          self._activityTimer(`🎬 「${mv.title}」 보는 중`, mv.runtime || 110, () => {
            s.mood = Math.min(100, s.mood + (mv.mood || 10)); if (mv.energy) s.energy = Math.min(100, s.energy + mv.energy);
            for (const k in mv.fx || {}) self.addSkill(k, mv.fx[k]);
            ui.toast(`🎬 「${mv.title}」 ${['재밌었어요!', '감동이었어요 😢', '최고였어요!'][Math.floor(Math.random() * 3)]} (기분 +${mv.mood || 10})`, 5);
          });
        };
        r.appendChild(go); b.appendChild(r);
      }
      b.appendChild(el('p', 'hint', mv0(list)));
    } });
    function mv0(l) { return l.length ? '조조(10시 전)·심야(23시 이후)는 더 싸요.' : '상영 중인 영화가 없어요'; }
  };
  S.karaoke = function () {
    const s = this.s, ui = this.g.ui, self = this, K = D().karaoke || {};
    const now = this.g.clock.day * 1440 + this.g.clock.minute;
    const sing = (coin) => HC.Minigames && HC.Minigames.karaoke && HC.Minigames.karaoke(this.g, (score) => {
      const sm = (K.scoreMood || [[0, 3]]).find((x) => score * 100 >= x[0]) || [0, 3];
      s.mood = Math.min(100, s.mood + sm[1]); this.g.clock.advance(4);
      if (coin) s.passes.karaokeSongs = Math.max(0, (s.passes.karaokeSongs || 0) - 1);
    });
    if ((s.passes.karaokeUntil || 0) > now) { sing(false); return; }
    if ((s.passes.karaokeSongs || 0) > 0) { sing(true); return; }
    ui.open({ id: 'karaoke', title: `🎤 ${K.name || '노래방'}`, render(b) {
      const r1 = el('button', 'btn big', `🎤 방 1시간 ${HC.won(K.perHour || 20000)}`); r1.onclick = () => { if (!self.pay(K.perHour || 20000, '노래방')) return; s.passes.karaokeUntil = now + 60; ui.closeAll(); ui.toast('🎤 1시간 동안 마음껏! (화면 앞에서 E)'); };
      const n = K.coinSongs || 4;
      const r2 = el('button', 'btn big', `🪙 코인 ${n}곡 ${HC.won((K.perSong || 500) * n)}`); r2.onclick = () => { if (!self.pay((K.perSong || 500) * n, '코인 노래방')) return; s.passes.karaokeSongs = (s.passes.karaokeSongs || 0) + n; ui.closeAll(); ui.toast(`🪙 ${n}곡 충전! (화면 앞에서 E)`); };
      b.append(r1, r2);
    } });
  };
  S.pcbang = function () {
    const ui = this.g.ui, self = this, PC = D().pcbang || { perHour: 1500, mood: 6 };
    const h = this.g.clock.hour, np = PC.nightPack;
    ui.open({ id: 'pcbang', title: `🖥️ ${PC.name || 'PC방'}`, sub: (PC.games || []).join(' · '), render(b) {
      const r1 = el('button', 'btn big', `🎮 1시간 ${HC.won(PC.perHour)}`); r1.onclick = () => { if (!self.pay(PC.perHour, 'PC방')) return; ui.closeAll(); self._activityTimer('🎮 게임 중', 60, () => { self.s.mood = Math.min(100, self.s.mood + (PC.mood || 6)); self.s.energy = Math.max(0, self.s.energy - 5); ui.toast(`🎮 이겼어요! (기분 +${PC.mood || 6})`); }); };
      b.appendChild(r1);
      if (np) { const ok = h >= np.hours[0] && h < np.hours[1] || h >= 22; const r2 = el('button', 'btn big', `🌙 야간 정액 ${HC.won(np.price)} (${np.hours[0]}~${np.hours[1]}시)`); r2.disabled = !ok; r2.onclick = () => { if (!self.pay(np.price, 'PC방 야간')) return; ui.closeAll(); ui.fade(() => { self.g.clock.skipTo(np.hours[1], (d) => self.onNewDay(d)); self.s.mood = Math.min(100, self.s.mood + (PC.mood || 6) * 2); self.s.energy = Math.max(0, self.s.energy - 40); ui.toast('🌅 밤새 게임했어요… 피곤해요'); }, '🎮 밤새 게임 중…'); }; b.appendChild(r2); }
    } });
  };
  S.post = function () {
    const ui = this.g.ui, self = this, PO = D().post || {};
    ui.open({ id: 'post', title: `📮 ${PO.name || '우체국'}`, render(b) {
      for (const sv of PO.services || []) {
        const r = el('div', 'row', `<span>📦 ${sv.name}</span><span class="dim">${HC.won(sv.price)} · ${sv.days}일 배송</span>`);
        const go = el('button', 'btn small primary', '보내기'); go.onclick = () => { if (!self.pay(sv.price, sv.name)) return; self.s.mood = Math.min(100, self.s.mood + 2); ui.toast(`📮 ${sv.name} 접수 완료!`); };
        r.appendChild(go); b.appendChild(r);
      }
      const send = el('button', 'btn big', '💌 부모님께 용돈 보내기 (100,000원)'); send.onclick = () => { if (!self.pay(100000, '용돈 송금')) return; self.s.mood = Math.min(100, self.s.mood + 10); ui.toast('💌 부모님이 아주 기뻐하세요! (기분 +10)'); ui.closeAll(); self.message('💌 엄마', `${self.s.name}아, 용돈 고마워! 밥 잘 챙겨 먹고 다녀~ ❤️`); };
      const shop = el('button', 'btn big', '✉️ 우표·택배 상자 사기'); shop.onclick = () => { ui.closeAll(); self.openShop('post', '✉️ 우체국 창구'); };
      b.append(send, shop);
    } });
  };

  // ---------------- 전망대 · 경치 · 놀이공원 ----------------
  S.elevator = function () {
    const ui = this.g.ui, self = this, O = D().observatory || {};
    const h = this.g.clock.hour, from = this.g.interiorFrom;
    const tix = (O.tickets || [{ name: '입장권', price: 25000 }]).filter((t) => !t.fromHour || h >= t.fromHour);
    ui.open({ id: 'obs', title: `🛗 ${O.name || '전망대'}`, sub: `높이 ${O.height || 300}m`, render(b) {
      for (const t of tix) {
        const r = el('button', 'btn big', `🎫 ${t.name} ${HC.won(t.price)}`);
        r.onclick = () => {
          if (!self.pay(t.price, '전망대 ' + t.name)) return;
          ui.closeAll();
          const W = self.g.world;
          const it = self.g.interior;
          const pt = (it && W.points.find((p) => p.id === it.pointId)) || { x: from ? from.x : 0, z: from ? from.z : 0, data: {} };
          const top = (pt.data && (pt.data.height || pt.data.top)) || 180;
          const night = h >= 19 || h < 5, sunrise = h >= 5 && h < 7;
          if (it) self.g.exitInterior();
          self.viewMode({ x: pt.x, y: top, z: pt.z, radius: 0, spin: true, label: '🌆 전망대 — 마우스로 둘러보세요 · E/Esc 내려가기', mood: (sunrise ? O.sunriseMood : night ? O.nightMood : O.mood) || 12 });
        };
        b.appendChild(r);
      }
      const shop = el('button', 'btn', '🎁 기념품점'); shop.onclick = () => { ui.closeAll(); self.openShop('observatory', '🎁 전망대 기념품점'); }; b.appendChild(shop);
    } });
  };
  S.view = function (p) { this.viewMode({ x: p.x, y: (p.y || 0) + 1.7, z: p.z, label: `🌅 ${p.name || '경치'} — 마우스로 둘러보세요 · E/Esc 끝내기`, mood: 5 }); };
  // 경치 보기 모드: 그 자리에서 카메라만
  P.viewMode = function (o) {
    const g = this.g;
    g.viewing = Object.assign({ yaw: g.yaw, pitch: -0.15 }, o);
    g.ui.toast(o.label, 5);
    this.s.mood = Math.min(100, this.s.mood + (o.mood || 5));
  };
  // 매표소: data.amuse.tickets {price, rides('all'|n), fromHour, days} · data.waterpark.tickets {price, fromHour, season}
  S.ticket = function (p) {
    const ui = this.g.ui, self = this, s = this.s;
    const park = (p.data && p.data.park) || 'amuse';
    const PK = (park === 'waterpark' ? D().waterpark : D().amuse) || {};
    const h = this.g.clock.hour, season = this.g.clock.season, day = this.g.clock.day;
    const disc = this.discount(park);
    const valid = s.passes[park] === day || (s.passes[park + 'Until'] || -1) >= day;
    ui.open({ id: 'ticket', title: park === 'amuse' ? `🎢 ${PK.name || '놀이공원'} 매표소` : `🌊 ${PK.name || '워터파크'} 매표소`, sub: valid ? `오늘 이용권이 있어요!${s.passes[park + 'Rides'] != null ? ` (남은 탑승 ${s.passes[park + 'Rides']}회)` : ''}` : (disc < 1 ? '🎉 행사 할인 중!' : ''), render(b) {
      for (const t of PK.tickets || []) {
        const off = t.season && !t.season.includes(season);
        const early = t.fromHour && h < t.fromHour;
        const pr = Math.round(t.price * disc / 100) * 100;
        const r = el('div', 'row', `<span>🎫 ${t.name}${t.rides != null && t.rides !== 'all' ? ` (탑승 ${t.rides}회)` : ''}</span><span class="dim">${HC.won(pr)}${off ? ' · 시즌 아님' : early ? ` · ${t.fromHour}시부터` : ''}</span>`);
        const go = el('button', 'btn small primary', '구매'); go.disabled = !!(off || early);
        go.onclick = () => {
          if (!self.pay(pr, t.name)) return;
          s.passes[park] = day;
          if (t.days) s.passes[park + 'Until'] = day + t.days;
          if (t.rides === 'all' || t.rides == null) delete s.passes[park + 'Rides'];
          else s.passes[park + 'Rides'] = (s.passes[park + 'Rides'] || 0) + t.rides;
          ui.closeAll(); ui.toast(`🎫 ${t.name}! 밖으로 나가 놀이기구 앞에서 E`, 5);
        };
        r.appendChild(go); b.appendChild(r);
      }
      if (park === 'waterpark') {
        const ex = PK.extras || {};
        b.insertAdjacentHTML('beforeend', `<p class="hint">🩱 수영복을 입어야 놀 수 있어요 (옆 가게). 사물함 ${HC.won(ex.locker || 3000)} · 튜브 대여 ${HC.won(ex.tubeRent || 10000)}</p>`);
      }
    } });
  };
  S.ride = function (p) {
    const s = this.s, ui = this.g.ui;
    const kind = (p.data && p.data.ride) || 'ferris';
    const park = ['slide', 'wave', 'lazy', 'pool'].includes(kind) ? 'waterpark' : 'amuse';
    const PK = (park === 'waterpark' ? D().waterpark : D().amuse) || {};
    const R = (PK.rides || {})[kind] || {};
    const day = this.g.clock.day;
    if (s.passes[park] !== day && !((s.passes[park + 'Until'] || -1) >= day)) { ui.toast(`${park === 'amuse' ? '놀이공원' : '워터파크'} 이용권이 필요해요 (매표소)`); return; }
    if (s.passes[park + 'Rides'] != null && s.passes[park + 'Rides'] <= 0) { ui.toast('탑승권을 다 썼어요 (매표소에서 더 사기)'); return; }
    if (park === 'waterpark' && !this.wearingSwim()) { ui.toast('🩱 수영복을 입어야 해요 (워터파크 가게·쇼핑몰)'); return; }
    if (park === 'waterpark' && PK.season && !PK.season.includes(this.g.clock.season) && kind !== 'pool') { ui.toast('야외 풀은 여름에만 열어요 ❄️'); return; }
    if (s.passes[park + 'Rides'] != null) s.passes[park + 'Rides']--;
    const names = { ferris: '🎡 관람차', coaster: '🎢 롤러코스터', carousel: '🎠 회전목마', drop: '🗼 자이로드롭', slide: '🌊 워터슬라이드', wave: '🌊 파도풀', lazy: '🛟 유수풀', pool: '🏊 실내 수영장' };
    const nm = R.name || p.name || names[kind] || '놀이기구';
    const len = (R.minutes || 8) + Math.round((R.wait || 0) * (this.festival && this.festival.effect && this.festival.effect.crowd ? this.festival.effect.crowd : 1) / 2);
    if (kind === 'ferris' || kind === 'drop' || kind === 'coaster') {
      this.viewMode({ x: p.x, y: (p.data && p.data.height) || (kind === 'ferris' ? 42 : kind === 'drop' ? 55 : 28), z: p.z, label: `${nm} 타는 중! — 마우스로 둘러보세요 · E 내리기`, mood: 0, ride: kind, rideT: 0 });
    }
    this.g.clock.advance(len);
    const night = this.g.clock.hour >= 19;
    s.mood = Math.min(100, s.mood + (R.mood || 7) + (R.night && night ? 4 : 0));
    s.stats.rides++;
    s.energy = HC.clamp(s.energy + (R.energy != null ? R.energy : -3), 0, 100);
    if (park === 'waterpark') this.addSkill('fitness', 0.3);
    if (!(kind === 'ferris' || kind === 'drop' || kind === 'coaster')) ui.fade(() => ui.toast(`${nm} 신나요! 😆 (대기 포함 ${len}분)`, 4), `${nm}`);
  };

  // ---------------- 가구 사기 (쇼핑몰 가구관) ----------------
  S.furnishop = function () {
    const ui = this.g.ui, self = this, s = this.s, F = D().furniture || {};
    const KIND_KO = { tv: 'TV', pc: '컴퓨터', fridge: '냉장고', stove: '레인지', oven: '오븐', micro: '전자레인지', bed: '침대', wardrobe: '옷장', sofa: '소파', table: '식탁', desk: '책상', chair: '의자', calendar: '달력', phone: '충전기', plant: '식물', lamp: '조명', aircon: '에어컨', heater: '난방', washer: '세탁기', bookshelf: '책장', rug: '러그', console: '게임기', audio: '오디오', mirror: '거울', massage: '안마의자', fitness: '운동기구', coffee: '커피머신', curtain: '커튼' };
    const kinds = [...new Set(Object.values(F).map((f) => f.kind))];
    ui.open({ id: 'furn', title: '🛋️ 가구·가전', wide: true, tall: true, tabs: [{ id: '_all', label: '전체' }].concat(kinds.slice(0, 14).map((k) => ({ id: k, label: KIND_KO[k] || k }))), render(b, panel) {
      const mine = s.homeFurniture[s.home] = s.homeFurniture[s.home] || [];
      const rec = self.homeRec(); const H = rec && (D().homes || {})[rec.dataId || rec.id];
      const slots = H && H.slots;
      panel.setSub(`산 가구는 지금 사는 집(${rec ? rec.name : ''})으로 배달돼요 · 같은 종류는 바꿔 끼워요${slots ? ` · 가구 ${mine.length}/${slots}칸` : ''}`);
      const disc = self.discount('furniture');
      const grid = el('div', 'grid');
      for (const id in F) {
        const f = F[id]; if (panel.tab !== '_all' && f.kind !== panel.tab) continue;
        const has = mine.includes(id);
        const pr = Math.round(f.price * disc / 100) * 100;
        const c = el('div', 'card' + (has ? ' sel' : ''), `<div class="em">${f.emoji || '🛋️'}</div><div class="nm">${f.name}</div><div class="ds">${f.desc || ''}</div><div class="pr">${has ? '우리 집에 있음' : HC.won(pr)}</div>`);
        if (!has) {
          const go = el('button', 'btn small primary', '구매');
          go.onclick = () => {
            const replaces = mine.some((x) => F[x] && F[x].kind === f.kind);
            if (slots && !replaces && mine.length >= slots) { ui.toast('집이 꽉 찼어요. 더 넓은 집으로 이사해 보세요'); return; }
            if (!self.pay(pr, f.name)) return; self.addFurniture(id); s.mood = Math.min(100, s.mood + 3); ui.toast(`🚚 ${f.name}을(를) 집으로 배달했어요!`); panel.refresh();
          };
          c.appendChild(go);
        }
        grid.appendChild(c);
      }
      b.appendChild(grid);
    } });
  };

  // ---------------- 공항 · 해외 (data.countries) ----------------
  P.flightPrice = function (c) { return Math.round((c.flight || 1000000) * ((this.s.econ && this.s.econ.flightMul) || 1) / 1000) * 1000; };
  S.airport = function () {
    const ui = this.g.ui, self = this, s = this.s, C = D().countries || {};
    const abroad = this.g.worldId !== 'korea';
    ui.open({ id: 'airport', title: '✈️ 하루 국제공항', wide: true, sub: abroad ? '한국으로 돌아가는 비행기' : '여행 또는 해외 취업 — 비행기 표를 사세요 (편도)', render(b) {
      if (abroad) {
        const c = C[self.g.worldId] || {};
        const fp = self.flightPrice(c);
        const r = el('div', 'row', `<span>🇰🇷 한국 (하루 시티)</span><span class="dim">${HC.won(fp)} · ${c.hours || 12}시간</span>`);
        const go = el('button', 'btn small primary', '귀국'); go.onclick = () => { if (!self.pay(fp, '귀국 항공권')) return; ui.closeAll(); s.travel = null; self.fly('korea', c.hours || 12); };
        r.appendChild(go); b.appendChild(r); return;
      }
      const grid = el('div', 'grid');
      for (const id in C) {
        const c = C[id], fp = self.flightPrice(c), V = c.visa;
        const card = el('div', 'card', `<div class="em">${c.flag || '🌍'}</div><div class="nm">${c.name} · ${c.city || ''}</div><div class="ds">${c.mountain ? `⛰️ ${c.mountain.name} ${c.mountain.height}m` : ''}${c.cablecar ? ' · 🚡 ' + c.cablecar.name : ''}<br>${(c.sights || []).join(' · ')}<br>💱 1 ${c.currency ? c.currency.name : ''} = ${HC.won(c.rate || 0)}${V ? ` · 워홀 비자 ${HC.won(V.cost)} (만 ${V.ageMax}세 이하)` : ''}</div><div class="pr">편도 ${HC.won(fp)} · ${c.hours || 10}시간</div>`);
        const row = el('div', 'btnrow');
        const trip = el('button', 'btn small primary', '여행 가기'); trip.onclick = () => { if (!self.pay(fp, c.name + ' 항공권')) return; s.travel = { country: id, kind: 'trip', since: self.g.clock.day }; ui.closeAll(); self.fly(id, c.hours || 10); };
        const job = el('button', 'btn small', '해외 취업 (워홀)');
        job.onclick = () => {
          const J = D().jobs || {}; const list = (c.jobs || []).filter((k) => J[k]);
          if (V && (s.age || 25) > (V.ageMax || 30)) { ui.toast(`워킹홀리데이는 만 ${V.ageMax}세까지예요`); return; }
          const visaCost = s.visa === (V && V.type) ? 0 : (V ? V.cost : 0);
          ui.confirm('해외 취업', `${c.name}에서 ${list.map((k) => J[k].name).join(', ') || '현지 일'} 등을 할 수 있어요.<br>편도 ${HC.won(fp)}${visaCost ? ` + 워킹홀리데이 비자 ${HC.won(visaCost)}` : ''}. 떠날까요?`, () => {
            if (!self.pay(fp + visaCost, c.name + ' 편도 항공권' + (visaCost ? '·비자' : ''))) return;
            if (V) s.visa = V.type;
            s.travel = { country: id, kind: 'work', since: self.g.clock.day }; self.fly(id, c.hours || 10);
          });
        };
        row.append(trip, job); card.appendChild(row); grid.appendChild(card);
      }
      b.appendChild(grid);
    } });
  };
  P.fly = function (to, hours) {
    const g = this.g, ui = g.ui; if (HC.sound) HC.sound.play('plane');
    if (!HC.buildAbroad && to !== 'korea') { ui.toast('해외 지역은 아직 공사 중이에요 ✈️'); return; }
    ui.fade(() => {
      // 탈것을 탄 채로 비행기를 타면: 차는 원래 나라에 주차, 배는 반납
      if (g.vehicle) { const v = g.vehicle; v.speed = 0; if (v.kind === 'boat') { g.scene.remove(v.mesh); g.vehicle = null; g.player.root.visible = true; this.onBoatReturn && this.onBoatReturn(); } else g.toggleVehicle(); g.vehicle = null; g.player.root.visible = true; }
      if (g.interior) { const it = g.interior; g.interior = null; g.scene.add(g.player.root); for (const p of g.pets) g.scene.add(p.mesh); if (it.dispose) it.dispose(); }
      g.clock.advance((hours || 10) * 60, (d) => this.onNewDay(d));
      g.loadWorld(to);
      this.spawnCars();
      g.waypoint = null; // 다른 나라 지도 표시는 지움
      const ap = g.world.points.find((p) => p.kind === 'door' && p.data && p.data.type === 'airport');
      if (ap) { const ox = Math.sin(ap.rotY || 0), oz = Math.cos(ap.rotY || 0); g.placeAt({ x: ap.x + ox * 9, z: ap.z + oz * 9, rotY: ap.rotY }); } else g.placeAt(g.world.spawn);
      this._petsTo(g.pos);
      const C = (D().countries || {})[to];
      const jl = ((D().flight || {}).jetlagPerHour || 0.5) * Math.abs((C && C.tz) || 0) * 4;
      this.s.energy = Math.max(10, this.s.energy - 30 - jl);
      ui.toast(to === 'korea' ? '🇰🇷 집에 돌아왔어요!' : `${C ? C.flag + ' ' + C.name + ' ' + (C.city || '') : ''}에 도착! ${C && C.lang && C.lang.hello ? '"' + C.lang.hello + '"' : ''}`, 6);
      this.checkFestival();
    }, `✈️ 비행 중… ${hours || 10}시간`);
  };
  S.cablecar = function (p) { if (HC.sound) HC.sound.play('cable');
    const cc = ((D().countries || {})[this.g.worldId] || {}).cablecar || {};
    const fee = (p.data && p.data.price) || cc.price || 30000;
    const to = p.data && p.data.to;
    if (this.g.vehicle) { this.g.ui.toast('탈것에서 내린 뒤 케이블카를 탈 수 있어요'); return; }
    this.g.ui.confirm('🚡 케이블카', `${p.name || cc.name || '케이블카'} 요금 ${HC.won(fee)}${cc.minutes ? ` · ${cc.minutes}분` : ''}. ${to ? '반대편 정거장까지 갈까요?' : '탈까요?'}`, () => {
      if (!this.pay(fee, '케이블카')) return;
      const W = this.g.world;
      const dst = to && W.points.find((q) => q.id === to);
      if (W.rideCable && dst) { W.rideCable(p, dst, this.g); return; }
      this.g.ui.fade(() => { if (dst) this.g.placeAt({ x: dst.x + 2, z: dst.z + 2, rotY: dst.rotY }); this._petsTo(this.g.pos); this.g.clock.advance(cc.minutes || 15); this.s.mood = Math.min(100, this.s.mood + 10); this.g.ui.toast('🚡 와, 경치가 끝내줘요!'); }, '🚡 케이블카 타는 중…');
    });
  };
  S.trail = function (p) {
    const d = p.data || {};
    if (d.summit) { this.s.mood = Math.min(100, this.s.mood + 15); this.addSkill('fitness', 1); this.s.stats.summits = (this.s.stats.summits || 0) + 1; this.g.ui.toast(`⛰️ ${p.name || '정상'} 도착! 정말 멋진 경치예요 (기분 +15)`, 5); this.viewMode({ x: p.x, y: (p.y || 0) + 1.8, z: p.z, label: '⛰️ 정상에서 경치 보기 · E/Esc 끝내기', mood: 0 }); return; }
    this.g.ui.toast(`🥾 ${p.name || '등산로'}: ${d.desc || '표지판을 따라 올라가세요'}${d.length ? ' (' + d.length + ')' : ''}`, 5);
  };
  // ---------- 🎒 옷가게 가방 코너: 단계별 가방 업그레이드 (최대 군용 배낭 40칸) ----------
  HC.BAG_TIERS = [
    { id: 'basic', icon: '👜', name: '기본 크로스백', cap: 12, price: 0, desc: '처음 들고 다니던 작은 가방' },
    { id: 'eco', icon: '🛍️', name: '튼튼 에코백', cap: 16, price: 20000, desc: '장 볼 때 딱 좋은 캔버스 가방' },
    { id: 'daily', icon: '🎒', name: '데일리 백팩', cap: 20, price: 80000, desc: '출퇴근용 노트북 백팩' },
    { id: 'messenger', icon: '💼', name: '가죽 메신저백', cap: 24, price: 150000, desc: '칸막이가 많은 가죽 가방' },
    { id: 'hiking', icon: '🥾', name: '등산 배낭 45L', cap: 28, price: 300000, desc: '허리 벨트가 달린 등산용 배낭' },
    { id: 'camping', icon: '🏕️', name: '대형 캠핑 배낭 70L', cap: 34, price: 600000, desc: '침낭까지 들어가는 캠핑 배낭' },
    { id: 'military', icon: '🪖', name: '군용 배낭 (MOLLE)', cap: 40, price: 1200000, desc: '가장 많이 들어가는 군용 대형 배낭' },
  ];
  P.bagTier = function () {
    const s = this.s, T = HC.BAG_TIERS;
    if (s.bagTier == null) { let t = 0; for (let i = 0; i < T.length; i++) if (s.bagCap >= T[i].cap) t = i; s.bagTier = t; }
    return s.bagTier;
  };
  P.buyBagTier = function (i) {
    const s = this.s, T = HC.BAG_TIERS, cur = this.bagTier(), b = T[i];
    if (!b || i !== cur + 1) { this.g.ui.toast(i <= cur ? '이미 가지고 있는 가방이에요' : '앞 단계 가방부터 사야 해요'); return false; }
    if (!this.pay(b.price, `가방: ${b.name}`)) return false;
    s.bagTier = i; s.bagCap = Math.max(s.bagCap, b.cap);
    this.g.ui.toast(`${b.icon} ${b.name} 구매! 가방이 ${s.bagCap}칸이 됐어요`, 3);
    return true;
  };
  S.bagshop = function (p) {
    const self = this, ui = this.g.ui, T = HC.BAG_TIERS;
    ui.open({
      id: 'bagshop', title: '🎒 가방 코너', sub: '',
      render(b, panel) {
        const cur = self.bagTier();
        panel.setSub && panel.setSub(`현금 ${HC.won(self.s.money)} · 지금 가방: ${T[cur].icon} ${T[cur].name} (${self.bagUsed()} / ${self.s.bagCap}칸)`);
        const list = el('div', 'list');
        T.forEach((t, i) => {
          if (i === 0) return;
          const row = el('div', 'card');
          row.style.cssText = 'display:flex;align-items:center;gap:12px;margin:6px 0;text-align:left' + (i <= cur ? ';opacity:.55' : '');
          row.appendChild(el('div', '', `<div style="font-size:30px">${t.icon}</div>`));
          row.appendChild(el('div', '', `<b>${i}단계 · ${t.name}</b> <span style="color:#16a34a">${t.cap}칸</span><br><small>${t.desc}</small>`)).style.flex = '1';
          const btn = el('button', 'btn' + (i === cur + 1 ? ' primary' : ''), i <= cur ? '보유 중 ✓' : i === cur + 1 ? `${HC.won(t.price)} 사기` : `🔒 ${HC.won(t.price)}`);
          btn.disabled = i !== cur + 1;
          if (i > cur + 1) btn.title = '앞 단계 가방부터 사야 해요';
          btn.onclick = () => { if (self.buyBagTier(i)) panel.refresh(); };
          row.appendChild(btn); list.appendChild(row);
        });
        b.appendChild(list);
        b.appendChild(el('p', '', '<small>가방은 한 단계씩 바꿀 수 있어요. 큰 가방을 사면 칸 수가 늘어나요 (최대 군용 배낭 40칸).</small>'));
      },
    });
  };
})(window.HC);
