// =====================================================================
// 미니게임: 낚시 · 알바(4가지 방식) · 면접 · 노래방 · 카지노(블랙잭·룰렛·바카라·슬롯)
// 모두 DOM 창 위에서 진행
// =====================================================================
(function (HC) {
  'use strict';
  const el = HC.el;
  const D = () => HC.DATA || {};
  const MG = HC.Minigames = {};

  // 직업 미니게임 id → 방식
  const KIND = { cashier: 'sort', shelf: 'sort', clean: 'sort', delivery: 'sort', fuel: 'timing', library: 'sort', ticket: 'sort', reception: 'sort',
    barista: 'seq', cook: 'seq', serve: 'seq', nurse: 'seq', vet: 'seq', design: 'seq',
    typing: 'type', coding: 'type', sales: 'type',
    fitness: 'timing', lifeguard: 'timing', guide: 'timing', ski: 'timing', fishing: 'timing' };
  MG.desc = (id) => { const m = (D().minigames || {})[id]; return m ? (m.name || '') : ''; };

  function frame(g, title, sub) {
    const p = g.ui.open({ id: 'mini', title, sub, render: () => {}, wide: true });
    return p;
  }

  // ---------------- 알바/업무 ----------------
  MG.job = function (g, gid, done) {
    const kind = KIND[gid] || 'sort';
    const info = (D().minigames || {})[gid] || {};
    const rules = info.rules || info.desc || '';
    ({ sort: sortGame, seq: seqGame, type: typeGame, timing: timingGame })[kind](g, info.name || '업무', rules, gid, done);
  };

  // 분류: 물건을 맞는 칸으로 (예: 계산 · 진열 · 분리수거 · 배달 주소)
  function sortGame(g, name, rules, gid, done) {
    const sets = {
      cashier: { q: '손님이 낸 돈에 맞는 거스름돈은?', gen: () => { const price = (Math.floor(Math.random() * 90) + 10) * 100; const paid = price <= 5000 ? 5000 : price <= 10000 ? 10000 : 50000; const ans = paid - price; return { text: `🧾 ${HC.won(price)} · 💵 ${HC.won(paid)} 받음`, opts: shuffle([ans, ans + 1000, Math.max(0, ans - 500), ans + 500]).map((v) => HC.won(v)), ans: HC.won(ans) }; } },
      shelf: { q: '이 물건은 어느 진열대?', bins: ['🥤 음료', '🍪 과자', '🧴 생활용품', '🥬 신선식품'], items: [['🧃 주스', 0], ['🥤 콜라', 0], ['💧 생수', 0], ['🍪 쿠키', 1], ['🍫 초콜릿', 1], ['🍿 팝콘', 1], ['🧻 휴지', 2], ['🧼 비누', 2], ['🪥 칫솔', 2], ['🥬 배추', 3], ['🍎 사과', 3], ['🥕 당근', 3]] },
      clean: { q: '분리수거! 어디에 버릴까요?', bins: ['🧴 플라스틱', '📦 종이', '🥫 캔', '🍂 음식물'], items: [['🧴 페트병', 0], ['🥡 플라스틱 용기', 0], ['📦 상자', 1], ['📰 신문', 1], ['🥫 참치캔', 2], ['🍺 음료캔', 2], ['🍌 바나나 껍질', 3], ['🍚 남은 밥', 3]] },
      library: { q: '이 책은 어느 서가?', bins: ['📕 소설', '📗 과학', '📘 역사', '📙 요리'], items: [['『별을 쫓는 소년』', 0], ['『바다의 노래』', 0], ['『우주의 비밀』', 1], ['『세포 이야기』', 1], ['『조선의 왕들』', 2], ['『고대 문명』', 2], ['『집밥 100선』', 3], ['『제빵의 기초』', 3]] },
      delivery: { q: '이 택배는 어느 동네로?', bins: ['🏢 아파트 단지', '🏡 주택가', '🏙️ 시내', '🏭 공단'], items: [['101동 1203호', 0], ['105동 402호', 0], ['단풍길 12', 1], ['은행나무길 3', 1], ['하루타워 22층', 2], ['중앙로 45', 2], ['공단로 7', 3], ['물류센터 B동', 3]] },
      ticket: { q: '손님에게 맞는 표는?', bins: ['👶 어린이', '🧑 성인', '👴 경로', '👨‍👩‍👧 가족'], items: [['7살 아이', 0], ['10살 아이', 0], ['대학생', 1], ['회사원', 1], ['70세 할아버지', 2], ['68세 할머니', 2], ['엄마·아빠·아이', 3], ['부부와 두 아이', 3]] },
      reception: { q: '어느 부서로 안내할까요?', bins: ['🩺 내과', '🦴 정형외과', '👁️ 안과', '🦷 치과'], items: [['감기 기운', 0], ['배가 아파요', 0], ['발목을 삐었어요', 1], ['허리 통증', 1], ['눈이 침침해요', 2], ['눈이 가려워요', 2], ['이가 시려요', 3], ['잇몸이 부었어요', 3]] }
    };
    const S = sets[gid] || sets.shelf;
    let round = 0, good = 0; const N = 8;
    const t0 = performance.now();
    const p = frame(g, `💼 ${name}`, rules || S.q);
    const next = () => {
      if (round >= N) { const sec = (performance.now() - t0) / 1000; const score = HC.clamp(good / N - Math.max(0, sec - N * 3) * 0.01, 0, 1); finish(g, p, score, done); return; }
      round++;
      const b = p.body; b.innerHTML = '';
      let item, opts, ans;
      if (S.gen) { const q = S.gen(); item = q.text; opts = q.opts; ans = q.ans; }
      else { const it = S.items[Math.floor(Math.random() * S.items.length)]; item = it[0]; opts = S.bins; ans = S.bins[it[1]]; }
      b.insertAdjacentHTML('beforeend', `<div class="mg-top">${round}/${N} · 맞힌 개수 ${good}</div><div class="mg-q">${S.q}</div><div class="mg-item">${item}</div>`);
      const row = el('div', 'mg-opts');
      for (const o of opts) { const x = el('button', 'btn big', o); x.onclick = () => { const ok = o === ans; if (ok) good++; x.classList.add(ok ? 'good' : 'bad'); setTimeout(next, ok ? 250 : 600); row.querySelectorAll('button').forEach((y) => { y.disabled = true; if (y.textContent === ans) y.classList.add('good'); }); }; row.appendChild(x); }
      b.appendChild(row);
    };
    next();
  }
  // 순서: 주문서대로 재료 누르기 (바리스타 · 요리 · 서빙 · 간호 · 수의사 · 디자인)
  function seqGame(g, name, rules, gid, done) {
    const sets = {
      barista: { title: '주문대로 음료 만들기', parts: ['☕ 에스프레소', '🥛 우유', '🧊 얼음', '💧 물', '🍯 시럽', '🍫 초코', '🍵 말차', '🥤 컵'], orders: [['아이스 아메리카노', ['🥤 컵', '🧊 얼음', '☕ 에스프레소', '💧 물']], ['카페라테', ['🥤 컵', '☕ 에스프레소', '🥛 우유']], ['바닐라라테', ['🥤 컵', '🍯 시럽', '☕ 에스프레소', '🥛 우유']], ['초코라테', ['🥤 컵', '🍫 초코', '🥛 우유']], ['아이스 말차라테', ['🥤 컵', '🧊 얼음', '🍵 말차', '🥛 우유']]] },
      cook: { title: '레시피 순서대로 요리', parts: ['🔥 불 켜기', '🫒 기름', '🧅 양파', '🥩 고기', '🍚 밥', '🥚 달걀', '🧂 간', '🍽️ 담기'], orders: [['김치볶음밥', ['🔥 불 켜기', '🫒 기름', '🥩 고기', '🍚 밥', '🧂 간', '🍽️ 담기']], ['오므라이스', ['🔥 불 켜기', '🫒 기름', '🧅 양파', '🍚 밥', '🥚 달걀', '🍽️ 담기']], ['제육볶음', ['🔥 불 켜기', '🫒 기름', '🥩 고기', '🧅 양파', '🧂 간', '🍽️ 담기']]] },
      serve: { title: '테이블 서빙 순서', parts: ['💧 물', '📋 메뉴판', '📝 주문', '🍲 음식', '🧾 계산', '🧽 정리'], orders: [['손님 맞이', ['💧 물', '📋 메뉴판', '📝 주문', '🍲 음식', '🧾 계산', '🧽 정리']]] },
      nurse: { title: '진료 보조 순서', parts: ['🪪 접수', '🌡️ 체온', '💓 혈압', '🩺 진료', '💉 주사', '💊 처방'], orders: [['감기 환자', ['🪪 접수', '🌡️ 체온', '🩺 진료', '💊 처방']], ['예방접종', ['🪪 접수', '🌡️ 체온', '💓 혈압', '💉 주사']]] },
      vet: { title: '동물 진료 순서', parts: ['🐾 접수', '⚖️ 몸무게', '🌡️ 체온', '🩺 진찰', '💉 주사', '🦴 간식'], orders: [['강아지 접종', ['🐾 접수', '⚖️ 몸무게', '🌡️ 체온', '💉 주사', '🦴 간식']], ['고양이 검진', ['🐾 접수', '⚖️ 몸무게', '🩺 진찰', '🦴 간식']]] },
      design: { title: '디자인 작업 순서', parts: ['📐 기획', '✏️ 스케치', '🎨 색칠', '🔤 글자', '🖨️ 출력', '📤 전달'], orders: [['포스터', ['📐 기획', '✏️ 스케치', '🎨 색칠', '🔤 글자', '📤 전달']], ['명함', ['📐 기획', '🔤 글자', '🖨️ 출력', '📤 전달']]] }
    };
    const S = sets[gid] || sets.barista;
    const p = frame(g, `💼 ${name}`, rules || S.title);
    let done_ = 0, mistakes = 0; const N = 4;
    const t0 = performance.now();
    const next = () => {
      if (done_ >= N) { const sec = (performance.now() - t0) / 1000; finish(g, p, HC.clamp(1 - mistakes * 0.12 - Math.max(0, sec - 40) * 0.008, 0, 1), done); return; }
      const [oname, seq] = S.orders[Math.floor(Math.random() * S.orders.length)];
      let k = 0;
      const draw = () => {
        const b = p.body; b.innerHTML = `<div class="mg-top">주문 ${done_ + 1}/${N} · 실수 ${mistakes}</div><div class="mg-q">📋 ${oname}</div><div class="mg-seq">${seq.map((s, i) => `<span class="${i < k ? 'done' : i === k ? 'now' : ''}">${s}</span>`).join(' → ')}</div>`;
        const row = el('div', 'mg-opts');
        for (const part of shuffle(S.parts.slice())) { const x = el('button', 'btn', part); x.onclick = () => { if (part === seq[k]) { k++; if (k >= seq.length) { done_++; setTimeout(next, 300); draw(); return; } draw(); } else { mistakes++; x.classList.add('bad'); } }; row.appendChild(x); }
        b.appendChild(row);
      };
      draw();
    };
    next();
  }
  // 타자: 보이는 낱말 입력 (사무·코딩·영업 멘트)
  function typeGame(g, name, rules, gid, done) {
    const W = {
      typing: ['보고서', '회의록', '견적서', '일정표', '결재', '이메일', '출장', '예산안', '기획서', '발표 자료'],
      coding: ['const', 'function', 'return', 'if (ok)', 'for (i)', 'let x = 1', 'array.map', 'await fetch', 'class User', 'import'],
      sales: ['안녕하세요', '감사합니다', '할인 중이에요', '추천드려요', '좋은 하루', '또 오세요', '신상품이에요', '포장해 드릴까요']
    }[gid] || ['보고서', '회의록', '견적서'];
    const p = frame(g, `💼 ${name}`, rules || '보이는 글자를 그대로 입력하고 Enter');
    const N = 8; let k = 0, good = 0; const t0 = performance.now();
    const b = p.body;
    const next = () => {
      if (k >= N) { const sec = (performance.now() - t0) / 1000; finish(g, p, HC.clamp(good / N - Math.max(0, sec - 45) * 0.01, 0, 1), done); return; }
      const w = W[Math.floor(Math.random() * W.length)];
      b.innerHTML = `<div class="mg-top">${k + 1}/${N} · 맞힘 ${good}</div><div class="mg-item mono">${w}</div>`;
      const inp = el('input', 'mg-input'); inp.autocomplete = 'off';
      inp.onkeydown = (e) => { if (e.key === 'Enter') { if (inp.value.trim() === w) good++; k++; next(); } e.stopPropagation(); };
      b.appendChild(inp); setTimeout(() => inp.focus(), 20);
    };
    next();
  }
  // 타이밍: 움직이는 막대가 초록 칸에 있을 때 Space/클릭
  function timingGame(g, name, rules, gid, done) {
    const p = frame(g, `💼 ${name}`, rules || '막대가 초록 칸에 왔을 때 Space 또는 클릭!');
    const N = 6; let k = 0, score = 0;
    const b = p.body;
    b.innerHTML = `<div class="mg-top"></div><div class="tbar"><div class="zone"></div><div class="nd"></div></div><p class="hint">Space 또는 막대를 클릭</p>`;
    const top = b.querySelector('.mg-top'), zone = b.querySelector('.zone'), nd = b.querySelector('.nd'), bar = b.querySelector('.tbar');
    let pos = 0, dir = 1, zs = 0, zw = 0, speed = 0, alive = true;
    const setZone = () => { zw = 0.22 - k * 0.02; zs = Math.random() * (1 - zw); speed = 0.7 + k * 0.18; zone.style.left = zs * 100 + '%'; zone.style.width = zw * 100 + '%'; top.textContent = `${k + 1}/${N} · 점수 ${Math.round(score)}`; };
    setZone();
    let last = performance.now();
    const loop = (t) => { if (!alive) return; const dt = (t - last) / 1000; last = t; pos += dir * speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } nd.style.left = pos * 100 + '%'; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const hit = () => {
      if (!alive) return;
      const c = zs + zw / 2, d = Math.abs(pos - c);
      const v = d < zw / 2 ? 1 - d / (zw / 2) * 0.4 : 0;
      score += v * 100 / N; bar.classList.add(v ? 'good' : 'bad'); setTimeout(() => bar.classList.remove('good', 'bad'), 200);
      k++;
      if (k >= N) { alive = false; removeEventListener('keydown', kh, true); finish(g, p, score / 100, done); } else setZone();
    };
    const kh = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); hit(); } };
    addEventListener('keydown', kh, true);
    bar.onclick = hit;
    p.onClose = () => { alive = false; removeEventListener('keydown', kh, true); };
  }
  function finish(g, p, score, done) {
    if (HC.sound) HC.sound.play(score >= 0.5 ? 'success' : 'fail');
    const b = p.body;
    b.innerHTML = `<div class="mg-result"><div class="big">${score >= 0.9 ? '🌟 완벽해요!' : score >= 0.7 ? '😊 잘했어요!' : score >= 0.4 ? '🙂 괜찮아요' : '😅 다음엔 더 잘해요'}</div><div>평가 ${Math.round(score * 100)}점</div></div>`;
    const ok = el('button', 'btn primary big', '확인');
    let called = false;
    const fin = () => { if (called) return; called = true; g.ui.close(p); done(score); };
    ok.onclick = fin; b.appendChild(ok);
    p.onClose = () => { if (!called) { called = true; done(score); } };
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------------- 면접 ----------------
  MG.interview = function (g, done) {
    const Q = [
      ['우리 회사에 지원한 이유는?', ['회사의 비전에 공감해서요', '그냥요', '월급이 많다고 해서요'], 0],
      ['동료와 의견이 다르면?', ['대화로 조율해요', '무시해요', '혼자 결정해요'], 0],
      ['마감이 내일인데 일이 많다면?', ['우선순위를 정해 처리해요', '포기해요', '내일 생각해요'], 0],
      ['본인의 장점은?', ['책임감이 강해요', '잠이 많아요', '없어요'], 0],
      ['5년 뒤 모습은?', ['팀을 이끄는 전문가요', '모르겠어요', '퇴사했을 거예요'], 0]
    ];
    const p = frame(g, '🤝 면접', '침착하게 대답해 보세요');
    let k = 0, good = 0;
    const qs = shuffle(Q.slice()).slice(0, 3);
    const next = () => {
      if (k >= qs.length) { const SK = g.life.s.skills || {}; const sc = good / qs.length + ((SK.sales || 0) + (SK.typing || 0) + (SK.english || 0)) / 300 + (g.life.eduOrder ? g.life.eduOrder(g.life.s.edu) * 0.03 : 0); const b = p.body; b.innerHTML = `<div class="mg-result"><div class="big">${sc >= 0.5 ? '🎉 합격!' : '😢 불합격'}</div></div>`; const ok = el('button', 'btn primary big', '확인'); ok.onclick = () => { g.ui.close(p); }; p.onClose = () => done(sc); b.appendChild(ok); return; }
      const [q, opts, ans] = qs[k];
      const b = p.body; b.innerHTML = `<div class="mg-top">질문 ${k + 1}/${qs.length}</div><div class="mg-q">🧑‍💼 "${q}"</div>`;
      const row = el('div', 'mg-opts col');
      shuffle(opts.map((o, i) => [o, i])).forEach(([o, i]) => { const x = el('button', 'btn big', o); x.onclick = () => { if (i === ans) good++; k++; next(); }; row.appendChild(x); });
      b.appendChild(row);
    };
    next();
  };

  // ---------------- 낚시 ----------------
  MG.fishing = function (g, where, cb) {
    const L = g.life;
    if (L.s.energy < 5) { g.ui.toast('너무 피곤해요'); return; }
    const p = g.ui.open({ id: 'fish', title: where === 'ice' ? '🧊 얼음낚시' : where === 'sea' ? '🌊 바다 낚시' : '🎣 낚시', sub: '찌가 크게 흔들리면 Space! 그다음 초록 칸 안에 물고기를 붙잡으세요', render: () => {} });
    const b = p.body;
    let alive = true, phase = 'wait', t = 0, bite = 2 + Math.random() * 5, fishId = null;
    b.innerHTML = `<div class="fish-scene ${where}"><div class="bob">🔴</div><div class="ripple"></div></div><div class="mg-top" id="fstat">기다리는 중… 🎣</div><div class="reel hidden"><div class="rz"></div><div class="rf">🐟</div></div><div class="prog hidden"><i></i></div>`;
    const bob = b.querySelector('.bob'), stat = b.querySelector('#fstat'), reel = b.querySelector('.reel'), rz = b.querySelector('.rz'), rf = b.querySelector('.rf'), prog = b.querySelector('.prog'), pi = prog.querySelector('i');
    let zPos = 0.4, zVel = 0, fPos = 0.5, fVel = 0, catchP = 0.3, holding = false;
    const kd = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (phase === 'bite') startReel(); holding = true; } };
    const ku = (e) => { if (e.code === 'Space') holding = false; };
    addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);
    b.onmousedown = () => { if (phase === 'bite') startReel(); holding = true; }; b.onmouseup = () => { holding = false; };
    const startReel = () => { phase = 'reel'; fishId = L.pickFish(where); if (!fishId) { stat.textContent = '여기선 지금 잡히는 물고기가 없어요 (계절·장소)'; phase = 'none'; return; } reel.classList.remove('hidden'); prog.classList.remove('hidden'); stat.textContent = 'Space(클릭)를 누르고 있으면 초록 칸이 올라가요!'; };
    let last = performance.now(); if (HC.sound) HC.sound.play('cast');
    const F = D().fish || {};
    const loop = (now) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (phase === 'wait') { bob.style.transform = `translateY(${Math.sin(t * 2) * 3}px)`; if (t > bite) { phase = 'bite'; t = 0; stat.textContent = '❗ 입질! 지금 Space!'; if (HC.sound) HC.sound.play('bite'); } }
      else if (phase === 'bite') { bob.style.transform = `translateY(${8 + Math.sin(t * 30) * 6}px)`; if (t > 1.2) { phase = 'wait'; t = 0; bite = 2 + Math.random() * 4; stat.textContent = '놓쳤어요… 다시 기다려요'; } }
      else if (phase === 'reel') {
        const f = F[fishId] || { rarity: 1 };
        const hard = 0.6 + (f.rarity || 1) * 0.35;
        fVel += (Math.random() - 0.5) * 9 * hard * dt; fVel *= 0.96; fPos += fVel * dt; if (fPos < 0.05 || fPos > 0.95) { fVel *= -1; fPos = HC.clamp(fPos, 0.05, 0.95); }
        zVel += (holding ? 2.6 : -2.2) * dt; zVel *= 0.93; zPos += zVel * dt; if (zPos < 0) { zPos = 0; zVel = 0; } if (zPos > 0.72) { zPos = 0.72; zVel = 0; }
        const inside = fPos > zPos && fPos < zPos + 0.28;
        catchP += (inside ? 0.28 : -0.2) / hard * dt;
        rz.style.bottom = zPos * 100 + '%'; rf.style.bottom = fPos * 100 - 4 + '%'; pi.style.width = HC.clamp(catchP, 0, 1) * 100 + '%';
        if (holding && HC.sound && Math.random() < dt * 12) HC.sound.play('reel');
        if (catchP >= 1) { if (HC.sound) HC.sound.play('catch'); if (HC.sound) HC.sound.play('splash'); end(true); return; }
        if (catchP <= 0) { end(false); return; }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const end = (ok) => {
      alive = false; removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true);
      g.clock.advance(15 + Math.random() * 20); L.s.energy = Math.max(0, L.s.energy - 2);
      const f = F[fishId] || {};
      const sz = f.size ? Math.round(f.size[0] + Math.random() * (f.size[1] - f.size[0])) : 30;
      b.innerHTML = `<div class="mg-result"><div class="big">${ok ? `${f.emoji || '🐟'} ${f.name || ''} ${sz}cm!` : '💨 놓쳤어요…'}</div></div>`;
      const again = el('button', 'btn primary big', '한 번 더'); again.onclick = () => { g.ui.close(p); MG.fishing(g, where, cb); };
      const stop = el('button', 'btn big', '그만'); stop.onclick = () => g.ui.close(p);
      b.append(again, stop);
      if (ok) cb(fishId, sz);
    };
    p.onClose = () => { alive = false; removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); };
  };

  // ---------------- 노래방 ----------------
  MG.karaoke = function (g, cb) {
    const songs = (D().karaoke && (D().karaoke.songs || D().karaoke)) || [{ title: '봄바람 불어와', artist: '하루밴드' }, { title: '여름밤의 꿈', artist: '썸머걸즈' }];
    const list = Array.isArray(songs) ? songs : Object.values(songs);
    const p = g.ui.open({ id: 'kara', title: '🎤 노래방', sub: '노래를 고르세요', render: (b) => {
      const l = el('div', 'list');
      list.slice(0, 30).forEach((s, i) => { const r = el('button', 'row', `<span>${String(10001 + i)} · ${s.title || s.name}</span><span class="dim">${s.artist || ''} ${s.genre ? '· ' + s.genre : ''}</span>`); r.onclick = () => sing(s); l.appendChild(r); });
      b.appendChild(l);
    } });
    const sing = (s) => {
      const b = p.body;
      const notes = []; for (let i = 0; i < 16; i++) notes.push(['A', 'S', 'D', 'F'][Math.floor(Math.random() * 4)]);
      let k = 0, good = 0, t0 = performance.now();
      b.innerHTML = `<div class="mg-q">🎵 ${s.title || s.name} — ${s.artist || ''}</div><div class="kara"></div><p class="hint">떨어지는 글자에 맞춰 A S D F 키!</p>`;
      const box = b.querySelector('.kara');
      const draw = () => { box.innerHTML = notes.map((n, i) => `<span class="${i < k ? 'done' : i === k ? 'now' : ''}">${n}</span>`).join(''); };
      draw();
      const kd = (e) => { const key = e.key.toUpperCase(); if (!'ASDF'.includes(key) || key.length !== 1) return; e.stopPropagation(); if (key === notes[k]) good++; k++; draw(); if (HC.sound) HC.sound.play('note' + 'ASDF'.indexOf(key)); if (k >= notes.length) { removeEventListener('keydown', kd, true); const sec = (performance.now() - t0) / 1000; const sc = HC.clamp(good / notes.length - Math.max(0, sec - 14) * 0.01, 0, 1); b.innerHTML = `<div class="mg-result"><div class="big">🎤 ${Math.round(sc * 100)}점!</div><div>${sc > 0.9 ? '가수 데뷔해도 되겠어요!' : sc > 0.6 ? '박수 짝짝짝 👏' : '즐거웠으면 됐죠 😆'}</div></div>`; const again = el('button', 'btn big primary', '다른 노래'); again.onclick = () => { g.ui.close(p); MG.karaoke(g, cb); }; b.appendChild(again); cb(sc); } };
      addEventListener('keydown', kd, true);
      p.onClose = () => removeEventListener('keydown', kd, true);
    };
  };

  // ---------------- 카지노 ----------------
  HC.Life.prototype.services.casino = function (pt) {
    const g = this.g, L = this, s = this.s;
    const game = (pt.data && pt.data.game) || 'slots';
    const C = D().casino || {};
    if (game === 'cage') {
      return g.ui.open({ id: 'cage', title: '💰 칩 교환소', sub: `현금 ${HC.won(s.money)} · 칩 ${HC.won(s.casinoChips)}`, render: (b, panel) => {
        const row = el('div', 'btnrow');
        for (const v of [100000, 500000, 1000000, 5000000]) { const x = el('button', 'btn', `칩 ${HC.wonShort(v)} 사기`); x.onclick = () => { if (!L.pay(v, '카지노 칩')) return; s.casinoChips += v; panel.setSub(`현금 ${HC.won(s.money)} · 칩 ${HC.won(s.casinoChips)}`); }; row.appendChild(x); }
        b.appendChild(row);
        const out = el('button', 'btn primary big', '칩 전부 현금으로 바꾸기'); out.onclick = () => { L.earn(s.casinoChips, '칩 환전'); s.casinoChips = 0; panel.setSub(`현금 ${HC.won(s.money)} · 칩 0원`); };
        b.appendChild(out);
        b.insertAdjacentHTML('beforeend', '<p class="hint">⚠️ 도박은 장기적으로 거의 항상 잃어요. 정해 둔 돈만 즐기세요.</p>');
      } });
    }
    if (C.age && (s.age || 25) < C.age) { g.ui.toast(`만 ${C.age}세 이상만 들어갈 수 있어요`); return; }
    if (s.casinoChips <= 0) { g.ui.toast('칩이 없어요. 입구 쪽 칩 교환소에서 사세요'); return; }
    ({ slots: slots, blackjack: blackjack, roulette: roulette, baccarat: baccarat })[game](g, L, C);
  };
  function betRow(L, panel, cb, opts) {
    const s = L.s;
    const row = el('div', 'btnrow');
    for (const v of (opts || [10000, 50000, 100000, 500000])) { const x = el('button', 'btn', HC.wonShort(v)); x.disabled = s.casinoChips < v; x.onclick = () => cb(v); row.appendChild(x); }
    return row;
  }
  function slots(g, L) {
    const sym = ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣'];
    const pay = { '🍒': 2, '🍋': 3, '🔔': 5, '⭐': 10, '💎': 25, '7️⃣': 60 };
    g.ui.open({ id: 'slot', title: '🎰 슬롯머신', render: (b, panel) => {
      panel.setSub(`칩 ${HC.won(L.s.casinoChips)}`);
      const reels = el('div', 'slots', '<span>❔</span><span>❔</span><span>❔</span>'); b.appendChild(reels);
      const msg = el('div', 'mg-top', '같은 그림 3개면 대박! 2개면 본전 일부'); b.appendChild(msg);
      b.appendChild(betRow(L, panel, (v) => {
        L.s.casinoChips -= v;
        const w = [30, 25, 18, 12, 9, 6];
        const roll = () => { let t = Math.random() * 100; for (let i = 0; i < 6; i++) { t -= w[i]; if (t <= 0) return sym[i]; } return sym[0]; };
        const r = [roll(), roll(), roll()];
        const spans = reels.querySelectorAll('span'); let n = 0;
        if (HC.sound) HC.sound.play('slot');
        const spin = setInterval(() => { spans.forEach((sp, i) => { if (n < 6 + i * 4) sp.textContent = sym[Math.floor(Math.random() * 6)]; else sp.textContent = r[i]; }); n++; if (n > 16) { clearInterval(spin); let win = 0; if (r[0] === r[1] && r[1] === r[2]) win = v * pay[r[0]]; else if (r[0] === r[1] || r[1] === r[2]) win = Math.round(v * 0.5); L.s.casinoChips += win; msg.textContent = win > v ? `🎉 ${HC.won(win)} 당첨!` : win ? `${HC.won(win)} 돌려받았어요` : '꽝!'; panel.setSub(`칩 ${HC.won(L.s.casinoChips)}`); L.s.mood = Math.min(100, Math.max(0, L.s.mood + (win > v ? 5 : -1))); } }, 60);
      }));
    } });
  }
  function roulette(g, L) {
    g.ui.open({ id: 'roul', title: '🎡 룰렛', render: (b, panel) => {
      panel.setSub(`칩 ${HC.won(L.s.casinoChips)} · 빨강/검정·홀/짝 2배, 숫자 하나 36배`);
      let pick = 'red', amt = 10000;
      const msg = el('div', 'mg-top', '어디에 걸까요?'); b.appendChild(msg);
      const choices = el('div', 'btnrow');
      for (const [k, l] of [['red', '🔴 빨강'], ['black', '⚫ 검정'], ['odd', '홀수'], ['even', '짝수'], ['n7', '숫자 7'], ['n17', '숫자 17']]) { const x = el('button', 'btn' + (k === pick ? ' primary' : ''), l); x.onclick = () => { pick = k; choices.querySelectorAll('button').forEach((y) => y.classList.remove('primary')); x.classList.add('primary'); }; choices.appendChild(x); }
      b.appendChild(choices);
      b.appendChild(betRow(L, panel, (v) => {
        L.s.casinoChips -= v; amt = v;
        const n = Math.floor(Math.random() * 37);
        const reds = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
        const col = n === 0 ? 'green' : reds.includes(n) ? 'red' : 'black';
        let win = 0;
        if (pick === 'red' && col === 'red' || pick === 'black' && col === 'black' || pick === 'odd' && n && n % 2 || pick === 'even' && n && !(n % 2)) win = amt * 2;
        if (pick === 'n7' && n === 7 || pick === 'n17' && n === 17) win = amt * 36;
        L.s.casinoChips += win;
        msg.innerHTML = `결과: <b style="color:${col === 'red' ? '#ef4444' : col === 'green' ? '#22c55e' : '#e5e7eb'}">${n}</b> · ${win ? '🎉 ' + HC.won(win) + ' 받음!' : '잃었어요'}`;
        panel.setSub(`칩 ${HC.won(L.s.casinoChips)}`);
      }));
    } });
  }
  function cardStr(c) { return `<span class="card-p ${c.s === '♥' || c.s === '♦' ? 'red' : ''}">${c.r}${c.s}</span>`; }
  function deck() { const d = []; for (const s of ['♠', '♥', '♦', '♣']) for (const r of ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']) d.push({ s, r }); return shuffle(d); }
  function bjVal(h) { let v = 0, a = 0; for (const c of h) { if (c.r === 'A') { a++; v += 11; } else v += ['J', 'Q', 'K'].includes(c.r) ? 10 : +c.r; } while (v > 21 && a) { v -= 10; a--; } return v; }
  function blackjack(g, L) {
    g.ui.open({ id: 'bj', title: '🃏 블랙잭', render: (b, panel) => {
      panel.setSub(`칩 ${HC.won(L.s.casinoChips)} · 21에 가깝게! 딜러는 17 이상에서 멈춰요`);
      const table = el('div', 'bj'); b.appendChild(table);
      const ctrl = el('div', 'btnrow'); b.appendChild(ctrl);
      const startRow = betRow(L, panel, (v) => start(v)); b.appendChild(startRow);
      let D_, ph, dh, bet;
      const show = (end) => { table.innerHTML = `<div>딜러: ${dh.map((c, i) => i === 1 && !end ? '<span class="card-p back">🂠</span>' : cardStr(c)).join('')} ${end ? '(' + bjVal(dh) + ')' : ''}</div><div>나: ${ph.map(cardStr).join('')} (${bjVal(ph)})</div>`; };
      const finish_ = (txt, mult) => { const w = Math.round(bet * mult); L.s.casinoChips += w; ctrl.innerHTML = ''; show(true); table.insertAdjacentHTML('beforeend', `<div class="mg-top">${txt} ${w ? '+' + HC.won(w) : ''}</div>`); panel.setSub(`칩 ${HC.won(L.s.casinoChips)}`); startRow.style.display = ''; };
      const dealer = () => { while (bjVal(dh) < 17) dh.push(D_.pop()); const p = bjVal(ph), d = bjVal(dh); if (d > 21 || p > d) finish_('🎉 이겼어요!', 2); else if (p === d) finish_('무승부', 1); else finish_('졌어요…', 0); };
      const start = (v) => {
        L.s.casinoChips -= v; bet = v; D_ = deck(); ph = [D_.pop(), D_.pop()]; dh = [D_.pop(), D_.pop()]; startRow.style.display = 'none'; show(false);
        if (bjVal(ph) === 21) { finish_('🌟 블랙잭!', 2.5); return; }
        ctrl.innerHTML = '';
        const hit = el('button', 'btn primary', '히트 (한 장 더)'); hit.onclick = () => { if (HC.sound) HC.sound.play('card'); ph.push(D_.pop()); show(false); if (bjVal(ph) > 21) finish_('버스트! 21을 넘었어요', 0); };
        const stand = el('button', 'btn', '스탠드 (멈춤)'); stand.onclick = dealer;
        ctrl.append(hit, stand);
      };
    } });
  }
  function baccarat(g, L) {
    g.ui.open({ id: 'bac', title: '🂡 바카라', render: (b, panel) => {
      panel.setSub(`칩 ${HC.won(L.s.casinoChips)} · 플레이어/뱅커 중 9에 가까운 쪽에 걸기`);
      let side = 'player';
      const pick = el('div', 'btnrow');
      for (const [k, l] of [['player', '👤 플레이어 (2배)'], ['banker', '🏦 뱅커 (1.95배)'], ['tie', '🤝 타이 (9배)']]) { const x = el('button', 'btn' + (k === side ? ' primary' : ''), l); x.onclick = () => { side = k; pick.querySelectorAll('button').forEach((y) => y.classList.remove('primary')); x.classList.add('primary'); }; pick.appendChild(x); }
      b.appendChild(pick);
      const res = el('div', 'bj'); b.appendChild(res);
      b.appendChild(betRow(L, panel, (v) => {
        L.s.casinoChips -= v;
        const d = deck(); const val = (h) => h.reduce((a, c) => a + (['10', 'J', 'Q', 'K'].includes(c.r) ? 0 : c.r === 'A' ? 1 : +c.r), 0) % 10;
        const ph = [d.pop(), d.pop()], bh = [d.pop(), d.pop()];
        if (val(ph) <= 5) ph.push(d.pop()); if (val(bh) <= 5) bh.push(d.pop());
        const p = val(ph), bk = val(bh);
        const winner = p > bk ? 'player' : bk > p ? 'banker' : 'tie';
        const mult = side === winner ? { player: 2, banker: 1.95, tie: 9 }[side] : winner === 'tie' && side !== 'tie' ? 1 : 0;
        const w = Math.round(v * mult); L.s.casinoChips += w;
        res.innerHTML = `<div>플레이어: ${ph.map(cardStr).join('')} (${p})</div><div>뱅커: ${bh.map(cardStr).join('')} (${bk})</div><div class="mg-top">${{ player: '플레이어 승', banker: '뱅커 승', tie: '타이' }[winner]} · ${w > v ? '🎉 +' + HC.won(w) : w === v ? '본전' : '잃었어요'}</div>`;
        panel.setSub(`칩 ${HC.won(L.s.casinoChips)}`);
      }));
    } });
  }
})(window.HC);
